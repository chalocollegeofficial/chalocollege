from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Activity, AuditLog, ContentPage, FollowUp, Lead, Role, Stage, User, WebhookEvent


@admin.register(User)
class PlatformUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Platform role", {"fields": ("role",)}),)


for model in (Role, ContentPage, Lead, Stage, Activity, FollowUp, WebhookEvent, AuditLog):
    admin.site.register(model)
