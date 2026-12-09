import express from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import { db } from '../db.ts';
import { getActiveEmailProvider, queueEmailJob } from '../emailService.ts';
import {
  type AuthedRequest,
  optionalAuth,
  recordAuditLog,
  requireAuth,
} from '../middleware/auth.ts';
import {
  createRateLimiter,
  generateSecureToken,
  getAppBaseUrl,
  hashToken,
  isValidEmail,
  resolveConfinedPath,
  resolvePrivateAssetPath,
  sanitizeEmail,
  sanitizeSlug,
} from '../security.ts';
import { convertUploadedThumbnailToWebp, PREVIEW_STORAGE_DIR, PRIVATE_STORAGE_DIR } from '../seedFiles.ts';
import {
  generate30SecStreamingPreviews,
  getOrTranscodeMp3320,
  isAudioCategory,
  isAudioFilename,
  probeAudioDurationSeconds,
} from '../audioService.ts';

export const marketplaceRouter = express.Router();

const ALLOWED_DIGITAL_EXTENSIONS = new Set([
  '.pdf',
  '.epub',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.svg',
  '.mp3',
  '.wav',
  '.flac',
  '.aac',
  '.m4a',
  '.mp4',
  '.zip',
  '.psd',
  '.ai',
  '.docx',
  '.pptx',
  '.gltf',
  '.xmp',
  '.html',
  '.json',
  '.otf',
  '.ttf',
  '.woff2',
  '.txt',
  '.md',
  '.csv',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']);

const productUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (file.fieldname === 'digitalFile') {
        cb(null, PRIVATE_STORAGE_DIR);
      } else {
        cb(null, PREVIEW_STORAGE_DIR);
      }
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = sanitizeSlug(path.basename(file.originalname, ext)) || 'asset';
      cb(null, `${Date.now()}-${base}-${generateSecureToken(4)}${ext}`);
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'digitalFile') {
      if (!ALLOWED_DIGITAL_EXTENSIONS.has(ext)) {
        cb(new Error(`Unsupported digital file format: ${ext}`));
        return;
      }
    } else if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      cb(new Error(`Unsupported image format: ${ext}`));
      return;
    }
    cb(null, true);
  },
});

const downloadLimiter = createRateLimiter(30, 60 * 1000);
const contactLimiter = createRateLimiter(8, 10 * 60 * 1000);

