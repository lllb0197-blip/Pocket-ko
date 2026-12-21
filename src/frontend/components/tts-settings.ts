import type { DevicePreferences } from '../../types.js'
import { el } from '../shared.js'
import { fieldBlock } from './ui.js'
import { listTtsChoices, listTtsConnections, type TtsChoice, type TtsConnection } from './tts-connection.js'

export function ttsSettings(getSettings: () => DevicePreferences, commit: (mutate: (next: DevicePreferences) => void) => void, onCleanup?: (cleanup: () => void) => void): HTMLElement {
  const panel = el('div')
  const connection = el('select', 'lp-select'); connection.setAttribute('aria-label', '음성 메시지 TTS 연결')
  const status = el('p', 'lp-copy', 'Lumiverse TTS 연결 불러오는 중…')
  const provider = el('div'), browser = el('div')
  const models = el('select', 'lp-select'); models.setAttribute('aria-label', '음성 메시지 TTS 모델')
  const voices = el('select', 'lp-select'); voices.setAttribute('aria-label', '음성 메시지 제공자 목소리')
  const browserVoices = el('select', 'lp-select'); browserVoices.setAttribute('aria-label', '음성 메시지 TTS 목소리')
  let connections: TtsConnection[] = [], disposed = false, request: AbortController | undefined
  const abort = new AbortController()
  onCleanup?.(() => { disposed = true; abort.abort(); request?.abort() })
  const option = (value: string, label: string) => { const item = el('option', '', label); item.value = value; return item }
  const populate = (select: HTMLSelectElement, choices: TtsChoice[], value: string, label: string) => {
    select.replaceChildren(option('', label))
    for (const choice of choices) select.append(option(choice.id, choice.label))
    if (value && !choices.some(choice => choice.id === value)) select.append(option(value, `저장된 선택 · ${value}`))
    select.value = value
  }
  const populateConnections = () => {
    const id = getSettings().ttsConnectionId || ''
    connection.replaceChildren(option('', '브라우저 목소리 · 이 기기에 설치됨'))
    for (const item of connections) connection.append(option(item.id, item.name))
    if (id && !connections.some(item => item.id === id)) connection.append(option(id, '저장된 연결 · 지금은 사용할 수 없음'))
    connection.value = id
  }
  const populateProvider = () => {
    request?.abort()
    const id = getSettings().ttsConnectionId || ''
    provider.hidden = !id; browser.hidden = Boolean(id)
    if (!id) return
    const current = connections.find(item => item.id === id)
    const defaults = { models: `연결 기본값${current?.model ? ` · ${current.model}` : ''}`, voices: `연결 기본값${current?.voice ? ` · ${current.voice}` : ''}` }
    const saved = getSettings().ttsConnectionOptions?.[id]
    populate(models, [], saved?.model || '', defaults.models)
    populate(voices, [], saved?.voice || '', defaults.voices)
    models.disabled = voices.disabled = true
    status.textContent = '모델과 목소리 불러오는 중…'
    const pending = new AbortController(); request = pending
    const load = async (kind: 'models' | 'voices', select: HTMLSelectElement) => {
      try {
        const choices = await listTtsChoices(id, kind, pending.signal)
        if (disposed || request !== pending || getSettings().ttsConnectionId !== id) return false
        populate(select, choices, getSettings().ttsConnectionOptions?.[id]?.[kind === 'models' ? 'model' : 'voice'] || '', defaults[kind])
        select.disabled = false
        return true
      } catch {
        if (!disposed && request === pending) select.disabled = false
        return false
      }
    }
    void Promise.all([load('models', models), load('voices', voices)]).then(results => {
      if (disposed || request !== pending || getSettings().ttsConnectionId !== id) return
      status.textContent = results.every(Boolean) ? '이 선택은 Pocket에만 적용돼요. 재생하면 대본이 이 TTS 제공자에게 전송돼요.' : '일부 선택지를 불러오지 못했어요. 연결 기본값과 저장된 선택은 쓸 수 있어요. Lumiverse에서 연결을 확인하세요.'
    })
  }
  populateConnections(); populateProvider()
  void listTtsConnections(abort.signal).then(items => {
    if (disposed) return
    connections = items; populateConnections(); populateProvider()
    if (!getSettings().ttsConnectionId) status.textContent = items.length ? 'TTS 연결을 고른 뒤 모델과 목소리를 고르세요. 재생하면 대본이 그 제공자에게 전송돼요.' : 'Lumiverse 연결 설정에서 TTS 연결을 추가하거나 설치된 브라우저 목소리를 쓰세요.'
  }).catch(() => { if (!disposed) status.textContent = '이 호스트에서는 Lumiverse TTS 연결을 쓸 수 없어요. 브라우저 목소리는 쓸 수 있어요.' })
  connection.addEventListener('change', () => {
    commit(next => { next.ttsConnectionId = connection.value }); populateProvider()
    if (!connection.value) status.textContent = '브라우저 목소리는 이 기기에 설치된 언어를 사용해요.'
  })
  for (const [select, key] of [[models, 'model'], [voices, 'voice']] as const) select.addEventListener('change', () => {
    const id = getSettings().ttsConnectionId
    if (id) commit(next => { next.ttsConnectionOptions = { ...next.ttsConnectionOptions, [id]: { ...next.ttsConnectionOptions?.[id], [key]: select.value } } })
  })
  const synthesis = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined
  const populateBrowser = () => {
    const available = synthesis?.getVoices() || []
    populate(browserVoices, available.map(item => ({ id: item.voiceURI, label: `${item.name} (${item.lang})` })), getSettings().ttsVoiceURI || '', '자동 · 캐릭터마다 같은 목소리')
  }
  populateBrowser()
  if (synthesis && onCleanup) { synthesis.addEventListener('voiceschanged', populateBrowser); onCleanup(() => synthesis.removeEventListener('voiceschanged', populateBrowser)) }
  browserVoices.addEventListener('change', () => commit(next => { next.ttsVoiceURI = browserVoices.value }))
  provider.append(fieldBlock('TTS 모델', models), fieldBlock('TTS 목소리', voices))
  browser.append(fieldBlock('브라우저 목소리', browserVoices), el('p', 'lp-copy', '자동 선택은 앱 언어를 따르고 캐릭터마다 같은 목소리를 유지해요. 언어는 설치된 목소리에 따라 달라요. 필요한 언어가 없으면 TTS 연결을 쓰세요.'))
  panel.append(fieldBlock('재생용 TTS', connection), provider, browser, status, el('p', 'lp-copy', '소리는 자동으로 재생되지 않아요. 중지를 누르거나 Pocket을 닫으면 재생이 취소돼요.'))
  return panel
}
