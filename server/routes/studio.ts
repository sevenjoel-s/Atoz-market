import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.ts';
import {
  runStudioAiImageEdit,
  runStudioDesignCopySuggestion,
  StudioAiError,
  type StudioAiOperation,
} from '../geminiService.ts';
import {
  type AuthedRequest,
  optionalAuth,
  recordAuditLog,
  requireAuth,
  requireRole,
} from '../middleware/auth.ts';
import {
  createRateLimiter,
  generateSecureToken,
  isAdminRole,
  resolveConfinedPath,
  resolvePrivateAssetPath,
  sanitizeSlug,
} from '../security.ts';
import {
  PRIVATE_STORAGE_DIR,
  STUDIO_EXPORTS_DIR,
  STUDIO_PREVIEWS_DIR,
} from '../seedFiles.ts';

export const studioRouter = express.Router();

const aiLimiter = createRateLimiter(25, 60 * 1000);
const ALLOWED_AI_OPERATIONS = new Set<StudioAiOperation>([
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
]);

const EXPORT_MIME_EXT: Record<string, { ext: string; mime: string }> = {
  png: { ext: 'png', mime: 'image/png' },
  'transparent-png': { ext: 'png', mime: 'image/png' },
  jpg: { ext: 'jpg', mime: 'image/jpeg' },
  jpeg: { ext: 'jpeg', mime: 'image/jpeg' },
  webp: { ext: 'webp', mime: 'image/webp' },
  pdf: { ext: 'pdf', mime: 'application/pdf' },
  svg: { ext: 'svg', mime: 'image/svg+xml' },
};

