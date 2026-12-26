import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import * as adminController from '../controllers/adminController.js';
import * as authController from '../controllers/authController.js';
import authLimiter from '../middleware/rateLimiter.js';
import validate from '../middleware/validate.js';
import { loginSchema } from '../validators/authValidator.js';

const router = express.Router();

// Public Admin Login endpoint (unauthenticated)
router.post('/login', authLimiter, validate(loginSchema), authController.adminLogin);

// All protected admin routes require authentication and ADMIN role
router.use(protect);
router.use(authorize(ROLES.ADMIN));

// Responders management
router.get('/responders', adminController.getResponders);
router.patch('/responders/:id/verify', adminController.verifyResponder);

// Dashboard overview & analytics
router.get('/dashboard', adminController.getDashboardStats);
router.get('/analytics', adminController.getAnalytics);

// User account management
router.get('/users', adminController.getUsers);
router.patch('/users/:id/status', adminController.updateUserStatus);

export default router;
