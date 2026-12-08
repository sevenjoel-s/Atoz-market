import type { DatabaseSync } from 'node:sqlite';

interface StarterTemplateSpec {
  name: string;
  slug: string;
  category: string;
  width: number;
  height: number;
  thumbnailUrl: string;
  isPremium: number;
  sortOrder: number;
  canvasJson: Record<string, unknown>;
}

function buildTemplateCanvas(opts: {
  width: number;
  height: number;
  bg: string;
  accent: string;
  secondary: string;
  tagText: string;
  headline: string;
  subline: string;
  ctaText: string;
  darkText?: boolean;
}) {
  const textPrimary = opts.darkText ? '#0F172A' : '#FFFFFF';
  const textMuted = opts.darkText ? '#475569' : '#CBD5E1';
  const pad = Math.round(opts.width * 0.08);
  const titleSize = Math.round(opts.width * 0.068);
  const subSize = Math.round(opts.width * 0.028);

  return {
    version: '6.0.0',
    background: opts.bg,
    objects: [
      {
        type: 'Rect',
        left: pad,
        top: pad,
        width: Math.round(opts.width * 0.24),
        height: 44,
        rx: 10,
        ry: 10,
        fill: opts.accent,
        strokeWidth: 0,
      },
      {
        type: 'IText',
        left: pad + 18,
        top: pad + 11,
        text: opts.tagText,
        fontSize: 18,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: 'bold',
        fill: '#FFFFFF',
      },
      {
        type: 'Circle',
        left: Math.round(opts.width * 0.72),
        top: Math.round(opts.height * 0.14),
        radius: Math.round(opts.width * 0.16),
        fill: opts.secondary,
        opacity: 0.22,
      },
      {
        type: 'Textbox',
        left: pad,
        top: Math.round(opts.height * 0.34),
        width: Math.round(opts.width * 0.84),
        text: opts.headline,
        fontSize: titleSize,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '800',
        lineHeight: 1.12,
        fill: textPrimary,
      },
      {
        type: 'Textbox',
        left: pad,
        top: Math.round(opts.height * 0.58),
        width: Math.round(opts.width * 0.78),
        text: opts.subline,
        fontSize: subSize,
        fontFamily: 'Inter',
        fontWeight: '500',
        lineHeight: 1.4,
        fill: textMuted,
      },
      {
        type: 'Rect',
        left: pad,
        top: Math.round(opts.height * 0.76),
        width: Math.round(opts.width * 0.36),
        height: 60,
        rx: 12,
        ry: 12,
        fill: '#F4B400',
      },
      {
        type: 'IText',
        left: pad + 26,
        top: Math.round(opts.height * 0.76) + 18,
        text: opts.ctaText,
        fontSize: 22,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '800',
        fill: '#0B0F19',
      },
    ],
  };
}

