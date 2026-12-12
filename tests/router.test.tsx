import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { AppRouter } from '../src/router'
import { replaceLocation } from '../src/lib/navigation'
import { ShortLinkLoader } from '../src/pages/redirect'

vi.mock('../src/lib/navigation', () => ({ replaceLocation: vi.fn() }))

beforeEach(() => { vi.mocked(replaceLocation).mockReset() })

function renderPath(path: string) {
  render(<StrictMode><MemoryRouter initialEntries={[path]}><AppRouter apiBaseUrl="https://api.test/v1" /></MemoryRouter></StrictMode>)
}

it.each(['/', '/shortlink'])('preserves the form route %s', (path) => {
  renderPath(path)
  expect(screen.getByRole('heading', { name: 'Shorten a link' })).toBeVisible()
})
it.each(['/notfound', '/unknown/nested'])('renders NotFound at %s', (path) => {
  renderPath(path)
  expect(screen.getByRole('heading', { name: 'Link not found' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Shorten a link' })).toHaveAttribute('href', '/')
})
it.each(['Ab%3F12', 'Ab%2F12'])('uses one encoded API destination for automatic and manual navigation (%s)', async (code) => {
  const targetUrl = `https://api.test/v1/shortlink/${code}`
  renderPath(`/${code}`)
  expect(screen.getByRole('status')).toHaveTextContent('If nothing happens, you can open the link manually.')
  expect(screen.getByRole('link', { name: 'Open link manually' })).toHaveAttribute('href', targetUrl)
  expect(screen.getByRole('link', { name: 'Shorten a link' })).toHaveAttribute('href', '/')
  await waitFor(() => expect(replaceLocation).toHaveBeenCalledExactlyOnceWith(targetUrl))
})

it('keeps recovery actions after a synchronous navigation failure', async () => {
  vi.mocked(replaceLocation).mockImplementation(() => { throw new Error('Navigation blocked') })
  renderPath('/Ab12')
  expect(await screen.findByRole('heading', { name: 'Link didn’t open' })).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent('The link didn’t open automatically. Try opening it manually.')
  expect(screen.queryByText('Navigation blocked')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open link manually' })).toHaveAttribute('href', 'https://api.test/v1/shortlink/Ab12')
  expect(screen.getByRole('link', { name: 'Shorten a link' })).toHaveAttribute('href', '/')
})

it.each(['/%2E', '/%2E%2E'])('does not navigate dot segments (%s)', (path) => {
  renderPath(path)
  expect(screen.getByRole('heading', { name: 'Link didn’t open' })).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Open link manually' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Shorten a link' })).toHaveAttribute('href', '/')
  expect(replaceLocation).not.toHaveBeenCalled()
})

it('offers home recovery immediately when no short code is present', () => {
  render(<MemoryRouter><ShortLinkLoader apiBaseUrl="https://api.test/v1" /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Link didn’t open' })).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent('This link looks incomplete.')
  expect(screen.queryByRole('link', { name: 'Open link manually' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Shorten a link' })).toHaveAttribute('href', '/')
})

it('clears failed redirect status when navigating between codes', async () => {
  vi.mocked(replaceLocation).mockImplementationOnce(() => { throw new Error('Navigation blocked') })
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/Original']}>
        <Link to="/Another">Another code</Link>
        <Link to="/Original">Original code</Link>
        <AppRouter apiBaseUrl="https://api.test/v1" />
      </MemoryRouter>
    </StrictMode>,
  )
  await screen.findByRole('heading', { name: 'Link didn’t open' })

  fireEvent.click(screen.getByRole('link', { name: 'Another code' }))
  await waitFor(() => expect(replaceLocation).toHaveBeenLastCalledWith('https://api.test/v1/shortlink/Another'))
  expect(screen.getByRole('heading', { name: 'Opening your link' })).toBeVisible()

  fireEvent.click(screen.getByRole('link', { name: 'Original code' }))
  await waitFor(() => expect(replaceLocation).toHaveBeenLastCalledWith('https://api.test/v1/shortlink/Original'))
  expect(screen.getByRole('heading', { name: 'Opening your link' })).toBeVisible()
})
