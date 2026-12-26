import mongoose from 'mongoose';
import Message from '../models/Message.js';
import Incident from '../models/Incident.js';
import AppError from '../utils/AppError.js';
import { ROLES } from '../constants/roles.js';
import { STATUSES } from '../constants/statuses.js';
import { emitChatMessage } from '../sockets/realtimeEmitter.js';

/**
 * Chat Service
 * Manages incident-specific private messaging between caller, assigned responder, and dispatchers.
 */

/**
 * Retrieve messages for an incident with cursor pagination.
 * Ground rule: Outsiders get 404 (IDOR prevention) so incident existence is never leaked.
 *
 * @param {string} incidentId
 * @param {Object} user - Authenticated user
 * @param {Object} options - { before, limit }
 */
export const getIncidentMessages = async (incidentId, user, options = {}) => {
  if (!incidentId || !mongoose.Types.ObjectId.isValid(incidentId)) {
    throw new AppError('Invalid incident ID format', 400, 'INVALID_ID');
  }

  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  // Authorization check: creator, currently assigned responder, or ADMIN
  const isCreator = incident.createdBy?.toString() === user._id.toString();
  const isAssigned = incident.assignedResponder?.toString() === user._id.toString();
  const isAdmin = user.role === ROLES.ADMIN;

  if (!isCreator && !isAssigned && !isAdmin) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  const limit = Math.max(1, Math.min(100, Number(options.limit) || 50));
  const query = { incidentId };

  if (options.before) {
    if (mongoose.Types.ObjectId.isValid(options.before)) {
      query._id = { $lt: new mongoose.Types.ObjectId(options.before) };
    } else if (!isNaN(Date.parse(options.before))) {
      query.createdAt = { $lt: new Date(options.before) };
    }
  }

  // Fetch limit + 1 in reverse chronological order to detect if older messages exist
  const rawMessages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .populate('senderId', 'name role')
    .lean();

  const hasMore = rawMessages.length > limit;
  const paginated = hasMore ? rawMessages.slice(0, limit) : rawMessages;

  // Format and chronological ordering [oldest -> newest] for UI chat flow
  const messages = paginated.reverse().map((msg) => ({
    _id: msg._id,
    incidentId: msg.incidentId,
    senderId: msg.senderId?._id || msg.senderId,
    senderName: msg.senderId?.name || 'User',
    senderRole: msg.senderId?.role || ROLES.USER,
    text: msg.text,
    createdAt: msg.createdAt,
    readAt: msg.readAt,
  }));

  const nextCursor = hasMore && messages.length > 0 ? messages[0]._id : null;

  return {
    messages,
    hasMore,
    nextCursor,
  };
};

/**
 * Save and broadcast a new message within an incident chat room.
 * Enforces participant check, sender authenticity, text length, and closed incident rules.
 *
 * @param {Object} params
 * @param {string} params.incidentId
 * @param {Object} params.user - Authenticated user sending the message
 * @param {string} params.text - Message content (1 to 500 chars)
 */
export const sendMessage = async ({ incidentId, user, text }) => {
  if (!incidentId || !mongoose.Types.ObjectId.isValid(incidentId)) {
    throw new AppError('Invalid incident ID format', 400, 'INVALID_ID');
  }

  const trimmedText = typeof text === 'string' ? text.trim() : '';
  if (!trimmedText || trimmedText.length < 1 || trimmedText.length > 500) {
    throw new AppError('Message must be between 1 and 500 characters', 400, 'VALIDATION_ERROR');
  }

  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  // Authorization check: Only current participants or admins may send
  const isCreator = incident.createdBy?.toString() === user._id.toString();
  const isAssigned = incident.assignedResponder?.toString() === user._id.toString();
  const isAdmin = user.role === ROLES.ADMIN;

  if (!isCreator && !isAssigned && !isAdmin) {
    throw new AppError('You are not authorized to send messages for this incident', 403, 'FORBIDDEN');
  }

  // Closed incident check: No chat allowed once incident reaches terminal status
  const closedStatuses = [STATUSES.RESOLVED, STATUSES.CANCELLED, STATUSES.REJECTED];
  if (closedStatuses.includes(incident.status)) {
    throw new AppError(
      'Cannot send messages to a closed or resolved emergency',
      400,
      'INVALID_INCIDENT_STATE'
    );
  }

  // Sender identity is strictly derived from the authenticated user
  const message = await Message.create({
    incidentId: incident._id,
    senderId: user._id,
    text: trimmedText,
  });

  const formattedMessage = {
    _id: message._id,
    incidentId: incident._id,
    senderId: user._id,
    senderName: user.name || 'User',
    senderRole: user.role,
    text: trimmedText,
    createdAt: message.createdAt,
  };

  // Broadcast to incident room participants and admins
  emitChatMessage(incident._id, formattedMessage);

  return formattedMessage;
};

export default {
  getIncidentMessages,
  sendMessage,
};

