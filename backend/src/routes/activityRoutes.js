import { Router } from 'express';
import { listAuditLogs } from '../controllers/adminController.js';

const router = Router();

router.get('/', listAuditLogs);

export default router;
