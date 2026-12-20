import { clearSession, getToken } from './auth';

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (res.status === 401) {
    clearSession();
    window.dispatchEvent(new Event('wms:unauthorized'));
  }

  if (!res.ok) {
    let message = `请求失败 (${res.status})`;
    try {
      const body = await res.json();
      if (body?.message) {
        message = Array.isArray(body.message) ? body.message.join('; ') : String(body.message);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const fmtQty = (v: string | number | null | undefined): string => {
  if (v === null || v === undefined) return '0';
  const num = Number(v);
  if (Number.isNaN(num)) return String(v);
  return num.toFixed(4).replace(/\.?0+$/, '') || '0';
};
