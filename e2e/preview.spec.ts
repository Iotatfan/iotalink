import { expect, test } from '@playwright/test'

test('custom form and SPA routes work in production preview', async ({ page }, testInfo) => {
  const requests: unknown[] = []
  await page.route('**/shortlink', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    requests.push(route.request().postDataJSON())
    await route.fulfill({ json: { short_code: 'Returned1' } })
  })
  await page.goto('/')
  const custom = page.getByLabel('Custom URL', { exact: true })
  const toggle = page.getByRole('button', { name: 'Advanced Options' })
  await expect(custom).toBeHidden()
  await expect(page.getByLabel('Expires in')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('collapsed.png'), fullPage: true })
  await toggle.click()
  await expect(custom).toBeVisible()
  await custom.fill(' MyLink123 ')
  await page.getByLabel('Original URL').fill('https://example.com/path')
  await page.screenshot({ path: testInfo.outputPath('expanded.png'), fullPage: true })
  await toggle.click()
  await page.getByRole('button', { name: 'Shorten Now' }).click()
  await expect(page.getByRole('link', { name: /Returned1/ })).toBeVisible()
  expect(requests).toEqual([{ original_url: 'https://example.com/path', expiry_days: 10, custom_url: 'MyLink123' }])
  await page.goto('/shortlink')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Shorten your link in seconds' })).toBeVisible()
  await page.goto('/unknown/nested')
  await expect(page.getByRole('heading', { name: 'Link not found' })).toBeVisible()
})

test('direct short-code navigation uses the API endpoint', async ({ page }) => {
  await page.route('**/shortlink/Preview1', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Mock API destination</h1>' }))
  await page.goto('/Preview1')
  await expect(page.getByRole('heading', { name: 'Mock API destination' })).toBeVisible()
  expect(new URL(page.url()).pathname).toMatch(/\/shortlink\/Preview1$/)
})
