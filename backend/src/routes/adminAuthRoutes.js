import { Router } from 'express';
import adminMiddleware from '../middlewares/adminMiddleware.js';
import { changeAdminPassword, getAdminSession, loginAdmin, logoutAdmin } from '../controllers/adminAuthController.js';

const router = Router();
router.get('/me', getAdminSession);
router.post('/login', loginAdmin);
router.post('/logout', logoutAdmin);
router.post('/change-password', adminMiddleware, changeAdminPassword);
export default router;
