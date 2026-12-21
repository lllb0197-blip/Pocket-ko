import type { ContactsViewHost } from './contacts.js'
import { renderNpcBank } from './contacts-browser.js'
import { applyRankedSearch } from '../components/ranked-search.js'
import { button, el } from '../shared.js'
import { actionGroup, fieldBlock, identityBlock, sectionBlock } from '../components/ui.js'

function members(host: ContactsViewHost, bank: boolean) {
  return bank ? host.npcBank : host.state.contacts
}

function groupEditor(host: ContactsViewHost, bank: boolean, importing = false) {
  const group = (bank ? host.bankGroups : host.state.contactGroups || []).find(group => group.id === host.selectedGroupId)
  if (host.selectedGroupId && !group) return host.empty('그룹을 사용할 수 없음', '이 그룹은 삭제되었어요.')
  const { page, content } = host.page(importing ? '캐스트 가져오기' : group ? `${group.name} 편집` : bank ? '새 휴대용 캐스트' : '새 연락처 그룹', bank ? '여러 채팅에서 쓰는 저장된 NPC' : '이 롤플레이의 연락처')
  const name = el('input', 'lp-input'); name.value = host.collectionDraft?.name as string ?? group?.name ?? ''; name.placeholder = '그룹 이름'
  const selected = new Set(host.collectionDraft?.memberIds as string[] ?? group?.memberIds ?? [])
  const choices = el('div', 'lp-contact-checklist lp-participant-picker')
  const available = members(host, bank).filter(entry => !importing || group?.memberIds.includes(entry.id))
  const count = el('p', 'lp-copy')
  const actions = actionGroup()
  const save = button(host.collectionSaving ? '저장 중…' : importing ? '선택 항목 가져오기' : '그룹 저장', 'lp-button')
  const remember = () => {
    const memberIds = [...choices.querySelectorAll<HTMLInputElement>('input:checked')].map(input => input.value)
    host.updateCollectionDraft({ name: name.value, memberIds })
    count.textContent = `${memberIds.length}명 선택됨${importing ? ' · 연결된 구성원은 그대로 사용' : ''}`
    save.disabled = host.collectionSaving || !memberIds.length || (!importing && !name.value.trim())
  }
  for (const entry of available) {
    const row = el('label', 'lp-picker-row')
    const check = el('input'); check.type = 'checkbox'; check.value = entry.id; check.checked = selected.has(entry.id)
    const linked = bank && host.state.contacts.some(contact => contact.source.kind === 'npc' && contact.source.bankId === entry.id)
    row.append(check, identityBlock({ name: entry.name, meta: `${entry.role}${linked ? ' · 이미 이 채팅에 있음' : ''}` }))
    check.addEventListener('change', remember); choices.append(row)
  }
  const all = button('모두 선택', 'lp-button lp-button-quiet')
  all.addEventListener('click', () => { for (const input of choices.querySelectorAll<HTMLInputElement>('input')) input.checked = true; remember() })
  const none = button('지우기', 'lp-button lp-button-quiet')
  none.addEventListener('click', () => { for (const input of choices.querySelectorAll<HTMLInputElement>('input')) input.checked = false; remember() })
  actions.append(all, none)
  name.addEventListener('input', remember)
  save.addEventListener('click', () => {
    const memberIds = [...choices.querySelectorAll<HTMLInputElement>('input:checked')].map(input => input.value)
    host.saveCollection(importing ? 'lumiphone:npc_cast_import' : bank ? 'lumiphone:npc_cast_save' : 'lumiphone:contact_group_save', { groupId: group?.id, name: name.value.trim(), memberIds })
  })
  if (!importing) content.append(fieldBlock('이름', name))
  else content.append(el('p', 'lp-copy', '변하지 않는 프로필과 사진만 가져와요. 등장 여부, 관계, 메시지, 트래커 값은 원래 채팅에 남아요.'))
  content.append(count, actions, choices, save)
  if (!available.length) content.append(el('p', 'lp-copy', bank ? '먼저 NPC 프로필을 보관함에 저장하세요.' : '먼저 연락처를 추가하세요.'))
  remember()
  return page
}

