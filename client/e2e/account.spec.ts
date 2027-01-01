import { expect, newEmail, PASSWORD, test } from './helpers.ts'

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
