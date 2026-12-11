import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import QRCode from 'qrcode';
import { db } from '../db.ts';
import {
  buildBrandedEmailHtml,
  dispatchEmailNow,
  testProviderConnection,
} from '../emailService.ts';
import { type AuthedRequest, recordAuditLog, requireRole } from '../middleware/auth.ts';
import {
  encryptSecret,
  generateSecureToken,
  getAppBaseUrl,
  hashPassword,
  isValidEmail,
  resolveConfinedPath,
  sanitizeEmail,
  sanitizeSlug,
} from '../security.ts';
import {
  convertUploadedThumbnailToWebp,
  PREVIEW_STORAGE_DIR,
  PRIVATE_STORAGE_DIR,
  RELEASES_STORAGE_DIR,
} from '../seedFiles.ts';
import {
  generate30SecStreamingPreviews,
  getOrTranscodeMp3320,
  isAudioCategory,
  isAudioFilename,
  probeAudioDurationSeconds,
} from '../audioService.ts';

export const adminRouter = express.Router();

const ALLOWED_DIGITAL_EXTENSIONS = new Set([
  '.pdf', '.epub', '.jpg', '.jpeg', '.png', '.webp', '.svg', '.mp3', '.wav', '.flac', '.aac', '.m4a',
  '.mp4', '.zip', '.psd', '.ai', '.docx', '.pptx', '.gltf', '.xmp', '.html', '.json',
  '.otf', '.ttf', '.woff2', '.txt', '.md', '.csv',
]);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']);
const ALLOWED_RELEASE_EXTENSIONS = new Set(['.apk', '.exe', '.msix', '.dmg', '.pkg', '.appimage', '.deb', '.rpm', '.zip']);

const adminProductUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      cb(null, file.fieldname === 'digitalFile' ? PRIVATE_STORAGE_DIR : PREVIEW_STORAGE_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = sanitizeSlug(path.basename(file.originalname, ext)) || 'admin-asset';
      cb(null, `${Date.now()}-${base}-${generateSecureToken(4)}${ext}`);
    },
  }),
  limits: { fileSize: 150 * 1024 * 1024 },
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

const appReleaseUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, RELEASES_STORAGE_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = sanitizeSlug(path.basename(file.originalname, ext)) || 'atoz-app';
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  }),
  limits: { fileSize: 250 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_RELEASE_EXTENSIONS.has(ext)) {
      cb(new Error(`Unsupported app binary extension: ${ext}`));
      return;
    }
    cb(null, true);
  },
});

// ============================================================
// 1. FIRST-RUN ADMIN BOOTSTRAP & ADMIN REGISTRATION PANEL
// ============================================================
adminRouter.get('/admin/bootstrap-status', (_req, res) => {
  const superAdmin = db
    .prepare("SELECT id FROM users WHERE role IN ('super_admin', 'admin') LIMIT 1")
    .get();
  const envPasscode = Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE && process.env.ADMIN_BOOTSTRAP_PASSCODE.trim());
  res.json({
    hasAdmin: !!superAdmin,
    envPasscodeRequired: envPasscode,
  });
});

