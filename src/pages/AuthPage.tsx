import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export function AuthPage() {
  const { user, needsSetup, loadingBootstrap, login, register, bootstrapAdmin } = useAuth();
  const { systemHealth } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const initialMode =
    location.pathname === '/register'
      ? 'register'
      : location.pathname === '/forgot-password'
      ? 'forgot'
      : needsSetup
      ? 'setup'
      : 'login';

  const [mode, setMode] = useState<'login' | 'register' | 'setup' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!loadingBootstrap && needsSetup && location.pathname === '/login') {
      setMode('setup');
    }
  }, [loadingBootstrap, needsSetup, location.pathname]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setError('Enter the email address associated with your operator account.');
        return;
      }
      setInfoMessage(
        'Password recovery requires an administrator or signed-in Profile password update. Contact your workspace Admin to reset operator credentials.'
      );
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < (mode === 'login' ? 1 : 8)) {
      setError(
        mode === 'login'
          ? 'Enter your password.'
          : 'Password must be at least 8 characters long.'
      );
      return;
    }
    if ((mode === 'register' || mode === 'setup') && !name.trim()) {
      setError('Enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'setup') {
        await bootstrapAdmin(name.trim(), email.trim(), password);
      } else if (mode === 'register') {
        await register(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080F1C] text-white flex flex-col px-4 py-6 sm:px-6 lg:px-10">
      {/* Minimal Top Brand Bar */}
      <header className="flex w-full items-center justify-between">
        <BrandLogo size="large" />

        <div className="flex items-center gap-3">
          <div className="hidden text-xs text-[#94A3B8] sm:block">
            Backend: {systemHealth?.backend.status === 'online' ? 'Online' : 'Checking'} ·{' '}
            {systemHealth?.database.connected ? 'MongoDB Atlas' : 'MongoDB unavailable'}
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="grid w-full flex-1 grid-cols-1 items-start gap-8 py-8 sm:grid-cols-2 lg:items-center xl:gap-14">
        <motion.section
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35 }}
          whileHover={{ y: -2 }}
          className="relative hidden min-h-[520px] overflow-hidden rounded-[2rem] border border-slate-700/60 bg-gradient-to-br from-blue-500/10 via-violet-500/10 to-cyan-500/10 p-6 sm:flex sm:flex-col sm:justify-between lg:min-h-[620px] lg:p-12"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl"
          />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-3 py-1.5 text-xs font-semibold text-[#00D4FF]">
              <Activity className="h-3.5 w-3.5" />
              Crowd intelligence platform
            </div>
            <h2 className="mt-8 max-w-2xl font-display text-4xl font-bold leading-tight text-white lg:text-5xl">
              Every frame tells a story.
              <span className="mt-2 block bg-gradient-to-r from-blue-600 via-violet-500 to-cyan-500 bg-clip-text text-transparent">
                See it clearly.
              </span>
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] lg:text-lg">
              Bring cameras, person-level detections, and crowd trends together in one clear view.
            </p>
          </div>

          <div className="relative z-10 grid gap-3 lg:grid-cols-3">
            <motion.div
              whileHover={{ y: -4 }}
              className="rounded-2xl border border-slate-700/60 bg-[#101B2C] p-4"
            >
              <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500">
                <Camera className="h-4 w-4" />
              </span>
              <p className="text-sm font-semibold text-white">Live camera views</p>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">Monitor active feeds in one place.</p>
            </motion.div>
            <motion.div
              whileHover={{ y: -4 }}
              className="rounded-2xl border border-slate-700/60 bg-[#101B2C] p-4"
            >
              <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500">
                <Users className="h-4 w-4" />
              </span>
              <p className="text-sm font-semibold text-white">Person detection</p>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">Inspect individual detection boxes.</p>
            </motion.div>
            <motion.div
              whileHover={{ y: -4 }}
              className="rounded-2xl border border-slate-700/60 bg-[#101B2C] p-4"
            >
              <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <p className="text-sm font-semibold text-white">Safety insights</p>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">Review crowd activity and alerts.</p>
            </motion.div>
          </div>
        </motion.section>

        <motion.div
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          whileHover={{ y: -2 }}
          className="mx-auto w-full max-w-2xl rounded-[2rem] bg-[#142238] border border-slate-700/60 p-6 shadow-2xl sm:p-8 lg:p-10"
        >
          {needsSetup && (
            <div className="mb-5 rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/10 p-3.5 text-xs text-cyan-100">
              First-run setup detected: create the primary Administrator account to initialize CrowdVision AI.
            </div>
          )}

          <div className="flex items-center justify-between gap-2 mb-6">
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                {mode === 'setup'
                  ? 'Initialize Workspace Admin'
                  : mode === 'register'
                  ? 'Create Operator Account'
                  : mode === 'forgot'
                  ? 'Reset Access Credentials'
                  : 'Operator Sign In'}
              </h1>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {mode === 'setup'
                  ? 'No users exist yet. Set up your primary administrator credentials.'
                  : mode === 'register'
                  ? 'Register a new CrowdVision AI operator profile.'
                  : mode === 'forgot'
                  ? 'Recover access to your surveillance workspace.'
                  : 'Authenticate to access live feeds, analytics, and alert dispatch.'}
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#101B2C] p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode(needsSetup ? 'setup' : 'login');
                setError('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'login' || mode === 'setup'
                  ? 'bg-[#00D4FF] text-[#080F1C]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {needsSetup ? 'Admin Setup' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-[#00D4FF] text-[#080F1C]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444] mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 rounded-lg border border-[#00D4FF]/30 bg-[#00D4FF]/10 p-3 text-xs text-cyan-100">
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'register' || mode === 'setup') && (
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700/80 pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00D4FF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@facility.org"
                  className="w-full rounded-lg bg-[#101B2C] border border-slate-700/80 pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00D4FF] focus:outline-none"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#94A3B8]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                      }}
                      className="text-xs text-[#00D4FF] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700/80 pl-9 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00D4FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <motion.button
              type="submit"
              disabled={submitting || loadingBootstrap}
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              transition={{ duration: 0.15 }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2.5 text-sm font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-50"
            >
              {mode === 'forgot' ? (
                <>
                  <KeyRound className="h-4 w-4" />
                  <span>Request Reset Instructions</span>
                </>
              ) : (
                <>
                  <span>
                    {submitting
                      ? 'Authenticating...'
                      : mode === 'setup'
                      ? 'Create Admin & Enter Dashboard'
                      : mode === 'register'
                      ? 'Create Account'
                      : 'Sign In to Control Room'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </motion.button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setMode(needsSetup ? 'setup' : 'login');
                  setInfoMessage('');
                }}
                className="w-full text-center text-xs text-[#94A3B8] hover:text-white"
              >
                Return to sign in
              </button>
            )}
          </form>

          {!needsSetup && mode === 'login' && (
            <p className="mt-5 text-center text-xs text-[#94A3B8]">
              Need an operator account?{' '}
              <Link
                to="/register"
                onClick={() => setMode('register')}
                className="text-[#00D4FF] hover:underline"
              >
                Register here
              </Link>
            </p>
          )}
        </motion.div>
      </main>

      <footer className="w-full text-center text-xs text-slate-500">
        <span className="animated-brand-title font-semibold">CrowdVision AI</span>
        {' · Enterprise Public Safety &amp; Crowd Analytics Platform'}
      </footer>
    </div>
  );
}
