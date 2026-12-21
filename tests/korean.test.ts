import { expect, test } from 'bun:test'
import { korean } from '../src/frontend/korean'

test('Korean lookup: labels, filled templates, and unknown text', () => {
  expect(korean('Health')).toBe('체력')
  expect(korean('TypeSafe Jev request failed (HTTP 401).')).toBe('TypeSafe Jev 요청에 실패했어요 (HTTP 401).')
  expect(korean('Reading lorebook entries (2/7)…')).toBe('로어북 항목 읽는 중 (2/7)…')
  expect(korean('I made this myself')).toBe('I made this myself')
})

test('a payment by the Korean default payer comes out of your own wallet', async () => {
  const source = await Bun.file('src/backend/native-apps.ts').text()
  const bank = await Bun.file('src/frontend/apps/pocket-bank-app.ts').text()
  const fallback = /'bank-payer',[^)]*'([^']+)'\)/.exec(bank)![1]
  expect(source).toContain(`'${fallback}'`)
})

test('the default spending category is one of the stored options', async () => {
  const bank = await Bun.file('src/frontend/apps/pocket-bank-app.ts').text()
  const [, options, incoming, transfer, payment] = /'bank-category'[^[]*\[([^\]]*)\].*?incoming\?'([^']+)':transfer\?'([^']+)':'([^']+)'\)/.exec(bank)!
  for (const value of [incoming, transfer, payment]) expect(options).toContain(`'${value}'`)
})