function getSetting(key: string, fallback: string): string {
  const row = db.prepare('SELECT value FROM platform_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

function safeJsonParse<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function userOwnsProduct(userId: number, productId: number): boolean {
  const paidRow = db
    .prepare(
      `SELECT oi.id, oi.editing_entitled
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.payment_status = 'paid'
       ORDER BY o.created_at DESC
       LIMIT 1`
    )
    .get(userId, productId) as { id: number; editing_entitled: number } | undefined;
  if (paidRow && paidRow.editing_entitled !== 0) return true;
  return false;
}

function getUserStudioProfile(userId: number) {
  return db
    .prepare(
      `SELECT id, full_name, email, role, ai_credits, studio_plan, studio_plan_expires_at, studio_access
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | {
        id: number;
        full_name: string;
        email: string;
        role: string;
        ai_credits: number;
        studio_plan: string;
        studio_plan_expires_at: string | null;
        studio_access: number;
      }
    | undefined;
}

function savePreviewDataUrl(projectId: number, dataUrl: string): { path: string; url: string } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const filename = `project-${projectId}-${Date.now()}.${ext}`;
  const dest = resolveConfinedPath(STUDIO_PREVIEWS_DIR, filename);
  if (!dest) return null;
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 6 * 1024 * 1024) return null;
  fs.writeFileSync(dest, buf);
  return { path: filename, url: `/storage/studio_previews/${filename}` };
}

// Public studio configuration (never exposes any secret key)
studioRouter.get('/studio/config', (_req, res) => {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const aiReady = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
  res.json({
    enabled: getSetting('studio_enabled', '1') === '1',
    freeEditingAfterPurchase: getSetting('studio_free_editing_after_purchase', '1') === '1',
    defaultCredits: Number(getSetting('studio_default_credits', '10')),
    proMonthlyPrice: Number(getSetting('studio_pro_monthly_price', '14.99')),
    creditsPackPrice: Number(getSetting('studio_credits_pack_price', '9.99')),
    creditsPackAmount: Number(getSetting('studio_credits_pack_amount', '50')),
    highResAddonPrice: Number(getSetting('studio_highres_addon_price', '4.99')),
    aiModel: getSetting('studio_ai_model', 'gemini-3.1-flash-lite-image'),
    enabledAiTools: safeJsonParse<string[]>(getSetting('studio_enabled_ai_tools_json', '[]'), []),
    allowedExports: safeJsonParse<string[]>(
      getSetting('studio_allowed_exports', '["png","transparent-png","jpg","jpeg","webp","pdf","svg"]'),
      ['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg']
    ),
    paypalUrl: getSetting('paypal_link', 'https://www.paypal.com/ncp/payment/ERGCM7QQCC36W'),
    paypalHostedButtonId: getSetting('paypal_hosted_button_id', 'ERGCM7QQCC36W'),
    aiReady,
  });
});

// Active starter templates for the Design Studio sidebar
studioRouter.get('/studio/templates', (req, res) => {
  const category = String(req.query.category || '').trim();
  const sql = category
    ? 'SELECT * FROM studio_templates WHERE is_active = 1 AND category = ? ORDER BY sort_order ASC, id ASC'
    : 'SELECT * FROM studio_templates WHERE is_active = 1 ORDER BY sort_order ASC, id ASC';
  const rows = category ? db.prepare(sql).all(category) : db.prepare(sql).all();
  res.json({ templates: rows });
});

// Check whether a specific marketplace product can be edited by current user
studioRouter.get('/studio/eligibility/:productId', optionalAuth, (req: AuthedRequest, res) => {
  const productId = Number(req.params.productId);
  const product = db
    .prepare(
      `SELECT id, title, slug, category_slug, price, discount_price, thumbnail_url,
              file_format, resolution, editable_in_studio, studio_access_tier,
              editable_template_json, supported_export_formats
       FROM products WHERE id = ? AND status = 'published'`
    )
    .get(productId) as Record<string, unknown> | undefined;

  if (!product) {
    res.status(404).json({ error: 'Digital product not found.' });
    return;
  }

  const studioEnabled = getSetting('studio_enabled', '1') === '1';
  const editable = studioEnabled && Number(product.editable_in_studio || 0) === 1;
  const userProfile = req.user ? getUserStudioProfile(req.user.id) : undefined;
  const isAdmin = req.user ? isAdminRole(req.user.role) : false;
  const effectivePrice =
    product.discount_price !== null && Number(product.discount_price) < Number(product.price)
      ? Number(product.discount_price)
      : Number(product.price);
  const purchased = req.user
    ? isAdmin || effectivePrice <= 0 || userOwnsProduct(req.user.id, productId)
    : false;

  res.json({
    product: {
      id: product.id,
      title: product.title,
      slug: product.slug,
      category_slug: product.category_slug,
      file_format: product.file_format,
      resolution: product.resolution,
      thumbnail_url: product.thumbnail_url,
      editable_in_studio: Number(product.editable_in_studio || 0),
      studio_access_tier: product.studio_access_tier || 'included',
      supported_export_formats: safeJsonParse<string[]>(
        String(product.supported_export_formats || ''),
        ['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg']
      ),
      editable_template_json: String(product.editable_template_json || ''),
    },
    editable,
    purchased,
    isAdmin,
    studioPlan: userProfile?.studio_plan || 'free',
    aiCredits: userProfile?.ai_credits ?? 0,
    assetUrl: purchased ? `/api/studio/products/${productId}/master-image` : null,
  });
});

// Serve high-res master image inside Design Studio ONLY for verified buyers or admins
studioRouter.get('/studio/products/:productId/master-image', requireAuth, (req: AuthedRequest, res) => {
  const productId = Number(req.params.productId);
  const product = db
    .prepare(
      `SELECT id, private_file_path, thumbnail_url, price, discount_price, editable_in_studio
       FROM products WHERE id = ?`
    )
    .get(productId) as
    | {
        id: number;
        private_file_path: string;
        thumbnail_url: string;
        price: number;
        discount_price: number | null;
        editable_in_studio: number;
      }
    | undefined;

  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const isAdmin = isAdminRole(req.user!.role);
  const effectivePrice =
    product.discount_price !== null && product.discount_price < product.price
      ? product.discount_price
      : product.price;

  if (!isAdmin && effectivePrice > 0 && !userOwnsProduct(req.user!.id, productId)) {
    res.status(403).json({
      error: 'Please purchase this digital product first to unlock its editable master inside ATOZ Design Studio.',
    });
    return;
  }

  const confined = resolvePrivateAssetPath(PRIVATE_STORAGE_DIR, product.private_file_path);
  const ext = confined ? path.extname(confined).toLowerCase() : '';
  const imageExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']);
  if (confined && fs.existsSync(confined) && imageExts.has(ext)) {
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.sendFile(confined);
    return;
  }

  // Fallback to product preview thumbnail for non-raster products (e.g. templates/ebooks)
  if (product.thumbnail_url.startsWith('/')) {
    const publicPath = path.resolve(process.cwd(), 'public', product.thumbnail_url.slice(1));
    const srcPath = path.resolve(process.cwd(), product.thumbnail_url.slice(1));
    if (fs.existsSync(publicPath)) {
      res.sendFile(publicPath);
      return;
    }
    if (fs.existsSync(srcPath)) {
      res.sendFile(srcPath);
      return;
    }
  }
  res.status(404).json({ error: 'Editable image asset unavailable.' });
});

// Customer "My Design Studio" dashboard payload
studioRouter.get('/studio/my-studio', requireAuth, (req: AuthedRequest, res) => {
  const profile = getUserStudioProfile(req.user!.id);
  const purchasedTemplates = db
    .prepare(
      `SELECT DISTINCT p.id as product_id, p.title, p.slug, p.category_slug, p.file_format,
              p.thumbnail_url, p.resolution, p.editable_in_studio, p.studio_access_tier,
              MAX(o.created_at) as purchased_at, MAX(o.order_number) as order_number,
              MAX(oi.id) as order_item_id
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.user_id = ? AND o.payment_status = 'paid' AND p.editable_in_studio = 1
       GROUP BY p.id
       ORDER BY purchased_at DESC`
    )
    .all(req.user!.id);

  const projects = db
    .prepare(
      `SELECT dp.*, p.title as product_title, p.slug as product_slug, p.category_slug
       FROM design_projects dp
       LEFT JOIN products p ON p.id = dp.product_id
       WHERE dp.user_id = ?
       ORDER BY dp.updated_at DESC`
    )
    .all(req.user!.id);

  const exportsList = db
    .prepare(
      `SELECT de.*, dp.title as project_title
       FROM design_exports de
       LEFT JOIN design_projects dp ON dp.id = de.project_id
       WHERE de.user_id = ?
       ORDER BY de.created_at DESC
       LIMIT 60`
    )
    .all(req.user!.id);

  const aiHistory = db
    .prepare(
      `SELECT * FROM ai_processing_requests
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 40`
    )
    .all(req.user!.id);

  const templates = db
    .prepare('SELECT * FROM studio_templates WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  const planPurchases = db
    .prepare(
      `SELECT * FROM studio_plan_purchases
       WHERE user_id = ? AND status = 'paid'
       ORDER BY created_at DESC LIMIT 20`
    )
    .all(req.user!.id);

  res.json({
    profile,
    purchasedTemplates,
    projects,
    exports: exportsList,
    aiHistory,
    templates,
    planPurchases,
  });
});

// Get single design project
studioRouter.get('/studio/projects/:id', requireAuth, (req: AuthedRequest, res) => {
  const projectId = Number(req.params.id);
  const project = db
    .prepare(
      `SELECT dp.*, p.title as product_title, p.slug as product_slug, p.category_slug
       FROM design_projects dp
       LEFT JOIN products p ON p.id = dp.product_id
       WHERE dp.id = ?`
    )
    .get(projectId) as Record<string, unknown> | undefined;

  if (!project) {
    res.status(404).json({ error: 'Design project not found.' });
    return;
  }
  if (Number(project.user_id) !== req.user!.id && !isAdminRole(req.user!.role)) {
    res.status(403).json({ error: 'You do not have access to this design project.' });
    return;
  }
  res.json({ project });
});

// Create new design project
studioRouter.post('/studio/projects', requireAuth, (req: AuthedRequest, res) => {
  if (getSetting('studio_enabled', '1') !== '1') {
    res.status(403).json({ error: 'ATOZ Design Studio is temporarily disabled by an administrator.' });
    return;
  }
  const profile = getUserStudioProfile(req.user!.id);
  if (!profile || profile.studio_access === 0) {
    res.status(403).json({ error: 'Design Studio access has been restricted on this account.' });
    return;
  }

  const productId = req.body?.productId ? Number(req.body.productId) : null;
  const templateId = req.body?.templateId ? Number(req.body.templateId) : null;
  const title = String(req.body?.title || 'Untitled Design').trim().slice(0, 140) || 'Untitled Design';
  const canvasJson =
    typeof req.body?.canvasJson === 'string'
      ? req.body.canvasJson
      : JSON.stringify(req.body?.canvasJson || { version: '6.0.0', objects: [] });
  const width = Math.max(200, Math.min(8000, Number(req.body?.width || 1080)));
  const height = Math.max(200, Math.min(8000, Number(req.body?.height || 1080)));
  const backgroundColor = String(req.body?.backgroundColor || '#FFFFFF').slice(0, 32);
  const previewDataUrl = typeof req.body?.previewDataUrl === 'string' ? req.body.previewDataUrl : '';

  if (productId) {
    const product = db
      .prepare('SELECT id, price, discount_price, editable_in_studio FROM products WHERE id = ?')
      .get(productId) as
      | { id: number; price: number; discount_price: number | null; editable_in_studio: number }
      | undefined;
    if (!product) {
      res.status(404).json({ error: 'Linked product not found.' });
      return;
    }
    const effectivePrice =
      product.discount_price !== null && product.discount_price < product.price
        ? product.discount_price
        : product.price;
    if (!isAdminRole(req.user!.role) && effectivePrice > 0 && !userOwnsProduct(req.user!.id, productId)) {
      res.status(403).json({
        error: 'Verified purchase required to save custom projects for this paid digital product.',
      });
      return;
    }
  }

  const result = db
    .prepare(
      `INSERT INTO design_projects (
         user_id, product_id, template_id, title, canvas_json, width, height, background_color
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(req.user!.id, productId, templateId, title, canvasJson, width, height, backgroundColor);

  const projectId = Number(result.lastInsertRowid);
  const savedPreview = savePreviewDataUrl(projectId, previewDataUrl);
  if (savedPreview) {
    db.prepare('UPDATE design_projects SET preview_image_path = ?, preview_image_url = ? WHERE id = ?').run(
      savedPreview.path,
      savedPreview.url,
      projectId
    );
  }

  const project = db.prepare('SELECT * FROM design_projects WHERE id = ?').get(projectId);
  res.status(201).json({ ok: true, project });
});

// Update / Auto-save design project
studioRouter.put('/studio/projects/:id', requireAuth, (req: AuthedRequest, res) => {
  const projectId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM design_projects WHERE id = ?').get(projectId) as
    | Record<string, unknown>
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (Number(existing.user_id) !== req.user!.id && !isAdminRole(req.user!.role)) {
    res.status(403).json({ error: 'Cannot edit another user project.' });
    return;
  }

  const title =
    req.body?.title !== undefined
      ? String(req.body.title).trim().slice(0, 140) || String(existing.title)
      : String(existing.title);
  const canvasJson =
    req.body?.canvasJson !== undefined
      ? typeof req.body.canvasJson === 'string'
        ? req.body.canvasJson
        : JSON.stringify(req.body.canvasJson)
      : String(existing.canvas_json);
  const width =
    req.body?.width !== undefined
      ? Math.max(200, Math.min(8000, Number(req.body.width)))
      : Number(existing.width);
  const height =
    req.body?.height !== undefined
      ? Math.max(200, Math.min(8000, Number(req.body.height)))
      : Number(existing.height);
  const backgroundColor =
    req.body?.backgroundColor !== undefined
      ? String(req.body.backgroundColor).slice(0, 32)
      : String(existing.background_color || '#FFFFFF');
  const isFavorite =
    req.body?.isFavorite !== undefined ? (req.body.isFavorite ? 1 : 0) : Number(existing.is_favorite || 0);

  let previewPath = String(existing.preview_image_path || '');
  let previewUrl = String(existing.preview_image_url || '');
  if (typeof req.body?.previewDataUrl === 'string' && req.body.previewDataUrl) {
    const saved = savePreviewDataUrl(projectId, req.body.previewDataUrl);
    if (saved) {
      if (previewPath) {
        const oldPath = resolveConfinedPath(STUDIO_PREVIEWS_DIR, previewPath);
        if (oldPath && fs.existsSync(oldPath)) {
          try {
            fs.unlinkSync(oldPath);
          } catch {
            // ignore cleanup failure
          }
        }
      }
      previewPath = saved.path;
      previewUrl = saved.url;
    }
  }

  db.prepare(
    `UPDATE design_projects
     SET title = ?, canvas_json = ?, width = ?, height = ?, background_color = ?,
         is_favorite = ?, preview_image_path = ?, preview_image_url = ?,
         edit_count = edit_count + 1, updated_at = datetime('now')
     WHERE id = ?`
  ).run(title, canvasJson, width, height, backgroundColor, isFavorite, previewPath, previewUrl, projectId);

  const project = db.prepare('SELECT * FROM design_projects WHERE id = ?').get(projectId);
  res.json({ ok: true, project });
});

// Delete design project
studioRouter.delete('/studio/projects/:id', requireAuth, (req: AuthedRequest, res) => {
  const projectId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM design_projects WHERE id = ?').get(projectId) as
    | { id: number; user_id: number; preview_image_path: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id && !isAdminRole(req.user!.role)) {
    res.status(403).json({ error: 'Cannot delete another user project.' });
    return;
  }
  if (existing.preview_image_path) {
    const previewFile = resolveConfinedPath(STUDIO_PREVIEWS_DIR, existing.preview_image_path);
    if (previewFile && fs.existsSync(previewFile)) {
      try {
        fs.unlinkSync(previewFile);
      } catch {
        // ignore
      }
    }
  }
  db.prepare('DELETE FROM design_projects WHERE id = ?').run(projectId);
  res.json({ ok: true });
});

// Persist and register real multi-format export inside private storage
studioRouter.post('/studio/projects/:id/export', requireAuth, (req: AuthedRequest, res) => {
  const projectId = Number(req.params.id);
  const project = db.prepare('SELECT * FROM design_projects WHERE id = ?').get(projectId) as
    | { id: number; user_id: number; product_id: number | null; title: string; width: number; height: number }
    | undefined;

  if (!project) {
    res.status(404).json({ error: 'Design project not found.' });
    return;
  }
  if (project.user_id !== req.user!.id && !isAdminRole(req.user!.role)) {
    res.status(403).json({ error: 'Access denied for export.' });
    return;
  }

  const format = String(req.body?.format || 'png').toLowerCase();
  const formatMeta = EXPORT_MIME_EXT[format];
  if (!formatMeta) {
    res.status(400).json({ error: `Unsupported export format: ${format}` });
    return;
  }

  const allowedExports = safeJsonParse<string[]>(
    getSetting('studio_allowed_exports', '["png","transparent-png","jpg","jpeg","webp","pdf","svg"]'),
    ['png', 'transparent-png', 'jpg', 'jpeg', 'webp', 'pdf', 'svg']
  );
  if (!allowedExports.includes(format)) {
    res.status(403).json({ error: `Export format ${format.toUpperCase()} is currently disabled by admin.` });
    return;
  }

  const resolutionScale = Math.max(1, Math.min(4, Number(req.body?.resolutionScale || 1)));
  const width = Math.max(100, Math.min(16000, Number(req.body?.width || project.width)));
  const height = Math.max(100, Math.min(16000, Number(req.body?.height || project.height)));

  let fileBuf: Buffer;
  if (format === 'svg') {
    const svgContent = String(req.body?.svgContent || '');
    if (!svgContent.includes('<svg')) {
      res.status(400).json({ error: 'Missing valid SVG payload.' });
      return;
    }
    fileBuf = Buffer.from(svgContent, 'utf8');
  } else {
    const dataUrl = String(req.body?.dataUrl || '');
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1 || !dataUrl.startsWith('data:')) {
      res.status(400).json({ error: 'Missing valid base64 export data URL.' });
      return;
    }
    fileBuf = Buffer.from(dataUrl.slice(commaIdx + 1), 'base64');
  }

  if (fileBuf.length === 0 || fileBuf.length > 24 * 1024 * 1024) {
    res.status(400).json({ error: 'Export file size is invalid or exceeds 24MB.' });
    return;
  }

  const cleanTitle = sanitizeSlug(project.title) || 'atoz-design';
  const storedName = `${cleanTitle}-${projectId}-${Date.now()}-${generateSecureToken(4)}.${formatMeta.ext}`;
  const dest = resolveConfinedPath(STUDIO_EXPORTS_DIR, storedName);
  if (!dest) {
    res.status(400).json({ error: 'Invalid export path.' });
    return;
  }
  fs.writeFileSync(dest, fileBuf);

  const insertRes = db
    .prepare(
      `INSERT INTO design_exports (
         user_id, project_id, product_id, title, format, resolution_scale, width, height, file_path, file_size_bytes
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      projectId,
      project.product_id,
      project.title,
      format,
      resolutionScale,
      width,
      height,
      storedName,
      fileBuf.length
    );

  const exportId = Number(insertRes.lastInsertRowid);
  const exportItem = db.prepare('SELECT * FROM design_exports WHERE id = ?').get(exportId);
  res.status(201).json({
    ok: true,
    exportItem,
    downloadUrl: `/api/studio/exports/${exportId}/download`,
  });
});

// Download saved export securely
studioRouter.get('/studio/exports/:id/download', requireAuth, (req: AuthedRequest, res) => {
  const exportId = Number(req.params.id);
  const record = db.prepare('SELECT * FROM design_exports WHERE id = ?').get(exportId) as
    | {
        id: number;
        user_id: number;
        title: string;
        format: string;
        file_path: string;
      }
    | undefined;
  if (!record) {
    res.status(404).json({ error: 'Export file not found.' });
    return;
  }
  if (record.user_id !== req.user!.id && !isAdminRole(req.user!.role)) {
    res.status(403).json({ error: 'Access denied for this export.' });
    return;
  }
  const confined = resolveConfinedPath(STUDIO_EXPORTS_DIR, record.file_path);
  if (!confined || !fs.existsSync(confined)) {
    res.status(404).json({ error: 'Exported file missing from storage.' });
    return;
  }
  const meta = EXPORT_MIME_EXT[record.format] || { ext: 'png', mime: 'application/octet-stream' };
  const downloadFilename = `${sanitizeSlug(record.title) || 'atoz-design'}.${meta.ext}`;
  res.setHeader('Cache-Control', 'no-store');
  res.download(confined, downloadFilename);
});

// Real server-side Gemini AI image editing & copy assistant (no simulated outputs)
studioRouter.post('/studio/ai-process', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
  if (getSetting('studio_enabled', '1') !== '1') {
    res.status(403).json({ error: 'ATOZ Design Studio is currently disabled.' });
    return;
  }
  const profile = getUserStudioProfile(req.user!.id);
  if (!profile || profile.studio_access === 0) {
    res.status(403).json({ error: 'Studio access restricted for this user.' });
    return;
  }

  const operation = String(req.body?.operation || '') as StudioAiOperation;
  if (!ALLOWED_AI_OPERATIONS.has(operation)) {
    res.status(400).json({ error: `Unknown AI operation: ${operation}` });
    return;
  }

  const enabledTools = safeJsonParse<string[]>(getSetting('studio_enabled_ai_tools_json', '[]'), []);
  if (enabledTools.length > 0 && !enabledTools.includes(operation)) {
    res.status(403).json({ error: `AI tool "${operation}" is disabled by admin settings.` });
    return;
  }

  const isProPlan =
    profile.studio_plan === 'pro' &&
    (!profile.studio_plan_expires_at || new Date(profile.studio_plan_expires_at).getTime() > Date.now());
  const creditCost = req.body?.highRes ? 2 : 1;

  if (!isProPlan && !isAdminRole(req.user!.role) && profile.ai_credits < creditCost) {
    res.status(402).json({
      error: `Insufficient AI credits (${profile.ai_credits} remaining, ${creditCost} needed). Purchase an AI Credits Pack or upgrade to Studio Pro.`,
    });
    return;
  }

  const prompt = String(req.body?.prompt || '').trim().slice(0, 1000);
  const projectId = req.body?.projectId ? Number(req.body.projectId) : null;
  const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : undefined;
  const highRes = Boolean(req.body?.highRes);
  const aspectRatio = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : undefined;

  try {
    if (operation === 'design_copy') {
      const result = await runStudioDesignCopySuggestion({ topic: prompt, context: String(req.body?.context || '') });
      if (!isProPlan && !isAdminRole(req.user!.role)) {
        db.prepare('UPDATE users SET ai_credits = MAX(0, ai_credits - 1) WHERE id = ?').run(profile.id);
      }
      db.prepare(
        `INSERT INTO ai_processing_requests (user_id, project_id, operation, prompt, model_used, credits_used, status)
         VALUES (?, ?, ?, ?, ?, ?, 'completed')`
      ).run(profile.id, projectId, operation, prompt, result.modelUsed, isProPlan ? 0 : 1);

      const updated = getUserStudioProfile(profile.id);
      res.json({
        ok: true,
        text: result.text,
        modelUsed: result.modelUsed,
        remainingCredits: updated?.ai_credits ?? profile.ai_credits,
      });
      return;
    }

    const result = await runStudioAiImageEdit({
      operation,
      prompt,
      imageDataUrl,
      highRes,
      aspectRatio,
    });

    if (!isProPlan && !isAdminRole(req.user!.role)) {
      db.prepare('UPDATE users SET ai_credits = MAX(0, ai_credits - ?) WHERE id = ?').run(
        creditCost,
        profile.id
      );
    }

    db.prepare(
      `INSERT INTO ai_processing_requests (user_id, project_id, operation, prompt, model_used, credits_used, status)
       VALUES (?, ?, ?, ?, ?, ?, 'completed')`
    ).run(profile.id, projectId, operation, prompt, result.modelUsed, isProPlan ? 0 : creditCost);

    const updated = getUserStudioProfile(profile.id);
    res.json({
      ok: true,
      dataUrl: result.dataUrl,
      mimeType: result.mimeType,
      modelUsed: result.modelUsed,
      remainingCredits: updated?.ai_credits ?? profile.ai_credits,
    });
  } catch (err) {
    const status = err instanceof StudioAiError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'AI processing failed.';
    db.prepare(
      `INSERT INTO ai_processing_requests (user_id, project_id, operation, prompt, model_used, credits_used, status, error_message)
       VALUES (?, ?, ?, ?, ?, 0, 'failed', ?)`
    ).run(profile.id, projectId, operation, prompt, highRes ? 'gemini-nano-banana-2.1' : 'gemini-3.1-flash-lite-image', message);

    res.status(status).json({ error: message });
  }
});

// Monetization: AI Credits Pack / Studio Pro Monthly / High-Res Export Add-on via PayPal ERGCM7QQCC36W
studioRouter.post('/studio/monetization/create-order', requireAuth, (req: AuthedRequest, res) => {
  const planType = String(req.body?.planType || '');
  let amount = 0;
  let creditsGranted = 0;

  if (planType === 'credits_pack') {
    amount = Number(getSetting('studio_credits_pack_price', '9.99'));
    creditsGranted = Number(getSetting('studio_credits_pack_amount', '50'));
  } else if (planType === 'pro_monthly') {
    amount = Number(getSetting('studio_pro_monthly_price', '14.99'));
    creditsGranted = 200;
  } else if (planType === 'highres_addon') {
    amount = Number(getSetting('studio_highres_addon_price', '4.99'));
    creditsGranted = 15;
  } else {
    res.status(400).json({ error: 'Unsupported Studio upgrade plan.' });
    return;
  }

  const insertRes = db
    .prepare(
      `INSERT INTO studio_plan_purchases (user_id, plan_type, amount, credits_granted, payment_provider, status)
       VALUES (?, ?, ?, ?, 'paypal', 'pending')`
    )
    .run(req.user!.id, planType, amount, creditsGranted);

  res.status(201).json({
    ok: true,
    purchase: {
      id: Number(insertRes.lastInsertRowid),
      planType,
      amount,
      creditsGranted,
      paypalUrl: getSetting('paypal_link', 'https://www.paypal.com/ncp/payment/ERGCM7QQCC36W'),
      paypalHostedButtonId: getSetting('paypal_hosted_button_id', 'ERGCM7QQCC36W'),
    },
  });
});

studioRouter.post('/studio/monetization/confirm-paypal', requireAuth, (req: AuthedRequest, res) => {
  const purchaseId = Number(req.body?.purchaseId);
  const transactionRef = String(req.body?.transactionRef || '').trim();
  if (transactionRef.length < 6) {
    res.status(400).json({ error: 'Enter a valid PayPal Transaction ID (minimum 6 characters).' });
    return;
  }

  const purchase = db
    .prepare('SELECT * FROM studio_plan_purchases WHERE id = ? AND user_id = ?')
    .get(purchaseId, req.user!.id) as
    | { id: number; user_id: number; plan_type: string; amount: number; credits_granted: number; status: string }
    | undefined;

  if (!purchase) {
    res.status(404).json({ error: 'Studio upgrade order not found.' });
    return;
  }
  if (purchase.status === 'paid') {
    const profile = getUserStudioProfile(req.user!.id);
    res.json({ ok: true, profile });
    return;
  }

  db.prepare(
    `UPDATE studio_plan_purchases
     SET status = 'paid', payment_reference = ?, confirmed_at = datetime('now')
     WHERE id = ?`
  ).run(transactionRef, purchase.id);

  if (purchase.credits_granted > 0) {
    db.prepare('UPDATE users SET ai_credits = ai_credits + ? WHERE id = ?').run(
      purchase.credits_granted,
      req.user!.id
    );
  }
  if (purchase.plan_type === 'pro_monthly') {
    db.prepare(
      `UPDATE users SET studio_plan = 'pro', studio_plan_expires_at = datetime('now', '+30 days') WHERE id = ?`
    ).run(req.user!.id);
  }

  recordAuditLog(
    req.user!.id,
    req.user!.email,
    'STUDIO_PLAN_PURCHASED',
    'studio_plan_purchases',
    purchase.id,
    `${purchase.plan_type} ($${purchase.amount}) · PayPal Ref: ${transactionRef}`
  );

  const profile = getUserStudioProfile(req.user!.id);
  res.json({ ok: true, profile });
});

// ================= ADMIN DESIGN STUDIO MANAGEMENT =================
const requireStudioAdmin = requireRole(['super_admin', 'admin']);

studioRouter.get('/admin/studio/overview', requireStudioAdmin, (_req, res) => {
  const totalProjects = (db.prepare('SELECT COUNT(*) as c FROM design_projects').get() as { c: number }).c;
  const totalExports = (db.prepare('SELECT COUNT(*) as c FROM design_exports').get() as { c: number }).c;
  const totalAiRequests = (
    db.prepare('SELECT COUNT(*) as c FROM ai_processing_requests').get() as { c: number }
  ).c;
  const activeProUsers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE studio_plan = 'pro'").get() as { c: number }
  ).c;
  const studioRevenue = (
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) as s FROM studio_plan_purchases WHERE status = 'paid'")
      .get() as { s: number }
  ).s;

  const settingsRows = db
    .prepare("SELECT key, value FROM platform_settings WHERE key LIKE 'studio_%'")
    .all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of settingsRows) {
    settings[r.key] = r.value;
  }

  const templates = db
    .prepare('SELECT * FROM studio_templates ORDER BY sort_order ASC, id DESC')
    .all();

  const editableProducts = db
    .prepare(
      `SELECT id, title, slug, category_slug, price, discount_price, editable_in_studio,
              studio_access_tier, supported_export_formats, thumbnail_url
       FROM products
       WHERE status = 'published'
       ORDER BY editable_in_studio DESC, id DESC
       LIMIT 150`
    )
    .all();

  const recentProjects = db
    .prepare(
      `SELECT dp.id, dp.title, dp.width, dp.height, dp.edit_count, dp.updated_at,
              u.full_name as user_name, u.email as user_email, p.title as product_title
       FROM design_projects dp
       JOIN users u ON u.id = dp.user_id
       LEFT JOIN products p ON p.id = dp.product_id
       ORDER BY dp.updated_at DESC
       LIMIT 40`
    )
    .all();

  const recentAiLogs = db
    .prepare(
      `SELECT ar.*, u.email as user_email
       FROM ai_processing_requests ar
       JOIN users u ON u.id = ar.user_id
       ORDER BY ar.created_at DESC
       LIMIT 50`
    )
    .all();

  const usersStudio = db
    .prepare(
      `SELECT id, full_name, email, role, ai_credits, studio_plan, studio_access
       FROM users ORDER BY id DESC LIMIT 60`
    )
    .all();

  res.json({
    metrics: {
      totalProjects,
      totalExports,
      totalAiRequests,
      activeProUsers,
      studioRevenue,
    },
    settings,
    templates,
    editableProducts,
    recentProjects,
    recentAiLogs,
    usersStudio,
  });
});

studioRouter.put('/admin/studio/settings', requireStudioAdmin, (req: AuthedRequest, res) => {
  const allowedKeys = new Set([
    'studio_enabled',
    'studio_free_editing_after_purchase',
    'studio_default_credits',
    'studio_pro_monthly_price',
    'studio_credits_pack_price',
    'studio_credits_pack_amount',
    'studio_highres_addon_price',
    'studio_ai_model',
    'studio_enabled_ai_tools_json',
    'studio_allowed_exports',
    'studio_max_storage_mb',
  ]);
  const upsert = db.prepare(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );
  for (const [k, v] of Object.entries(req.body || {})) {
    if (allowedKeys.has(k)) {
      upsert.run(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }
  recordAuditLog(req.user!.id, req.user!.email, 'STUDIO_SETTINGS_UPDATED', 'platform_settings', 'studio', 'Updated studio configuration');
  res.json({ ok: true });
});

studioRouter.post('/admin/studio/templates', requireStudioAdmin, (req: AuthedRequest, res) => {
  const name = String(req.body?.name || '').trim();
  const category = String(req.body?.category || 'Social Post').trim();
  const width = Math.max(200, Math.min(8000, Number(req.body?.width || 1080)));
  const height = Math.max(200, Math.min(8000, Number(req.body?.height || 1080)));
  const thumbnailUrl = String(req.body?.thumbnailUrl || '/assets/aistudio/brand_color_tem_81df09b8.webp').trim();
  const isPremium = req.body?.isPremium ? 1 : 0;
  const canvasJson =
    typeof req.body?.canvasJson === 'string' && req.body.canvasJson.trim()
      ? req.body.canvasJson
      : JSON.stringify({
          version: '6.0.0',
          background: '#FFFFFF',
          objects: [
            {
              type: 'Textbox',
              left: 80,
              top: Math.round(height * 0.35),
              width: Math.round(width * 0.8),
              text: name || 'Editable Template Title',
              fontSize: 64,
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: '800',
              fill: '#0F172A',
            },
          ],
        });

  if (name.length < 2) {
    res.status(400).json({ error: 'Template name is required.' });
    return;
  }
  const slug = `${sanitizeSlug(name)}-${Date.now().toString(36)}`;
  const result = db
    .prepare(
      `INSERT INTO studio_templates (name, slug, category, width, height, thumbnail_url, canvas_json, is_premium, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(name, slug, category, width, height, thumbnailUrl, canvasJson, isPremium);

  recordAuditLog(req.user!.id, req.user!.email, 'STUDIO_TEMPLATE_CREATED', 'studio_templates', Number(result.lastInsertRowid), name);
  const template = db.prepare('SELECT * FROM studio_templates WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ ok: true, template });
});

studioRouter.delete('/admin/studio/templates/:id', requireStudioAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM studio_templates WHERE id = ?').run(id);
  recordAuditLog(req.user!.id, req.user!.email, 'STUDIO_TEMPLATE_DELETED', 'studio_templates', id, '');
  res.json({ ok: true });
});

studioRouter.put('/admin/studio/products/:id', requireStudioAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const editable = req.body?.editableInStudio ? 1 : 0;
  const tier = String(req.body?.studioAccessTier || 'included');
  const formats = Array.isArray(req.body?.supportedExportFormats)
    ? JSON.stringify(req.body.supportedExportFormats)
    : undefined;

  if (formats) {
    db.prepare(
      `UPDATE products SET editable_in_studio = ?, studio_access_tier = ?, supported_export_formats = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(editable, tier, formats, id);
  } else {
    db.prepare(
      `UPDATE products SET editable_in_studio = ?, studio_access_tier = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(editable, tier, id);
  }
  recordAuditLog(req.user!.id, req.user!.email, 'STUDIO_PRODUCT_UPDATED', 'products', id, `editable=${editable}, tier=${tier}`);
  res.json({ ok: true });
});

studioRouter.put('/admin/studio/users/:id', requireStudioAdmin, (req: AuthedRequest, res) => {
  const userId = Number(req.params.id);
  const aiCredits = Math.max(0, Number(req.body?.aiCredits ?? 10));
  const studioPlan = req.body?.studioPlan === 'pro' ? 'pro' : 'free';
  const studioAccess = req.body?.studioAccess === false ? 0 : 1;
  db.prepare(
    'UPDATE users SET ai_credits = ?, studio_plan = ?, studio_access = ?, updated_at = datetime(\'now\') WHERE id = ?'
  ).run(aiCredits, studioPlan, studioAccess, userId);
  recordAuditLog(req.user!.id, req.user!.email, 'STUDIO_USER_UPDATED', 'users', userId, `credits=${aiCredits}, plan=${studioPlan}`);
  res.json({ ok: true });
});
