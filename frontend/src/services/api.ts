/**
 * Host-relative API client for Plug415.
 * Never hardcodes localhost so LAN devices (phones, tablets, laptops) communicate
 * seamlessly with the host server.
 */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    data = text ? { detail: text } : null;
  }

  if (!res.ok) {
    const errObj = data as { detail?: string | Array<{ msg?: string }> } | null;
    let msg = `Request failed (${res.status})`;
    if (errObj?.detail) {
      if (typeof errObj.detail === 'string') {
        msg = errObj.detail;
      } else if (Array.isArray(errObj.detail)) {
        msg = errObj.detail.map((d) => d.msg || JSON.stringify(d)).join('; ');
      }
    }
    throw new ApiError(msg, res.status);
  }

  return data as T;
}

export function formatNaira(kobo: number): string {
  const naira = (kobo || 0) / 100;
  return `₦${naira.toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-NG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function formatStatus(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
