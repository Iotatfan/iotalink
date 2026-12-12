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
  await expectTextContrast(page.getByRole('heading', { name: 'Shorten a link' }))
  const original = page.getByLabel('Link to shorten')
  const expiry = page.getByLabel('Expires in')
  const customize = page.getByRole('button', { name: 'Customize link' })
  const submit = page.getByRole('button', { name: 'Shorten link' })
  await expect(expiry).toHaveCSS('color-scheme', 'dark')
  await expect(root).toHaveCSS('background-image', 'none')
  await expect(page.locator('form')).toHaveCSS('border-radius', '0px')
  await expect(original).toHaveCSS('border-radius', '0px')
  await expect(expiry).toHaveCSS('border-radius', '0px')
  const idleBorder = await original.evaluate((element) => getComputedStyle(element).borderColor)
  await page.keyboard.press('Tab')
  await expect(original).toBeFocused()
  await expect(original).toHaveCSS('outline-style', 'none')
  await expect(original).toHaveCSS('box-shadow', /\binset\b/)
  await expect(original).not.toHaveCSS('border-color', idleBorder)
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  await expect(original).toHaveCSS('outline-style', 'solid')
  await expect(original).toHaveCSS('outline-offset', '-2px')
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' })

  const customizeTop = await customize.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Enter a valid URL.')
  await expect(original).toBeFocused()
  expect(await customize.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)).toBe(customizeTop)
  await original.fill('https://example.com')
  await expect(page.getByRole('alert')).toHaveCount(0)

  if (testInfo.project.use.hasTouch) await customize.tap()
  else await customize.click()
  await expect(customize).toHaveCSS('outline-style', 'none')
  await expect(customize).toHaveCSS('box-shadow', 'none')
  await expect(page.getByLabel('Custom URL', { exact: true })).toHaveCSS('border-radius', '0px')
  await expectTextContrast(page.getByText('Up to 10 letters or numbers'))

  await expect(submit).toHaveCSS('border-radius', '0px')
  await expectTextContrast(submit)
  try {
    await customize.focus()
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Custom URL', { exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(expiry).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(submit).toBeFocused()
    await expect(submit).toHaveCSS('outline-style', 'none')
    await expect(submit).toHaveCSS('box-shadow', /\binset\b/)
    await page.keyboard.press('Enter')
    const pending = page.getByRole('button', { name: 'Shortening…' })
    await expect(pending).toBeDisabled()
    await expectTextContrast(pending)
  } finally {
    releaseResponse()
  }
  const result = page.getByRole('link', { name: /Themed1/ })
  await expect(result).toBeVisible()
  await expect(result).toBeFocused()
  await expect(result).toHaveCSS('outline-style', 'none')
  await expect(result).toHaveCSS('box-shadow', /\binset\b/)
  await expectTextContrast(result)
  const copy = page.getByRole('button', { name: 'Copy', exact: true })
  await expect(copy).toHaveCSS('border-radius', '0px')
  await expectTextContrast(copy)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.unroute('**/shortlink')
  await page.route('**/shortlink', (route) => route.abort('internetdisconnected'))
  await submit.focus()
  await page.keyboard.press('Enter')
  const alert = page.getByRole('alert')
  await expect(alert).toBeVisible()
  await expect(alert).toHaveText('Could not reach the shortening service. Check your connection and try again.')
  await expectTextContrast(alert)
  await expect(submit).toBeEnabled()
  await expect(submit).toBeFocused()

  await page.goto('/ThemeLoader')
  await expect(page.getByRole('heading', { name: 'Opening your link' })).toBeVisible()
  await expect(page.locator('main section')).toHaveCSS('border-radius', '0px')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expectTextContrast(page.getByRole('status'))
  const openManually = page.getByRole('link', { name: 'Open link manually' })
  const goToShortener = page.getByRole('link', { name: 'Shorten a link' })
  await expectTextContrast(openManually)
  await expectTextContrast(goToShortener)
  await page.keyboard.press('Tab')
  await expect(openManually).toBeFocused()
  await expect(openManually).toHaveCSS('outline-style', 'none')
  await expect(openManually).toHaveCSS('box-shadow', /\binset\b/)
  await page.keyboard.press('Tab')
  await expect(goToShortener).toBeFocused()
  await expect(goToShortener).toHaveCSS('outline-style', 'none')
  await expect(goToShortener).toHaveCSS('box-shadow', /\binset\b/)
  await expect(goToShortener).toHaveAttribute('href', '/')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.unroute('**/shortlink/ThemeLoader')
  await page.route('**/shortlink/ThemeLoader', (route) => route.fulfill({
    contentType: 'text/html',
    body: '<h1>Mock manual destination</h1>',
  }))
  await page.keyboard.press('Shift+Tab')
  await expect(openManually).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Mock manual destination' })).toBeVisible()

  await page.goto('/notfound')
  const notFound = page.getByRole('heading', { name: 'Link not found' })
  const createLink = page.getByRole('link', { name: 'Shorten a link' })
  await expect(notFound).toBeVisible()
  await expect(page.locator('main section')).toHaveCSS('border-radius', '0px')
  await expect(createLink).toHaveCSS('border-radius', '0px')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await expectTextContrast(notFound)
  await expectTextContrast(createLink)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.keyboard.press('Tab')
  await expect(createLink).toBeFocused()
  await expect(createLink).toHaveCSS('outline-style', 'none')
  await expect(createLink).toHaveCSS('box-shadow', /\binset\b/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Shorten a link' })).toBeVisible()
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
