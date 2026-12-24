"""Account hierarchy is enforced independently of editable role permissions."""
from rest_framework.exceptions import PermissionDenied

MANAGEMENT_CAPABILITIES = {"team.manage", "roles.manage"}
EDITORIAL_CAPABILITIES = {"content.view", "content.edit", "content.publish", "content.delete", "seo.view", "backlinks.manage"}
ROLE_FIXED_CAPABILITIES = {
    "seo": {"backlinks.manage", "content.delete"},
    "admin": MANAGEMENT_CAPABILITIES | {"content.delete", "backlinks.manage"},
    "developer": MANAGEMENT_CAPABILITIES | EDITORIAL_CAPABILITIES | {"promotions.manage"},
}
LEGACY_LOGIN_DOMAIN = "aaocollege.com"
LEGACY_LOGIN_NAMES = {"admin", "developer", "seo", "staff"}


def role_slug(user):
    return user.role.slug if user.role_id else "admin" if user.is_superuser else None


def login_email(user):
    if user.email:
        return user.email.strip().lower()
    if user.username in LEGACY_LOGIN_NAMES and role_slug(user) == user.username:
        return f"{user.username}@{LEGACY_LOGIN_DOMAIN}"
    return ""


def effective_capabilities(user):
    from .permissions import CAPABILITIES
    if not user.is_active:
        return set()
    return role_capabilities(role_slug(user), set(CAPABILITIES) if user.is_superuser else set(user.role.capabilities if user.role_id else []))


def role_capabilities(role, capabilities):
    capabilities = set(capabilities)
    if role == "seo":
        capabilities &= EDITORIAL_CAPABILITIES
    capabilities |= ROLE_FIXED_CAPABILITIES.get(role, set())
    if role != "developer":
        capabilities.discard("promotions.manage")
    if role in {"admin", "developer"}:
        capabilities |= MANAGEMENT_CAPABILITIES
    else:
        capabilities -= MANAGEMENT_CAPABILITIES
    return capabilities


def is_team_manager(actor):
    return bool(actor and actor.is_authenticated and actor.is_active and role_slug(actor) in {"admin", "developer"})


def require_team_manager(actor):
    if not is_team_manager(actor):
        raise PermissionDenied("Only administrators and developers can manage team access.")


def lock_team_accounts():
    from .models import User
    # Lock only user rows: role is nullable and PostgreSQL rejects locking a nullable joined side.
    return {user.pk: user for user in User.objects.select_for_update(of=("self",)).select_related("role").order_by("pk")}


def can_manage_user(actor, target):
    if not is_team_manager(actor):
        return False
    if role_slug(actor) == "developer":
        return True
    if role_slug(target) == "developer" or (target.is_superuser and not actor.is_superuser):
        return False
    return set(target.role.capabilities if target.role_id else []).issubset(effective_capabilities(actor))


def can_assign_role(actor, role):
    if not is_team_manager(actor) or role is None:
        return False
    return role_slug(actor) == "developer" or (role.slug != "developer" and set(role.capabilities).issubset(effective_capabilities(actor)))


def can_manage_role(actor, role):
    return can_assign_role(actor, role)


def require_manage_user(actor, target):
    if not can_manage_user(actor, target):
        raise PermissionDenied("Only a developer can manage developer accounts. You cannot manage accounts above your access level.")


def require_assign_role(actor, role):
    if not can_assign_role(actor, role):
        raise PermissionDenied("You cannot assign this role. Only developers can create or promote developer accounts.")
