import { expect, test, type Locator } from '@playwright/test'

async function expectTextContrast(locator: Locator) {
  const ratio = await locator.evaluate((element) => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    const luminance = (color: string) => {
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      const [red, green, blue] = Array.from(context.getImageData(0, 0, 1, 1).data, (channel) => {
        const srgb = channel / 255
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }

    let surface = element
    while (getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)' && surface.parentElement) {
      surface = surface.parentElement
    }
    const foreground = luminance(getComputedStyle(element).color)
    const background = luminance(getComputedStyle(surface).backgroundColor)
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
  })
  expect(ratio).toBeGreaterThanOrEqual(4.5)
}

test('the dark theme covers form states and route views with a light OS preference', async ({ page }, testInfo) => {
  if (testInfo.project.use.isMobile) await page.setViewportSize({ width: 320, height: 720 })
  await page.emulateMedia({ colorScheme: 'light' })
  let releaseResponse!: () => void
  const responseReady = new Promise<void>((resolve) => { releaseResponse = resolve })
  await page.route('**/shortlink', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    await responseReady
    await route.fulfill({ json: { short_code: 'Themed1', expired_at: '2030-01-01T00:00:00Z' } })
  })
  await page.route('**/shortlink/ThemeLoader', (route) => route.abort('aborted'))

  await page.goto('/')
  const root = page.locator('html')
  await expect(page.getByRole('combobox', { name: 'Theme' })).toHaveCount(0)
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expectTextContrast(page.getByRole('heading', { name: 'Shorten your link in seconds' }))
  const original = page.getByLabel('Original URL')
  const expiry = page.getByLabel('Expires in')
  await expect(expiry).toHaveCSS('color-scheme', 'dark')
  await expect(root).toHaveCSS('background-image', 'none')
  await expect(page.locator('form')).toHaveCSS('border-radius', '0px')
  await expect(original).toHaveCSS('border-radius', '0px')
  await expect(expiry).toHaveCSS('border-radius', '0px')
  await page.keyboard.press('Tab')
  await expect(original).toBeFocused()
  await expect(original).toHaveCSS('outline-style', 'solid')
  await expect(original).toHaveCSS('outline-width', '2px')
  await page.getByRole('button', { name: 'Advanced Options' }).click()
  await expect(page.getByLabel('Custom URL', { exact: true })).toHaveCSS('border-radius', '0px')
  await expectTextContrast(page.getByText('Up to 10 letters or numbers'))

  const submit = page.getByRole('button', { name: 'Shorten Now' })
  await expect(submit).toHaveCSS('border-radius', '0px')
  await expectTextContrast(submit)
  try {
    await original.fill('https://example.com')
    await submit.click()
    const pending = page.getByRole('button', { name: 'Shortening...' })
    await expect(pending).toBeDisabled()
    await expectTextContrast(pending)
  } finally {
    releaseResponse()
  }
  const result = page.getByRole('link', { name: /Themed1/ })
  await expect(result).toBeVisible()
  await expectTextContrast(result)
  const copy = page.getByRole('button', { name: 'Copy', exact: true })
  await expect(copy).toHaveCSS('border-radius', '0px')
  await expectTextContrast(copy)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.unroute('**/shortlink')
  await page.route('**/shortlink', (route) => route.abort('internetdisconnected'))
  await submit.click()
  const alert = page.getByRole('alert')
  await expect(alert).toBeVisible()
  await expectTextContrast(alert)
  await expect(submit).toBeEnabled()

  await page.goto('/ThemeLoader')
  await expect(page.getByRole('heading', { name: 'Opening your link' })).toBeVisible()
  await expect(page.locator('main section')).toHaveCSS('border-radius', '0px')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expectTextContrast(page.getByText('Loading your destination...'))
  await page.goto('/notfound')
  const notFound = page.getByRole('heading', { name: 'Link not found' })
  const createLink = page.getByRole('link', { name: 'Create a new link' })
  await expect(notFound).toBeVisible()
  await expect(page.locator('main section')).toHaveCSS('border-radius', '0px')
  await expect(createLink).toHaveCSS('border-radius', '0px')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expectTextContrast(notFound)
  await expectTextContrast(createLink)
})

test('dark mode applies before React starts even with a saved light preference', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => localStorage.setItem('iotalink.theme', 'light'))
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('#root')).toBeEmpty()
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
})
