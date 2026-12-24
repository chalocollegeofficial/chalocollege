"""Team-managed off-page work and clearly labelled first-party ad placements."""
import csv
import io
from urllib.parse import urlsplit

from django.db.models import Count, F, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import AuditLog, Backlink, ContentPage, Promotion
from .permissions import require_capability
from .public_routes import page_path


def safe_url(value):
    if not value:
        return value
    serializers.URLField(max_length=1000).run_validation(value)
    parsed = urlsplit(value)
    if parsed.scheme != "https" or parsed.username or parsed.password:
        raise serializers.ValidationError("Use an HTTPS URL without embedded credentials.")
    return value


class BacklinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = Backlink
        fields = "__all__"
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]
        extra_kwargs = {"notes": {"max_length": 5000}}

    def validate_target_url(self, value):
        safe_url(value)
        if urlsplit(value).hostname not in {"aaocollege.com", "www.aaocollege.com"}:
            raise serializers.ValidationError("The target must be an Aao College page.")
        return value

    def validate_source_url(self, value):
        return safe_url(value)

    def validate_checked_on(self, value):
        if value and value > timezone.localdate():
            raise serializers.ValidationError("A check date cannot be in the future.")
        return value

    def validate(self, attrs):
        current = self.instance
        if attrs.get("status", getattr(current, "status", "planned")) == "live" and not attrs.get("source_url", getattr(current, "source_url", "")):
            raise serializers.ValidationError({"source_url": "Add the placement URL before marking a link live."})
        return attrs


class BacklinkViewSet(viewsets.ModelViewSet):
    serializer_class = BacklinkSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        require_capability(request.user, "backlinks.manage")

    def get_queryset(self):
        require_capability(self.request.user, "backlinks.manage")
        query = Backlink.objects.all()
        for key in ("platform", "status"):
            if self.request.query_params.get(key):
                query = query.filter(**{key: self.request.query_params[key]})
        search = self.request.query_params.get("q", "")[:150]
        if search:
            query = query.filter(Q(title__icontains=search) | Q(campaign__icontains=search) | Q(source_url__icontains=search) | Q(target_url__icontains=search))
        return query

    def perform_create(self, serializer):
        require_capability(self.request.user, "backlinks.manage")
        item = serializer.save(created_by=self.request.user)
        AuditLog.objects.create(actor=self.request.user, action="backlink.created", object_id=str(item.pk))

    def perform_update(self, serializer):
        item = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action="backlink.updated", object_id=str(item.pk))

    def perform_destroy(self, instance):
        AuditLog.objects.create(actor=self.request.user, action="backlink.deleted", object_id=str(instance.pk))
        instance.delete()

    @action(detail=False, methods=["get"])
    def summary(self, request):
        query = self.get_queryset()
        return Response({"total": query.count(), "by_status": list(query.order_by().values("status").annotate(count=Count("id")))})

    @action(detail=False, methods=["get"], url_path="export")
    def export_csv(self, request):
        fields = ["platform", "title", "target_url", "source_url", "anchor_text", "campaign", "status", "link_type", "checked_on", "notes"]
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(fields)
        for row in self.get_queryset().values_list(*fields).iterator():
            writer.writerow(["'" + str(v) if str(v).lstrip().startswith(("=", "+", "-", "@")) else v for v in row])
        response = HttpResponse(output.getvalue(), content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="aaocollege-backlinks.csv"'
        return response


class PromotionSerializer(serializers.ModelSerializer):
    target_label = serializers.CharField(source="target_page.heading", read_only=True, default="")

    class Meta:
        model = Promotion
        fields = "__all__"
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def validate_destination_url(self, value):
        return safe_url(value)

    def validate_image_url(self, value):
        return safe_url(value)

    def validate(self, attrs):
        def value(key, fallback=None):
            return attrs.get(key, getattr(self.instance, key, fallback))
        page = value("target_page")
        kind = value("kind")
        if page and (page.kind != kind or page.deleted_at):
            raise serializers.ValidationError({"target_page": "Select an active record matching this promotion type."})
        if bool(page) == bool(value("destination_url", "")):
            raise serializers.ValidationError("Choose one destination: a portal page or an external HTTPS URL.")
        if value("enabled", False) and page and not page.published:
            raise serializers.ValidationError({"target_page": "Publish the destination page before enabling this promotion."})
        if value("organizer_type") == "own" and value("organizer") != "Aao College":
            raise serializers.ValidationError({"organizer": "Use Aao College for an Aao College organized promotion."})
        start, end = value("starts_at"), value("ends_at")
        if start and end and start >= end:
            raise serializers.ValidationError({"ends_at": "End time must be after start time."})
        return attrs


class PromotionViewSet(viewsets.ModelViewSet):
    serializer_class = PromotionSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        require_capability(request.user, "promotions.manage")

    def get_queryset(self):
        require_capability(self.request.user, "promotions.manage")
        return Promotion.objects.select_related("target_page")

    def perform_create(self, serializer):
        require_capability(self.request.user, "promotions.manage")
        item = serializer.save(created_by=self.request.user)
        AuditLog.objects.create(actor=self.request.user, action="promotion.created", object_id=str(item.pk))

    def perform_update(self, serializer):
        item = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action="promotion.updated", object_id=str(item.pk))

    def perform_destroy(self, instance):
        AuditLog.objects.create(actor=self.request.user, action="promotion.deleted", object_id=str(instance.pk))
        instance.delete()


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([])
def public_promotions(request):
    placement = request.query_params.get("placement")
    if placement not in {"home", "colleges", "exams", "scholarships"}:
        return Response([])
    now = timezone.now()
    query = Promotion.objects.select_related("target_page").filter(enabled=True, placement__in=[placement, "all"]).filter(
        Q(starts_at__isnull=True) | Q(starts_at__lte=now), Q(ends_at__isnull=True) | Q(ends_at__gt=now),
        Q(target_page__isnull=True) | Q(target_page__published=True, target_page__deleted_at__isnull=True, target_page__kind=F('kind')),
    )
    rows = []
    for item in query[:3]:
        target = item.target_page
        # A removed destination must never leave an active orphan placement.
        if not target and not item.destination_url:
            continue
        photos = (target.college_data or {}).get("images", []) if target else []
        image = item.image_url or next((url for url in photos if isinstance(url, str) and (url.startswith("https://") or url.startswith("/media/"))), "")
        rows.append({"id": item.pk, "kind": item.kind, "title": item.title, "description": item.description,
                     "href": page_path(target) if target else item.destination_url, "image_url": image,
                     "organizer": item.organizer, "organizer_type": item.organizer_type, "cta_label": item.cta_label, "label": "Sponsored"})
    return Response(rows)
