import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../hooks/useNotifications.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES } from '../constants/roles.js';
import Button from '../components/common/Button.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import {
  Bell,
  CheckCheck,
  ShieldAlert,
  Radio,
  Clock,
  ShieldCheck,
  Check,
  ExternalLink,
  Filter,
} from 'lucide-react';

export const NotificationsPage = () => {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { notifications, unreadCount, total, loading, markAsRead, markAllAsRead } =
    useNotifications({ unreadOnly, limit: 50 });
  const { role } = useAuth();
  const navigate = useNavigate();

  const getIncidentPath = (incidentId) => {
    if (!incidentId) return null;
    const id = typeof incidentId === 'object' ? incidentId._id : incidentId;
    if (role === ROLES.RESPONDER) return `/responder/incidents/${id}`;
    if (role === ROLES.ADMIN) return `/admin/incidents`;
    return `/user/incidents/${id}`;
  };

  const renderIcon = (type) => {
    switch (type) {
      case 'INCIDENT_NEW':
      case 'CRITICAL_UNASSIGNED':
        return <ShieldAlert className="w-5 h-5 text-emergency" />;
      case 'INCIDENT_ACCEPTED':
      case 'INCIDENT_ASSIGNED':
        return <Radio className="w-5 h-5 text-primary" />;
      case 'STATUS_CHANGED':
        return <Clock className="w-5 h-5 text-amber-600" />;
      case 'RESPONDER_VERIFIED':
        return <ShieldCheck className="w-5 h-5 text-emerald-600" />;
      default:
        return <Bell className="w-5 h-5 text-gray-500" />;
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-16 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-appText-primary font-display flex items-center gap-2.5">
            <Bell className="w-7 h-7 text-primary" />
            Notifications & Alerts
          </h1>
          <p className="text-xs sm:text-sm text-appText-secondary mt-1">
            Stay updated with real-time incident assignments, status changes, and emergency dispatches.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            className="text-xs font-bold self-start sm:self-auto flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-primary" />
            Mark all as read ({unreadCount})
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors touch-target ${
            !unreadOnly
              ? 'border-primary text-primary'
              : 'border-transparent text-appText-secondary hover:text-appText-primary'
          }`}
        >
          All Notifications ({total})
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors touch-target flex items-center gap-1.5 ${
            unreadOnly
              ? 'border-primary text-primary'
              : 'border-transparent text-appText-secondary hover:text-appText-primary'
          }`}
        >
          Unread Only
          {unreadCount > 0 && (
            <span className="px-2 py-0.2 rounded-full text-[10px] font-extrabold bg-red-100 text-emergency">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Notifications List */}
      <div className="bg-surface rounded-2xl border border-gray-200 shadow-sm overflow-hidden divide-y divide-gray-100">
        {loading ? (
          <div className="p-12 text-center text-xs text-appText-secondary">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
            message={
              unreadOnly
                ? 'All caught up! You have read all notifications.'
                : 'Emergency alerts and responder updates will appear here in real-time.'
            }
          />
        ) : (
          notifications.map((notif) => {
            const incidentPath = getIncidentPath(notif.relatedIncident);

            return (
              <div
                key={notif._id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors ${
                  !notif.isRead ? 'bg-blue-50/25' : 'hover:bg-gray-50/60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="p-2.5 rounded-xl bg-gray-100 border border-gray-200/60 shrink-0 mt-0.5">
                    {renderIcon(notif.type)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-appText-primary">
                        {notif.title}
                      </h4>
                      {!notif.isRead && (
                        <span className="px-2 py-0.2 rounded-full text-[10px] font-extrabold bg-primary/10 text-primary">
                          New
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-appText-secondary mt-1 leading-relaxed">
                      {notif.message}
                    </p>

                    <span className="text-[11px] text-gray-400 mt-1.5 block">
                      {new Date(notif.createdAt).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {!notif.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => markAsRead(notif._id)}
                      className="text-xs text-appText-secondary hover:text-primary flex items-center gap-1"
                      title="Mark as read"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark read
                    </Button>
                  )}

                  {incidentPath && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        if (!notif.isRead) markAsRead(notif._id);
                        navigate(incidentPath);
                      }}
                      className="text-xs font-bold flex items-center gap-1"
                    >
                      <span>View Emergency</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;

