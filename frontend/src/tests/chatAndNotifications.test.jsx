import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import ChatPanel from '../components/chat/ChatPanel.jsx';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import NotificationsPage from '../pages/NotificationsPage.jsx';
import * as chatHook from '../hooks/useChat.js';
import * as notifHook from '../hooks/useNotifications.js';
import * as authContext from '../context/AuthContext.jsx';
import { STATUSES } from '../constants/statuses.js';
import { ROLES } from '../constants/roles.js';

describe('Frontend Phase 10: Chat & Notifications Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: { _id: 'user_1', name: 'Alice Citizen', role: ROLES.USER },
      role: ROLES.USER,
      isAuthenticated: true,
    });
  });

  describe('ChatPanel Component', () => {
    it('renders empty state when there are no messages', () => {
      vi.spyOn(chatHook, 'useChat').mockReturnValue({
        messages: [],
        loading: false,
        loadingMore: false,
        hasMore: false,
        error: null,
        sendMessage: vi.fn(),
        loadMore: vi.fn(),
      });

      render(
        <BrowserRouter>
          <ChatPanel incidentId="inc_1" incidentStatus={STATUSES.ACCEPTED} />
        </BrowserRouter>
      );

      expect(screen.getByText('Incident Response Chat')).toBeInTheDocument();
      expect(screen.getByText('No messages yet')).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText('Type emergency coordination message...')
      ).toBeInTheDocument();
    });

    it('renders message thread with sender name, text, and role badge', () => {
      vi.spyOn(chatHook, 'useChat').mockReturnValue({
        messages: [
          {
            _id: 'msg_1',
            incidentId: 'inc_1',
            senderId: 'resp_1',
            senderName: 'Bob Responder',
            senderRole: ROLES.RESPONDER,
            text: 'I am 2 minutes away from the scene.',
            createdAt: new Date().toISOString(),
          },
          {
            _id: 'msg_2',
            incidentId: 'inc_1',
            senderId: 'user_1',
            senderName: 'Alice Citizen',
            senderRole: ROLES.USER,
            text: 'Thank you! Front door is unlocked.',
            createdAt: new Date().toISOString(),
          },
        ],
        loading: false,
        loadingMore: false,
        hasMore: false,
        error: null,
        sendMessage: vi.fn(),
        loadMore: vi.fn(),
      });

      render(
        <BrowserRouter>
          <ChatPanel incidentId="inc_1" incidentStatus={STATUSES.IN_PROGRESS} />
        </BrowserRouter>
      );

      expect(screen.getByText('Bob Responder')).toBeInTheDocument();
      expect(screen.getByText('I am 2 minutes away from the scene.')).toBeInTheDocument();
      expect(screen.getByText('Thank you! Front door is unlocked.')).toBeInTheDocument();
    });

    it('disables input when incident is RESOLVED or closed', () => {
      vi.spyOn(chatHook, 'useChat').mockReturnValue({
        messages: [],
        loading: false,
        loadingMore: false,
        hasMore: false,
        error: null,
        sendMessage: vi.fn(),
        loadMore: vi.fn(),
      });

      render(
        <BrowserRouter>
          <ChatPanel incidentId="inc_1" incidentStatus={STATUSES.RESOLVED} />
        </BrowserRouter>
      );

      expect(screen.getAllByText(/read-only/i).length).toBeGreaterThan(0);
      expect(
        screen.getByText(/This emergency has closed/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByPlaceholderText('Type emergency coordination message...')
      ).not.toBeInTheDocument();
    });

    it('submits message when form is sent', async () => {
      const mockSendMessage = vi.fn().mockResolvedValue({});
      vi.spyOn(chatHook, 'useChat').mockReturnValue({
        messages: [],
        loading: false,
        loadingMore: false,
        hasMore: false,
        error: null,
        sendMessage: mockSendMessage,
        loadMore: vi.fn(),
      });

      render(
        <BrowserRouter>
          <ChatPanel incidentId="inc_1" incidentStatus={STATUSES.ACCEPTED} />
        </BrowserRouter>
      );

      const input = screen.getByPlaceholderText('Type emergency coordination message...');
      fireEvent.change(input, { target: { value: 'Patient is stable.' } });
      expect(screen.getByText('18/500')).toBeInTheDocument();

      const sendBtn = screen.getByRole('button', { name: /send/i });
      fireEvent.click(sendBtn);

      await waitFor(() => {
        expect(mockSendMessage).toHaveBeenCalledWith('Patient is stable.');
      });
    });
  });

  describe('NotificationBell Component', () => {
    it('renders bell trigger and displays unread badge counter', () => {
      vi.spyOn(notifHook, 'useNotifications').mockReturnValue({
        notifications: [
          {
            _id: 'n_1',
            type: 'INCIDENT_ACCEPTED',
            title: 'Responder En Route',
            message: 'Bob accepted your request.',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ],
        unreadCount: 1,
        total: 1,
        loading: false,
        markAsRead: vi.fn(),
        markAllAsRead: vi.fn(),
      });

      render(
        <BrowserRouter>
          <NotificationBell />
        </BrowserRouter>
      );

      expect(screen.getByText('1')).toBeInTheDocument();
    });

    it('opens dropdown when bell icon is clicked', () => {
      vi.spyOn(notifHook, 'useNotifications').mockReturnValue({
        notifications: [
          {
            _id: 'n_1',
            type: 'INCIDENT_ACCEPTED',
            title: 'Responder En Route',
            message: 'Bob accepted your request.',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ],
        unreadCount: 1,
        total: 1,
        loading: false,
        markAsRead: vi.fn(),
        markAllAsRead: vi.fn(),
      });

      render(
        <BrowserRouter>
          <NotificationBell />
        </BrowserRouter>
      );

      const bellBtn = screen.getByRole('button', { name: /view notifications/i });
      fireEvent.click(bellBtn);

      expect(screen.getByText('Notifications')).toBeInTheDocument();
      expect(screen.getByText('Responder En Route')).toBeInTheDocument();
      expect(screen.getByText('Bob accepted your request.')).toBeInTheDocument();
      expect(screen.getByText('See all notifications →')).toBeInTheDocument();
    });
  });

  describe('NotificationsPage Component', () => {
    it('renders notifications list and allows marking all as read', async () => {
      const mockMarkAll = vi.fn().mockResolvedValue({});
      vi.spyOn(notifHook, 'useNotifications').mockReturnValue({
        notifications: [
          {
            _id: 'n_1',
            type: 'STATUS_CHANGED',
            title: 'Status: In Progress',
            message: 'Responder arrived at location.',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ],
        unreadCount: 1,
        total: 1,
        loading: false,
        markAsRead: vi.fn(),
        markAllAsRead: mockMarkAll,
      });

      render(
        <BrowserRouter>
          <NotificationsPage />
        </BrowserRouter>
      );

      expect(screen.getByText('Notifications & Alerts')).toBeInTheDocument();
      expect(screen.getByText('Status: In Progress')).toBeInTheDocument();
      expect(screen.getByText('Responder arrived at location.')).toBeInTheDocument();

      const markAllBtn = screen.getByText(/mark all as read/i);
      fireEvent.click(markAllBtn);

      expect(mockMarkAll).toHaveBeenCalled();
    });
  });
});
