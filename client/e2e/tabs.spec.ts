import type { Page } from '@playwright/test'
import { API, expect, newAccount, newLecture, openAs, PASSWORD, test } from './helpers.ts'

const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click()

/** From now on the server takes its time. Returns what lets it answer again. */
async function slowServer(page: Page) {
  let release = () => {}
  const wait = new Promise<void>((resolve) => (release = resolve))
  await page.route(`${API}/**`, async (route) => {
    if (route.request().method() === 'GET') await wait
    await route.fallback()
  })
  return () => release()
}

test('a tab opened before shows at once, then catches up', async ({ page, request }) => {
  const account = await newAccount(request)
  await newLecture(account, { 'First consul?': 'Brutus' })
  await openAs(page, account.token, '/')
  await tab(page, 'Courses')
  await expect(page.getByRole('link', { name: 'Ancient Rome' })).toBeVisible()
  await tab(page, 'Run')
  await expect(page.getByText('0 of 10 today')).toBeVisible()
  await account.post('/courses', { name: 'Made elsewhere' })

  const release = await slowServer(page)
  await tab(page, 'Courses')
  await expect(page.getByRole('link', { name: 'Ancient Rome' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Made elsewhere' })).toHaveCount(0)
  await tab(page, 'Run')
  await expect(page.getByText('0 of 10 today')).toBeVisible()
  await tab(page, 'Courses')
  release()
  await expect(page.getByRole('link', { name: 'Made elsewhere' })).toBeVisible()
})

test('the menu stays while a page loads, and works', async ({ page, request }) => {
  const { token } = await newAccount(request)
  await openAs(page, token, '/')
  await expect(page.getByText('0 of 10 today')).toBeVisible()
  await slowServer(page)
  await tab(page, 'Exams')
  await expect(page.getByRole('status')).toHaveText('Loading')
  await tab(page, 'Run')
  await expect(page.getByText('0 of 10 today')).toBeVisible()
})

test("the next person to log in never sees the last one's pages", async ({ page, request }) => {
  const account = await newAccount(request)
  await newLecture(account, { 'First consul?': 'Brutus' })
  const other = await newAccount(request)
  await openAs(page, account.token, '/courses')
  await expect(page.getByRole('link', { name: 'Ancient Rome' })).toBeVisible()
  await tab(page, 'Run')
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByLabel('Email').fill(other.email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByText('0 of 10 today')).toBeVisible()

  const release = await slowServer(page)
  await tab(page, 'Courses')
  await expect(page.getByRole('status')).toHaveText('Loading')
  await expect(page.locator('body')).not.toContainText('Ancient Rome')
  release()
  await expect(page.getByLabel('New course')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Ancient Rome')
})

test('a login changed in another tab never mixes two users', async ({ page, request }) => {
  const ana = await newAccount(request)
  const ben = await newAccount(request)
  await request.patch(`${API}/me`, { data: { dailyGoal: 5 }, headers: { Authorization: `Bearer ${ben.token}` } })
  // As when another tab logs in: this page isn't told. Coming back to it refreshes it.
  const becomes = (token: string) =>
    page.evaluate((t) => {
      localStorage.setItem('token', t)
      document.dispatchEvent(new Event('visibilitychange'))
    }, token)
  await openAs(page, ana.token, '/')
  await expect(page.getByText('0 of 10 today')).toBeVisible()
  await becomes(ben.token)
  await expect(page.getByText('0 of 5 today')).toBeVisible()

  await slowServer(page)
  await becomes(ana.token)
  await tab(page, 'Courses')
  await tab(page, 'Run')
  await expect(page.getByText('0 of 10 today')).toBeVisible()
  await expect(page.getByText('0 of 5 today')).toHaveCount(0)
})

test.describe(() => {
  test.use({ expectedErrors: [/status of 404 .*\/lectures\//] })

  test('a lecture deleted elsewhere stays gone', async ({ page, request }) => {
    const account = await newAccount(request)
    const { course, lecture } = await newLecture(account, { 'First consul?': 'Brutus' })
    await openAs(page, account.token, course)
    await page.getByRole('link', { name: 'The Republic' }).click()
    await expect(page.getByText('Brutus')).toBeVisible()
    await page.getByRole('link', { name: 'Ancient Rome' }).click()
    // Going back before this page is drawn would never leave the lecture.
    await expect(page.getByRole('heading', { name: 'Ancient Rome' })).toBeVisible()
    await request.delete(`${API}${lecture}`, { headers: { Authorization: `Bearer ${account.token}` } })
    await page.goBack()
    await expect(page.getByRole('alert')).toContainText("That didn't load")

    await tab(page, 'Courses')
    await expect(page.getByRole('link', { name: 'Ancient Rome' })).toBeVisible()
    await slowServer(page)
    await page.goBack()
    await expect(page.getByRole('status')).toHaveText('Loading')
    await expect(page.getByText('Brutus')).toHaveCount(0)
  })
})

test('an edit shows everywhere, and an answer from before it never hides it', async ({ page, request }) => {
  const account = await newAccount(request)
  await newLecture(account, { 'First consul?': 'Brutus' })
  await openAs(page, account.token, '/')
  await tab(page, 'Courses')
  await expect(page.getByRole('link', { name: 'Ancient Rome' })).toBeVisible()
  await tab(page, 'Run')
  await expect(page.getByText('1 new card to learn')).toBeVisible()

  // The list is fetched before the new course exists, but arrives after it.
  let release = () => {}
  const wait = new Promise<void>((resolve) => (release = resolve))
  const late = page.waitForResponse((r) => r.url().endsWith('/courses') && r.request().method() === 'GET')
  await page.route(`${API}/courses`, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    const response = await route.fetch()
    await wait
    await route.fulfill({ response })
  }, { times: 1 })
  await tab(page, 'Courses')
  await page.getByLabel('New course').fill('Biology')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByRole('link', { name: 'Biology' })).toBeVisible()
  release()
  await late
  await expect(page.getByRole('link', { name: 'Biology' })).toHaveCount(1)

  await page.getByRole('link', { name: 'Ancient Rome' }).click()
  await page.getByRole('link', { name: 'The Republic' }).click()
  await page.getByLabel('Question').fill('Year?')
  await page.getByLabel('Answer').fill('509 BC')
  await page.getByRole('button', { name: 'Add card' }).click()
  await expect(page.getByRole('heading', { name: '2 cards' })).toBeVisible()
  await tab(page, 'Run')
  await expect(page.getByText('2 new cards to learn')).toBeVisible()
})