adminRouter.post('/admin/claim', (req, res) => {
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role IN ('super_admin', 'admin') LIMIT 1")
    .get();
  if (existingAdmin) {
    res.status(403).json({
      error: 'A Super Admin account already exists. Please sign in with your administrator credentials.',
    });
    return;
  }

  const envPasscode = (process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim();
  if (envPasscode) {
    const submitted = String(req.body?.passcode || '');
    const a = Buffer.from(submitted, 'utf8');
    const b = Buffer.from(envPasscode, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Invalid admin bootstrap passcode.' });
      return;
    }
  }

  const fullName = String(req.body?.fullName || '').trim();
  const email = sanitizeEmail(req.body?.email);
  const password = String(req.body?.password || '');

  if (fullName.length < 2 || !isValidEmail(email) || password.length < 8) {
    res.status(400).json({ error: 'Full name, valid email, and password (min 8 characters) are required.' });
    return;
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  let adminId: number;
  if (existingUser) {
    db.prepare(
      "UPDATE users SET full_name = ?, password_hash = ?, role = 'super_admin', email_verified = 1, status = 'active' WHERE id = ?"
    ).run(fullName, hashPassword(password), existingUser.id);
    adminId = existingUser.id;
  } else {
    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, email_verified, status)
         VALUES (?, ?, ?, 'super_admin', 1, 'active')`
      )
      .run(fullName, email, hashPassword(password));
    adminId = Number(result.lastInsertRowid);
  }

  // Ensure an approved ATOZ Originals Seller profile exists for Admin direct publishing
  const adminSeller = db.prepare('SELECT id FROM sellers WHERE user_id = ?').get(adminId);
  if (!adminSeller) {
    db.prepare(
      `INSERT OR IGNORE INTO sellers (user_id, store_name, slug, description, profile_image, country, payout_email, status)
       VALUES (?, 'ATOZ Official Store', 'atoz-official-store', 'Official digital releases curated by ATOZ Market administrators.', '/assets/aistudio/Atoz_app_icon_1b4e4c10.png', 'Global', ?, 'approved')`
    ).run(adminId, email);
  }

  const rawSession = generateSecureToken(32);
  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES (?, ?, datetime('now', '+30 days'), ?, ?)`
  ).run(adminId, crypto.createHash('sha256').update(rawSession).digest('hex'), req.ip || '', req.get('user-agent') || '');

  recordAuditLog(adminId, email, 'SUPER_ADMIN_CLAIMED', 'user', adminId, 'Initial Super Admin claimed');

  const user = db
    .prepare('SELECT id, full_name, email, role, email_verified, avatar_url, status FROM users WHERE id = ?')
    .get(adminId);

  res.status(201).json({ ok: true, user, token: rawSession });
});

// Admin Registration Panel (Super Admin creates additional Admins / Email Admins / Support Staff)
adminRouter.post('/admin/register-admin', requireRole(['super_admin']), (req: AuthedRequest, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = sanitizeEmail(req.body?.email);
  const password = String(req.body?.password || '');
  const role = String(req.body?.role || 'admin');

  const allowedAdminRoles = new Set(['super_admin', 'admin', 'email_admin', 'support_staff']);
  if (!allowedAdminRoles.has(role)) {
    res.status(400).json({ error: 'Invalid admin role selected.' });
    return;
  }
  if (fullName.length < 2 || !isValidEmail(email) || password.length < 8) {
    res.status(400).json({ error: 'Full name, valid email, and password (min 8 characters) are required.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, role, email_verified, status)
       VALUES (?, ?, ?, ?, 1, 'active')`
    )
    .run(fullName, email, hashPassword(password), role);

  const newId = Number(result.lastInsertRowid);
  recordAuditLog(req.user!.id, req.user!.email, 'ADMIN_REGISTERED', 'user', newId, `Role: ${role}, Email: ${email}`);

  res.status(201).json({
    ok: true,
    admin: { id: newId, full_name: fullName, email, role, email_verified: 1, status: 'active' },
  });
});

// ============================================================
// 2. ADMIN OVERVIEW & ANALYTICS
// ============================================================
const anyAdmin = requireRole(['super_admin', 'admin', 'email_admin', 'support_staff']);
const storeAdmin = requireRole(['super_admin', 'admin']);

adminRouter.get('/admin/overview', anyAdmin, (_req, res) => {
  const rev = db
    .prepare(
      `SELECT COALESCE(SUM(total_amount), 0) as total_revenue,
              COUNT(*) as total_orders,
              COALESCE(AVG(total_amount), 0) as avg_order_value
       FROM orders WHERE payment_status = 'paid'`
    )
    .get() as { total_revenue: number; total_orders: number; avg_order_value: number };

  const commission = (
    db
      .prepare(
        `SELECT COALESCE(SUM(oi.platform_fee), 0) as total
         FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.payment_status = 'paid'`
      )
      .get() as { total: number }
  ).total;

  const customers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer'").get() as { c: number }).c;
  const sellers = (db.prepare('SELECT COUNT(*) as c FROM sellers').get() as { c: number }).c;
  const products = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  const pendingProducts = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'pending'").get() as { c: number }
  ).c;
  const refundRequests = (
    db.prepare("SELECT COUNT(*) as c FROM refund_requests WHERE status = 'pending'").get() as { c: number }
  ).c;
  const downloads = (
    db.prepare('SELECT COALESCE(SUM(download_count), 0) as c FROM products').get() as { c: number }
  ).c;

  const salesByCategory = db
    .prepare(
      `SELECT p.category_slug, c.name as category_name,
              COUNT(oi.id) as sales,
              COALESCE(SUM(oi.price), 0) as revenue
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       LEFT JOIN order_items oi ON oi.product_id = p.id
       LEFT JOIN orders o ON o.id = oi.order_id AND o.payment_status = 'paid'
       GROUP BY p.category_slug
       ORDER BY revenue DESC, sales DESC
       LIMIT 8`
    )
    .all();

  const topProducts = db
    .prepare(
      `SELECT id, title, category_slug, price, discount_price, sales_count, download_count, rating
       FROM products ORDER BY sales_count DESC LIMIT 6`
    )
    .all();

  const topSellers = db
    .prepare(
      `SELECT s.id, s.store_name, s.status, s.followers_count, s.rating,
              COALESCE(SUM(CASE WHEN o.payment_status = 'paid' THEN oi.seller_earning ELSE 0 END), 0) as earnings
       FROM sellers s
       LEFT JOIN order_items oi ON oi.seller_id = s.id
       LEFT JOIN orders o ON o.id = oi.order_id
       GROUP BY s.id
       ORDER BY earnings DESC LIMIT 5`
    )
    .all();

  const recentSalesSeries = db
    .prepare(
      `SELECT substr(created_at, 1, 10) as day, COUNT(*) as orders, COALESCE(SUM(total_amount), 0) as revenue
       FROM orders WHERE payment_status = 'paid'
       GROUP BY substr(created_at, 1, 10)
       ORDER BY day DESC LIMIT 14`
    )
    .all();

  res.json({
    kpis: {
      totalRevenue: Number(rev.total_revenue.toFixed(2)),
      totalOrders: rev.total_orders,
      avgOrderValue: Number(rev.avg_order_value.toFixed(2)),
      platformCommission: Number(commission.toFixed(2)),
      totalCustomers: customers,
      totalSellers: sellers,
      totalProducts: products,
      pendingProducts,
      refundRequests,
      totalDownloads: downloads,
    },
    salesByCategory,
    topProducts,
    topSellers,
    recentSalesSeries: recentSalesSeries.reverse(),
  });
});

// ============================================================
// 3. USERS, SELLERS, PRODUCTS (INCLUDING ADMIN UPLOAD & POST)
// ============================================================
adminRouter.get('/admin/users', anyAdmin, (_req, res) => {
  const users = db
    .prepare(
      'SELECT id, full_name, email, role, email_verified, marketing_consent, status, created_at FROM users ORDER BY created_at DESC'
    )
    .all();
  res.json({ users });
});

adminRouter.put('/admin/users/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const role = req.body?.role;
  const status = req.body?.status;

  if (id === req.user!.id && status === 'suspended') {
    res.status(400).json({ error: 'You cannot suspend your own active admin session.' });
    return;
  }

  if (role) {
    if (req.user!.role !== 'super_admin' && role === 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can grant Super Admin privileges.' });
      return;
    }
    db.prepare("UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?").run(role, id);
  }
  if (status) {
    db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  }
  recordAuditLog(req.user!.id, req.user!.email, 'USER_UPDATED', 'user', id, `role=${role || '-'} status=${status || '-'}`);
  res.json({ ok: true });
});

adminRouter.get('/admin/sellers', anyAdmin, (_req, res) => {
  const sellers = db
    .prepare(
      `SELECT s.*, u.email as owner_email, u.full_name as owner_name,
              (SELECT COUNT(*) FROM products p WHERE p.seller_id = s.id) as product_count
       FROM sellers s
       LEFT JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC`
    )
    .all();
  res.json({ sellers });
});

adminRouter.put('/admin/sellers/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || 'approved');
  db.prepare('UPDATE sellers SET status = ? WHERE id = ?').run(status, id);
  const seller = db.prepare('SELECT user_id FROM sellers WHERE id = ?').get(id) as { user_id: number | null } | undefined;
  if (seller?.user_id && status === 'approved') {
    db.prepare("UPDATE users SET role = CASE WHEN role = 'customer' THEN 'seller' ELSE role END WHERE id = ?").run(
      seller.user_id
    );
  }
  recordAuditLog(req.user!.id, req.user!.email, 'SELLER_STATUS_CHANGED', 'seller', id, status);
  res.json({ ok: true });
});

// Admin Products List + Direct Admin Product Upload & Post
adminRouter.get('/admin/products', anyAdmin, (_req, res) => {
  const products = db
    .prepare(
      `SELECT p.*, c.name as category_name, s.store_name as seller_name
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       LEFT JOIN sellers s ON s.id = p.seller_id
       ORDER BY p.created_at DESC`
    )
    .all();
  res.json({ products });
});

adminRouter.post(
  '/admin/products',
  storeAdmin,
  adminProductUpload.fields([
    { name: 'thumbnail', maxCount: 1 },
    { name: 'digitalFile', maxCount: 1 },
  ]),
  (req: AuthedRequest, res) => {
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
    const status = String(req.body?.status || 'published');
    const badge = String(req.body?.badge || 'New').trim();
    const isFeatured = req.body?.isFeatured === 'true' || req.body?.isFeatured === '1' ? 1 : 0;

    if (!title || !description || price <= 0 || !digitalFile) {
      res.status(400).json({ error: 'Title, description, positive price, and digital file are required.' });
      return;
    }

    if (isAudioCategory(categorySlug) && !isAudioFilename(digitalFile.originalname)) {
      res.status(400).json({
        error: 'Music & Audio uploads require a WAV or FLAC master audio file (MP3, AAC, or M4A also supported).',
      });
      return;
    }

    // Find or create official admin seller storefront
    let seller = db.prepare('SELECT id FROM sellers WHERE user_id = ?').get(req.user!.id) as { id: number } | undefined;
    if (!seller) {
      const ins = db
        .prepare(
          `INSERT INTO sellers (user_id, store_name, slug, description, profile_image, country, payout_email, status)
           VALUES (?, 'ATOZ Official Store', ?, 'Official digital products published directly by ATOZ Market.', '/assets/aistudio/Atoz_app_icon_1b4e4c10.png', 'Global', ?, 'approved')`
        )
        .run(req.user!.id, `atoz-official-${req.user!.id}`, req.user!.email);
      seller = { id: Number(ins.lastInsertRowid) };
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
          license_type, version, features_json, tags_json, whats_included_json, status, badge, is_featured,
          page_count, duration_seconds, resolution
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        status,
        badge,
        isFeatured,
        req.body?.pageCount ? Number(req.body.pageCount) : null,
        durationSeconds,
        String(req.body?.resolution || (isAudioCategory(categorySlug) ? `${ext} Master + MP3 320 kbps` : ''))
      );

    const productId = Number(result.lastInsertRowid);
    recordAuditLog(req.user!.id, req.user!.email, 'ADMIN_PRODUCT_UPLOADED', 'product', productId, `${title} (${ext})`);

    res.status(201).json({ ok: true, productId, slug });
  }
);

adminRouter.put('/admin/products/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { title, price, discountPrice, status, badge, isFeatured, eventName } = req.body || {};
  if (title !== undefined) {
    db.prepare("UPDATE products SET title = ?, updated_at = datetime('now') WHERE id = ?").run(String(title), id);
  }
  if (eventName !== undefined) {
    db.prepare("UPDATE products SET event_name = ?, updated_at = datetime('now') WHERE id = ?").run(String(eventName), id);
  }
  if (price !== undefined) {
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      res.status(400).json({ error: 'Valid positive price is required.' });
      return;
    }
    db.prepare("UPDATE products SET price = ?, updated_at = datetime('now') WHERE id = ?").run(parsedPrice, id);
  }
  if (discountPrice !== undefined) {
    if (discountPrice === null || discountPrice === '') {
      db.prepare("UPDATE products SET discount_price = NULL, updated_at = datetime('now') WHERE id = ?").run(id);
    } else {
      const parsedDiscount = Number(discountPrice);
      if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0) {
        res.status(400).json({ error: 'Discount price must be a non-negative number.' });
        return;
      }
      db.prepare("UPDATE products SET discount_price = ?, updated_at = datetime('now') WHERE id = ?").run(
        parsedDiscount,
        id
      );
    }
  }
  if (status !== undefined) {
    db.prepare("UPDATE products SET status = ?, updated_at = datetime('now') WHERE id = ?").run(String(status), id);
  }
  if (badge !== undefined) {
    db.prepare("UPDATE products SET badge = ?, updated_at = datetime('now') WHERE id = ?").run(String(badge), id);
  }
  if (isFeatured !== undefined) {
    db.prepare("UPDATE products SET is_featured = ?, updated_at = datetime('now') WHERE id = ?").run(
      isFeatured ? 1 : 0,
      id
    );
  }
  recordAuditLog(req.user!.id, req.user!.email, 'ADMIN_PRODUCT_UPDATED', 'product', id, `status=${status || '-'}`);
  res.json({ ok: true });
});

adminRouter.delete('/admin/products/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  recordAuditLog(req.user!.id, req.user!.email, 'ADMIN_PRODUCT_DELETED', 'product', id, '');
  res.json({ ok: true });
});

// Categories, Orders, Refunds, Reviews, Coupons, Payouts, Settings, Audit Logs, Reports
adminRouter.post('/admin/categories', storeAdmin, (req: AuthedRequest, res) => {
  const name = String(req.body?.name || '').trim();
  const icon = String(req.body?.icon || 'Folder').trim();
  const description = String(req.body?.description || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = sanitizeSlug(name);
  db.prepare('INSERT OR IGNORE INTO categories (name, slug, icon, description) VALUES (?, ?, ?, ?)').run(
    name,
    slug,
    icon,
    description
  );
  recordAuditLog(req.user!.id, req.user!.email, 'CATEGORY_CREATED', 'category', slug, name);
  res.status(201).json({ ok: true, slug });
});

adminRouter.delete('/admin/categories/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  recordAuditLog(req.user!.id, req.user!.email, 'CATEGORY_DELETED', 'category', id, '');
  res.json({ ok: true });
});

adminRouter.get('/admin/orders', anyAdmin, (_req, res) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all();
  res.json({ orders });
});

adminRouter.put('/admin/orders/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { paymentStatus, orderStatus } = req.body || {};
  const existing = db.prepare('SELECT payment_status, order_status FROM orders WHERE id = ?').get(id) as
    | { payment_status: string; order_status: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const nextPaymentStatus =
    typeof paymentStatus === 'string' && paymentStatus.trim() ? paymentStatus.trim() : existing.payment_status;
  const nextOrderStatus =
    typeof orderStatus === 'string' && orderStatus.trim() ? orderStatus.trim() : existing.order_status;
  db.prepare('UPDATE orders SET payment_status = ?, order_status = ? WHERE id = ?').run(
    nextPaymentStatus,
    nextOrderStatus,
    id
  );
  recordAuditLog(req.user!.id, req.user!.email, 'ORDER_UPDATED', 'order', id, `${nextPaymentStatus}/${nextOrderStatus}`);
  res.json({ ok: true });
});

adminRouter.get('/admin/refunds', anyAdmin, (_req, res) => {
  const refunds = db
    .prepare(
      `SELECT r.*, o.order_number, o.total_amount, u.email as customer_email, u.full_name as customer_name
       FROM refund_requests r
       JOIN orders o ON o.id = r.order_id
       LEFT JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC`
    )
    .all();
  res.json({ refunds });
});

adminRouter.put('/admin/refunds/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || 'approved');
  const note = String(req.body?.adminNote || '');
  const ref = db.prepare('SELECT order_id FROM refund_requests WHERE id = ?').get(id) as
    | { order_id: number }
    | undefined;
  if (!ref) {
    res.status(404).json({ error: 'Refund request not found.' });
    return;
  }
  db.prepare(
    "UPDATE refund_requests SET status = ?, admin_note = ?, resolved_at = datetime('now') WHERE id = ?"
  ).run(status, note, id);
  if (status === 'approved') {
    db.prepare("UPDATE orders SET payment_status = 'refunded', order_status = 'refunded' WHERE id = ?").run(
      ref.order_id
    );
  }
  recordAuditLog(req.user!.id, req.user!.email, 'REFUND_PROCESSED', 'refund', id, status);
  res.json({ ok: true });
});

adminRouter.get('/admin/reviews', anyAdmin, (_req, res) => {
  const reviews = db
    .prepare(
      `SELECT r.*, p.title as product_title
       FROM reviews r JOIN products p ON p.id = r.product_id
       ORDER BY r.created_at DESC`
    )
    .all();
  res.json({ reviews });
});

adminRouter.put('/admin/reviews/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || 'published');
  db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(status, id);
  recordAuditLog(req.user!.id, req.user!.email, 'REVIEW_MODERATED', 'review', id, status);
  res.json({ ok: true });
});

adminRouter.get('/admin/coupons', anyAdmin, (_req, res) => {
  const coupons = db.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
  res.json({ coupons });
});

adminRouter.post('/admin/coupons', storeAdmin, (req: AuthedRequest, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percent';
  const discountValue = Number(req.body?.discountValue || 10);
  const minPurchase = Number(req.body?.minPurchase || 0);
  const maxUses = req.body?.maxUses ? Number(req.body.maxUses) : null;
  const expiresAt = req.body?.expiresAt ? String(req.body.expiresAt) : null;

  if (!code || discountValue <= 0) {
    res.status(400).json({ error: 'Valid coupon code and positive discount value are required.' });
    return;
  }

  db.prepare(
    `INSERT INTO coupons (code, discount_type, discount_value, min_purchase, max_uses, expires_at, active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`
  ).run(code, discountType, discountValue, minPurchase, maxUses, expiresAt);

  recordAuditLog(req.user!.id, req.user!.email, 'COUPON_CREATED', 'coupon', code, `${discountValue} ${discountType}`);
  res.status(201).json({ ok: true });
});

adminRouter.delete('/admin/coupons/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM coupons WHERE id = ?').run(id);
  recordAuditLog(req.user!.id, req.user!.email, 'COUPON_DELETED', 'coupon', id, '');
  res.json({ ok: true });
});

adminRouter.get('/admin/payouts', anyAdmin, (_req, res) => {
  const payouts = db
    .prepare(
      `SELECT sp.*, COALESCE(NULLIF(sp.destination, ''), s.payout_email) as payout_email, s.store_name
       FROM seller_payouts sp JOIN sellers s ON s.id = sp.seller_id
       ORDER BY sp.created_at DESC`
    )
    .all();
  res.json({ payouts });
});

adminRouter.put('/admin/payouts/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || 'paid');
  const note = String(req.body?.referenceNote || '');
  db.prepare(
    "UPDATE seller_payouts SET status = ?, reference_note = ?, processed_at = datetime('now') WHERE id = ?"
  ).run(status, note, id);
  recordAuditLog(req.user!.id, req.user!.email, 'PAYOUT_PROCESSED', 'payout', id, `${status}: ${note}`);
  res.json({ ok: true });
});

adminRouter.get('/admin/settings', anyAdmin, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

adminRouter.put('/admin/settings', storeAdmin, (req: AuthedRequest, res) => {
  const entries = Object.entries(req.body || {}) as Array<[string, unknown]>;
  const upsert = db.prepare(
    "INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
  );
  for (const [k, v] of entries) {
    if (typeof k === 'string' && v !== undefined && v !== null) {
      upsert.run(k, String(v));
    }
  }
  recordAuditLog(req.user!.id, req.user!.email, 'SETTINGS_UPDATED', 'settings', 'platform', '');
  res.json({ ok: true });
});

adminRouter.get('/admin/audit-logs', anyAdmin, (_req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150').all();
  const reports = db
    .prepare(
      `SELECT cr.*, p.title as product_title
       FROM content_reports cr LEFT JOIN products p ON p.id = cr.product_id
       ORDER BY cr.created_at DESC`
    )
    .all();
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100').all();
  res.json({ logs, reports, messages });
});

adminRouter.get('/admin/reports/csv', anyAdmin, (_req, res) => {
  const orders = db
    .prepare('SELECT order_number, customer_name, customer_email, subtotal, discount_amount, total_amount, payment_status, created_at FROM orders ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const header = 'Order Number,Customer Name,Customer Email,Subtotal,Discount,Total,Payment Status,Date\n';
  const rows = orders
    .map((o) =>
      [
        o.order_number,
        `"${String(o.customer_name || '').replace(/"/g, '""')}"`,
        o.customer_email,
        o.subtotal,
        o.discount_amount,
        o.total_amount,
        o.payment_status,
        o.created_at,
      ].join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="atoz-market-orders-report.csv"');
  res.send(header + rows);
});

// ============================================================
// 4. EMAIL MANAGEMENT SYSTEM (ADMIN)
// ============================================================
const emailAdmin = requireRole(['super_admin', 'admin', 'email_admin']);

adminRouter.get('/admin/email/overview', anyAdmin, (_req, res) => {
  const totalSent = (db.prepare('SELECT COUNT(*) as c FROM email_delivery_logs').get() as { c: number }).c;
  const accepted = (
    db.prepare("SELECT COUNT(*) as c FROM email_delivery_logs WHERE status IN ('accepted', 'delivered')").get() as {
      c: number;
    }
  ).c;
  const failed = (
    db.prepare("SELECT COUNT(*) as c FROM email_delivery_logs WHERE status = 'failed'").get() as { c: number }
  ).c;
  const bounced = (db.prepare('SELECT COUNT(*) as c FROM email_bounces').get() as { c: number }).c;
  const unsubscribes = (db.prepare('SELECT COUNT(*) as c FROM email_unsubscribes').get() as { c: number }).c;
  const subscribers = (
    db.prepare('SELECT COUNT(*) as c FROM email_subscribers WHERE unsubscribed = 0').get() as { c: number }
  ).c;

  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const verifiedUsers = (
    db.prepare('SELECT COUNT(*) as c FROM users WHERE email_verified = 1').get() as { c: number }
  ).c;
  const verificationRate = totalUsers > 0 ? Number(((verifiedUsers / totalUsers) * 100).toFixed(1)) : 0;

  const logs = db.prepare('SELECT * FROM email_delivery_logs ORDER BY created_at DESC LIMIT 100').all();
  const verifications = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.email_verified, u.created_at,
              (SELECT MAX(evt.created_at) FROM email_verification_tokens evt WHERE evt.user_id = u.id) as last_token_sent
       FROM users u ORDER BY u.created_at DESC LIMIT 100`
    )
    .all();

  res.json({
    metrics: {
      totalSent,
      accepted,
      failed,
      bounced,
      unsubscribes,
      subscribers,
      verificationRate,
      verifiedUsers,
      totalUsers,
    },
    logs,
    verifications,
  });
});

adminRouter.get('/admin/email/providers', emailAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM email_providers ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  // Never leak encrypted/plaintext SMTP password to frontend
  const safe = rows.map(({ smtp_pass_enc, ...rest }) => ({
    ...rest,
    hasPassword: Boolean(smtp_pass_enc),
  }));
  res.json({ providers: safe });
});

adminRouter.put('/admin/email/providers/:key', requireRole(['super_admin']), (req: AuthedRequest, res) => {
  const key = String(req.params.key);
  const {
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
    encryption,
    fromEmail,
    fromName,
    replyTo,
    isActive,
  } = req.body || {};

  if (isActive) {
    db.prepare('UPDATE email_providers SET is_active = 0').run();
  }

  db.prepare(
    `UPDATE email_providers
     SET smtp_host = ?, smtp_port = ?, smtp_user = ?, encryption = ?,
         from_email = ?, from_name = ?, reply_to = ?, is_active = ?, updated_at = datetime('now')
     WHERE provider_key = ?`
  ).run(
    String(smtpHost || ''),
    Number(smtpPort || 587),
    String(smtpUser || ''),
    String(encryption || 'TLS'),
    String(fromEmail || 'noreply@atozmarket.com'),
    String(fromName || 'ATOZ Market'),
    String(replyTo || 'support@atozmarket.com'),
    isActive ? 1 : 0,
    key
  );

  if (smtpPassword && String(smtpPassword).trim()) {
    db.prepare('UPDATE email_providers SET smtp_pass_enc = ? WHERE provider_key = ?').run(
      encryptSecret(String(smtpPassword).trim()),
      key
    );
  }

  recordAuditLog(req.user!.id, req.user!.email, 'EMAIL_PROVIDER_UPDATED', 'email_provider', key, '');
  res.json({ ok: true });
});

adminRouter.post('/admin/email/providers/:key/test-connection', emailAdmin, async (req, res) => {
  const result = await testProviderConnection(String(req.params.key));
  res.json(result);
});

adminRouter.post('/admin/email/test-send', emailAdmin, async (req, res) => {
  const recipientEmail = sanitizeEmail(req.body?.recipientEmail);
  const providerKey = String(req.body?.providerKey || '');
  const templateKey = String(req.body?.templateKey || 'welcome_email');

  if (!isValidEmail(recipientEmail)) {
    res.status(400).json({ error: 'Valid test recipient email address is required.' });
    return;
  }

  const baseUrl = getAppBaseUrl(req);
  const result = await dispatchEmailNow({
    recipientEmail,
    templateKey,
    providerKey: providerKey || undefined,
    vars: {
      user_name: 'Test Recipient',
      verification_link: `${baseUrl}/verify-email?token=sample-test-link`,
      reset_password_link: `${baseUrl}/reset-password?token=sample-reset-link`,
      order_number: 'ATOZ-TEST-1001',
      invoice_number: 'INV-TEST-1001',
      payment_amount: '19.99',
      currency: 'USD',
      website_url: baseUrl,
    },
  });

  res.json(result);
});

adminRouter.get('/admin/email/templates', emailAdmin, (_req, res) => {
  const templates = db.prepare('SELECT * FROM email_templates ORDER BY id ASC').all();
  res.json({ templates });
});

adminRouter.put('/admin/email/templates/:key', emailAdmin, (req: AuthedRequest, res) => {
  const key = String(req.params.key);
  const { name, subject, heading, bodyHtml, ctaLabel, ctaUrlVar } = req.body || {};
  db.prepare(
    `UPDATE email_templates
     SET name = ?, subject = ?, heading = ?, body_html = ?, cta_label = ?, cta_url_var = ?, updated_at = datetime('now')
     WHERE template_key = ?`
  ).run(name, subject, heading, bodyHtml, ctaLabel || '', ctaUrlVar || '{{website_url}}', key);
  recordAuditLog(req.user!.id, req.user!.email, 'EMAIL_TEMPLATE_UPDATED', 'email_template', key, '');
  res.json({ ok: true });
});

adminRouter.post('/admin/email/templates/preview', emailAdmin, (req, res) => {
  const { heading, bodyHtml, ctaLabel } = req.body || {};
  const html = buildBrandedEmailHtml({
    heading: String(heading || 'Preview Heading'),
    bodyHtml: String(bodyHtml || '<p>Preview message</p>'),
    ctaLabel: String(ctaLabel || ''),
    ctaUrl: 'https://atozmarket.com',
    vars: {
      user_name: 'Alex Morgan',
      user_email: 'alex@example.com',
      company_name: 'ATOZ Market',
      order_number: 'ATOZ-2026-042',
      payment_amount: '19.99',
      currency: 'USD',
      website_url: 'https://atozmarket.com',
    },
  });
  res.json({ html });
});

adminRouter.get('/admin/email/subscribers', emailAdmin, (_req, res) => {
  const subscribers = db.prepare('SELECT * FROM email_subscribers ORDER BY subscribed_at DESC').all();
  res.json({ subscribers });
});

adminRouter.post('/admin/email/subscribers', emailAdmin, (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const fullName = String(req.body?.fullName || '').trim();
  const groupName = String(req.body?.groupName || 'General').trim();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Valid subscriber email is required.' });
    return;
  }
  db.prepare(
    `INSERT INTO email_subscribers (email, full_name, group_name, consented, unsubscribed)
     VALUES (?, ?, ?, 1, 0)
     ON CONFLICT(email) DO UPDATE SET full_name = excluded.full_name, group_name = excluded.group_name, unsubscribed = 0`
  ).run(email, fullName, groupName);
  res.status(201).json({ ok: true });
});

adminRouter.get('/admin/email/campaigns', emailAdmin, (_req, res) => {
  const campaigns = db.prepare('SELECT * FROM email_campaigns ORDER BY created_at DESC').all();
  res.json({ campaigns });
});

adminRouter.post('/admin/email/campaigns', emailAdmin, (req: AuthedRequest, res) => {
  const name = String(req.body?.name || '').trim();
  const subject = String(req.body?.subject || '').trim();
  const templateKey = String(req.body?.templateKey || 'promotional_email');
  const subscriberGroup = String(req.body?.subscriberGroup || 'All');
  const contentHtml = String(req.body?.contentHtml || '').trim();
  const scheduledAt = req.body?.scheduledAt ? String(req.body.scheduledAt) : null;

  if (!name || !subject || !contentHtml) {
    res.status(400).json({ error: 'Campaign name, subject, and content are required.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO email_campaigns (name, subject, template_key, subscriber_group, content_html, status, scheduled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, subject, templateKey, subscriberGroup, contentHtml, scheduledAt ? 'scheduled' : 'draft', scheduledAt);

  recordAuditLog(req.user!.id, req.user!.email, 'EMAIL_CAMPAIGN_CREATED', 'campaign', Number(result.lastInsertRowid), name);
  res.status(201).json({ ok: true, id: Number(result.lastInsertRowid) });
});

adminRouter.post('/admin/email/campaigns/:id/send', emailAdmin, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const campaign = db.prepare('SELECT * FROM email_campaigns WHERE id = ?').get(id) as
    | { id: number; subject: string; template_key: string; subscriber_group: string; content_html: string }
    | undefined;
  if (!campaign) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }

  const recipients = (
    campaign.subscriber_group === 'All'
      ? db.prepare('SELECT email, full_name FROM email_subscribers WHERE consented = 1 AND unsubscribed = 0').all()
      : db
          .prepare('SELECT email, full_name FROM email_subscribers WHERE group_name = ? AND consented = 1 AND unsubscribed = 0')
          .all(campaign.subscriber_group)
  ) as Array<{ email: string; full_name: string }>;

  db.prepare("UPDATE email_campaigns SET status = 'sending', total_recipients = ? WHERE id = ?").run(
    recipients.length,
    id
  );

  let sent = 0;
  let failed = 0;
  const baseUrl = getAppBaseUrl(req);

  for (const r of recipients) {
    const resSend = await dispatchEmailNow({
      recipientEmail: r.email,
      templateKey: campaign.template_key,
      overrideSubject: campaign.subject,
      overrideBodyHtml: campaign.content_html,
      isMarketing: true,
      vars: {
        user_name: r.full_name || 'Creator',
        website_url: baseUrl,
      },
    });
    if (resSend.ok) sent += 1;
    else failed += 1;
    db.prepare(
      `INSERT OR IGNORE INTO email_campaign_recipients (campaign_id, email, status, sent_at, error_message)
       VALUES (?, ?, ?, datetime('now'), ?)`
    ).run(id, r.email, resSend.ok ? 'sent' : 'failed', resSend.error || '');
  }

  db.prepare(
    "UPDATE email_campaigns SET status = 'sent', sent_count = ?, delivered_count = ?, failed_count = ? WHERE id = ?"
  ).run(recipients.length, sent, failed, id);

  recordAuditLog(req.user!.id, req.user!.email, 'EMAIL_CAMPAIGN_SENT', 'campaign', id, `Sent=${sent}, Failed=${failed}`);
  res.json({ ok: true, total: recipients.length, sent, failed });
});

adminRouter.get('/admin/email/automations', anyAdmin, (_req, res) => {
  const rules = db.prepare('SELECT * FROM email_automation_rules ORDER BY id ASC').all();
  res.json({ rules });
});

adminRouter.put('/admin/email/automations/:id', emailAdmin, (req, res) => {
  const id = Number(req.params.id);
  const enabled = req.body?.enabled ? 1 : 0;
  db.prepare("UPDATE email_automation_rules SET enabled = ?, updated_at = datetime('now') WHERE id = ?").run(enabled, id);
  res.json({ ok: true });
});

// ============================================================
// 5. MULTI-DEVICE APP DOWNLOAD CENTER & ADMIN APP MANAGEMENT
// ============================================================
adminRouter.get('/app/releases', (_req, res) => {
  const releases = db
    .prepare('SELECT * FROM app_releases WHERE is_published = 1 ORDER BY is_latest DESC, id ASC')
    .all()
    .map((r: Record<string, unknown>) => ({
      ...r,
      permissions: (() => {
        try {
          return JSON.parse(String(r.permissions_json || '[]'));
        } catch {
          return [];
        }
      })(),
      hasBinary: Boolean(r.file_path),
    }));
  res.json({ releases });
});

adminRouter.get('/app/qr', async (req, res) => {
  const format = req.query.format === 'png' ? 'png' : 'svg';
  const downloadPageUrl = `${getAppBaseUrl(req)}/download`;
  if (format === 'png') {
    const pngBuffer = await QRCode.toBuffer(downloadPageUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#2B2BD6', light: '#FFFFFF' },
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', 'inline; filename="atoz-market-download-qr.png"');
    res.send(pngBuffer);
    return;
  }
  const svg = await QRCode.toString(downloadPageUrl, {
    type: 'svg',
    margin: 2,
    color: { dark: '#2B2BD6', light: '#FFFFFF' },
  });
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

adminRouter.get('/app/download/:id', (req, res) => {
  const id = Number(req.params.id);
  const rel = db.prepare('SELECT * FROM app_releases WHERE id = ? AND is_published = 1').get(id) as
    | { id: number; platform: string; file_path: string; external_url: string; title: string }
    | undefined;
  if (!rel) {
    res.status(404).json({ error: 'App release not found.' });
    return;
  }
  db.prepare('UPDATE app_releases SET download_count = download_count + 1 WHERE id = ?').run(id);
  db.prepare('INSERT INTO app_downloads (release_id, platform, user_agent) VALUES (?, ?, ?)').run(
    id,
    rel.platform,
    req.get('user-agent') || ''
  );

  if (rel.file_path) {
    const safePath = resolveConfinedPath(RELEASES_STORAGE_DIR, rel.file_path);
    if (safePath && fs.existsSync(safePath)) {
      res.download(safePath);
      return;
    }
  }
  if (rel.external_url) {
    res.json({ redirectUrl: rel.external_url });
    return;
  }
  res.status(404).json({ error: 'Installer package has not been uploaded by an administrator yet.' });
});

adminRouter.get('/admin/app-releases', anyAdmin, (_req, res) => {
  const releases = db.prepare('SELECT * FROM app_releases ORDER BY id DESC').all();
  res.json({ releases });
});

adminRouter.post(
  '/admin/app-releases',
  storeAdmin,
  appReleaseUpload.single('binaryFile'),
  (req: AuthedRequest, res) => {
    const platform = String(req.body?.platform || 'android');
    const version = String(req.body?.version || '1.0.0').trim();
    const channel = String(req.body?.channel || 'Stable').trim();
    const title = String(req.body?.title || `ATOZ Market (${platform})`).trim();
    const minOsVersion = String(req.body?.minOsVersion || '').trim();
    const externalUrl = String(req.body?.externalUrl || '').trim();
    const releaseNotes = String(req.body?.releaseNotes || '').trim();
    const installInstructions = String(req.body?.installInstructions || '').trim();
    const isLatest = req.body?.isLatest === 'true' || req.body?.isLatest === '1' ? 1 : 0;
    const isRecommended = req.body?.isRecommended === 'true' || req.body?.isRecommended === '1' ? 1 : 0;
    const isPublished = req.body?.isPublished !== 'false' ? 1 : 0;

    let filePath = '';
    let fileSizeLabel = String(req.body?.fileSizeLabel || 'External Link');
    let sha256 = String(req.body?.sha256 || '');

    if (req.file) {
      filePath = req.file.filename;
      fileSizeLabel = `${(req.file.size / (1024 * 1024)).toFixed(2)} MB`;
      const buffer = fs.readFileSync(req.file.path);
      sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    }

    if (isLatest) {
      db.prepare('UPDATE app_releases SET is_latest = 0 WHERE platform = ?').run(platform);
    }

    const result = db
      .prepare(
        `INSERT INTO app_releases (
          version, channel, platform, title, min_os_version, file_path, external_url,
          file_size_label, sha256_checksum, release_notes, install_instructions,
          is_latest, is_recommended, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        version,
        channel,
        platform,
        title,
        minOsVersion,
        filePath,
        externalUrl,
        fileSizeLabel,
        sha256,
        releaseNotes,
        installInstructions,
        isLatest,
        isRecommended,
        isPublished
      );

    recordAuditLog(
      req.user!.id,
      req.user!.email,
      'APP_RELEASE_PUBLISHED',
      'app_release',
      Number(result.lastInsertRowid),
      `${platform} v${version}`
    );

    res.status(201).json({ ok: true, id: Number(result.lastInsertRowid), sha256 });
  }
);

adminRouter.put('/admin/app-releases/:id', storeAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { isPublished, isLatest, isRecommended, externalUrl } = req.body || {};
  if (isPublished !== undefined) {
    db.prepare('UPDATE app_releases SET is_published = ? WHERE id = ?').run(isPublished ? 1 : 0, id);
  }
  if (isLatest !== undefined) {
    db.prepare('UPDATE app_releases SET is_latest = ? WHERE id = ?').run(isLatest ? 1 : 0, id);
  }
  if (isRecommended !== undefined) {
    db.prepare('UPDATE app_releases SET is_recommended = ? WHERE id = ?').run(isRecommended ? 1 : 0, id);
  }
  if (externalUrl !== undefined) {
    db.prepare('UPDATE app_releases SET external_url = ? WHERE id = ?').run(String(externalUrl), id);
  }
  recordAuditLog(req.user!.id, req.user!.email, 'APP_RELEASE_UPDATED', 'app_release', id, '');
  res.json({ ok: true });
});
