from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from platform_core import views
from platform_core.migration_api import MediaView, MigrationAssetView, MigrationView
from platform_core.submissions import ModerationViewSet, PublicSubmissionView
from platform_core.search_index import public_search_index
from platform_core.marketing import BacklinkViewSet, PromotionViewSet, public_promotions

router = DefaultRouter()
router.register("crm/leads", views.LeadViewSet, basename="leads")
router.register("crm/follow-ups", views.FollowUpViewSet, basename="follow-ups")
router.register("cms/pages", views.ContentViewSet, basename="pages")
router.register("team/users", views.UserViewSet, basename="users")
router.register("cms/submissions", ModerationViewSet, basename="submissions")
router.register("seo/backlinks", BacklinkViewSet, basename="backlinks")
router.register("developer/promotions", PromotionViewSet, basename="promotions")

urlpatterns = [
    path("api/v1/public/promotions/", public_promotions),
    path("api/v1/media/<str:asset_id>/", MediaView.as_view()),
    path("api/v1/system/migration/", MigrationView.as_view()),
    path("api/v1/system/migration/assets/", MigrationAssetView.as_view()),
    path("data-admin/", admin.site.urls),
    path("api/v1/auth/csrf/", views.csrf_token),
    path("api/v1/auth/login/", views.LoginView.as_view()),
    path("api/v1/auth/logout/", views.logout_view),
    path("api/v1/auth/me/", views.me),
    path("api/v1/public/pages/", views.public_pages),
    path("api/v1/public/search-index/", public_search_index),
    path("api/v1/public/page/", views.public_page),
    path("api/v1/public/exam-updates/", views.public_exam_updates),
    path("api/v1/public/discovery/", views.public_discovery),
    path("api/v1/public/directory/", views.public_directory),
    path("api/v1/public/leads/", views.PublicLeadView.as_view()),
    path("api/v1/public/submissions/", PublicSubmissionView.as_view()),
    path("api/v1/crm/options/", views.crm_options),
    path("api/v1/dashboard/overview/", views.overview),
    path("api/v1/seo/report/", views.seo_report),
    path("api/v1/team/roles/", views.roles),
    path("api/v1/team/roles/<int:role_id>/", views.roles),
    path("api/v1/system/status/", views.system_status),
    path("api/v1/system/events/<int:event_id>/retry/", views.retry_event),
    path("api/v1/", include(router.urls)),
]
