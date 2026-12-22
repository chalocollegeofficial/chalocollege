"""Small public listing records and readable article presentation."""
import math
import re
import json
from functools import lru_cache
from threading import Lock
from urllib.parse import urlsplit

from bs4 import BeautifulSoup, NavigableString

from .college_profiles import public_url, text
from .content import clean_html
from .public_url_rules import canonical_path_for

_CATALOG_BUILD_LOCK = Lock()


def listing_records(records):
    # Keep large, simultaneous public catalogue queries from multiplying peak
    # memory in a small VPS worker. This does not cache publication decisions.
    with _CATALOG_BUILD_LOCK:
        return [listing_summary(record) for record in records]

# These former article-cover URLs return 404. Keep the original source records,
# and use existing licensed editorial photography for their presentation.
RETIRED_COVERS = {
    "photo-1523050854058-8df90110c9f1": ("/images/students.jpg", "Students studying together in India; illustrative article cover"),
    "photo-1509062522246-37559cc792f9": ("/images/library.jpg", "Library bookshelves; illustrative article cover"),
    "photo-1529390003361-5ed482af75f2": ("/images/students.jpg", "Students spending time together; illustrative article cover"),
    "photo-1521791136064-7986c2920277": ("/images/students.jpg", "Students working together; illustrative article cover"),
    "photo-1592247945554-c4a7c1879574": ("/images/students.jpg", "Students studying together; illustrative article cover"),
}


def cover_url(value):
    if public_url(value, image=True):
        return value
    try:
        url = urlsplit(str(value or ""))
        if url.scheme == "https" and url.hostname == "images.unsplash.com" and url.path.startswith("/photo-") and not url.username and not url.password:
            return value
    except ValueError:
        pass
    return ""


def article_profile(heading, body_html, schemas, author="", include_body=True):
    return _cached_article_profile(heading, body_html, json.dumps(schemas or [], sort_keys=True), author, include_body)


@lru_cache(maxsize=256)
def _cached_article_profile(heading, body_html, schemas_json, author, include_body):
    return _build_article_profile(heading, body_html, json.loads(schemas_json), author, include_body)


