import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { ensureSeeded } from './src/db/seed.ts';
import authRoutes from './src/routes/auth.ts';
import marketplaceRoutes from './src/routes/marketplace.ts';
import workflowRoutes from './src/routes/workflows.ts';
import commAdminRoutes from './src/routes/comm-and-admin.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Lazily ensure demo data is seeded on the first incoming API request (never at module load time)
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeeded();
      return next();
    } catch (err) {
      console.error('Database initialization error:', err);
      return res.status(503).json({ error: 'Database is warming up. Please retry in a moment.' });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'campus-freelance' });
  });

  app.use('/api', authRoutes);
  app.use('/api', marketplaceRoutes);
  app.use('/api', workflowRoutes);
  app.use('/api', commAdminRoutes);

  // Express error handler (catches multer file validation errors cleanly)
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err) {
      console.error('API error:', err.message || err);
      return res.status(400).json({ error: err.message || 'Invalid request.' });
    }
    return next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Freelance server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
