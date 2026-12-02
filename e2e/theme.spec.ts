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

for (const colorScheme of ['light', 'dark'] as const) {
  test(`${colorScheme} system theme covers form states and route views`, async ({ page }, testInfo) => {
    if (testInfo.project.use.isMobile) await page.setViewportSize({ width: 320, height: 720 })
    await page.emulateMedia({ colorScheme })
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
    await expect(root).toHaveCSS('color-scheme', colorScheme)
    await expectTextContrast(page.getByRole('heading', { name: 'Shorten your link in seconds' }))
    const original = page.getByLabel('Original URL')
    const expiry = page.getByLabel('Expires in')
    await expect(expiry).toHaveCSS('color-scheme', colorScheme)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('combobox', { name: 'Theme' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(original).toBeFocused()
    await expect(original).toHaveCSS('outline-style', 'solid')
    await expect(original).toHaveCSS('outline-width', '2px')
    await page.getByRole('button', { name: 'Advanced Options' }).click()
    await expectTextContrast(page.getByText('Up to 10 letters or numbers'))

    const submit = page.getByRole('button', { name: 'Shorten Now' })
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
    await expectTextContrast(page.getByRole('button', { name: 'Copy', exact: true }))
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
    await expect(root).toHaveCSS('color-scheme', colorScheme)
    await expectTextContrast(page.getByText('Loading your destination...'))
    await page.goto('/notfound')
    const notFound = page.getByRole('heading', { name: 'Link not found' })
    const createLink = page.getByRole('link', { name: 'Create a new link' })
    await expect(notFound).toBeVisible()
    await expectTextContrast(notFound)
    await expectTextContrast(createLink)

    const initialCanvas = await root.evaluate((element) => getComputedStyle(element).backgroundColor)
    const nextScheme = colorScheme === 'light' ? 'dark' : 'light'
    await page.emulateMedia({ colorScheme: nextScheme })
    await expect(root).toHaveCSS('color-scheme', nextScheme)
    await expect(root).not.toHaveCSS('background-color', initialCanvas)
    await expectTextContrast(createLink)
    await expectTextContrast(notFound)
  })
}

test('the theme selector persists overrides and applies them before React starts', async ({ page }, testInfo) => {
  if (testInfo.project.use.isMobile) await page.setViewportSize({ width: 320, height: 720 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const root = page.locator('html')
  const selector = page.getByRole('combobox', { name: 'Theme' })
  await expect(selector).toHaveValue('system')
  await expect(root).toHaveCSS('color-scheme', 'light')
  const lightCanvas = await root.evaluate((element) => getComputedStyle(element).backgroundColor)

  await page.keyboard.press('Tab')
  await expect(selector).toBeFocused()
  await expect(selector).toHaveCSS('outline-width', '2px')
  const target = await selector.boundingBox()
  expect(target?.width).toBeGreaterThanOrEqual(44)
  expect(target?.height).toBeGreaterThanOrEqual(44)
  await selector.selectOption('dark')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expect(root).not.toHaveCSS('background-color', lightCanvas)
  await expectTextContrast(selector)
  await page.reload()
  await expect(selector).toHaveValue('dark')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expect(page.getByLabel('Expires in')).toHaveCSS('color-scheme', 'dark')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await selector.selectOption('light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/notfound')
  await expect(selector).toHaveValue('light')
  await expect(root).toHaveCSS('color-scheme', 'light')
  await expect(root).toHaveCSS('background-color', lightCanvas)

  await selector.selectOption('system')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await page.reload()
  await expect(selector).toHaveValue('system')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveCSS('color-scheme', 'light')

  await selector.selectOption('dark')
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.reload()
  await expect(page.locator('#root')).toBeEmpty()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expect(root).not.toHaveCSS('background-color', lightCanvas)
})

test('theme selection still works when browser storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => { throw new DOMException('Storage unavailable', 'SecurityError') },
    })
  })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  const root = page.locator('html')
  const selector = page.getByRole('combobox', { name: 'Theme' })
  await expect(selector).toHaveValue('system')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await selector.selectOption('light')
  await expect(root).toHaveCSS('color-scheme', 'light')
  await page.reload()
  await expect(selector).toHaveValue('system')
  await expect(root).toHaveCSS('color-scheme', 'dark')
})
