import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

function resolveMasterFilename(displayFilename: string): string {
  const privateDir = path.resolve(process.cwd(), 'storage/private');
  if (fs.existsSync(path.join(privateDir, displayFilename))) return displayFilename;
  const stem = displayFilename.replace(/\.[^.]+$/, '');
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const candidate = `${stem}${ext}`;
    if (fs.existsSync(path.join(privateDir, candidate))) return candidate;
  }
  return displayFilename;
}

function getAssetStats(filename: string): { bytes: number; label: string; format: string } {
  const masterName = resolveMasterFilename(filename);
  const ext = path.extname(masterName).replace('.', '').toUpperCase() || 'WEBP';
  try {
    const privatePath = path.resolve(process.cwd(), 'storage/private', masterName);
    const publicPath = path.resolve(process.cwd(), 'public/assets/aistudio', filename);
    const filePath = fs.existsSync(privatePath) ? privatePath : publicPath;
    const bytes = fs.statSync(filePath).size;
    return {
      bytes,
      label: `${Math.max(1, Math.round(bytes / 1024))} KB`,
      format: ext,
    };
  } catch {
    return { bytes: 48000, label: '48 KB', format: ext };
  }
}

const IPHONE_CASE_TITLES = [
  'Neon Velvet Fluid Ribbon Phone Case Design',
  'Prism Chrome & Lilac Wave Phone Case Design',
  'Pastel Watercolor Silk Flow Mobile Cover',
  'Cyberpunk Samurai Street Art Phone Case',
  'Cosmic Aurora Glass Swirl Phone Cover Design',
  'Botanical Gold Leaf Sage Mobile Case Art',
  'Midnight Obsidian Geometric Hex Case Design',
  'Sunset Terracotta Desert Arch Phone Cover',
  'Minimalist Bauhaus Color Block Mobile Case',
  'Iridescent Pearl Shell Abstract Phone Cover',
  'Retro Synthwave Grid Horizon Phone Case',
  'Emerald Marble & Copper Foil Mobile Cover',
  'Holographic Liquid Chrome Phone Case Art',
  'Soft Blush Peony & Ink Line Case Design',
  'Tokyo Rainy Neon Alley Mobile Cover Art',
  'Matte Carbon & Cyan Racing Stripe Case',
  'Celestial Moon Phases Starlight Phone Cover',
  'Sunburst Retro Groovy Wave Mobile Case',
  'Nordic Alpine Mist Peak Phone Cover Art',
  'Golden Hour Lavender Meadow Case Design',
  'Abstract Brushstroke Studio Pastel Phone Cover',
  'Electric Cobalt Lightning Aura Case Design',
  'Minimalist Coffee & Cream Checks Mobile Cover',
  'Ocean Foam Turquoise Tide Phone Case Art',
  'Vintage Postage & Botanical Collage Cover',
  'Rose Quartz Crystal Veins Mobile Case Design',
  'Monochrome Ink Topography Contour Case',
  'Tropical Monstera & Coral Glow Phone Cover',
  'Urban Graffiti Tag & Stencil Case Design',
  'Amber Honeycomb Luxury Geometric Phone Cover',
  'Stained Glass Prism Mosaic Mobile Case',
  'Dreamy Cloudscape Horizon Phone Cover Design',
];

const SAMSUNG_CASE_TITLES = [
  'Royal Indigo & Teal Gradient Phone Case Design',
  'Sculpted Obsidian Wave Backside Case Art',
  'Galaxy M14 Matte Carbon Hex Phone Cover',
  'Galaxy S-Series Satin Titanium Ribbon Case',
  'Crimson & Gold Fluid Ink Mobile Cover',
  'Nordic Minimalist Slate Pebble Phone Case',
  'Emerald Forest Mist Botanical Case Design',
  'Cyber Grid Hologram Shield Phone Cover',
  'Desert Clay & Charcoal Abstract Mobile Case',
  'Midnight Starfield Nebula Galaxy Case Art',
  'Pastel Lilac Cloud Swirl Phone Cover',
  'Electric Lime & Slate Dynamic Stripe Case',
  'Warm Amber Terrazzo Speckle Mobile Cover',
  'Deep Sea Bioluminescent Coral Case Design',
  'Brushed Steel & Sapphire Accent Phone Cover',
  'Golden Marble & Onyx Vein Galaxy Case',
  'Retro Arcade Pixel Pop Mobile Cover Art',
  'Cherry Blossom & Ink Wash Phone Case',
  'Velvet Burgundy Floral Crest Case Design',
  'Minimalist Arch & Sun Silhouette Cover',
  'Arctic Frost Crystal Facet Phone Case',
  'Neon Magenta & Cyan Wave Mobile Cover',
  'Sage & Terracotta Botanical Print Case',
  'Obsidian Stealth Armor Texture Case Art',
  'Sunset Gradient Horizon Bar Phone Cover',
  'Cobalt Blueprint Wireframe Mobile Case',
  'Art Deco Fan & Gold Foil Phone Cover',
  'Tropical Palm Shadow Sand Case Design',
  'Silk Pearl & Champagne Swirl Phone Case',
  'Monochrome Checkerboard Street Mobile Cover',
  'Aurora Green & Violet Ripple Case Art',
  'Galaxy M14 Vibrant Pop Geometric Cover',
  'Galaxy M14 Pastel Dream Clouds Phone Case',
  'Galaxy M14 Bold Abstract Brush Case Design',
  'Galaxy M14 Midnight Luxury Marble Cover',
  'Galaxy M14 Studio Minimal Gradient Case',
];

