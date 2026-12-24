import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q


class Role(models.Model):
    class Name(models.TextChoices):
        ADMIN = "admin", "Admin"
        DEVELOPER = "developer", "Developer"
        STAFF = "staff", "Staff"
        SEO = "seo", "SEO"
        DIGITAL_MARKETING = "digital_marketing", "Digital Marketing"

    slug = models.CharField(max_length=20, choices=Name.choices, unique=True)
    name = models.CharField(max_length=40)
    capabilities = models.JSONField(default=list)

    def __str__(self):
        return self.name


class User(AbstractUser):
    role = models.ForeignKey(Role, null=True, blank=True, on_delete=models.PROTECT)

    def save(self, *args, **kwargs):
        if self.is_superuser and self.role_id is None:
            self.role = Role.objects.filter(slug="admin").first()
            if self.role and kwargs.get("update_fields") is not None:
                kwargs["update_fields"] = set(kwargs["update_fields"]) | {"role"}
        super().save(*args, **kwargs)

    def can(self, capability):
        from .team_access import effective_capabilities
        return capability in effective_capabilities(self)


class ContentPage(models.Model):
    path = models.CharField(max_length=600, unique=True)
    canonical_path = models.CharField(max_length=600, unique=True, null=True, blank=True)
    kind = models.CharField(max_length=24, default="page", db_index=True)
    title = models.CharField(max_length=200)
    description = models.CharField(max_length=400, blank=True)
    heading = models.CharField(max_length=300)
    body_html = models.TextField(blank=True)
    college_data = models.JSONField(default=dict, blank=True)
    discovery_data = models.JSONField(default=dict, blank=True)
    faqs = models.JSONField(default=list)
    structured_data = models.JSONField(default=list)
    source_urls = models.JSONField(default=list)
    author = models.CharField(max_length=150, blank=True)
    reviewed_by = models.CharField(max_length=150, blank=True)
    reviewed_at = models.DateField(null=True, blank=True)
    published = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)
    indexable = models.BooleanField(default=True)
    legacy_updated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["path"]
        constraints = [models.CheckConstraint(condition=Q(deleted_at__isnull=True) | Q(published=False), name="archived_content_is_unpublished")]


class ExamFeedState(models.Model):
    key = models.CharField(max_length=40, unique=True)
    notices = models.JSONField(default=list)
    attempted_at = models.DateTimeField(null=True, blank=True)
    synced_at = models.DateTimeField(null=True, blank=True)
    next_check_at = models.DateTimeField(null=True, blank=True)
    error_code = models.CharField(max_length=40, blank=True)


class Backlink(models.Model):
    platform = models.CharField(max_length=24, choices=[(v, v.title()) for v in ("medium", "pinterest", "quora", "linkedin", "youtube", "other")])
    title = models.CharField(max_length=200)
    target_url = models.URLField(max_length=1000)
    source_url = models.URLField(max_length=1000, blank=True)
    anchor_text = models.CharField(max_length=250, blank=True)
    campaign = models.CharField(max_length=150, blank=True)
    status = models.CharField(max_length=20, default="planned", choices=[(v, v.title()) for v in ("planned", "submitted", "live", "lost", "rejected")])
    link_type = models.CharField(max_length=20, default="unknown", choices=[(v, v.title()) for v in ("unknown", "follow", "nofollow", "ugc", "sponsored")])
    checked_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]


class Promotion(models.Model):
    kind = models.CharField(max_length=20, choices=[(v, v.title()) for v in ("college", "exam", "scholarship")])
    title = models.CharField(max_length=150)
    description = models.CharField(max_length=350)
    target_page = models.ForeignKey(ContentPage, null=True, blank=True, on_delete=models.SET_NULL)
    destination_url = models.URLField(max_length=1000, blank=True)
    image_url = models.URLField(max_length=1000, blank=True)
    organizer = models.CharField(max_length=150)
    organizer_type = models.CharField(max_length=16, choices=[("own", "Aao College"), ("external", "External organizer")])
    cta_label = models.CharField(max_length=40, default="View details")
    placement = models.CharField(max_length=20, choices=[(v, v.title()) for v in ("home", "colleges", "exams", "scholarships", "all")])
    priority = models.PositiveSmallIntegerField(default=0)
    enabled = models.BooleanField(default=False)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-priority", "-created_at", "-id"]
        constraints = [models.CheckConstraint(condition=Q(starts_at__isnull=True) | Q(ends_at__isnull=True) | Q(ends_at__gt=models.F("starts_at")), name="promotion_valid_window")]