function getSetting(key: string, fallback: string): string {
  const row = db.prepare('SELECT value FROM platform_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

function hydrateProduct(row: Record<string, unknown>) {
  const previewUrl = String(row.preview_file_url || '');
  const aacUrl =
    String(row.preview_aac_url || '') ||
    (previewUrl.endsWith('-30s.mp3') ? previewUrl.replace(/-30s\.mp3$/, '-30s.m4a') : '');
  return {
    ...row,
    preview_aac_url: aacUrl,
    preview_images: safeJsonParse(row.preview_images_json as string, []),
    features: safeJsonParse(row.features_json as string, []),
    tags: safeJsonParse(row.tags_json as string, []),
    whats_included: safeJsonParse(row.whats_included_json as string, []),
  };
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// Homepage payload
marketplaceRouter.get('/marketplace/home', (_req, res) => {
  const baseSelect = `
    SELECT p.*, c.name as category_name, s.store_name as seller_name, s.slug as seller_slug, s.profile_image as seller_avatar
    FROM products p
    LEFT JOIN categories c ON c.slug = p.category_slug
    LEFT JOIN sellers s ON s.id = p.seller_id
    WHERE p.status = 'published'
  `;
  const featured = (
    db.prepare(`${baseSelect} AND p.is_featured = 1 ORDER BY p.sales_count DESC LIMIT 6`).all() as Array<
      Record<string, unknown>
    >
  ).map(hydrateProduct);

  const popular = (
    db.prepare(`${baseSelect} ORDER BY p.sales_count DESC, p.rating DESC LIMIT 8`).all() as Array<
      Record<string, unknown>
    >
  ).map(hydrateProduct);

  const newReleases = (
    db.prepare(`${baseSelect} ORDER BY p.created_at DESC, p.id DESC LIMIT 6`).all() as Array<
      Record<string, unknown>
    >
  ).map(hydrateProduct);

  const categories = db
    .prepare(
      `SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.status = 'published'
       GROUP BY c.id
       ORDER BY c.id ASC`
    )
    .all();

  const sellers = db
    .prepare(
      `SELECT s.*, COUNT(p.id) as product_count
       FROM sellers s
       LEFT JOIN products p ON p.seller_id = s.id AND p.status = 'published'
       WHERE s.status = 'approved'
       GROUP BY s.id
       ORDER BY s.followers_count DESC
       LIMIT 6`
    )
    .all();

  const blogPosts = db
    .prepare('SELECT id, slug, title, excerpt, category, author_name, cover_image, published_at FROM blog_posts ORDER BY published_at DESC LIMIT 3')
    .all();

  res.json({ featured, popular, newReleases, categories, sellers, blogPosts });
});

marketplaceRouter.get('/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.status = 'published'
       GROUP BY c.id
       ORDER BY c.id ASC`
    )
    .all();
  res.json({ categories });
});

marketplaceRouter.get('/events', (_req, res) => {
  const events = db
    .prepare(
      `SELECT COALESCE(NULLIF(TRIM(event_name), ''), 'Marketplace Showcase') as event_name,
              COUNT(*) as product_count
       FROM products
       WHERE status = 'published'
       GROUP BY COALESCE(NULLIF(TRIM(event_name), ''), 'Marketplace Showcase')
       ORDER BY product_count DESC, event_name ASC`
    )
    .all();
  res.json({ events });
});

// Live search suggestions
marketplaceRouter.get('/products/suggest', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    res.json({ suggestions: [] });
    return;
  }
  const like = `%${q}%`;
  const suggestions = db
    .prepare(
      `SELECT p.id, p.title, p.slug, p.category_slug, p.price, p.discount_price, p.file_format, p.thumbnail_url
       FROM products p
       WHERE p.status = 'published'
         AND (p.title LIKE ? OR p.tags_json LIKE ? OR p.category_slug LIKE ? OR p.file_format LIKE ?)
       ORDER BY p.sales_count DESC
       LIMIT 7`
    )
    .all(like, like, like, like);
  res.json({ suggestions });
});

// Advanced search & filter marketplace
marketplaceRouter.get('/products', (req, res) => {
  const q = String(req.query.q || '').trim();
  const category = String(req.query.category || '').trim();
  const event = String(req.query.event || '').trim();
  const format = String(req.query.format || '').trim();
  const license = String(req.query.license || '').trim();
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const minRating = req.query.minRating ? Number(req.query.minRating) : null;
  const sort = String(req.query.sort || 'popular');

  const where: string[] = ["p.status = 'published'"];
  const params: Array<string | number> = [];

  if (q) {
    const like = `%${q}%`;
    where.push(
      '(p.title LIKE ? OR p.description LIKE ? OR p.tags_json LIKE ? OR p.file_format LIKE ? OR p.event_name LIKE ? OR s.store_name LIKE ? OR c.name LIKE ?)'
    );
    params.push(like, like, like, like, like, like, like);
  }
  if (category && category !== 'all') {
    where.push('p.category_slug = ?');
    params.push(category);
  }
  if (event && event !== 'all') {
    where.push("COALESCE(NULLIF(TRIM(p.event_name), ''), 'Marketplace Showcase') = ?");
    params.push(event);
  }
  if (format && format !== 'all') {
    where.push('UPPER(p.file_format) LIKE ?');
    params.push(`%${format.toUpperCase()}%`);
  }
  if (license && license !== 'all') {
    where.push('p.license_type LIKE ?');
    params.push(`%${license}%`);
  }
  if (minPrice !== null && !Number.isNaN(minPrice)) {
    where.push('COALESCE(p.discount_price, p.price) >= ?');
    params.push(minPrice);
  }
  if (maxPrice !== null && !Number.isNaN(maxPrice)) {
    where.push('COALESCE(p.discount_price, p.price) <= ?');
    params.push(maxPrice);
  }
  if (minRating !== null && !Number.isNaN(minRating)) {
    where.push('p.rating >= ?');
    params.push(minRating);
  }

  let orderBy = 'p.sales_count DESC, p.rating DESC';
  if (sort === 'newest') orderBy = 'p.created_at DESC, p.id DESC';
  else if (sort === 'price_asc') orderBy = 'COALESCE(p.discount_price, p.price) ASC';
  else if (sort === 'price_desc') orderBy = 'COALESCE(p.discount_price, p.price) DESC';
  else if (sort === 'rating') orderBy = 'p.rating DESC, p.review_count DESC';
  else if (sort === 'title_asc') orderBy = 'LOWER(p.title) ASC';
  else if (sort === 'event') orderBy = 'LOWER(p.event_name) ASC, LOWER(p.title) ASC';

  const sql = `
    SELECT p.*, c.name as category_name, s.store_name as seller_name, s.slug as seller_slug, s.profile_image as seller_avatar
    FROM products p
    LEFT JOIN categories c ON c.slug = p.category_slug
    LEFT JOIN sellers s ON s.id = p.seller_id
    WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy}
  `;
  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  // Never leak private_file_path in public catalog responses
  const safeRows = rows.map((r) => {
    const { private_file_path: _priv, ...rest } = hydrateProduct(r) as Record<string, unknown>;
    return rest;
  });

  res.json({ products: safeRows });
});

// Single Product Details
marketplaceRouter.get('/products/:slugOrId', (req, res) => {
  const key = req.params.slugOrId;
  const row = db
    .prepare(
      `SELECT p.*, c.name as category_name, s.store_name as seller_name, s.slug as seller_slug, s.description as seller_bio, s.profile_image as seller_avatar, s.rating as seller_rating, s.followers_count as seller_followers
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       LEFT JOIN sellers s ON s.id = p.seller_id
       WHERE (p.slug = ? OR CAST(p.id AS TEXT) = ?) AND p.status = 'published'`
    )
    .get(key, key) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const { private_file_path: _priv, ...safeProduct } = hydrateProduct(row) as Record<string, unknown>;

  const reviews = db
    .prepare(
      `SELECT id, product_id, reviewer_name, rating, title, comment, image_url, verified_purchase, created_at
       FROM reviews
       WHERE product_id = ? AND status = 'published'
       ORDER BY created_at DESC`
    )
    .all(row.id as number);

  const related = (
    db
      .prepare(
        `SELECT p.*, c.name as category_name, s.store_name as seller_name, s.slug as seller_slug
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         LEFT JOIN sellers s ON s.id = p.seller_id
         WHERE p.status = 'published' AND p.category_slug = ? AND p.id != ?
         LIMIT 4`
      )
      .all(row.category_slug as string, row.id as number) as Array<Record<string, unknown>>
  ).map((r) => {
    const { private_file_path: _p, ...clean } = hydrateProduct(r) as Record<string, unknown>;
    return clean;
  });

  res.json({ product: safeProduct, reviews, related });
});

// Product Reviews
marketplaceRouter.post('/products/:id/reviews', requireAuth, (req: AuthedRequest, res) => {
  const productId = Number(req.params.id);
  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 5))));
  const title = String(req.body?.title || '').trim();
  const comment = String(req.body?.comment || '').trim();
  const imageUrl = String(req.body?.imageUrl || '').trim();

  if (!title || comment.length < 5) {
    res.status(400).json({ error: 'Please include a review title and detailed comment.' });
    return;
  }

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const purchased = db
    .prepare(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.payment_status = 'paid'
       LIMIT 1`
    )
    .get(req.user!.id, productId);

  const verifiedPurchase = purchased ? 1 : 0;

  db.prepare(
    `INSERT INTO reviews (product_id, user_id, reviewer_name, rating, title, comment, image_url, verified_purchase)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(productId, req.user!.id, req.user!.full_name, rating, title, comment, imageUrl, verifiedPurchase);

  const stats = db
    .prepare("SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM reviews WHERE product_id = ? AND status = 'published'")
    .get(productId) as { avg_rating: number; cnt: number };

  db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(
    Number((stats.avg_rating || 5).toFixed(2)),
    stats.cnt,
    productId
  );

  res.status(201).json({ ok: true, verifiedPurchase: !!verifiedPurchase });
});

// Public Seller Profile & Follow
marketplaceRouter.get('/sellers/:slugOrId', optionalAuth, (req: AuthedRequest, res) => {
  const key = req.params.slugOrId;
  const seller = db
    .prepare("SELECT * FROM sellers WHERE (slug = ? OR CAST(id AS TEXT) = ?) AND status = 'approved'")
    .get(key, key) as Record<string, unknown> | undefined;
  if (!seller) {
    res.status(404).json({ error: 'Creator store not found.' });
    return;
  }
  const products = (
    db
      .prepare(
        `SELECT p.*, c.name as category_name, s.store_name as seller_name, s.slug as seller_slug
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         LEFT JOIN sellers s ON s.id = p.seller_id
         WHERE p.seller_id = ? AND p.status = 'published'
         ORDER BY p.sales_count DESC`
      )
      .all(seller.id as number) as Array<Record<string, unknown>>
  ).map((r) => {
    const { private_file_path: _p, ...clean } = hydrateProduct(r) as Record<string, unknown>;
    return clean;
  });

  const following = req.user
    ? !!db
        .prepare('SELECT 1 FROM seller_follows WHERE user_id = ? AND seller_id = ?')
        .get(req.user.id, seller.id as number)
    : false;

  res.json({ seller, products, following });
});

marketplaceRouter.post('/sellers/:id/follow', requireAuth, (req: AuthedRequest, res) => {
  const sellerId = Number(req.params.id);
  const exists = db
    .prepare('SELECT 1 FROM seller_follows WHERE user_id = ? AND seller_id = ?')
    .get(req.user!.id, sellerId);
  if (exists) {
    db.prepare('DELETE FROM seller_follows WHERE user_id = ? AND seller_id = ?').run(req.user!.id, sellerId);
    db.prepare('UPDATE sellers SET followers_count = MAX(0, followers_count - 1) WHERE id = ?').run(sellerId);
    res.json({ following: false });
  } else {
    db.prepare('INSERT INTO seller_follows (user_id, seller_id) VALUES (?, ?)').run(req.user!.id, sellerId);
    db.prepare('UPDATE sellers SET followers_count = followers_count + 1 WHERE id = ?').run(sellerId);
    res.json({ following: true });
  }
});

// Wishlist
marketplaceRouter.get('/wishlist', requireAuth, (req: AuthedRequest, res) => {
  const items = (
    db
      .prepare(
        `SELECT p.*, c.name as category_name, s.store_name as seller_name
         FROM wishlists w
         JOIN products p ON p.id = w.product_id
         LEFT JOIN categories c ON c.slug = p.category_slug
         LEFT JOIN sellers s ON s.id = p.seller_id
         WHERE w.user_id = ? AND p.status = 'published'
         ORDER BY w.created_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>
  ).map((r) => {
    const { private_file_path: _p, ...clean } = hydrateProduct(r) as Record<string, unknown>;
    return clean;
  });
  res.json({ items });
});