const STUDIO_EDITION_TITLES = [
  'Cotton Candy Sunset Clouds Phone Cover Design',
  'Pastel Dreamy Sky & Soft Glow Mobile Case',
  'Velvet Twilight Gradient Horizon Phone Cover',
  'Pearl Iridescent Silk Swirl iPhone & Android Case',
  'Botanical Pressed Wildflowers Phone Case Art',
  'Golden Sunbeam Meadow Pastel Mobile Cover',
  'Minimalist Sage & Cream Organic Wave Case',
  'Midnight Indigo & Rose Gold Marble Phone Cover',
  'Soft Lavender Mist & Stars Mobile Case Design',
  'Coastal Turquoise Ocean Breeze Phone Cover',
  'Warm Terracotta Sun & Arch Aesthetic Case',
  'Luminous Butterfly Garden Pastel Case Art',
  'Crisp Monochrome Line Art Portrait Case',
  'Blush Pink Peony Bouquet Phone Cover Design',
  'Retro 70s Groovy Floral Ribbon Mobile Case',
  'Cyber Chrome Heart & Aura Glow Case Art',
  'Emerald Velvet & Gold Vein Luxury Phone Cover',
  'Frosted Glass Pastel Ombre Mobile Case',
  'Celestial Crescent Moon & Sparkle Case Design',
  'Cozy Aesthetic Latte & Swirl Phone Cover',
  'Electric Neon Wave & Dark Glass Case Art',
  'Sunlit Daisy Field Minimalist Mobile Cover',
  'Soft Peach Sunset Ripple Phone Case Design',
  'Royal Sapphire Silk Fold Aesthetic Case',
  'Modernist Bauhaus Shapes Studio Mobile Cover',
  'Coral Reef Watercolor Splash Phone Case Art',
  'Starry Night Pastel Nebula Mobile Case',
  'Artisan Watercolor Koi & Lotus Phone Cover',
  'Velvet Espresso & Caramel Swirl Case Design',
  'Mint Macaron & Cloud Aesthetic Mobile Cover',
  'Gilded Frame Floral Tapestry Phone Case',
  'Prism Light Refraction Crystal Case Design',
  'Summer Citrus & Botanical Leaf Phone Cover',
  'Lavender Haze Dreamscape Aesthetic Case',
  'Rose Gold Ribbon & Silk Glow Mobile Cover',
  'Midnight Cobalt Brushstroke Studio Case',
  'Warm Ivory Linen & Gold Line Phone Cover',
  'Cosmic Dust Violet Aura Mobile Case Design',
  'Obsidian Black & Silver Marble Phone Cover',
  'Champagne Pearl Satin Bow & Hearts Case Design',
  'Pastel Kawaii Cats & Clouds Comic Phone Cover',
];

