from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Activity, AuditLog, ContentPage, FollowUp, Lead, LegacyRecord, LegacySnapshot, Role, Stage, StoredAsset, User, WebhookEvent


@admin.register(User)
class PlatformUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Platform role", {"fields": ("role",)}),)

    # Use the team API so Django superuser forms cannot bypass the role hierarchy.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Role)
class PlatformRoleAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ContentPage)
class ContentPageAdmin(admin.ModelAdmin):
    # All content mutations use the scoped CMS, including soft deletion.
    def get_queryset(self, request):
        from .content_access import content_scope
        return content_scope(request.user)

    def has_view_permission(self, request, obj=None):
        return request.user.can("content.view")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


for model in (Lead, Stage, Activity, FollowUp, WebhookEvent, AuditLog):
    admin.site.register(model)


class OwnerArchiveAdmin(admin.ModelAdmin):
    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(LegacyRecord)
class LegacyRecordAdmin(OwnerArchiveAdmin):
    list_display = ("table_name", "source_id", "target_model", "imported_at")
    list_filter = ("table_name",)
    search_fields = ("source_id",)


@admin.register(StoredAsset)
class StoredAssetAdmin(OwnerArchiveAdmin):
    exclude = ("data",)
    list_display = ("filename", "content_type", "byte_length", "is_public")
    list_filter = ("is_public", "content_type")


admin.site.register(LegacySnapshot, OwnerArchiveAdmin)