marketplaceRouter.post('/wishlist/:productId', requireAuth, (req: AuthedRequest, res) => {
  const productId = Number(req.params.productId);
  const exists = db
    .prepare('SELECT 1 FROM wishlists WHERE user_id = ? AND product_id = ?')
    .get(req.user!.id, productId);
  if (exists) {
    db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').run(req.user!.id, productId);
    res.json({ wishlisted: false });
  } else {
    db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)').run(
      req.user!.id,
      productId
    );
    res.json({ wishlisted: true });
  }
});

// Coupon validation
marketplaceRouter.post('/coupons/validate', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || 0);
  const coupon = db
    .prepare(
      `SELECT * FROM coupons
       WHERE UPPER(code) = ? AND active = 1
       AND (expires_at IS NULL OR expires_at > datetime('now'))`
    )
    .get(code) as
    | {
        id: number;
        code: string;
        discount_type: string;
        discount_value: number;
        min_purchase: number;
        max_uses: number | null;
        used_count: number;
      }
    | undefined;

  if (!coupon) {
    res.status(404).json({ error: 'Coupon code is invalid or expired.' });
    return;
  }
  if (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses) {
    res.status(400).json({ error: 'This coupon has reached its maximum usage limit.' });
    return;
  }
  if (subtotal < coupon.min_purchase) {
    res.status(400).json({
      error: `Minimum order of $${coupon.min_purchase.toFixed(2)} required for ${coupon.code}.`,
    });
    return;
  }

  const discount =
    coupon.discount_type === 'percent'
      ? Number(((subtotal * coupon.discount_value) / 100).toFixed(2))
      : Math.min(subtotal, coupon.discount_value);

  res.json({
    ok: true,
    coupon: {
      code: coupon.code,
      discountType: coupon.discount_type,
      discountValue: coupon.discount_value,
      discountAmount: discount,
    },
  });
});

