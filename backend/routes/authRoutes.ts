import { Router } from 'express';
import {
  bootstrapAdmin,
  changePassword,
  getBootstrapStatus,
  getProfile,
  listUsers,
  loginUser,
  registerUser,
} from '../controllers/authController.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { authRateLimiter } from '../middleware/rateLimiter.ts';

const router = Router();

router.get('/bootstrap-status', asyncHandler(getBootstrapStatus));
router.post('/bootstrap-admin', authRateLimiter, asyncHandler(bootstrapAdmin));
router.post('/register', authRateLimiter, asyncHandler(registerUser));
router.post('/login', authRateLimiter, asyncHandler(loginUser));
router.get('/profile', requireAuth, asyncHandler(getProfile));
router.post('/change-password', requireAuth, asyncHandler(changePassword));
router.get('/users', requireAuth, requireAdmin, asyncHandler(listUsers));

export default router;
