import { Router } from 'express';
import {
  createCamera,
  deleteCamera,
  getCameras,
  getZones,
  removeZone,
  saveZone,
  updateCamera,
} from '../controllers/cameraController.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/cameras', requireAuth, asyncHandler(getCameras));
router.post('/cameras', requireAuth, requireAdmin, asyncHandler(createCamera));
router.put('/cameras/:id', requireAuth, requireAdmin, asyncHandler(updateCamera));
router.delete('/cameras/:id', requireAuth, requireAdmin, asyncHandler(deleteCamera));

router.get('/zones', requireAuth, asyncHandler(getZones));
router.post('/zones', requireAuth, requireAdmin, asyncHandler(saveZone));
router.delete('/zones/:id', requireAuth, requireAdmin, asyncHandler(removeZone));

export default router;