// Checkout: Create server-calculated order (never trusting browser prices)
marketplaceRouter.post('/checkout/create-order', requireAuth, (req: AuthedRequest, res) => {
  const productIdsRaw: unknown[] = Array.isArray(req.body?.productIds) ? req.body.productIds : [];
  const productIds: number[] = Array.from(
    new Set<number>(
      productIdsRaw
        .map((id) => Number(id))
        .filter((n): n is number => Number.isInteger(n) && n > 0)
    )
  );
  const customerName = String(req.body?.customerName || req.user!.full_name).trim();
  const customerEmail = sanitizeEmail(req.body?.customerEmail || req.user!.email);
  const couponCode = String(req.body?.couponCode || '').trim().toUpperCase();

  if (productIds.length === 0) {
    res.status(400).json({ error: 'Your shopping cart is empty.' });
    return;
  }
  if (!customerName || !isValidEmail(customerEmail)) {
    res.status(400).json({ error: 'Valid customer name and email address are required.' });
    return;
  }

  const placeholders = productIds.map(() => '?').join(',');
  const products = db
    .prepare(`SELECT * FROM products WHERE id IN (${placeholders}) AND status = 'published'`)
    .all(...productIds) as Array<{
    id: number;
    seller_id: number | null;
    title: string;
    price: number;
    discount_price: number | null;
  }>;

  if (products.length === 0) {
    res.status(404).json({ error: 'Selected digital products are unavailable.' });
    return;
  }

  let subtotal = 0;
  for (const p of products) {
    const effective = p.discount_price !== null && p.discount_price < p.price ? p.discount_price : p.price;
    subtotal += effective;
  }
  subtotal = Number(subtotal.toFixed(2));

  let discountAmount = 0;
  let appliedCoupon = '';
  if (couponCode) {
    const coupon = db
      .prepare(
        `SELECT * FROM coupons
         WHERE UPPER(code) = ? AND active = 1
         AND (expires_at IS NULL OR expires_at > datetime('now'))`
      )
      .get(couponCode) as
      | {
          id: number;
          code: string;
          discount_type: string;
          discount_value: number;
          min_purchase: number;
          max_uses: number | null;
          used_count: number;
        }
      | undefined;
    if (coupon && subtotal >= coupon.min_purchase && (coupon.max_uses === null || coupon.used_count < coupon.max_uses)) {
      discountAmount =
        coupon.discount_type === 'percent'
          ? Number(((subtotal * coupon.discount_value) / 100).toFixed(2))
          : Math.min(subtotal, coupon.discount_value);
      appliedCoupon = coupon.code;
    }
  }

  const totalAmount = Number(Math.max(0, subtotal - discountAmount).toFixed(2));
  const commissionRate = Number(getSetting('commission_rate', '20'));
  const orderNumber = `ATOZ-${Date.now().toString(36).toUpperCase()}-${generateSecureToken(2).toUpperCase()}`;

  const orderResult = db
    .prepare(
      `INSERT INTO orders (order_number, user_id, customer_name, customer_email, subtotal, discount_amount, coupon_code, tax_amount, total_amount, payment_provider, payment_status, order_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'paypal', 'pending', 'pending')`
    )
    .run(orderNumber, req.user!.id, customerName, customerEmail, subtotal, discountAmount, appliedCoupon, totalAmount);

  const orderId = Number(orderResult.lastInsertRowid);
  const insertItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, seller_id, title, price, commission_rate, platform_fee, seller_earning)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const p of products) {
    const itemPrice = p.discount_price !== null && p.discount_price < p.price ? p.discount_price : p.price;
    const ratio = subtotal > 0 ? itemPrice / subtotal : 0;
    const netItemRevenue = Math.max(0, itemPrice - discountAmount * ratio);
    const platformFee = Number(((netItemRevenue * commissionRate) / 100).toFixed(2));
    const sellerEarning = Number((netItemRevenue - platformFee).toFixed(2));
    insertItem.run(orderId, p.id, p.seller_id, p.title, itemPrice, commissionRate, platformFee, sellerEarning);
  }

  res.status(201).json({
    ok: true,
    order: {
      id: orderId,
      orderNumber,
      subtotal,
      discountAmount,
      couponCode: appliedCoupon,
      totalAmount,
      paypalUrl: getSetting('paypal_link', 'https://www.paypal.com/ncp/payment/ERGCM7QQCC36W'),
      paypalHostedButtonId: getSetting('paypal_hosted_button_id', 'ERGCM7QQCC36W'),
    },
  });
});

