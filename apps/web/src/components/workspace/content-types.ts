export const CONTENT_TYPES: Record<string, string> = {
  blog: "Blog article",
  college: "College profile",
  "college-location": "Campus location",
  directory: "Directory collection",
  course: "Course guide",
  "course-list": "Course collection",
  stream: "Course stream",
  exam: "Exam guide",
  scholarship: "Scholarship",
  pg: "Accommodation profile",
  guide: "Resource guide",
  page: "Website page",
};

export function contentTypeLabel(kind: string) {
  return CONTENT_TYPES[kind] || kind.replaceAll("-", " ");
}
