/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { SUBSCRIPTION_TIERS } from '../../data/templates.ts';
import { Check, X, Shield, Sparkles, CreditCard, ArrowRight } from 'lucide-react';

export const PricingModal: React.FC = () => {
  const { isPricingModalOpen, setIsPricingModalOpen, currentUser, switchUser, showToast } = useApp();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isPricingModalOpen) return null;

  const currentTierId = currentUser?.tier || 'creator';

  const handleUpgradeTier = async (tierId: string) => {
    if (tierId === currentTierId) {
      showToast(`You are already subscribed to the ${tierId.toUpperCase()} tier`, 'info');
      return;
    }

    setIsProcessing(true);
    try {
      const token = localStorage.getItem('nexora_session_token');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-session-token'] = token;
      }

      if (tierId === 'free') {
        const res = await fetch('/api/subscription/upgrade', {
          method: 'POST',
          headers,
          body: JSON.stringify({ targetTier: 'free' })
        });
        const data = await res.json();
        if (res.ok) {
          showToast('Switched to Free plan (5 AI credits/mo limit).', 'info');
          if (currentUser) {
            await switchUser(currentUser.id);
          }
          setIsPricingModalOpen(false);
        } else {
          showToast(data.error || 'Could not switch plan', 'error');
        }
        return;
      }

      const res = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetTier: tierId, billingCycle })
      });
      const data = await res.json();

      if (res.ok && data.checkoutUrl) {
        showToast('Redirecting to Stripe Checkout...', 'info');
        window.location.href = data.checkoutUrl;
      } else {
        showToast(
          data.error ||
            'Stripe Checkout requires STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET on the server. Paid credits are only granted after verified webhook confirmation.',
          'info'
        );
      }
    } catch (err) {
      console.error('Upgrade error:', err);
      showToast('Error initiating Stripe Checkout session', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-[#0A0D1B] shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-8 py-6 border-b border-white/10 bg-[#080B16] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs uppercase tracking-wider font-mono text-[#D4AF37]">
                Nexora Entitlements & Tiers
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white font-display">
              Plans Built for Visionaries
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Transparent capacity, unlimited bandwidth, and continuous AI credits.
            </p>
          </div>

          <div className="flex items-center gap-4">
            {/* Billing cadence toggle */}
            <div className="p-1 rounded-xl bg-black/50 border border-white/10 flex items-center text-xs font-medium">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  billingCycle === 'monthly' ? 'bg-white/15 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                  billingCycle === 'annual' ? 'bg-[#D4AF37] text-slate-950 font-bold shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Annual <span className="text-[10px] bg-black/20 px-1 py-0.2 rounded font-mono">-20%</span>
              </button>
            </div>

            <button
              onClick={() => setIsPricingModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tiers Grid */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {SUBSCRIPTION_TIERS.map(tier => {
              const isCurrent = currentTierId === tier.id;
              const price = billingCycle === 'annual' ? tier.priceAnnual : tier.priceMonthly;

              return (
                <div
                  key={tier.id}
                  className={`p-6 rounded-2xl border flex flex-col justify-between transition-all relative ${
                    isCurrent
                      ? 'border-[#D4AF37] bg-[#D4AF37]/[0.06] shadow-lg'
                      : tier.badge
                      ? 'border-violet-500/40 bg-white/[0.02]'
                      : 'border-white/10 bg-white/[0.01]'
                  }`}
                >
                  {tier.badge && (
                    <span className="absolute -top-2.5 right-4 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-mono shadow">
                      {tier.badge}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-base font-bold text-white font-display">{tier.name}</h3>
                      {isCurrent && (
                        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="mt-4 mb-3 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-white tracking-tight font-mono">
                        ${price}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">/ mo</span>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed mb-6 min-h-[36px]">
                      {tier.description}
                    </p>

                    <div className="space-y-2.5 mb-6 text-xs text-slate-300">
                      {tier.features.map((feat, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                          <span className="leading-tight">{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => handleUpgradeTier(tier.id)}
                    disabled={isCurrent || isProcessing}
                    className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 ${
                      isCurrent
                        ? 'bg-white/10 text-slate-400 cursor-default'
                        : tier.id === 'agency' || tier.id === 'business'
                        ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 hover:brightness-110 shadow-md'
                        : 'bg-white/10 hover:bg-white/15 text-white'
                    }`}
                  >
                    {isCurrent ? (
                      'Current Plan'
                    ) : (
                      <>
                        <span>Select {tier.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Billing Architecture Notice as instructed in prompt */}
          <div className="mt-6 p-4 rounded-xl border border-white/10 bg-black/40 flex items-center gap-3 text-xs text-slate-400">
            <Shield className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <div>
              <span className="font-semibold text-slate-200">Sandbox Billing Architecture: </span>
              In accordance with security guidelines, real payment gateways (Stripe/Paddle) are held in staging until production keys are verified. No real charges occur in this sandbox environment.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
