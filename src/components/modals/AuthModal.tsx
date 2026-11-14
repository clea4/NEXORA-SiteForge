/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react';
import { UserTier } from '../../types/schema.ts';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalInitialMode,
    login,
    register,
    forgotPassword,
    resetPassword,
    showToast
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(authModalInitialMode || 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [selectedTier, setSelectedTier] = useState<UserTier>('free');
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthModalOpen) {
      setMode(authModalInitialMode || 'login');
      setFormError(null);
      setFormSuccess(null);
    }
  }, [isAuthModalOpen, authModalInitialMode]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setIsLoading(true);

    try {
      if (mode === 'login') {
        const res = await login(email.trim(), password);
        if (res.success) {
          showToast(`Welcome back, ${res.user?.name || 'Customer'}!`, 'success');
          setIsAuthModalOpen(false);
        } else {
          setFormError(res.error || 'Invalid email or password.');
        }
      } else if (mode === 'register') {
        if (password.length < 6) {
          setFormError('Password must be at least 6 characters.');
          setIsLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setFormError('Passwords do not match.');
          setIsLoading(false);
          return;
        }

        const res = await register(name.trim(), email.trim(), password, selectedTier);
        if (res.success) {
          showToast(`Account created on ${selectedTier.toUpperCase()} tier!`, 'success');
          setIsAuthModalOpen(false);
        } else {
          setFormError(res.error || 'Failed to create account.');
        }
      } else if (mode === 'forgot') {
        const res = await forgotPassword(email.trim());
        if (res.success) {
          setFormSuccess('Password reset link generated. Check token below or enter new password.');
          if (res.resetToken) {
            setResetToken(res.resetToken);
            setMode('reset');
          }
        } else {
          setFormError(res.error || 'Unable to request password reset.');
        }
      } else if (mode === 'reset') {
        if (password.length < 6) {
          setFormError('New password must be at least 6 characters.');
          setIsLoading(false);
          return;
        }
        const res = await resetPassword(resetToken.trim(), password);
        if (res.success) {
          showToast('Password updated! You can now log in.', 'success');
          setMode('login');
          setPassword('');
        } else {
          setFormError(res.error || 'Failed to reset password. Token may be invalid or expired.');
        }
      }
    } catch (err: any) {
      setFormError(err.message || 'An unexpected authentication error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0B0F23] shadow-2xl">
        {/* Glow Header */}
        <div className="relative px-6 pt-6 pb-4 border-b border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#D4AF37] p-[1px]">
                <div className="w-full h-full bg-[#080B16] rounded-lg flex items-center justify-center text-[#D4AF37]">
                  <Sparkles className="w-4 h-4" />
                </div>
              </div>
              <div>
                <h2 className="text-base font-bold text-white tracking-tight font-display">
                  {mode === 'login' && 'Sign In to SiteForge™'}
                  {mode === 'register' && 'Create Your Account'}
                  {mode === 'forgot' && 'Reset Your Password'}
                  {mode === 'reset' && 'Set New Password'}
                </h2>
                <p className="text-[11px] text-slate-400">
                  Nexus Legacy Holdings LLC · Secure Access
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsAuthModalOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mode Switcher Tabs */}
          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 p-1 mt-4 rounded-xl bg-black/40 border border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setMode('login'); setFormError(null); setFormSuccess(null); }}
                className={`py-1.5 rounded-lg transition-colors ${mode === 'login' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setFormError(null); setFormSuccess(null); }}
                className={`py-1.5 rounded-lg transition-colors ${mode === 'register' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
              >
                Create Account
              </button>
            </div>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* Register: Name */}
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Alexandra Sterling"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white placeholder-slate-600 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {/* Email input for login, register, forgot */}
          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white placeholder-slate-600 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {/* Reset Token Input for reset mode */}
          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Reset Security Token</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={e => setResetToken(e.target.value)}
                  placeholder="rst_..."
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-xl bg-black/50 border border-white/15 text-[#F3E5AB] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {/* Password input for login, register, reset */}
          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setFormError(null); setFormSuccess(null); }}
                    className="text-[11px] text-[#D4AF37] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-9 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white placeholder-slate-600 focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Confirm Password for register mode */}
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Confirm Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white placeholder-slate-600 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {/* Plan Tier selection for register mode */}
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Select Starting Plan</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['free', 'starter', 'pro', 'business'] as UserTier[]).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTier(t)}
                    className={`py-1.5 px-2 rounded-lg text-center border text-[11px] font-semibold capitalize transition-all ${
                      selectedTier === t
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F3E5AB]'
                        : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 text-[10px] text-slate-500 font-mono">
                {selectedTier === 'free' && '• 3 sites limit · 5 AI credits/mo'}
                {selectedTier === 'starter' && '• 10 sites limit · 50 AI credits/mo'}
                {selectedTier === 'pro' && '• 25 sites limit · 150 AI credits/mo'}
                {selectedTier === 'business' && '• Unlimited sites · 500 AI credits/mo'}
              </div>
            </div>
          )}

          {/* Submit Action */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <span className="animate-pulse">Processing...</span>
            ) : (
              <>
                <span>
                  {mode === 'login' && 'Sign In to Workspace'}
                  {mode === 'register' && 'Create Account'}
                  {mode === 'forgot' && 'Send Reset Token'}
                  {mode === 'reset' && 'Confirm New Password'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          {/* Back to Login if in forgot/reset */}
          {(mode === 'forgot' || mode === 'reset') && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => { setMode('login'); setFormError(null); setFormSuccess(null); }}
                className="text-xs text-slate-400 hover:text-white underline"
              >
                ← Back to Sign In
              </button>
            </div>
          )}
        </form>

        {/* Verified Session Security Notice */}
        <div className="p-4 bg-black/50 border-t border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              Server-Verified Session Security
            </span>
            <span className="text-[10px] font-mono text-emerald-400">scrypt + 256-bit Token</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            New here? Switch to <button type="button" onClick={() => { setMode('register'); setFormError(null); }} className="text-[#D4AF37] font-semibold hover:underline">Create Account</button> to register a free or paid workspace with instant AI generation access.
          </p>
        </div>
      </div>
    </div>
  );
};
