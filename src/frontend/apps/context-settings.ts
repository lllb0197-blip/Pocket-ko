import { normalizePromptDelivery, placementLabel } from '../../domain/prompt-delivery.js'
import { normalizeTrackerContextSettings } from '../../domain/tracker-context.js'
import { promptPlacementControls, trackerMacroLibrary } from '../components/prompt-delivery.js'
import { fieldBlock } from '../components/ui.js'
import { button, el } from '../shared.js'
import type { SettingsViewHost } from './settings.js'

export function contextCategories(host: SettingsViewHost) {
  const { page, content } = host.page('컨텍스트', '출처, 전달 방식, 프롬프트 검토')
  content.classList.add('lp-settings-list')
  for (const [id, title, help] of [
    ['context-sources', '자료 및 시나리오', '캐릭터 프로필, 로어북, 이 세션의 시나리오'],
    ['context-delivery', '롤플레이 전달', '자동 삽입, 메시지 역할, 깊이, 매크로 모드'],
    ['prompt-review', '프롬프트 검토', '메인 롤플레이용으로 준비된 Pocket 블록 읽기'],
    ['tracker-macros', '트래커 매크로', '롤플레이 프리셋에 쓸 트래커 매크로 복사'],
  ]) {
    const row = button('', 'lp-card lp-settings-category')
    const copy = el('span'); copy.append(el('strong', '', title), el('span', 'lp-copy', help))
    row.append(copy, el('span', 'lp-settings-chevron', '›')); row.onclick = () => host.navigate(id); content.append(row)
  }
  return page
}

export function roleplayDelivery(host: SettingsViewHost) {
  const { page, content } = host.page('롤플레이 전달', '이 Pocket 채팅에 저장됨')
  let draft = normalizePromptDelivery(host.promptDraft || host.state.promptSettings)
  const delivery = el('select', 'lp-select')
  for (const [value, label] of [['injection', '자동 삽입'], ['macros', 'RP 프리셋에 매크로로']]) {
    const option = el('option', '', label); option.value = value; delivery.append(option)
  }
  delivery.value = draft.delivery
  const section = el('section', 'lp-card lp-settings-section')
  section.append(el('h3', 'lp-eyebrow', 'Pocket 메모리'), fieldBlock('Pocket 메모리 전달 방식', delivery, '휴대폰 지침, 작성 권한 규칙, 현재 상태, 휴대폰 기록이 포함돼요. 트래커 전달은 따로 설정해요.'))
  const save = button(host.promptPending ? '저장 중…' : '전달 설정 저장')
  save.disabled = delivery.disabled = Boolean(host.promptPending)
  const changed = () => { host.updatePromptDraft?.(draft); save.textContent = '전달 설정 저장' }
  const placement = promptPlacementControls(draft.placement, next => { draft = { ...draft, placement: next }; changed() })
  for (const control of placement.querySelectorAll('input,select')) (control as HTMLInputElement).disabled = Boolean(host.promptPending)
  const macro = el('div', 'lp-settings-section')
  macro.append(el('code', '', '{{pocket_memory}}'), el('p', 'lp-copy', 'RP 프리셋에 붙여 넣으면 Pocket 메모리 위치를 직접 정할 수 있어요. 메모리 매크로 모드에서만 작동해요. 중복되지 않게 한 번만 넣으세요. 역할과 위치는 프리셋이 정해요.'))
  const sync = () => { placement.hidden = draft.delivery === 'macros'; macro.hidden = draft.delivery !== 'macros' }
  delivery.onchange = () => { draft = { ...draft, delivery: delivery.value === 'macros' ? 'macros' : 'injection' }; changed(); sync() }
  save.onclick = () => host.savePromptDraft?.(draft)
  section.append(placement, macro, save); sync(); content.append(section)
  const trackers = normalizeTrackerContextSettings(host.state.trackerSettings)
  const trackerSection = el('section', 'lp-card lp-settings-section')
  const open = button('트래커 전달 설정', 'lp-button lp-button-quiet'); open.onclick = () => host.openTrackerSettings?.()
  trackerSection.append(el('h3', 'lp-eyebrow', '실시간 트래커'), el('p', 'lp-copy', trackers.delivery === 'macros' ? '트래커 매크로 모드가 켜져 있어요.' : `자동 삽입 · ${placementLabel(normalizePromptDelivery({ placement: trackers.placement }).placement)}`), open)
  content.append(trackerSection, el('p', 'lp-copy', '연결 메모와 일회성 참조는 자동 전달과 수신 확인을 유지해요. 메모리 전달 방식을 바꿔도 휴대폰 도구는 꺼지지 않아요.'))
  return page
}