function bankEditor(host: ContactsViewHost) {
  const entry = host.npcBank.find(entry => entry.id === host.selectedContactId)
  if (!entry) return host.empty('프로필을 사용할 수 없음', '이 NPC 보관함 프로필은 삭제되었어요.')
  const { page, content } = host.page('보관함 프로필 편집', '변경 사항은 이후 가져오기에 적용돼요')
  const source = { ...entry, ...host.collectionDraft }
  const fields: Record<string, HTMLInputElement | HTMLTextAreaElement> = {}
  for (const [key, label, multiline, value] of [
    ['name', '이름', false, source.name], ['role', '역할', false, source.role], ['identityBrief', '간단 프로필', true, source.identityBrief],
    ['personality', '성격', true, source.phoneProfile?.personality], ['appearance', '외모', true, source.phoneProfile?.appearance], ['textingStyle', '문자 스타일', true, source.phoneProfile?.textingStyle],
    ['aliases', '별칭 · 한 줄에 하나', true, (source.aliases as string[]).join('\n')], ['tags', '태그 · 한 줄에 하나', true, (source.tags as string[]).join('\n')],
  ] as const) {
    const input = multiline ? el('textarea', 'lp-textarea') : el('input', 'lp-input'); input.value = String(value || ''); fields[key] = input; content.append(fieldBlock(label, input))
  }
  const collect = () => ({ name: fields.name.value, role: fields.role.value, identityBrief: fields.identityBrief.value, phoneProfile: { personality: fields.personality.value, appearance: fields.appearance.value, textingStyle: fields.textingStyle.value }, aliases: fields.aliases.value.split('\n').filter(Boolean), tags: fields.tags.value.split('\n').filter(Boolean) })
  content.addEventListener('input', () => host.updateCollectionDraft(collect()))
  const save = button(host.collectionSaving ? '저장 중…' : '보관함 프로필 저장'); save.disabled = host.collectionSaving
  save.addEventListener('click', () => host.saveCollection('lumiphone:npc_bank_edit', { bankId: entry.id, entry: collect() }))
  content.append(save)
  return page
}

export function renderContactGroups(host: ContactsViewHost) {
  if (host.selectedView === 'group-config') return groupEditor(host, false)
  if (host.selectedView === 'cast-config') return groupEditor(host, true)
  if (host.selectedView === 'cast-import') return groupEditor(host, true, true)
  if (host.selectedView === 'bank-entry') return bankEditor(host)
  if (host.selectedView === 'bank') return renderNpcBank(host)
  const {page,content}=host.page('연락처 그룹','이 롤플레이의 모음',{label:'새로 만들기',callback:()=>host.selectGroup('','group-config')})
  page.classList.add('lp-bank-organized')
  const groups=host.state.contactGroups||[],search=el('input','lp-input');search.type='search';search.placeholder='연락처 그룹 검색';search.setAttribute('aria-label','연락처 그룹 검색')
  const cards:Array<{node:HTMLElement;name:string;terms:string}>=[]
  const bank=button('NPC 보관함 및 휴대용 캐스트','lp-button lp-button-quiet');bank.onclick=()=>host.selectGroup('','bank');content.append(search,bank)
  for(const group of groups){
    const people=group.memberIds.map(id=>host.state.contacts.find(entry=>entry.id===id)).filter(entry=>Boolean(entry))
    const {section,body}=sectionBlock(group.name,`${people.length}명`,'lp-card lp-contact-group')
    body.append(el('p','lp-copy',people.map(entry=>entry!.name).join(' · ')||'남은 구성원이 없어요. 그룹을 편집해 사람을 추가하세요.'))
    const actions=actionGroup(),edit=button('편집','lp-button lp-button-quiet'),chat=button('그룹 채팅 시작'),save=button(group.bankGroupId?'저장된 캐스트 업데이트':'휴대용 캐스트로 저장','lp-button lp-button-quiet'),remove=button('그룹 제거','lp-button lp-button-danger')
    edit.onclick=()=>host.selectGroup(group.id,'group-config');chat.disabled=group.memberIds.length<2;chat.onclick=()=>host.startGroup(group.name,group.memberIds)
    save.disabled=!people.length||people.some(entry=>entry!.source.kind!=='npc')||host.collectionSaving;save.onclick=()=>host.saveCollection('lumiphone:contact_group_bank',{groupId:group.id})
    if(save.disabled&&people.length)body.append(el('p','lp-copy','휴대용 캐스트에는 Pocket NPC만 담겨요. 연결된 캐릭터는 이 기기에 남아요.'))
    remove.disabled=host.collectionSaving;remove.onclick=()=>host.saveCollection('lumiphone:contact_group_delete',{groupId:group.id})
    actions.append(edit,chat,save,remove);body.append(actions);content.append(section);cards.push({node:section,name:group.name,terms:group.name+' '+people.map(entry=>entry!.name).join(' ')})
  }
  if(!groups.length)content.append(el('p','lp-copy','캐스트, 가족, 팀, 세력을 여기에 정리하세요.'))
  const empty=el('p','lp-copy','일치하는 그룹이 없어요.');empty.hidden=true;content.append(empty)
  search.oninput=()=>{empty.hidden=applyRankedSearch(cards,search.value)>0||!search.value.trim()}
  return page
}
