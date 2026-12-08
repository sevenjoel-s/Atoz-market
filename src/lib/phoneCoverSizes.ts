export interface PhoneCoverSizePreset {
  id: string;
  brand: 'iPhone' | 'Samsung' | 'Android';
  label: string;
  screen: string;
  w: number;
  h: number;
  mm: string;
  notes: string;
}

export const PHONE_COVER_SIZES: PhoneCoverSizePreset[] = [
  {
    id: 'iphone-16-pro-max',
    brand: 'iPhone',
    label: 'iPhone 16 Pro Max (6.9")',
    screen: '6.9" OLED',
    w: 1320,
    h: 2868,
    mm: '77.6 × 163.0 mm + 3mm bleed',
    notes: 'Fits MagSafe, TPU & Hard Snap cases',
  },
  {
    id: 'iphone-16-pro',
    brand: 'iPhone',
    label: 'iPhone 16 / 16 Pro / 15 Pro (6.1"–6.3")',
    screen: '6.1"–6.3"',
    w: 1206,
    h: 2622,
    mm: '71.5 × 149.6 mm + 3mm bleed',
    notes: 'Precision camera bump safe zone',
  },
  {
    id: 'iphone-15-plus-14-pm',
    brand: 'iPhone',
    label: 'iPhone 15 Plus / 14 Pro Max (6.7")',
    screen: '6.7" Pro',
    w: 1290,
    h: 2796,
    mm: '77.6 × 160.7 mm + 3mm bleed',
    notes: 'Universal 6.7" iPhone case fit',
  },
  {
    id: 'iphone-14-13-12',
    brand: 'iPhone',
    label: 'iPhone 14 / 13 / 12 / 11 (6.1")',
    screen: '6.1" Standard',
    w: 1170,
    h: 2532,
    mm: '71.5 × 146.7 mm + 3mm bleed',
    notes: 'Dual & Triple lens safe margin',
  },
  {
    id: 'iphone-mini-se',
    brand: 'iPhone',
    label: 'iPhone 13 Mini / SE Series (4.7"–5.4")',
    screen: '4.7"–5.4"',
    w: 1080,
    h: 2340,
    mm: '64.2 × 131.5 mm + 3mm bleed',
    notes: 'Compact iPhone case fit',
  },
  {
    id: 'samsung-s24-ultra',
    brand: 'Samsung',
    label: 'Samsung Galaxy S24 / S23 Ultra (6.8")',
    screen: '6.8" Quad HD',
    w: 1440,
    h: 3120,
    mm: '79.0 × 162.3 mm + 3mm bleed',
    notes: 'Full wrap UV & sublimation case fit',
  },
  {
    id: 'samsung-s24-a54',
    brand: 'Samsung',
    label: 'Samsung Galaxy S24 / A54 / A34 (6.2"–6.6")',
    screen: '6.2"–6.6"',
    w: 1080,
    h: 2340,
    mm: '76.7 × 158.2 mm + 3mm bleed',
    notes: 'Fits S-series & Galaxy A-series cases',
  },
  {
    id: 'samsung-m14',
    brand: 'Samsung',
    label: 'Samsung Galaxy M14 / F14 / A14 (6.6")',
    screen: '6.6" FHD+',
    w: 1080,
    h: 2408,
    mm: '77.2 × 166.8 mm + 3mm bleed',
    notes: 'Vertical triple-cam alignment safe',
  },
  {
    id: 'pixel-pro',
    brand: 'Android',
    label: 'Google Pixel 9 / 8 / 7 Pro (6.7"–6.8")',
    screen: '6.7"–6.8"',
    w: 1344,
    h: 2992,
    mm: '76.6 × 162.8 mm + 3mm bleed',
    notes: 'Camera visor bar safe margin',
  },
  {
    id: 'universal-android',
    brand: 'Android',
    label: 'OnePlus / Xiaomi / Redmi / Universal Android',
    screen: '6.5"–6.8"',
    w: 1260,
    h: 2780,
    mm: '75.8 × 163.5 mm + 3mm bleed',
    notes: 'Auto-scales to all Android case sizes',
  },
];