def _build_article_profile(heading, body_html, schemas, author, include_body):
    schema = next((s for s in schemas if isinstance(s, dict) and s.get("@type") in ("Article", "BlogPosting")), {})
    images = schema.get("image") or []
    if not isinstance(images, list):
        images = [images]
    image = next((safe for raw in images if (safe := cover_url(raw.get("url") if isinstance(raw, dict) else raw))), "")
    # Listing cards need only the byline, not an article DOM or its related guides.
    first_paragraph = re.search(r"<p(?:\s[^>]*)?>.*?</p>", body_html, re.S | re.I)
    soup = BeautifulSoup(body_html if include_body else first_paragraph.group(0) if first_paragraph else "", "html.parser")
    first_p = soup.find("p")
    byline = first_p.get_text(" ", strip=True) if first_p else ""
    parts = [part.strip() for part in byline.split("·")]
    category = parts[-1] if byline.startswith("By ") and len(parts) >= 3 else ""
    if not category:
        category = "Exams" if re.search(r"\b(exam|jee|neet|cuet|gate|cat|cbse|result)\b", heading, re.I) else "Careers" if re.search(r"career|placement|salary|job", heading, re.I) else "Admissions" if re.search(r"admission|apply|eligibility|counselling", heading, re.I) else "College life"
    category = "Exams" if "exam" in category.casefold() else "Careers" if "career" in category.casefold() or "motivation" in category.casefold() else "College choices" if "college" in category.casefold() and "life" not in category.casefold() or "compare" in category.casefold() else "Admissions" if category.casefold() in {"admissions", "tips"} else "Campus life"
    image_alt = f"Cover image for {heading}"
    retired = RETIRED_COVERS.get(urlsplit(image).path.removeprefix("/"))
    if retired:
        image, image_alt = retired
    article = next((section for section in soup.find_all("section") if section.find("h2", recursive=False) and section.find("h2", recursive=False).get_text(strip=True) == "Article"), None)
    if article:
        article.find("h2", recursive=False).decompose()
        content = BeautifulSoup(article.decode_contents(), "html.parser")
        intro = first_p.find_next_sibling("p") if first_p and byline.startswith("By ") else None
        if intro and not content.get_text(" ", strip=True).startswith(intro.get_text(" ", strip=True)):
            content.insert(0, BeautifulSoup(str(intro), "html.parser"))
    else:
        content = soup
        for node in content.select("nav,script,style"):
            node.decompose()
    article_match = re.search(r"<section>\s*<h2>Article</h2>(.*?)</section>", body_html, re.S)
    reading_html = article_match.group(1) if article_match else body_html
    word_count = len(re.sub(r"<[^>]+>", " ", reading_html).split())
    schema_author = schema.get("author") or {}
    schema_author = schema_author.get("name", "") if isinstance(schema_author, dict) else ""
    result = {"image_url": image, "image_alt": image_alt, "category": text(category, 100), "author": text(author or schema_author, 150) or "Aao College editorial team", "published_at": str(schema.get("datePublished") or "")[:40], "reading_minutes": max(1, math.ceil(word_count / 200))}
    if not include_body:
        return result
    # Old imported articles contain Markdown markers inside HTML paragraphs.
    # Format their existing text without changing the saved article or its dates.
    for paragraph in list(content.find_all("p")):
        value = paragraph.get_text(" ", strip=True)
        heading_match = re.match(r"^(#{1,6})\s+(.+)$", value)
        bullet = re.match(r"^(?:[-*]|\u2022)\s+", value)
        number = re.match(r"^(\d+)\.\s+", value)
        if heading_match and not paragraph.find("a"):
            paragraph.name = "h2" if len(heading_match[1]) <= 2 else "h3"
            paragraph.string = heading_match[2]
        elif bullet or number:
            # Keep the existing anchor/inline nodes while removing the list marker.
            prefix = (bullet or number).group(0)
            first = next((node for node in paragraph.descendants if isinstance(node, NavigableString)), None)
            if first is None or not str(first).lstrip().startswith(prefix):
                continue
            first.replace_with(str(first).lstrip()[len(prefix):])
            previous = paragraph.find_previous_sibling()
            tag = "ol" if number else "ul"
            if previous is None or previous.name != tag:
                previous = content.new_tag(tag)
                if number and int(number[1]) != 1:
                    previous["start"] = number[1]
                paragraph.insert_before(previous)
            paragraph.name = "li"
            previous.append(paragraph.extract())
    for node in list(content.find_all(string=re.compile(r"\*\*[^*]+\*\*"))):
        if any(parent.name in ("script", "style", "code", "pre") for parent in node.parents):
            continue
        parts = re.split(r"(\*\*[^*]+\*\*)", str(node))
        fragments = []
        for part in parts:
            if part.startswith("**") and part.endswith("**"):
                bold = content.new_tag("strong"); bold.string = part[2:-2]; fragments.append(bold)
            elif part:
                fragments.append(NavigableString(part))
        node.replace_with(*fragments)
    for paragraph in list(content.find_all("p")):
        value = paragraph.get_text(" ", strip=True)
        if paragraph.find("a"):
            continue
        if len(value) < 160 and re.match(r"^[🏆💼🎯🤝📌📚🎓🔎📋📍🚀]|^\d+\.\s+", value):
            paragraph.name = "h3" if re.match(r"^\d+\.\s+", value) else "h2"
            paragraph.string = re.sub(r"^[^\w\d]+", "", value).strip()
        elif re.match(r"^[✔✅•]\s*", value):
            previous = paragraph.previous_sibling
            while previous and not getattr(previous, "name", None):
                previous = previous.previous_sibling
            if not previous or previous.name != "ul":
                previous = content.new_tag("ul")
                paragraph.insert_before(previous)
            item = content.new_tag("li")
            item.string = re.sub(r"^[✔✅•]\s*", "", value)
            previous.append(item)
            paragraph.decompose()
    cleaned = BeautifulSoup(clean_html(str(content)), "html.parser")
    toc = []
    for index, title in enumerate(cleaned.find_all(["h2", "h3"])):
        title["id"] = f"article-section-{index + 1}"
        toc.append({"id": title["id"], "title": title.get_text(" ", strip=True)})
    result.update({"body_html": str(cleaned), "toc": toc})
    return result


def listing_summary(record):
    record['path'] = canonical_path_for(record['path'], record.pop('canonical_path', None))
    schema = record.pop("structured_data", [])
    body = record.pop("_catalog_body", "")
    images = record.pop("college_data__images", None) or []
    if not isinstance(images, list):
        images = []
    for field in ("city", "state", "college_type"):
        record[field] = record.pop(f"college_data__{field}", "") or ""
    for field in ("degree_slugs", "stream_slugs"):
        values=record.pop(f"college_data__directory__{field}", None)
        record[field]=values if isinstance(values,list) else []
    record["image_url"] = next((url for raw in images if (url := public_url(raw, image=True))), "")
    if record["kind"] == "blog":
        record.update(article_profile(record["heading"], body, schema, record.get("author", ""), include_body=False))
    return record
