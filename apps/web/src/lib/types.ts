export type RoleName = "admin" | "developer" | "staff" | "seo" | "digital_marketing";
export interface CurrentUser {
  id: number;
  username: string;
  name: string;
  role: RoleName;
  capabilities: string[];
}
export interface Faq {
  question: string;
  answer: string;
}
export interface PageSummary {
  canonical_path?: string | null;
  degree_slugs?: string[];
  stream_slugs?: string[];
  path: string;
  kind: string;
  title: string;
  description: string;
  heading: string;
  updated_at?: string;
  legacy_updated_at?: string | null;
  reviewed_at?: string | null;
  image_url?: string;
  image_alt?: string;
  city?: string;
  state?: string;
  college_type?: string;
  category?: string;
  author?: string;
  published_at?: string;
  reading_minutes?: number;
}
export interface ContentPage extends PageSummary {
  deleted_at?: string | null;
  cms_category?: string;
  discovery_data?:
    | import("./discovery").ExamProfile
    | import("./discovery").ScholarshipProfile
    | import("./discovery").StreamProfile
    | import("./directory-types").DirectoryPageData;
  id: number;
  college_data?: CollegeData;
  blog_profile?: BlogProfile;
  body_html: string;
  faqs: Faq[];
  structured_data: Record<string, unknown>[];
  source_urls: string[];
  author: string;
  reviewed_by: string;
  published: boolean;
  indexable: boolean;
  feedback?: {
    id: string;
    kind: string;
    author_name: string;
    payload: { message: string; rating?: number };
    created_at: string;
  }[];
}
export interface BlogProfile {
  image_url: string;
  image_alt: string;
  category: string;
  author: string;
  published_at: string;
  reading_minutes: number;
  body_html: string;
  toc: { id: string; title: string }[];
}
export interface CollegeCourse {
  name: string;
  level: string;
  level_note: string;
  description: string;
  eligibility: string;
  admission_process: string;
  intake: string;
  entrance_exams: string[];
  curriculum: string[];
  career_opportunities: string[];
  official_url: string;
  brochure_url: string;
  path?: string;
  subcategories: { name: string; fee: string; duration: string }[];
}
export interface CollegeData {
  location_path?: string;
  city_path?: string;
  state_path?: string;
    photo_sources?: {image_url:string;source_url:string;source_page:string;label:string;checked_at:string}[];
  organization_type?: "CollegeOrUniversity" | "EducationalOrganization";
  institution_notice?: string;
  directory?: import("./directory-types").DirectoryReference;
  legacy_id?: string;
  city: string;
  state: string;
  college_type: string;
  affiliation: string;
  fee_range: string;
  overview: string;
  summary: string;
  website_url: string;
  brochure_url: string;
  images: string[];
  facilities: string[];
  courses: CollegeCourse[];
}
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  interest: string;
  message: string;
  source: string;
  source_page: string;
  owner: number | null;
  owner_name: string;
  stage: number | null;
  stage_name: string;
  next_follow_up: string | null;
  created_at: string;
  campaign_id: string;
  form_id: string;
  is_test: boolean;
}
export interface Stage {
  id: number;
  name: string;
  position: number;
  won: boolean;
  closed: boolean;
}
export interface Agent {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
}
export interface CrmOptions {
  stages: Stage[];
  agents: Agent[];
}
export interface FollowUp {
  id: number;
  lead: string;
  lead_name: string;
  owner: number | null;
  note: string;
  due_at: string;
  completed: boolean;
}
export interface Activity {
  id: number;
  actor_name: string;
  kind: string;
  note: string;
  created_at: string;
}
export interface TeamUser {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  role: number | null;
  role_name: string;
  role_slug: RoleName | null;
  is_active: boolean;
  can_manage: boolean;
  can_delete: boolean;
}
export interface PlatformRole {
  fixed_capabilities?: string[];
  allowed_capabilities?: string[];
  id: number;
  slug: RoleName;
  name: string;
  capabilities: string[];
  can_manage: boolean;
}
export interface RoleConfiguration {
  roles: PlatformRole[];
  capabilities: Record<string, string>;
}
export interface Overview {
  role: string;
  metrics: { label: string; value: number }[];
  recent_leads?: Lead[];
  by_source?: { source: string; count: number }[];
  content?: { total: number; published: number; unreviewed: number };
}
export interface SeoReport {
  pages: {
    id: number;
    path: string;
    title: string;
    kind: string;
    cms_category: string;
    published: boolean;
    issues: string[];
  }[];
  total: number;
  needs_review: number;
  guidance_checked: string;
  faq_note: string;
}
export interface ContentCategory {
  id: string;
  label: string;
  description: string;
  create_kind: string;
  total: number;
  published: number;
  drafts: number;
}
export interface ContentCategorySummary {
  categories: ContentCategory[];
  total: number;
}
export interface IntegrationReadiness {
  configured: boolean;
  webhook: string;
  requires: string[];
}
export interface SystemStatus {
  status: string;
  python: string;
  django: string;
  integrations: Record<string, IntegrationReadiness>;
  queue: { provider: string; status: string; count: number }[];
  recent_events: {
    id: number;
    provider: string;
    status: string;
    attempts: number;
    error_code: string;
    created_at: string;
  }[];
  audit: {
    action: string;
    actor__username: string | null;
    created_at: string;
  }[];
}
