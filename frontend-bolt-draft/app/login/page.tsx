
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authService } from '@/lib/api/services';
import { DEMO_MODE } from '@/config/app';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';

export default function StaffLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Enter both username and password.');
      return;
    }

    setLoading(true);

    try {
      await authService.staffLogin(username, password);
      router.replace('/staff/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign-in failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-white px-4 py-12">

      {/* Back to Home */}
      <Link
        href="/"
        className="absolute left-4 top-5 inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-[#19364b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19364b] sm:left-8 sm:top-8"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>

      <div className="w-full max-w-md">

        {/* Centre-aligned VOC Port Logo */}
        <div className="mb-8 flex justify-center">
          <Image
            src="/images/logo.jpg"
            alt="V.O. Chidambaranar Port Authority"
            width={604}
            height={322}
            priority
            className="h-auto w-[190px] object-contain sm:w-[220px]"
          />
        </div>

        {/* Login Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-slate-900">
              Staff Sign In
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Use your port staff account credentials.
            </p>
          </div>

          {DEMO_MODE ? (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              Demo mode is active: any username and password will open the
              staff portal with sample data. No real credentials are verified.
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                autoComplete="username"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Sign In
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-sm text-slate-500">
              Are you a vendor?{' '}
              <Link
                href="/vendor/login"
                className="font-medium text-brand hover:text-brand-deep"
              >
                Sign in here
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          V.O. Chidambaranar Port Authority
        </p>
      </div>
    </main>
  );
}