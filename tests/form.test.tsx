import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShortenerPage } from '../src/pages/home'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(Response.json({ short_code: 'Returned1' }))
  vi.stubGlobal('fetch', fetchMock)
})

function renderForm() {
  render(<ShortenerPage apiBaseUrl="https://api.test" />)
  fireEvent.change(screen.getByLabelText('Link to shorten'), { target: { value: 'https://example.com/path' } })
}

function expandAndFill(code: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Customize link' }))
  fireEvent.change(screen.getByLabelText('Custom URL'), { target: { value: code } })
}

describe('shortening form', () => {
  it('starts collapsed and toggles without submitting or hiding expiry', () => {
    renderForm()
    const toggle = screen.getByRole('button', { name: 'Customize link' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAccessibleDescription('Automatic code')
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
    const toggle = screen.getByRole('button', { name: 'Customize link' })
    fireEvent.click(toggle)
    expect(toggle).toHaveAccessibleDescription('/Ab12345678')
    expect(screen.getByLabelText('Custom URL')).toHaveValue(' Ab12345678 ')
    fireEvent.change(screen.getByLabelText('Expires in'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))
    await screen.findByRole('link', { name: /Returned1/ })
    expect(fetchMock).toHaveBeenCalledWith('https://api.test/shortlink', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ original_url: 'https://example.com/path', expiry_days: 30, custom_url: 'Ab12345678' }),
    }))
  })
  it.each(['', '   '])('omits blank custom code %j', async (value) => {
    renderForm()
    expandAndFill(value)
    fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ original_url: 'https://example.com/path', expiry_days: 10 })
    await screen.findByRole('link', { name: /Returned1/ })
  })
  it.each(['bad-code', '12345678901', 'SHORTLINK', 'NotFound'])('reopens hidden invalid code %s', async (value) => {
    renderForm()
    expandAndFill(value)
    fireEvent.click(screen.getByRole('button', { name: 'Customize link' }))
    fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))
    expect(screen.getByLabelText('Custom URL')).toBeVisible()
    expect(screen.getByLabelText('Custom URL')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Custom URL')).toHaveFocus()
    expect(screen.getByRole('alert')).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects non-HTTP original URLs before calling the API', () => {
    renderForm()
    const originalUrl = screen.getByLabelText('Link to shorten')
    expect(originalUrl).toHaveAttribute('placeholder', 'https://example.com')
    expect(originalUrl).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByText('Include https:// or http://.')).not.toBeInTheDocument()
    fireEvent.change(originalUrl, { target: { value: 'ftp://example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid URL.')
    expect(originalUrl).toHaveFocus()
    expect(originalUrl).toHaveAttribute('aria-invalid', 'true')
    expect(originalUrl).toHaveAccessibleDescription('Enter a valid URL.')
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.change(originalUrl, { target: { value: 'https://example.com' } })
    expect(originalUrl).toHaveAttribute('aria-invalid', 'false')
    expect(originalUrl).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('displays duplicate-code errors and re-enables submission', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: 'Custom URL already exists' }, { status: 409 }))
    renderForm()
    expandAndFill('Taken1')
    fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Custom URL already exists')
    expect(screen.getByRole('button', { name: 'Shorten link' })).toBeEnabled()
  })
  it('handles network failures', async () => {
    fetchMock.mockRejectedValue(new Error('Network unavailable'))
    renderForm()
    fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable')
  })

  it('lets users retry after a stalled request times out', async () => {
    vi.useFakeTimers()
    try {
      fetchMock.mockImplementationOnce((_url: string, { signal }: RequestInit) => new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
      }))
      renderForm()
      fireEvent.click(screen.getByRole('button', { name: 'Shorten link' }))

      expect(screen.getByRole('button', { name: 'Shortening…' })).toBeDisabled()
      await act(async () => { await vi.advanceTimersByTimeAsync(15_000) })

      expect(screen.getByRole('alert')).toHaveTextContent('The shortening service timed out. Try again.')
      expect(screen.getByRole('button', { name: 'Shorten link' })).toBeEnabled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows copy feedback only for the current result', async () => {
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const writeText = vi.fn().mockRejectedValueOnce(new Error('Clipboard unavailable')).mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

    try {
      renderForm()
      const submit = screen.getByRole('button', { name: 'Shorten link' })
      fireEvent.click(submit)
      const link = await screen.findByRole<HTMLAnchorElement>('link', { name: /Returned1/ })
      const copy = screen.getByRole('button', { name: 'Copy' })
      fireEvent.click(copy)
      expect(await screen.findByText('Could not copy. Open the link’s context menu and choose Copy link address.')).toBeVisible()
      expect(writeText).toHaveBeenCalledWith(link.href)

      fireEvent.click(copy)
      expect(await screen.findByText('Link copied.')).toBeVisible()
      fetchMock.mockResolvedValueOnce(Response.json({ short_code: 'Returned2' }))
      fireEvent.click(submit)
      expect(await screen.findByRole('link', { name: /Returned2/ })).toBeVisible()
      expect(screen.queryByText('Link copied.')).not.toBeInTheDocument()
    } finally {
      if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
      else Reflect.deleteProperty(navigator, 'clipboard')
    }
  })
})