export function seedMobileCoverDesigns(
  db: DatabaseSync,
  sellers: { s1: number; s2: number; s3: number }
) {
  const { s1, s2, s3 } = sellers;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO products (
      seller_id, title, slug, description, category_slug, subcategory, event_name,
      price, discount_price, thumbnail_url, preview_images_json, preview_file_url,
      private_file_path, original_filename, file_format, file_size_bytes, file_size_label,
      license_type, version, features_json, tags_json, whats_included_json,
      system_requirements, page_count, duration_seconds, resolution,
      status, badge, is_featured, sales_count, download_count, rating, review_count, is_demo,
      editable_in_studio, studio_access_tier, supported_export_formats
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const aiStudioDir = path.resolve(process.cwd(), 'public/assets/aistudio');
  if (!fs.existsSync(aiStudioDir)) return;

  const files = fs
    .readdirSync(aiStudioDir)
    .filter(
      (f) =>
        f.endsWith('.webp') &&
        f !== 'ChatGPT_Image_May_9__2026__09_54_52_mkj_5919cdf4.webp' &&
        (f.startsWith('mobile-cover-design-for-') ||
          f.startsWith('mobile-cover-backside-design-') ||
          f.startsWith('ChatGPT_Image_May_9_') ||
          f.startsWith('balak_') ||
          f.startsWith('drfea_') ||
          f.startsWith('Screenshot_20260509_'))
    )
    .sort();

  let iphoneIdx = 0;
  let samsungIdx = 0;
  let studioIdx = 0;

  files.forEach((file, idx) => {
    const isIphone = file.startsWith('mobile-cover-design-for-iphone-');
    const isSamsung =
      file.startsWith('mobile-cover-design-for-samsung-') ||
      file.startsWith('mobile-cover-backside-design-for-samsung-');
    const isAndroid = file.startsWith('mobile-cover-design-for-indroid-');

    let title: string;
    let subcategory: string;

    if (file.startsWith('balak_')) {
      title = 'Obsidian Black & Silver Marble Phone Cover Design';
      subcategory = 'Luxury Marble & Texture Cases';
    } else if (file.startsWith('drfea_')) {
      title = 'Champagne Pearl Satin Bow & Micro-Hearts Phone Cover';
      subcategory = 'Aesthetic & Fashion Cases';
    } else if (file.startsWith('Screenshot_20260509_')) {
      title = 'Pastel Kawaii Cats & Clouds Comic Panel Phone Cover';
      subcategory = 'Cute & Illustrated Phone Cases';
    } else if (isIphone) {
      title = IPHONE_CASE_TITLES[iphoneIdx++ % IPHONE_CASE_TITLES.length];
      subcategory = 'iPhone & Universal Case Series';
    } else if (isSamsung) {
      title = SAMSUNG_CASE_TITLES[samsungIdx++ % SAMSUNG_CASE_TITLES.length];
      subcategory = 'Samsung Galaxy & Android Series';
    } else if (isAndroid) {
      title =
        idx % 2 === 0
          ? 'Aurora Ribbon AMOLED Universal Android Case Design'
          : 'Electric Violet Prism Universal Android Case Design';
      subcategory = 'Android Universal Case Series';
    } else {
      title = STUDIO_EDITION_TITLES[studioIdx++ % STUDIO_EDITION_TITLES.length];
      subcategory = 'Aesthetic & Custom Studio Cases';
    }

    const shortHash = file.replace(/\.[^.]+$/, '').slice(-8).toLowerCase();
    const slug = `mobile-cover-design-${shortHash}`;
    const masterFile = resolveMasterFilename(file);
    const stats = getAssetStats(file);
    const sellerId = idx % 3 === 0 ? s1 : idx % 3 === 1 ? s2 : s3;
    const publicUrl = `/assets/aistudio/${file}`;

    const basePrice = idx % 4 === 0 ? 11.99 : idx % 3 === 0 ? 9.99 : 8.99;
    const discountPrice = idx % 4 === 0 ? 7.99 : idx % 3 === 0 ? 6.99 : 5.99;

    insertStmt.run(
      sellerId,
      title,
      slug,
      'Universal print-ready mobile cover design engineered to fit all iPhone (16/15/14/13/12/SE), Samsung Galaxy (S24/S23/A-Series/M14), Google Pixel, OnePlus, and all Android phone case sizes. Open directly in ATOZ Design Studio to snap to your exact phone model cutout, add custom text or monograms, and export high-DPI print masters.',
      'mobile-cover-design',
      subcategory,
      'Mobile Cover Design Collection',
      basePrice,
      discountPrice,
      publicUrl,
      JSON.stringify([publicUrl]),
      '',
      masterFile,
      `${slug}.${stats.format.toLowerCase()}`,
      stats.format,
      stats.bytes,
      stats.label,
      'Commercial & Personal POD License',
      '1.0.0',
      JSON.stringify([
        'Fits all iPhone, Samsung Galaxy & Android phone cover sizes',
        'Auto-scale presets for 5.4" to 6.9" displays + 3mm print bleed',
        'Customizable in ATOZ Design Studio (text, colors, monograms)',
        'Print-on-Demand & personal case printing ready (PNG, JPG, PDF, SVG, WEBP)',
      ]),
      JSON.stringify([
        'mobile cover',
        'phone case',
        'iphone case',
        'android case',
        'samsung galaxy',
        'print ready',
      ]),
      JSON.stringify([
        `Original ${stats.format} High-Res Case Artwork`,
        'iPhone & Android Multi-Size Studio Presets (16/15/14/13/S24/M14/Pixel)',
        'ATOZ Design Studio Editing & Bleed Guide Access',
        'Commercial POD & Personal License',
      ]),
      'Universal phone cover sizing in ATOZ Design Studio or any sublimation / UV case printer software',
      null,
      null,
      'Universal Fit: All iPhone & Android Sizes (300 DPI)',
      'published',
      idx < 4 ? 'Featured' : idx % 5 === 0 ? 'Bestseller' : 'All Phone Sizes',
      idx < 3 ? 1 : 0,
      14 + ((idx * 5) % 42),
      20 + ((idx * 7) % 65),
      4.8 + ((idx % 3) * 0.1),
      5 + (idx % 14),
      1,
      1,
      'included',
      JSON.stringify(['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg'])
    );
  });
}
