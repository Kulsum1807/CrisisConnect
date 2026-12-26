import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../constants/roles.js';
import { getErrorMessage } from '../../services/api.js';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import { ShieldCheck, Lock, Mail, AlertTriangle, ShieldAlert } from 'lucide-react';

export const AdminLoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const { adminLogin, user, isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // If already logged in as ADMIN, redirect straight to dashboard
  useEffect(() => {
    if (isAuthenticated && role === ROLES.ADMIN) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please provide administrative credentials.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const loggedUser = await adminLogin({ email, password });
      if (loggedUser?.role === ROLES.ADMIN) {
        const from = location.state?.from?.pathname || '/admin/dashboard';
        navigate(from, { replace: true });
      } else {
        setError('Access Denied: Administrative privileges required.');
      }
    } catch (err) {
      const message = getErrorMessage(err);
      if (err.response?.status === 403) {
        setError(
          'Access Denied: Administrative credentials required. Citizen and First Responder accounts cannot access the Command Center.'
        );
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-10 px-4">
      <div className="w-full max-w-md bg-surface p-7 sm:p-9 rounded-2xl border-2 border-slate-700/30 shadow-2xl relative overflow-hidden">
        {/* Subtle security accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-red-600" />

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center shadow-lg border border-slate-700 mb-3">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-slate-500 font-extrabold">
            CrisisConnect Security Gateway
          </span>
          <h2 className="text-2xl font-black text-appText-primary font-display mt-1">
            Command Center Login
          </h2>
          <p className="text-xs text-appText-secondary mt-1 max-w-xs">
            Restricted administrative terminal for emergency dispatchers and system controllers.
          </p>
        </div>

        {/* Security Warning Notice */}
        <div className="p-3 mb-5 rounded-lg bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Restricted Access:</strong> Unauthorized access attempts are actively logged with IP address and timestamp.
          </span>
        </div>

        {error && (
          <div className="p-3.5 mb-5 rounded-lg bg-red-50 border border-red-200 text-xs text-emergency font-medium flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-emergency shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Administrator Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@crisisconnect.org"
            required
            autoComplete="email"
          />

          <Input
            label="Master Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            required
            autoComplete="current-password"
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full mt-2 font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-md"
          >
            Authenticate & Enter
          </Button>
        </form>

        <div className="mt-7 pt-4 border-t border-gray-100 text-center">
          <span className="text-[11px] text-gray-400 font-mono">
            CrisisConnect EOC Terminal · v1.0
          </span>
        </div>
      </div>
    </div>
  );
};

export default AdminLoginPage;

