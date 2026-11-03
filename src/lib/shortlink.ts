import { parseHttpUrl } from './config'

export type CreateShortLinkRequest = {
  original_url: string
  custom_url?: string
  expiry_days: number
}

export function validateCustomCode(value: string): string {
  const code = value.trim()
  if (code && !/^[A-Za-z0-9]{1,10}$/.test(code)) return 'Custom URL must contain up to 10 letters or numbers.'
  if (['shortlink', 'notfound'].includes(code.toLowerCase())) return 'This custom URL is reserved. Choose another code.'
  return ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function readShortLinkResponse(response: Response, origin: string) {
  const contentType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  let payload: unknown
  try {
    payload = contentType === 'application/json' || contentType.endsWith('+json')
      ? await response.json()
      : await response.text()
  } catch {
    throw new Error('The shortening service returned an invalid response.')
  }
  if (!response.ok) {
    const detail = isRecord(payload) ? payload.error ?? payload.message : payload
    throw new Error(typeof detail === 'string' && detail.trim() && contentType !== 'text/html'
      ? detail : 'Unable to shorten the URL.')
  }
  if (typeof payload === 'string' && (!contentType || contentType === 'text/plain')) {
    try {
      return { url: parseHttpUrl(payload), expiredAt: '' }
    } catch { /* Report the same actionable error for all invalid success responses. */ }
  }
  if (isRecord(payload) && typeof payload.short_code === 'string' && payload.short_code.trim()
    && !['.', '..'].includes(payload.short_code)) {
    const expiredAt = typeof payload.expired_at === 'string' && Number.isFinite(Date.parse(payload.expired_at))
      ? payload.expired_at : ''
    return { url: `${origin}/${encodeURIComponent(payload.short_code)}`, expiredAt }
  }
  throw new Error('The shortening service returned an invalid response.')
}
