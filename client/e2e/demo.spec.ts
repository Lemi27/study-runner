import { answer, expect, nextStop, test } from './helpers.ts'

test('the demo starts without an account and plays to its results', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByText('Progress is temporary')).toBeVisible()
  await page.getByRole('button', { name: /^Run/ }).click()

  // The set first run opens with an easy one.
  expect(await nextStop(page)).toBe('question')
  expect(await answer(page, () => '12')).toBe('7 + 5')
  await expect(page.getByRole('img', { name: /^1 of 12 questions done/ })).toBeVisible()

  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'End run and save answers' }).click()
  await expect(page.getByText('1 of 1 answers right')).toBeVisible()
  await expect(page.getByLabel('Coins earned', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run again' })).toBeVisible()
})

test('opening the demo again continues the same one', async ({ page }) => {
  const guest = () => page.evaluate(() => JSON.parse(atob(localStorage.getItem('token')!.split('.')[1])).userId)
  await page.goto('/demo')
  await expect(page.getByText('Progress is temporary')).toBeVisible()
  const first = await guest()
  await page.goto('/demo')
  await expect(page.getByText('Progress is temporary')).toBeVisible()
  expect(await guest()).toBe(first)
})
