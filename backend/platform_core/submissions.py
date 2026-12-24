from html import escape

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import serializers, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import ContentPage, Lead, Stage, Submission
from .permissions import require_capability


class SubmissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Submission
        fields = ["id", "kind", "source_page", "author_name", "email", "phone", "payload", "consent", "status", "created_at"]
        read_only_fields = ["id", "status", "created_at"]

    def validate(self, data):
        if not data.get("consent"):
            raise ValidationError({"consent": "Please agree to the submission terms."})
        payload = data.get("payload", {})
        if not isinstance(payload, dict):
            raise ValidationError({"payload": "Invalid submission details."})
        keys = ["property_name", "city", "address", "rent", "description"] if data["kind"] == "pg" else ["message", "rating"]
        if any(key not in keys for key in payload):
            raise ValidationError({"payload": "Unknown submission fields."})
        for key, value in payload.items():
            if not isinstance(value, (str, int, float)) or len(str(value)) > 5000:
                raise ValidationError({"payload": "Submission fields are too long or invalid."})
        if data["kind"] == "pg":
            if any(not isinstance(payload.get(key), str) for key in keys if key != "rent"):
                raise ValidationError("Property details must be text.")
            if any(not str(payload.get(key, "")).strip() for key in keys) or not data.get("phone"):
                raise ValidationError("Property details and a contact phone are required.")
            try:
                if not 0 < float(payload["rent"]) < 1000000:
                    raise ValueError
            except (TypeError, ValueError):
                raise ValidationError({"rent": "Enter a valid monthly rent."})
        else:
            from django.db.models import Q
            get_object_or_404(ContentPage, Q(path=data["source_page"]) | Q(canonical_path=data["source_page"]), published=True)
            if len(str(payload.get("message", "")).strip()) < 10:
                raise ValidationError("Please share at least 10 characters.")
            if data["kind"] == "review" and str(payload.get("rating")) not in ("1", "2", "3", "4", "5"):
                raise ValidationError("Choose a rating from 1 to 5.")
        return data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        user = getattr(self.context.get("request"), "user", None)
        if not user or not user.is_authenticated or not user.can("leads.view_all"):
            data.pop("email", None)
            data.pop("phone", None)
        return data


class PublicSubmissionView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "lead"

    @transaction.atomic
    def post(self, request):
        serializer = SubmissionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submission = serializer.save()
        if submission.kind == "pg":
            Lead.objects.create(name=submission.author_name, phone=submission.phone, email=submission.email,
                interest=f"PG registration: {submission.payload['property_name']}"[:300], source="website", external_id=f"submission-{submission.pk}",
                source_page="/register-pg", consent=True, stage=Stage.objects.first())
        return Response({"detail": "Your submission was received and is awaiting review."}, status=201)


class ModerationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SubmissionSerializer

    def get_queryset(self):
        require_capability(self.request.user, "content.edit")
        from .content_access import require_content_kind
        require_content_kind(self.request.user, "pg")
        return Submission.objects.filter(status=self.request.query_params.get("status", "pending"))

    @transaction.atomic
    def partial_update(self, request, pk=None):
        require_capability(request.user, "content.publish")
        submission = self.get_object()
        desired = request.data.get("status")
        if desired not in ("approved", "rejected"):
            raise ValidationError("Choose approved or rejected.")
        submission.status, submission.moderator = desired, request.user
        submission.save(update_fields=["status", "moderator"])
        if desired == "approved" and submission.kind == "pg":
            data = submission.payload
            path = f"/get-pg/{slugify(data['property_name'])[:100]}-{str(submission.pk)[:8]}"
            ContentPage.objects.get_or_create(path=path, defaults={"kind": "pg", "title": f"{data['property_name']} | Aao College"[:200], "heading": data["property_name"][:300],
                "description": f"Student accommodation in {data['city']}. Review property-reported details and confirm current rent and availability."[:400],
                "body_html": f"<p>{escape(data['description'])}</p><h2>Location</h2><p>{escape(data['address'])}, {escape(data['city'])}</p><h2>Property-reported monthly rent</h2><p>₹{escape(str(data['rent']))}. Confirm deposits, inclusions, availability, and contract terms directly with the property.</p>",
                "published": False, "indexable": False,
                "faqs": [{"question": "How should I verify this property?", "answer": "Confirm the address, current rent, deposit, availability, safety arrangements, and rental agreement with the property before paying. Property details are supplied by the submitter."}]})
        from .views import audit
        audit(request.user, f"submission.{desired}", submission.pk)
        return Response({"detail": "Submission reviewed. Approved properties are created as drafts for fact-checking before publication."})
