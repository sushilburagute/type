import { test, expect } from '@playwright/test'
test('benchmark warm editor and typing', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA')
  const ready = await page.evaluate(() => performance.now())
  await page.evaluate(() => {
    const timings: number[] = []
    Object.assign(window, { timings })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'a') {
        const t = performance.now()
        document.addEventListener('input', () => timings.push(performance.now() - t), { once: true })
      }
    })
  })
  await page.keyboard.type('a'.repeat(100))
  const values = await page.evaluate(() =>
    (window as unknown as Window & { timings: number[] }).timings.sort((a, b) => a - b),
  )
  console.log('warm focus ms', ready, 'keydown to input p95 ms', values[94])
  expect(values.length).toBe(100)
  expect(values[94]).toBeLessThan(16)
  expect(ready).toBeLessThan(2000)
})
test('benchmark 100k line diff with bounded DOM', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/')
  await page.getByRole('button', { name: 'new editor' }).click()
  const start = Date.now()
  await page.locator('textarea').evaluateAll((inputs) =>
    inputs.forEach((el, i) => {
      const input = el as HTMLTextAreaElement
      input.value = 'repeated line\n'.repeat(99999) + 'last ' + i
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }),
  )
  await page.getByRole('button', { name: 'compare editors' }).click()
  const view = page.getByTestId('diff-view')
  await expect(view).toBeVisible({ timeout: 25000 })
  await expect(view.locator('.diff-row')).toHaveCount(160)
  await expect(view.getByText('last', { exact: false }).first()).toBeVisible()
  console.log('100k lines load and compare ms', Date.now() - start)
  const deltas = await view.evaluate(async (el) => {
    const times: number[] = []
    let last = performance.now()
    for (let n = 0; n < 60; n++) {
      el.scrollTop = 600000 + n * 120
      await new Promise(requestAnimationFrame)
      const now = performance.now()
      times.push(now - last)
      last = now
    }
    return times.sort((a, b) => a - b)
  })
  console.log('100k line scroll p95 frame interval ms', deltas[56])
  expect(deltas[56]).toBeLessThan(150)
  await expect(view.locator('.diff-row')).toHaveCount(160)
  await page.keyboard.press('Escape')
  await expect(page.locator('textarea').first()).toBeVisible()
  expect(
    await page
      .locator('textarea')
      .evaluateAll((inputs) => inputs.map((el) => (el as HTMLTextAreaElement).value.slice(-6))),
  ).toEqual(['last 0', 'last 1'])
})
test('benchmark 10 MiB text persistence', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/')
  const size = 10 * 1024 * 1024
  const start = Date.now()
  await page.locator('textarea').evaluate((el: HTMLTextAreaElement, n) => {
    el.value = '0123456789abcdef'.repeat(n / 16)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }, size)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('type:editors')), { timeout: 20000 })
    .toContain('vault')
  await page.reload()
  expect(await page.locator('textarea').evaluate((el: HTMLTextAreaElement) => el.value.length)).toBe(size)
  console.log('10 MiB save and reload ms', Date.now() - start)
})