class Stage(models.Model):
    name = models.CharField(max_length=60, unique=True)
    position = models.PositiveIntegerField(default=0)
    won = models.BooleanField(default=False)
    closed = models.BooleanField(default=False)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return self.name


class Lead(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    phone = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)
    city = models.CharField(max_length=120, blank=True)
    interest = models.CharField(max_length=300, blank=True)
    message = models.TextField(blank=True)
    source = models.CharField(max_length=24, default="website", db_index=True)
    external_id = models.CharField(max_length=200, blank=True)
    source_page = models.CharField(max_length=600, blank=True)
    campaign_id = models.CharField(max_length=100, blank=True)
    form_id = models.CharField(max_length=100, blank=True)
    ad_id = models.CharField(max_length=100, blank=True)
    attribution = models.JSONField(default=dict)
    owner = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="leads")
    stage = models.ForeignKey(Stage, null=True, on_delete=models.PROTECT)
    consent = models.BooleanField(default=False)
    is_test = models.BooleanField(default=False, db_index=True)
    next_follow_up = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["source", "external_id"], condition=~Q(external_id=""), name="unique_provider_lead")]


class Activity(models.Model):
    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name="activities")
    actor = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    kind = models.CharField(max_length=30, default="note")
    note = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class FollowUp(models.Model):
    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name="follow_ups")
    owner = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    note = models.CharField(max_length=1000)
    due_at = models.DateTimeField()
    completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["completed", "due_at"]


class WebhookEvent(models.Model):
    provider = models.CharField(max_length=20)
    external_id = models.CharField(max_length=200)
    payload = models.JSONField(default=dict)
    status = models.CharField(max_length=20, default="pending", db_index=True)
    attempts = models.PositiveIntegerField(default=0)
    error_code = models.CharField(max_length=80, blank=True)
    next_attempt_at = models.DateTimeField(null=True, blank=True)
    locked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["provider", "external_id"], name="unique_webhook_event")]


class AuditLog(models.Model):
    actor = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=80)
    object_id = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Submission(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kind = models.CharField(max_length=20, choices=[("pg", "PG listing"), ("review", "College review"), ("comment", "Article comment")])
    source_page = models.CharField(max_length=600)
    author_name = models.CharField(max_length=160)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    payload = models.JSONField(default=dict)
    consent = models.BooleanField(default=False)
    status = models.CharField(max_length=20, default="pending", choices=[("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected")])
    moderator = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class PageRedirect(models.Model):
    source = models.CharField(max_length=600, unique=True)
    page = models.ForeignKey(ContentPage, on_delete=models.CASCADE, related_name="redirects")
    created_at = models.DateTimeField(auto_now_add=True)


class StoredAsset(models.Model):
    """Durable file bytes in PostgreSQL; private documents never use public storage."""

    id = models.CharField(max_length=64, primary_key=True)
    source_key = models.TextField()
    source_url = models.TextField(blank=True)
    filename = models.CharField(max_length=300)
    content_type = models.CharField(max_length=100)
    data = models.BinaryField(editable=False)
    byte_length = models.PositiveIntegerField()
    checksum = models.CharField(max_length=64)
    is_public = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)


class LegacyRecord(models.Model):
    """Lossless owner-only source archive alongside the working application models."""

    id = models.CharField(max_length=64, primary_key=True)
    source = models.CharField(max_length=40)
    table_name = models.CharField(max_length=100, db_index=True)
    source_id = models.CharField(max_length=300)
    payload = models.JSONField()
    checksum = models.CharField(max_length=64)
    target_model = models.CharField(max_length=60, blank=True)
    target_id = models.CharField(max_length=600, blank=True)
    imported_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["source", "table_name", "source_id"], name="unique_legacy_source_record")]


class LegacySnapshot(models.Model):
    source = models.CharField(max_length=40, primary_key=True)
    checksum = models.CharField(max_length=64)
    expected_counts = models.JSONField(default=dict)
    expected_records = models.JSONField(default=dict)
    expected_assets = models.JSONField(default=dict)
    source_inventory = models.JSONField(default=list)
    exported_at = models.DateTimeField()
    registered_at = models.DateTimeField(auto_now_add=True)
    rewritten_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