export function seedStudioTemplates(db: DatabaseSync) {
  const templates: StarterTemplateSpec[] = [
    {
      name: 'Bold Product Launch Social Post',
      slug: 'studio-social-post-square',
      category: 'Social Post',
      width: 1080,
      height: 1080,
      thumbnailUrl: '/assets/aistudio/brand_color_tem_81df09b8.webp',
      isPremium: 0,
      sortOrder: 1,
      canvasJson: buildTemplateCanvas({
        width: 1080,
        height: 1080,
        bg: '#0B0F19',
        accent: '#2B2BD6',
        secondary: '#00C6B8',
        tagText: 'NEW RELEASE 2026',
        headline: 'Create It.\nCustomize It.\nDownload It.',
        subline: 'Double-click any layer to personalize headline, colors, and photography inside ATOZ Design Studio.',
        ctaText: 'SHOP EDITION →',
      }),
    },
    {
      name: 'Creator Promo Story Frame',
      slug: 'studio-instagram-story',
      category: 'Instagram Story',
      width: 1080,
      height: 1920,
      thumbnailUrl: '/assets/aistudio/brand_color_6e603d26.webp',
      isPremium: 0,
      sortOrder: 2,
      canvasJson: buildTemplateCanvas({
        width: 1080,
        height: 1920,
        bg: '#2B2BD6',
        accent: '#00C6B8',
        secondary: '#F4B400',
        tagText: 'STUDIO DROP',
        headline: 'Digital Art\nBuilt Your Way',
        subline: 'Resize elements, swap fonts, or add your brand logo before exporting in 4K PNG or Print PDF.',
        ctaText: 'CUSTOMIZE NOW',
      }),
    },
    {
      name: 'High-CTR YouTube Creator Thumbnail',
      slug: 'studio-youtube-thumbnail',
      category: 'YouTube Thumbnail',
      width: 1280,
      height: 720,
      thumbnailUrl: '/src/assets/images/product_video_templates_1796622065700.webp',
      isPremium: 0,
      sortOrder: 3,
      canvasJson: buildTemplateCanvas({
        width: 1280,
        height: 720,
        bg: '#111827',
        accent: '#00C6B8',
        secondary: '#2B2BD6',
        tagText: 'MASTERCLASS',
        headline: '10X YOUR DESIGN WORKFLOW',
        subline: 'Crisp bold contrast engineered for 1280×720 high-impact video thumbnails.',
        ctaText: 'WATCH FREE',
      }),
    },
    {
      name: 'Modern Studio Business Flyer',
      slug: 'studio-business-flyer',
      category: 'Business Flyer',
      width: 1200,
      height: 1600,
      thumbnailUrl: '/src/assets/images/product_3d_assets_1796622066341.webp',
      isPremium: 0,
      sortOrder: 4,
      canvasJson: buildTemplateCanvas({
        width: 1200,
        height: 1600,
        bg: '#F8FAFC',
        accent: '#2B2BD6',
        secondary: '#00C6B8',
        tagText: 'CREATIVE SUMMIT',
        headline: 'Design Systems\nWorkshop',
        subline: 'Live event schedule, speaker spotlight, and QR pass block ready for print or digital distribution.',
        ctaText: 'RESERVE SEAT',
        darkText: true,
      }),
    },
    {
      name: 'Official Achievement Certificate',
      slug: 'studio-achievement-certificate',
      category: 'Certificate',
      width: 1600,
      height: 1130,
      thumbnailUrl: '/assets/aistudio/Art_work_3_a894d5f5.webp',
      isPremium: 0,
      sortOrder: 5,
      canvasJson: buildTemplateCanvas({
        width: 1600,
        height: 1130,
        bg: '#FFFDF7',
        accent: '#2B2BD6',
        secondary: '#F4B400',
        tagText: 'CERTIFICATE OF COMPLETION',
        headline: 'Awarded to\nRecipient Name',
        subline: 'For outstanding mastery in Digital Product Design & Creative Production. Verified by ATOZ Market.',
        ctaText: '2026 EDITION',
        darkText: true,
      }),
    },
    {
      name: 'Editorial Digital E-Book Cover',
      slug: 'studio-ebook-cover',
      category: 'E-Book Cover',
      width: 1410,
      height: 2250,
      thumbnailUrl: '/src/assets/images/product_ebook_marketing_1796622064688.webp',
      isPremium: 0,
      sortOrder: 6,
      canvasJson: buildTemplateCanvas({
        width: 1410,
        height: 2250,
        bg: '#0F172A',
        accent: '#2B2BD6',
        secondary: '#00C6B8',
        tagText: '2026 HANDBOOK',
        headline: 'Modern Digital\nCommerce\nBlueprint',
        subline: 'Written by Your Brand · Editable spine typography, author credit, and edition seal.',
        ctaText: 'FIRST EDITION',
      }),
    },
    {
      name: 'Widescreen Pitch Deck Slide',
      slug: 'studio-presentation-slide',
      category: 'Presentation',
      width: 1920,
      height: 1080,
      thumbnailUrl: '/src/assets/images/product_nature_photo_1796622065240.webp',
      isPremium: 0,
      sortOrder: 7,
      canvasJson: buildTemplateCanvas({
        width: 1920,
        height: 1080,
        bg: '#FFFFFF',
        accent: '#2B2BD6',
        secondary: '#00C6B8',
        tagText: 'KEYNOTE 16:9',
        headline: 'Quarterly Growth &\nProduct Roadmap',
        subline: 'Clean 1920×1080 slide grid built for investors, agencies, and product briefings.',
        ctaText: 'Q4 HIGHLIGHTS',
        darkText: true,
      }),
    },
    {
      name: 'Printable Gallery Poster Frame',
      slug: 'studio-printable-poster',
      category: 'Poster & Print',
      width: 1500,
      height: 2000,
      thumbnailUrl: '/assets/aistudio/Posters_perint_4_08386c62.webp',
      isPremium: 1,
      sortOrder: 8,
      canvasJson: buildTemplateCanvas({
        width: 1500,
        height: 2000,
        bg: '#F1F5F9',
        accent: '#0F172A',
        secondary: '#00C6B8',
        tagText: 'GALLERY PRINT',
        headline: 'Minimal Form\n& Balance',
        subline: 'High-contrast typographic art frame ready for 300 DPI PDF or poster-scale PNG download.',
        ctaText: 'LIMITED SERIES',
        darkText: true,
      }),
    },
    {
      name: 'Universal Mobile Cover Print (iPhone & Android)',
      slug: 'studio-mobile-cover-case',
      category: 'Phone Cover',
      width: 1290,
      height: 2796,
      thumbnailUrl: '/assets/aistudio/mobile-cover-design-for-iphone-1dea77-thumb_137adacd.webp',
      isPremium: 0,
      sortOrder: 9,
      canvasJson: buildTemplateCanvas({
        width: 1290,
        height: 2796,
        bg: '#0B0F19',
        accent: '#2B2BD6',
        secondary: '#00C6B8',
        tagText: 'ALL PHONE SIZES',
        headline: 'Custom Case\nStudio Edition',
        subline: 'Auto-fit bleed template for iPhone, Samsung Galaxy, Pixel & Android covers.',
        ctaText: 'PERSONALIZE',
      }),
    },
  ];

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO studio_templates (
      name, slug, category, width, height, thumbnail_url, canvas_json, is_premium, is_active, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const tpl of templates) {
    stmt.run(
      tpl.name,
      tpl.slug,
      tpl.category,
      tpl.width,
      tpl.height,
      tpl.thumbnailUrl,
      JSON.stringify(tpl.canvasJson),
      tpl.isPremium,
      tpl.sortOrder
    );
  }
}
