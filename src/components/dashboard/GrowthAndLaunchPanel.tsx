/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { AnalyticsSummary, WaitlistEntry, ReferralRecord } from '../../types/schema.ts';
import {
  BarChart3,
  Share2,
  ShieldCheck,
  Copy,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Globe,
  Server,
  Mail,
  Compass
} from 'lucide-react';

interface LaunchAuditResponse {
  timestamp: string;
  platform: string;
  owner: string;
  checks: Record<string, { status: string; detail: string }>;
  readyForSandboxPublicPreview: boolean;
  readyForLivePaidBilling: boolean;
}

export const GrowthAndLaunchPanel: React.FC = () => {
  const { currentUser, showToast, setIsOnboardingOpen } = useApp();

  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistEntry[]>([]);
  const [referralStats, setReferralStats] = useState<{
    referralCode: string;
    clicks: number;
    signups: number;
    rewardsActive: boolean;
    programStatusNote: string;
    records: ReferralRecord[];
  } | null>(null);
  const [audit, setAudit] = useState<LaunchAuditResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    const token = localStorage.getItem('nexora_session_token');
    if (!token) return;
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        'x-session-token': token
      };

      const isAdmin = currentUser?.role === 'admin';
      const [anRes, wlRes, refRes, audRes] = await Promise.all([
        fetch('/api/analytics/summary', { headers }),
        isAdmin ? fetch('/api/waitlist', { headers }) : Promise.resolve(null),
        fetch('/api/referrals/my-stats', { headers }),
        fetch('/api/launch-audit', { headers })
      ]);

      if (anRes && anRes.ok) {
        const anData = await anRes.json();
        setAnalytics(anData.summary);
      }
      if (wlRes && wlRes.ok) {
        const wlData = await wlRes.json();
        setWaitlistEntries(wlData.entries || []);
      }
      if (refRes && refRes.ok) {
        const refData = await refRes.json();
        setReferralStats(refData);
      }
      if (audRes && audRes.ok) {
        const audData = await audRes.json();
        setAudit(audData);
      }
    } catch (err) {
      console.error('Error loading Phase 5 telemetry:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopyReferralLink = () => {
    if (!referralStats) return;
    const url = `${window.location.origin}/?ref=${referralStats.referralCode}`;
    navigator.clipboard.writeText(url);
    showToast(`Copied referral link: ${url}`, 'success');
  };

  return (
    <div className="space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-[#101528] border border-white/10">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
            Phase 5 · Acquisition, Analytics & Launch Readiness
          </div>
          <h2 className="text-xl font-bold text-white font-display mt-0.5">
            First-Party Telemetry, Referrals & Deployment Audit
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Displays verified backend records only. Zero fabricated visitor counts or simulated revenue.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsOnboardingOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Compass className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Guided Onboarding</span>
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-xs font-semibold text-[#F3E5AB] flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Real Data</span>
          </button>
        </div>
      </div>

      {/* 1. Privacy-Conscious Analytics */}
      <div className="p-6 rounded-2xl bg-[#101528] border border-white/10 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
              Privacy-Conscious First-Party Analytics
            </h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Real Server Counters · No Third-Party Trackers
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Website Visitors', value: analytics?.websiteVisitors ?? 0 },
            { label: 'New Registrations', value: analytics?.newRegistrations ?? 0 },
            { label: 'Demo Usage', value: analytics?.demoUsage ?? 0 },
            { label: 'Site Generations', value: analytics?.websiteGenerations ?? 0 },
            { label: 'Pricing Visits', value: analytics?.pricingPageVisits ?? 0 },
            { label: 'Checkout Starts', value: analytics?.checkoutStarts ?? 0 },
            { label: 'Confirmed Paid Subs', value: analytics?.confirmedPaidSubscriptions ?? 0 }
          ].map((metric, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-black/40 border border-white/10 flex flex-col justify-between"
            >
              <span className="text-[11px] text-slate-400 leading-tight">{metric.label}</span>
              <span className="text-2xl font-extrabold text-white font-mono mt-2">
                {metric.value}
              </span>
            </div>
          ))}
        </div>

        {analytics && analytics.recentEvents.length > 0 && (
          <div className="pt-2">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              Recent Recorded Events (Latest {Math.min(6, analytics.recentEvents.length)})
            </div>
            <div className="space-y-1.5">
              {analytics.recentEvents.slice(0, 6).map(evt => (
                <div
                  key={evt.id}
                  className="px-3.5 py-2 rounded-lg bg-black/30 border border-white/5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#D4AF37]">{evt.eventType}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">{evt.path || '/'}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Referral Program & Email Waitlist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Referral Program */}
        <div className="p-6 rounded-2xl bg-[#101528] border border-white/10 space-y-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
              Referral Program Tracking
            </h3>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
            <strong>Rewards Status (Inactive):</strong>{' '}
            {referralStats?.programStatusNote ||
              'Referral codes and attribution tracking are prepared. Monetary rewards and discounts are inactive until owner approval.'}
          </div>

          <div className="p-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-4">
            <div>
              <div className="text-[11px] text-slate-400">Your Personal Referral Code</div>
              <div className="text-lg font-bold text-[#F3E5AB] font-mono mt-0.5">
                {referralStats?.referralCode || 'NX-LOADING'}
              </div>
            </div>
            <button
              onClick={handleCopyReferralLink}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Link</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-black/30 border border-white/10">
              <div className="text-[11px] text-slate-400">Tracked Referral Link Clicks</div>
              <div className="text-xl font-bold text-white font-mono mt-1">
                {referralStats?.clicks ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-black/30 border border-white/10">
              <div className="text-[11px] text-slate-400">Attributed Account Signups</div>
              <div className="text-xl font-bold text-white font-mono mt-1">
                {referralStats?.signups ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Verified Email Waitlist */}
        <div className="p-6 rounded-2xl bg-[#101528] border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
                Verified Email Waitlist ({waitlistEntries.length})
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Consent + Timestamp Stored</span>
          </div>

          {waitlistEntries.length === 0 ? (
            <div className="p-6 rounded-xl bg-black/30 border border-white/5 text-center text-xs text-slate-400">
              No waitlist signups recorded yet. Test the waitlist form on the Homepage or Audience Solutions pages.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {waitlistEntries.slice(0, 8).map(entry => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{entry.email}</div>
                    <div className="text-[11px] text-slate-400">
                      Segment: {entry.audienceSegment || 'General'} · Consent Verified
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400">
                    {new Date(entry.consentTimestamp).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Launch Readiness Audit & Deployment Guide */}
      <div className="p-6 rounded-2xl bg-[#101528] border border-white/10 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
              System Launch Readiness Audit & Deployment Guide
            </h3>
          </div>
          <div className="text-xs font-mono text-slate-400">
            <a href="/robots.txt" target="_blank" rel="noreferrer" className="hover:text-white underline mr-4">
              /robots.txt
            </a>
            <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:text-white underline">
              /sitemap.xml
            </a>
          </div>
        </div>

        {audit && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(audit.checks).map(([key, check]) => (
              <div
                key={key}
                className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white capitalize">
                    {key.replace(/([A-Z])/g, ' $1')}
                  </span>
                  {check.status === 'operational' ? (
                    <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Operational
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono text-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> {check.status}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{check.detail}</p>
              </div>
            ))}
          </div>
        )}

        {/* Deployment & Domain Configuration Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs text-slate-300">
          <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
            <div className="flex items-center gap-2 font-bold text-white">
              <Server className="w-4 h-4 text-[#D4AF37]" />
              <span>Production Hosting & Environment Variables</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Build with <code className="text-[#F3E5AB]">npm run build</code> and start the full-stack server on port 3000. Required environment variables for full production mode:
            </p>
            <ul className="space-y-1 font-mono text-[11px] text-slate-300 pt-1">
              <li>• GEMINI_API_KEY — Enables live Gemini website & image generation</li>
              <li>• APP_URL — Sets canonical domain for sitemap.xml & robots.txt</li>
              <li>• STRIPE_SECRET_KEY — Optional (leave blank to keep live billing off)</li>
              <li>• STRIPE_WEBHOOK_SECRET — Optional (verifies Stripe events)</li>
            </ul>
          </div>

          <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
            <div className="flex items-center gap-2 font-bold text-white">
              <Globe className="w-4 h-4 text-[#D4AF37]" />
              <span>Custom Domain & Pre-Launch Checklist</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Point your root <code>A</code> record or subdomain <code>CNAME</code> to your Cloud Run / Node host and provision TLS/SSL certificates.
            </p>
            <ul className="space-y-1 text-[11px] text-slate-300 pt-1">
              <li>✓ SEO Titles, Meta Descriptions, JSON-LD, /sitemap.xml & /robots.txt active</li>
              <li>✓ 6 Customer Audience Landing Pages & Guided Onboarding active</li>
              <li>✓ Live payments remain safely disabled until owner approval</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
