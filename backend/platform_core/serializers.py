import re
import uuid

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .content import clean_html, validate_faqs
from .models import Activity, ContentPage, FollowUp, Lead, Role, Stage, User
from .permissions import CAPABILITIES
from .team_access import MANAGEMENT_CAPABILITIES, EDITORIAL_CAPABILITIES, ROLE_FIXED_CAPABILITIES, can_manage_role, can_manage_user, login_email, role_capabilities


class RoleSerializer(serializers.ModelSerializer):
    can_manage = serializers.SerializerMethodField()

    def get_can_manage(self, obj):
        request = self.context.get("request")
        return bool(request and can_manage_role(request.user, obj))

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["capabilities"] = sorted(role_capabilities(instance.slug, data["capabilities"]))
        data["fixed_capabilities"] = sorted(ROLE_FIXED_CAPABILITIES.get(instance.slug, set()))
        data["allowed_capabilities"] = sorted(EDITORIAL_CAPABILITIES if instance.slug == "seo" else set(CAPABILITIES) - ({"promotions.manage"} if instance.slug != "developer" else set()) - (MANAGEMENT_CAPABILITIES if instance.slug not in {"admin", "developer"} else set()))
        return data

    class Meta:
        model = Role
        fields = ["id", "slug", "name", "capabilities", "can_manage"]
        read_only_fields = ["id", "slug", "name"]

    def validate_capabilities(self, value):
        if not isinstance(value, list) or any(item not in CAPABILITIES for item in value):
            raise serializers.ValidationError("Unknown permission.")
        if self.instance and self.instance.slug not in {"admin", "developer"} and MANAGEMENT_CAPABILITIES.intersection(value):
            raise serializers.ValidationError("Only admin and developer roles can manage team accounts and permissions.")
        if self.instance and self.instance.slug == "seo" and set(value) - EDITORIAL_CAPABILITIES:
            raise serializers.ValidationError("SEO accounts are limited to articles and backlink work.")
        if self.instance and self.instance.slug != "developer" and "promotions.manage" in value:
            raise serializers.ValidationError("Sponsored placements are managed by developers.")
        return sorted(set(value))


class UserSerializer(serializers.ModelSerializer):
    role_name = serializers.CharField(source="role.name", read_only=True, default="Unassigned")
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)
    can_manage = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()
    role_slug = serializers.CharField(source="role.slug", read_only=True, default=None)

    def get_can_manage(self, obj):
        request = self.context.get("request")
        return bool(request and can_manage_user(request.user, obj))

    def get_can_delete(self, obj):
        request = self.context.get("request")
        return bool(request and request.user.pk != obj.pk and self.get_can_manage(obj))

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["email"] = login_email(instance)
        return data

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "email", "role", "role_name", "role_slug", "is_active", "password", "can_manage", "can_delete"]
        extra_kwargs = {"username": {"required": False}, "email": {"required": True, "allow_blank": False}}

    def validate_email(self, value):
        from django.db.models import Q
        from .team_access import LEGACY_LOGIN_DOMAIN, LEGACY_LOGIN_NAMES
        value = value.strip().lower()
        query = Q(email__iexact=value)
        name, _, domain = value.partition("@")
        if domain == LEGACY_LOGIN_DOMAIN and name in LEGACY_LOGIN_NAMES:
            query |= Q(username=name, email="", role__slug=name)
        if User.objects.filter(query).exclude(pk=self.instance.pk if self.instance else None).exists():
            raise serializers.ValidationError("This login email is already assigned to another account.")
        return value

    def validate_password(self, value):
        validate_password(value, self.instance)
        return value

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError({"password": "A password is required."})
        validated_data.setdefault("username", f"team-{uuid.uuid4().hex}")
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        if not instance.email and login_email(instance):
            validated_data.setdefault("email", login_email(instance))
        if instance.is_superuser and "role" in validated_data and validated_data["role"] != instance.role:
            # Role reassignment must not leave a demoted account with Django's bypass flag.
            validated_data.update(is_superuser=False, is_staff=False)
        instance = super().update(instance, validated_data)
        if password:
            instance.set_password(password)
            instance.save(update_fields=["password"])
        return instance


