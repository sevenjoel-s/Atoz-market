import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { convertWavToFlac, generate30SecStreamingPreviews } from './audioService.ts';

export const PRIVATE_STORAGE_DIR = path.resolve(process.cwd(), 'storage/private');
export const PREVIEW_STORAGE_DIR = path.resolve(process.cwd(), 'storage/previews');
export const RELEASES_STORAGE_DIR = path.resolve(process.cwd(), 'storage/releases');
export const STUDIO_PREVIEWS_DIR = path.resolve(process.cwd(), 'storage/studio_previews');
export const STUDIO_EXPORTS_DIR = path.resolve(process.cwd(), 'storage/private/studio_exports');

export function convertUploadedThumbnailToWebp(filename: string): string {
  const fullPath = path.join(PREVIEW_STORAGE_DIR, filename);
  const ext = path.extname(filename).toLowerCase();
  if (!fs.existsSync(fullPath) || ext === '.webp' || ext === '.svg') {
    return filename;
  }
  const webpFilename = `${filename.slice(0, -ext.length)}.webp`;
  const webpPath = path.join(PREVIEW_STORAGE_DIR, webpFilename);
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        fullPath,
        '-vf',
        "scale='min(960,iw)':-2",
        '-c:v',
        'libwebp',
        '-quality',
        '82',
        '-compression_level',
        '4',
        webpPath,
      ],
      { stdio: 'ignore', timeout: 20000 }
    );
    if (fs.existsSync(webpPath) && fs.statSync(webpPath).size > 100) {
      fs.unlinkSync(fullPath);
      return webpFilename;
    }
  } catch {
    // fallback to original file if ffmpeg conversion fails
  }
  return filename;
}

