import http from 'node:http';
import { createApiApp, getAllowedOrigins } from './app.ts';
import { connectDatabase } from './config/db.ts';
import { env } from './config/env.ts';
import { initSocketServer } from './services/socketService.ts';

async function startStandaloneBackend() {
  if (!(await connectDatabase())) {
    throw new Error('MongoDB is required. Set MONGODB_URI and verify the database is reachable.');
  }
  const app = createApiApp();
  const server = http.createServer(app);
  initSocketServer(server, getAllowedOrigins());

  const port = Number(process.env.PORT || 5000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`CrowdVision AI Backend listening on port ${port}`);
  });
}

startStandaloneBackend().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
