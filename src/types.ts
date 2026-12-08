export interface User {
  id: number;
  full_name: string;
  email: string;
  role: 'customer' | 'seller' | 'support_staff' | 'email_admin' | 'admin' | 'super_admin';
  email_verified: number;
  avatar_url?: string;
  marketing_consent?: number;
  status?: string;
  created_at?: string;
}

export interface SellerProfile {
  id: number;
  user_id: number | null;
  store_name: string;
  slug: string;
  description: string;
  profile_image: string;
  country: string;
  payout_email: string;
  payout_method: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  followers_count: number;
  rating: number;
  product_count?: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
  product_count: number;
}

export interface MarketplaceEvent {
  event_name: string;
  product_count: number;
}

export interface Product {
  id: number;
  seller_id: number | null;
  seller_name?: string;
  seller_slug?: string;
  seller_bio?: string;
  seller_avatar?: string;
  seller_rating?: number;
  seller_followers?: number;
  title: string;
  slug: string;
  description: string;
  category_slug: string;
  category_name?: string;
  subcategory?: string;
  event_name?: string;
  price: number;
  discount_price: number | null;
  thumbnail_url: string;
  preview_images: string[];
  preview_file_url?: string;
  preview_aac_url?: string;
  original_filename?: string;
  file_format: string;
  file_size_label: string;
  license_type: string;
  version: string;
  features: string[];
  tags: string[];
  whats_included: string[];
  system_requirements?: string;
  page_count?: number | null;
  duration_seconds?: number | null;
  resolution?: string;
  status: 'draft' | 'pending' | 'published' | 'rejected' | 'archived';
  badge?: string;
  is_featured: number;
  sales_count: number;
  download_count: number;
  rating: number;
  review_count: number;
  is_demo?: number;
  editable_in_studio?: number;
  studio_access_tier?: string;
  supported_export_formats?: string[];
  created_at?: string;
}

export interface Review {
  id: number;
  product_id: number;
  reviewer_name: string;
  rating: number;
  title: string;
  comment: string;
  image_url?: string;
  verified_purchase: number;
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  title: string;
  price: number;
  file_format?: string;
  file_size_label?: string;
  thumbnail_url?: string;
  seller_earning?: number;
}

export interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  subtotal: number;
  discount_amount: number;
  coupon_code: string;
  total_amount: number;
  payment_provider: string;
  payment_reference: string;
  payment_status: string;
  order_status: string;
  created_at: string;
  items?: OrderItem[];
}

export interface DownloadItem {
  order_item_id: number;
  order_id: number;
  order_number: string;
  purchased_at: string;
  product_id: number;
  title: string;
  slug: string;
  category_slug?: string;
  file_format: string;
  file_size_label: string;
  thumbnail_url: string;
  version: string;
  times_downloaded: number;
  editable_in_studio?: number;
}

export interface BlogPost {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  author_name: string;
  cover_image: string;
  published_at: string;
}

export interface AppRelease {
  id: number;
  version: string;
  channel: string;
  platform: 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'chromebook' | 'web';
  title: string;
  min_os_version: string;
  file_path: string;
  external_url: string;
  file_size_label: string;
  sha256_checksum: string;
  release_notes: string;
  install_instructions: string;
  permissions: string[];
  is_latest: number;
  is_recommended: number;
  is_published: number;
  download_count: number;
  release_date: string;
  hasBinary?: boolean;
}

export interface StudioConfig {
  enabled: boolean;
  freeEditingAfterPurchase: boolean;
  defaultCredits: number;
  proMonthlyPrice: number;
  creditsPackPrice: number;
  creditsPackAmount: number;
  highResAddonPrice: number;
  aiModel: string;
  enabledAiTools: string[];
  allowedExports: string[];
  paypalUrl: string;
  paypalHostedButtonId: string;
  aiReady: boolean;
}

export interface StudioTemplate {
  id: number;
  name: string;
  slug: string;
  category: string;
  width: number;
  height: number;
  thumbnail_url: string;
  canvas_json: string;
  is_premium: number;
  is_active: number;
}

export interface DesignProject {
  id: number;
  user_id: number;
  product_id: number | null;
  template_id: number | null;
  title: string;
  canvas_json: string;
  preview_image_path: string;
  preview_image_url: string;
  width: number;
  height: number;
  background_color: string;
  is_favorite: number;
  edit_count: number;
  created_at: string;
  updated_at: string;
  product_title?: string;
  product_slug?: string;
  category_slug?: string;
}

export interface DesignExport {
  id: number;
  user_id: number;
  project_id: number | null;
  product_id: number | null;
  title: string;
  format: string;
  resolution_scale: number;
  width: number;
  height: number;
  file_size_bytes: number;
  created_at: string;
  project_title?: string;
}

export interface AiProcessingRequest {
  id: number;
  user_id: number;
  project_id: number | null;
  operation: string;
  prompt: string;
  model_used: string;
  credits_used: number;
  status: string;
  error_message: string;
  created_at: string;
}

export interface StudioEligibility {
  product: {
    id: number;
    title: string;
    slug: string;
    category_slug: string;
    file_format: string;
    resolution: string;
    thumbnail_url: string;
    editable_in_studio: number;
    studio_access_tier: string;
    supported_export_formats: string[];
    editable_template_json: string;
  };
  editable: boolean;
  purchased: boolean;
  isAdmin: boolean;
  studioPlan: string;
  aiCredits: number;
  assetUrl: string | null;
}
