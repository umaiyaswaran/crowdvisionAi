import { Router } from 'express';
import {
  detectBase64Frame,
  detectImage,
  detectVideo,
  getDetectionHistory,
  startDetectionSession,
  stopDetectionSession,
} from '../controllers/detectionController.ts';
import { requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import {
  uploadImageMiddleware,
  uploadVideoMiddleware,
} from '../middleware/upload.ts';

const router = Router();

router.post('/image', requireAuth, uploadImageMiddleware.single('image'), asyncHandler(detectImage));
router.post('/frame', requireAuth, asyncHandler(detectBase64Frame));
router.post('/video', requireAuth, uploadVideoMiddleware.single('video'), asyncHandler(detectVideo));
router.post('/start', requireAuth, asyncHandler(startDetectionSession));
router.post('/stop', requireAuth, asyncHandler(stopDetectionSession));
router.get('/history', requireAuth, asyncHandler(getDetectionHistory));

export default router;
