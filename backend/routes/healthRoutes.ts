import { Router } from 'express';
import {
  getAiHealth,
  getDatabaseHealth,
  getSystemHealth,
  retryDatabaseConnection,
} from '../controllers/healthController.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/', asyncHandler(getSystemHealth));
router.get('/database', asyncHandler(getDatabaseHealth));
router.post('/database/retry', asyncHandler(retryDatabaseConnection));
router.get('/ai', asyncHandler(getAiHealth));

export default router;
