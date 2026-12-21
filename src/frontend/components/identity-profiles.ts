import type { IdentityProfile } from '../../domain/identity-profiles.js'
import { button, el } from '../shared.js'

export function identityProfileControls(profiles: IdentityProfile[], kind: IdentityProfile['kind'], contactId: string | undefined, send: (type: string, payload?: Record<string, unknown>) => unknown, readProfile?: () => Record<string, unknown>): HTMLElement {
  const panel = el('section', 'lp-card lp-settings-section lp-identity-library')
  panel.dataset.profileKind = kind
  panel.append(el('strong', '', '재사용 휴대폰 프로필'), el('p', 'lp-copy', '변하지 않는 정체성과 문자 말투를 다른 채팅에서도 쓰게 저장해요. 장면 상태와 휴대폰 기록은 여기에 남아요.'))
  const options = profiles.filter(entry => entry.kind === kind)
  const select = el('select', 'lp-select'); select.setAttribute('aria-label', `저장된 ${kind} 프로필`)
  select.append(new Option(options.length ? '저장된 프로필 선택' : '저장된 프로필이 아직 없어요', ''))
  for (const entry of options) select.append(new Option(entry.name, entry.id))
  const use = button('프로필 사용', 'lp-button lp-button-quiet'); use.disabled = true
  select.addEventListener('change', () => { use.disabled = !select.value })
  use.addEventListener('click', () => send('lumiphone:identity_profile_apply', { profileId: select.value, kind, contactId }))
  const save = button('현재 프로필 저장', 'lp-button')
  save.dataset.identitySave = 'true'
  save.addEventListener('click', () => {
    const requestId = send('lumiphone:identity_profile_save', { kind, contactId, profile: readProfile?.() })
    panel.dataset.identityRequest = String(requestId || '')
    save.textContent = '저장 중…'; save.disabled = true
  })
  const actions = el('div', 'lp-row'); actions.append(save, use); panel.append(select, actions)
  return panel
}

export function refreshIdentityProfileControls(root: HTMLElement, profiles: IdentityProfile[], failed = false): void {
  for (const panel of root.querySelectorAll<HTMLElement>('.lp-identity-library')) {
    const select = panel.querySelector('select')!
    const selected = select.value
    const entries = profiles.filter(entry => entry.kind === panel.dataset.profileKind)
    select.replaceChildren(new Option(entries.length ? '저장된 프로필 선택' : '저장된 프로필이 아직 없어요', ''))
    for (const entry of entries) select.append(new Option(entry.name, entry.id))
    select.value = selected
    const save = panel.querySelector<HTMLButtonElement>('[data-identity-save]')!
    if (save.disabled) { save.disabled = false; save.textContent = failed ? '프로필 저장 다시 시도' : '저장됨 · 다시 저장' }
    delete panel.dataset.identityRequest
  }
}
