import { normalizePromptPlacement, type PromptPlacement } from '../../domain/prompt-delivery.js'
import { button, el } from '../shared.js'
import { fieldBlock } from './ui.js'
import type { PhoneState } from '../../types.js'

export function promptPlacementControls(value: PromptPlacement, change: (next: PromptPlacement) => void) {
  const root = el('div', 'lp-settings-section')
  const role = el('select', 'lp-select')
  for (const name of ['system', 'assistant', 'user']) { const option = el('option', '', name[0].toUpperCase() + name.slice(1)); option.value = name; role.append(option) }
  role.value = value.role
  const position = el('select', 'lp-select')
  for (const [key, label] of [['prompt_end', '프롬프트 뒤 (Pocket 기본값)'], ['pre_history', '채팅 기록 앞'], ['post_history', '채팅 기록 뒤'], ['in_history', '지정한 깊이']]) {
    const option = el('option', '', label); option.value = key; position.append(option)
  }
  position.value = value.position
  const depth = el('input', 'lp-input'); depth.type = 'number'; depth.min = '0'; depth.max = '10000'; depth.step = '1'; depth.value = String(value.depth)
  const depthField = fieldBlock('삽입 깊이', depth, '0은 최신 채팅 턴 바로 뒤, 1은 그 앞이에요. 프리셋과 삽입된 블록을 뺀 실제 채팅 턴만 세요. 기록보다 깊으면 가장 오래된 턴 앞에 들어가요.')
  const sync = () => { depthField.hidden = position.value !== 'in_history' }
  const update = () => { const next = normalizePromptPlacement({ role: role.value, position: position.value, depth: depth.value }); depth.value = String(next.depth); sync(); change(next) }
  role.onchange = position.onchange = depth.onchange = update
  depth.oninput = () => change(normalizePromptPlacement({ role: role.value, position: position.value, depth: depth.value }))
  root.append(fieldBlock('메시지 역할', role), fieldBlock('삽입 위치', position, '기록 안에 넣기는 Lumiverse가 표시한 채팅 턴을 사용해요. 프롬프트 뒤는 모든 프리셋 내용 다음인 Pocket의 원래 위치를 유지해요.'), depthField)
  sync()
  return root
}

export function trackerMacroLibrary(state: PhoneState) {
  const section = el('section', 'lp-card lp-tracker-macros')
  section.append(el('h3', 'lp-eyebrow', 'RP 프리셋 매크로'), el('p', 'lp-copy', 'RP 프리셋에 붙여 넣으세요. 트래커 매크로 모드에서만 현재 채팅 기준으로 작동해요. 숨긴 트래커는 제외돼요.'))
  const add = (macro: string, help: string) => {
    const row = el('div', 'lp-settings-section'), copy = button('매크로 복사', 'lp-button lp-button-quiet')
    copy.setAttribute('aria-label', `${macro} 복사`)
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(macro); copy.textContent = '복사됨' }
      catch { copy.textContent = '복사할 매크로 선택'; code.focus() }
    }
    const code = el('code', '', macro); code.tabIndex = 0
    row.append(code, el('p', 'lp-copy', help), copy); section.append(row)
  }
  add('{{pocket_trackers}}', '컨텍스트 프롬프트, 권한, 보이는 모든 트래커 결과.')
  add('{{pocket_tracker::stable_key}}', '단위를 포함한 현재 값 하나. stable_key를 트래커 키로 바꾸세요. 개별 값에는 업데이트 지침이 들어가지 않아요.')
  for (const tracker of state.trackers.filter(entry => entry.visibleToModel)) add(`{{pocket_tracker::${tracker.key}}}`, tracker.label)
  return section
}
