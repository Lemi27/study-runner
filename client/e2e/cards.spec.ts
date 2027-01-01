import { API, expect, newAccount, newLecture, openAs, test } from './helpers.ts'

test('make a course and lecture, import cards, edit one, delete one', async ({ page, request }) => {
  const { token } = await newAccount(request)
  await openAs(page, token, '/courses')
  await page.getByLabel('New course').fill('Biology')
  await page.getByRole('button', { name: 'Add' }).click()
  await page.getByRole('link', { name: 'Biology 0 lectures' }).click()
  await page.getByLabel('New lecture').fill('Cells')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByRole('heading', { name: 'Cells' })).toBeVisible()

  await page.getByRole('link', { name: 'Import cards' }).click()
  await page
    .getByLabel('Paste your cards')
    .fill('What makes proteins? :: Ribosome\nWhere is DNA kept? :: Nucleus\nWhat makes ATP? :: Mitochondrion')
  await page.getByRole('button', { name: 'Preview cards' }).click()
  await page.getByRole('button', { name: 'Save 3 cards' }).click()
  await expect(page.getByText('Saved 3 cards.')).toBeVisible()
  await expect(page.getByRole('heading', { name: '3 cards' })).toBeVisible()

  await page.getByRole('button', { name: 'Edit: What makes ATP?' }).click()
  await page.getByLabel('Answer').first().fill('Mitochondria')
  await page.getByRole('button', { name: 'Save card' }).click()
  await expect(page.getByText('Mitochondria', { exact: true })).toBeVisible()

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Edit: Where is DNA kept?' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('heading', { name: '2 cards' })).toBeVisible()

  // The server has the same, not only this page.
  await page.reload()
  await expect(page.getByRole('heading', { name: '2 cards' })).toBeVisible()
  await expect(page.getByText('Mitochondria', { exact: true })).toBeVisible()
  await expect(page.getByText('Where is DNA kept?')).toHaveCount(0)
})

test.describe(() => {
  test.use({ expectedErrors: [/status of 404 .*:3210\/(courses|runs)\//] })

  test("another user's course can't be opened by its address", async ({ page, request }) => {
    const { course, lecture } = await newLecture(await newAccount(request), { 'First consul?': 'Brutus', 'Year?': '509 BC' })
    const other = await newAccount(request)
    await openAs(page, other.token, course)
    for (const path of [course, lecture, `${lecture}/play`, `${lecture}/history`, `${lecture}/import`]) {
      await page.goto(path)
      await expect(page.getByRole('alert')).toContainText("That didn't load")
      await expect(page.locator('body')).not.toContainText(/Ancient Rome|The Republic|Brutus/)
    }
  })
})

test.describe('when the API is down', () => {
  test.use({
    // Requests are blocked in the page, which the offline helper would bypass.
    serviceWorkers: 'block',
    expectedErrors: [/net::ERR_CONNECTION_REFUSED/],
  })

  for (const [name, path, back] of [
    ['a page', '/courses', 'Courses'],
    ['home', '/', 'No streak yet'],
  ]) {
    test(`${name} shows an error, and its button recovers`, async ({ page, request }) => {
      const { token } = await newAccount(request)
      await page.route(`${API}/**`, (route) => route.abort('connectionrefused'))
      await openAs(page, token, path)
      await expect(page.getByRole('alert')).toContainText("Can't reach the server")
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(page.getByRole('alert')).toContainText("Can't reach the server")

      await page.unroute(`${API}/**`)
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(page.getByRole('heading', { name: back })).toBeVisible()
    })
  }

  test('the demo shows an error, and its button recovers', async ({ page }) => {
    await page.route(`${API}/**`, (route) => route.abort('connectionrefused'))
    await page.goto('/demo')
    await expect(page.getByRole('alert')).toContainText("Can't reach the server")
    await page.unroute(`${API}/**`)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('Progress is temporary')).toBeVisible()
  })
})
