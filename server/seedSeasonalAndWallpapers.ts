import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

interface SeasonalAssetSpec {
  file: string;
  slug: string;
  title: string;
  categorySlug: 'artwork' | 'images' | 'wallpapers' | 'graphics' | 'posters';
  subcategory: string;
  eventName: string;
  description: string;
  price: number;
  discountPrice: number;
  tags: string[];
  badge: string;
  featured: number;
  sellerSlot: 1 | 2 | 3;
  resolution: string;
}

function resolveMasterFilename(displayFilename: string): string {
  const privateDir = path.resolve(process.cwd(), 'storage/private');
  if (fs.existsSync(path.join(privateDir, displayFilename))) return displayFilename;
  const stem = displayFilename.replace(/\.[^.]+$/, '');
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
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
    return { bytes: 64000, label: '64 KB', format: ext };
  }
}

function titleFromHashFilename(prefix: string, idx: number, descriptors: string[]): string {
  return descriptors[idx % descriptors.length] || `${prefix} Edition #${idx + 1}`;
}

export function seedSeasonalAndWallpaperCollections(
  db: DatabaseSync,
  sellers: { s1: number; s2: number; s3: number }
) {
  const { s1, s2, s3 } = sellers;

  const insertWithEvent = db.prepare(`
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
  const rawFiles = fs.existsSync(aiStudioDir) ? fs.readdirSync(aiStudioDir).sort() : [];
  const dirFileByStem = new Map<string, string>();
  for (const f of rawFiles) {
    if (!/\.(webp|jpg|jpeg|png)$/i.test(f)) continue;
    const stem = f.replace(/\.[^.]+$/, '');
    const existing = dirFileByStem.get(stem);
    if (!existing || f.toLowerCase().endsWith('.webp')) {
      dirFileByStem.set(stem, f);
    }
  }
  const dirFiles = Array.from(dirFileByStem.values()).sort();

  const specs: SeasonalAssetSpec[] = [];

  // 1. Holiday & Winter Fantasy Collection (43 files -> artwork)
  const holidayFiles = dirFiles.filter((f) => f.startsWith('Holiday_'));
  const holidayTitles = [
    'Crimson Sleigh & Winter Hearth Greeting',
    'Golden Ornament Snowfall Festive Illustration',
    'Enchanted Cozy Cabin Holiday Scene',
    'Midnight Candlelight & Pine Garland Card',
    'Frosted Evergreen Village Lantern Print',
    'Velvet Ribbon Gift Box Celebration Art',
    'Starlight Reindeer Silhouette Winter Poster',
    'Nordic Cocoa & Cinnamon Morning Print',
    'Crystal Snowflake Wreath Collector Artwork',
    'Fireplace Stockings & Warm Amber Glow',
    'Snow-Dusted Streetlamp Carolers Edition',
    'Botanical Holly Berry Holiday Framed Art',
    'Sparkling Champagne Toast New Year Design',
    'Artisan Gingerbread Bakery Cozy Print',
    'Winter Solstice Owl & Crescent Moon Art',
    'Crimson Cardinal on Snowy Birch Branch',
    'Festive String Lights & Pinecones Graphic',
    'Vintage Express Polar Train Holiday Print',
    'Frosted Windowpane Snowman Greeting Card',
    'Gilded Bell & Cedar Bough Ornament Art',
    'Alpine Ski Chalet Twilight Poster',
    'Silver & Cobalt Starburst Festive Artwork',
    'Cozy Knitted Sweater Mug Winter Illustration',
    'Midnight Fireworks Harbor Celebration Art',
    'Candlelit Feast & Evergreen Centerpiece',
    'Aurora Borealis Pine Forest Holiday Print',
    'Snowy Cathedral Square Evening Artwork',
    'Peppermint Candy Cane & Ribbon Sticker Set',
    'Festive Golden Garland Celebration Banner',
    'Warm Lantern Path Through Winter Woods',
    'Sparkling Confetti Gala Invitation Art',
    'Hand-Painted Poinsettia Floral Greeting',
    'Arctic Fox Under Northern Lights Print',
    'Golden Star Tree Topper Festive Graphic',
    'Vintage Postcard Winter Ski Slope Art',
    'Frosted Berry & Eucalyptus Holiday Wreath',
    'Cozy Reading Corner Snowfall Print',
    'Brass Bell & Velvet Bow Celebration Art',
    'Twilight Ice Skating Pond Illustration',
    'Festive Gold Foil Typography Greeting',
    'Mountain Lodge Chimney Smoke Winter Scene',
    'Twinkling Fairy Lights Pine Branch Artwork',
    'Heirloom Nutcracker Parade Holiday Print',
  ];
  holidayFiles.forEach((file, idx) => {
    const numMatch = file.match(/Holiday_(\d+)/);
    const num = numMatch ? numMatch[1] : String(idx + 1);
    specs.push({
      file,
      slug: `holiday-winter-fantasy-${num}`,
      title: holidayTitles[idx] || `Holiday Winter Fantasy Artwork #${num}`,
      categorySlug: 'artwork',
      subcategory: 'Seasonal & Holiday Fine Art',
      eventName: 'Holiday & Winter Fantasy Collection',
      description:
        'High-detail seasonal illustration ideal for greeting cards, framed wall prints, social holiday campaigns, gift tags, and custom festive invitations inside ATOZ Design Studio.',
      price: idx % 3 === 0 ? 15.99 : 13.99,
      discountPrice: idx % 3 === 0 ? 11.99 : 9.99,
      tags: ['holiday', 'winter', 'festive', 'artwork', 'printable', 'seasonal'],
      badge: idx < 4 ? 'Featured' : idx % 5 === 0 ? 'Bestseller' : 'Seasonal',
      featured: idx < 2 ? 1 : 0,
      sellerSlot: ((idx % 3) + 1) as 1 | 2 | 3,
      resolution: 'Print & Studio Ready (300 DPI)',
    });
  });

  // 2. Landscape & Scenic Photography Showcase (9 files -> images)
  const landscapeFiles = dirFiles.filter((f) => f.startsWith('Landscape_'));
  const landscapeTitles = [
    'Emerald Alpine Valley Golden Hour Horizon',
    'Misty Coastal Cliffs & Ocean Tide Vista',
    'Sunlit Canyon Ridge Wide Panoramic Scene',
    'Reflective Glacier Lake & Pine Peaks',
    'Dramatic Sunset Over Lavender Rolling Hills',
    'Serene Autumn Forest Stream Long Exposure',
    'Snow-Capped Dolomites Dawn Ridge Photo',
    'Tropical Turquoise Cove Aerial Landscape',
    'Golden Desert Dunes Wind-Carved Shadows',
  ];
  landscapeFiles.forEach((file, idx) => {
    const numMatch = file.match(/Landscape_(\d+)/);
    const num = numMatch ? numMatch[1] : String(idx + 1);
    specs.push({
      file,
      slug: `landscape-scenic-vista-${num}`,
      title: landscapeTitles[idx] || `Scenic Landscape Photography #${num}`,
      categorySlug: 'images',
      subcategory: 'Scenic & Travel Photography',
      eventName: 'Landscape & Scenic Photography Showcase',
      description:
        'Crisp wide-angle scenic photography master suited for hero banners, editorial articles, travel lookbooks, wall art prints, and color-graded social layouts.',
      price: 18.99,
      discountPrice: 13.99,
      tags: ['landscape', 'photography', 'nature', 'scenic', 'travel', 'hd'],
      badge: idx < 2 ? 'Featured' : 'Popular',
      featured: idx === 0 ? 1 : 0,
      sellerSlot: 2,
      resolution: 'High-Resolution Editorial Photo',
    });
  });

  // 3. Desktop, Smart TV & Mobile Wallpapers Expo (40 files -> wallpapers)
  const wallpaperFiles = dirFiles.filter(
    (f) => f.startsWith('wallpaper-for-') || f.startsWith('mobile-cover-design-77ee5a-thumb')
  );
  const desktopNames = [
    'Obsidian Horizon Abstract 4K Desktop',
    'Prismatic Glass Gradient Desktop Studio',
    'Midnight Indigo Geometric Desktop Screen',
    'Velvet Teal & Amber Waves Desktop Art',
    'Minimalist Matte Carbon Desk Wallpaper',
    'Liquid Chrome Ribbon 5K Desktop Scene',
    'Warm Terracotta Arch Studio Desktop',
    'Cyber Grid Twilight Display Wallpaper',
    'Soft Pastel Silk Flow Desktop Edition',
    'Emerald Nebula Cosmic Desktop Background',
    'Bauhaus Geometry Clean Desk Wallpaper',
    'Brushed Titanium Light Beam Desktop',
    'Nordic Mist Monolith 4K Desktop Screen',
    'Royal Sapphire Crystal Facet Desktop',
    'Sunrise Amber Fog Desktop Display',
    'Slate Architectural Shadow Desktop Art',
  ];
  const smartTvNames = [
    'Cinema Obsidian & Gold Ribbon 4K Smart TV',
    'Deep Ocean Bioluminescent Glow TV Screen',
    'Gallery Abstract Oil Texture Smart TV Art',
    'Cosmic Nebula Horizon 4K Living Room TV',
    'Minimalist Sandstone Dunes Smart TV Scene',
    'Warm Fireplace Ambient Light Smart TV',
    'Botanical Shadow Frame 4K Display TV',
    'Twilight Skyline Reflections Smart TV',
    'Emerald & Copper Marble 4K TV Backdrop',
    'Nordic Aurora Borealis Wide Smart TV',
    'Velvet Midnight Silk Wave 4K TV Frame',
    'Studio Neon Halo Abstract Smart TV Art',
    'Sunlit Travertine Gallery Smart TV Frame',
    'Geometric Prism Spectrum 4K TV Screen',
    'Atmospheric Mountain Fog Smart TV Backdrop',
    'Crimson & Ink Fluid Art 4K Smart TV',
    'Modernist Terrazzo Gallery Smart TV Art',
    'Starfield Deep Space Lounge 4K Smart TV',
    'Pastel Horizon Morning Calm Smart TV',
    'Architectural Concrete Light Smart TV',
    'Liquid Gold Horizon Ambient 4K Smart TV',
    'Monochrome Alpine Peak 4K Smart TV Frame',
    'Serene Zen Garden Ripples Smart TV Art',
  ];
  let desktopIdx = 0;
  let tvIdx = 0;
  wallpaperFiles.forEach((file, idx) => {
    const isMobile = file.startsWith('mobile-cover-design-');
    const isTv = file.startsWith('wallpaper-for-smart-tv-');
    const title = isMobile
      ? 'Studio Geometric Mobile Lockscreen & Case Design'
      : isTv
      ? titleFromHashFilename('Smart TV 4K', tvIdx++, smartTvNames)
      : titleFromHashFilename('Desktop 4K', desktopIdx++, desktopNames);

    const shortHash = file.replace(/\.[^.]+$/, '').slice(-8).toLowerCase();
    specs.push({
      file,
      slug: `wallpaper-${isMobile ? 'mobile' : isTv ? 'smart-tv' : 'desktop'}-${shortHash}`,
      title,
      categorySlug: 'wallpapers',
      subcategory: isMobile
        ? 'Mobile Lockscreens & Covers'
        : isTv
        ? 'Smart TV 4K Frame Art'
        : '4K/5K Desktop Wallpapers',
      eventName: 'Desktop, Smart TV & Mobile Wallpapers Expo',
      description:
        'Ultra-crisp display wallpaper tailored for multi-monitor setups, living room Smart TV frame displays, or mobile lockscreens. Customize colors, quotes, and logos in ATOZ Design Studio.',
      price: isTv ? 11.99 : isMobile ? 7.99 : 9.99,
      discountPrice: isTv ? 8.99 : isMobile ? 5.99 : 7.49,
      tags: [
        'wallpaper',
        isMobile ? 'mobile' : isTv ? 'smart-tv' : 'desktop',
        '4k',
        'background',
        'studio',
      ],
      badge: idx < 3 ? 'Popular' : '4K Ready',
      featured: idx === 0 ? 1 : 0,
      sellerSlot: ((idx % 3) + 1) as 1 | 2 | 3,
      resolution: isMobile ? '1440 × 3120 Portrait' : '3840 × 2160 4K UHD',
    });
  });

  // 4. Minimalist Line Art Printable Pack (23 unique files -> graphics, skip Lines_pirntebel_7_ec5a48ab duplicate)
  const lineFiles = dirFiles.filter(
    (f) => f.startsWith('Lines_pirntebel_') && !f.startsWith('Lines_pirntebel_7_ec5a48ab.')
  );
  const lineArtTitles = [
    'Continuous Single-Line Silhouette Study I',
    'Minimalist Geometric Arch & Horizon Lines',
    'Organic Botanical Stem Continuous Line Print',
    'Nordic Sunburst Fine Line Minimal Poster',
    'Interlocking Wave Rhythm Line Art Sheet',
    'Architectural Portal Single-Stroke Drawing',
    'Flowing Contour Portrait Fine Line Print',
    'Celestial Moon Phases Linework Illustration',
    'Abstract Ribbon Twist Minimalist Vector Sheet',
    'Modernist Balance Stones Line Art Print',
    'Minimal Leaf Canopy Ink Line Drawing',
    'Monoline Horizon & Mountain Contour Art',
    'Editorial Hand-Drawn Grid Line Pattern',
    'Fluid Concentric Circles Fine Line Print',
    'Calm Ocean Ripple Monoline Illustration',
    'Minimalist Vase & Wildflower Line Drawing',
    'Geometric Labyrinth Precision Line Print',
    'Nordic Bird Flight Single-Line Emblem',
    'Contemporary Curve & Dot Minimal Poster',
    'Symmetric Lotus Fine Line Printable Art',
    'Abstract Horizon Waves Linework Series',
    'Gallery Staircase Perspective Line Print',
    'Pure Monoline Meditation Circle Artwork',
  ];
  lineFiles.forEach((file, idx) => {
    const numMatch = file.match(/Lines_pirntebel_(\d+)/);
    const num = numMatch ? numMatch[1] : String(idx + 1);
    specs.push({
      file,
      slug: `minimalist-line-printable-${num}`,
      title: lineArtTitles[idx] || `Minimalist Line Art Printable #${num}`,
      categorySlug: 'graphics',
      subcategory: 'Line Art & Printable Vectors',
      eventName: 'Minimalist Line Art Printable Pack',
      description:
        'Clean minimalist printable line art crafted for framed wall decor, laser engraving, vinyl decals, stationery branding, and custom typography posters in ATOZ Design Studio.',
      price: 10.99,
      discountPrice: 7.99,
      tags: ['line art', 'minimalist', 'printable', 'graphics', 'poster', 'decor'],
      badge: idx < 2 ? 'Featured' : 'Printable',
      featured: 0,
      sellerSlot: 3,
      resolution: '300 DPI Printable Poster',
    });
  });

  // 5. Cultural & Festive Illustration Collection (18 files -> artwork)
  const culturalFiles = [
    ...dirFiles.filter((f) => f.startsWith('output_-_2026-05-23T160019')),
    ...dirFiles.filter((f) => f.startsWith('output_-_2026-05-24T164')),
  ];
  const culturalTitles = [
    'Radiant Lantern Courtyard Festive Artwork',
    'Heritage Courtyard Musician Celebration Print',
    'Golden Mandala & Marigold Blossom Illustration',
    'Twilight Marketplace Festival Lights Artwork',
    'Royal Procession Ornate Tapestry Illustration',
    'Classical Silk Canopy & Archway Fine Art',
    'Festive Drum & Dance Folkloric Painting',
    'Sunlit Spice Bazaar Watercolor Artwork',
    'Peacock Feather & Geometric Tile Print',
    'Harvest Moon Lantern River Reflection Art',
    'Ornamental Brass Lamp & Incense Illustration',
    'Vibrant Embroidery Motif Heritage Poster',
    'Moonlit Terrace Storytelling Scene Artwork',
    'Ceremonial Lotus Pond & Temple Illustration',
    'Saffron & Cobalt Folk Art Story Panel',
    'Gilded Scrollwork Cultural Banner Graphic',
    'Evening Bazaar Glowing Paper Lanterns Art',
    'Timeless Folklore Collector Edition Print',
  ];
  culturalFiles.forEach((file, idx) => {
    const stamp = file.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9]+/g, '-').slice(-10).toLowerCase();
    specs.push({
      file,
      slug: `cultural-festive-illustration-${idx + 1}-${stamp}`,
      title: culturalTitles[idx] || `Cultural & Festive Collector Illustration #${idx + 1}`,
      categorySlug: 'artwork',
      subcategory: 'Cultural & Heritage Illustrations',
      eventName: 'Cultural & Festive Illustration Collection',
      description:
        'Richly textured cultural and festive illustration crafted for editorial storytelling, collector wall prints, event invitations, and bespoke print-on-demand customization.',
      price: idx % 2 === 0 ? 19.99 : 22.99,
      discountPrice: idx % 2 === 0 ? 14.99 : 16.99,
      tags: ['cultural', 'festive', 'illustration', 'artwork', 'heritage', 'print'],
      badge: idx < 3 ? 'Featured' : 'Collector',
      featured: idx < 2 ? 1 : 0,
      sellerSlot: 1,
      resolution: 'High-Res Collector Print (300 DPI)',
    });
  });

  // 6. Vintage Travel & Scenic Poster Collection (21 files -> posters)
  const vintagePosterFiles = dirFiles.filter((f) => f.startsWith('Posters_perint_'));
  const vintagePosterTitles = [
    'The Eatina Canyon Cliffside Express Vintage Poster',
    'Twin Moons Red Canyon Wilderness Travel Poster',
    'Coastal Cove & Mountain Bay Retro Poster',
    'Red Ridge Towers Alpine Lookout Vintage Print',
    'Sea Stack Cliffs & Crimson Sky Sailboat Poster',
    'Golden Horizon Spire Old Town Travel Poster',
    'Twin Masts Alpine Harbour Vintage Travel Print',
    'Bawctson Cliff Tunnel & Ocean Waves Retro Poster',
    'Nowroan Harbour Emerald Sail Travel Poster',
    'The Ganter Alpine Cloud Ridge Travel Poster',
    'Golden Desert Peaks Sunset Mirage Poster',
    'Crescent Moon Fjord Lone Explorer Poster',
    'Biplane Over Red Lookout Alpine Valley Poster',
    'Ocean Breakers & Towering Sea Cliffs Print',
    'Crimson Summit Twin Explorers Retro Poster',
    'Misty Fjord & Twin Radio Ships Vintage Print',
    'Sailing Fjord Towering Glacier Peaks Poster',
    'Terracotta Canyon Arch & Pine Forest Print',
    'Twin Peaks Sunburst Vintage Travel Poster',
    'Roaring Surf Canyon Cliffs Heritage Poster',
    'Alpine Valley Sunlit Ridge Collector Poster',
  ];
  vintagePosterFiles.forEach((file, idx) => {
    const numMatch = file.match(/Posters_perint_(\d+)/);
    const num = numMatch ? Number(numMatch[1]) : idx + 1;
    const title = vintagePosterTitles[num - 1] || `Vintage Scenic Travel Poster #${num}`;
    specs.push({
      file,
      slug: `vintage-travel-poster-${num}`,
      title,
      categorySlug: 'posters',
      subcategory: 'Vintage Travel & Scenic Posters',
      eventName: 'Vintage Travel & Scenic Poster Collection',
      description:
        'Mid-century inspired travel & landscape printable poster delivered in high-resolution format. Frame as gallery wall art or personalize typography, dates, and colors in ATOZ Design Studio.',
      price: num % 3 === 0 ? 15.99 : 13.99,
      discountPrice: num % 3 === 0 ? 11.99 : 9.99,
      tags: ['poster', 'vintage', 'travel', 'wall art', 'printable', 'retro'],
      badge: idx < 3 ? 'Featured' : idx % 4 === 0 ? 'Bestseller' : 'Printable',
      featured: idx < 2 ? 1 : 0,
      sellerSlot: ((idx % 3) + 1) as 1 | 2 | 3,
      resolution: '300 DPI Gallery Poster Print',
    });
  });

  // 7. Celestial & Lunar Art Poster Collection (20 files -> posters)
  const lunarPosterFiles = dirFiles.filter(
    (f) =>
      f.startsWith('output_-_2026-05-24T1744') ||
      f.startsWith('output_-_2026-05-24T1745') ||
      f.startsWith('output_-_2026-05-24T1746') ||
      f.startsWith('output_-_2026-05-24T1747')
  );
  const lunarPosterTitles = [
    'Golden Full Moon Over Turquoise Ocean Waves Poster',
    'Crescent Ridge Starlight Night Trail Sky Poster',
    'Sapphire Moonlit Mountain Horizon Art Poster',
    'Glowing Eclipse Corona Over Pine Summit Poster',
    'Twin Moons & Indigo Cloudscape Celestial Poster',
    'Amber Harvest Moon Swirling Cosmic Sea Poster',
    'Planetary Orbit & Golden Crescent Night Poster',
    'Velvet Nebula & Luminous Moon Archway Poster',
    'Midnight Stargazer Summit Giant Moon Poster',
    'Celestial Starburst & Misty Peaks Lunar Poster',
    'Sapphire Supermoon Atmospheric Glow Art Poster',
    'Ringed Moons & Deep Cosmos Alignment Poster',
    'Golden Cloud Halo Full Moon Collector Poster',
    'Aurora Mist & Crescent Alpine Silhouette Poster',
    'Copper Lunar Glow & Framed Stars Sky Poster',
    'Luminous Blue Moon Crater Study Wall Poster',
    'Swirling Teal Nebula Golden Moon Art Poster',
    'Night Sky Constellations & Clouds Lunar Poster',
    'Deep Space Planetary Spheres Moonrise Poster',
    'Violet Halo Orbs & Golden Full Moon Art Poster',
  ];
  lunarPosterFiles.forEach((file, idx) => {
    const stamp = file.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9]+/g, '-').slice(-10).toLowerCase();
    specs.push({
      file,
      slug: `celestial-lunar-poster-${idx + 1}-${stamp}`,
      title: lunarPosterTitles[idx] || `Celestial & Lunar Art Poster #${idx + 1}`,
      categorySlug: 'posters',
      subcategory: 'Celestial & Lunar Art Posters',
      eventName: 'Celestial & Lunar Art Poster Collection',
      description:
        'Atmospheric night-sky and luminous full-moon illustration poster ready for museum-grade home framing, bedroom wall decor, album covers, and custom typography personalization.',
      price: idx % 2 === 0 ? 16.99 : 14.99,
      discountPrice: idx % 2 === 0 ? 11.99 : 10.49,
      tags: ['poster', 'moon', 'celestial', 'cosmic', 'night sky', 'wall art'],
      badge: idx < 3 ? 'Featured' : 'Collector',
      featured: idx < 2 ? 1 : 0,
      sellerSlot: 1,
      resolution: '300 DPI Fine Art Poster Print',
    });
  });

  // 8. Motivational Quote & Workspace Wall Art (53 files -> posters)
  const motivationalFiles = dirFiles
    .filter((f) => f.startsWith('Motivational_'))
    .sort((a, b) => {
      const na = Number(a.match(/Motivational_(\d+)/)?.[1] ?? 0);
      const nb = Number(b.match(/Motivational_(\d+)/)?.[1] ?? 0);
      return na - nb;
    });
  const motivationalTitles = [
    'Focused Studio Desk & KPI Inspiration Poster',
    'Daily Productivity & Dark Desk Blueprint Art',
    'Consistent Habits Build Momentum Wall Print',
    'Deep Work Ritual Minimalist Studio Poster',
    'Start Before You Are Ready Typography Art',
    'Creative Vision & Clear Execution Print',
    'Small Daily Progress Compounding Poster',
    'Calm Mind & Sharp Ambition Workspace Print',
    'Discipline Over Motivation Editorial Poster',
    'Make Every Morning Count Studio Wall Art',
    'Build Systems Not Excuses Modern Poster',
    'Focus On The Craft Minimalist Desk Print',
    'Quiet Confidence & Bold Action Poster',
    'Think Clearly Design Purposefully Print',
    'Create More Consume Less Studio Art',
    'Progress Over Perfection Wall Poster',
    'Clarity Precedes Mastery Typography Print',
    'Stay Curious Keep Shipping Studio Poster',
    'Own Your Morning Routine Desk Wall Art',
    'Energy Flows Where Attention Goes Print',
    'Turn Ideas Into Finished Work Poster',
    'Master The Fundamentals Minimalist Art',
    'Long Term Thinking Daily Execution Print',
    'Courage To Begin Persistence To Finish',
    'Design A Life You Love Workspace Poster',
    'Patience Grit & Creative Craft Wall Art',
    'Dream Big Plan Smart Execute Daily Print',
    'Minimalist Workspace Manifesto Poster',
    'Less Noise More Signal Studio Wall Print',
    'Action Cures Doubt Typography Poster',
    'Keep Building Quietly Modern Print',
    'Chalkboard Hand-Lettered Studio Quote Print',
    'Bright Horizon Mindset Desk Inspiration',
    'Craftsmanship & Focus Studio Frame Art',
    'Bold Typography Momentum Wall Poster',
    'Steady Growth Creative Studio Manifesto',
    'Intentional Living Minimalist Quote Print',
    'Elevate Your Daily Standard Wall Poster',
    'Creative Breakthrough Studio Poster',
    'Work Smart Stay Humble Editorial Print',
    'Peak Focus Minimal Desk Inspiration Art',
    'Vision Strategy Execution Tri-Quote Print',
    'Make Today Remarkably Productive Poster',
    'Classic Serif Literary Inspiration Poster',
    'Fearless Curiosity Creative Wall Print',
    'Relentless Improvement Studio Frame Art',
    'Clarity Speed Quality Desk Poster',
    'Do Meaningful Work Everyday Print',
    'Balanced Hustle Mindful Studio Poster',
    'Architect Your Future Typography Art',
    'Simple Rules For Great Work Poster',
    'Never Stop Learning Modern Wall Art',
    'Finish Strong Signature Studio Poster',
  ];
  motivationalFiles.forEach((file, idx) => {
    const numMatch = file.match(/Motivational_(\d+)/);
    const num = numMatch ? Number(numMatch[1]) : idx + 1;
    const title = motivationalTitles[num - 1] || `Motivational Studio Wall Art #${num}`;
    specs.push({
      file,
      slug: `motivational-wall-art-${num}`,
      title,
      categorySlug: 'posters',
      subcategory: 'Motivational & Workspace Posters',
      eventName: 'Motivational Quote & Workspace Wall Art',
      description:
        'Clean motivational poster & workspace wall art printable designed for home offices, creative studios, team rooms, and framed desk decor. Personalize quotes, fonts, and brand accents inside ATOZ Design Studio.',
      price: num % 3 === 0 ? 14.99 : 12.99,
      discountPrice: num % 3 === 0 ? 10.99 : 8.99,
      tags: ['motivational', 'quotes', 'poster', 'workspace', 'wall art', 'printable'],
      badge: num <= 4 ? 'Featured' : num % 5 === 0 ? 'Bestseller' : 'Printable',
      featured: num <= 2 ? 1 : 0,
      sellerSlot: ((idx % 3) + 1) as 1 | 2 | 3,
      resolution: '300 DPI Studio Wall Print',
    });
  });

  // 9. Mother's Day Floral & Card Collection (36 files -> artwork)
  const mothersDayFiles = dirFiles
    .filter((f) => f.startsWith('Mothers_day_'))
    .sort((a, b) => {
      const na = Number(a.match(/Mothers_day_(\d+)/)?.[1] ?? 0);
      const nb = Number(b.match(/Mothers_day_(\d+)/)?.[1] ?? 0);
      return na - nb;
    });
  const mothersDayTitles = [
    "Pastel Pink Rose Garland Mother's Day Card",
    "Warm Smile & Pink Roses Mother's Day Tribute",
    "Blush Peony Bouquet Mother's Day Greeting",
    "Golden Script Heartfelt Mom Celebration Card",
    "Spring Wildflower Wreath For Mom Print",
    "Lavender & Rose Botanical Mother's Day Art",
    "Sunlit Tea & Tulips Mother's Day Card",
    "Watercolor Floral Heart Mother's Day Poster",
    "Handcrafted Paper Flowers Mom Keepsake Art",
    "Soft Peach Carnations Gratitude Greeting",
    "Garden Bench Blooms Mother's Day Illustration",
    "Eucalyptus & White Lily Mom Tribute Card",
    "Sweet Meadow Daisies Mother's Day Print",
    "Pressed Botanical Frame Happy Mother's Day",
    "Pink Hydrangea Morning Light Mom Art",
    "Velvet Ribbon Rose Box Mother's Day Card",
    "Golden Hour Garden Mother & Child Art",
    "Calligraphy Script Love You Mom Print",
    "Spring Butterfly & Blossom Greeting Card",
    "Vintage Porcelain Vase Floral Mom Print",
    "Delicate Cherry Blossom Mother's Day Card",
    "Sunny Sunflower & Ribbon Mom Appreciation",
    "Minimalist Rose Gold Floral Card For Mom",
    "Warm Pastel Bouquet Best Mom Ever Art",
    "Cottage Garden Roses Mother's Day Poster",
    "Sweet Magnolia Bloom Gratitude Keepsake",
    "Botanical Crest Happy Mother's Day Card",
    "Soft Lavender Meadow Celebration Print",
    "Cream & Coral Ranunculus Mom Tribute Art",
    "Heartfelt Floral Arch Mother's Day Card",
    "Springtime Basket Of Blooms Gift Art",
    "Gilded Frame Pink Peonies Mom Keepsake",
    "Warm Embrace & Spring Flowers Portrait",
    "Hand-Painted Rosebud Border Mom Card",
    "Botanical Watercolor Thank You Mom Print",
    "Heirloom Floral Wreath Mother's Day Edition",
  ];
  mothersDayFiles.forEach((file, idx) => {
    const numMatch = file.match(/Mothers_day_(\d+)/);
    const num = numMatch ? Number(numMatch[1]) : idx + 1;
    const title = mothersDayTitles[num - 1] || `Mother's Day Floral Artwork #${num}`;
    specs.push({
      file,
      slug: `mothers-day-floral-art-${num}`,
      title,
      categorySlug: 'artwork',
      subcategory: "Mother's Day Cards & Art",
      eventName: "Mother's Day Floral & Card Collection",
      description:
        "Heartfelt Mother's Day floral artwork and printable greeting design ready for framed keepsakes, folded gift cards, gift tags, and custom family messages inside ATOZ Design Studio.",
      price: num % 3 === 0 ? 14.99 : 11.99,
      discountPrice: num % 3 === 0 ? 10.49 : 8.49,
      tags: ['mothers day', 'floral', 'greeting card', 'artwork', 'gift', 'printable'],
      badge: num <= 3 ? 'Featured' : num % 4 === 0 ? 'Bestseller' : 'Gift Ready',
      featured: num <= 2 ? 1 : 0,
      sellerSlot: ((idx % 3) + 1) as 1 | 2 | 3,
      resolution: '300 DPI Greeting & Print Ready',
    });
  });

  for (let i = 0; i < specs.length; i++) {
    const item = specs[i];
    const masterFile = resolveMasterFilename(item.file);
    const stats = getAssetStats(item.file);
    const sellerId = item.sellerSlot === 1 ? s1 : item.sellerSlot === 2 ? s2 : s3;
    const publicUrl = `/assets/aistudio/${item.file.replace(/\.(jpg|jpeg|png)$/i, '.webp')}`;

    insertWithEvent.run(
      sellerId,
      item.title,
      item.slug,
      item.description,
      item.categorySlug,
      item.subcategory,
      item.eventName,
      item.price,
      item.discountPrice,
      publicUrl,
      JSON.stringify([publicUrl]),
      '',
      masterFile,
      `${item.slug}.${stats.format.toLowerCase()}`,
      stats.format,
      stats.bytes,
      stats.label,
      'Commercial & Personal License',
      '1.0.0',
      JSON.stringify([
        'Editable in ATOZ Design Studio',
        'Multi-format export (PNG, JPG, WEBP, PDF, SVG)',
        'High-resolution original master file',
        'Instant post-checkout download',
      ]),
      JSON.stringify(item.tags),
      JSON.stringify([
        `Original ${stats.format} Master Asset`,
        'ATOZ Design Studio Editing Access',
        'Commercial & Personal License Certificate',
      ]),
      'ATOZ Design Studio (Browser) or any standard image/print software',
      null,
      null,
      item.resolution,
      'published',
      item.badge,
      item.featured,
      10 + ((i * 7) % 45),
      15 + ((i * 9) % 60),
      4.8 + ((i % 3) * 0.1),
      4 + (i % 15),
      1,
      1,
      'included',
      JSON.stringify(['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg'])
    );
  }
}
