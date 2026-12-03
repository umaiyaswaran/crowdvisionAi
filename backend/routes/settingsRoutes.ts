import { Router } from 'express';
import { fetchSettings, saveSettings } from '../controllers/settingsController.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/', requireAuth, asyncHandler(fetchSettings));
router.put('/', requireAuth, requireAdmin, asyncHandler(saveSettings));

export default router;
