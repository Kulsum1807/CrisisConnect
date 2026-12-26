import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useChat } from '../../hooks/useChat.js';
import { STATUSES } from '../../constants/statuses.js';
import { ROLES, ROLE_LABELS } from '../../constants/roles.js';
import Button from '../common/Button.jsx';
import { Send, MessageSquare, Lock, ArrowUpCircle, Clock } from 'lucide-react';

export const ChatPanel = ({ incidentId, incidentStatus }) => {
  const { user } = useAuth();
  const { messages, loading, loadingMore, hasMore, error, sendMessage, loadMore } = useChat(incidentId);

  const [inputText, setInputText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);

  const isClosed = [
    STATUSES.RESOLVED,
    STATUSES.CANCELLED,
    STATUSES.REJECTED,
  ].includes(incidentStatus);

  // Auto-scroll to bottom on new messages
  const scrollToBottom = (behavior = 'smooth') => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior });
    }
  };

  useEffect(() => {
    scrollToBottom('auto');
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || submitting || isClosed) return;

    setSubmitting(true);
    const textToSend = inputText.trim();
    setInputText('');

    try {
      await sendMessage(textToSend);
      scrollToBottom('smooth');
    } catch {
      setInputText(textToSend); // Restore if send failed
    } finally {
      setSubmitting(false);
    }
  };

  const formatMessageTime = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="bg-surface rounded-2xl border border-gray-200 shadow-sm flex flex-col h-[520px] overflow-hidden">
      {/* Chat Header */}
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-appText-primary font-display flex items-center gap-2">
              Incident Response Chat
              {isClosed && (
                <span className="text-[10px] font-semibold text-gray-500 bg-gray-200/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" /> Read-Only
                </span>
              )}
            </h3>
            <p className="text-[11px] text-appText-secondary">
              Secure coordination channel between citizen, responder, and dispatch.
            </p>
          </div>
        </div>
      </div>

      {/* Messages Thread Container */}
      <div
        ref={containerRef}
        className="flex-1 p-4 overflow-y-auto flex flex-col gap-3 bg-gray-50/20"
      >
        {/* Load More Button */}
        {hasMore && (
          <div className="text-center py-1">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="text-xs font-semibold text-primary hover:underline flex items-center justify-center gap-1 mx-auto disabled:opacity-50"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              {loadingMore ? 'Loading earlier messages...' : 'Load earlier messages'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-xs text-appText-secondary">
            Loading incident messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-appText-secondary">
            <MessageSquare className="w-8 h-8 text-gray-300 mb-2" />
            <span className="text-xs font-bold text-appText-primary">No messages yet</span>
            <span className="text-[11px] mt-1">
              Use this channel to coordinate location landmarks, patient condition, or scene hazards.
            </span>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn =
              msg.senderId === user?._id ||
              (typeof msg.senderId === 'object' && msg.senderId?._id === user?._id);

            return (
              <div
                key={msg._id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} max-w-[85%] ${
                  isOwn ? 'self-end' : 'self-start'
                }`}
              >
                {!isOwn && (
                  <div className="flex items-center gap-1.5 mb-1 text-[11px]">
                    <span className="font-bold text-appText-primary">{msg.senderName}</span>
                    {msg.senderRole && (
                      <span
                        className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded ${
                          msg.senderRole === ROLES.RESPONDER
                            ? 'bg-blue-100 text-blue-800'
                            : msg.senderRole === ROLES.ADMIN
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {ROLE_LABELS[msg.senderRole] || msg.senderRole}
                      </span>
                    )}
                  </div>
                )}

                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm break-words ${
                    isOwn
                      ? 'bg-primary text-white rounded-br-none'
                      : 'bg-white border border-gray-200 text-appText-primary rounded-bl-none'
                  }`}
                >
                  {msg.text}
                </div>

                <span className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 px-1">
                  <Clock className="w-2.5 h-2.5" />
                  {formatMessageTime(msg.createdAt)}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input / Composer Area */}
      <div className="p-3 border-t border-gray-100 bg-surface">
        {isClosed ? (
          <div className="p-3 rounded-xl bg-gray-100 text-center text-xs text-appText-secondary flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-gray-500" />
            <span>This emergency has closed. Communication is archived in read-only mode.</span>
          </div>
        ) : (
          <form onSubmit={handleSend} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value.slice(0, 500))}
                placeholder="Type emergency coordination message..."
                disabled={submitting}
                className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-appText-primary focus:outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!inputText.trim() || submitting}
                loading={submitting}
                className="h-10 px-4 rounded-xl flex items-center gap-1"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>
            <div className="flex justify-between items-center px-1 text-[10px] text-gray-400 font-mono">
              <span>Press Enter to send</span>
              <span>{inputText.length}/500</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ChatPanel;
