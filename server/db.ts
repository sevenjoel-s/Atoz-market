import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ensureStarterDigitalAssets } from './seedFiles.ts';
import { seedAttachedDigitalCollections } from './seedGraphicCollections.ts';
import { seedApparelAndBotanicalCollections } from './seedApparelAndBotanical.ts';
import { seedSeasonalAndWallpaperCollections } from './seedSeasonalAndWallpapers.ts';
import { seedMobileCoverDesigns } from './seedMobileCovers.ts';
import { seedStudioTemplates } from './seedStudioTemplates.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'atoz_market.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = DELETE;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initializeDatabase() {
  ensureStarterDigitalAssets();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      email_verified INTEGER NOT NULL DEFAULT 0,
      avatar_url TEXT DEFAULT '',
      marketing_consent INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      ip_address TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      target_email TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sellers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      store_name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      profile_image TEXT DEFAULT '',
      country TEXT DEFAULT 'United States',
      payout_email TEXT NOT NULL,
      payout_method TEXT DEFAULT 'PayPal',
      status TEXT NOT NULL DEFAULT 'pending',
      followers_count INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 5.0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS seller_follows (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seller_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, seller_id)
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      icon TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER REFERENCES sellers(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      subcategory TEXT DEFAULT '',
      event_name TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL,
      discount_price REAL DEFAULT NULL,
      thumbnail_url TEXT NOT NULL,
      preview_images_json TEXT NOT NULL DEFAULT '[]',
      preview_file_url TEXT DEFAULT '',
      preview_aac_url TEXT DEFAULT '',
      private_file_path TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      file_format TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      file_size_label TEXT NOT NULL DEFAULT '1.2 MB',
      license_type TEXT NOT NULL DEFAULT 'Commercial License',
      version TEXT NOT NULL DEFAULT '1.0.0',
      features_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      whats_included_json TEXT NOT NULL DEFAULT '[]',
      system_requirements TEXT DEFAULT '',
      page_count INTEGER DEFAULT NULL,
      duration_seconds INTEGER DEFAULT NULL,
      resolution TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published',
      badge TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      sales_count INTEGER NOT NULL DEFAULT 0,
      download_count INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 5.0,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL DEFAULT 'percent',
      discount_value REAL NOT NULL,
      min_purchase REAL NOT NULL DEFAULT 0,
      max_uses INTEGER DEFAULT NULL,
      used_count INTEGER NOT NULL DEFAULT 0,
      category_slug TEXT DEFAULT '',
      expires_at TEXT DEFAULT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      coupon_code TEXT DEFAULT '',
      tax_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      payment_provider TEXT NOT NULL DEFAULT 'paypal',
      payment_reference TEXT DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      order_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      seller_id INTEGER REFERENCES sellers(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      price REAL NOT NULL,
      commission_rate REAL NOT NULL DEFAULT 20,
      platform_fee REAL NOT NULL DEFAULT 0,
      seller_earning REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      transaction_ref TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL,
      raw_meta_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS download_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      downloads_used INTEGER NOT NULL DEFAULT 0,
      max_downloads INTEGER NOT NULL DEFAULT 5,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS download_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      ip_address TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      downloaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS seller_payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      method TEXT NOT NULL DEFAULT 'PayPal',
      destination TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      reference_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      processed_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS refund_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS content_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      reporter_email TEXT NOT NULL,
      report_type TEXT NOT NULL DEFAULT 'copyright',
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'Customer Support',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      author_name TEXT NOT NULL,
      cover_image TEXT NOT NULL,
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT DEFAULT '',
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Email Management System Tables
    CREATE TABLE IF NOT EXISTS email_providers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_key TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      smtp_host TEXT DEFAULT '',
      smtp_port INTEGER NOT NULL DEFAULT 587,
      smtp_user TEXT DEFAULT '',
      smtp_pass_enc TEXT DEFAULT '',
      encryption TEXT NOT NULL DEFAULT 'TLS',
      from_email TEXT DEFAULT 'noreply@atozmarket.com',
      from_name TEXT DEFAULT 'ATOZ Market',
      reply_to TEXT DEFAULT 'support@atozmarket.com',
      is_active INTEGER NOT NULL DEFAULT 0,
      verified_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      subject TEXT NOT NULL,
      heading TEXT NOT NULL,
      body_html TEXT NOT NULL,
      cta_label TEXT DEFAULT '',
      cta_url_var TEXT DEFAULT '{{website_url}}',
      category TEXT NOT NULL DEFAULT 'Account',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT DEFAULT '',
      group_name TEXT NOT NULL DEFAULT 'General',
      consented INTEGER NOT NULL DEFAULT 1,
      unsubscribed INTEGER NOT NULL DEFAULT 0,
      subscribed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      subject TEXT NOT NULL,
      template_key TEXT NOT NULL,
      subscriber_group TEXT NOT NULL DEFAULT 'All',
      content_html TEXT NOT NULL,
      banner_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      scheduled_at TEXT DEFAULT NULL,
      total_recipients INTEGER NOT NULL DEFAULT 0,
      sent_count INTEGER NOT NULL DEFAULT 0,
      delivered_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_campaign_recipients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      sent_at TEXT DEFAULT NULL,
      error_message TEXT DEFAULT '',
      UNIQUE(campaign_id, email)
    );

    CREATE TABLE IF NOT EXISTS email_delivery_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_email TEXT NOT NULL,
      template_key TEXT NOT NULL,
      provider_key TEXT NOT NULL,
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      provider_message_id TEXT DEFAULT '',
      error_detail TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_bounces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      reason TEXT NOT NULL,
      bounce_type TEXT NOT NULL DEFAULT 'hard',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_unsubscribes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      reason TEXT DEFAULT 'User unsubscribed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_automation_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      template_key TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      delay_minutes INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Multi-Platform App Releases & Downloads
    CREATE TABLE IF NOT EXISTS app_releases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'Stable',
      platform TEXT NOT NULL,
      title TEXT NOT NULL,
      min_os_version TEXT NOT NULL,
      file_path TEXT DEFAULT '',
      external_url TEXT DEFAULT '',
      file_size_label TEXT DEFAULT '',
      sha256_checksum TEXT DEFAULT '',
      release_notes TEXT NOT NULL,
      install_instructions TEXT NOT NULL,
      permissions_json TEXT NOT NULL DEFAULT '[]',
      is_latest INTEGER NOT NULL DEFAULT 1,
      is_recommended INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      download_count INTEGER NOT NULL DEFAULT 0,
      release_date TEXT NOT NULL DEFAULT (date('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_downloads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      release_id INTEGER NOT NULL REFERENCES app_releases(id) ON DELETE CASCADE,
      platform TEXT NOT NULL,
      user_agent TEXT DEFAULT '',
      downloaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ATOZ Design Studio Tables
    CREATE TABLE IF NOT EXISTS studio_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      width INTEGER NOT NULL DEFAULT 1080,
      height INTEGER NOT NULL DEFAULT 1080,
      thumbnail_url TEXT DEFAULT '',
      canvas_json TEXT NOT NULL,
      is_premium INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS design_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      template_id INTEGER REFERENCES studio_templates(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      canvas_json TEXT NOT NULL,
      preview_image_path TEXT DEFAULT '',
      preview_image_url TEXT DEFAULT '',
      width INTEGER NOT NULL DEFAULT 1080,
      height INTEGER NOT NULL DEFAULT 1080,
      background_color TEXT DEFAULT '#FFFFFF',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      edit_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS design_exports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_id INTEGER REFERENCES design_projects(id) ON DELETE SET NULL,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      title TEXT NOT NULL DEFAULT 'Customized Design',
      format TEXT NOT NULL,
      resolution_scale INTEGER NOT NULL DEFAULT 1,
      width INTEGER NOT NULL DEFAULT 1080,
      height INTEGER NOT NULL DEFAULT 1080,
      file_path TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_processing_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_id INTEGER REFERENCES design_projects(id) ON DELETE SET NULL,
      operation TEXT NOT NULL,
      prompt TEXT DEFAULT '',
      model_used TEXT DEFAULT '',
      credits_used INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'completed',
      error_message TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS studio_plan_purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_type TEXT NOT NULL,
      amount REAL NOT NULL,
      credits_granted INTEGER NOT NULL DEFAULT 0,
      payment_provider TEXT NOT NULL DEFAULT 'paypal',
      payment_reference TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      confirmed_at TEXT DEFAULT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug);
    CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_download_tokens_hash ON download_tokens(token_hash);
    CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_delivery_logs(status);
    CREATE INDEX IF NOT EXISTS idx_design_projects_user ON design_projects(user_id);
    CREATE INDEX IF NOT EXISTS idx_design_exports_user ON design_exports(user_id);
  `);

  // Ensure schema upgrades for existing databases
  const productCols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  if (!productCols.some((c) => c.name === 'event_name')) {
    db.exec("ALTER TABLE products ADD COLUMN event_name TEXT NOT NULL DEFAULT ''");
  }
  if (!productCols.some((c) => c.name === 'preview_aac_url')) {
    db.exec("ALTER TABLE products ADD COLUMN preview_aac_url TEXT DEFAULT ''");
  }
  if (!productCols.some((c) => c.name === 'editable_in_studio')) {
    db.exec('ALTER TABLE products ADD COLUMN editable_in_studio INTEGER NOT NULL DEFAULT 0');
  }
  if (!productCols.some((c) => c.name === 'studio_access_tier')) {
    db.exec("ALTER TABLE products ADD COLUMN studio_access_tier TEXT NOT NULL DEFAULT 'included'");
  }
  if (!productCols.some((c) => c.name === 'editable_template_json')) {
    db.exec("ALTER TABLE products ADD COLUMN editable_template_json TEXT DEFAULT ''");
  }
  if (!productCols.some((c) => c.name === 'supported_export_formats')) {
    db.exec(
      `ALTER TABLE products ADD COLUMN supported_export_formats TEXT DEFAULT '["png","transparent-png","jpg","jpeg","webp","pdf","svg"]'`
    );
  }

  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'ai_credits')) {
    db.exec('ALTER TABLE users ADD COLUMN ai_credits INTEGER NOT NULL DEFAULT 10');
  }
  if (!userCols.some((c) => c.name === 'studio_plan')) {
    db.exec("ALTER TABLE users ADD COLUMN studio_plan TEXT NOT NULL DEFAULT 'free'");
  }
  if (!userCols.some((c) => c.name === 'studio_plan_expires_at')) {
    db.exec('ALTER TABLE users ADD COLUMN studio_plan_expires_at TEXT DEFAULT NULL');
  }
  if (!userCols.some((c) => c.name === 'studio_access')) {
    db.exec('ALTER TABLE users ADD COLUMN studio_access INTEGER NOT NULL DEFAULT 1');
  }

  const orderItemCols = db.prepare('PRAGMA table_info(order_items)').all() as Array<{ name: string }>;
  if (!orderItemCols.some((c) => c.name === 'editing_entitled')) {
    db.exec('ALTER TABLE order_items ADD COLUMN editing_entitled INTEGER NOT NULL DEFAULT 1');
  }
  if (!orderItemCols.some((c) => c.name === 'editing_tier')) {
    db.exec("ALTER TABLE order_items ADD COLUMN editing_tier TEXT NOT NULL DEFAULT 'included'");
  }

  seedInitialData();
}

function seedInitialData() {
  // Default platform settings
  const defaultSettings: Array<[string, string]> = [
    ['commission_rate', '20'],
    ['default_download_limit', '5'],
    ['token_expiry_hours', '72'],
    ['paypal_link', 'https://www.paypal.com/ncp/payment/ERGCM7QQCC36W'],
    ['paypal_hosted_button_id', 'ERGCM7QQCC36W'],
    ['support_email', 'support@atozmarket.com'],
    ['site_name', 'ATOZ Market'],
    ['tagline', 'Discover. Download. Create.'],
    ['verification_expiry_minutes', '30'],
    ['studio_enabled', '1'],
    ['studio_free_editing_after_purchase', '1'],
    ['studio_default_credits', '10'],
    ['studio_pro_monthly_price', '14.99'],
    ['studio_credits_pack_price', '9.99'],
    ['studio_credits_pack_amount', '50'],
    ['studio_highres_addon_price', '4.99'],
    ['studio_ai_model', 'gemini-3.1-flash-lite-image'],
    [
      'studio_enabled_ai_tools_json',
      JSON.stringify([
        'remove_bg',
        'replace_bg',
        'enhance',
        'upscale',
        'remove_object',
        'replace_object',
        'restore',
        'expand',
        'generate',
        'img2img',
        'custom_prompt',
        'design_copy',
      ]),
    ],
    [
      'studio_allowed_exports',
      JSON.stringify(['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg']),
    ],
    ['studio_max_storage_mb', '250'],
  ];
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of defaultSettings) {
    insertSetting.run(k, v);
  }
  // Upgrade previous PayPal Hosted Button ID to the latest ERGCM7QQCC36W button
  db.prepare(
    "UPDATE platform_settings SET value = 'https://www.paypal.com/ncp/payment/ERGCM7QQCC36W' WHERE key = 'paypal_link' AND value LIKE '%E5UA4KSL9FVFU%'"
  ).run();
  db.prepare(
    "UPDATE platform_settings SET value = 'ERGCM7QQCC36W' WHERE key = 'paypal_hosted_button_id' AND value = 'E5UA4KSL9FVFU'"
  ).run();

  // Categories (18 categories from brief)
  const categories = [
    ['eBooks', 'ebooks', 'BookOpen', 'Business guides, marketing playbooks, and digital publications'],
    ['Images', 'images', 'Image', 'High-resolution photography, stock shots, and visual bundles'],
    ['Music', 'music', 'Music', 'Royalty-free soundtracks, cinematic scores, and stems'],
    ['Videos', 'videos', 'Video', '4K motion graphics, reels templates, and stock footage'],
    ['Graphics', 'graphics', 'Palette', 'Brand kits, illustrations, and social media packs'],
    ['Templates', 'templates', 'LayoutTemplate', 'Web UI kits, landing pages, and creative layouts'],
    ['Documents', 'documents', 'FileText', 'Contracts, SOP playbooks, and editable business docs'],
    ['Presentations', 'presentations', 'Presentation', 'Pitch decks, keynotes, and modern slide systems'],
    ['Fonts', 'fonts', 'Type', 'Display typefaces, variable fonts, and editorial families'],
    ['Icons', 'icons', 'Sparkles', 'Pixel-perfect vector icon libraries for apps and web'],
    ['Wallpapers', 'wallpapers', 'Monitor', '4K/5K desktop and mobile studio backgrounds'],
    ['Presets', 'presets', 'SlidersHorizontal', 'Lightroom XMP, LUTs, and audio mastering presets'],
    ['Audio', 'audio', 'Headphones', 'Sound effects, podcast intros, and ambient loops'],
    ['Courses', 'courses', 'GraduationCap', 'Self-paced creator workshops and technical guides'],
    ['Software', 'software', 'Code2', 'Developer boilerplates, scripts, and productivity tools'],
    ['3D Assets', '3d-assets', 'Box', 'GLTF models, PBR textures, and architectural scenes'],
    ['Business Resources', 'business-resources', 'Briefcase', 'Financial models, CRM sheets, and agency kits'],
    ['Educational Materials', 'educational-materials', 'BookMarked', 'Study guides, lesson plans, and printable workbooks'],
    ['Artwork', 'artwork', 'Palette', 'Original digital paintings, fine art illustrations, wall art murals, and collector prints'],
    ['Posters', 'posters', 'Frame', 'Printable vintage travel posters, lunar art, surrealist wall decor, and retro illustrations'],
    ['T-Shirts Design', 't-shirts-design', 'Shirt', 'Print-ready apparel graphics, mascot emblems, chest badges, and streetwear tee artwork'],
    ['Mobile Cover Design', 'mobile-cover-design', 'Smartphone', 'Print-ready mobile cover designs sized for all iPhone, Samsung Galaxy, and Android phone models'],
  ];
  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO categories (name, slug, icon, description) VALUES (?, ?, ?, ?)'
  );
  for (const cat of categories) {
    insertCat.run(...cat);
  }

  // Demo Sellers (only insert if sellers table is empty)
  const sellerCount = (db.prepare('SELECT COUNT(*) as c FROM sellers').get() as { c: number }).c;
  if (sellerCount === 0) {
    const insertSeller = db.prepare(`
      INSERT INTO sellers (user_id, store_name, slug, description, profile_image, country, payout_email, payout_method, status, followers_count, rating)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertSeller.run(
      null,
      'ATOZ Originals Studio',
      'atoz-originals',
      'Curated flagship digital resources, business playbooks, and brand systems produced by the ATOZ creative team.',
      '/assets/aistudio/Atoz_app_icon_1b4e4c10.png',
      'United States',
      'studio@atozmarket.com',
      'PayPal',
      'approved',
      1420,
      4.9
    );
    insertSeller.run(
      null,
      'Nordic Frame Audio & Lens',
      'nordic-frame',
      'Cinematic soundtracks, ambient stems, and alpine landscape photography collections for filmmakers and creators.',
      '/src/assets/images/product_music_cinematic_1796622065060.webp',
      'Sweden',
      'hello@nordicframe.example',
      'PayPal',
      'approved',
      890,
      4.8
    );
    insertSeller.run(
      null,
      'PixelCraft UI Lab',
      'pixelcraft-ui',
      'Modern web UI systems, social marketing packs, and 3D architectural primitives built for agencies.',
      '/src/assets/images/product_3d_assets_1796622066341.webp',
      'Canada',
      'creators@pixelcraft.example',
      'PayPal',
      'approved',
      1150,
      4.9
    );
  }

  // Catalog Products covering ALL 18 categories with clear pricing (INSERT OR IGNORE keeps existing data intact while ensuring every category has priced products)
  {
    const sellers = db.prepare('SELECT id, slug FROM sellers').all() as Array<{ id: number; slug: string }>;
    const s1 = sellers.find((s) => s.slug === 'atoz-originals')?.id ?? 1;
    const s2 = sellers.find((s) => s.slug === 'nordic-frame')?.id ?? 1;
    const s3 = sellers.find((s) => s.slug === 'pixelcraft-ui')?.id ?? 1;

    const insertProd = db.prepare(`
      INSERT OR IGNORE INTO products (
        seller_id, title, slug, description, category_slug, subcategory,
        price, discount_price, thumbnail_url, preview_images_json, preview_file_url,
        private_file_path, original_filename, file_format, file_size_bytes, file_size_label,
        license_type, version, features_json, tags_json, whats_included_json,
        system_requirements, page_count, duration_seconds, resolution,
        status, badge, is_featured, sales_count, download_count, rating, review_count, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProd.run(
      s1,
      'The Ultimate Digital Marketing Guide',
      'ultimate-digital-marketing-guide',
      'A complete 120-page strategic playbook covering brand positioning, paid acquisition, organic SEO systems, and retention automation for modern digital businesses.',
      'ebooks',
      'Marketing & Growth',
      29.99,
      19.99,
      '/src/assets/images/product_ebook_marketing_1796622064688.webp',
      JSON.stringify(['/src/assets/images/product_ebook_marketing_1796622064688.webp']),
      '',
      'demo-digital-marketing-guide.pdf',
      'Ultimate-Digital-Marketing-Guide-2026.pdf',
      'PDF',
      4820000,
      '4.8 MB',
      'Commercial & Personal License',
      '2.4.0',
      JSON.stringify(['120 structured editorial pages', 'Actionable funnel checklists', 'Ad testing matrices', 'Lifetime updates']),
      JSON.stringify(['ebook', 'marketing', 'seo', 'growth', 'pdf']),
      JSON.stringify(['High-res interactive PDF', 'Printable workbook pages', 'Campaign KPI spreadsheet']),
      'Any PDF reader (Adobe Acrobat, Apple Books, Chrome)',
      120,
      null,
      'Print & Retina Ready',
      'published',
      'Bestseller',
      1,
      342,
      410,
      4.9,
      48,
      1
    );

    insertProd.run(
      s2,
      'Cinematic Background Music Pack',
      'cinematic-background-music-pack',
      'Royalty-free orchestral and ambient synth cues mastered at 24-bit/48kHz WAV for YouTube creators, indie films, trailers, and commercial brand stories.',
      'music',
      'Cinematic & Ambient',
      18.99,
      12.99,
      '/src/assets/images/product_music_cinematic_1796622065060.webp',
      JSON.stringify(['/src/assets/images/product_music_cinematic_1796622065060.webp']),
      '/storage/previews/preview-cinematic-music-30s.mp3',
      'demo-cinematic-music-pack.wav',
      'Cinematic-Background-Music-Master.wav',
      'WAV',
      24500000,
      '24.5 MB',
      'Royalty-Free Commercial License',
      '1.2.0',
      JSON.stringify(['Lossless 24-bit WAV master', 'MP3 320 kbps edition included', '30s MP3/AAC streaming preview', 'YouTube & Broadcast cleared']),
      JSON.stringify(['music', 'cinematic', 'audio', 'wav', 'soundtrack']),
      JSON.stringify(['Original Master WAV File', 'MP3 320 kbps Export', 'License certificate PDF']),
      'Compatible with Premiere Pro, DaVinci Resolve, Final Cut, Logic Pro',
      null,
      185,
      '24-bit 48kHz Stereo',
      'published',
      'Bestseller',
      1,
      275,
      320,
      4.9,
      36,
      1
    );

    insertProd.run(
      s2,
      'Premium Nature Photography Collection',
      'premium-nature-photography-collection',
      '25 high-dynamic-range alpine lake, mountain sunrise, and forest textures shot on full-frame medium format for editorial layouts, websites, and wall prints.',
      'images',
      'Landscape & Editorial',
      14.99,
      9.99,
      '/src/assets/images/product_nature_photo_1796622065240.webp',
      JSON.stringify(['/src/assets/images/product_nature_photo_1796622065240.webp']),
      '',
      'demo-nature-photography-pack.svg',
      'Nature-Photography-Master-Collection.svg',
      'SVG / JPG',
      18400000,
      '18.4 MB',
      'Extended Commercial License',
      '1.0.0',
      JSON.stringify(['6000x4000px ultra-sharp masters', 'Color-graded & raw profiles', 'Editorial & web ready', 'Scalable master vector cover']),
      JSON.stringify(['images', 'photography', 'nature', 'landscape', '4k']),
      JSON.stringify(['25 Master High-Res Photos', 'Vector scenic poster', 'Usage rights document']),
      'Any image viewer, Photoshop, Figma, Canva',
      null,
      null,
      '6000 × 4000 px',
      'published',
      'Sale',
      1,
      198,
      245,
      4.8,
      29,
      1
    );

    insertProd.run(
      s3,
      'Social Media Video Templates 4K',
      'social-media-video-templates',
      'Dynamic 4K motion graphics, vertical reels, transitions, and color LUTs built for creative agencies and fast-growing brands.',
      'videos',
      'Motion Graphics',
      34.99,
      24.99,
      '/src/assets/images/product_video_templates_1796622065700.webp',
      JSON.stringify(['/src/assets/images/product_video_templates_1796622065700.webp']),
      '',
      'demo-video-motion-kit.json',
      'Social-Media-Video-Templates-4K.json',
      'MP4 / JSON',
      64000000,
      '64.0 MB',
      'Agency Commercial License',
      '3.1.0',
      JSON.stringify(['4K 60fps clean timelines', '24 animated callouts', '3 custom cinema LUTs', 'Drag & drop modular scenes']),
      JSON.stringify(['videos', 'motion', 'templates', 'reels', '4k']),
      JSON.stringify(['4K Video Preset Manifest', 'Color LUT definitions', 'Transition timing map']),
      'Premiere Pro 2024+, DaVinci Resolve 18+, After Effects',
      null,
      45,
      '3840 × 2160 (4K)',
      'published',
      'New',
      1,
      164,
      180,
      4.8,
      21,
      1
    );

    insertProd.run(
      s3,
      'Creative Agency Social Media Kit',
      'creative-agency-social-media-kit',
      'Multi-layout Instagram carousel, story, and mobile showcase kit styled in signature Royal Blue, Cyan, and Crisp White typography.',
      'graphics',
      'Social Media Kits',
      19.00,
      14.99,
      '/assets/aistudio/brand_color_6e603d26.webp',
      JSON.stringify(['/assets/aistudio/brand_color_6e603d26.webp']),
      '',
      'demo-social-media-templates.html',
      'Creative-Agency-Social-Kit.html',
      'HTML / FIG',
      8200000,
      '8.2 MB',
      'Commercial License',
      '2.0.0',
      JSON.stringify(['36 modular social grid posts', 'Mobile 9:16 story mockups', 'Royal Blue & Cyan brand palette', 'Fully editable layout code']),
      JSON.stringify(['graphics', 'social media', 'agency', 'branding', 'templates']),
      JSON.stringify(['Editable HTML/CSS Grid Kit', 'Brand typography spec', 'Color token sheet']),
      'Figma, Sketch, Adobe XD, or modern web browser',
      null,
      null,
      '1080 × 1080 & 1080 × 1920',
      'published',
      'Bestseller',
      1,
      230,
      280,
      4.9,
      34,
      1
    );

    insertProd.run(
      s3,
      'Modern Business Presentation & Web UI',
      'modern-business-presentation',
      'Clean corporate service pages, team grids, about sections, and executive pitch layouts crafted for agencies and B2B consultants.',
      'templates',
      'Web & Pitch Templates',
      22.00,
      14.99,
      '/assets/aistudio/brand_color_tem_81df09b8.webp',
      JSON.stringify(['/assets/aistudio/brand_color_tem_81df09b8.webp']),
      '',
      'demo-web-ui-presentation.html',
      'Modern-Business-Presentation-Kit.html',
      'HTML / PPTX',
      11500000,
      '11.5 MB',
      'Commercial License',
      '1.5.0',
      JSON.stringify(['5 complete page architectures', 'Figma, Sketch & XD compatible', 'Responsive grid tokens', 'Executive presentation ready']),
      JSON.stringify(['templates', 'presentation', 'ui', 'business', 'figma']),
      JSON.stringify(['5 Responsive HTML Templates', 'Design system tokens', 'Slide grid structure']),
      'Figma, Sketch, Adobe XD, PowerPoint, or Browser',
      60,
      null,
      '1440px Desktop & Mobile',
      'published',
      'Popular',
      1,
      189,
      215,
      4.9,
      27,
      1
    );

    insertProd.run(
      s1,
      'Modern Business eBook — Ops & Scale',
      'modern-business-ebook',
      'A crisp 120-page practical manual on unit economics, operational SOPs, and digital distribution frameworks.',
      'business-resources',
      'Business Strategy',
      19.99,
      14.99,
      '/src/assets/images/product_ebook_marketing_1796622064688.webp',
      JSON.stringify(['/src/assets/images/product_ebook_marketing_1796622064688.webp']),
      '',
      'demo-modern-business-ebook.pdf',
      'Modern-Business-eBook-120p.pdf',
      'PDF',
      3900000,
      '3.9 MB',
      'Single & Team License',
      '1.1.0',
      JSON.stringify(['Digital PDF • 120 Pages', 'Financial forecasting checklists', 'B2B pricing templates']),
      JSON.stringify(['business', 'ebook', 'pdf', 'operations']),
      JSON.stringify(['120-Page Digital PDF', 'Quick-reference summary sheet']),
      'Any PDF viewer',
      120,
      null,
      'A4 / US Letter Digital',
      'published',
      'Bestseller',
      0,
      156,
      192,
      4.9,
      19,
      1
    );

    insertProd.run(
      s3,
      'Geometric 3D Architectural Primitives',
      'geometric-3d-architectural-primitives',
      'Isometric matte ceramic, brushed royal blue metal, and gold sculptural 3D assets ready for hero renders and WebGL scenes.',
      '3d-assets',
      'Isometric & WebGL',
      28.00,
      21.00,
      '/src/assets/images/product_3d_assets_1796622066341.webp',
      JSON.stringify(['/src/assets/images/product_3d_assets_1796622066341.webp']),
      '',
      'demo-3d-architectural-pack.gltf',
      'Geometric-3D-Primitives.gltf',
      'GLTF / OBJ',
      31200000,
      '31.2 MB',
      'Commercial License',
      '1.0.0',
      JSON.stringify(['GLTF 2.0 web-ready meshes', 'Clean UV unwrapped geometry', 'PBR metallic & ceramic shaders']),
      JSON.stringify(['3d', 'gltf', 'isometric', 'blender', 'webgl']),
      JSON.stringify(['GLTF 2.0 Scene File', 'Material configuration JSON']),
      'Blender 3.6+, Three.js, Cinema 4D, Spline',
      null,
      null,
      '4K PBR Textures',
      'published',
      'New',
      0,
      92,
      104,
      4.8,
      14,
      1
    );

    insertProd.run(
      s2,
      'Ambient Lo-Fi Creator Stems',
      'ambient-lofi-creator-stems',
      'Warm analog Rhodes chords and subtle tape texture loops tailored for coding streams, podcasts, and study videos.',
      'audio',
      'Loops & Stems',
      11.99,
      8.99,
      '/src/assets/images/product_music_cinematic_1796622065060.webp',
      JSON.stringify(['/src/assets/images/product_music_cinematic_1796622065060.webp']),
      '/storage/previews/preview-ambient-lofi-30s.mp3',
      'demo-ambient-lofi-stems.wav',
      'Ambient-LoFi-Creator-Stems.wav',
      'WAV',
      16800000,
      '16.8 MB',
      'Royalty-Free License',
      '1.0.0',
      JSON.stringify(['Lossless WAV master loop', 'MP3 320 kbps download included', '30s MP3/AAC preview stream']),
      JSON.stringify(['audio', 'lofi', 'podcast', 'stems']),
      JSON.stringify(['Master WAV Loop', 'MP3 320 kbps Version', 'BPM & Key metadata']),
      'Any DAW or video editor',
      null,
      140,
      '24-bit Stereo WAV',
      'published',
      'Sale',
      0,
      112,
      138,
      4.7,
      16,
      1
    );

    insertProd.run(
      s1,
      'Editorial Film Lightroom Presets',
      'editorial-film-lightroom-presets',
      '15 calibrated Lightroom XMP color profiles for crisp skin tones, architectural balance, and travel photography.',
      'presets',
      'Photo Presets',
      16.00,
      11.50,
      '/src/assets/images/product_nature_photo_1796622065240.webp',
      JSON.stringify(['/src/assets/images/product_nature_photo_1796622065240.webp']),
      '',
      'demo-lightroom-presets-pack.xmp',
      'Editorial-Film-Presets.xmp',
      'XMP',
      1250000,
      '1.25 MB',
      'Commercial License',
      '1.3.0',
      JSON.stringify(['15 XMP Desktop & Mobile profiles', 'Balanced contrast curve', 'One-click color grading']),
      JSON.stringify(['presets', 'lightroom', 'xmp', 'photography']),
      JSON.stringify(['XMP Preset Profile', 'Installation guide']),
      'Adobe Lightroom Classic, Lightroom CC, Camera Raw',
      null,
      null,
      'RAW & JPG Compatible',
      'published',
      'New',
      0,
      134,
      162,
      4.8,
      18,
      1
    );

    // Additional priced catalog products so ALL 18 categories are richly populated
    insertProd.run(
      s1,
      'Agency Contract, NDA & Licensing Documents Pack',
      'agency-contract-nda-documents-pack',
      'Lawyer-reviewed Master Services Agreement, Mutual NDA, Scope Change Addendum, and Commercial Asset Licensing templates ready to customize.',
      'documents',
      'Contracts & Legal',
      24.00,
      16.99,
      '/assets/aistudio/brand_color_tem_81df09b8.webp',
      JSON.stringify(['/assets/aistudio/brand_color_tem_81df09b8.webp']),
      '',
      'demo-agency-contracts-pack.pdf',
      'Agency-Contracts-NDA-Pack.pdf',
      'PDF',
      2450000,
      '2.45 MB',
      'Commercial Agency License',
      '2.1.0',
      JSON.stringify(['MSA, NDA & Licensing templates', 'Clear payment milestone clauses', 'Ready for digital signature']),
      JSON.stringify(['documents', 'contracts', 'nda', 'agency', 'pdf']),
      JSON.stringify(['Master Contracts PDF', 'Client onboarding checklist']),
      'Adobe Acrobat, Google Docs, Word, Preview',
      42,
      null,
      'A4 & US Letter',
      'published',
      'Popular',
      0,
      118,
      144,
      4.9,
      15,
      1
    );

    insertProd.run(
      s3,
      'Series-A Startup Pitch Deck System',
      'series-a-startup-pitch-deck-system',
      '40 investor-ready pitch slides featuring traction charts, unit economics tables, market sizing visuals, and product roadmaps.',
      'presentations',
      'Investor & Keynote Decks',
      29.00,
      18.99,
      '/assets/aistudio/brand_color_tem_81df09b8.webp',
      JSON.stringify(['/assets/aistudio/brand_color_tem_81df09b8.webp']),
      '',
      'demo-pitch-deck-slides.html',
      'Series-A-Pitch-Deck-System.html',
      'HTML / PPTX',
      14200000,
      '14.2 MB',
      'Commercial License',
      '1.4.0',
      JSON.stringify(['40 modular slide layouts', '16:9 HD & 4K crisp scaling', 'Light & Dark mode master slides']),
      JSON.stringify(['presentations', 'pitch deck', 'slides', 'startup', 'keynote']),
      JSON.stringify(['40 Slide Deck Kit', 'Chart & KPI layouts']),
      'PowerPoint, Keynote, Google Slides, Web Browser',
      40,
      null,
      '1920 × 1080 (16:9)',
      'published',
      'Bestseller',
      0,
      149,
      176,
      4.9,
      22,
      1
    );

    insertProd.run(
      s3,
      'ATOZ Display Sans — Variable Font Family',
      'atoz-display-sans-font-family',
      'Geometric neo-grotesque display typeface engineered for sharp SaaS headings, branding systems, and high-legibility UI numbers.',
      'fonts',
      'Display & Sans-Serif',
      26.00,
      17.50,
      '/assets/aistudio/brand_color_6e603d26.webp',
      JSON.stringify(['/assets/aistudio/brand_color_6e603d26.webp']),
      '',
      'demo-atoz-sans-font-pack.svg',
      'ATOZ-Display-Sans-Specimen.svg',
      'SVG / OTF',
      5600000,
      '5.6 MB',
      'Desktop & Web Commercial License',
      '1.1.0',
      JSON.stringify(['Weights 400 to 800', 'Tabular lining numerals', 'Full Latin & punctuation glyph set']),
      JSON.stringify(['fonts', 'typography', 'sans-serif', 'display', 'branding']),
      JSON.stringify(['Font Specimen Master', 'Kerning & pairing chart']),
      'macOS, Windows, Figma, CSS @font-face',
      null,
      null,
      'Vector Typeface',
      'published',
      'New',
      0,
      88,
      102,
      4.8,
      12,
      1
    );

    insertProd.run(
      s3,
      'Minimalist 240 Vector Icons UI Library',
      'minimalist-240-vector-icons-library',
      '240 pixel-snapped SVG interface icons crafted on a strict 24px grid with consistent 2px strokes for web apps, dashboards, and mobile UI.',
      'icons',
      'UI & App Icons',
      15.00,
      9.99,
      '/assets/aistudio/brand_color_6e603d26.webp',
      JSON.stringify(['/assets/aistudio/brand_color_6e603d26.webp']),
      '',
      'demo-vector-icons-240-pack.svg',
      'Minimalist-240-Vector-Icons.svg',
      'SVG',
      3200000,
      '3.2 MB',
      'Unlimited Projects License',
      '2.0.0',
      JSON.stringify(['240 crisp SVG icons', '24×24px strict pixel grid', 'Editable stroke width & color']),
      JSON.stringify(['icons', 'svg', 'ui', 'design system', 'vector']),
      JSON.stringify(['240 SVG Icon Set', 'Grid alignment reference']),
      'Figma, React, Illustrator, Sketch, Web',
      null,
      null,
      '24px Vector Grid',
      'published',
      'Sale',
      0,
      204,
      268,
      4.9,
      31,
      1
    );

    insertProd.run(
      s2,
      'Royal Cobalt & Gold 4K Studio Wallpapers',
      'royal-cobalt-gold-4k-wallpapers',
      '12 minimalist architectural gradient and geometric 4K/5K wallpapers tuned for OLED displays, ultrawide monitors, and mobile lockscreens.',
      'wallpapers',
      'Desktop & Mobile 4K',
      9.99,
      6.99,
      '/src/assets/images/product_3d_assets_1796622066341.webp',
      JSON.stringify(['/src/assets/images/product_3d_assets_1796622066341.webp']),
      '',
      'demo-4k-studio-wallpapers.svg',
      'ATOZ-4K-Studio-Wallpapers.svg',
      'SVG / PNG',
      28400000,
      '28.4 MB',
      'Personal & Studio Use License',
      '1.0.0',
      JSON.stringify(['3840×2160 4K UHD resolution', 'Mobile vertical crops included', 'Eye-comfort dark & royal variants']),
      JSON.stringify(['wallpapers', '4k', 'desktop', 'mobile', 'minimal']),
      JSON.stringify(['4K Studio Master Artwork', 'Ultrawide & phone aspect variants']),
      'Windows, macOS, iOS, Android, Linux',
      null,
      null,
      '3840 × 2160 (4K)',
      'published',
      'Popular',
      0,
      171,
      229,
      4.8,
      24,
      1
    );

    insertProd.run(
      s1,
      'Digital Product Launch & Automation Course',
      'digital-product-launch-automation-course',
      '8-module step-by-step creator workshop covering niche research, pricing psychology, storefront optimization, and automated PayPal fulfillment.',
      'courses',
      'Creator Business',
      49.00,
      34.99,
      '/src/assets/images/product_ebook_marketing_1796622064688.webp',
      JSON.stringify(['/src/assets/images/product_ebook_marketing_1796622064688.webp']),
      '',
      'demo-creator-business-course.pdf',
      'Digital-Product-Launch-Course-Workbook.pdf',
      'PDF',
      42000000,
      '42.0 MB',
      'Single Learner License',
      '2.0.0',
      JSON.stringify(['8 structured video & text modules', 'Launch timeline checklist', 'Pricing & margin worksheets']),
      JSON.stringify(['courses', 'creator', 'business', 'workshop', 'ebook']),
      JSON.stringify(['Full Course Workbook PDF', '30-Day Launch Calendar']),
      'Any modern browser or PDF viewer',
      96,
      null,
      'HD Interactive Guide',
      'published',
      'Bestseller',
      0,
      143,
      165,
      4.9,
      20,
      1
    );

    insertProd.run(
      s3,
      'ATOZ SaaS Launchpad Boilerplate & Scripts',
      'atoz-saas-launchpad-boilerplate',
      'Production-ready TypeScript, Express, SQLite, and Tailwind CSS starter architecture with token authentication, rate limiting, and CSV exports.',
      'software',
      'Developer Boilerplates',
      59.00,
      39.00,
      '/src/assets/images/product_video_templates_1796622065700.webp',
      JSON.stringify(['/src/assets/images/product_video_templates_1796622065700.webp']),
      '',
      'demo-saas-starter-script.json',
      'ATOZ-SaaS-Launchpad-Manifest.json',
      'JSON / ZIP',
      9800000,
      '9.8 MB',
      'Developer Commercial License',
      '2.1.0',
      JSON.stringify(['TypeScript strict architecture', 'Token auth & RBAC middleware', 'SQLite schema & CSV exporter']),
      JSON.stringify(['software', 'saas', 'typescript', 'code', 'boilerplate']),
      JSON.stringify(['Architecture Config Manifest', 'Security & API scaffold notes']),
      'Node.js 20+, TypeScript 5+, npm/pnpm',
      null,
      null,
      'Source Code Package',
      'published',
      'New',
      0,
      97,
      119,
      4.9,
      17,
      1
    );

    insertProd.run(
      s1,
      'Visual Study Planner & STEM Practice Workbook',
      'visual-study-planner-stem-workbook',
      '84-page printable and iPad GoodNotes-ready study planner with spaced repetition trackers, Cornell notes, and math/physics formula sheets.',
      'educational-materials',
      'Study Planners & Workbooks',
      12.99,
      8.50,
      '/src/assets/images/product_ebook_marketing_1796622064688.webp',
      JSON.stringify(['/src/assets/images/product_ebook_marketing_1796622064688.webp']),
      '',
      'demo-stem-study-workbooks.pdf',
      'Visual-Study-Planner-STEM-Workbook.pdf',
      'PDF',
      6400000,
      '6.4 MB',
      'Personal & Classroom License',
      '1.2.0',
      JSON.stringify(['84 printable hyperlinked pages', 'Spaced repetition exam trackers', 'STEM quick-reference formula sheets']),
      JSON.stringify(['education', 'study planner', 'workbook', 'stem', 'pdf']),
      JSON.stringify(['84-Page Interactive PDF', 'Printable weekly tracker sheets']),
      'GoodNotes, Notability, Adobe Acrobat, Printer',
      84,
      null,
      'A4 & GoodNotes Ready',
      'published',
      'Popular',
      0,
      185,
      241,
      4.9,
      26,
      1
    );

    // Seed Artwork category collection (26 unique uploaded digital artworks with collector pricing)
    const artworkItems: Array<{
      sellerId: number;
      title: string;
      slug: string;
      subcategory: string;
      description: string;
      price: number;
      discountPrice: number;
      file: string;
      originalFilename: string;
      format: string;
      bytes: number;
      sizeLabel: string;
      tags: string[];
      badge: string;
      featured: number;
      sales: number;
      downloads: number;
      rating: number;
      reviews: number;
    }> = [
      {
        sellerId: s1,
        title: 'Three Curious Kittens Portrait',
        slug: 'art-three-curious-kittens-portrait',
        subcategory: 'Animal Fine Art',
        description: 'Crisp studio-lit portrait of three expressive tabby and white kittens against a velvety obsidian backdrop, ideal for gallery wall prints and digital frames.',
        price: 16.99,
        discountPrice: 12.99,
        file: 'Art_work_1_b846ab13.jpeg',
        originalFilename: 'ATOZ-Artwork-Three-Curious-Kittens.jpeg',
        format: 'JPEG',
        bytes: 44411,
        sizeLabel: '44 KB',
        tags: ['artwork', 'cats', 'kittens', 'portrait', 'fine art'],
        badge: 'Popular',
        featured: 0,
        sales: 94,
        downloads: 118,
        rating: 4.9,
        reviews: 15,
      },
      {
        sellerId: s1,
        title: 'Golden Halo Sisters Painting',
        slug: 'art-golden-halo-sisters-painting',
        subcategory: 'Figurative Paintings',
        description: 'Warm earth-toned figurative painting depicting two serene women in crimson and cerulean robes beneath a textured leaf-gold halo.',
        price: 32.00,
        discountPrice: 24.99,
        file: 'Art_work_2_c0ed4041.jpeg',
        originalFilename: 'ATOZ-Artwork-Golden-Halo-Sisters.jpeg',
        format: 'JPEG',
        bytes: 94493,
        sizeLabel: '94 KB',
        tags: ['artwork', 'painting', 'figurative', 'gold halo', 'collector'],
        badge: 'New',
        featured: 0,
        sales: 68,
        downloads: 85,
        rating: 4.8,
        reviews: 11,
      },
      {
        sellerId: s3,
        title: 'Surreal Paris Horizon Mural',
        slug: 'art-surreal-paris-horizon-mural',
        subcategory: 'Surrealism & Murals',
        description: 'Bold surrealist mural blending an expressive cobalt-and-amber portrait, coastal ocean waves, glowing full moon, and architectural horizon.',
        price: 34.00,
        discountPrice: 26.99,
        file: 'Art_work_3_a894d5f5.jpeg',
        originalFilename: 'ATOZ-Artwork-Surreal-Paris-Horizon.jpeg',
        format: 'JPEG',
        bytes: 96970,
        sizeLabel: '97 KB',
        tags: ['artwork', 'surreal', 'paris', 'mural', 'statement art'],
        badge: 'Collector Pick',
        featured: 0,
        sales: 57,
        downloads: 71,
        rating: 4.8,
        reviews: 9,
      },
      {
        sellerId: s3,
        title: 'Minimalist Botanical Silhouette Art',
        slug: 'art-minimalist-botanical-silhouette',
        subcategory: 'Minimalist & Botanical',
        description: 'Refined champagne-ivory silhouette figure woven with warm amber leaves and delicate botanical stems for contemporary interiors.',
        price: 24.00,
        discountPrice: 18.99,
        file: 'Art_work_4_a25462eb.webp',
        originalFilename: 'ATOZ-Artwork-Botanical-Silhouette.webp',
        format: 'WEBP',
        bytes: 64232,
        sizeLabel: '64 KB',
        tags: ['artwork', 'minimalist', 'botanical', 'silhouette', 'webp'],
        badge: 'Popular',
        featured: 0,
        sales: 112,
        downloads: 146,
        rating: 4.9,
        reviews: 19,
      },
      {
        sellerId: s1,
        title: 'Golden Sun Brotherhood Portrait',
        slug: 'art-golden-sun-brotherhood-portrait',
        subcategory: 'Figurative Paintings',
        description: 'Luminous painterly tribute of two bearded elders embracing before a radiant sunset orb framed by soaring gulls.',
        price: 29.00,
        discountPrice: 22.99,
        file: 'Art_work_5_1689f78e.jpeg',
        originalFilename: 'ATOZ-Artwork-Golden-Sun-Brotherhood.jpeg',
        format: 'JPEG',
        bytes: 97921,
        sizeLabel: '98 KB',
        tags: ['artwork', 'portrait', 'sunset', 'brotherhood', 'oil style'],
        badge: 'New',
        featured: 0,
        sales: 63,
        downloads: 79,
        rating: 4.8,
        reviews: 10,
      },
      {
        sellerId: s2,
        title: 'Cobalt Wave & Solar Bird',
        slug: 'art-cobalt-wave-solar-bird',
        subcategory: 'Symbolic & Seascape',
        description: 'Vibrant textured ocean crest crowned with a crimson pennant while a lone bird glides toward a concentric turquoise solar halo.',
        price: 28.00,
        discountPrice: 21.99,
        file: 'Art_work_6_8ec800cd.jpeg',
        originalFilename: 'ATOZ-Artwork-Cobalt-Wave-Solar-Bird.jpeg',
        format: 'JPEG',
        bytes: 117707,
        sizeLabel: '118 KB',
        tags: ['artwork', 'wave', 'ocean', 'bird', 'cobalt'],
        badge: 'Featured',
        featured: 0,
        sales: 81,
        downloads: 103,
        rating: 4.9,
        reviews: 14,
      },
      {
        sellerId: s1,
        title: 'Celestial Sanctuary & Golden Eagle',
        slug: 'art-celestial-sanctuary-golden-eagle',
        subcategory: 'Visionary & Fantasy',
        description: 'Richly detailed visionary tableau featuring an illuminated temple courtyard crowned by a golden eagle emblem and orbital moons.',
        price: 35.00,
        discountPrice: 27.99,
        file: 'Art_work_7_d59d8815.jpeg',
        originalFilename: 'ATOZ-Artwork-Celestial-Sanctuary.jpeg',
        format: 'JPEG',
        bytes: 86165,
        sizeLabel: '86 KB',
        tags: ['artwork', 'celestial', 'temple', 'eagle', 'visionary'],
        badge: 'Collector Pick',
        featured: 1,
        sales: 128,
        downloads: 162,
        rating: 4.9,
        reviews: 22,
      },
      {
        sellerId: s1,
        title: 'Candlelight & Amber Roses Portrait',
        slug: 'art-candlelight-amber-roses',
        subcategory: 'Figurative Paintings',
        description: 'Intimate chiaroscuro fine art piece portraying a veiled figure cradling a glowing candle amidst copper and saffron blossoms.',
        price: 32.00,
        discountPrice: 24.99,
        file: 'Art_work_8_124a5923.jpeg',
        originalFilename: 'ATOZ-Artwork-Candlelight-Amber-Roses.jpeg',
        format: 'JPEG',
        bytes: 100993,
        sizeLabel: '101 KB',
        tags: ['artwork', 'candlelight', 'roses', 'portrait', 'chiaroscuro'],
        badge: 'Bestseller',
        featured: 0,
        sales: 109,
        downloads: 138,
        rating: 4.9,
        reviews: 18,
      },
      {
        sellerId: s1,
        title: 'Moonlit Mother & Child Floral Art',
        slug: 'art-moonlit-mother-child-floral',
        subcategory: 'Figurative Paintings',
        description: 'Dreamlike nocturnal painting of a mother gently holding her child inside an enchanted meadow bathed in harvest moonlight.',
        price: 30.00,
        discountPrice: 23.99,
        file: 'Art_work_9_70250dac.jpeg',
        originalFilename: 'ATOZ-Artwork-Moonlit-Mother-Child.jpeg',
        format: 'JPEG',
        bytes: 56152,
        sizeLabel: '56 KB',
        tags: ['artwork', 'mother and child', 'moonlight', 'floral', 'dreamy'],
        badge: 'Popular',
        featured: 0,
        sales: 97,
        downloads: 124,
        rating: 4.9,
        reviews: 16,
      },
      {
        sellerId: s3,
        title: 'Sunburst Abstract Mountain Mural',
        slug: 'art-sunburst-abstract-mountain-mural',
        subcategory: 'Interior Wall Murals',
        description: 'Contemporary living-space mural showcasing sculpted teal ridges, terracotta waves, and a radiant amber sunburst.',
        price: 33.00,
        discountPrice: 25.99,
        file: 'Art_work_11_3bbe6ee6.jpeg',
        originalFilename: 'ATOZ-Artwork-Sunburst-Mountain-Mural.jpeg',
        format: 'JPEG',
        bytes: 56637,
        sizeLabel: '57 KB',
        tags: ['artwork', 'mural', 'mountain', 'sunburst', 'modern decor'],
        badge: 'Featured',
        featured: 0,
        sales: 86,
        downloads: 110,
        rating: 4.8,
        reviews: 13,
      },
      {
        sellerId: s2,
        title: 'Coastal Overlook & Horizons',
        slug: 'art-coastal-overlook-horizons',
        subcategory: 'Scenic Narrative',
        description: 'Atmospheric coastal cliffside painting capturing golden meadow grasses, sunlit cumulus skies, and a tranquil ocean bay.',
        price: 26.00,
        discountPrice: 19.99,
        file: 'Art_work_12_72a7fee7.jpeg',
        originalFilename: 'ATOZ-Artwork-Coastal-Overlook.jpeg',
        format: 'JPEG',
        bytes: 63237,
        sizeLabel: '63 KB',
        tags: ['artwork', 'landscape', 'coastline', 'horizon', 'clouds'],
        badge: 'New',
        featured: 0,
        sales: 74,
        downloads: 92,
        rating: 4.8,
        reviews: 12,
      },
      {
        sellerId: s3,
        title: 'Branch Spirit & Butterflies Mural',
        slug: 'art-branch-spirit-butterflies-mural',
        subcategory: 'Surrealism & Murals',
        description: 'Expressive ink-and-color wall mural depicting a dynamic figure intertwined with organic sculptural branches and fluttering moths.',
        price: 31.00,
        discountPrice: 23.99,
        file: 'Art_work_13_0cc9547e.jpeg',
        originalFilename: 'ATOZ-Artwork-Branch-Spirit-Mural.jpeg',
        format: 'JPEG',
        bytes: 109591,
        sizeLabel: '110 KB',
        tags: ['artwork', 'mural', 'surrealism', 'botanical', 'ink art'],
        badge: 'New',
        featured: 0,
        sales: 52,
        downloads: 67,
        rating: 4.7,
        reviews: 8,
      },
      {
        sellerId: s2,
        title: 'Crescent Moon Mystic Night',
        slug: 'art-crescent-moon-mystic-night',
        subcategory: 'Visionary & Fantasy',
        description: 'Folklore nocturnal illustration rendered in ember crimson and glowing gold with a crowned pilgrim meeting a figure perched in a crescent moon.',
        price: 34.00,
        discountPrice: 26.99,
        file: 'Art_work_14_f7f92988.jpeg',
        originalFilename: 'ATOZ-Artwork-Crescent-Moon-Mystic.jpeg',
        format: 'JPEG',
        bytes: 111573,
        sizeLabel: '112 KB',
        tags: ['artwork', 'crescent moon', 'folklore', 'fantasy', 'crimson'],
        badge: 'Collector Pick',
        featured: 0,
        sales: 79,
        downloads: 98,
        rating: 4.9,
        reviews: 14,
      },
      {
        sellerId: s2,
        title: 'Crimson Dragon & Traveler Summit',
        slug: 'art-crimson-dragon-traveler-summit',
        subcategory: 'Visionary & Fantasy',
        description: 'Storybook parchment composition illustrating a towering fiery-winged dragon perched atop granite boulders beside a lone wanderer.',
        price: 32.00,
        discountPrice: 24.99,
        file: 'Art_work_15_05b53935.jpeg',
        originalFilename: 'ATOZ-Artwork-Crimson-Dragon-Summit.jpeg',
        format: 'JPEG',
        bytes: 60408,
        sizeLabel: '60 KB',
        tags: ['artwork', 'dragon', 'fantasy', 'storybook', 'summit'],
        badge: 'Popular',
        featured: 0,
        sales: 91,
        downloads: 115,
        rating: 4.9,
        reviews: 15,
      },
      {
        sellerId: s1,
        title: 'Rose Embrace & Swallowtail Butterflies',
        slug: 'art-rose-embrace-swallowtails',
        subcategory: 'Figurative Paintings',
        description: 'Softly lit portrait of two sisters holding a bouquet of coral roses surrounded by delicate swallowtail butterflies and teal mist.',
        price: 31.00,
        discountPrice: 23.99,
        file: 'Art_work_16_1761e3a5.jpeg',
        originalFilename: 'ATOZ-Artwork-Rose-Embrace-Butterflies.jpeg',
        format: 'JPEG',
        bytes: 78232,
        sizeLabel: '78 KB',
        tags: ['artwork', 'roses', 'butterflies', 'portrait', 'fine art'],
        badge: 'Popular',
        featured: 0,
        sales: 88,
        downloads: 112,
        rating: 4.9,
        reviews: 14,
      },
      {
        sellerId: s2,
        title: 'Tiger vs. Eagle Alpine Duel',
        slug: 'art-tiger-vs-eagle-alpine-duel',
        subcategory: 'Wildlife Masterworks',
        description: 'Ultra-high-resolution 2.3 MB lossless PNG masterwork capturing a Bengal tiger leaping between jagged alpine spires to meet a descending bald eagle.',
        price: 39.00,
        discountPrice: 29.99,
        file: 'Art_work_17_dc192cf2.png',
        originalFilename: 'ATOZ-Artwork-Tiger-vs-Eagle-Master.png',
        format: 'PNG',
        bytes: 2321854,
        sizeLabel: '2.3 MB',
        tags: ['artwork', 'tiger', 'eagle', 'wildlife', 'png master'],
        badge: 'Bestseller',
        featured: 1,
        sales: 164,
        downloads: 215,
        rating: 5.0,
        reviews: 29,
      },
      {
        sellerId: s2,
        title: 'Starry Cosmos Voyagers',
        slug: 'art-starry-cosmos-voyagers',
        subcategory: 'Visionary & Fantasy',
        description: 'Swirling celestial night sky illuminated by triple planetary moons over travelers sailing a golden vessel past distant spires.',
        price: 28.00,
        discountPrice: 21.99,
        file: 'Art_work_18_a1e9910e.jpg',
        originalFilename: 'ATOZ-Artwork-Starry-Cosmos-Voyagers.jpg',
        format: 'JPEG',
        bytes: 51902,
        sizeLabel: '52 KB',
        tags: ['artwork', 'cosmos', 'moons', 'voyagers', 'fantasy'],
        badge: 'New',
        featured: 0,
        sales: 71,
        downloads: 89,
        rating: 4.8,
        reviews: 11,
      },
      {
        sellerId: s1,
        title: 'Saffron & Emerald Floral Sisters',
        slug: 'art-saffron-emerald-floral-sisters',
        subcategory: 'Figurative Paintings',
        description: 'Tender dual portrait styled in gold saffron silk and deep forest green drapery adorned with marigold and crimson flowers.',
        price: 30.00,
        discountPrice: 23.50,
        file: 'Art_work_19_452ac7a1.jpeg',
        originalFilename: 'ATOZ-Artwork-Saffron-Emerald-Sisters.jpeg',
        format: 'JPEG',
        bytes: 73093,
        sizeLabel: '73 KB',
        tags: ['artwork', 'floral', 'portrait', 'saffron', 'emerald'],
        badge: 'New',
        featured: 0,
        sales: 66,
        downloads: 82,
        rating: 4.9,
        reviews: 10,
      },
      {
        sellerId: s3,
        title: 'Terracotta Ridge & Solar Mural II',
        slug: 'art-terracotta-ridge-solar-mural',
        subcategory: 'Interior Wall Murals',
        description: 'Architectural interior mural study featuring flowing ribbon strata in burnt sienna, ocean blue, and coral beneath a geometric rising sun.',
        price: 31.00,
        discountPrice: 24.50,
        file: 'Art_work_20_1c20d4a8.jpeg',
        originalFilename: 'ATOZ-Artwork-Terracotta-Ridge-Mural.jpeg',
        format: 'JPEG',
        bytes: 61870,
        sizeLabel: '62 KB',
        tags: ['artwork', 'mural', 'terracotta', 'interior', 'abstract'],
        badge: 'Popular',
        featured: 0,
        sales: 77,
        downloads: 96,
        rating: 4.8,
        reviews: 12,
      },
      {
        sellerId: s1,
        title: 'Wisdom & Brass Crook Elder Portrait',
        slug: 'art-wisdom-brass-crook-elder',
        subcategory: 'Classical Character Studies',
        description: 'Detailed classical character study of a dignified elder draped in cream linen holding an ornate sculpted bronze shepherd staff.',
        price: 29.00,
        discountPrice: 22.50,
        file: 'Art_work_22_91e4e65f.jpeg',
        originalFilename: 'ATOZ-Artwork-Wisdom-Brass-Crook.jpeg',
        format: 'JPEG',
        bytes: 93989,
        sizeLabel: '94 KB',
        tags: ['artwork', 'elder', 'classical', 'character study', 'portrait'],
        badge: 'Collector Pick',
        featured: 0,
        sales: 59,
        downloads: 74,
        rating: 4.8,
        reviews: 9,
      },
      {
        sellerId: s1,
        title: 'Generations Tender Portrait',
        slug: 'art-generations-tender-portrait',
        subcategory: 'Figurative Paintings',
        description: 'Warm sepia-and-ochre fine art portrait celebrating the quiet bond between grandmother and infant against a soft museum slate backdrop.',
        price: 32.00,
        discountPrice: 24.99,
        file: 'Art_work_23_1b6660d5.jpeg',
        originalFilename: 'ATOZ-Artwork-Generations-Tender-Portrait.jpeg',
        format: 'JPEG',
        bytes: 60511,
        sizeLabel: '61 KB',
        tags: ['artwork', 'generations', 'family', 'portrait', 'classic'],
        badge: 'Popular',
        featured: 0,
        sales: 83,
        downloads: 105,
        rating: 4.9,
        reviews: 13,
      },
      {
        sellerId: s3,
        title: 'Solar Phoenix Street Mural',
        slug: 'art-solar-phoenix-street-mural',
        subcategory: 'Interior Wall Murals',
        description: 'Dramatic black-and-vermilion double-winged phoenix emblem framing a blazing solar sphere on textured industrial concrete.',
        price: 36.00,
        discountPrice: 27.99,
        file: 'Art_work_24_9ba50809.jpeg',
        originalFilename: 'ATOZ-Artwork-Solar-Phoenix-Mural.jpeg',
        format: 'JPEG',
        bytes: 105343,
        sizeLabel: '105 KB',
        tags: ['artwork', 'phoenix', 'street art', 'mural', 'solar'],
        badge: 'Featured',
        featured: 0,
        sales: 102,
        downloads: 131,
        rating: 4.9,
        reviews: 17,
      },
      {
        sellerId: s2,
        title: 'Highland Scribe & Guardian',
        slug: 'art-highland-scribe-guardian',
        subcategory: 'Classical Character Studies',
        description: 'Epic historical painting of a crowned saffron-robed scholar seated among sunlit mountain temples beside a steadfast guardian.',
        price: 31.00,
        discountPrice: 23.99,
        file: 'Art_work_25_97e26726.jpeg',
        originalFilename: 'ATOZ-Artwork-Highland-Scribe-Guardian.jpeg',
        format: 'JPEG',
        bytes: 82760,
        sizeLabel: '83 KB',
        tags: ['artwork', 'historical', 'highlands', 'scholar', 'painting'],
        badge: 'New',
        featured: 0,
        sales: 64,
        downloads: 80,
        rating: 4.8,
        reviews: 10,
      },
      {
        sellerId: s1,
        title: 'Crimson Rose Sunset Profile',
        slug: 'art-crimson-rose-sunset-profile',
        subcategory: 'Figurative Paintings',
        description: 'Luminous profile portrait bathed in amber dusk light with delicate floral garlands and crimson silk draping.',
        price: 28.00,
        discountPrice: 21.99,
        file: 'Art_work_26_1c462f97.jpeg',
        originalFilename: 'ATOZ-Artwork-Crimson-Rose-Profile.jpeg',
        format: 'JPEG',
        bytes: 67596,
        sizeLabel: '68 KB',
        tags: ['artwork', 'crimson', 'rose', 'sunset', 'profile'],
        badge: 'Sale',
        featured: 0,
        sales: 89,
        downloads: 114,
        rating: 4.9,
        reviews: 14,
      },
      {
        sellerId: s1,
        title: 'Keeper of the Iron Staff',
        slug: 'art-keeper-of-the-iron-staff',
        subcategory: 'Classical Character Studies',
        description: 'Textured museum-grade character painting of a sage woman in forest-green wool and crimson brocade gripping an iron-hilted staff.',
        price: 29.50,
        discountPrice: 22.99,
        file: 'Art_work_27_32a4b08e.jpeg',
        originalFilename: 'ATOZ-Artwork-Keeper-Iron-Staff.jpeg',
        format: 'JPEG',
        bytes: 73419,
        sizeLabel: '73 KB',
        tags: ['artwork', 'sage', 'staff', 'portrait', 'stone'],
        badge: 'New',
        featured: 0,
        sales: 55,
        downloads: 69,
        rating: 4.8,
        reviews: 9,
      },
      {
        sellerId: s1,
        title: 'Crimson Veil & Blue Morpho',
        slug: 'art-crimson-veil-blue-morpho',
        subcategory: 'Figurative Paintings',
        description: 'Vibrant cerulean-and-vermilion painting featuring a contemplative veiled woman alongside blooming branches and a cobalt morpho butterfly.',
        price: 32.00,
        discountPrice: 24.99,
        file: 'Art_work_28_25c732be.jpeg',
        originalFilename: 'ATOZ-Artwork-Crimson-Veil-Morpho.jpeg',
        format: 'JPEG',
        bytes: 101666,
        sizeLabel: '102 KB',
        tags: ['artwork', 'crimson veil', 'butterfly', 'botanical', 'painting'],
        badge: 'Collector Pick',
        featured: 0,
        sales: 96,
        downloads: 121,
        rating: 4.9,
        reviews: 16,
      },
    ];

    for (const art of artworkItems) {
      const thumbWebp = `/assets/aistudio/${art.file.replace(/\.(jpg|jpeg|png)$/i, '.webp')}`;
      insertProd.run(
        art.sellerId,
        art.title,
        art.slug,
        art.description,
        'artwork',
        art.subcategory,
        art.price,
        art.discountPrice,
        thumbWebp,
        JSON.stringify([thumbWebp]),
        '',
        art.file,
        art.originalFilename,
        art.format,
        art.bytes,
        art.sizeLabel,
        'Personal & Commercial Print License',
        '1.0.0',
        JSON.stringify([
          'Original full-resolution digital artwork file',
          'Gallery print & framing ready',
          'Instant verified digital download',
        ]),
        JSON.stringify(art.tags),
        JSON.stringify([
          `Original ${art.format} Artwork File`,
          'Personal & Commercial Print Usage Rights',
        ]),
        'Any device, tablet display, photo printer, or framing studio',
        null,
        null,
        art.format === 'PNG' ? 'Ultra-HD Master PNG' : 'High-Resolution Digital Art',
        'published',
        art.badge,
        art.featured,
        art.sales,
        art.downloads,
        art.rating,
        art.reviews,
        1
      );
    }

    // Move any accidentally-seeded Request #10 mobile cover files out of wallpapers into mobile-cover-design
    db.prepare(
      `DELETE FROM products
       WHERE slug LIKE 'wallpaper-mobile-%'
         AND slug != 'wallpaper-mobile-f9016c64'
         AND id NOT IN (SELECT DISTINCT product_id FROM order_items)`
    ).run();

    seedAttachedDigitalCollections(db, { s1, s2, s3 });
    seedApparelAndBotanicalCollections(db, { s1, s2, s3 });
    seedSeasonalAndWallpaperCollections(db, { s1, s2, s3 });
    seedMobileCoverDesigns(db, { s1, s2, s3 });
    seedStudioTemplates(db);

    // Enable ATOZ Design Studio customization for all visual & editable digital categories
    db.prepare(
      `UPDATE products
       SET editable_in_studio = 1
       WHERE editable_in_studio = 0
         AND category_slug IN ('artwork', 'posters', 'graphics', 'templates', 'images', 'wallpapers', 't-shirts-design', 'mobile-cover-design', 'fonts', 'icons', 'presentations', 'educational-materials')`
    ).run();

    // Seed additional Lossless Music Catalog (FLAC & WAV masters with 30s MP3/AAC preview & MP3 320 kbps download)
    insertProd.run(
      s2,
      'Midnight Horizon Synthwave (FLAC Master)',
      'midnight-horizon-synthwave-flac',
      'Analog-modeled retro synthwave anthem delivered as a studio lossless FLAC master alongside a 320 kbps MP3 edition for filmmakers, games, and creators.',
      'music',
      'Electronic & Synthwave',
      24.99,
      16.99,
      '/src/assets/images/product_music_cinematic_1796622065060.webp',
      JSON.stringify(['/src/assets/images/product_music_cinematic_1796622065060.webp']),
      '/storage/previews/preview-midnight-synthwave-30s.mp3',
      'demo-midnight-synthwave-master.flac',
      'Midnight-Horizon-Synthwave-Master.flac',
      'FLAC',
      19400000,
      '19.4 MB',
      'Royalty-Free Commercial License',
      '1.0.0',
      JSON.stringify(['Lossless FLAC studio master', 'MP3 320 kbps download included', '30s MP3 & AAC web preview', '112 BPM · Key of E Minor']),
      JSON.stringify(['music', 'synthwave', 'flac', 'electronic', 'soundtrack']),
      JSON.stringify(['Original FLAC Master', 'MP3 320 kbps Export', 'Commercial Sync License']),
      'Compatible with any DAW, Premiere Pro, Final Cut, or media player',
      null,
      204,
      'Lossless 24-bit FLAC',
      'published',
      'Featured',
      1,
      148,
      189,
      4.9,
      22,
      1
    );

    insertProd.run(
      s1,
      'Acoustic Guitar & Strings Session (WAV Master)',
      'acoustic-guitar-strings-session-wav',
      'Warm fingerpicked acoustic guitar layered with chamber strings, recorded in uncompressed studio WAV with instant MP3 320 kbps download included.',
      'music',
      'Acoustic & Indie',
      19.99,
      14.99,
      '/src/assets/images/product_music_cinematic_1796622065060.webp',
      JSON.stringify(['/src/assets/images/product_music_cinematic_1796622065060.webp']),
      '/storage/previews/preview-acoustic-indie-30s.mp3',
      'demo-acoustic-indie-session.wav',
      'Acoustic-Guitar-Strings-Master.wav',
      'WAV',
      26800000,
      '26.8 MB',
      'Royalty-Free Commercial License',
      '1.0.0',
      JSON.stringify(['Uncompressed 24-bit WAV master', 'MP3 320 kbps export included', '30s streaming preview', '96 BPM · Key of G Major']),
      JSON.stringify(['music', 'acoustic', 'wav', 'indie', 'instrumental']),
      JSON.stringify(['Original WAV Master', 'MP3 320 kbps Export', 'Commercial Sync License']),
      'Compatible with all audio editors and video timelines',
      null,
      176,
      '24-bit 48kHz WAV',
      'published',
      'Popular',
      0,
      119,
      154,
      4.9,
      17,
      1
    );

    insertProd.run(
      s2,
      'Golden Pulse Afrobeat Instrumental (FLAC Master)',
      'golden-pulse-afrobeat-instrumental-flac',
      'Sun-drenched percussive Afrobeat groove mastered in lossless FLAC with crisp sub-bass headroom and instant 320 kbps MP3 delivery after checkout.',
      'music',
      'Afrobeat & Rhythm',
      22.00,
      15.99,
      '/src/assets/images/product_music_cinematic_1796622065060.webp',
      JSON.stringify(['/src/assets/images/product_music_cinematic_1796622065060.webp']),
      '/storage/previews/preview-afrobeat-groove-30s.mp3',
      'demo-afrobeat-groove-instrumental.flac',
      'Golden-Pulse-Afrobeat-Master.flac',
      'FLAC',
      21200000,
      '21.2 MB',
      'Royalty-Free Commercial License',
      '1.0.0',
      JSON.stringify(['Lossless FLAC studio master', 'MP3 320 kbps download included', '30s MP3/AAC streaming preview', '106 BPM · Key of D Minor']),
      JSON.stringify(['music', 'afrobeat', 'flac', 'instrumental', 'groove']),
      JSON.stringify(['Original FLAC Master', 'MP3 320 kbps Export', 'Commercial Sync License']),
      'Universal compatibility across DAWs, streaming tools, and mobile',
      null,
      192,
      'Lossless 24-bit FLAC',
      'published',
      'New',
      0,
      104,
      132,
      4.8,
      15,
      1
    );

    // Upgrade existing starter music/audio rows so 30s MP3 & AAC previews are always linked cleanly
    db.prepare(
      "UPDATE products SET preview_file_url = '/storage/previews/preview-cinematic-music-30s.mp3', preview_aac_url = '/storage/previews/preview-cinematic-music-30s.m4a' WHERE slug = 'cinematic-background-music-pack'"
    ).run();
    db.prepare(
      "UPDATE products SET preview_file_url = '/storage/previews/preview-ambient-lofi-30s.mp3', preview_aac_url = '/storage/previews/preview-ambient-lofi-30s.m4a' WHERE slug = 'ambient-lofi-creator-stems'"
    ).run();
    db.prepare(
      "UPDATE products SET preview_aac_url = '/storage/previews/preview-midnight-synthwave-30s.m4a' WHERE slug = 'midnight-horizon-synthwave-flac'"
    ).run();
    db.prepare(
      "UPDATE products SET preview_aac_url = '/storage/previews/preview-acoustic-indie-30s.m4a' WHERE slug = 'acoustic-guitar-strings-session-wav'"
    ).run();
    db.prepare(
      "UPDATE products SET preview_aac_url = '/storage/previews/preview-afrobeat-groove-30s.m4a' WHERE slug = 'golden-pulse-afrobeat-instrumental-flac'"
    ).run();

    // Assign clear Event Collections across all 19 categories so marketplace can arrange by Event & by Product
    const eventAssignments: Array<[string, string[]]> = [
      ['Fine Art & Collector Showcase', ['artwork']],
      ['Vintage & Celestial Poster Gallery', ['posters']],
      ['T-Shirt Design Collection', ['t-shirts-design']],
      ['Mobile Cover Design Collection', ['mobile-cover-design']],
      ['Creator Launch Event', ['ebooks', 'courses', 'software', 'presentations']],
      ['Film, Music & Audio Showcase', ['music', 'videos', 'audio', 'presets']],
      ['Brand & Design Summit', ['graphics', 'templates', 'fonts', 'icons']],
      ['Photography & 3D Expo', ['images', 'wallpapers', '3d-assets']],
      ['Business & Education Week', ['documents', 'business-resources', 'educational-materials']],
    ];
    const updateEvent = db.prepare(
      "UPDATE products SET event_name = ? WHERE (event_name IS NULL OR event_name = '') AND category_slug = ?"
    );
    for (const [eventName, slugs] of eventAssignments) {
      for (const slug of slugs) {
        updateEvent.run(eventName, slug);
      }
    }
  }

  // Coupons
  const insertCoupon = db.prepare(`
    INSERT OR IGNORE INTO coupons (code, discount_type, discount_value, min_purchase, max_uses, active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  insertCoupon.run('WELCOME10', 'percent', 10, 5, 1000);
  insertCoupon.run('DIGIAZ20', 'percent', 20, 15, 500);

  // Email Providers (7 providers from specification)
  const providers = [
    ['gmail', 'Gmail SMTP / Google Workspace', 'smtp.gmail.com', 587, 'TLS'],
    ['brevo', 'Brevo (Sendinblue)', 'smtp-relay.brevo.com', 587, 'TLS'],
    ['sendgrid', 'SendGrid', 'smtp.sendgrid.net', 587, 'TLS'],
    ['mailgun', 'Mailgun', 'smtp.mailgun.org', 587, 'TLS'],
    ['ses', 'Amazon SES', 'email-smtp.us-east-1.amazonaws.com', 587, 'TLS'],
    ['resend', 'Resend', 'smtp.resend.com', 465, 'SSL'],
    ['custom', 'Custom SMTP Server', '', 587, 'TLS'],
  ];
  const insertProvider = db.prepare(`
    INSERT OR IGNORE INTO email_providers (provider_key, display_name, smtp_host, smtp_port, encryption, is_active)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const [key, name, host, port, enc] of providers) {
    insertProvider.run(key, name, host, port, enc, key === 'custom' ? 1 : 0);
  }

  // 14 Default Branded Email Templates
  const templates: Array<[string, string, string, string, string, string, string, string]> = [
    [
      'welcome_email',
      'Welcome Email',
      'Welcome to {{company_name}}, {{user_name}}!',
      'Welcome to {{company_name}}',
      '<p>Hi {{user_name}},</p><p>Thank you for joining <strong>{{company_name}}</strong>. Discover thousands of verified digital products from independent creators around the world.</p>',
      'Explore Marketplace',
      '{{website_url}}',
      'Account',
    ],
    [
      'email_verification',
      'Email Verification',
      'Verify your email address for {{company_name}}',
      'Confirm Your Email Address',
      '<p>Hi {{user_name}},</p><p>Please verify your email address (<strong>{{user_email}}</strong>) to activate full access to downloads, reviews, and creator tools. This one-time link expires in 30 minutes.</p>',
      'Verify Email Address',
      '{{verification_link}}',
      'Account',
    ],
    [
      'password_reset',
      'Password Reset',
      'Reset your {{company_name}} password',
      'Password Reset Request',
      '<p>Hi {{user_name}},</p><p>We received a request to reset your password. Use the secure button below within 30 minutes. If you did not request this change, you can safely ignore this message.</p>',
      'Reset Password',
      '{{reset_password_link}}',
      'Security',
    ],
    [
      'account_activated',
      'Account Activated',
      'Your {{company_name}} account is now verified',
      'Account Verified & Active',
      '<p>Hi {{user_name}},</p><p>Your email has been verified and your account is active. You can now download purchased items anytime from your library.</p>',
      'Open Dashboard',
      '{{website_url}}',
      'Account',
    ],
    [
      'payment_received',
      'Payment Received',
      'Payment confirmed for Order {{order_number}}',
      'Payment Received',
      '<p>Hi {{user_name}},</p><p>We received your payment of <strong>{{currency}} {{payment_amount}}</strong> for Order <strong>{{order_number}}</strong>. Your digital files are unlocked and ready.</p>',
      'Download Purchases',
      '{{website_url}}',
      'Business',
    ],
    [
      'order_confirmation',
      'Order Confirmation',
      'Order {{order_number}} Confirmed — Instant Downloads Ready',
      'Thank You for Your Order',
      '<p>Hi {{user_name}},</p><p>Your order <strong>{{order_number}}</strong> (Total: <strong>{{currency}} {{payment_amount}}</strong>) is confirmed. Visit your Download Library to access your expiring secure links.</p>',
      'Go to My Downloads',
      '{{website_url}}',
      'Business',
    ],
    [
      'invoice_email',
      'Invoice Email',
      'Invoice {{invoice_number}} from {{company_name}}',
      'Digital Purchase Invoice',
      '<p>Hi {{user_name}},</p><p>Attached is the summary for Invoice <strong>{{invoice_number}}</strong> (Order {{order_number}}). Amount paid: <strong>{{currency}} {{payment_amount}}</strong>.</p>',
      'View Invoice',
      '{{website_url}}',
      'Business',
    ],
    [
      'refund_notification',
      'Refund Notification',
      'Refund update for Order {{order_number}}',
      'Refund Processed',
      '<p>Hi {{user_name}},</p><p>Your refund request for Order <strong>{{order_number}}</strong> ({{currency}} {{payment_amount}}) has been processed. Contact {{support_email}} for any questions.</p>',
      'Contact Support',
      '{{website_url}}',
      'Business',
    ],
    [
      'subscription_renewal',
      'Subscription Renewal',
      'Creator Plan Renewal Notice',
      'Plan Renewed Successfully',
      '<p>Hi {{user_name}},</p><p>Your creator marketplace plan has renewed for {{currency}} {{payment_amount}}.</p>',
      'Manage Account',
      '{{website_url}}',
      'Business',
    ],
    [
      'subscription_expiration',
      'Subscription Expiration',
      'Action needed: Plan expiring soon',
      'Subscription Expiration Notice',
      '<p>Hi {{user_name}},</p><p>Your creator subscription is approaching expiration. Renew anytime to keep featured storefront placement.</p>',
      'Renew Now',
      '{{website_url}}',
      'Business',
    ],
    [
      'promotional_email',
      'Promotional Email',
      'Save up to 40% on new digital releases at {{company_name}}',
      'Upgrade Your Creativity',
      '<p>Hi {{user_name}},</p><p>Use code <strong>DIGIAZ20</strong> for 20% off qualifying digital products on {{company_name}} this week.</p>',
      'Shop New Releases',
      '{{website_url}}',
      'Marketing',
    ],
    [
      'newsletter',
      'Newsletter',
      'Weekly Creator Roundup — {{company_name}}',
      'Fresh Creative Assets This Week',
      '<p>Hi {{user_name}},</p><p>Explore top trending eBooks, audio packs, 4K video templates, and UI systems curated by our editorial team.</p>',
      'Browse Marketplace',
      '{{website_url}}',
      'Marketing',
    ],
    [
      'security_alert',
      'Security Alert',
      'Security alert for your {{company_name}} account',
      'Account Security Notice',
      '<p>Hi {{user_name}},</p><p>A new sign-in or security change occurred on your account ({{user_email}}). If this wasn’t you, reset your password immediately.</p>',
      'Review Security',
      '{{website_url}}',
      'Security',
    ],
    [
      'admin_notification',
      'Admin Notification',
      'Admin Alert: Action Required on {{company_name}}',
      'Marketplace Admin Notification',
      '<p>Hello Administrator,</p><p>A new marketplace event (Order {{order_number}} / registration / approval request) awaits review in the Admin Dashboard.</p>',
      'Open Admin Console',
      '{{website_url}}',
      'Admin',
    ],
  ];
  const insertTemplate = db.prepare(`
    INSERT OR IGNORE INTO email_templates (template_key, name, subject, heading, body_html, cta_label, cta_url_var, category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of templates) {
    insertTemplate.run(...t);
  }

  // Automation Rules
  const automations: Array<[string, string, string, number]> = [
    ['user_registered', 'Send Email Verification on Registration', 'email_verification', 1],
    ['email_verified', 'Send Welcome Email After Verification', 'welcome_email', 1],
    ['password_reset_requested', 'Send Password Reset Link', 'password_reset', 1],
    ['order_paid', 'Send Order Confirmation & Download Link', 'order_confirmation', 1],
    ['refund_approved', 'Send Refund Notification', 'refund_notification', 1],
    ['admin_new_seller', 'Notify Admin on Seller Registration', 'admin_notification', 1],
  ];
  const insertAuto = db.prepare(`
    INSERT OR IGNORE INTO email_automation_rules (event_key, name, template_key, enabled)
    VALUES (?, ?, ?, ?)
  `);
  for (const a of automations) {
    insertAuto.run(...a);
  }

  // Blog posts (SEO content)
  const blogCount = (db.prepare('SELECT COUNT(*) as c FROM blog_posts').get() as { c: number }).c;
  if (blogCount === 0) {
    const insertBlog = db.prepare(`
      INSERT INTO blog_posts (slug, title, excerpt, content, category, author_name, cover_image)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertBlog.run(
      'how-to-sell-digital-products-2026',
      'How Creators Build Recurring Income Selling Digital Products in 2026',
      'Learn how to package eBooks, audio stems, UI templates, and presets for instant global delivery.',
      'Digital products allow independent designers, writers, musicians, and engineers to build an asset once and deliver it globally with zero inventory overhead. On ATOZ Market, creators retain 80% of every verified sale while our platform handles secure file storage, expiring download links, coupon campaigns, and PayPal checkout.',
      'Creator Guide',
      'Elena Vance',
      '/src/assets/images/product_ebook_marketing_1796622064688.webp'
    );
    insertBlog.run(
      'securing-digital-downloads-watermarking',
      'How ATOZ Market Protects Seller Files with Expiring Tokens & Previews',
      'A closer look at separated preview storage, SHA-256 verification, and server-side purchase checks.',
      'Protecting creator intellectual property is central to digital commerce. Never expose raw storage URLs in the browser. ATOZ Market stores original files in isolated private storage, serves low-risk previews separately, and issues single-use or rate-limited expiring download tokens only after verified payment.',
      'Platform Security',
      'Marcus Sterling',
      '/src/assets/images/product_3d_assets_1796622066341.webp'
    );
    insertBlog.run(
      'choosing-right-royalty-free-music-video',
      'Choosing Royalty-Free Cinematic Music & 4K Templates for Client Work',
      'Ensure your commercial licenses cover YouTube monetization, podcasts, and client deliverables.',
      'Understanding commercial licensing saves creative agencies time and legal risk. Always verify that your WAV stems and 4K motion packs include multi-platform commercial clearance, and keep your invoice PDF stored in your ATOZ Download Library.',
      'Audio & Video',
      'Soren Lindqvist',
      '/src/assets/images/product_music_cinematic_1796622065060.webp'
    );
  }

  // App Releases (Multi-Device Download Center)
  const relCount = (db.prepare('SELECT COUNT(*) as c FROM app_releases').get() as { c: number }).c;
  if (relCount === 0) {
    const insertRel = db.prepare(`
      INSERT INTO app_releases (
        version, channel, platform, title, min_os_version, file_path, external_url,
        file_size_label, sha256_checksum, release_notes, install_instructions,
        permissions_json, is_latest, is_recommended, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertRel.run(
      '1.0.0',
      'Stable',
      'web',
      'ATOZ Market Progressive Web App (PWA)',
      'Modern Chrome, Edge, Safari, Firefox, Brave, Samsung Internet',
      '',
      '/',
      '2.1 MB Cached Shell',
      'pwa-service-worker-verified',
      'Full offline-capable storefront shell, instant cart & wishlist sync, and standalone app window.',
      'Click "Install ATOZ App" in the header or browser address bar to install directly onto any device.',
      JSON.stringify(['Offline Asset Cache', 'Secure HTTPS Storage']),
      1,
      1,
      1
    );
    insertRel.run(
      '1.0.0',
      'Stable',
      'android',
      'ATOZ Market for Android (APK / Play Store)',
      'Android 9.0 (Pie) or higher',
      '',
      '',
      'Pending Admin Build Upload',
      '',
      'Native Capacitor Android wrapper with biometric login and background download manager.',
      'Install the PWA immediately via Chrome on Android ("Add to Home Screen"), or download the signed APK once uploaded by an administrator.',
      JSON.stringify(['Internet Access', 'Storage Download Access']),
      1,
      0,
      1
    );
    insertRel.run(
      '1.0.0',
      'Stable',
      'ios',
      'ATOZ Market for iPhone & iPad',
      'iOS 15.0 / iPadOS 15.0 or higher',
      '',
      '',
      'Web App Ready',
      '',
      'Full-screen iOS Safari Web App with custom 180x180 Home Screen icon.',
      'Open this site in Safari, tap the Share icon at the bottom bar, and select "Add to Home Screen". Never install APK files on iPhone or iPad.',
      JSON.stringify(['Safari Web Clip', 'Offline Shell']),
      1,
      0,
      1
    );
    insertRel.run(
      '1.0.0',
      'Stable',
      'windows',
      'ATOZ Market for Windows 10 & 11',
      'Windows 10 (64-bit) / Windows 11',
      '',
      '',
      'Pending Admin EXE/MSIX Upload',
      '',
      'Desktop app wrapper with native file downloads and system tray notifications.',
      'Install immediately as a desktop app in Microsoft Edge or Google Chrome via the address bar Install icon, or upload an EXE/MSIX in Admin App Management.',
      JSON.stringify(['Network Access', 'Local Downloads Folder']),
      1,
      0,
      1
    );
    insertRel.run(
      '1.0.0',
      'Stable',
      'macos',
      'ATOZ Market for macOS (Apple Silicon & Intel)',
      'macOS 12 Monterey or higher',
      '',
      '',
      'Pending Admin DMG Upload',
      '',
      'Universal macOS desktop experience with Retina thumbnails and native audio preview.',
      'In Safari on macOS Sonoma+, choose File -> Add to Dock, or install via Chrome/Edge. Upload signed DMG/PKG builds via Admin Dashboard.',
      JSON.stringify(['Network Access', 'Downloads Access']),
      1,
      0,
      1
    );
    insertRel.run(
      '1.0.0',
      'Stable',
      'linux',
      'ATOZ Market for Linux (Ubuntu / AppImage / DEB)',
      'Ubuntu 20.04+ / Debian 11+ / Fedora',
      '',
      '',
      'Pending Admin Package Upload',
      '',
      'Cross-distro AppImage & DEB package configuration for creators on Linux.',
      'Install as a Chromium/Brave PWA right now, or upload a .AppImage / .deb release in Admin App Management.',
      JSON.stringify(['Network Access']),
      1,
      0,
      1
    );
    insertRel.run(
      '1.0.0',
      'Stable',
      'chromebook',
      'ATOZ Market for Chromebook',
      'ChromeOS 100+',
      '',
      '/',
      '2.1 MB PWA',
      'pwa-chromeos-verified',
      'Optimized keyboard & touch support for Chromebook laptops and tablets.',
      'Click the Install icon in the ChromeOS address bar or use the Install ATOZ App button below.',
      JSON.stringify(['Offline Cache']),
      1,
      1,
      1
    );
  }

  syncDisplayImagesToWebpAndRepairTemplates(db);
}

function resolveWebpVariantIfPresent(url: string): string {
  if (!url || url.endsWith('.webp') || url.includes('Atoz_app_icon_1b4e4c10.png')) return url;
  if (!/\.(jpg|jpeg|png)$/i.test(url)) return url;
  const candidateUrl = url.replace(/\.(jpg|jpeg|png)$/i, '.webp');
  if (candidateUrl.startsWith('/assets/')) {
    const disk = path.resolve(process.cwd(), 'public', candidateUrl.slice(1));
    if (fs.existsSync(disk)) return candidateUrl;
  } else if (candidateUrl.startsWith('/src/')) {
    const disk = path.resolve(process.cwd(), candidateUrl.slice(1));
    if (fs.existsSync(disk)) return candidateUrl;
  } else if (candidateUrl.startsWith('/storage/previews/')) {
    const disk = path.resolve(process.cwd(), candidateUrl.slice(1));
    if (fs.existsSync(disk)) return candidateUrl;
  }
  return url;
}

function syncDisplayImagesToWebpAndRepairTemplates(database: DatabaseSync) {
  // 1. Upgrade product thumbnails and preview image galleries to verified WebP assets
  const prodRows = database
    .prepare('SELECT id, thumbnail_url, preview_images_json FROM products')
    .all() as Array<{ id: number; thumbnail_url: string; preview_images_json: string }>;
  const updateProdImg = database.prepare(
    'UPDATE products SET thumbnail_url = ?, preview_images_json = ? WHERE id = ?'
  );

  for (const row of prodRows) {
    const nextThumb = resolveWebpVariantIfPresent(row.thumbnail_url);
    let parsedPreviews: string[] = [];
    try {
      parsedPreviews = JSON.parse(row.preview_images_json || '[]') as string[];
    } catch {
      parsedPreviews = [];
    }
    const nextPreviews = parsedPreviews.map((u) => resolveWebpVariantIfPresent(u));
    const nextJson = JSON.stringify(nextPreviews);
    if (nextThumb !== row.thumbnail_url || nextJson !== row.preview_images_json) {
      updateProdImg.run(nextThumb, nextJson, row.id);
    }
  }

  // 2. Upgrade seller avatars & blog cover images to WebP where converted
  const sellerRows = database.prepare('SELECT id, profile_image FROM sellers').all() as Array<{
    id: number;
    profile_image: string;
  }>;
  const updateSellerImg = database.prepare('UPDATE sellers SET profile_image = ? WHERE id = ?');
  for (const s of sellerRows) {
    const next = resolveWebpVariantIfPresent(s.profile_image);
    if (next !== s.profile_image) updateSellerImg.run(next, s.id);
  }

  const blogRows = database.prepare('SELECT id, cover_image FROM blog_posts').all() as Array<{
    id: number;
    cover_image: string;
  }>;
  const updateBlogImg = database.prepare('UPDATE blog_posts SET cover_image = ? WHERE id = ?');
  for (const b of blogRows) {
    const next = resolveWebpVariantIfPresent(b.cover_image);
    if (next !== b.cover_image) updateBlogImg.run(next, b.id);
  }

  // 3. Repair starter studio_templates thumbnails to verified WebP assets on disk
  const templateThumbRepairs: Record<string, string> = {
    'studio-social-post-square': '/assets/aistudio/brand_color_tem_81df09b8.webp',
    'studio-instagram-story': '/assets/aistudio/brand_color_6e603d26.webp',
    'studio-youtube-thumbnail': '/src/assets/images/product_video_templates_1796622065700.webp',
    'studio-business-flyer': '/src/assets/images/product_3d_assets_1796622066341.webp',
    'studio-achievement-certificate': '/assets/aistudio/Art_work_3_a894d5f5.webp',
    'studio-ebook-cover': '/src/assets/images/product_ebook_marketing_1796622064688.webp',
    'studio-presentation-slide': '/src/assets/images/product_nature_photo_1796622065240.webp',
    'studio-printable-poster': '/assets/aistudio/Posters_perint_4_08386c62.webp',
  };
  const tplRows = database.prepare('SELECT id, slug, thumbnail_url FROM studio_templates').all() as Array<{
    id: number;
    slug: string;
    thumbnail_url: string;
  }>;
  const updateTplImg = database.prepare('UPDATE studio_templates SET thumbnail_url = ? WHERE id = ?');
  for (const t of tplRows) {
    const target = templateThumbRepairs[t.slug] || resolveWebpVariantIfPresent(t.thumbnail_url);
    if (target && target !== t.thumbnail_url) {
      updateTplImg.run(target, t.id);
    }
  }
}
