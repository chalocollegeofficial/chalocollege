"""Read-only editorial categories shared by the CMS library and SEO report."""
from django.db.models import Case, CharField, Count, Q, Value, When
from rest_framework.exceptions import ValidationError


def paths(*values):
    return Q(path__in=values) | Q(canonical_path__in=values)


# Ordered conditions also keep legacy hubs out of the generic Website pages group.
CATEGORIES = (
    ("blogs", "Blogs & articles", "Editorial articles and admission advice", "blog", Q(kind="blog")),
    ("colleges", "Colleges", "College profiles and the college directory", "college", Q(kind="college") | paths("/colleges")),
    ("courses", "Courses & streams", "Qualifications, course collections and subjects", "course", Q(kind__in=["course", "course-list", "stream"]) | Q(kind="directory", discovery_data__view__in=["courses", "course", "stream"]) | paths("/courses", "/streams", "/course-streams")),
    ("exams", "Exams & updates", "Exam guides, year pages and official-update hubs", "exam", Q(kind="exam") | paths("/exams", "/exams/updates", "/entrance-exams", "/entrance-exam-updates")),
    ("locations", "Locations", "City, state and campus-location pages", "college-location", Q(kind="college-location") | Q(kind="directory", discovery_data__view__in=["state", "city", "locations"]) | paths("/locations", "/college-locations")),
    ("scholarships", "Scholarships", "Scholarship schemes and financial-support guides", "scholarship", Q(kind="scholarship") | paths("/scholarships")),
    ("accommodation", "Accommodation", "PG profiles and student-housing pages", "pg", Q(kind="pg") | paths("/get-pg", "/register-pg", "/student-accommodation", "/list-student-accommodation")),
    ("tools", "Student tools", "College comparison, EMI, results and application tools", "page", paths("/student-tools", "/compare", "/compare-colleges", "/emi-calculator", "/education-loan-emi-calculator", "/results", "/entrance-exam-results", "/application-forms", "/college-application-forms")),
    ("collections", "College collections", "Other college listings and directory collections", "directory", Q(kind="directory")),
    ("guides", "Guides & resources", "Other educational guides and resource hubs", "guide", Q(kind="guide")),
    ("website", "Website pages", "Home, About us, Contact, services and policies", "page", Q(kind="page")),
)
OTHER = ("other", "Other content", "Additional content types", "page")
CATEGORY_IDS = {row[0] for row in CATEGORIES} | {OTHER[0]}


def categorized_pages(query):
    return query.annotate(cms_category=Case(
        *(When(condition, then=Value(slug)) for slug, _, _, _, condition in CATEGORIES),
        default=Value("other"), output_field=CharField(),
    ))


def filter_cms_pages(query, params):
    query = categorized_pages(query)
    category = params.get("category", "all")
    if category != "all":
        if category not in CATEGORY_IDS:
            raise ValidationError({"category": "Choose a valid content category."})
        query = query.filter(cms_category=category)
    publication = params.get("status", "all")
    if publication not in {"all", "published", "draft"}:
        raise ValidationError({"status": "Choose all, published or draft."})
    if publication != "all":
        query = query.filter(published=publication == "published")
    search = str(params.get("q", "")).strip()[:150]
    if search:
        query = query.filter(Q(heading__icontains=search) | Q(path__icontains=search) | Q(canonical_path__icontains=search))
    if params.get("kind"):
        query = query.filter(kind=params["kind"])
    return query


def category_summary(query):
    counts = {
        row["cms_category"]: row for row in categorized_pages(query).order_by().values("cms_category").annotate(
            total=Count("id"), published=Count("id", filter=Q(published=True)),
        )
    }
    result = []
    for slug, label, description, create_kind in [row[:4] for row in CATEGORIES] + [OTHER]:
        count = counts.get(slug, {"total": 0, "published": 0})
        result.append({"id": slug, "label": label, "description": description, "create_kind": create_kind,
                       "total": count["total"], "published": count["published"], "drafts": count["total"] - count["published"]})
    return {"categories": result, "total": sum(row["total"] for row in result)}
