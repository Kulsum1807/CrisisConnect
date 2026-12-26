import express from 'express';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as notificationController from '../controllers/notificationController.js';
import { notificationQuerySchema } from '../validators/notificationValidator.js';

const router = express.Router();

// All notification endpoints require authentication
router.use(protect);

router.get(
  '/',
  validate(notificationQuerySchema, 'query'),
  notificationController.getNotifications
);

router.patch('/read-all', notificationController.markAllRead);

router.patch('/:id/read', notificationController.markRead);

export default router;

