import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

test('the built client holds no test-only shortcuts', () => {
  const folder = join(import.meta.dirname, '../dist-e2e/assets')
  const code = readdirSync(folder).filter((name) => name.endsWith('.js')).map((name) => readFileSync(join(folder, name), 'utf8')).join('\n')
  expect(code).toContain('Study') // it did read the app
  expect(code).not.toMatch(/autopilot|window,\{run:/)
})
