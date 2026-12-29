export type StaffProfile = {
  id: number;
  employee_code: string;
  full_name: string;
  username: string;
  roles: StaffRoleCode[];
  permissions: string[];
  assigned_units: {
    code: string;
    name: string;
  }[];
};

export type StaffRoleCode =
  | 'ADMIN'
  | 'DAK_STAFF'
  | 'DEPARTMENT_STAFF'
  | 'MANAGEMENT_VIEWER'
  | 'CASH_STAFF';

export type VendorProfile = {
  id: number;
  company_code: string;
  company_name: string;
  email: string | null;
};

export type AuthSession = {
  accessToken: string;
  accountType: 'staff' | 'vendor';
  profile: StaffProfile | VendorProfile;
};

const SESSION_KEY = 'voc_port_auth_session';

export function setSession(session: AuthSession): void {
  if (typeof window === 'undefined') return;

  window.sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify(session)
  );
}

export function getSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;

  const stored = window.sessionStorage.getItem(SESSION_KEY);

  if (!stored) return null;

  try {
    const session = JSON.parse(stored) as AuthSession;

    if (
      !session.accessToken ||
      !['staff', 'vendor'].includes(session.accountType) ||
      !session.profile
    ) {
      clearSession();
      return null;
    }

    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function getAccessToken(): string | null {
  return getSession()?.accessToken ?? null;
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;

  window.sessionStorage.removeItem(SESSION_KEY);
}
