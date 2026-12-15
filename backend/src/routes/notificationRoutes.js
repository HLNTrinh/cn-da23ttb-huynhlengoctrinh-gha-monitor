import { Router } from 'express';
import {
  listNotifications,
  markNotificationRead
} from '../controllers/adminController.js';

const router = Router();

router.get('/', listNotifications);
router.post('/:id/read', markNotificationRead);

export default router;
