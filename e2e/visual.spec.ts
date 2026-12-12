import { test, expect } from '@playwright/test'
import { THEMES } from '../src/constants/themes'
for (const { id } of THEMES) {
  test('workspace ' + id, async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 600 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(
      (theme) => localStorage.setItem('type:settings', JSON.stringify({ version: 1, state: { theme } })),
      id,
    )
    await page.goto('/')
    await expect(page.locator('.keybed')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot(id + '.png')
  })
}
