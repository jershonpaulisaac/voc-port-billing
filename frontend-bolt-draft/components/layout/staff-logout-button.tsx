'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { clearSession } from '@/lib/auth/session';

export function StaffLogoutButton() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  function logout() {
    setLeaving(true);
    clearSession();
    router.replace('/login');
    router.refresh();
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={logout} disabled={leaving}>
      <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
      {leaving ? 'Signing out…' : 'Logout'}
    </Button>
  );
}