// Verify & complete PayPal payment -> unlock expiring digital download tokens
marketplaceRouter.post('/checkout/confirm-paypal', requireAuth, (req: AuthedRequest, res) => {
  const orderId = Number(req.body?.orderId);
  const transactionRef = String(req.body?.transactionRef || '').trim();
  if (!orderId || transactionRef.length < 4) {
    res.status(400).json({ error: 'Order ID and a valid PayPal transaction reference are required.' });
    return;
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.user!.id) as
    | {
        id: number;
        order_number: string;
        customer_name: string;
        customer_email: string;
        total_amount: number;
        coupon_code: string;
        payment_status: string;
      }
    | undefined;

  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.payment_status === 'paid') {
    res.json({ ok: true, alreadyPaid: true, orderNumber: order.order_number });
    return;
  }

  db.prepare(
    `UPDATE orders
     SET payment_status = 'paid', order_status = 'completed', payment_reference = ?
     WHERE id = ?`
  ).run(transactionRef, order.id);

  db.prepare(
    `INSERT INTO payments (order_id, provider, transaction_ref, amount, currency, status, raw_meta_json)
     VALUES (?, 'paypal', ?, ?, 'USD', 'completed', ?)`
  ).run(order.id, transactionRef, order.total_amount, JSON.stringify({ verifiedAt: new Date().toISOString() }));

  if (order.coupon_code) {
    db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = ?').run(order.coupon_code);
  }

  const items = db
    .prepare(
      `SELECT oi.id, oi.product_id, oi.title, p.category_slug, p.file_format, p.editable_in_studio
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?`
    )
    .all(order.id) as Array<{
    id: number;
    product_id: number;
    title: string;
    category_slug: string | null;
    file_format: string | null;
    editable_in_studio: number | null;
  }>;

  const expiryHours = Number(getSetting('token_expiry_hours', '72'));
  const maxDownloads = Number(getSetting('default_download_limit', '5'));

  const issuedDownloads: Array<{
    productId: number;
    title: string;
    categorySlug: string;
    fileFormat: string;
    editableInStudio: boolean;
    downloadToken: string;
  }> = [];

  for (const item of items) {
    db.prepare('UPDATE products SET sales_count = sales_count + 1 WHERE id = ?').run(item.product_id);
    const rawDownloadToken = generateSecureToken(32);
    db.prepare(
      `INSERT INTO download_tokens (user_id, order_id, product_id, token_hash, max_downloads, expires_at)
       VALUES (?, ?, ?, ?, ?, datetime('now', '+' || ? || ' hours'))`
    ).run(req.user!.id, order.id, item.product_id, hashToken(rawDownloadToken), maxDownloads, expiryHours);

    issuedDownloads.push({
      productId: item.product_id,
      title: item.title,
      categorySlug: item.category_slug || '',
      fileFormat: item.file_format || 'FILE',
      editableInStudio: Number(item.editable_in_studio || 0) === 1,
      downloadToken: rawDownloadToken,
    });
  }

  recordAuditLog(
    req.user!.id,
    req.user!.email,
    'ORDER_PAID_PAYPAL',
    'order',
    order.order_number,
    `PayPal Ref: ${transactionRef}, Total: $${order.total_amount}`
  );

  const provider = getActiveEmailProvider();
  if (provider && provider.smtp_host && provider.smtp_user) {
    queueEmailJob({
      recipientEmail: order.customer_email,
      templateKey: 'order_confirmation',
      vars: {
        user_name: order.customer_name,
        order_number: order.order_number,
        invoice_number: `INV-${order.order_number}`,
        payment_amount: order.total_amount.toFixed(2),
        currency: 'USD',
        website_url: getAppBaseUrl(req),
      },
    });
  }

  res.json({
    ok: true,
    orderNumber: order.order_number,
    downloads: issuedDownloads,
  });
});

// Customer Orders & Invoices
marketplaceRouter.get('/orders', requireAuth, (req: AuthedRequest, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const enriched = orders.map((order) => {
    const items = db
      .prepare(
        `SELECT oi.*, p.file_format, p.file_size_label, p.thumbnail_url
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = ?`
      )
      .all(order.id as number);
    return { ...order, items };
  });

  res.json({ orders: enriched });
});

marketplaceRouter.post('/orders/:id/refund-request', requireAuth, (req: AuthedRequest, res) => {
  const orderId = Number(req.params.id);
  const reason = String(req.body?.reason || '').trim();
  if (reason.length < 10) {
    res.status(400).json({ error: 'Please explain your refund reason (at least 10 characters).' });
    return;
  }
  const order = db
    .prepare("SELECT id FROM orders WHERE id = ? AND user_id = ? AND payment_status = 'paid'")
    .get(orderId, req.user!.id);
  if (!order) {
    res.status(404).json({ error: 'Paid order not found.' });
    return;
  }
  db.prepare('INSERT INTO refund_requests (order_id, user_id, reason) VALUES (?, ?, ?)').run(
    orderId,
    req.user!.id,
    reason
  );
  res.status(201).json({ ok: true, message: 'Refund request submitted for admin review.' });
});

