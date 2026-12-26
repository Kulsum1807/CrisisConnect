import { useState, useEffect, useCallback } from 'react';
import { useSocket } from './useSocket.js';
import notificationService from '../services/notificationService.js';
import { getErrorMessage } from '../services/api.js';

export const useNotifications = (options = {}) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { socket } = useSocket();
  const unreadOnly = options.unreadOnly || false;

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await notificationService.getNotifications({
        unreadOnly,
        limit: options.limit || 30,
        page: options.page || 1,
      });
      setNotifications(data.items || []);
      setUnreadCount(data.unreadCount || 0);
      setTotal(data.total || 0);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, options.limit, options.page]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Listen for real-time notifications pushed to the user's private socket room
  useEffect(() => {
    if (!socket) return;

    const handleNotificationNew = (newNotif) => {
      setNotifications((prev) => {
        if (prev.some((n) => n._id === newNotif._id)) return prev;
        return [newNotif, ...prev];
      });
      setUnreadCount((prev) => prev + 1);
      setTotal((prev) => prev + 1);
    };

    socket.on('notification:new', handleNotificationNew);

    return () => {
      socket.off('notification:new', handleNotificationNew);
    };
  }, [socket]);

  const markAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return {
    notifications,
    unreadCount,
    total,
    loading,
    error,
    refresh: fetchNotifications,
    markAsRead,
    markAllAsRead,
  };
};

export default useNotifications;