class PageSerializer(serializers.ModelSerializer):
    cms_category = serializers.CharField(read_only=True)

    class Meta:
        model = ContentPage
        fields = "__all__"
        read_only_fields = ["id", "created_at", "updated_at", "legacy_updated_at", "structured_data", "canonical_path", "deleted_at"]

    def validate(self, attrs):
        request = self.context.get("request")
        if request:
            from .content_access import require_content_kind
            require_content_kind(request.user, attrs.get("kind", self.instance.kind if self.instance else "page"))
        if "discovery_data" in attrs:
            from .discovery_editor import edited_profile
            kind = attrs.get("kind", self.instance.kind if self.instance else "page")
            attrs["discovery_data"] = edited_profile(kind, self.instance.discovery_data if self.instance else {}, attrs["discovery_data"])
        elif self.instance and attrs.get("kind", self.instance.kind) != self.instance.kind:
            attrs["discovery_data"] = {}
        return attrs

    def validate_path(self, value):
        value = value.rstrip('/') or '/'
        if self.instance and self.instance.canonical_path and value != self.instance.path:
            raise serializers.ValidationError('Keep the source record path unchanged; its public canonical URL is managed separately.')
        if not value.startswith("/") or "//" in value or any(char in value for char in "?#\\"):
            raise serializers.ValidationError("Provide a local URL path without query parameters.")
        if value.startswith(("/api", "/dashboard", "/login", "/data-admin", "/_next")):
            raise serializers.ValidationError("This URL is reserved for the application.")
        if ContentPage.objects.filter(canonical_path=value).exclude(pk=self.instance.pk if self.instance else None).exists():
            raise serializers.ValidationError("This public URL already belongs to another page.")
        return value.rstrip("/") or "/"

    def validate_body_html(self, value):
        return clean_html(value)

    def validate_college_data(self, value):
        from .college_profiles import normalize_college_data
        return normalize_college_data(value)

    def validate_faqs(self, value):
        return validate_faqs(value)

    def validate_source_urls(self, value):
        if not isinstance(value, list) or len(value) > 30:
            raise serializers.ValidationError("Provide a list of source URLs.")
        for url in value:
            serializers.URLField().run_validation(url)
        return value


class StageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Stage
        fields = "__all__"


class LeadSerializer(serializers.ModelSerializer):
    owner_name = serializers.SerializerMethodField()
    stage_name = serializers.CharField(source="stage.name", read_only=True, default="New enquiry")

    def get_owner_name(self, obj):
        return (obj.owner.get_full_name() or obj.owner.username) if obj.owner else "Unassigned"

    class Meta:
        model = Lead
        fields = "__all__"
        read_only_fields = ["id", "source", "external_id", "campaign_id", "form_id", "ad_id", "attribution", "created_at", "updated_at", "is_test"]

    def validate_phone(self, value):
        if value and not 7 <= len(re.sub(r"\D", "", value)) <= 15:
            raise serializers.ValidationError("Enter a valid phone number.")
        return value


class PublicLeadSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=160)
    phone = serializers.CharField(min_length=7, max_length=32)
    email = serializers.EmailField(required=False, allow_blank=True)
    city = serializers.CharField(max_length=120, required=False, allow_blank=True)
    interest = serializers.CharField(max_length=300, required=False, allow_blank=True)
    message = serializers.CharField(max_length=3000, required=False, allow_blank=True)
    source_page = serializers.CharField(max_length=600, required=False, allow_blank=True)
    consent = serializers.BooleanField()
    submission_id = serializers.UUIDField()
    website = serializers.CharField(required=False, allow_blank=True, max_length=200)

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError("Consent is required to request a callback.")
        return value

    def validate_phone(self, value):
        if not 7 <= len(re.sub(r"\D", "", value)) <= 15:
            raise serializers.ValidationError("Enter a valid phone number.")
        return value


class ActivitySerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.username", read_only=True, default="System")

    class Meta:
        model = Activity
        fields = ["id", "actor_name", "kind", "note", "created_at"]
        read_only_fields = ["id", "actor_name", "kind", "created_at"]


class FollowUpSerializer(serializers.ModelSerializer):
    lead_name = serializers.CharField(source="lead.name", read_only=True)

    class Meta:
        model = FollowUp
        fields = ["id", "lead", "lead_name", "owner", "note", "due_at", "completed", "created_at"]
        read_only_fields = ["id", "owner", "created_at"]
