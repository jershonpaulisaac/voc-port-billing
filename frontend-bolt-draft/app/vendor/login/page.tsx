
'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authService } from '@/lib/api/services';

export default function VendorLoginPage() {
  const router = useRouter();
  const [companyCode, setCompanyCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!companyCode.trim() || !password) {
      setError('Enter your company code and password.');
      return;
    }

    setLoading(true);

    try {
      await authService.vendorLogin(companyCode.trim(), password);
      router.replace('/vendor/dashboard');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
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

        {/* Vendor Login Card */}
        <section
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          aria-labelledby="vendor-login-heading"
        >
          <div className="mb-6">
            <h1
              id="vendor-login-heading"
              className="text-xl font-semibold text-slate-900"
            >
              Vendor Sign In
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Use the company code and password issued for your vendor account.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="company-code">Company Code</Label>
              <Input
                id="company-code"
                autoComplete="username"
                placeholder="Enter company code"
                value={companyCode}
                onChange={(event) => setCompanyCode(event.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vendor-password">Password</Label>

              <div className="relative">
                <Input
                  id="vendor-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                  className="pr-11"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={loading}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-slate-500 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#16455a]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              {loading ? 'Signing in…' : 'Sign In to Vendor Portal'}
            </Button>
          </form>
        </section>

        <p className="mt-6 text-center text-xs text-slate-400">
          V.O. Chidambaranar Port Authority
        </p>
      </div>
    </main>
  );
}
