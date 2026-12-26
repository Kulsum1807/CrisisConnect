import asyncHandler from '../utils/asyncHandler.js';
import { successResponse } from '../utils/apiResponse.js';
import AppError from '../utils/AppError.js';
import * as notificationService from '../services/notificationService.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.getUserNotifications(
    req.user._id,
    req.query
  );
  return successResponse(res, 200, 'User notifications retrieved', result);
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(
    req.params.id,
    req.user._id
  );

  if (!notification) {
    throw new AppError('Notification not found', 404, 'NOT_FOUND');
  }

  return successResponse(res, 200, 'Notification marked as read', { notification });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllAsRead(req.user._id);
  return successResponse(res, 200, 'All notifications marked as read', {
    modifiedCount: result?.modifiedCount || 0,
  });
});

export default {
  getNotifications,
  markRead,
  markAllRead,
};

