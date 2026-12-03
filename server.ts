import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createApiApp, getAllowedOrigins } from './backend/app.ts';
import { connectDatabase } from './backend/config/db.ts';
import { env } from './backend/config/env.ts';
import { initSocketServer } from './backend/services/socketService.ts';

async function bootstrap() {
  if (!(await connectDatabase())) {
    throw new Error('MongoDB is required. Set MONGODB_URI and verify the database is reachable.');
  }

  const app = createApiApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer, getAllowedOrigins());

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production bundle not built');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`CrowdVision AI running at http://localhost:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
