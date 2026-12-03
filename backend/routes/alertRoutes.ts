import { Router } from 'express';
import {
  acknowledgeAlert,
  createAlert,
  deleteAlert,
  getAlerts,
  resolveAlert,
} from '../controllers/alertController.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/', requireAuth, asyncHandler(getAlerts));
router.post('/', requireAuth, asyncHandler(createAlert));
router.put('/:id/acknowledge', requireAuth, asyncHandler(acknowledgeAlert));
router.put('/:id/resolve', requireAuth, asyncHandler(resolveAlert));
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(deleteAlert));

export default router;
