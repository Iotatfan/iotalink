import { describe, expect, it } from 'vitest'
import { getApiBaseUrl, parseHttpUrl } from '../src/lib/config'
import { readShortLinkResponse, validateCustomCode } from '../src/lib/shortlink'

describe('configuration', () => {
  it.each([undefined, '', 'example.com', 'ftp://example.com', 'https://api.test?key=x', 'https://api.test/?', 'https://api.test/#', 'https://user:pass@api.test', 'https://api.test/#x'])('rejects invalid API URL %s', (value) => {
    expect(() => getApiBaseUrl(value)).toThrow('VITE_API_BASE_URL')
  })
  it('normalizes whitespace and trailing slashes while preserving a base path', () => {
    expect(getApiBaseUrl(' https://api.test/v1/// ')).toBe('https://api.test/v1')
  })
  it.each(['example.com', 'javascript:alert(1)', 'ftp://example.com', 'https://'])('rejects invalid original URL %s', (value) => {
    expect(() => parseHttpUrl(value)).toThrow()
  })
})

describe('custom codes', () => {
  it.each(['', '   ', 'Ab12', 'Ab12345678'])('accepts %s', (value) => {
    expect(validateCustomCode(value)).toBe('')
  })
  it.each(['Ab123456789', 'a-b', 'a_b', 'a/b', 'a b', 'á', '汉', 'SHORTLINK', 'NotFound'])('rejects %s', (value) => {
    expect(validateCustomCode(value)).not.toBe('')
  })
})

describe('API responses', () => {
  const origin = 'https://s.test'
  it('uses the API code and encodes it as one segment', async () => {
    const result = await readShortLinkResponse(Response.json({ short_code: 'a/b?#', expired_at: 'invalid' }), origin)
    expect(result).toEqual({ url: 'https://s.test/a%2Fb%3F%23', expiredAt: '' })
  })
  it('accepts valid expiration timestamps', async () => {
    expect((await readShortLinkResponse(Response.json({ short_code: 'Ab1', expired_at: '2027-01-01T00:00:00Z' }), origin)).expiredAt).toBe('2027-01-01T00:00:00Z')
  })
  it('accepts plain-text HTTP(S) links', async () => {
    expect((await readShortLinkResponse(new Response(' https://s.test/Ab1 ', { headers: { 'content-type': 'text/plain' } }), origin)).url).toBe('https://s.test/Ab1')
  })
  it.each([null, [], {}, { short_code: 12 }, { short_code: '' }, { short_code: ' ' }, { short_code: '..' }])('rejects malformed JSON %j', async (value) => {
    await expect(readShortLinkResponse(Response.json(value), origin)).rejects.toThrow('invalid response')
  })
  it.each([
    ['{broken', 'application/json'],
    ['<html>Oops</html>', 'text/html'],
    ['https://s.test/code', 'text/html'],
    ['javascript:alert(1)', 'text/plain'],
    ['https://s.test/code', 'application/json'],
  ])('rejects unsafe or malformed response %s', async (body, contentType) => {
    await expect(readShortLinkResponse(new Response(body, { headers: { 'content-type': contentType } }), origin)).rejects.toThrow('invalid response')
  })
  it.each(['error', 'message'])('preserves backend %s messages', async (key) => {
    await expect(readShortLinkResponse(Response.json({ [key]: 'Custom URL already exists' }, { status: 409 }), origin)).rejects.toThrow('Custom URL already exists')
  })
  it('preserves plain-text API errors', async () => {
    await expect(readShortLinkResponse(new Response('Validation failed', { status: 400 }), origin)).rejects.toThrow('Validation failed')
  })
})
