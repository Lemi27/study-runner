import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test'

export const API = 'http://127.0.0.1:3210'
export const PASSWORD = 'correct horse'

type Fixtures = {
  /** Console errors this test causes on purpose. Any other fails it. */
  expectedErrors: RegExp[]
}

/**
 * Makes runs short and the same every time, from outside the app. High "random"
 * numbers lay out a track without obstacles, and faster frame times make up for
 * drawing 3D without a graphics card. The game never moves more than a tenth of
 * a second per frame, so its rules still work as usual.
 */
function calmGame() {
  let turn = 0
  Math.random = () => 0.9 + ((turn++ * 0.618) % 1) / 10
  // The lighter picture the app itself picks on a slow device.
  localStorage.setItem('quality', JSON.stringify({ quality: 'low', at: Date.now() }))
  const SPEED = 6
  const now = performance.now.bind(performance)
  performance.now = () => now() * SPEED
  const frame = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (draw) => frame((time) => draw(time * SPEED))
}

export const test = base.extend<Fixtures>({
  expectedErrors: [[], { option: true }],
  page: async ({ page, expectedErrors }, ready) => {
    const problems: string[] = []
    page.on('pageerror', (err) => problems.push(`uncaught: ${err.message}`))
    page.on('console', (message) => {
      if (message.type() !== 'error') return
      const text = `${message.text()} (${message.location().url})`
      if (!expectedErrors.some((allowed) => allowed.test(text))) problems.push(text)
    })
    await page.addInitScript(calmGame)
    await ready(page)
    expect(problems, 'unexpected console errors').toEqual([])
  },
})
export { expect }

export const newEmail = () => `e2e-${crypto.randomUUID()}@example.com`

/** Makes an account through the API, for tests that aren't about signing up. */
export async function newAccount(request: APIRequestContext) {
  const data = { email: newEmail(), password: PASSWORD }
  expect((await request.post(`${API}/auth/register`, { data })).status()).toBe(201)
  const { token } = await (await request.post(`${API}/auth/login`, { data })).json()
  return {
    email: data.email,
    token: token as string,
    async post(path: string, body: object) {
      const answer = await request.post(`${API}${path}`, { data: body, headers: { Authorization: `Bearer ${token}` } })
      expect(answer.status()).toBe(201)
      return answer.json()
    },
  }
}

export async function newLecture(account: Awaited<ReturnType<typeof newAccount>>, cards: Record<string, string>) {
  const course = await account.post('/courses', { name: 'Ancient Rome' })
  const lecture = await account.post(`/courses/${course.id}/lectures`, { name: 'The Republic' })
  const path = `/courses/${course.id}/lectures/${lecture.id}`
  await account.post(`${path}/flashcards/bulk`, {
    cards: Object.entries(cards).map(([question, answer]) => ({ question, answer })),
  })
  return { course: `/courses/${course.id}`, lecture: path }
}

/** Opens the app already logged in. */
export async function openAs(page: Page, token: string, path: string) {
  await page.goto('/login')
  await page.evaluate((t) => localStorage.setItem('token', t), token)
  await page.goto(path)
}

/** Waits for the next question, or the results, and says which came. */
export async function nextStop(page: Page): Promise<'question' | 'results'> {
  const question = page.getByRole('dialog', { name: 'Question' })
  const results = page.getByRole('button', { name: 'Run again' })
  await expect(question.or(results)).toBeVisible({ timeout: 45_000 })
  return (await results.isVisible()) ? 'results' : 'question'
}

/** Picks an answer at the gate. Returns the question it answered. */
export async function answer(page: Page, choose: (question: string) => string): Promise<string> {
  const dialog = page.getByRole('dialog', { name: 'Question' })
  const question = (await dialog.locator('p').first().innerText()).trim()
  const option = dialog.getByRole('button').filter({ has: page.getByText(choose(question), { exact: true }) })
  // For its first 0.3 seconds a gate ignores taps, so a swipe can't answer it.
  await expect(async () => {
    if (await dialog.isVisible()) await option.click({ timeout: 1000 })
    await expect(dialog).toBeHidden({ timeout: 400 })
  }).toPass({ timeout: 15_000 })
  return question
}
