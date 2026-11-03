import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShortenerPage } from '../src/pages/home'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(Response.json({ short_code: 'Returned1' }))
  vi.stubGlobal('fetch', fetchMock)
})

function renderForm() {
  render(<ShortenerPage apiBaseUrl="https://api.test" />)
  fireEvent.change(screen.getByLabelText('Original URL'), { target: { value: 'https://example.com/path' } })
}

function expandAndFill(code: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Advanced Options' }))
  fireEvent.change(screen.getByLabelText('Custom URL'), { target: { value: code } })
}

describe('shortening form', () => {
  it('starts collapsed and toggles without submitting or hiding expiry', () => {
    renderForm()
    const toggle = screen.getByRole('button', { name: 'Advanced Options' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByLabelText('Custom URL')).not.toBeVisible()
    expect(screen.getByLabelText('Expires in')).toBeVisible()
    fireEvent.click(toggle)
    expect(screen.getByLabelText('Custom URL')).toBeVisible()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('preserves a trimmed mixed-case code while collapsed and uses the API result', async () => {
    renderForm()
    expandAndFill(' Ab12345678 ')
    fireEvent.click(screen.getByRole('button', { name: 'Advanced Options' }))
    expect(screen.getByLabelText('Custom URL')).toHaveValue(' Ab12345678 ')
    fireEvent.change(screen.getByLabelText('Expires in'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Shorten Now' }))
    await screen.findByRole('link', { name: /Returned1/ })
    expect(fetchMock).toHaveBeenCalledWith('https://api.test/shortlink', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ original_url: 'https://example.com/path', expiry_days: 30, custom_url: 'Ab12345678' }),
    }))
  })
  it.each(['', '   '])('omits blank custom code %j', async (value) => {
    renderForm()
    expandAndFill(value)
    fireEvent.click(screen.getByRole('button', { name: 'Shorten Now' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ original_url: 'https://example.com/path', expiry_days: 10 })
    await screen.findByRole('link', { name: /Returned1/ })
  })
  it.each(['bad-code', '12345678901', 'SHORTLINK', 'NotFound'])('reopens hidden invalid code %s', async (value) => {
    renderForm()
    expandAndFill(value)
    fireEvent.click(screen.getByRole('button', { name: 'Advanced Options' }))
    fireEvent.click(screen.getByRole('button', { name: 'Shorten Now' }))
    expect(screen.getByLabelText('Custom URL')).toBeVisible()
    expect(screen.getByLabelText('Custom URL')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects non-HTTP original URLs before calling the API', () => {
    renderForm()
    fireEvent.change(screen.getByLabelText('Original URL'), { target: { value: 'ftp://example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Shorten Now' }))
    expect(screen.getByRole('alert')).toHaveTextContent('absolute HTTP(S)')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('displays duplicate-code errors and re-enables submission', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: 'Custom URL already exists' }, { status: 409 }))
    renderForm()
    expandAndFill('Taken1')
    fireEvent.click(screen.getByRole('button', { name: 'Shorten Now' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Custom URL already exists')
    expect(screen.getByRole('button', { name: 'Shorten Now' })).toBeEnabled()
  })
  it('handles network failures', async () => {
    fetchMock.mockRejectedValue(new Error('Network unavailable'))
    renderForm()
    fireEvent.click(screen.getByRole('button', { name: 'Shorten Now' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable')
  })
})
