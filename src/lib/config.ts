export function parseHttpUrl(value: string): string {
  const trimmed = value.trim()
  if (!/^https?:\/\//i.test(trimmed)) throw new Error('Enter an absolute HTTP(S) URL.')
  const url = new URL(trimmed)
  if (!url.hostname || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Enter an absolute HTTP(S) URL.')
  }
  return url.toString()
}

export function getApiBaseUrl(value: string | undefined): string {
  try {
    const url = new URL(parseHttpUrl(value ?? ''))
    if (/[?#]/.test(url.href) || url.username || url.password) throw new Error('Invalid API base URL')
    return url.toString().replace(/\/+$/, '')
  } catch {
    throw new Error('VITE_API_BASE_URL must be configured as an absolute HTTP(S) URL without credentials, query, or fragment.')
  }
}