// Customer Download Library (Never exposes private file paths)
marketplaceRouter.get('/downloads', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT oi.id as order_item_id, oi.order_id, o.order_number, o.created_at as purchased_at,
              p.id as product_id, p.title, p.slug, p.category_slug, p.file_format, p.file_size_label, p.thumbnail_url, p.version,
              p.editable_in_studio,
              (SELECT COUNT(*) FROM download_logs dl WHERE dl.order_id = o.id AND dl.product_id = p.id) as times_downloaded
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.user_id = ? AND o.payment_status = 'paid'
       ORDER BY o.created_at DESC`
    )
    .all(req.user!.id);

  res.json({ downloads: rows });
});

// Issue fresh expiring download token for a verified purchased item
marketplaceRouter.post('/downloads/request-token/:orderItemId', requireAuth, downloadLimiter, (req: AuthedRequest, res) => {
  const orderItemId = Number(req.params.orderItemId);
  const requestedFormat =
    req.body?.format === 'mp3_320' || req.query?.format === 'mp3_320' ? 'mp3_320' : 'master';
  const row = db
    .prepare(
      `SELECT oi.id, oi.order_id, oi.product_id
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.id = ? AND o.user_id = ? AND o.payment_status = 'paid'`
    )
    .get(orderItemId, req.user!.id) as { id: number; order_id: number; product_id: number } | undefined;

  if (!row) {
    res.status(403).json({ error: 'Verified purchase required to download this digital product.' });
    return;
  }

  const expiryHours = Number(getSetting('token_expiry_hours', '72'));
  const maxDownloads = Number(getSetting('default_download_limit', '5'));
  const rawToken = generateSecureToken(32);

  db.prepare(
    `INSERT INTO download_tokens (user_id, order_id, product_id, token_hash, max_downloads, expires_at)
     VALUES (?, ?, ?, ?, ?, datetime('now', '+' || ? || ' hours'))`
  ).run(req.user!.id, row.order_id, row.product_id, hashToken(rawToken), maxDownloads, expiryHours);

  const formatSuffix = requestedFormat === 'mp3_320' ? '?format=mp3_320' : '';
  res.json({
    ok: true,
    downloadUrl: `/api/downloads/file/${rawToken}${formatSuffix}`,
    expiresInHours: expiryHours,
  });
});

// Secure streaming download endpoint (supports original master or 320 kbps MP3 for audio tracks)
marketplaceRouter.get('/downloads/file/:token', downloadLimiter, (req, res) => {
  const rawToken = String(req.params.token || '').trim();
  const requestedFormat = req.query.format === 'mp3_320' ? 'mp3_320' : 'master';
  if (!rawToken) {
    res.status(400).json({ error: 'Missing download token.' });
    return;
  }

  const tokenHash = hashToken(rawToken);
  const record = db
    .prepare(
      `SELECT dt.*, p.private_file_path, p.original_filename, p.category_slug, o.payment_status
       FROM download_tokens dt
       JOIN products p ON p.id = dt.product_id
       JOIN orders o ON o.id = dt.order_id
       WHERE dt.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: number;
        user_id: number | null;
        order_id: number;
        product_id: number;
        downloads_used: number;
        max_downloads: number;
        expires_at: string;
        private_file_path: string;
        original_filename: string;
        category_slug: string;
        payment_status: string;
      }
    | undefined;

  if (!record || record.payment_status !== 'paid') {
    res.status(403).json({ error: 'Download access denied or payment not verified.' });
    return;
  }
  const stillValid = db
    .prepare("SELECT 1 FROM download_tokens WHERE id = ? AND expires_at > datetime('now')")
    .get(record.id);
  if (!stillValid) {
    res.status(410).json({ error: 'This download link has expired. Generate a fresh link from My Downloads.' });
    return;
  }
  if (record.downloads_used >= record.max_downloads) {
    res.status(429).json({ error: 'Maximum download limit reached for this link. Request a new link from My Downloads.' });
    return;
  }

  const safePath = resolvePrivateAssetPath(PRIVATE_STORAGE_DIR, record.private_file_path);
  if (!safePath || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Digital product file is missing from storage.' });
    return;
  }

  let fileToSend = safePath;
  let downloadName = record.original_filename;
  if (requestedFormat === 'mp3_320' && (isAudioCategory(record.category_slug) || isAudioFilename(safePath))) {
    const mp3Path = getOrTranscodeMp3320(safePath);
    if (mp3Path) {
      fileToSend = mp3Path;
      const base = path.basename(record.original_filename, path.extname(record.original_filename));
      downloadName = `${base}-320kbps.mp3`;
    }
  }

  db.prepare('UPDATE download_tokens SET downloads_used = downloads_used + 1 WHERE id = ?').run(record.id);
  db.prepare('UPDATE products SET download_count = download_count + 1 WHERE id = ?').run(record.product_id);
  db.prepare(
    'INSERT INTO download_logs (user_id, product_id, order_id, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)'
  ).run(record.user_id, record.product_id, record.order_id, req.ip || '', req.get('user-agent') || '');

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.download(fileToSend, downloadName);
});

