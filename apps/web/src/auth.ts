import { createContext, useContext } from 'react';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  role: string;
  lastLoginAt: string | null;
}

export type Permission = 'master:manage' | 'order:create' | 'order:operate' | 'stocktake:manage' | 'user:manage';

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  ADMIN: ['master:manage', 'order:create', 'order:operate', 'stocktake:manage', 'user:manage'],
  MANAGER: ['order:create', 'order:operate', 'stocktake:manage'],
  OPERATOR: ['order:operate'],
};

export const hasPermission = (role: string | undefined | null, permission: Permission): boolean =>
  Boolean(role && (ROLE_PERMISSIONS[role] ?? []).includes(permission));

export const AuthContext = createContext<{
  user: AuthUser | null;
  can: (permission: Permission) => boolean;
}>({ user: null, can: () => false });

export const useAuth = () => useContext(AuthContext);

const TOKEN_KEY = 'wms_token';
const USER_KEY = 'wms_user';

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);

export const getStoredUser = (): AuthUser | null => {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
};

export const setSession = (token: string, user: AuthUser): void => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearSession = (): void => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};
