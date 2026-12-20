"""Convert an authorized export of the public colleges table into a deployment fixture.

Only public profile fields are copied. No database credentials are accepted or stored.
"""
import argparse
import json
import os
from pathlib import Path
import re
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
from platform_core.college_profiles import normalize_college_data

parser = argparse.ArgumentParser()
parser.add_argument("--input", type=Path, required=True)
parser.add_argument("--output", type=Path, default=ROOT / "backend/fixtures/college-profiles.json")
args = parser.parse_args()
pages = json.loads((ROOT / "backend/fixtures/public-content.json").read_text(encoding="utf-8"))
college_paths = {str(uuid.UUID(int=int(page["path"].rsplit("-", 1)[1], 36))): page["path"] for page in pages if page["kind"] == "college"}
records = []
for row in json.loads(args.input.read_text(encoding="utf-8")):
    path = college_paths.get(row["id"])
    if not path:
        raise ValueError(f"No existing public URL for college {row['college_name']}")
    courses = []
    for index, course in enumerate(row.get("courses") or []):
        course = dict(course)
        candidate = next((page for page in pages if page["kind"] == "course" and page["path"].startswith(path + "/courses/") and page["path"].endswith(f"-{index}")), None)
        if candidate and re.sub(r"\s+", " ", candidate["heading"]).casefold().startswith(str(course.get("name", "")).casefold()):
            course["path"] = candidate["path"]
        courses.append(course)
    data = normalize_college_data({
        **{key: row.get(key) for key in ("city", "state", "affiliation", "fee_range", "images", "facilities", "website_url", "brochure_url")},
        "legacy_id": row["id"], "college_type": row.get("category"),
        "overview": row.get("description"), "summary": row.get("brief_description"), "courses": courses,
    })
    records.append({"path": path, "college_data": data})
records.sort(key=lambda record: record["path"])
if len(records) != len(college_paths):
    raise ValueError("The export does not cover every existing college URL.")
args.output.write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({"colleges": len(records), "photos": sum(len(r["college_data"]["images"]) for r in records), "course_groups": sum(len(r["college_data"]["courses"]) for r in records), "without_photos": [r["path"] for r in records if not r["college_data"]["images"]]}, indent=2))
