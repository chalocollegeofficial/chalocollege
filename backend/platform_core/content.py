import re

import bleach
from rest_framework import serializers

ALLOWED_TAGS = set(bleach.sanitizer.ALLOWED_TAGS) | {
    "article", "section", "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6",
    "table", "thead", "tbody", "tr", "th", "td", "caption", "figure", "figcaption", "img",
    "details", "summary", "time", "br", "hr", "sup", "sub",
}


def clean_html(value):
    return bleach.clean(value, tags=ALLOWED_TAGS, attributes={
        "a": ["href", "title", "rel"], "img": ["src", "alt", "width", "height", "loading", "decoding"],
        "ol": ["start"], "th": ["scope", "colspan"], "td": ["colspan"], "time": ["datetime"],
    }, protocols=["http", "https", "mailto", "tel"], strip=True)


def validate_faqs(value):
    if not isinstance(value, list) or len(value) > 30:
        raise serializers.ValidationError("Provide up to 30 questions and answers.")
    for item in value:
        if not isinstance(item, dict) or not isinstance(item.get("question"), str) or not isinstance(item.get("answer"), str):
            raise serializers.ValidationError("Each FAQ needs a question and answer.")
        if not item["question"].strip() or not item["answer"].strip() or len(item["question"]) > 500 or len(item["answer"]) > 4000:
            raise serializers.ValidationError("FAQ values are empty or too long.")
    return value


def seo_issues(page):
    issues = []
    if not 15 <= len(page.title) <= 65:
        issues.append("Review title length and clarity")
    if not 70 <= len(page.description) <= 170:
        issues.append("Review description length and specificity")
    if not page.faqs:
        issues.append("Add useful page-specific FAQs")
    if not page.reviewed_at:
        issues.append("Editorial verification date missing")
    if not page.source_urls and page.kind in ("college", "course", "blog", "pg"):
        issues.append("Add authoritative source links")
    words = len(re.sub(r"<[^>]+>", " ", page.body_html).split())
    if words < 120:
        issues.append("Review whether the page answers its topic in enough detail")
    return issues
