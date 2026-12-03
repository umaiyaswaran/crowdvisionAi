export function safeString(value: unknown, maxLen = 300): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, maxLen);
}

export function safeNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function hasNoSqlOperators(obj: unknown): boolean {
  if (obj === null || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) return obj.some(hasNoSqlOperators);
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    if (key.startsWith('$') || key.includes('.')) {
      return true;
    }
    if (hasNoSqlOperators(val)) return true;
  }
  return false;
}

/**
 * Redacts credentials (user:pass@) and sensitive query tokens from stream URLs
 * before returning camera records to frontend clients.
 */
export function maskStreamUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const hasCreds = Boolean(parsed.username || parsed.password);
    if (hasCreds) {
      parsed.username = '***';
      parsed.password = '***';
    }
    if (parsed.search) {
      parsed.search = '?redacted=1';
    }
    return parsed.toString();
  } catch {
    return trimmed.replace(/\/\/[^@/]+@/, '//***:***@');
  }
}

export function isAllowedStreamScheme(rawUrl: string): boolean {
  if (!rawUrl) return true;
  try {
    const parsed = new URL(rawUrl);
    return ['rtsp:', 'rtsps:', 'http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function toSafeCamera<T extends { streamConfiguration?: { streamUrl?: string; username?: string; password?: string; hasCredentials?: boolean } }>(
  camera: T
): T {
  const sc = camera.streamConfiguration || {};
  const maskedUrl = maskStreamUrl(sc.streamUrl);
  return {
    ...camera,
    streamConfiguration: {
      streamUrl: maskedUrl,
      hasCredentials: Boolean(sc.hasCredentials || sc.username || sc.password || (sc.streamUrl && sc.streamUrl.includes('@'))),
    },
  };
}
