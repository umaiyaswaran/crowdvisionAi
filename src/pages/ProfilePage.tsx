import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Shield, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../services/api';
import type { User } from '../types';

export function ProfilePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [usersList, setUsersList] = useState<User[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    api
      .get('/auth/users')
      .then((res) => setUsersList(res.data.data || []))
      .catch(() => {});
  }, [isAdmin]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setMessage('Password updated securely.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(extractApiError(err, 'Failed to update password'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 items-center justify-center rounded-xl border border-slate-700 bg-[#00D4FF]/15 text-2xl font-semibold text-[#00D4FF]"
          >
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white">{user?.name}</h1>
            <p className="text-xs text-[#94A3B8]">
              {user?.email} · Role:{' '}
              <span className="font-semibold uppercase text-[#00D4FF]">
                {user?.role}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
          <Shield className="h-4 w-4 text-[#22C55E]" />
          <span>
            {isAdmin
              ? 'Full administrative access (Cameras, Settings, Users, Alerts)'
              : 'Operator access (Live Monitoring, Analytics, Acknowledge Alerts)'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="h-4 w-4 text-[#00D4FF]" />
            <h2 className="font-display text-base font-semibold text-white">
              Update Password
            </h2>
          </div>

          {message && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
              <span>{message}</span>
            </div>
          )}
          {error && (
            <div className="mb-3 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[#94A3B8] mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[#94A3B8] mb-1">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Change Password'}
            </button>
          </form>
        </div>

        {isAdmin && (
          <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="h-4 w-4 text-[#3B82F6]" />
              <h2 className="font-display text-base font-semibold text-white">
                Registered Operators &amp; Admins
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[#94A3B8]">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-medium text-white">{u.name}</td>
                      <td className="py-2.5 pr-3 text-[#94A3B8]">{u.email}</td>
                      <td className="py-2.5 font-mono uppercase text-[#00D4FF]">
                        {u.role}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
