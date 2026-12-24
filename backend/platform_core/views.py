import csv
import io
import os
import platform

import django
from django.contrib.auth import authenticate, login, logout
from django.db import transaction
from django.db.models import Case, Count, F, Q, TextField, Value, When
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .content import seo_issues
from .content_access import content_scope
from .exam_feeds import cached_exam_updates
from .models import Activity, AuditLog, ContentPage, FollowUp, Lead, Role, Stage, User, WebhookEvent
from .permissions import CAPABILITIES, require_capability, visible_leads
from .serializers import ActivitySerializer, FollowUpSerializer, LeadSerializer, PageSerializer, PublicLeadSerializer, RoleSerializer, StageSerializer, UserSerializer
from .team_access import (LEGACY_LOGIN_DOMAIN, LEGACY_LOGIN_NAMES, can_manage_role, effective_capabilities, lock_team_accounts,
                          require_assign_role, require_manage_user, require_team_manager, role_slug)


def audit(user, action_name, object_id=""):
    AuditLog.objects.create(actor=user, action=action_name, object_id=str(object_id))


@api_view(["GET"])
@permission_classes([AllowAny])
def csrf_token(request):
    response = Response({"csrfToken": get_token(request)})
    response["Cache-Control"] = "no-store"
    return response


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_exam_updates(request):
    from .public_routes import public_value
    response = Response(public_value(cached_exam_updates()))
    response["Cache-Control"] = "public, max-age=60"
    return response


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_discovery(request):
    from .discovery import discovery_summary
    from .public_routes import public_value
    return Response(public_value(discovery_summary()))


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()[:254]
        query = Q(email__iexact=email) if email else Q(pk__isnull=True)
        name, _, domain = email.partition("@")
        if domain == LEGACY_LOGIN_DOMAIN and name in LEGACY_LOGIN_NAMES:
            query |= Q(username=name, email="", role__slug=name)
        candidates = list(User.objects.select_related("role").filter(query, is_active=True)[:2])
        candidate = candidates[0] if len(candidates) == 1 else None
        user = authenticate(request, username=candidate.username if candidate else email,
                            password=request.data.get("password", ""))
        if not candidate or user is None or (not user.is_superuser and user.role_id is None):
            return Response({"detail": "The email or password is incorrect, or access has not been assigned."}, status=400)
        login(request, user)
        audit(user, "auth.login")
        return Response({"detail": "Signed in"})


@api_view(["POST"])
def logout_view(request):
    audit(request.user, "auth.logout")
    logout(request)
    return Response({"detail": "Signed out"})


@api_view(["GET"])
def me(request):
    user = request.user
    return Response({"id": user.id, "username": user.username, "name": user.get_full_name() or user.username,
                     "role": user.role.slug if user.role else "admin" if user.is_superuser else None,
                     "capabilities": sorted(effective_capabilities(user))})


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_pages(request):
    query = ContentPage.objects.filter(published=True, indexable=True)
    if request.query_params.get("kind"):
        query = query.filter(kind=request.query_params["kind"])
    if request.query_params.get("q"):
        query = query.filter(Q(heading__icontains=request.query_params["q"][:100]) | Q(description__icontains=request.query_params["q"][:100]))
    from .public_catalog import listing_records
    query = query.annotate(_catalog_body=Case(When(kind="blog", then=F("body_html")), default=Value(""), output_field=TextField()))
    return Response(listing_records(query.values("path", "canonical_path", "kind", "title", "description", "heading", "updated_at", "legacy_updated_at", "reviewed_at", "author", "structured_data", "_catalog_body", "college_data__images", "college_data__city", "college_data__state", "college_data__college_type", "college_data__directory__degree_slugs", "college_data__directory__stream_slugs")[:5000]))


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_directory(request):
    from .national_directory import directory_response
    from .public_routes import public_value
    return Response(public_value(directory_response(request.query_params)))


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_page(request):
    from .models import PageRedirect
    from .public_routes import find_page, page_path, public_value
    from .public_url_rules import source_path_for
    path = request.query_params.get("path", "/")
    page = find_page(path, published=True)
    if page is None:
        redirect = PageRedirect.objects.select_related("page").filter(source__in=[path, source_path_for(path)], page__published=True).first()
        if redirect:
            return Response({"redirect_to": page_path(redirect.page)})
        page = get_object_or_404(ContentPage, path=path, published=True)
    if path != page_path(page):
        return Response({"redirect_to": page_path(page)})
    if page.kind == 'college-location' and not ContentPage.objects.filter(pk=page.discovery_data.get('parent_id'), published=True).exists():
        from django.http import Http404
        raise Http404
    from .models import Submission
    data = dict(PageSerializer(page).data)
    if page.kind == 'college':
        from .directory_taxonomy import city_path
        from django.utils.text import slugify
        details = dict(data.get('college_data') or {})
        details.update(location_path=page_path(page)+'/location',
                       city_path=city_path(details.get('state', ''), details.get('city', '')),
                       state_path='/colleges/state/'+slugify(details.get('state', '')))
        data['college_data'] = details
    if page.kind == "blog":
        from .public_catalog import article_profile
        from .internal_links import link_institution_mentions
        profile = dict(article_profile(page.heading, page.body_html, page.structured_data, page.author))
        profile["body_html"] = link_institution_mentions(profile["body_html"])
        data["blog_profile"] = profile
    feedback_paths = [page.path, page_path(page), *PageRedirect.objects.filter(page=page).values_list('source', flat=True)]
    data["feedback"] = list(Submission.objects.filter(source_page__in=feedback_paths, status="approved", kind__in=["review", "comment"]).values("id", "kind", "author_name", "payload", "created_at")[:100])
    return Response(public_value(data))


