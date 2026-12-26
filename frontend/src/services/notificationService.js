import api from './api.js';

export const notificationService = {
  async getNotifications(params = {}) {
    const res = await api.get('/notifications', { params });
    return res.data.data;
  },

  async markAsRead(id) {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data.data.notification;
  },

  async markAllAsRead() {
    const res = await api.patch('/notifications/read-all');
    return res.data.data;
  },
};

export default notificationService;

