'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Check, Zap, Crown, Sparkles } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';

const plans = [
  {
    name: 'Free',
    price: '$0',
    period: 'forever',
    tier: 'FREE',
    description: 'Perfect for trying out',
    icon: Sparkles,
    features: [
      '5 cover letters per month',
      'Role-based generation',
      'Basic templates',
      '30-day history',
      'Email support',
    ],
    cta: 'Current Plan',
    popular: false,
  },
  {
    name: 'Pro',
    price: '$9.99',
    period: 'per month',
    tier: 'PRO',
    description: 'Best for job seekers',
    icon: Zap,
    features: [
      '50 cover letters per month',
      'Role + JD-based generation',
      'Premium templates',
      'Full history',
      'Priority support',
      'Custom branding',
    ],
    cta: 'Upgrade to Pro',
    popular: true,
  },
  {
    name: 'Unlimited',
    price: '$29.99',
    period: 'per month',
    tier: 'UNLIMITED',
    description: 'For power users',
    icon: Crown,
    features: [
      'Unlimited cover letters',
      'All Pro features',
      'AI resume optimization',
      'Bulk generation',
      'API access',
      'Advanced analytics',
      'White-label options',
    ],
    cta: 'Go Unlimited',
    popular: false,
  },
];

export default function PricingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  const handleSubscribe = async (tier: string) => {
    if (status !== 'authenticated') {
      router.push('/login?redirect=/pricing');
      return;
    }

    if (tier === 'FREE') {
      return; // Already on free plan
    }

    setLoading(tier);

    try {
      const res = await fetch('/api/stripe/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });

      const data = await res.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        alert('Failed to create checkout session');
      }
    } catch (error) {
      console.error('Subscription error:', error);
      alert('Something went wrong');
    } finally {
      setLoading(null);
    }
  };

  return (
      <AppLayout>
    <div className="min-h-screen  py-16 px-4">
     

      {/* coomming soon
       */}
       <div className="max-w-2xl mx-auto text-center">
        <h2 className="text-3xl font-bold text-black mb-4">Pricing Coming Soon</h2>
        <p className="text-slate-400">
          We are working hard to bring you flexible pricing plans. Stay tuned!
        </p>
      </div>
    </div>
    </AppLayout>
  );
}

