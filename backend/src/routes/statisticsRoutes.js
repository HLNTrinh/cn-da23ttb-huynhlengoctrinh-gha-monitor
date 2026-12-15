import { Router } from 'express';
import { exportOverview, getOverview, getRadar } from '../controllers/statisticsController.js';

const router = Router();
router.get('/radar', getRadar);
router.get('/export', exportOverview);
router.get('/', getOverview);
export default router;
