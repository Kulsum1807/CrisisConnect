import asyncHandler from '../utils/asyncHandler.js';
import { successResponse } from '../utils/apiResponse.js';
import * as chatService from '../services/chatService.js';

export const getMessages = asyncHandler(async (req, res) => {
  const result = await chatService.getIncidentMessages(
    req.params.id,
    req.user,
    req.query
  );
  return successResponse(res, 200, 'Incident messages retrieved', result);
});

export const sendMessage = asyncHandler(async (req, res) => {
  const message = await chatService.sendMessage({
    incidentId: req.params.id,
    user: req.user,
    text: req.body.text,
  });
  return successResponse(res, 201, 'Message sent successfully', { message });
});

export default {
  getMessages,
  sendMessage,
};

