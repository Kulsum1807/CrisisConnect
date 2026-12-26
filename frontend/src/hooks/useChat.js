import { useState, useEffect, useCallback, useRef } from 'react';
import { useSocket } from './useSocket.js';
import chatService from '../services/chatService.js';
import { getErrorMessage } from '../services/api.js';

export const useChat = (incidentId) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [error, setError] = useState(null);

  const { socket, isConnected } = useSocket();
  const incidentIdRef = useRef(incidentId);
  incidentIdRef.current = incidentId;

  // 1. Initial message load from REST API
  const fetchMessages = useCallback(async () => {
    if (!incidentId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await chatService.getMessages(incidentId, { limit: 50 });
      setMessages(data.messages || []);
      setHasMore(data.hasMore || false);
      setNextCursor(data.nextCursor || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // 2. Load older messages (cursor pagination)
  const loadMore = useCallback(async () => {
    if (!incidentId || !hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const data = await chatService.getMessages(incidentId, {
        before: nextCursor,
        limit: 30,
      });

      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m._id));
        const older = (data.messages || []).filter((m) => !existingIds.has(m._id));
        return [...older, ...prev];
      });

      setHasMore(data.hasMore || false);
      setNextCursor(data.nextCursor || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }, [incidentId, hasMore, loadingMore, nextCursor]);

  // 3. Socket event subscription & room management
  useEffect(() => {
    if (!socket || !incidentId) return;

    // Join incident room
    socket.emit('incident:join', { incidentId });

    // Handle incoming real-time chat messages
    const handleChatMessage = (newMessage) => {
      if (newMessage.incidentId === incidentIdRef.current) {
        setMessages((prev) => {
          // Idempotent append by unique _id
          if (prev.some((m) => m._id === newMessage._id)) {
            return prev;
          }
          return [...prev, newMessage];
        });
      }
    };

    socket.on('chat:message', handleChatMessage);

    return () => {
      socket.off('chat:message', handleChatMessage);
      socket.emit('incident:leave', { incidentId });
    };
  }, [socket, incidentId]);

  // 4. Send Message (with REST fallback)
  const sendMessage = useCallback(
    async (text) => {
      if (!incidentId || !text?.trim()) return;

      const trimmedText = text.trim();

      // If socket is connected, emit chat:send
      if (socket && isConnected) {
        socket.emit('chat:send', { incidentId, text: trimmedText });
      } else {
        // Fallback to HTTP REST
        const message = await chatService.sendMessage(incidentId, trimmedText);
        setMessages((prev) => {
          if (prev.some((m) => m._id === message._id)) return prev;
          return [...prev, message];
        });
      }
    },
    [incidentId, socket, isConnected]
  );

  return {
    messages,
    loading,
    loadingMore,
    hasMore,
    error,
    sendMessage,
    loadMore,
    refresh: fetchMessages,
  };
};

export default useChat;