function createSimplePdfBuffer(title: string, subtitle: string, bodyLines: string[]): Buffer {
  const escapePdf = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = [
    'BT',
    '/F1 20 Tf',
    '54 740 Td',
    `(${escapePdf(title)}) Tj`,
    '/F1 12 Tf',
    '0 -26 Td',
    `(${escapePdf(subtitle)}) Tj`,
    '0 -28 Td',
    '/F1 11 Tf',
    ...bodyLines.flatMap((line) => [`(${escapePdf(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n'
  );
  objects.push(
    `4 0 obj\n<< /Length ${Buffer.byteLength(lines, 'utf8')} >>\nstream\n${lines}\nendstream\nendobj\n`
  );
  objects.push(
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function createMusicalWavBuffer(chordRootsHz: number[], durationSeconds: number, tempoBpm = 100): Buffer {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  const beatSeconds = 60 / tempoBpm;
  const barSeconds = beatSeconds * 4;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.min(1, t * 2) * Math.min(1, (durationSeconds - t) * 1.5);
    const barIdx = Math.floor(t / barSeconds) % chordRootsHz.length;
    const root = chordRootsHz[barIdx];
    const beatPos = (t % beatSeconds) / beatSeconds;
    const pulse = Math.exp(-beatPos * 2.8) * 0.45 + 0.55;
    const arpStep = Math.floor(t / (beatSeconds * 0.5)) % 4;
    const arpMult = [1, 1.25, 1.5, 2][arpStep];
    const pad =
      0.42 * Math.sin(2 * Math.PI * root * t) +
      0.26 * Math.sin(2 * Math.PI * (root * 1.25) * t) +
      0.2 * Math.sin(2 * Math.PI * (root * 1.5) * t);
    const lead = 0.24 * Math.sin(2 * Math.PI * (root * 2 * arpMult) * t) * Math.exp(-((t % (beatSeconds * 0.5)) * 6));
    const bass = 0.28 * Math.sin(2 * Math.PI * (root * 0.5) * t) * pulse;
    const sample = Math.max(-1, Math.min(1, (pad * 0.65 + lead + bass) * envelope * 0.48));
    buf.writeInt16LE(Math.floor(sample * 32767), 44 + i * 2);
  }
  return buf;
}

export function ensureStarterDigitalAssets() {
  fs.mkdirSync(PRIVATE_STORAGE_DIR, { recursive: true });
  fs.mkdirSync(PREVIEW_STORAGE_DIR, { recursive: true });
  fs.mkdirSync(RELEASES_STORAGE_DIR, { recursive: true });
  fs.mkdirSync(STUDIO_PREVIEWS_DIR, { recursive: true });
  fs.mkdirSync(STUDIO_EXPORTS_DIR, { recursive: true });

  const privateFiles: Array<{ name: string; content: Buffer }> = [
    {
      name: 'demo-digital-marketing-guide.pdf',
      content: createSimplePdfBuffer(
        'The Ultimate Digital Marketing Guide (2026 Edition)',
        'ATOZ Market Verified Digital Edition - 120 Pages Reference Package',
        [
          'Chapter 1: Audience Positioning & Brand Clarity',
          'Chapter 2: High-Converting Funnel Architecture',
          'Chapter 3: Organic SEO & Evergreen Content Engines',
          'Chapter 4: Paid Social Creative Testing Frameworks',
          'Chapter 5: Lifecycle Email & Retention Automation',
          'License: Commercial & Personal Use Included via ATOZ Market.',
        ]
      ),
    },
    {
      name: 'demo-modern-business-ebook.pdf',
      content: createSimplePdfBuffer(
        'Modern Business Strategy & Operations Playbook',
        '120-Page Digital PDF - Licensed by ATOZ Market',
        [
          'Section 1: Unit Economics & Pricing Models',
          'Section 2: Multi-Channel Distribution Systems',
          'Section 3: Lean Team Operating Cadences',
          'Section 4: Financial Forecasting Worksheets',
          'Thank you for purchasing on ATOZ Market.',
        ]
      ),
    },
    {
      name: 'demo-cinematic-music-pack.wav',
      content: createMusicalWavBuffer([220, 174.61, 261.63, 196], 32, 92),
    },
    {
      name: 'demo-ambient-lofi-stems.wav',
      content: createMusicalWavBuffer([261.63, 220, 174.61, 196], 32, 82),
    },
    {
      name: 'demo-acoustic-indie-session.wav',
      content: createMusicalWavBuffer([196, 246.94, 293.66, 220], 32, 96),
    },
    {
      name: 'demo-social-media-templates.html',
      content: Buffer.from(
        `<!doctype html><html><head><meta charset="utf-8"><title>ATOZ Social Media Template Kit</title></head><body style="font-family:sans-serif;padding:40px;background:#2B2BD6;color:#fff;"><h1>Social Media Marketing Kit</h1><p>Includes 36 editable canvas layouts, brand color tokens (#2B2BD6, #00C6B8, #F4B400), and typography pairings.</p></body></html>`,
        'utf8'
      ),
    },
    {
      name: 'demo-web-ui-presentation.html',
      content: Buffer.from(
        `<!doctype html><html><head><meta charset="utf-8"><title>Modern Business Presentation & UI Kit</title></head><body style="font-family:sans-serif;padding:40px;"><h1>Modern Business Presentation Kit</h1><p>60+ responsive layouts for Agency, SaaS, Teams, About, and Blog views.</p></body></html>`,
        'utf8'
      ),
    },
    {
      name: 'demo-nature-photography-pack.svg',
      content: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2B2BD6"/><stop offset="100%" stop-color="#00C6B8"/></linearGradient></defs><rect width="1600" height="1200" fill="url(#sky)"/><polygon points="0,950 420,420 880,950" fill="#18204A"/><polygon points="520,950 1050,360 1600,950" fill="#0F172A"/><circle cx="1220" cy="260" r="90" fill="#F4B400"/><text x="80" y="1120" fill="#fff" font-family="sans-serif" font-size="36">ATOZ Market — Premium Nature Collection Master Vector</text></svg>`,
        'utf8'
      ),
    },
    {
      name: 'demo-video-motion-kit.json',
      content: Buffer.from(
        JSON.stringify(
          {
            package: 'Social Media Video Templates 4K Pack',
            resolution: '3840x2160',
            fps: 60,
            luts: ['RoyalCinema_01', 'CyanTeal_02', 'WarmGold_03'],
            transitions: ['WhipPan', 'SmoothZoom', 'SplitMask'],
          },
          null,
          2
        ),
        'utf8'
      ),
    },
    {
      name: 'demo-3d-architectural-pack.gltf',
      content: Buffer.from(
        JSON.stringify(
          {
            asset: { version: '2.0', generator: 'ATOZ Studio 3D Exporter' },
            scene: 0,
            scenes: [{ nodes: [0], name: 'ArchitecturalPrimitives' }],
            nodes: [{ name: 'RoyalBlueCube' }],
          },
          null,
          2
        ),
        'utf8'
      ),
    },
    {
      name: 'demo-lightroom-presets-pack.xmp',
      content: Buffer.from(
        `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" crs:PresetType="Normal" crs:Name="ATOZ Editorial Film Tone" crs:Exposure2012="+0.25" crs:Contrast2012="+14"/></rdf:RDF></x:xmpmeta>`,
        'utf8'
      ),
    },
    {
      name: 'demo-agency-contracts-pack.pdf',
      content: createSimplePdfBuffer(
        'Freelance & Creative Agency Contract Templates',
        'ATOZ Market Documents Pack - MSA, NDA, Statement of Work & Licensing',
        [
          'Document 1: Master Services Agreement (Editable Clauses)',
          'Document 2: Mutual Non-Disclosure Agreement (NDA)',
          'Document 3: Digital Asset Commercial Licensing Addendum',
          'Document 4: Milestone Invoice & Scope Change Template',
          'Licensed via ATOZ Market for agency and freelance operations.',
        ]
      ),
    },
    {
      name: 'demo-pitch-deck-slides.html',
      content: Buffer.from(
        `<!doctype html><html><head><meta charset="utf-8"><title>Series-A Startup Pitch Deck Kit</title></head><body style="font-family:sans-serif;padding:40px;background:#0B0F19;color:#fff;"><h1>Investor Pitch Deck System (40 Slides)</h1><p>Includes Problem, Solution, Market Sizing, Unit Economics, Go-To-Market, and Financial Roadmap layouts.</p></body></html>`,
        'utf8'
      ),
    },
    {
      name: 'demo-atoz-sans-font-pack.svg',
      content: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#2B2BD6"/><text x="80" y="220" fill="#FFFFFF" font-family="sans-serif" font-size="96" font-weight="800">ATOZ Display Sans</text><text x="80" y="340" fill="#00C6B8" font-family="sans-serif" font-size="42">Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm</text><text x="80" y="420" fill="#F4B400" font-family="sans-serif" font-size="42">0123456789 !@#$%&amp;*() Weights 400-800</text></svg>`,
        'utf8'
      ),
    },
    {
      name: 'demo-vector-icons-240-pack.svg',
      content: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#FFFFFF"/><g stroke="#2B2BD6" stroke-width="4" fill="none"><rect x="60" y="60" width="96" height="96" rx="20"/><circle cx="268" cy="108" r="48"/><polygon points="420,60 476,156 364,156"/><path d="M560 108h96M608 60v96"/></g><text x="60" y="240" fill="#0F172A" font-family="sans-serif" font-size="24">ATOZ Minimalist Vector Icons Pack (240 SVG Glyphs)</text></svg>`,
        'utf8'
      ),
    },
    {
      name: 'demo-4k-studio-wallpapers.svg',
      content: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 3840 2160"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0B0F19"/><stop offset="55%" stop-color="#2B2BD6"/><stop offset="100%" stop-color="#00C6B8"/></linearGradient></defs><rect width="3840" height="2160" fill="url(#bg)"/><circle cx="2900" cy="640" r="420" fill="#F4B400" opacity="0.85"/><text x="180" y="1980" fill="#FFFFFF" font-family="sans-serif" font-size="64">ATOZ Market 4K Studio Wallpapers Edition</text></svg>`,
        'utf8'
      ),
    },
    {
      name: 'demo-creator-business-course.pdf',
      content: createSimplePdfBuffer(
        'Digital Product Launch & Automation Course',
        '8-Module Self-Paced Creator Workshop Workbook',
        [
          'Module 1: Validating Profitable Digital Niches',
          'Module 2: Designing High-Value Asset Bundles',
          'Module 3: Pricing Tiers, Coupons & Bundles',
          'Module 4: Automated Delivery & Customer Retention',
          'Includes exercises, launch calendar, and pricing calculator.',
        ]
      ),
    },
    {
      name: 'demo-saas-starter-script.json',
      content: Buffer.from(
        JSON.stringify(
          {
            name: 'ATOZ SaaS Launchpad Boilerplate',
            version: '2.1.0',
            stack: ['TypeScript', 'React', 'Tailwind CSS', 'SQLite', 'Express'],
            modules: ['AuthSession', 'RoleGuard', 'RateLimiter', 'CSVExporter'],
          },
          null,
          2
        ),
        'utf8'
      ),
    },
    {
      name: 'demo-stem-study-workbooks.pdf',
      content: createSimplePdfBuffer(
        'Visual Study Planner & STEM Practice Workbook',
        'Printable & Tablet-Friendly Educational Study System (84 Pages)',
        [
          'Part 1: Spaced Repetition Weekly Schedules',
          'Part 2: Cornel Note-Taking Master Grids',
          'Part 3: Calculus, Physics & Coding Formula Sheets',
          'Part 4: Exam Preparation & Focus Trackers',
        ]
      ),
    },
  ];

  for (const item of privateFiles) {
    const dest = path.join(PRIVATE_STORAGE_DIR, item.name);
    const shouldUpgradeShortWav =
      item.name.endsWith('.wav') && fs.existsSync(dest) && fs.statSync(dest).size < 600000;
    if (!fs.existsSync(dest) || shouldUpgradeShortWav) {
      fs.writeFileSync(dest, item.content);
    }
  }

  // Create lossless FLAC masters in private storage for Music category
  const flacSeeds: Array<{ filename: string; chords: number[]; bpm: number }> = [
    { filename: 'demo-midnight-synthwave-master.flac', chords: [164.81, 196, 246.94, 220], bpm: 112 },
    { filename: 'demo-afrobeat-groove-instrumental.flac', chords: [293.66, 220, 261.63, 196], bpm: 106 },
  ];
  for (const seed of flacSeeds) {
    const flacDest = path.join(PRIVATE_STORAGE_DIR, seed.filename);
    if (!fs.existsSync(flacDest)) {
      const tmpWav = path.join(PRIVATE_STORAGE_DIR, `${seed.filename}.tmp.wav`);
      fs.writeFileSync(tmpWav, createMusicalWavBuffer(seed.chords, 32, seed.bpm));
      convertWavToFlac(tmpWav, flacDest);
      if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
    }
  }

  // Copy uploaded digital product assets into private download storage
  const aiStudioAssetsDir = path.resolve(process.cwd(), 'public/assets/aistudio');
  if (fs.existsSync(aiStudioAssetsDir)) {
    const skippedDuplicates = new Set([
      'output_-_2026-05-23T175924.654_5de13cac.jpg',
      'Lines_pirntebel_7_ec5a48ab.jpg',
    ]);
    for (const entry of fs.readdirSync(aiStudioAssetsDir)) {
      if (skippedDuplicates.has(entry)) continue;
      if (
        !entry.startsWith('Art_work_') &&
        !entry.startsWith('abstract_') &&
        !entry.startsWith('birthday_') &&
        !entry.startsWith('Cercle_') &&
        !entry.startsWith('output_-_2026-05-23') &&
        !entry.startsWith('output_-_2026-05-24') &&
        !entry.startsWith('Elderflower_') &&
        !entry.startsWith('alfabetet_') &&
        !entry.startsWith('Holiday_') &&
        !entry.startsWith('Landscape_') &&
        !entry.startsWith('wallpaper-for-') &&
        !entry.startsWith('mobile-cover-design-') &&
        !entry.startsWith('mobile-cover-backside-design-') &&
        !entry.startsWith('ChatGPT_Image_May_9_') &&
        !entry.startsWith('balak_') &&
        !entry.startsWith('drfea_') &&
        !entry.startsWith('Screenshot_20260509_') &&
        !entry.startsWith('Lines_pirntebel_') &&
        !entry.startsWith('Posters_perint_') &&
        !entry.startsWith('Motivational_') &&
        !entry.startsWith('Mothers_day_')
      ) {
        continue;
      }
      const src = path.join(aiStudioAssetsDir, entry);
      const dest = path.join(PRIVATE_STORAGE_DIR, entry);
      if (fs.statSync(src).isFile() && !fs.existsSync(dest)) {
        fs.copyFileSync(src, dest);
      }
    }
  }

  // Generate real 30-second MP3 and AAC streaming previews for all starter Music & Audio masters
  const previewTargets: Array<{ master: string; key: string }> = [
    { master: 'demo-cinematic-music-pack.wav', key: 'cinematic-music' },
    { master: 'demo-ambient-lofi-stems.wav', key: 'ambient-lofi' },
    { master: 'demo-midnight-synthwave-master.flac', key: 'midnight-synthwave' },
    { master: 'demo-acoustic-indie-session.wav', key: 'acoustic-indie' },
    { master: 'demo-afrobeat-groove-instrumental.flac', key: 'afrobeat-groove' },
  ];
  for (const target of previewTargets) {
    const masterPath = path.join(PRIVATE_STORAGE_DIR, target.master);
    if (fs.existsSync(masterPath)) {
      generate30SecStreamingPreviews(masterPath, PREVIEW_STORAGE_DIR, target.key);
    }
  }
}
