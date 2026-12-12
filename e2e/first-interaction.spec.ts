import { expect, test } from '@playwright/test'
import { collectRequests, focusEditor } from './helpers'

const ORIGIN = 'http://localhost:4173/'

test.describe('first interaction', () => {
  test('typing works immediately after load without clicking', async ({ page, isMobile }) => {
    const requests = collectRequests(page)
    await page.goto('/')

    // desktop autofocuses the textarea; a coarse pointer must not pop the keyboard unasked, so tap first
    if (isMobile) await focusEditor(page)
    await expect(page.getByRole('button', { name: 'try a diff' })).toBeVisible()
    await page.keyboard.type('hello')
    await expect(page.getByRole('button', { name: 'try a diff' })).toBeHidden()

    const textarea = page.getByRole('textbox').first()
    await expect(textarea).toHaveValue('hello')
    await expect(page.getByRole('region', { name: /^editor 1:/ }).locator('footer')).toContainText('5 chars')

    // fonts are self-hosted and analytics is off in ci: nothing may leave the origin
    expect(requests.length).toBeGreaterThan(0)
    for (const url of requests) {
      expect(url.startsWith(ORIGIN), `unexpected cross-origin request: ${url}`).toBe(true)
    }
  })

  test('the default font is the only font requested', async ({ page }) => {
    const requests = collectRequests(page)
    await page.goto('/')
    await expect(page.getByRole('textbox').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)

    const woff2 = requests.filter((url) => url.endsWith('.woff2'))
    expect(woff2.length).toBeGreaterThanOrEqual(1)
    // latin-400 is preloaded from index.html; 700 may follow for the bold wordmark. both are geist mono.
    expect(woff2.filter((url) => url.includes('geist-mono-latin-400'))).toHaveLength(1)
    for (const url of woff2) {
      expect(url).toContain('geist-mono')
      expect(url).not.toContain('newsreader')
      expect(url).not.toContain('space-grotesk')
    }
  })

  test('every button has an accessible name', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('textbox').first()).toBeVisible()

    const unnamed = await page
      .locator('button')
      .evaluateAll((buttons) =>
        buttons
          .filter((b) => !(b.getAttribute('aria-label') ?? '').trim() && !(b.textContent ?? '').trim())
          .map((b) => b.outerHTML.slice(0, 120)),
      )
    expect(await page.locator('button').count()).toBeGreaterThan(0)
    expect(unnamed).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      'page must not scroll horizontally',
    ).toBe(false)
  })
})

test('the sample opens an editable pair and stays out of populated workspaces', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'try a diff' }).click()
  await expect(page.getByRole('dialog', { name: 'compare editors' })).toBeVisible()
  const diff = page.getByTestId('diff-view')
  const removed = diff.locator('[data-kind="remove"]').first()
  const added = diff.locator('[data-kind="add"]').first()
  await expect(removed).toBeVisible()
  await expect(added).toBeVisible()
  expect(await removed.evaluate((el) => el.clientHeight)).toBe(await added.evaluate((el) => el.clientHeight))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('textbox').first()).toHaveValue(/Fish market/)
  await expect(page.getByRole('textbox').last()).toHaveValue(/Tea ceremony/)
  await expect(page.getByRole('button', { name: 'try a diff' })).toHaveCount(0)
})

test('a failed save warns until storage recovers', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'type:editors' && value.includes('blocked'))
        throw new DOMException('full', 'QuotaExceededError')
      original.call(this, key, value)
    }
  })
  const input = page.getByRole('textbox').first()
  await input.fill('blocked')
  await expect(page.getByRole('alert')).toBeVisible()
  await input.fill('saved')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload()
  await expect(input).toHaveValue('saved')
})

test('duplicate preserves pending text and focuses the new editor', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('textbox').fill('working draft')
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'search commands' }).fill('duplicate editor')
  await page.keyboard.press('Enter')
  const copy = page.getByRole('textbox', { name: 'untitled copy' })
  await expect(copy).toHaveValue('working draft')
  await expect(copy).toBeFocused()
  await copy.fill('edited')
  await expect(page.getByRole('textbox').first()).toHaveValue('working draft')
})
