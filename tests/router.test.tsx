import { StrictMode } from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { AppRouter } from '../src/router'
import { replaceLocation } from '../src/lib/navigation'

vi.mock('../src/lib/navigation', () => ({ replaceLocation: vi.fn() }))

beforeEach(() => { vi.mocked(replaceLocation).mockReset() })

function renderPath(path: string) {
  render(<StrictMode><MemoryRouter initialEntries={[path]}><AppRouter apiBaseUrl="https://api.test/v1" /></MemoryRouter></StrictMode>)
}

it.each(['/', '/shortlink'])('preserves the form route %s', (path) => {
  renderPath(path)
  expect(screen.getByRole('heading', { name: 'Shorten your link in seconds' })).toBeVisible()
})
it.each(['/notfound', '/unknown/nested'])('renders NotFound at %s', (path) => {
  renderPath(path)
  expect(screen.getByRole('heading', { name: 'Link not found' })).toBeVisible()
})
it('encodes the short-code segment and navigates to the API', () => {
  renderPath('/Ab%3F12')
  expect(replaceLocation).toHaveBeenCalledWith('https://api.test/v1/shortlink/Ab%3F12')
})
it('displays synchronous navigation errors under StrictMode', async () => {
  vi.mocked(replaceLocation).mockImplementation(() => { throw new Error('Navigation blocked') })
  renderPath('/Ab12')
  expect(await screen.findByText('Navigation blocked')).toBeVisible()
})
