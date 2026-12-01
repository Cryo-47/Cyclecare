/**
 * Resuelve la URL base del backend API.
 * - En despliegue full-stack (Cloud Run, Render, Railway, desarrollo local): usa mismo origen ('').
 * - En alojamiento estático (ej. GitHub Pages + PWABuilder APK) conectado a un backend remoto:
 *   usa VITE_API_BASE_URL (ej. https://tu-backend.onrender.com).
 */
export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim()
      : '';

  if (!rawBase) {
    return normalizedPath;
  }

  return `${rawBase.replace(/\/+$/, '')}${normalizedPath}`;
}

export async function fetchApiJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(buildApiUrl(path), init);
    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}