export function promptReview(host: SettingsViewHost) {
  const { page, content } = host.page('프롬프트 검토', 'Pocket → 메인 롤플레이')
  const refresh = button(host.promptReviewPending ? '불러오는 중…' : '프롬프트 검토 새로고침', 'lp-button')
  refresh.disabled = Boolean(host.promptReviewPending); refresh.onclick = () => host.loadPromptReview?.()
  content.append(el('p', 'lp-copy', '저장된 Pocket 설정과 현재 데이터의 읽기 전용 미리보기예요. 전달 방식이나 트래커를 바꿨다면 저장한 뒤 새로고침하세요. 여기에는 Pocket이 보태는 내용만 나와요. 전체 프롬프트와 최종 제공자 형식은 Lumiverse의 Prompt Breakdown에서 볼 수 있어요.'), refresh)
  if (host.promptReviewPending) content.append(el('p', 'lp-copy', '저장된 Pocket 프롬프트 불러오는 중…'))
  else if (host.promptReviewError) { const error = el('p', 'lp-warning', host.promptReviewError); error.setAttribute('role', 'alert'); content.append(error) }
  else if (!host.promptReview) content.append(el('p', 'lp-copy', '새로고침하면 현재 Pocket 블록을 불러와요.'))
  else {
    const review = host.promptReview
    content.append(el('p', 'lp-copy', `${new Date(review.createdAt).toLocaleTimeString()} 검토함`))
    if (!review.enabled) content.append(el('p', 'lp-warning', 'Pocket이 꺼져 있거나 롤플레이 도구가 제한되어 있어요. 이 블록은 전송되지 않아요.'))
    for (const block of review.blocks) {
      const details = el('details', 'lp-card lp-settings-section'); details.open = true
      details.append(el('summary', 'lp-title', block.name), el('p', 'lp-copy', block.delivery === 'macros' ? `매크로 모드 · ${block.macro} · 역할과 위치는 프리셋이 정함` : `${block.delivery === 'conditional' ? '조건부 삽입 · ' : ''}${placementLabel(block.placement)}`))
      const exact = el('pre', 'lp-prompt-review-text', block.content); exact.tabIndex = 0; exact.setAttribute('role', 'region'); exact.setAttribute('aria-label', `${block.name} 프롬프트`)
      details.append(exact); content.append(details)
    }
  }
  content.append(el('p', 'lp-copy', '연결 메모는 해당하는 생성에만 선택되고, 대기 중인 참조는 사용자가 이끄는 턴에만 첨부돼요. 이 화면을 봐도 첨부가 소모되지 않아요. 숨긴 트래커는 제외돼요.'))
  return page
}

export function trackerMacros(host: SettingsViewHost) {
  const { page, content } = host.page('트래커 매크로', 'RP 프리셋에 넣는 실시간 값')
  const active = normalizeTrackerContextSettings(host.state.trackerSettings).delivery === 'macros'
  content.append(el('p', active ? 'lp-copy' : 'lp-warning', active ? '이 Pocket은 트래커 매크로 모드예요.' : '트래커 자동 삽입이 켜져 있어요. 프리셋에서 쓰려면 먼저 트래커 전달을 매크로 모드로 바꾸세요.'))
  const open = button('트래커 전달 설정', 'lp-button'); open.onclick = () => host.openTrackerSettings?.()
  content.append(open, trackerMacroLibrary(host.state))
  return page
}
