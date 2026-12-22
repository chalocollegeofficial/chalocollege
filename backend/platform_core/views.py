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
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .content import seo_issues
from .exam_feeds import cached_exam_updates
from .models import Activity, AuditLog, ContentPage, FollowUp, Lead, Role, Stage, User, WebhookEvent
from .permissions import CAPABILITIES, require_capability, visible_leads
from .serializers import ActivitySerializer, FollowUpSerializer, LeadSerializer, PageSerializer, PublicLeadSerializer, RoleSerializer, StageSerializer, UserSerializer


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
        username = str(request.data.get("username", ""))[:150]
        user = authenticate(request, username=username, password=request.data.get("password", ""))
        if user is None or (not user.is_superuser and user.role_id is None):
            return Response({"detail": "The username or password is incorrect, or access has not been assigned."}, status=400)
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
                     "capabilities": list(CAPABILITIES) if user.is_superuser else user.role.capabilities if user.role else []})


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_pages(request):
    query = ContentPage.objects.filter(published=True, indexable=True)
    if request.query_params.get("kind"):
        query = query.filter(kind=request.query_params["kind"])
    if request.query_params.get("q"):
        query = query.filter(Q(heading__icontains=request.query_params["q"][:100]) | Q(description__icontains=request.query_params["q"][:100]))
    from .public_catalog import listing_summary
    query = query.annotate(_catalog_body=Case(When(kind="blog", then=F("body_html")), default=Value(""), output_field=TextField()))
    return Response([listing_summary(record) for record in query.values("path", "canonical_path", "kind", "title", "description", "heading", "updated_at", "legacy_updated_at", "reviewed_at", "author", "structured_data", "_catalog_body", "college_data__images", "college_data__city", "college_data__state", "college_data__college_type", "college_data__directory__degree_slugs", "college_data__directory__stream_slugs")[:5000]])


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
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        require_capability(self.request.user, "content.view")
        query = super().get_queryset()
        if self.request.query_params.get("q"):
            query = query.filter(Q(heading__icontains=self.request.query_params["q"][:150]) | Q(path__icontains=self.request.query_params["q"][:150]) | Q(canonical_path__icontains=self.request.query_params["q"][:150]))
        if self.request.query_params.get("kind"):
            query = query.filter(kind=self.request.query_params["kind"])
        return query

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
        audit(self.request.user, "content.updated", page.pk)


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        require_capability(self.request.user, "team.manage")
        return User.objects.select_related("role").order_by("username")

    def perform_create(self, serializer):
        require_capability(self.request.user, "team.manage")
        proposed_role = serializer.validated_data.get("role")
        if not self.request.user.is_superuser and proposed_role and not set(proposed_role.capabilities).issubset(set(self.request.user.role.capabilities if self.request.user.role else [])):
            raise PermissionDenied("You cannot grant permissions that exceed your own role.")
        user = serializer.save()
        audit(self.request.user, "team.created", user.pk)

    def perform_update(self, serializer):
        require_capability(self.request.user, "team.manage")
        if serializer.instance.is_superuser and not self.request.user.is_superuser:
            raise PermissionDenied("Owner accounts can only be managed by another owner.")
        actor_capabilities = set(self.request.user.role.capabilities if self.request.user.role else [])
        existing_role = serializer.instance.role
        proposed_role = serializer.validated_data.get("role")
        if not self.request.user.is_superuser and any(role and not set(role.capabilities).issubset(actor_capabilities) for role in (existing_role, proposed_role)):
            raise PermissionDenied("You cannot manage an account with permissions that exceed your own role.")
        if "role" in serializer.validated_data and serializer.validated_data["role"] == serializer.instance.role:
            serializer.validated_data.pop("role")
        if serializer.instance.pk == self.request.user.pk and ("role" in serializer.validated_data or serializer.validated_data.get("is_active") is False):
            raise PermissionDenied("Ask another admin to change your own access.")
        user = serializer.save()
        audit(self.request.user, "team.updated", user.pk)


@api_view(["GET", "PATCH"])
def roles(request, role_id=None):
    require_capability(request.user, "roles.manage")
    if request.method == "PATCH":
        role = get_object_or_404(Role, pk=role_id)
        serializer = RoleSerializer(role, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        audit(request.user, "role.updated", role.pk)
        return Response(serializer.data)
    return Response({"roles": RoleSerializer(Role.objects.order_by("id"), many=True).data, "capabilities": CAPABILITIES})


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
        result["content"] = {"total": ContentPage.objects.count(), "published": ContentPage.objects.filter(published=True).count(), "unreviewed": ContentPage.objects.filter(reviewed_at=None).count()}
    return Response(result)


@api_view(["GET"])
def seo_report(request):
    require_capability(request.user, "seo.view")
    from .public_routes import page_path
    pages = [{"id": page.id, "path": page_path(page), "title": page.title, "kind": page.kind, "published": page.published, "issues": seo_issues(page)} for page in ContentPage.objects.all()]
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
