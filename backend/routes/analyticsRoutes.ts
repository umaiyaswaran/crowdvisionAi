import { Router } from 'express';
import {
  getDailyAnalytics,
  getHourlyAnalytics,
  getMonthlyAnalytics,
  getOverviewAnalytics,
  getWeeklyAnalytics,
} from '../controllers/analyticsController.ts';
import { requireAuth } from '../middleware/auth.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

const router = Router();

router.get('/overview', requireAuth, asyncHandler(getOverviewAnalytics));
router.get('/hourly', requireAuth, asyncHandler(getHourlyAnalytics));
router.get('/daily', requireAuth, asyncHandler(getDailyAnalytics));
router.get('/weekly', requireAuth, asyncHandler(getWeeklyAnalytics));
router.get('/monthly', requireAuth, asyncHandler(getMonthlyAnalytics));

export default router;
