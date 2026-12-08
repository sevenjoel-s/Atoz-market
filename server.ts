import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { db, initializeDatabase } from './server/db.ts';
import { adminRouter } from './server/routes/adminAndEmail.ts';
import { authRouter } from './server/routes/auth.ts';
import { marketplaceRouter } from './server/routes/marketplace.ts';
import { studioRouter } from './server/routes/studio.ts';
import { getAppBaseUrl } from './server/security.ts';
import { PREVIEW_STORAGE_DIR, STUDIO_PREVIEWS_DIR } from './server/seedFiles.ts';

initializeDatabase();

const app = express();
app.set('trust proxy', 1);

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Public preview storage only (NEVER serve /storage/private!)
app.use('/storage/previews', express.static(PREVIEW_STORAGE_DIR, { maxAge: '1h' }));
app.use('/storage/studio_previews', express.static(STUDIO_PREVIEWS_DIR, { maxAge: '1h' }));

// SEO: robots.txt & dynamic sitemap.xml
app.get('/robots.txt', (req, res) => {
  const baseUrl = getAppBaseUrl(req);
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = getAppBaseUrl(req);
  const products = db
    .prepare("SELECT slug, updated_at FROM products WHERE status = 'published'")
    .all() as Array<{ slug: string; updated_at: string }>;
  const categories = db.prepare('SELECT slug FROM categories').all() as Array<{ slug: string }>;
  const posts = db.prepare('SELECT slug, published_at FROM blog_posts').all() as Array<{
    slug: string;
    published_at: string;
  }>;

  const staticPaths = ['/', '/shop', '/categories', '/download', '/about', '/contact', '/faq', '/blog', '/sell'];
  const urls = [
    ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
    ...categories.map(
      (c) => `<url><loc>${baseUrl}/shop?category=${encodeURIComponent(c.slug)}</loc><changefreq>weekly</changefreq></url>`
    ),
    ...products.map(
      (p) =>
        `<url><loc>${baseUrl}/product/${encodeURIComponent(p.slug)}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`
    ),
    ...posts.map(
      (b) =>
        `<url><loc>${baseUrl}/blog/${encodeURIComponent(b.slug)}</loc><lastmod>${b.published_at.slice(0, 10)}</lastmod></url>`
    ),
  ];

  res
    .type('application/xml')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
});

// API Routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ATOZ Market API' });
});

app.use('/api/auth', authRouter);
app.use('/api', marketplaceRouter);
app.use('/api', studioRouter);
app.use('/api', adminRouter);

// Multer & API error handler
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    res.status(400).json({ error: message });
    return;
  }
  next();
});

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ATOZ Market server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
