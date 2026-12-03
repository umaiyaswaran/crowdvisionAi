import { Router } from 'express';
import { getHeatmap, resetHeatmap } from '../controllers/heatmapController.ts';
import { requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/:cameraId', requireAuth, asyncHandler(getHeatmap));
router.delete('/:cameraId', requireAuth, asyncHandler(resetHeatmap));

export default router;
