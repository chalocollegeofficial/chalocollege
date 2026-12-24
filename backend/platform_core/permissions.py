from rest_framework.exceptions import PermissionDenied

CAPABILITIES = {
    "leads.view_all": "View all leads", "leads.view_assigned": "View assigned leads",
    "leads.create": "Create leads", "leads.update": "Update leads and follow-ups",
    "leads.assign": "Assign leads", "leads.export": "Export leads",
    "content.view": "View content", "content.edit": "Edit content", "content.publish": "Publish content",
    "seo.view": "View SEO reports", "team.manage": "Manage team accounts", "roles.manage": "Manage role permissions",
    "system.view": "View system and integration status", "integrations.retry": "Retry failed webhook events",
    "content.delete": "Move content to trash and restore drafts",
    "backlinks.manage": "Manage the shared backlink tracker",
    "promotions.manage": "Manage sponsored placements (developer only)",
}
DEFAULT_ROLES = {
    "admin": [cap for cap in CAPABILITIES if cap != "promotions.manage"],
    "seo": ["content.view", "content.edit", "content.publish", "content.delete", "seo.view", "backlinks.manage"],
    "digital_marketing": ["content.view", "content.edit", "content.publish", "content.delete", "seo.view"],
    "staff": ["leads.view_assigned", "leads.create", "leads.update"],
    "developer": ["system.view", "integrations.retry", "team.manage", "roles.manage"],
}


def require_capability(user, capability):
    if not user or not user.is_authenticated or not user.can(capability):
        raise PermissionDenied("Your role does not have access to this action.")


def visible_leads(user):
    from .models import Lead
    query = Lead.objects.select_related("owner", "stage")
    if user.can("leads.view_all"):
        return query
    if user.can("leads.view_assigned"):
        return query.filter(owner=user)
    raise PermissionDenied("Your role does not have CRM access.")