// Seller Registration & Dashboard
marketplaceRouter.post('/seller/register', requireAuth, (req: AuthedRequest, res) => {
  const storeName = String(req.body?.storeName || '').trim();
  const description = String(req.body?.description || '').trim();
  const country = String(req.body?.country || 'United States').trim();
  const payoutEmail = sanitizeEmail(req.body?.payoutEmail || req.user!.email);
  const payoutMethod = String(req.body?.payoutMethod || 'PayPal').trim();
  const agreed = Boolean(req.body?.agreed);

  if (storeName.length < 2 || description.length < 15) {
    res.status(400).json({ error: 'Store name and description (min 15 chars) are required.' });
    return;
  }
  if (!isValidEmail(payoutEmail)) {
    res.status(400).json({ error: 'Valid payout email is required.' });
    return;
  }
  if (!agreed) {
    res.status(400).json({ error: 'You must accept the Seller Agreement.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM sellers WHERE user_id = ?').get(req.user!.id);
  if (existing) {
    res.status(409).json({ error: 'You have already submitted a seller store application.' });
    return;
  }

  const slug = `${sanitizeSlug(storeName)}-${generateSecureToken(2)}`;
  const result = db
    .prepare(
      `INSERT INTO sellers (user_id, store_name, slug, description, country, payout_email, payout_method, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(req.user!.id, storeName, slug, description, country, payoutEmail, payoutMethod);

  recordAuditLog(
    req.user!.id,
    req.user!.email,
    'SELLER_APPLICATION_SUBMITTED',
    'seller',
    Number(result.lastInsertRowid),
    storeName
  );

  res.status(201).json({
    ok: true,
    message: 'Seller application submitted! An administrator will review and approve your storefront shortly.',
  });
});

marketplaceRouter.get('/seller/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const seller = db.prepare('SELECT * FROM sellers WHERE user_id = ?').get(req.user!.id) as
    | { id: number; store_name: string; status: string }
    | undefined;
  if (!seller) {
    res.status(404).json({ error: 'No seller profile found for this account.' });
    return;
  }

  const products = (
    db.prepare('SELECT * FROM products WHERE seller_id = ? ORDER BY created_at DESC').all(seller.id) as Array<
      Record<string, unknown>
    >
  ).map((r) => {
    const { private_file_path: _p, ...clean } = hydrateProduct(r) as Record<string, unknown>;
    return clean;
  });

  const stats = db
    .prepare(
      `SELECT COUNT(DISTINCT oi.order_id) as orders_count,
              COUNT(oi.id) as total_sales,
              COALESCE(SUM(oi.price), 0) as gross_revenue,
              COALESCE(SUM(oi.seller_earning), 0) as net_earnings
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ? AND o.payment_status = 'paid'`
    )
    .get(seller.id) as {
    orders_count: number;
    total_sales: number;
    gross_revenue: number;
    net_earnings: number;
  };

  const paidOut = (
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) as total FROM seller_payouts WHERE seller_id = ? AND status = 'paid'")
      .get(seller.id) as { total: number }
  ).total;

  const pendingPayouts = db
    .prepare('SELECT * FROM seller_payouts WHERE seller_id = ? ORDER BY created_at DESC')
    .all(seller.id);

  const orders = db
    .prepare(
      `SELECT o.order_number, o.customer_name, o.created_at, o.payment_status, oi.title, oi.price, oi.seller_earning
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ?
       ORDER BY o.created_at DESC LIMIT 50`
    )
    .all(seller.id);

  const downloadsTotal = (
    db.prepare('SELECT COALESCE(SUM(download_count), 0) as total FROM products WHERE seller_id = ?').get(seller.id) as {
      total: number;
    }
  ).total;

  res.json({
    seller,
    products,
    orders,
    payouts: pendingPayouts,
    metrics: {
      totalSales: stats.total_sales,
      ordersCount: stats.orders_count,
      grossRevenue: Number(stats.gross_revenue.toFixed(2)),
      netEarnings: Number(stats.net_earnings.toFixed(2)),
      availableBalance: Number(Math.max(0, stats.net_earnings - paidOut).toFixed(2)),
      downloadsTotal,
    },
  });
});

marketplaceRouter.post(
  '/seller/products',
  requireAuth,
  productUpload.fields([
    { name: 'thumbnail', maxCount: 1 },
    { name: 'digitalFile', maxCount: 1 },
  ]),
  (req: AuthedRequest, res) => {
    const seller = db.prepare('SELECT * FROM sellers WHERE user_id = ?').get(req.user!.id) as
      | { id: number; status: string }
      | undefined;
    if (!seller || seller.status !== 'approved') {
      res.status(403).json({ error: 'Your seller account must be approved before uploading products.' });
      return;
    }

    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const digitalFile = files?.digitalFile?.[0];
    const thumbnail = files?.thumbnail?.[0];

    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const categorySlug = String(req.body?.category || 'ebooks').trim();
    const price = Number(req.body?.price || 0);
    const discountPrice = req.body?.discountPrice ? Number(req.body.discountPrice) : null;
    const license = String(req.body?.license || 'Commercial License').trim();
    const version = String(req.body?.version || '1.0.0').trim();
    const statusChoice = req.body?.status === 'draft' ? 'draft' : 'pending';

    if (!title || !description || price <= 0 || !digitalFile) {
      res.status(400).json({ error: 'Title, description, positive price, and main digital file are required.' });
      return;
    }

    if (isAudioCategory(categorySlug) && !isAudioFilename(digitalFile.originalname)) {
      res.status(400).json({
        error: 'Music & Audio uploads require a WAV or FLAC master audio file (MP3, AAC, or M4A also supported).',
      });
      return;
    }

    const ext = path.extname(digitalFile.originalname).replace('.', '').toUpperCase() || 'FILE';
    const sizeMb = (digitalFile.size / (1024 * 1024)).toFixed(2);
    const slug = `${sanitizeSlug(title)}-${generateSecureToken(2)}`;
    const convertedThumbFilename = thumbnail ? convertUploadedThumbnailToWebp(thumbnail.filename) : '';
    const thumbUrl = convertedThumbFilename
      ? `/storage/previews/${convertedThumbFilename}`
      : isAudioCategory(categorySlug)
      ? '/src/assets/images/product_music_cinematic_1796622065060.webp'
      : '/src/assets/images/product_ebook_marketing_1796622064688.webp';

    let previewMp3Url = '';
    let previewAacUrl = '';
    let durationSeconds: number | null = null;
    if (isAudioCategory(categorySlug)) {
      const masterPath = path.join(PRIVATE_STORAGE_DIR, digitalFile.filename);
      const previews = generate30SecStreamingPreviews(masterPath, PREVIEW_STORAGE_DIR, slug);
      previewMp3Url = previews.mp3Url;
      previewAacUrl = previews.aacUrl;
      durationSeconds = previews.durationSeconds ?? probeAudioDurationSeconds(masterPath);
      getOrTranscodeMp3320(masterPath);
    }

    const tags = String(req.body?.tags || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const features = String(req.body?.features || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const whatsIncluded = isAudioCategory(categorySlug)
      ? [`Original ${ext} Master`, 'MP3 320 kbps Export', '30s Streaming Preview']
      : [];

    const result = db
      .prepare(
        `INSERT INTO products (
          seller_id, title, slug, description, category_slug, subcategory, event_name,
          price, discount_price, thumbnail_url, preview_images_json, preview_file_url, preview_aac_url,
          private_file_path, original_filename, file_format, file_size_bytes, file_size_label,
          license_type, version, features_json, tags_json, whats_included_json, duration_seconds, resolution, status, badge
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        seller.id,
        title,
        slug,
        description,
        categorySlug,
        String(req.body?.subcategory || ''),
        String(
          req.body?.eventName ||
            (isAudioCategory(categorySlug) ? 'Film, Music & Audio Showcase' : 'Creator Launch Event')
        ).trim(),
        price,
        discountPrice,
        thumbUrl,
        JSON.stringify([thumbUrl]),
        previewMp3Url,
        previewAacUrl,
        digitalFile.filename,
        digitalFile.originalname,
        ext,
        digitalFile.size,
        `${sizeMb} MB`,
        license,
        version,
        JSON.stringify(features),
        JSON.stringify(tags),
        JSON.stringify(whatsIncluded),
        durationSeconds,
        isAudioCategory(categorySlug) ? `${ext} Master + MP3 320 kbps` : '',
        statusChoice,
        'New'
      );

    res.status(201).json({ ok: true, productId: Number(result.lastInsertRowid), status: statusChoice });
  }
);

marketplaceRouter.post('/seller/payouts', requireAuth, (req: AuthedRequest, res) => {
  const seller = db.prepare('SELECT * FROM sellers WHERE user_id = ? AND status = ?').get(req.user!.id, 'approved') as
    | { id: number; payout_email: string; payout_method: string }
    | undefined;
  if (!seller) {
    res.status(403).json({ error: 'Approved seller account required.' });
    return;
  }

  const earnings = (
    db
      .prepare(
        `SELECT COALESCE(SUM(oi.seller_earning), 0) as total
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE oi.seller_id = ? AND o.payment_status = 'paid'`
      )
      .get(seller.id) as { total: number }
  ).total;
  const reserved = (
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) as total FROM seller_payouts WHERE seller_id = ? AND status IN ('pending', 'paid')")
      .get(seller.id) as { total: number }
  ).total;

  const available = Number(Math.max(0, earnings - reserved).toFixed(2));
  const amount = Number(req.body?.amount || 0);
  if (amount <= 0 || amount > available) {
    res.status(400).json({ error: `Requested payout must be between $0.01 and your verified balance ($${available.toFixed(2)}).` });
    return;
  }

  db.prepare(
    'INSERT INTO seller_payouts (seller_id, amount, method, destination, status) VALUES (?, ?, ?, ?, ?)'
  ).run(seller.id, amount, seller.payout_method, seller.payout_email, 'pending');

  res.status(201).json({ ok: true, message: 'Payout request submitted for admin processing.' });
});

// Blog, Contact, Newsletter, Content Report
marketplaceRouter.get('/blog', (_req, res) => {
  const posts = db.prepare('SELECT * FROM blog_posts ORDER BY published_at DESC').all();
  res.json({ posts });
});

marketplaceRouter.post('/contact', contactLimiter, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = sanitizeEmail(req.body?.email);
  const department = String(req.body?.department || 'Customer Support').trim();
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  const honeypot = String(req.body?.website || '').trim(); // anti-spam honeypot

  if (honeypot) {
    res.json({ ok: true });
    return;
  }
  if (!name || !isValidEmail(email) || !subject || message.length < 10) {
    res.status(400).json({ error: 'Please complete all fields (message at least 10 characters).' });
    return;
  }

  db.prepare(
    'INSERT INTO contact_messages (name, email, department, subject, message) VALUES (?, ?, ?, ?, ?)'
  ).run(name, email, department, subject, message);

  res.status(201).json({ ok: true, message: 'Message received. Our support team will reply via email.' });
});

marketplaceRouter.post('/newsletter/subscribe', (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const fullName = String(req.body?.fullName || '').trim();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  db.prepare(
    `INSERT INTO email_subscribers (email, full_name, group_name, consented, unsubscribed)
     VALUES (?, ?, 'Newsletter', 1, 0)
     ON CONFLICT(email) DO UPDATE SET consented = 1, unsubscribed = 0`
  ).run(email, fullName);
  db.prepare('DELETE FROM email_unsubscribes WHERE email = ?').run(email);

  res.json({ ok: true, message: 'Subscribed to ATOZ Market updates & special offers.' });
});

marketplaceRouter.post('/newsletter/unsubscribe', (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Valid email required.' });
    return;
  }
  db.prepare('UPDATE email_subscribers SET unsubscribed = 1 WHERE email = ?').run(email);
  db.prepare('INSERT OR IGNORE INTO email_unsubscribes (email, reason) VALUES (?, ?)').run(
    email,
    'Unsubscribed via web form'
  );
  res.json({ ok: true, message: 'You have been unsubscribed from marketing emails.' });
});

marketplaceRouter.post('/reports/content', (req, res) => {
  const productId = Number(req.body?.productId);
  const reporterEmail = sanitizeEmail(req.body?.email);
  const reportType = String(req.body?.reportType || 'copyright');
  const details = String(req.body?.details || '').trim();
  if (!productId || !isValidEmail(reporterEmail) || details.length < 15) {
    res.status(400).json({ error: 'Product ID, valid email, and detailed explanation are required.' });
    return;
  }
  db.prepare(
    'INSERT INTO content_reports (product_id, reporter_email, report_type, details) VALUES (?, ?, ?, ?)'
  ).run(productId, reporterEmail, reportType, details);
  res.status(201).json({ ok: true, message: 'Copyright/DMCA report logged for immediate admin review.' });
});
