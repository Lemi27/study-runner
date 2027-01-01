import { answer, expect, newAccount, newLecture, nextStop, openAs, test } from './helpers.ts'

const CARDS = { 'Who crossed the Rubicon?': 'Julius Caesar', 'Who rode elephants to Italy?': 'Hannibal' }

test('a finished run adds coins, daily progress and history', async ({ page, request }) => {
  // Every rule runs, but no pixels are drawn: software rendering would stretch
  // six questions to minutes. The demo's test draws for real.
  await page.addInitScript(() => {
    for (const draw of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const) {
      WebGL2RenderingContext.prototype[draw] = () => {}
    }
  })
  const account = await newAccount(request)
  const { lecture } = await newLecture(account, CARDS)
  await openAs(page, account.token, '/')
  await expect(page.getByRole('link', { name: '0 coins. Open the locker' })).toBeVisible()
  await expect(page.getByText('0 of 10 today')).toBeVisible()

  await page.goto(lecture)
  await page.getByRole('link', { name: 'Run this lecture' }).click()
  const asked = new Set<string>()
  while ((await nextStop(page)) === 'question') {
    asked.add(await answer(page, (question) => CARDS[question as keyof typeof CARDS]))
  }
  expect([...asked].sort()).toEqual(Object.keys(CARDS).sort())

  await expect(page.getByRole('heading', { name: 'You made it!' })).toBeVisible()
  await expect(page.getByText('6 of 6 answers right')).toBeVisible()
  await expect(page.getByRole('heading', { name: "4 more answers to reach today's goal" })).toBeVisible()
  const label = await page.getByLabel(/^\d+ coins earned$/).getAttribute('aria-label')
  const coins = Number.parseInt(label!)
  expect(coins).toBeGreaterThan(0)

  await page.getByRole('link', { name: 'Done' }).click()
  await page.getByRole('link', { name: 'Past runs' }).click()
  await expect(page.getByText('Best run: 6 right')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'finished' })).toContainText('6 of 6')

  await page.goto('/')
  await expect(page.getByRole('link', { name: `${coins} coins. Open the locker` })).toBeVisible()
  await expect(page.getByText('6 of 10 today')).toBeVisible()
})
