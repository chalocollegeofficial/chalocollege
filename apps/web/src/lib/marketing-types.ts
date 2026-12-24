export interface Backlink {
  id: number; platform: string; title: string; target_url: string; source_url: string;
  anchor_text: string; campaign: string; status: string; link_type: string;
  checked_on: string | null; notes: string;
}
export interface Promotion {
  id: number; kind: string; title: string; description: string; target_page: number | null;
  target_label: string; destination_url: string; image_url: string; organizer: string;
  organizer_type: string; cta_label: string; placement: string; priority: number;
  enabled: boolean; starts_at: string | null; ends_at: string | null;
}
export interface PublicPromotion {
  id: number; kind: string; title: string; description: string; href: string;
  image_url: string; organizer: string; organizer_type: string; cta_label: string; label: string;
}
