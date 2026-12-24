import { expect, test } from 'bun:test'
import { cardPeople, castMembers, castSheet, parseCardPersonId } from '../src/domain/cast.js'
import { normalizeContactCollections } from '../src/domain/contacts.js'
import { reasoningOff } from '../src/domain/reasoning.js'

const sheet = '## [Cast]\n가온 and 나래\n## [Core · 가온]\nplays\n## [Core · 나래]\ncooks\n## [Space]\nroof'
const context = (members: string[] = []) => ({ characterId: 'card', characterName: '가온 & 나래', members, now: '2026-01-01T00:00:00Z', makeId: (prefix: string) => `${prefix}_${Math.random()}` })

test('a joint card splits only when the sheet names everyone', () => {
  expect(castMembers('가온 & 나래', sheet)).toEqual(['가온', '나래'])
  expect(castMembers('A, B & C', 'A B C')).toEqual(['A', 'B', 'C'])
  expect(castMembers('Salt & Pepper Bar', 'Salt is served here')).toEqual([])
  expect(castMembers('Anderson, Holland', 'Anderson Holland')).toEqual([])
})

test('a member sheet has its own and shared sections, not the partner’s', () => {
  const text = castSheet(sheet, ['가온', '나래'], '나래')
  expect(text).toContain('cooks'); expect(text).toContain('roof'); expect(text).not.toContain('plays')
  const people = cardPeople({ id: 'card', name: '가온 & 나래', description: sheet, personality: '## [Core · 가온]\nbets\n## [Core · 나래]\nfeeds\n## [Rules]\nboth' })
  expect(people[1].personality).toBe('## [Core · 나래]\nfeeds\n## [Rules]\nboth')
  expect(people.map(person => person.bio)).toEqual(['plays', 'cooks'])
  expect(people.map(person => parseCardPersonId(person.id))).toEqual([{ characterId: 'card', member: '가온' }, { characterId: 'card', member: '나래' }])
})

test('each member gets a stable contact and thread; the old joint contact keeps its history', () => {
  const old = normalizeContactCollections({}, context())
  old.conversations[0].messages.push({ id: 'm1', sender: 'persona', text: 'hi', createdAt: '2026-01-01T00:00:00Z' } as any)
  const split = normalizeContactCollections({ version: 11, contacts: old.contacts, conversations: old.conversations }, context(['가온', '나래']))
  expect(split.contacts.map(contact => contact.name)).toEqual(['가온', '나래'])
  expect(split.conversations.map(thread => [thread.title, thread.messages.length])).toEqual([['가온', 1], ['나래', 0]])
  const saved = { version: 11, contacts: split.contacts, conversations: split.conversations }
  expect(normalizeContactCollections(saved, context(['가온', '나래'])).contacts.map(contact => contact.id)).toEqual(split.contacts.map(contact => contact.id))
  expect(normalizeContactCollections(saved, context()).contacts).toHaveLength(2)
  const deleted = { ...saved, contacts: split.contacts.slice(0, 1), suppressedContactSourceKeys: ['character:card#나래'] }
  expect(normalizeContactCollections(deleted, context(['가온', '나래'])).contacts.map(contact => contact.name)).toEqual(['가온'])
})

test('reasoning off is sent explicitly where OpenRouter would otherwise use a high default', () => {
  expect(reasoningOff('openrouter', 'deepseek/deepseek-v4-flash')).toMatchObject({ source: 'custom', effort: 'none' })
  expect(reasoningOff('openrouter', 'anthropic/claude-haiku')).toEqual({ source: 'off' })
  expect(reasoningOff('deepseek', 'deepseek-chat')).toEqual({ source: 'off' })
})
