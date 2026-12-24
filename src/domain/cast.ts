export interface CardPerson { id: string; name: string; sheet: string; bio: string }

/** One card can hold several people ("가온 & 나래"). The card text must use every name, so "Salt & Pepper Bar" stays one. */
export function castMembers(name: string, sheet: string): string[] {
  const names = [...new Set(name.split(/[&＆/+×]|\band\b|,(?=.*[&＆])/i).map((part) => part.trim()).filter(Boolean))]
  return names.length > 1 && names.length <= 6 && names.every((part) => sheet.includes(part)) ? names : []
}

/** The member's own sections first, then the shared ones; sections headed with another member's name are left out. */
export function castSheet(sheet: string, members: string[], member: string): string {
  const others = members.filter((name) => name !== member)
  const sections = sheet.split(/\n(?=#{1,6} )/)
  const heading = (section: string) => section.startsWith('#') ? section.split('\n', 1)[0] : ''
  const mine = sections.filter((section) => heading(section).includes(member))
  const shared = sections.filter((section) => !mine.includes(section) && !others.some((name) => heading(section).includes(name)))
  return [`This is ${member} alone. Someone else, with their own phone and account: ${others.join(', ')}. Never speak for them.`, ...mine, ...shared].join('\n')
}

/** First real line of the member's sheet, for people to read. */
export function castBio(memberSheet: string): string {
  return memberSheet.split('\n').slice(1).find((line) => line.trim() && !line.startsWith('#'))?.replace(/^[-*]\s+/, '').trim() || ''
}

export function cardPeople(card: { id: string; name: string; description: string }): CardPerson[] {
  const members = castMembers(card.name, card.description)
  return members.length
    ? members.map((name) => {
      const sheet = castSheet(card.description, members, name)
      return { id: cardPersonId(card.id, name), name, sheet, bio: castBio(sheet) }
    })
    : [{ id: card.id, name: card.name, sheet: card.description, bio: card.description }]
}

export function cardPersonId(characterId: string, member?: string): string {
  return member ? `${characterId}#${member}` : characterId
}

export function parseCardPersonId(id: string): { characterId: string; member?: string } {
  const at = id.indexOf('#')
  return at < 0 ? { characterId: id } : { characterId: id.slice(0, at), member: id.slice(at + 1) }
}
