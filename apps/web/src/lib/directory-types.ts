export interface DirectoryProgramme {
  name: string; duration: string; fee: string; fee_heading?: string; period: string;
  eligibility: string; level?: string; academic_year?: string; fee_note?: string;
  source_url: string; official_source_url?: string; official_fee_verified: boolean;
}
export interface DirectoryReference {
  degree_slugs?: string[];
  stream_slugs?: string[];
  reference_photo_url?: string;
  source_label: string; source_url: string; courses_source_url: string; location_source_url?: string;
  checked_at: string; founded?: string; institution_type?: string; programmes: DirectoryProgramme[];
}
export interface DirectoryCollege {
  path: string; heading: string; description: string; city: string; state: string;
  city_path: string; state_slug: string; city_slug: string; college_type: string; image_url: string;
  degree_slugs: string[]; stream_slugs: string[]; programme_count: number; source_url: string; checked_at: string;
  fee_example: null | { course: string; amount: string; period: string; verified: boolean; academic_year?: string };
  fee_examples: Record<string,NonNullable<DirectoryCollege["fee_example"]>>;
}
export interface DirectoryChoice { name: string; slug: string; path: string; count: number; state?: string; state_slug?: string; stream?: string }
export interface DirectoryResult {
  count: number; total_colleges: number; programme_entries: number; page: number; total_pages: number;
  results: DirectoryCollege[]; filters: Record<string, string>; heading: string;
  facets: { states: DirectoryChoice[]; cities: DirectoryChoice[]; streams: DirectoryChoice[]; degrees: DirectoryChoice[]; types: string[] };
}
export interface DirectoryPageData {
  type: "directory"; view: "colleges" | "locations" | "courses" | "compare" | "state" | "city" | "stream" | "course";
  filters: Record<string,string>; college_count: number;
}
