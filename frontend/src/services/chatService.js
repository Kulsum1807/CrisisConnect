import api from './api.js';

export const chatService = {
  async getMessages(incidentId, params = {}) {
    const res = await api.get(`/incidents/${incidentId}/messages`, { params });
    return res.data.data;
  },

  async sendMessage(incidentId, text) {
    const res = await api.post(`/incidents/${incidentId}/messages`, { text });
    return res.data.data.message;
  },
};

export default chatService;

