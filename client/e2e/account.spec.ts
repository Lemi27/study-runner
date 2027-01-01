import { API, expect, newEmail, PASSWORD, test } from './helpers.ts'

test('the login page wakes the server without waiting for it', async ({ page }) => {
  let asked = 0
  await page.route(`${API}/health`, () => void asked++) // never answered
  await page.goto('/login')
  await expect(page.getByRole('button', { name: 'Log in' })).toBeEnabled()
  expect(asked).toBe(1)
})

test.describe(() => {
  test.use({ expectedErrors: [/status of 401 .*\/auth\/login/] })

  test('sign up, log out, a wrong password, log in', async ({ page }) => {
    const email = newEmail()
    await page.goto('/register')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('heading', { name: 'No streak yet' })).toBeVisible()

    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/courses')
    await expect(page).toHaveURL(/\/login$/)

    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill('wrong horse')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect')
    await expect(page).toHaveURL(/\/login$/)

    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('heading', { name: 'No streak yet' })).toBeVisible()
  })
})