class PublicLeadView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "lead"

    def post(self, request):
        serializer = PublicLeadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        if data.pop("website", ""):
            return Response({"detail": "Enquiry received"}, status=201)
        external_id = str(data.pop("submission_id"))
        with transaction.atomic():
            _, created = Lead.objects.get_or_create(source="website", external_id=external_id,
                defaults={**data, "stage": Stage.objects.order_by("position").first()})
        return Response({"detail": "Enquiry received", "created": created}, status=201 if created else 200)


class LeadViewSet(viewsets.ModelViewSet):
    serializer_class = LeadSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        query = visible_leads(self.request.user)
        if self.request.query_params.get("include_test") != "true":
            query = query.filter(is_test=False)
        for field in ("source", "stage", "owner"):
            value = self.request.query_params.get(field)
            if value:
                query = query.filter(**{field: value})
        search = self.request.query_params.get("q", "")[:150]
        if search:
            query = query.filter(Q(name__icontains=search) | Q(phone__icontains=search) | Q(email__icontains=search) | Q(interest__icontains=search))
        return query

    def perform_create(self, serializer):
        require_capability(self.request.user, "leads.create")
        owner = serializer.validated_data.get("owner")
        if owner and owner != self.request.user:
            require_capability(self.request.user, "leads.assign")
        if owner and (not owner.is_active or not (owner.can("leads.view_assigned") or owner.can("leads.view_all"))):
            raise PermissionDenied("Assign leads to an active CRM team member.")
        assigned_owner = owner if self.request.user.can("leads.assign") else self.request.user
        lead = serializer.save(source="manual", owner=assigned_owner, stage=serializer.validated_data.get("stage") or Stage.objects.first())
        audit(self.request.user, "lead.created", lead.id)

    def perform_update(self, serializer):
        require_capability(self.request.user, "leads.update")
        if "owner" in serializer.validated_data:
            require_capability(self.request.user, "leads.assign")
            owner = serializer.validated_data["owner"]
            if owner and (not owner.is_active or not (owner.can("leads.view_assigned") or owner.can("leads.view_all"))):
                raise PermissionDenied("Assign leads to an active CRM team member.")
        lead = serializer.save()
        audit(self.request.user, "lead.updated", lead.id)

    @action(detail=True, methods=["get", "post"])
    def activities(self, request, pk=None):
        lead = self.get_object()
        if request.method == "POST":
            require_capability(request.user, "leads.update")
            serializer = ActivitySerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            serializer.save(lead=lead, actor=request.user)
            audit(request.user, "lead.note_added", lead.id)
        return Response(ActivitySerializer(lead.activities.select_related("actor"), many=True).data)

    @action(detail=False, methods=["get"], url_path="export")
    def export_csv(self, request):
        require_capability(request.user, "leads.export")
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Name", "Phone", "Email", "Interest", "Source", "Owner", "Stage", "Created"])
        for lead in self.get_queryset().iterator():
            values = [lead.name, lead.phone, lead.email, lead.interest, lead.source, lead.owner.username if lead.owner else "", lead.stage.name if lead.stage else "", lead.created_at.isoformat()]
            writer.writerow(["'" + str(value) if str(value).startswith(("=", "+", "-", "@")) else value for value in values])
        audit(request.user, "leads.exported")
        response = HttpResponse(output.getvalue(), content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="crm-leads.csv"'
        return response


class FollowUpViewSet(viewsets.ModelViewSet):
    serializer_class = FollowUpSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        return FollowUp.objects.select_related("lead").filter(lead__in=visible_leads(self.request.user))

    def perform_create(self, serializer):
        require_capability(self.request.user, "leads.update")
        lead = get_object_or_404(visible_leads(self.request.user), pk=serializer.validated_data["lead"].pk)
        serializer.save(owner=lead.owner or self.request.user)
        next_due = lead.follow_ups.filter(completed=False).order_by("due_at").values_list("due_at", flat=True).first()
        Lead.objects.filter(pk=lead.pk).update(next_follow_up=next_due)
        audit(self.request.user, "follow_up.created", lead.pk)

    def perform_update(self, serializer):
        require_capability(self.request.user, "leads.update")
        if "lead" in serializer.validated_data:
            raise PermissionDenied("A follow-up cannot be moved to another lead.")
        task = serializer.save()
        next_due = task.lead.follow_ups.filter(completed=False).order_by("due_at").values_list("due_at", flat=True).first()
        Lead.objects.filter(pk=task.lead_id).update(next_follow_up=next_due)
        audit(self.request.user, "follow_up.updated", task.pk)


class ContentViewSet(viewsets.ModelViewSet):
    queryset = ContentPage.objects.all()
    serializer_class = PageSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if request.method in {"POST", "PATCH", "DELETE"}:
            require_capability(request.user, "content.delete" if self.action in {"destroy", "restore"} else "content.edit")

    def get_queryset(self):
        require_capability(self.request.user, "content.view")
        from .cms_categories import filter_cms_pages
        return filter_cms_pages(content_scope(self.request.user, self.request.query_params), self.request.query_params)

    @action(detail=False, methods=["get"])
    def categories(self, request):
        if not (request.user.can("content.view") or request.user.can("seo.view")):
            raise PermissionDenied("Content or SEO report access is required.")
        from .cms_categories import category_summary
        data = category_summary(content_scope(request.user, request.query_params))
        if role_slug(request.user) == "seo" or request.query_params.get("workspace") == "seo":
            data["categories"] = [row for row in data["categories"] if row["id"] == "blogs"]
        elif role_slug(request.user) == "digital_marketing" or request.query_params.get("workspace") == "marketing":
            data["categories"] = [row for row in data["categories"] if row["id"] != "blogs"]
        return Response(data)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        # Re-read the row under a lock: stale forms cannot resurrect an archived page.
        instance = get_object_or_404(self.get_queryset().select_for_update(), pk=kwargs["pk"])
        if instance.deleted_at:
            raise PermissionDenied("Restore this page to a draft before editing it.")
        serializer = self.get_serializer(instance, data=request.data, partial=kwargs.pop("partial", False))
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        require_capability(request.user, "content.delete")
        page = get_object_or_404(self.get_queryset().select_for_update(), pk=kwargs["pk"])
        stamp = timezone.now()
        query = ContentPage.objects.filter(pk=page.pk)
        if page.kind == "college":
            from .content_access import college_dependents
            query = ContentPage.objects.filter(Q(pk=page.pk) | college_dependents(page))
        query.filter(deleted_at__isnull=True).update(deleted_at=stamp, published=False, updated_at=stamp)
        from django.core.cache import cache
        for key in ("aaocollege:directory:v1", "aaocollege:institution-anchors:v1", "aaocollege:public-routes:v2"):
            cache.delete(key)
        audit(request.user, "content.trashed", page.pk)
        return Response(status=204)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def restore(self, request, pk=None):
        require_capability(request.user, "content.delete")
        page = get_object_or_404(content_scope(request.user, request.query_params, include_trash=True).select_for_update(), pk=pk)
        if not page.deleted_at:
            return Response({"detail": "This page is already outside trash."})
        query = Q(pk=page.pk)
        if page.kind == "college":
            from .content_access import college_dependents
            query |= college_dependents(page) & Q(deleted_at=page.deleted_at)
        ContentPage.objects.filter(query).update(deleted_at=None, published=False, updated_at=timezone.now())
        audit(request.user, "content.restored_as_draft", page.pk)
        return Response({"detail": "Restored as draft. Review before publishing."})

    def perform_create(self, serializer):
        require_capability(self.request.user, "content.edit")
        if serializer.validated_data.get("published"):
            require_capability(self.request.user, "content.publish")
        page = serializer.save()
        if page.kind == "college":
            from .national_directory import refresh_directory
            refresh_directory()
        if page.kind in ("college", "blog", "pg"):
            from .public_routes import sync_public_routes
            sync_public_routes()
        from .cms_categories import categorized_pages
        page.cms_category = categorized_pages(ContentPage.objects.filter(pk=page.pk)).values_list("cms_category", flat=True).get()
        audit(self.request.user, "content.created", page.pk)

    def perform_update(self, serializer):
        require_capability(self.request.user, "content.edit")
        previous_path = serializer.instance.path
        previous_kind = serializer.instance.kind
        if "published" in serializer.validated_data and serializer.validated_data["published"] != serializer.instance.published:
            require_capability(self.request.user, "content.publish")
        if serializer.instance.published and not self.request.user.can("content.publish"):
            raise PermissionDenied("Publishing permission is needed to edit live content. Ask an editor to unpublish the page first.")
        page = serializer.save(structured_data=[], legacy_updated_at=timezone.now())
        if page.path != previous_path:
            from .models import PageRedirect
            PageRedirect.objects.filter(source=page.path).delete()
            PageRedirect.objects.update_or_create(source=previous_path, defaults={"page": page})
        if "college" in (previous_kind, page.kind):
            from .national_directory import refresh_directory
            refresh_directory()
        if {previous_kind, page.kind} & {"college", "blog", "pg"}:
            from .public_routes import sync_public_routes
            sync_public_routes()
        from .cms_categories import categorized_pages
        page.cms_category = categorized_pages(ContentPage.objects.filter(pk=page.pk)).values_list("cms_category", flat=True).get()
        audit(self.request.user, "content.updated", page.pk)


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        require_team_manager(self.request.user)
        return User.objects.select_related("role").order_by("username")

    def locked_team(self):
        # Serialize account mutations, including the last-developer check and email uniqueness.
        team = lock_team_accounts()
        require_team_manager(team.get(self.request.user.pk))
        return team

    @transaction.atomic
    def perform_create(self, serializer):
        actor = self.locked_team()[self.request.user.pk]
        require_team_manager(actor)
        proposed_role = serializer.validated_data.get("role")
        require_assign_role(actor, proposed_role)
        serializer.validate_email(serializer.validated_data["email"])
        user = serializer.save()
        audit(actor, "team.created", user.pk)

    @transaction.atomic
    def perform_update(self, serializer):
        team = self.locked_team()
        actor = team[self.request.user.pk]
        if serializer.instance.pk not in team:
            raise NotFound("This team account no longer exists.")
        serializer.instance = team[serializer.instance.pk]
        require_manage_user(actor, serializer.instance)
        if "role" in serializer.validated_data:
            require_assign_role(actor, serializer.validated_data["role"])
        if "role" in serializer.validated_data and serializer.validated_data["role"] == serializer.instance.role:
            serializer.validated_data.pop("role")
        access_removed = "role" in serializer.validated_data or serializer.validated_data.get("is_active") is False
        if serializer.instance.pk == actor.pk and access_removed:
            raise PermissionDenied("Ask another developer or administrator to change your own access.")
        self.protect_last_developer(serializer.instance, team, access_removed)
        if "email" in serializer.validated_data:
            serializer.validate_email(serializer.validated_data["email"])
        password_changed = "password" in serializer.validated_data
        user = serializer.save()
        audit(actor, "team.password_reset" if password_changed else "team.updated", user.pk)

    def protect_last_developer(self, target, team, access_removed):
        if access_removed and target.is_active and role_slug(target) == "developer" and not any(
            user.pk != target.pk and user.is_active and role_slug(user) == "developer" for user in team.values()
        ):
            raise PermissionDenied("Keep at least one active developer account.")

    @transaction.atomic
    def perform_destroy(self, instance):
        team = self.locked_team()
        actor, target = team[self.request.user.pk], team.get(instance.pk)
        if target is None:
            raise NotFound("This team account no longer exists.")
        require_manage_user(actor, target)
        if actor.pk == target.pk:
            raise PermissionDenied("You cannot delete your own signed-in account.")
        self.protect_last_developer(target, team, True)
        audit(actor, "team.deleted", target.pk)
        target.delete()


@api_view(["GET", "PATCH"])
@transaction.atomic
def roles(request, role_id=None):
    require_team_manager(request.user)
    require_capability(request.user, "roles.manage")
    if request.method == "PATCH":
        actor = lock_team_accounts().get(request.user.pk)
        require_team_manager(actor)
        request.user = actor
        role = get_object_or_404(Role, pk=role_id)
        if not can_manage_role(request.user, role):
            raise PermissionDenied("Only developers can change developer permissions or roles above your access level.")
        serializer = RoleSerializer(role, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        if role_slug(request.user) != "developer" and not set(serializer.validated_data.get("capabilities", [])).issubset(effective_capabilities(request.user)):
            raise PermissionDenied("You cannot grant permissions that exceed your own access.")
        serializer.save()
        audit(request.user, "role.updated", role.pk)
        return Response(serializer.data)
    return Response({"roles": RoleSerializer(Role.objects.order_by("id"), many=True, context={"request": request}).data, "capabilities": CAPABILITIES})


@api_view(["GET"])
def crm_options(request):
    visible_leads(request.user)
    agents = User.objects.filter(is_active=True, role__slug__in=["staff", "admin"]).values("id", "username", "first_name", "last_name") if request.user.can("leads.assign") else []
    return Response({"stages": StageSerializer(Stage.objects.all(), many=True).data, "agents": list(agents)})


@api_view(["GET"])
def overview(request):
    result = {"role": request.user.role.slug if request.user.role else "admin", "metrics": []}
    if request.user.can("leads.view_all") or request.user.can("leads.view_assigned"):
        leads = visible_leads(request.user).filter(is_test=False)
        result.update({"metrics": [{"label": "Leads", "value": leads.count()}, {"label": "New this week", "value": leads.filter(created_at__gte=timezone.now()-timezone.timedelta(days=7)).count()}, {"label": "Follow-ups due", "value": FollowUp.objects.filter(lead__in=leads, completed=False, due_at__lte=timezone.now()).count()}, {"label": "Converted", "value": leads.filter(stage__won=True).count()}],
                       "by_source": list(leads.values("source").annotate(count=Count("id"))), "recent_leads": LeadSerializer(leads[:5], many=True).data})
    if request.user.can("seo.view"):
        pages = content_scope(request.user)
        result["content"] = {"total": pages.count(), "published": pages.filter(published=True).count(), "unreviewed": pages.filter(reviewed_at=None).count()}
    return Response(result)


@api_view(["GET"])
def seo_report(request):
    require_capability(request.user, "seo.view")
    from .cms_categories import filter_cms_pages
    from .public_routes import page_path
    query = filter_cms_pages(content_scope(request.user, request.query_params), request.query_params).only(
        "id", "path", "canonical_path", "title", "kind", "published", "description", "faqs",
        "reviewed_at", "source_urls", "body_html",
    )
    pages = [{"id": page.id, "path": page_path(page), "title": page.title, "kind": page.kind, "cms_category": page.cms_category, "published": page.published, "issues": seo_issues(page)} for page in query]
    return Response({"pages": pages, "total": len(pages), "needs_review": sum(bool(page["issues"]) for page in pages), "guidance_checked": "2026-12-22",
                     "faq_note": "Visible FAQs help readers. Google retired FAQ rich results on May 7, 2026; FAQPage markup is not emitted."})


@api_view(["GET"])
def system_status(request):
    require_capability(request.user, "system.view")
    from .integrations import integration_readiness
    return Response({"status": "ok", "python": platform.python_version(), "django": django.get_version(), "integrations": integration_readiness(),
                     "queue": list(WebhookEvent.objects.values("provider", "status").annotate(count=Count("id"))),
                     "recent_events": list(WebhookEvent.objects.order_by("-created_at").values("id", "provider", "status", "attempts", "error_code", "created_at")[:25]),
                     "audit": list(AuditLog.objects.select_related("actor").values("action", "actor__username", "created_at")[:25])})


@api_view(["POST"])
def retry_event(request, event_id):
    require_capability(request.user, "integrations.retry")
    event = get_object_or_404(WebhookEvent, pk=event_id, status="failed")
    event.status, event.attempts, event.error_code, event.next_attempt_at = "pending", 0, "", None
    event.save(update_fields=["status", "attempts", "error_code", "next_attempt_at"])
    audit(request.user, "webhook.retry_requested", event.pk)
    return Response({"detail": "Queued for retry"})
