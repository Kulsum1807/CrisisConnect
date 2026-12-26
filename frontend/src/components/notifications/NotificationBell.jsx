import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useNotifications } from '../../hooks/useNotifications.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import {
  Bell,
  CheckCheck,
  ShieldAlert,
  Radio,
  CheckCircle,
  Clock,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';

export const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications({ limit: 5 });
  const { role } = useAuth();
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getIncidentPath = (incidentId) => {
    if (!incidentId) return null;
    const id = typeof incidentId === 'object' ? incidentId._id : incidentId;
    if (role === ROLES.RESPONDER) return `/responder/incidents/${id}`;
    if (role === ROLES.ADMIN) return `/admin/incidents`;
    return `/user/incidents/${id}`;
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      await markAsRead(notif._id);
    }
    setIsOpen(false);
    const path = getIncidentPath(notif.relatedIncident);
    if (path) {
      navigate(path);
    } else {
      navigate('/notifications');
    }
  };

  const renderIcon = (type) => {
    switch (type) {
      case 'INCIDENT_NEW':
      case 'CRITICAL_UNASSIGNED':
        return <ShieldAlert className="w-4 h-4 text-emergency" />;
      case 'INCIDENT_ACCEPTED':
      case 'INCIDENT_ASSIGNED':
        return <Radio className="w-4 h-4 text-primary" />;
      case 'STATUS_CHANGED':
        return <Clock className="w-4 h-4 text-amber-600" />;
      case 'RESPONDER_VERIFIED':
        return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      default:
        return <Bell className="w-4 h-4 text-gray-500" />;
    }
  };

  const formatRelativeTime = (dateStr) => {
    if (!dateStr) return '';
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="touch-target p-2 text-appText-secondary hover:text-primary hover:bg-gray-100 rounded-lg transition-colors relative flex items-center justify-center"
        title="Notifications"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 bg-emergency text-white text-[10px] font-extrabold rounded-full flex items-center justify-center shadow-sm animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface rounded-2xl border border-gray-200 shadow-2xl z-50 overflow-hidden animate-fadeIn">
          {/* Header */}
          <div className="p-3.5 border-b border-gray-100 bg-gray-50/80 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-appText-primary font-display">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.2 rounded-full text-[10px] font-extrabold bg-red-100 text-emergency">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* List items */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-gray-100">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-appText-secondary text-xs flex flex-col items-center">
                <Bell className="w-8 h-8 text-gray-300 mb-2" />
                <span>You have no notifications yet.</span>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif._id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 flex items-start gap-3 hover:bg-gray-50 cursor-pointer transition-colors ${
                    !notif.isRead ? 'bg-blue-50/30' : ''
                  }`}
                >
                  <div className="p-2 rounded-xl bg-gray-100 mt-0.5 shrink-0">
                    {renderIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-appText-primary truncate">
                        {notif.title}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0">
                        {formatRelativeTime(notif.createdAt)}
                      </span>
                    </div>

                    <p className="text-[11px] text-appText-secondary line-clamp-2 mt-0.5 leading-snug">
                      {notif.message}
                    </p>

                    {notif.relatedIncident && (
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-primary">
                        <span>View Emergency</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </div>

                  {!notif.isRead && (
                    <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 border-t border-gray-100 bg-gray-50 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-primary hover:underline block py-1"
            >
              See all notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;

