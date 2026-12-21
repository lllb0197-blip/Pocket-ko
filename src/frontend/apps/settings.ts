import { contextCategories, roleplayDelivery, promptReview, trackerMacros } from './context-settings.js'
import type { PromptDeliverySettings, PocketPromptReview } from '../../domain/prompt-delivery.js'
import { POCKET_REASONING_OPTIONS } from '../../domain/reasoning.js'
import type { ChatPocketPersona, DevicePreferences, PhoneCapabilities, PhonePalette, PhoneSettings, PhoneState, PocketContextDiagnostics, PocketGenerationInfo, PocketOperationProgress, PocketResolvedWallpapers, SwarmVisualProfile } from '../../types.js'
import { personaWallpaperActive } from '../../domain/wallpaper-scope.js'
import { normalizePreferences, themePalette } from '../../domain/preferences.js'
import { SAMPLER_FIELDS } from '../../domain/samplers.js'
import type { IdentityProfile } from '../../domain/identity-profiles.js'
import { identityProfileControls } from '../components/identity-profiles.js'
import { builtinWallpaperUrl } from '../../domain/wallpapers.js'
import { normalizeJevSettings } from '../../domain/jev.js'
import { controlRow, disclosure, fieldBlock, outgoingSurface } from '../components/ui.js'
import { button, el } from '../shared.js'
import { resolvePocketTouchScrollMode } from '../touch-scroll.js'
import type { PageAction } from '../shared.js'
import { wallpaperImageControl } from '../components/image-picker.js'
import type { PocketImageTarget } from '../components/image-picker.js'
import type { PocketLoreRetrievalLog, PocketImageDiagnosticEntry } from '../../types.js'
import type { FreeformPersona } from '../../domain/freeform.js'
import type { FreeformSession } from '../../domain/freeform.js'
import { ttsSettings } from '../components/tts-settings.js'

type Page = { page: HTMLDivElement; content: HTMLDivElement }
type ActivePersona = { id: string; name: string } | null

export interface SettingsViewHost {
  chooseIconPack?(scope?:'persona'):void
  freeformSession?: FreeformSession | null
  appearanceBases?: FreeformPersona[]
  loreLogs?: PocketLoreRetrievalLog[] | null
  imageDiagnostics?: PocketImageDiagnosticEntry[] | null
  loadImageDiagnostics?(): void
  clearImageDiagnostics?(): void
  loadLoreLogs?(): void
  renameFreeform?(name: string): void
  chooseFreeform?(): void
  copyFreeformToChat?(): void
  identityProfiles?: IdentityProfile[]
  draft: DevicePreferences
  jevKeyConfigured?: boolean
  state: PhoneState
  section: string
  activePersona: ActivePersona
  capabilities: PhoneCapabilities | null
  imageConnections?: Array<{ id: string; name: string }>
  swarmProfile: SwarmVisualProfile | null
  generation: PocketGenerationInfo | null
  resolvedWallpapers: PocketResolvedWallpapers
  promptDraft?: PromptDeliverySettings
  promptPending?: boolean
  promptReview?: PocketPromptReview | null
  promptReviewPending?: boolean
  promptReviewError?: string
  updatePromptDraft?(draft: PromptDeliverySettings): void
  savePromptDraft?(draft: PromptDeliverySettings): void
  loadPromptReview?(): void
  openTrackerSettings?(): void
  contextPreview: PocketContextDiagnostics | null
  personaPreview: ChatPocketPersona | null
  operations: Map<string, PocketOperationProgress>
  page(title: string, subtitle?: string, action?: PageAction): Page
  update(preferences: DevicePreferences, options?: { persist?: boolean; resize?: boolean }): void
  navigate(section: string): void
  send(type: string, payload?: Record<string, unknown>): string
  requestPermissions(): void
  showError(message: string): void
  rerender(): void
  onCleanup?(cleanup: () => void): void
  resumeSetup?(): void
  chooseImage(target: PocketImageTarget, mode: 'gallery' | 'upload' | 'url'): void
  mountModelCombobox(target: HTMLElement, options: { value: string; connection: { kind: 'llm' | 'image'; id?: string }; disabled?: boolean; onChange(value: string): void }): () => void
}

function clone(value: DevicePreferences): DevicePreferences { return structuredClone(value) }

function row(label: string, detail = ''): HTMLDivElement {
  const node = el('div', 'lp-row-between lp-setting-row')
  const copy = el('span'); copy.append(el('strong', '', label)); if (detail) copy.append(el('span', 'lp-copy', detail))
  node.appendChild(copy)
  return node
}

function toggle(label: string, initial: boolean, update: (value: boolean) => void, detail = ''): HTMLDivElement {
  const node = row(label, detail)
  node.dataset.setting = label.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const control = button('', 'lp-toggle'); control.setAttribute('aria-pressed', String(initial)); control.setAttribute('aria-label', label)
  control.addEventListener('click', () => {
    const next = control.getAttribute('aria-pressed') !== 'true'
    control.setAttribute('aria-pressed', String(next)); update(next)
  })
  node.appendChild(control)
  return node
}

function color(label: string, value: string, update: (value: string) => void): HTMLDivElement {
  const node = row(label)
  node.dataset.setting = label.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const control = el('input', 'lp-color-input'); control.type = 'color'; control.value = /^#[0-9a-f]{6}$/i.test(value) ? value : '#8b7dff'
  control.setAttribute('aria-label', label)
  control.addEventListener('input', () => update(control.value)); node.appendChild(control)
  return node
}

/** Both appearance scopes expose the same palette; only the supplied update owns state. */
function themeColorControls(palette: PhonePalette, update: (key: keyof PhonePalette, value: string) => void) {
  const inputs = new Map<keyof PhonePalette, HTMLInputElement>()
  const control = (label: string, key: keyof PhonePalette, accessibleLabel = label) => {
    const node = color(label, palette[key], value => update(key, value))
    const input = node.querySelector('input')!
    input.setAttribute('aria-label', accessibleLabel)
    node.dataset.setting = accessibleLabel.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    inputs.set(key, input)
    return node
  }
  const accent = control('강조색', 'accent')
  accent.classList.add('lp-accent-control')
  const body = el('div', 'lp-palette-sections')
  const bezel = control('베젤', 'bezel')
  bezel.classList.add('lp-palette-bezel')
  body.append(bezel)
  const groups: Array<[string, Array<[string, keyof PhonePalette, string]>]> = [
    ['화면', [['배경', 'background', '화면 배경'], ['표면', 'surface', '화면 표면'], ['글자', 'text', '화면 글자']]],
    ['홈', [['위', 'wallpaperPrimary', '홈 위쪽'], ['아래', 'wallpaperSecondary', '홈 아래쪽']]],
    ['채팅', [['위', 'chatPrimary', '채팅 위쪽'], ['아래', 'chatSecondary', '채팅 아래쪽']]],
  ]
  for (const [label, entries] of groups) {
    const group = el('section', 'lp-palette-group')
    group.setAttribute('aria-label', `${label} 색상`)
    const grid = el('div', 'lp-palette-grid')
    for (const [name, key, accessibleLabel] of entries) grid.append(control(name, key, accessibleLabel))
    group.append(el('h3', 'lp-palette-heading', label), grid)
    body.append(group)
  }
  const advanced = disclosure('고급 테마 색상', body)
  advanced.classList.add('lp-palette-disclosure')
  return {
    accent, advanced,
    sync(next: PhonePalette) { for (const [key, input] of inputs) input.value = next[key] },
  }
}

function slider(label: string, value: number, min: number, max: number, step: number, format: (value: number) => string, update: (value: number) => void, detail = ''): HTMLLabelElement {
  const node = el('label', 'lp-slider-setting'); const head = el('span', 'lp-row-between'); const display = el('strong', '', format(value))
  node.dataset.setting = label.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  head.append(el('span', 'lp-title', label), display)
  const control = el('input'); control.type = 'range'; control.min = String(min); control.max = String(max); control.step = String(step); control.value = String(value)
  control.addEventListener('input', () => { const next = Number(control.value); display.textContent = format(next); update(next) })
  node.append(head, control); if (detail) node.append(el('span', 'lp-copy', detail)); return node
}

function categories(host: SettingsViewHost): HTMLDivElement {
  const { page, content } = host.page('설정', '기기 전체 설정')
  content.classList.add('lp-settings-list')
  const entries = [
    ...(host.freeformSession ? [['freeform', '자유 모드', '상태 정리, 롤플레이 배경, 세션 관리']] : []),
    ['personalization', '개인화', '테마, 배경화면, 페르소나'],
    ['messages', '메시지', '답장, 먼저 보내는 문자, 롤플레이 컨텍스트'],
    ['context', '컨텍스트', '자료, 프롬프트 검토, 삽입 깊이, 매크로'],
    ['generation', 'Pocket 생성', '모델 출처와 연결 진단'],
    ['jev', '트래커 판정', 'LLM 또는 TypeSafe Jev 판정'],
    ['camera', '카메라 및 Swarm Studio', '비주얼 프로필과 매크로 진단'],
    ['notifications', '알림', '종류, 미리보기, 푸시, 소리'],
    ['permissions', '권한', 'Lumiverse 기능 접근'],
    ['data', '데이터 및 백업', '내보내기, 가져오기, 초기화'],
  ]
  for (const [id, label, detail] of entries) {
    const open = button('', 'lp-card lp-settings-category'); open.dataset.settingsCategory = id
    const copy = el('span'); copy.append(el('strong', '', label), el('span', 'lp-copy', detail))
    open.append(copy, el('span', 'lp-settings-chevron', '›')); open.addEventListener('click', () => host.navigate(id)); content.appendChild(open)
  }
  return page
}

function appearance(host: SettingsViewHost): HTMLDivElement {
  let settings = clone(host.draft)
  const commit = (mutate: (next: DevicePreferences) => void, options?: { persist?: boolean; resize?: boolean }) => { const next = clone(settings); mutate(next); settings = normalizePreferences(next); host.update(settings, options); updatePreview() }
  const { page, content } = host.page('외모', '기기 기본값')
  const themes = el('section', 'lp-card lp-settings-section'); themes.append(el('div', 'lp-eyebrow', '테마'))
  const inline = el('select', 'lp-select'); inline.setAttribute('aria-label', '본문 속 휴대폰 모양')
  for (const [value, label] of [['cards', '장면 카드'], ['phone', '전체 휴대폰']] as const) {
    const option = el('option', '', label); option.value = value; option.selected = (settings.inlineAppearance || 'cards') === value; inline.append(option)
  }
  inline.addEventListener('change', () => commit(next => { next.inlineAppearance = inline.value === 'phone' ? 'phone' : 'cards' }))
  content.append(fieldBlock('본문 속 휴대폰 이벤트', inline), el('p', 'lp-copy', '간단한 장면 카드나 작은 휴대폰 모양 중에서 고르세요. 누가 내 캐릭터를 쓸 수 있는지는 바뀌지 않아요.'))
  const themeRow = el('div', 'lp-theme-grid')
  for (const [name, wallpaper] of [['midnight', 'moonrise'], ['porcelain', 'coastal'], ['rose', 'sunset'], ['forest', 'forest'], ['pink', 'pink-hearts'], ['custom', '']] as const) {
    const dot = button('', 'lp-theme-preview'); dot.title = name === 'rose' ? '노을' : name; dot.dataset.theme = name; dot.setAttribute('aria-label', ({ midnight: '검정과 보라 색상 테마', porcelain: '밝은 중간색 테마', rose: '부드러운 주황이 들어간 노을 테마', forest: '검정과 민트 색상 테마', pink: '풍선껌 분홍 테마', custom: '사용자 색상 테마' })[name])
    dot.style.setProperty('--theme-color', name === 'custom' ? settings.colors.accent : themePalette(name).accent)
    const miniature = el('span', 'lp-theme-miniature'); miniature.style.backgroundImage = wallpaper ? 'url(' + JSON.stringify(builtinWallpaperUrl(wallpaper)) + ')' : ''
    miniature.append(el('span', '', '9:41'), el('span', 'lp-theme-miniature-dock', '● ● ●')); dot.append(miniature); if (name === 'custom') dot.append(el('span', 'lp-theme-custom-label', '직접 설정')); const selected = el('span', 'lp-theme-selected', '✓'); selected.setAttribute('aria-hidden', 'true'); dot.append(selected)
    dot.setAttribute('aria-pressed', String(settings.theme === name))
    dot.addEventListener('click', () => commit((next) => { next.theme = name; if (name !== 'custom') { next.colors = themePalette(name); next.homeWallpaper = { ...next.homeWallpaper, source: { kind: 'builtin', wallpaperId: wallpaper }, fit: 'cover', focalX: .5, focalY: .5 } } }))
    themeRow.appendChild(dot)
  }
  themes.appendChild(themeRow)
  const paletteControls = themeColorControls(settings.colors, (key, value) => commit(next => { next.theme = 'custom'; next.colors[key] = value }))
  const wallpapers = el('section', 'lp-card lp-settings-section')
  wallpapers.append(
    el('div', 'lp-eyebrow', '배경화면 이미지'),
    wallpaperImageControl('홈 배경화면', 'device-home', settings.homeWallpaper, host.resolvedWallpapers.deviceHome, {
      choose: host.chooseImage, change: (wallpaper) => commit((next) => { next.homeWallpaper = wallpaper }),
    }),
    wallpaperImageControl('채팅 배경화면', 'device-chat', settings.chatWallpaper, host.resolvedWallpapers.deviceChat, {
      choose: host.chooseImage, change: (wallpaper) => commit((next) => { next.chatWallpaper = wallpaper }),
    }),
  )
  const independent=toggle('모바일과 데스크톱 크기 따로 설정',settings.independentUiScale,value=>{commit(next=>{next.independentUiScale=value});host.rerender()},'모바일과 데스크톱에서 화면 크기를 따로 써요. 끄면 공통 크기로 돌아가요.')
  independent.querySelector('button')!.dataset.appearanceFocus='platform-scale'
  const scaleCard = el('section', 'lp-card lp-settings-section'); scaleCard.append(el('div', 'lp-eyebrow', '크기'))
  const presets = el('div', 'lp-row')
  for (const [label, value] of [['간결하게', .8], ['기본값', 1], ['크게', 1.2]] as const) { const preset = button(label, 'lp-chip'); preset.setAttribute('aria-pressed', String(settings.uiScale === value)); preset.addEventListener('click', () => commit((next) => { next.uiScale = value })); presets.appendChild(preset) }
  scaleCard.append(
    ...(settings.independentUiScale?[]:[presets]),
    independent,
    ...(settings.independentUiScale ? [slider('모바일 화면 크기',settings.mobileUiScale,.7,1.3,.05,value=>`${Math.round(value*100)}%`,value=>commit(next=>{next.mobileUiScale=value})),slider('데스크톱 화면 크기',settings.desktopUiScale,.7,1.3,.05,value=>`${Math.round(value*100)}%`,value=>commit(next=>{next.desktopUiScale=value}))] : []),
    ...(settings.independentUiScale?[]:[slider('화면 크기', settings.uiScale, .7, 1.3, .05, (value) => `${Math.round(value * 100)}%`, (value) => commit((next) => { next.uiScale = value }), '데스크톱과 모바일에서 Pocket 요소의 크기와 간격을 조절해요. 모바일 화면 자체는 줄어들지 않아요.')]),
    slider('데스크톱 휴대폰 여백', settings.desktopPhoneOffset, 0, 160, 4, value => `${value}px`, value => commit(next => { next.desktopPhoneOffset = value }, { resize: true }), '데스크톱 휴대폰과 붙어 있는 가장자리 사이에 빈 공간을 더해요.'),
    slider('데스크톱 휴대폰 크기', settings.handsetScale, .8, 1.25, .05, (value) => `${Math.round(value * 100)}%`, (value) => commit((next) => { next.handsetScale = value }, { resize: true }), '데스크톱에서 보이는 9:18.4 휴대폰의 크기만 조절해요.'),
  )
  const motion = el('section', 'lp-card lp-settings-section'); motion.append(el('div', 'lp-eyebrow', '움직임'))
  const animation = el('select', 'lp-select')
  for (const value of ['spring', 'slide', 'fade', 'none']) { const option = el('option', '', value[0].toUpperCase() + value.slice(1)); option.value = value; option.selected = settings.animation === value; animation.appendChild(option) }
  animation.addEventListener('change', () => commit((next) => { next.animation = animation.value as PhoneSettings['animation'] }))
  motion.append(fieldBlock('애니메이션', animation), slider('애니메이션 시간', settings.animationDurationMs, 0, 700, 20, (value) => `${value} ms`, (value) => commit((next) => { next.animationDurationMs = value })), toggle('움직임 줄이기', settings.reducedMotion, (value) => commit((next) => { next.reducedMotion = value })))
  const dockSide = el('select', 'lp-input'); dockSide.setAttribute('aria-label', '데스크톱 휴대폰 위치')
  for (const [value, label] of [['left', '왼쪽'], ['right', '오른쪽']] as const) {
    const option = el('option', '', label); option.value = value; dockSide.append(option)
  }
  dockSide.value = settings.desktopDockSide
  dockSide.addEventListener('change', () => commit(next => { next.desktopDockSide = dockSide.value === 'right' ? 'right' : 'left' }))
  content.append(fieldBlock('데스크톱 휴대폰 위치', dockSide), el('p', 'lp-copy', '데스크톱에서 휴대폰이 채팅의 어느 쪽에 열릴지 고르세요. 모바일은 항상 전체 화면이에요.'))
  const scrolling = toggle('기본 터치 스크롤', resolvePocketTouchScrollMode(settings.nativeTouchScrollMode) === 'native', (value) => commit((next) => { next.nativeTouchScrollMode = value ? 'native' : 'guarded' }), 'iPhone에서는 기본으로 켜져 있어요. 끄면 스크롤 방지가 다시 적용돼요. Lumiverse Spindle 터치 스크롤 API가 필요하며, 모바일 위젯을 열기 전에도 저장할 수 있어요.')
  const custom = el('section', 'lp-card lp-settings-section'); custom.append(el('div', 'lp-eyebrow', '고급 사용자 CSS'), el('p', 'lp-copy', '이 Pocket 화면과 본문 속 요소에만 적용돼요. 고정으로 쓸 수 있는 속성은 data-pocket-app, data-pocket-thread, data-message-id, data-settings-category, data-setting이에요.'))
  const css = el('textarea', 'lp-textarea lp-code-input'); css.value = settings.customCss; css.placeholder = '.lp-bubble { border-radius: 12px; }'; css.addEventListener('input', () => commit((next) => { next.customCss = css.value }, { persist: false }))
  const apply = button('사용자 CSS 적용', 'lp-button'); apply.addEventListener('click', () => commit((next) => { next.customCss = css.value }))
  custom.append(css, apply)
  const preview = el('div', 'lp-theme-live')
  preview.style.background = settings.colors.background; preview.style.color = settings.colors.text
  preview.append(el('strong', 'lp-theme-preview-header', '알렉스'), el('span', 'lp-copy', '메시지 · 온라인'))
  const incoming = el('span', 'lp-theme-preview-incoming', '퇴근하고 커피 어때?'); preview.append(incoming)
  const sample = el('span', 'lp-message-surface', '곧 봐.'); sample.style.background = outgoingSurface(settings.colors.accent); sample.style.color = '#fff'
  preview.append(sample)
  const updatePreview = () => {
    preview.style.background = settings.colors.background
    preview.style.color = settings.colors.text
    sample.style.background = outgoingSurface(settings.colors.accent)
    incoming.style.background = settings.colors.surface
    paletteControls.sync(settings.colors)
    for (const choice of themeRow.querySelectorAll('button')) choice.setAttribute('aria-pressed', String(choice.dataset.theme === settings.theme))
    themeRow.querySelector<HTMLButtonElement>('button[title="custom"]')?.style.setProperty('--theme-color', settings.colors.accent)
  }
  const iconPacks=button('아이콘 팩','lp-button');iconPacks.dataset.iconPackLauncher='true';iconPacks.onclick=()=>host.chooseIconPack?.()
  content.append(preview, themes, paletteControls.accent, paletteControls.advanced, iconPacks, wallpapers, scaleCard, motion, scrolling, disclosure('사용자 CSS', custom)); return page
}

function persona(host: SettingsViewHost): HTMLDivElement {
  const profile = host.state.pocketPersona
  const { page, content } = host.page('페르소나 및 기기', profile.displayName || host.activePersona?.name || 'Pocket 프로필')
  const authorship = el('select', 'lp-select'); authorship.setAttribute('aria-label', '캐릭터 작성 권한')
  for (const [value, label] of [['roleplay', '롤플레이 — 내 쪽은 내가 써요'], ['impersonation', '대신 쓰기 — AI가 내 쪽도 쓸 수 있어요']] as const) {
    const option = el('option', '', label); option.value = value; option.selected = (host.state.setup.authorship || 'roleplay') === value; authorship.append(option)
  }
  authorship.addEventListener('change', () => host.send('lumiphone:set_authorship', { authorship: authorship.value }))
  content.append(fieldBlock('내 캐릭터는 누가 쓰나요?', authorship), el('p', 'lp-copy', '이 채팅에 적용돼요. Pocket 안에서 직접 보내는 것은 언제든 가능해요.'))
  const identity = el('section', 'lp-card lp-settings-section')
  identity.append(el('div', 'lp-eyebrow', '이 휴대폰은 누가 쓰나요?'))
  const source = el('select', 'lp-select')
  for (const [value, label] of [['lumiverse', 'Lumiverse 페르소나 따르기'], ['manual', 'Pocket 프로필 사용']] as const) {
    const option = el('option', '', label); option.value = value; option.selected = profile.source === value || (profile.source === 'generated' && value === 'manual'); source.appendChild(option)
  }
  if (host.freeformSession) { source.value = 'manual'; source.disabled = true }
  const name = el('input', 'lp-input'); name.placeholder = '표시 이름'; name.value = profile.displayName
  const pronouns = el('input', 'lp-input'); pronouns.placeholder = '인칭 대명사'; pronouns.value = profile.pronouns
  const role = el('input', 'lp-input'); role.placeholder = '역할'; role.value = profile.role
  const phoneProfile = profile.phoneProfile || { personality: '', appearance: '', textingStyle: '' }
  const personality = el('textarea', 'lp-textarea'); personality.placeholder = '성격 — 대화에 드러나는 고정된 특징'; personality.value = phoneProfile.personality
  const appearance = el('textarea', 'lp-textarea'); appearance.placeholder = '최소한의 외모 — 문자에서 언급할 만한 특징만'; appearance.value = phoneProfile.appearance
  const textingStyle = el('textarea', 'lp-textarea'); textingStyle.placeholder = '문자 말투 — 띄어쓰기, 문장 부호, 은어/말투, 이모지/카오모지 습관, 메시지 길이…'; textingStyle.value = phoneProfile.textingStyle
  const canAppear = toggle('휴대폰 참가자로 등장 가능', profile.canAppear, () => {}, '기본은 꺼짐이에요. 사용 중인 페르소나는 연락처로 가져오지 않아요.')
  const fields = el('div', 'lp-fields')
  fields.append(
    fieldBlock('이름', name), fieldBlock('인칭 대명사', pronouns), fieldBlock('역할', role),
    fieldBlock('성격', personality), fieldBlock('최소한의 외모', appearance), fieldBlock('문자 말투', textingStyle),
    canAppear,
  )
  const syncDisabled = () => {
    const disabled = source.value === 'lumiverse'
    for (const control of [name, pronouns, role]) control.disabled = disabled
    // Pocket phone-profile fields are an overlay and remain editable while following Lumiverse Persona.
    canAppear.querySelector('button')!.toggleAttribute('disabled', disabled)
  }
  source.addEventListener('change', syncDisabled); syncDisabled()
  const actions = el('div', 'lp-row')
  const personaOperation = [...host.operations.values()].find((entry) => entry.task === 'persona-profile' && entry.phase !== 'complete' && entry.phase !== 'error')
  const describe = button(personaOperation ? '보강 중…' : 'LLM으로 보강', 'lp-button lp-button-quiet')
  describe.disabled = !host.capabilities?.generation || Boolean(personaOperation)
  const stop = button('보강 중지', 'lp-button lp-button-danger')
  stop.hidden = !personaOperation
  if (personaOperation) { stop.dataset.operationStop = personaOperation.requestId; describe.dataset.operationAction = personaOperation.requestId }
  stop.addEventListener('click', () => host.send('lumiphone:cancel_persona_generation', { operationRequestId: stop.dataset.operationStop }))
  let personaProgress: HTMLDivElement | null = null
  const mountPersonaProgress = (requestId: string, message = '휴대폰 프로필 보강 중…') => {
    personaProgress?.remove()
    personaProgress = el('div', 'lp-operation-progress')
    personaProgress.dataset.operationRequest = requestId
    personaProgress.dataset.phase = 'generating'
    personaProgress.setAttribute('role', 'status')
    const label = el('strong', '', message); label.dataset.operationMessage = 'true'
    personaProgress.append(el('span', 'lp-indeterminate'), label)
    identity.appendChild(personaProgress)
  }
  describe.addEventListener('click', () => {
    describe.disabled = true
    describe.textContent = '보강 중…'
    const requestId = host.send('lumiphone:generate_pocket_persona')
    describe.dataset.operationAction = requestId
    stop.dataset.operationStop = requestId; stop.hidden = false; actions.append(stop)
    mountPersonaProgress(requestId)
  })
  const save = button('프로필 저장', 'lp-button'); save.addEventListener('click', () => host.send('lumiphone:save_pocket_persona', {
    followLumiverse: source.value === 'lumiverse',
    persona: {
      ...profile,
      source: source.value,
      displayName: name.value.trim(),
      pronouns: pronouns.value.trim(),
      role: role.value.trim(),
      phoneProfile: {
        personality: personality.value.trim(),
        appearance: appearance.value.trim(),
        textingStyle: textingStyle.value.trim(),
      },
      canAppear: canAppear.querySelector('button')?.getAttribute('aria-pressed') === 'true',
    },
  }))
  actions.append(describe, save, stop); identity.append(source, fields, actions)
  if (personaOperation) mountPersonaProgress(personaOperation.requestId, personaOperation.message)
  if (host.personaPreview) {
    const preview = el('section', 'lp-card lp-settings-section'); preview.dataset.pocketPersonaPreview = 'true'
    const generatedPhone = host.personaPreview.phoneProfile || { personality: '', appearance: '', textingStyle: '' }
    preview.append(
      el('div', 'lp-eyebrow', '생성된 휴대폰 프로필'),
      el('strong', '', host.personaPreview.displayName),
      el('p', 'lp-copy', [host.personaPreview.pronouns, host.personaPreview.role].filter(Boolean).join(' · ')),
      generatedPhone.personality ? el('p', 'lp-copy', `성격: ${generatedPhone.personality}`) : el('span'),
      generatedPhone.appearance ? el('p', 'lp-copy', `외모: ${generatedPhone.appearance}`) : el('span'),
      generatedPhone.textingStyle ? el('p', 'lp-copy', `문자 말투: ${generatedPhone.textingStyle}`) : el('span'),
    )
    const use = button('프로필 사용', 'lp-button'); use.addEventListener('click', () => host.send('lumiphone:save_pocket_persona', { persona: host.personaPreview })); preview.appendChild(use); identity.appendChild(preview)
  }
  content.appendChild(identity)
  content.append(identityProfileControls(host.identityProfiles || [], 'persona', undefined, host.send, () => ({ name: name.value, pronouns: pronouns.value, role: role.value, identityBrief: profile.identityBrief, phoneProfile: { personality: personality.value, appearance: appearance.value, textingStyle: textingStyle.value } })))
  if (!host.activePersona) return page
  const active = host.activePersona
  if (host.freeformSession) {
    const session=host.freeformSession, base=el('select','lp-select')
    for (const persona of host.appearanceBases || []) base.append(new Option(persona.name,persona.id))
    const baseId=session.appearanceBasePersonaId || session.personaId
    if (!Array.from(base.options).some(o=>o.value===baseId)) base.append(new Option(session.personaName,baseId))
    base.value=baseId; base.dataset.appearanceScope='base'
    base.onchange=()=>host.send('lumiphone:freeform_appearance',{basePersonaId:base.value,independent:session.independentStyling===true})
    content.append(fieldBlock('페르소나 기본 스타일',base,'공통 스타일은 이 페르소나를 따라가요. 편집하면 같은 스타일을 쓰는 모든 휴대폰에 반영돼요.'))
    const independent=toggle('세션별 독립 스타일',session.independentStyling===true,value=>host.send('lumiphone:freeform_appearance',{basePersonaId:base.value,independent:value}),'이 세션의 테마, 배경화면, CSS를 페르소나 기본 스타일과 분리해요. 끄면 다시 기본 스타일을 따라요.')
    independent.querySelector('button')!.dataset.appearanceScope='independent';content.append(independent)
  }
  const current = host.draft.personaAppearance[active.id] || {
    enabled: false, theme: host.draft.theme, colors: clone(host.draft).colors, customCss: '',
    homeWallpaper: { ...structuredClone(host.draft.homeWallpaper), source: null },
    chatWallpaper: { ...structuredClone(host.draft.chatWallpaper), source: null },
  }
  const commit = (mutate: (value: typeof current) => void, persist = true) => { const next = clone(host.draft); const value = structuredClone(next.personaAppearance[active.id] || current); mutate(value); next.personaAppearance[active.id] = value; host.update(next, { persist }); paletteControls.sync(value.colors); theme.value=value.theme }
  const card = el('section', 'lp-card lp-settings-section')
  card.append(el('div', 'lp-eyebrow', host.freeformSession ? '세션 모양' : '페르소나 모양'), toggle(`${active.name}에 사용`, current.enabled, (value) => commit((item) => { item.enabled = value }), '모양에만 적용돼요. 연결과 알림은 기기 전체 설정을 따라요.'))
  const theme = el('select', 'lp-select')
  for (const themeName of ['midnight', 'porcelain', 'rose', 'forest', 'pink', 'custom'] as const) { const option = el('option', '', themeName === 'rose' ? '노을' : themeName); option.value = themeName; option.selected = current.theme === themeName; theme.appendChild(option) }
  theme.addEventListener('change', () => commit((item) => { item.theme = theme.value as PhoneSettings['theme']; if (item.theme !== 'custom') item.colors = themePalette(item.theme) }))
  const paletteControls = themeColorControls(current.colors, (key, value) => commit(item => { item.theme = 'custom'; item.colors[key] = value }))
  const personaWallpapers = el('section', 'lp-settings-section')
  personaWallpapers.append(
    wallpaperImageControl(`${active.name} home`, 'persona-home', current.homeWallpaper, host.resolvedWallpapers.personaHome, {
      choose: host.chooseImage, change: (wallpaper) => commit((item) => { item.homeWallpaper = wallpaper; item.homeWallpaperEnabled = true }),
      inherited:!personaWallpaperActive(current,'home'),defaultResolved:host.resolvedWallpapers.deviceHome,
      inherit:()=>commit(item=>{item.homeWallpaper={...item.homeWallpaper,source:null};item.homeWallpaperEnabled=false}),
    }),
    wallpaperImageControl(`${active.name} chat`, 'persona-chat', current.chatWallpaper, host.resolvedWallpapers.personaChat, {
      choose: host.chooseImage, change: (wallpaper) => commit((item) => { item.chatWallpaper = wallpaper; item.chatWallpaperEnabled = true }),
      inherited:!personaWallpaperActive(current,'chat'),defaultResolved:host.resolvedWallpapers.deviceChat,
      inherit:()=>commit(item=>{item.chatWallpaper={...item.chatWallpaper,source:null};item.chatWallpaperEnabled=false}),
    }),
  )
  const css = el('textarea', 'lp-textarea lp-code-input'); css.placeholder = host.freeformSession ? '세션 전용 Pocket CSS' : '페르소나 전용 Pocket CSS'; css.value = current.customCss; css.addEventListener('input', () => commit((item) => { item.customCss = css.value }, false))
  const apply = button(host.freeformSession ? '세션 CSS 적용' : '페르소나 CSS 적용', 'lp-button'); apply.addEventListener('click', () => commit((item) => { item.customCss = css.value }))
  const iconPacks=button('아이콘 팩','lp-button');iconPacks.dataset.iconPackLauncher='true';iconPacks.onclick=()=>host.chooseIconPack?.('persona')
  card.append(fieldBlock('테마', theme), paletteControls.accent, paletteControls.advanced, iconPacks, personaWallpapers, disclosure(host.freeformSession ? '세션 사용자 CSS' : '페르소나 사용자 CSS', css, apply)); content.appendChild(card); return page
}

function messages(host: SettingsViewHost): HTMLDivElement {
  let settings = clone(host.draft); const commit = (mutate: (next: DevicePreferences) => void) => { const next = clone(settings); mutate(next); settings = normalizePreferences(next); host.update(settings) }
  const { page, content } = host.page('메시지', '생성 및 컨텍스트 연결')
  const voice = el('section', 'lp-card lp-settings-section')
  voice.append(el('div', 'lp-eyebrow', '미디어'), toggle('캐릭터 음성 메시지 허용', settings.voiceMessages !== false, value => commit(next => { next.voiceMessages = value }), '캐릭터가 읽을 수 있는 대본과 함께 음성 메시지를 보낼 수 있어요. 재생을 누르면 고른 TTS로 들려줘요.'))
  voice.append(ttsSettings(() => settings, commit, host.onCleanup))
  voice.append(toggle('캐릭터 사진 생성 허용', settings.characterPictures === true, value => commit(next => { next.characterPictures = value }), '캐릭터가 개인·그룹 채팅에서 사진을 만들어 보낼 수 있어요. 카메라의 이미지 생성 연결을 사용해요.'))
  content.append(voice)
  const replies = el('section', 'lp-card lp-settings-section'); replies.append(el('div', 'lp-eyebrow', '답장 방식'), toggle('내 DM 이후 답장 여부 결정', settings.autoReplyAfterSend, (value) => commit((next) => { next.autoReplyAfterSend = value })), el('p', 'lp-copy', '누군가 오는 중일 때, 20초 동안 입력이나 새 메시지가 없으면 메인 롤플레이를 이어가요. \'도착 장면으로 이어가기\'를 누르면 바로 시작돼요. 시간이 지났다고 \'여기 있음\'으로 바뀌지는 않아요.'))
  const cadence = el('select', 'lp-select'); for (const [value, label] of [['instant', '즉시'], ['quick', '빠르게'], ['natural', '자연스럽게'], ['relaxed', '느긋하게']] as const) { const option = el('option', '', label); option.value = value; option.selected = settings.replyCadence === value; cadence.appendChild(option) }; cadence.addEventListener('change', () => commit((next) => { next.replyCadence = cadence.value as DevicePreferences['replyCadence'] })); replies.append(fieldBlock('보낸 메시지 대기 시간', cadence), el('p', 'lp-copy', '이 시간 안에 보낸 메시지는 한 묶음으로 보고 답장을 한 번만 결정해요. 입력 중이거나 입력창을 누르고 있으면 결정을 미뤄요.'))
  const ambient = el('select', 'lp-select'); for (const [value, label] of [['off', '꺼짐'], ['sparse', '드물게'], ['normal', '보통']] as const) { const option = el('option', '', label); option.value = value; option.selected = settings.ambientMessaging === value; ambient.appendChild(option) }; ambient.addEventListener('change', () => commit((next) => { next.ambientMessaging = ambient.value as DevicePreferences['ambientMessaging'] })); replies.append(fieldBlock('먼저 보내는 메시지', ambient), el('p', 'lp-copy', '먼저 말 걸기를 켠 대화가 얼마나 적극적인지 정해요. 일반 롤플레이에서는 연락처의 여기 있음/없음 아래에서 프로필별로, 자유 모드에서는 설정 → 자유 모드에서 세션 전체를 켜세요. \'드물게\'는 간격이 길고, \'보통\'은 안부, 후속 이야기, 질문, 밈, 잡담을 허용해요.'))
  const ambientInterval = el('input', 'lp-input'); ambientInterval.type = 'number'; ambientInterval.min = '1'; ambientInterval.max = '240'; ambientInterval.step = '1'; ambientInterval.value = String(settings.ambientScheduleMinutes); ambientInterval.setAttribute('aria-label', '먼저 말 걸기 확인 간격 (분)'); ambientInterval.disabled = settings.ambientMessaging === 'off' || !settings.ambientScheduleEnabled; ambientInterval.addEventListener('change', () => { const value = Math.min(240, Math.max(1, Math.round(Number(ambientInterval.value) || 30))); ambientInterval.value = String(value); commit((next) => { next.ambientScheduleMinutes = value }) })
  const ambientScheduler = toggle('예약된 먼저 말 걸기 확인', settings.ambientScheduleEnabled, (value) => { commit((next) => { next.ambientScheduleEnabled = value }); ambientInterval.disabled = ambient.value === 'off' || !value }, '먼저 말 걸기를 켠 프로필과 자유 모드 세션의 전체 스위치예요. 대화가 열려 있지 않아도 각자 타이머가 유지돼요. 확인할 때마다 모델에 한 번 요청하며, 아무도 문자하지 않기로 할 수도 있어요.'); ambient.addEventListener('change', () => { ambientInterval.disabled = ambient.value === 'off' || !settings.ambientScheduleEnabled }); replies.append(ambientScheduler, fieldBlock('먼저 말 걸기 확인 간격 (실제 분)', ambientInterval))
  replies.append(toggle('턴 이후 동기화 상태 표시', settings.showReconciliationStatus, (value) => commit((next) => { next.showReconciliationStatus = value }), '표시만 바뀌어요. 숨겨도 롤플레이 턴 이후 세계 상태 정리는 계속돼요.'))
  const context = el('section', 'lp-card lp-settings-section'); context.append(el('div', 'lp-eyebrow', '롤플레이 컨텍스트'))
  const mode = el('select', 'lp-select'); for (const [value, label] of [['off', '꺼짐'], ['recent', '최근 RP'], ['story', '이야기 컨텍스트'], ['smart', '스마트']] as const) { const option = el('option', '', label); option.value = value; option.selected = settings.roleplayContextMode === value; mode.appendChild(option) }; mode.addEventListener('change', () => commit((next) => { next.roleplayContextMode = mode.value as DevicePreferences['roleplayContextMode'] }))
  const explanations: Record<string, string> = {
    off: '끄기 — 답장에 간단한 인물 정보와 Pocket 대화만 사용해요.',
    recent: '최근 RP — 확정된 Lumiverse 대화의 마지막 일부를 포함해요.',
    story: '이야기 — 대화 원문 없이 Pocket 타임라인, 트래커, 날씨, 고정한 메모를 포함해요.',
    smart: '스마트 — 대화나 현재 장면에 필요할 때 이야기와 최근 RP를 함께 써요.',
  }
  const explanation = el('p', 'lp-copy', explanations[settings.roleplayContextMode]); mode.addEventListener('change', () => { explanation.textContent = explanations[mode.value] })
  const previewSelect = el('select', 'lp-select')
  for (const conversation of host.state.conversations) { const option = el('option', '', conversation.title, true); option.value = conversation.id; previewSelect.appendChild(option) }
  const preview = button('실제 컨텍스트 미리보기', 'lp-button lp-button-quiet'); preview.disabled = !host.state.conversations.length; preview.addEventListener('click', () => host.send('lumiphone:preview_context', { conversationId: previewSelect.value }))
  context.append(mode, explanation, slider('최근 롤플레이 메시지', settings.recentRoleplayMessages, 0, 20, 1, String, (value) => commit((next) => { next.recentRoleplayMessages = value }), '최근 RP와 스마트 모드에서 쓰는 채팅 기록의 개수예요.'), previewSelect, preview)
  if (host.contextPreview) {
    const diagnostic = host.contextPreview
    const details = el('details', 'lp-context-preview'); details.open = true; details.appendChild(el('summary', '', `실제 컨텍스트 · 약 ${diagnostic.estimatedTokens} 토큰`))
    const stats = el('div', 'lp-context-stats')
    for (const [label, value] of [
      ['인물 정체성', `${diagnostic.actorIdentityChars} chars`],
      ['장면 정보', `${diagnostic.sceneSnapshot.chars}자 · ${diagnostic.sceneSnapshot.stale ? '오래됨' : '최신'} · ${diagnostic.sceneSnapshot.sourceMessageIndex}번째 턴`],
      ['휴대폰 대화', `메시지 ${diagnostic.phoneThread.count}개 · ${diagnostic.phoneThread.chars}/${diagnostic.phoneThread.budget}자`],
      ['최근 RP', `메시지 ${diagnostic.recentRoleplay.count}개 · ${diagnostic.recentRoleplay.chars}/${diagnostic.recentRoleplay.budget}자`],
      ['이야기', `사실 ${diagnostic.story.count}개 · ${diagnostic.story.chars}/${diagnostic.story.budget}자`],
      ['합계', `${diagnostic.totalChars} chars`],
    ]) stats.appendChild(row(label, value))
    const anchors = el('p', 'lp-copy', `기준 최신: ${diagnostic.authoritativeLatest.id || '없음'} (#${diagnostic.authoritativeLatest.index}) · 포함된 최신: ${diagnostic.includedLatest.id || '없음'} (#${diagnostic.includedLatest.index})`)
    details.append(stats, anchors)
    if (diagnostic.freshnessWarning) details.appendChild(el('p', 'lp-warning', diagnostic.freshnessWarning))
    const advanced = el('details'); advanced.append(el('summary', '', '정리 후 조립된 블록 원문'))
    const exact = el('pre', 'lp-context-exact', diagnostic.assembled)
    const copy = button('복사', 'lp-button lp-button-quiet'); copy.addEventListener('click', () => void navigator.clipboard.writeText(diagnostic.assembled))
    advanced.append(exact, copy); details.appendChild(advanced); context.appendChild(details)
  }
  content.append(replies, context); return page
}

function generation(host: SettingsViewHost): HTMLDivElement {
  let settings = host.draft; const commit = (mutate: (next: DevicePreferences) => void) => { const next = clone(settings); mutate(next); settings = next; host.update(next) }
  const { page, content } = host.page('Pocket 생성', '텍스트 모델 출처')
  const card = el('section', 'lp-card lp-settings-section')
  const mode = el('select', 'lp-select'); for (const [value, label] of [['roleplay', '롤플레이 모델 따르기'], ['sidecar', 'Pocket 보조 모델']] as const) { const option = el('option', '', label); option.value = value; option.selected = settings.generationMode === value; mode.appendChild(option) }
  const connections = el('select', 'lp-select'); const none = el('option', '', '연결 선택'); none.value = ''; connections.appendChild(none); for (const entry of host.generation?.connections || []) { const option = el('option', '', `${entry.name} · ${entry.model || entry.provider}`); option.value = entry.id; option.selected = settings.sidecarConnectionId === entry.id; connections.appendChild(option) }; connections.disabled = settings.generationMode !== 'sidecar'
  mode.addEventListener('change', () => { commit((next) => { next.generationMode = mode.value === 'sidecar' ? 'sidecar' : 'roleplay' }); host.rerender() }); connections.addEventListener('change', () => { commit((next) => { next.sidecarConnectionId = connections.value; next.sidecarModelOverride = '' }); host.rerender() })
  const modelMount = el('div', 'lp-model-combobox')
  host.mountModelCombobox(modelMount, {
    value: settings.sidecarModelOverride,
    connection: { kind: 'llm', id: settings.sidecarConnectionId || undefined },
    disabled: settings.generationMode !== 'sidecar' || !settings.sidecarConnectionId,
    onChange: (value) => commit((next) => { next.sidecarModelOverride = value }),
  })
  const effective = host.generation?.effective; const effectiveModel = settings.generationMode === 'sidecar' && settings.sidecarModelOverride ? `${settings.sidecarModelOverride} (직접 지정)` : effective?.model || '모델 미설정'; const effectiveCard = el('div', 'lp-generation-effective'); effectiveCard.dataset.pocketGenerationEffective = 'true'; effectiveCard.append(el('strong', '', effective?.name || '사용 중인 연결 없음'), el('span', 'lp-copy', effective ? `${effective.provider} · ${effectiveModel}` : 'Lumiverse에서 LLM 연결을 설정하세요.'))
  const test = button('Pocket 생성 테스트', 'lp-button'); test.dataset.pocketGenerationTest = 'true'; test.disabled = !host.capabilities?.generation; test.addEventListener('click', () => host.send('lumiphone:test_generation', { generationMode: mode.value, sidecarConnectionId: connections.value, sidecarModelOverride: settings.sidecarModelOverride }))
  card.append(toggle('자동 재시도', settings.automaticGenerationRetry, value => commit(next => { next.automaticGenerationRetry = value }), '출력이 잘리면 한 번 다시 시도해요. 끄면 직접 다시 시도해야 해요.'))
  const diagnostic = el('p', 'lp-copy', '아직 테스트하지 않았어요.'); diagnostic.dataset.pocketGenerationDiagnostic = 'true'
  const run = [...(host.generation?.history || [])].reverse().find((entry) => entry.task === 'connection-test'); if (run) diagnostic.textContent = run.status === 'started' ? '● 테스트 중…' : run.status === 'completed' ? `✓ 성공 · ${run.latencyMs ?? 0} ms · ${run.connectionName} / ${run.model}` : `실패 · ${run.error || '알 수 없는 제공자 오류'}`
  card.append(fieldBlock('생성 방식', mode), fieldBlock('연결 프로필', connections), controlRow('모델 직접 지정', modelMount), el('p', 'lp-copy', '비워 두면 선택한 연결 프로필의 모델을 사용해요.'), effectiveCard, test, diagnostic)
  const activeConnectionId = settings.generationMode === 'sidecar' ? settings.sidecarConnectionId : (host.generation?.connections.find(entry => entry.isDefault)?.id || effective?.id || '')
  const tokenLimit = el('input', 'lp-input'); tokenLimit.type = 'number'; tokenLimit.min = '128'; tokenLimit.max = '262144'; tokenLimit.step = '1'; tokenLimit.placeholder = 'Pocket 기본값'; tokenLimit.disabled = !activeConnectionId
  tokenLimit.value = settings.generationConnectionMaxTokens?.[activeConnectionId] ? String(settings.generationConnectionMaxTokens[activeConnectionId]) : ''
  tokenLimit.onchange = () => {
    if (!tokenLimit.checkValidity()) { tokenLimit.reportValidity(); return }
    commit(next => { next.generationConnectionMaxTokens = { ...next.generationConnectionMaxTokens }; if (tokenLimit.value.trim()) next.generationConnectionMaxTokens[activeConnectionId] = Number(tokenLimit.value); else delete next.generationConnectionMaxTokens[activeConnectionId] })
  }
  const tokenHelp = el('p', 'lp-copy', '이 연결에 저장돼요. 추론이 꺼짐이어도 숨은 사고 토큰을 포함해요. 비워 두면 Pocket의 작업별 기본값을 써요.'); tokenHelp.id = 'lp-generation-token-help'; tokenLimit.setAttribute('aria-describedby', tokenHelp.id)
  card.append(fieldBlock('출력 토큰 한도', tokenLimit), tokenHelp)
  const reasoning = el('select', 'lp-select')
  for (const [value, label] of POCKET_REASONING_OPTIONS) { const option = el('option', '', label); option.value = value; reasoning.append(option) }
  reasoning.value = settings.reasoningEffort || 'off'
  reasoning.addEventListener('change', () => commit(next => { next.reasoningEffort = reasoning.value as DevicePreferences['reasoningEffort'] }))
  card.append(fieldBlock('추론 강도', reasoning, '메시지와 Lumistry 채팅을 포함한 Pocket 글 생성에 적용돼요. 끄거나 낮게 두면 짧은 답장이 출력 한도를 넘지 않는 데 도움이 돼요. 지원 여부는 제공자마다 달라요. Lumistry 프로필 작성은 따로 설정해요.'))
  const samplers = el('div', 'lp-settings-section')
  samplers.append(el('p', 'lp-copy', '어느 방식이든 Pocket 글 생성에 적용돼요. 기본값은 기존 생성 설정을 유지해요. 지원 여부는 제공자마다 달라요.'))
  const refreshers: Array<() => void> = []
  const hints: Record<string, number> = { temperature: 1, top_p: 0.95, top_k: 0, min_p: 0, frequency_penalty: 0, presence_penalty: 0, repetition_penalty: 0 }
  for (const [key, label, min, max, step] of SAMPLER_FIELDS) {
    const row = el('div', 'lp-style-control')
    const input = el('input'); input.type = 'range'; input.min = String(min); input.max = String(max); input.step = String(step); input.dataset.pocketSampler = key
    const value = el('span', 'lp-copy')
    const reset = button('기본값', 'lp-button lp-button-quiet'); reset.setAttribute('aria-label', `${label} 기본값 사용`)
    const refresh = () => {
      const saved = settings.samplerOverrides?.[key]
      input.value = String(saved ?? hints[key]); value.textContent = saved === undefined ? '기본값' : String(saved)
      reset.disabled = saved === undefined
    }
    const head = el('div', 'lp-row-between'); head.append(value, reset)
    input.addEventListener('input', () => { commit(next => { next.samplerOverrides = { ...next.samplerOverrides, [key]: Number(input.value) } }); refresh() })
    reset.addEventListener('click', () => { commit(next => { next.samplerOverrides = { ...next.samplerOverrides }; delete next.samplerOverrides[key] }); refresh() })
    row.append(fieldBlock(label, input), head); samplers.append(row); refreshers.push(refresh); refresh()
  }
  const reset = button('샘플러 기본값 사용', 'lp-button lp-button-quiet')
  reset.addEventListener('click', () => { commit(next => { next.samplerOverrides = {} }); for (const refresh of refreshers) refresh() })
  samplers.append(reset)
  card.appendChild(disclosure('샘플러 직접 설정', samplers))
  if (!host.state.setup.initialized && host.resumeSetup) {
    const resume = button('Pocket 설정 계속하기', 'lp-button'); resume.addEventListener('click', host.resumeSetup); card.append(resume)
  }
  content.appendChild(card); return page
}

function camera(host: SettingsViewHost): HTMLDivElement {
  let settings = host.draft; const commit = (mutate: (next: DevicePreferences) => void, persist = true) => { const next = clone(settings); mutate(next); settings = next; host.update(next, { persist }) }
  const { page, content } = host.page('카메라 및 Swarm Studio', '비주얼 프로필')
  const swarm = el('section', 'lp-card lp-settings-section'); swarm.append(el('div', 'lp-eyebrow', 'Swarm Studio'), toggle('사용 중인 프로필 동기화', settings.useSwarmProfile, (value) => {
    const next = clone(settings); next.useSwarmProfile = value; settings = next; host.update(next, { persist: false }); host.send('lumiphone:save_preferences', { preferences: next })
  }))
  const characterPositive = toggle('캐릭터 긍정 프롬프트 포함', settings.includeStudioCharacterPositive, (value) => commit(next => { next.includeStudioCharacterPositive = value }))
  const characterPositiveHelp = el('p', 'lp-copy', 'Pocket에만 적용돼요. 캐릭터가 나오는 Pocket 사진에 연결된 Studio 캐릭터의 긍정 프롬프트를 더하며, Studio의 자동 출력 설정은 바뀌지 않아요.')
  const status = el('p', 'lp-copy', host.swarmProfile?.status === 'connected' ? `연결됨 · ${host.swarmProfile.checkpoint || '프로필 매크로 확인됨'}` : host.swarmProfile?.status === 'error' ? `오류 · ${host.swarmProfile.error}` : host.swarmProfile?.status === 'disabled' ? 'Swarm 프로필 동기화가 꺼져 있어요.' : '이 캐릭터/페르소나에서 Swarm Studio 매크로를 찾지 못했어요.'); status.dataset.pocketSwarmStatus = 'true'; status.dataset.status = host.swarmProfile?.status || 'not-detected'
  const refresh = button('프로필 새로고침', 'lp-button'); refresh.addEventListener('click', () => host.send('lumiphone:get_swarm_profile'))
  const diagnostics = el('details', 'lp-swarm-diagnostics'); diagnostics.appendChild(el('summary', '', '매크로 진단'))
  for (const name of ['char_base', 'persona_base', 'swarm_negative', 'swarm_preset', 'swarm_checkpoint', 'swarm_aspect', 'swarm_loras'] as const) { const field = host.swarmProfile?.fields?.[name]; const row = el('div', 'lp-swarm-macro'); row.append(el('strong', '', `${name} · ${field?.detected ? `${field.length}자` : '비어 있음'}`)); if (field?.detected) row.append(el('p', '', field.preview)); row.dataset.pocketSwarmMacro = name; diagnostics.appendChild(row) }
  const diagnosticLog = button('생성 진단', 'lp-button lp-button-quiet'); diagnosticLog.addEventListener('click', () => host.navigate('image-diagnostics'))
  swarm.append(characterPositive, characterPositiveHelp, status, refresh, diagnostics, diagnosticLog)
  const defaults = el('section', 'lp-card lp-settings-section')
  defaults.append(el('div', 'lp-eyebrow', '카메라 기본값'), el('p', 'lp-copy', '연결과 체크포인트를 비워 두면 Lumiverse의 프리셋, 워크플로, LoRA 구성을 사용해요. 저장한 값은 카메라에서 바꾸지 않는 한 모든 Pocket 사진에 적용돼요.'))
  const native = button('Lumiverse 이미지 설정', 'lp-button lp-button-quiet')
  native.addEventListener('click', () => host.send('lumiphone:open_native_image_settings'))
  defaults.append(native, toggle('사진 설명 보강', settings.sceneEnhancer, value => commit(next => { next.sceneEnhancer = value })))
  const manual = el('section', 'lp-card lp-settings-section'); manual.append(el('div', 'lp-eyebrow', '프롬프트 및 제공자 직접 설정'))
  const positive = el('textarea', 'lp-textarea'); positive.placeholder = '긍정 / 캐릭터 스타일'; positive.value = settings.manualVisualProfile.positive
  const negative = el('textarea', 'lp-textarea'); negative.placeholder = '부정 프롬프트'; negative.value = settings.manualVisualProfile.negative
  let modelValue = settings.manualVisualProfile.model
  const model = el('div', 'lp-model-combobox')
  const connection = el('select', 'lp-select'); connection.dataset.pocketImageConnection = 'true'
  connection.append(new Option('Lumiverse 따르기', ''))
  for (const entry of host.imageConnections || []) connection.append(new Option(entry.name, entry.id))
  if (settings.manualVisualProfile.connectionId && !(host.imageConnections || []).some(entry => entry.id === settings.manualVisualProfile.connectionId)) connection.append(new Option('저장된 연결', settings.manualVisualProfile.connectionId))
  connection.value = settings.manualVisualProfile.connectionId
  const modelField = el('div', 'lp-field'); modelField.append(controlRow('체크포인트 직접 지정', model))
  let stopModel: (() => void) | undefined
  const mountModel = () => { stopModel?.(); stopModel = host.mountModelCombobox(model, { value: modelValue, connection: { kind: 'image', id: connection.value || undefined }, onChange: value => { modelValue = value; commit(next => { next.manualVisualProfile.model = value }, false) } }) }
  mountModel()
  connection.addEventListener('change', () => { modelValue = ''; commit(next => { next.manualVisualProfile.connectionId = connection.value; next.manualVisualProfile.model = '' }, false); mountModel() })
  const follow = button('Lumiverse 기본값 따르기', 'lp-button lp-button-quiet')
  follow.addEventListener('click', () => { connection.value = ''; modelValue = ''; commit(next => { next.manualVisualProfile.connectionId = ''; next.manualVisualProfile.model = '' }); mountModel() })
  const saveDefaults = button('카메라 기본값 저장', 'lp-button')
  saveDefaults.addEventListener('click', () => commit(next => { next.manualVisualProfile.connectionId = connection.value; next.manualVisualProfile.model = modelValue.trim() }))
  defaults.append(fieldBlock('이미지 연결', connection), modelField, saveDefaults, follow)
  const loras = el('textarea', 'lp-textarea'); loras.placeholder = 'LoRA 구성: 이름 | 가중치'; loras.value = settings.manualVisualProfile.loras.map((item) => `${item.name} | ${item.weight}`).join('\n')
  const parameters = el('textarea', 'lp-textarea lp-code-input'); parameters.placeholder = '제공자 매개변수 JSON'; parameters.value = Object.keys(settings.manualVisualProfile.parameters).length ? JSON.stringify(settings.manualVisualProfile.parameters, null, 2) : ''
  for (const control of [positive, negative, loras, parameters]) control.addEventListener('input', () => commit((next) => { next.manualVisualProfile.positive = positive.value; next.manualVisualProfile.negative = negative.value; next.manualVisualProfile.model = modelValue; next.manualVisualProfile.connectionId = connection.value }, false))
  const apply = button('직접 만든 프로필 적용', 'lp-button'); apply.addEventListener('click', () => { let parsed: Record<string, unknown> = {}; try { parsed = parameters.value.trim() ? JSON.parse(parameters.value) : {} } catch { host.showError('제공자 매개변수는 올바른 JSON이어야 해요.'); return }; commit((next) => { next.manualVisualProfile.positive = positive.value.trim(); next.manualVisualProfile.negative = negative.value.trim(); next.manualVisualProfile.model = modelValue.trim(); next.manualVisualProfile.connectionId = connection.value.trim(); next.manualVisualProfile.loras = loras.value.split('\n').flatMap((line) => { const [name, raw] = line.split('|').map((part) => part.trim()); if (!name) return []; const weight = Number(raw); return [{ name, weight: Number.isFinite(weight) ? weight : 1 }] }); next.manualVisualProfile.parameters = parsed }) })
  manual.append(positive, negative, loras, parameters, apply); content.append(defaults, swarm, disclosure('고급 직접 설정', manual)); return page
}

function jevSettings(host: SettingsViewHost): HTMLDivElement {
  const settings = normalizeJevSettings(host.draft.jev)
  const { page, content } = host.page('트래커 판정', 'LLM 연결 또는 TypeSafe Jev')
  const card = el('section', 'lp-card lp-settings-section')
  const provider = el('select', 'lp-select')
  for (const [value, label] of [['llm', 'Lumiverse LLM 연결'], ['typesafe', 'TypeSafe Jev API']]) {
    const option = el('option', '', label); option.value = value; provider.append(option)
  }
  provider.value = settings.provider
  const model = el('input', 'lp-input'); model.value = settings.model
  const enabled = el('input'); enabled.type = 'checkbox'; enabled.checked = settings.enabled
  const automatic = el('input'); automatic.type = 'checkbox'; automatic.checked = settings.autoAfterTurn
  const native = el('div', 'lp-settings-section')
  const key = el('input', 'lp-input'); key.type = 'password'; key.autocomplete = 'new-password'
  key.placeholder = host.jevKeyConfigured ? '키가 저장되어 있어요. 바꾸려면 새 키를 입력하세요' : 'TypeSafe API 키 입력'
  const keyStatus = el('p', 'lp-copy', host.jevKeyConfigured ? 'API 키가 호스트에 저장되어 있어요.' : '저장된 TypeSafe API 키가 없어요.')
  keyStatus.dataset.pocketJevKeyStatus = 'true'; keyStatus.setAttribute('role', 'status')
  const saveKey = button('API 키 저장'); saveKey.addEventListener('click', () => {
    if (!key.value.trim()) { host.showError('TypeSafe API 키를 입력하세요.'); return }
    host.send('lumiphone:jev_save_key', { apiKey: key.value.trim() }); key.value = ''
  })
  const clearKey = button('API 키 제거', 'lp-button lp-button-quiet'); clearKey.addEventListener('click', () => host.send('lumiphone:jev_save_key', { apiKey: '' }))
  native.append(fieldBlock('TypeSafe 모델', model, '기본값: jev-latest.'), fieldBlock('TypeSafe API 키', key, '호스트에 사용자별로 저장되며 Pocket 내보내기에 포함되지 않아요.'), keyStatus, saveKey, clearKey)
  const llm = el('p', 'lp-copy', 'Pocket의 연결 탭에서 고른 연결과 모델을 사용해요. nano나 OpenRouter 같은 보조 모델도 포함돼요. LLM의 확신도는 추정치이고 TypeSafe는 자체 확신도를 제공해요.')
  const sync = () => { native.hidden = provider.value !== 'typesafe'; llm.hidden = provider.value !== 'llm'; native.style.display = native.hidden ? 'none' : ''; llm.style.display = llm.hidden ? 'none' : '' }
  provider.addEventListener('change', sync); sync()
  card.append(el('p', 'lp-copy', '판정할 때 최근 이야기 메시지 6개와 선택한 트래커 대상을 고른 제공자에게 보내요. 확신도가 낮거나 실패하면 현재 값을 유지해요.'), fieldBlock('제공자', provider), controlRow('트래커 판정 켜기', enabled), controlRow('이야기 턴 이후 평가', automatic), llm, native)
  const apply = button('판정 설정 저장'); apply.addEventListener('click', () => {
    if (provider.value === 'typesafe' && !/^jev-[a-zA-Z0-9._-]+$/.test(model.value.trim())) { host.showError('TypeSafe Jev 모델 ID를 입력하세요. 예: jev-latest'); return }
    const next = clone(host.draft); next.jev = normalizeJevSettings({ provider: provider.value, enabled: enabled.checked, autoAfterTurn: automatic.checked, model: model.value }); host.update(next)
  })
  const evaluate = button('트래커 평가', 'lp-button lp-button-quiet'); evaluate.addEventListener('click', () => host.send('lumiphone:jev_evaluate'))
  card.append(apply, evaluate); content.append(card)
  return page
}

function notifications(host: SettingsViewHost): HTMLDivElement {
  const settings = host.draft; const commit = (mutate: (next: DevicePreferences) => void) => { const next = clone(settings); mutate(next); host.update(next) }
  const { page, content } = host.page('알림', '기기 전체 동작'); const card = el('section', 'lp-card lp-settings-section')
  card.append(toggle('메시지 알림', settings.notifyMessages, (value) => commit((next) => { next.notifyMessages = value })), toggle('연락처 알림', settings.notifyContacts, (value) => commit((next) => { next.notifyContacts = value })), toggle('트래커 알림', settings.notifyTrackers, (value) => commit((next) => { next.notifyTrackers = value })), toggle('알림 미리보기 표시', settings.notificationPreviews, (value) => commit((next) => { next.notificationPreviews = value })), toggle('알림 소리', settings.notificationSounds, (value) => commit((next) => { next.notificationSounds = value }), '호스트가 소리를 지원할 때 쓰이는 항목이에요.'), toggle('시스템 푸시 알림', settings.pushNotifications, (value) => commit((next) => { next.pushNotifications = value })))
  content.appendChild(card); return page
}

function permissions(host: SettingsViewHost): HTMLDivElement {
  const { page, content } = host.page('권한', 'Lumiverse 접근'); const grid = el('div', 'lp-permission-grid'); const caps = host.capabilities
  for (const [label, granted] of [['생성', caps?.generation], ['모델 도구', caps?.tools], ['프롬프트 메모리', caps?.interceptor], ['갤러리', caps?.images], ['외부 이미지', caps?.corsProxy], ['카메라', caps?.imageGen], ['떠 있는 휴대폰', caps?.panels], ['캐릭터', caps?.characters], ['페르소나', caps?.personas], ['장면 동기화', caps?.sceneSync], ['푸시', caps?.push]] as Array<[string, unknown]>) { const cell = el('div', 'lp-permission', label); cell.dataset.granted = String(Boolean(granted)); grid.appendChild(cell) }
  const manage = button('권한 요청 또는 업데이트', 'lp-button'); manage.addEventListener('click', () => host.requestPermissions()); content.append(grid, manage); return page
}

function data(host: SettingsViewHost): HTMLDivElement {
  const { page, content } = host.page('데이터 및 백업', '이 롤플레이와 이 기기'); const card = el('section', 'lp-card lp-settings-section'); card.append(el('p', 'lp-copy', '내보내기에는 이 롤플레이 휴대폰과 기기 설정이 포함돼요. 가져온 데이터는 검사한 뒤 현재 채팅/캐릭터에 적용돼요.'))
  const exportButton = button('현재 휴대폰 내보내기'); exportButton.addEventListener('click', () => host.send('lumiphone:export_data'))
  const importButton = button('현재 휴대폰으로 가져오기'); const file = el('input'); file.type = 'file'; file.accept = 'application/json,.json'; file.hidden = true; importButton.addEventListener('click', () => file.click()); file.addEventListener('change', async () => { const selected = file.files?.[0]; if (!selected) return; try { host.send('lumiphone:import_data', { data: JSON.parse(await selected.text()) }) } catch { host.showError('올바른 Pocket JSON 파일이 아니에요.') } finally { file.value = '' } })
  const resetCurrent = button('이 롤플레이 휴대폰 초기화', 'lp-button lp-button-danger'); resetCurrent.addEventListener('click', () => { if (window.confirm('이 채팅과 캐릭터의 휴대폰만 초기화할까요?')) host.send('lumiphone:reset_current') })
  const resetAll = button('모든 롤플레이 휴대폰 초기화', 'lp-button lp-button-danger'); resetAll.addEventListener('click', () => { if (window.confirm('모든 채팅/캐릭터의 Pocket 데이터를 삭제할까요? 기기 설정은 남아요.')) host.send('lumiphone:reset_all_roleplay') })
  const resetPrefs = button('기기 설정 초기화', 'lp-button lp-button-danger'); resetPrefs.addEventListener('click', () => { if (window.confirm('Pocket 기기 설정을 초기화할까요? 롤플레이 데이터는 남아요.')) host.send('lumiphone:reset_preferences') })
  card.append(exportButton, importButton, file, resetCurrent, resetAll, resetPrefs); content.appendChild(card); return page
}

function freeformSettings(host: SettingsViewHost): HTMLDivElement {
  const session = host.freeformSession!
  let settings = clone(host.draft)
  const commit = (mutate: (next: DevicePreferences) => void) => { const next = clone(settings); mutate(next); settings = normalizePreferences(next); host.update(settings) }
  const { page, content } = host.page('자유 모드', session.personaName)

  const stateCard = el('section', 'lp-card lp-settings-section')
  stateCard.append(el('div', 'lp-eyebrow', '상태 정리'), el('p', 'lp-copy', '자유 모드에는 이야기 턴 동기화가 없어서, Pocket이 휴대폰 대화를 주기적으로 일기장, 타임라인, 모델이 쓸 수 있는 트래커에 정리해요. 일상 잡담은 무시해요.'))
  stateCard.append(toggle('자유 모드 상태 자동 정리', settings.freeformAutoConsolidate, value => commit(next => { next.freeformAutoConsolidate = value }), '자유 모드에서만 실행돼요. 일반 롤플레이는 기존처럼 턴 이후에 정리해요.'))
  stateCard.append(slider('정리 주기', settings.freeformConsolidateTurns, 1, 20, 1, value => `완료된 턴 ${value}개`, value => commit(next => { next.freeformConsolidateTurns = value }), '말풍선이 아니라 완료된 답장 요청을 세요. 그룹 대화 한 묶음도 한 턴이에요.'))
  stateCard.append(toggle('자유 모드를 나갈 때 정리', settings.freeformConsolidateOnClose, value => commit(next => { next.freeformConsolidateOnClose = value }), 'Pocket을 닫거나 이 자유 모드 세션을 나갈 때 남은 메시지를 정리해요.'))
  const checkpoint = host.state.freeformConsolidation
  const pending = checkpoint?.pendingTurns || 0
  const status = checkpoint?.status === 'working' ? '지금 정리하는 중…'
    : checkpoint?.status === 'error' ? `마지막 정리 실패: ${checkpoint.lastError || '알 수 없는 오류'}`
      : `정리 대기 중인 턴 ${pending}개${checkpoint?.lastConsolidatedAt ? ` · 마지막 정리 ${new Date(checkpoint.lastConsolidatedAt).toLocaleString()}` : ' · 정리한 적 없음'}`
  stateCard.append(el('p', checkpoint?.status === 'error' ? 'lp-warning' : 'lp-copy', status))
  if (checkpoint?.lastSummary) stateCard.append(el('p', 'lp-copy', `마지막 결과: ${checkpoint.lastSummary}`))
  const consolidate = button(checkpoint?.status === 'working' ? '정리 중…' : '지금 정리', 'lp-button')
  consolidate.disabled = checkpoint?.status === 'working' || pending === 0
  consolidate.onclick = () => host.send('lumiphone:freeform_consolidate')
  stateCard.append(consolidate)

  const contextCard = el('section', 'lp-card lp-settings-section')
  contextCard.append(el('div', 'lp-eyebrow', '롤플레이 배경'))
  contextCard.append(slider('자유 모드 롤플레이 컨텍스트', settings.freeformRoleplayMessages, 0, 40, 1, value => value ? `${value} messages` : '꺼짐', value => commit(next => { next.freeformRoleplayMessages = value }), '이 자유 모드 세션이 지금 열린 Lumiverse 롤플레이 채팅의 최근 메시지를 읽게 해요. 끄면 독립적으로 유지돼요. 채팅 및 채팅 변경 권한이 필요하고, 배경 정보로만 쓰며 그 채팅을 바꾸지 않아요.'))

  const sessionCard = el('section', 'lp-card lp-settings-section')
  sessionCard.append(el('div', 'lp-eyebrow', '세션'))
  const name = el('input', 'lp-input'); name.value = session.name; name.maxLength = 80
  const rename = button('세션 이름 저장', 'lp-button')
  rename.onclick = () => { if (!name.value.trim()) { host.showError('세션 이름을 입력하세요.'); return }; host.renameFreeform?.(name.value.trim()) }
  const change = button('잠그고 세션 전환', 'lp-button lp-button-quiet'); change.onclick = () => host.chooseFreeform?.()
  const ambientSession = toggle('이 세션에서 먼저 말 걸기', session.ambientEnabled === true, value => { session.ambientEnabled = value; host.send('lumiphone:freeform_ambient', { enabled: value }) }, '이 자유 모드 세션에서 먼저 보내는 DM과 실시간 예약 알림을 켜요. 다른 Pocket 대화가 열려 있어도 연결된 페르소나를 유지해요.')
  sessionCard.append(fieldBlock('세션 이름', name), rename, change, ambientSession)

  const start = el('section', 'lp-card lp-settings-section')
  start.append(el('h3', 'lp-title', '이야기로 이어가기'), el('p', 'lp-copy', 'Lumiverse에서 채팅을 만들거나 연 다음 이 Pocket을 그 채팅에 복사하세요. 그때부터 자유 모드 세션과 채팅의 기록은 따로 쌓여요. 그 채팅의 기존 Pocket을 유지할지 바꿀지는 직접 고를 수 있어요.'))
  const copy = button('이 세션으로 채팅 시작', 'lp-button'); copy.onclick = () => host.copyFreeformToChat?.(); start.append(copy)
  content.append(stateCard, contextCard, sessionCard, start); return page
}

function imageDiagnostics(host: SettingsViewHost): HTMLDivElement {
  const { page, content } = host.page('이미지 진단', '최근 Pocket 이미지 요청')
  const controls = el('div', 'lp-row lp-image-diagnostic-actions')
  const refresh = button('새로고침', 'lp-button'); refresh.onclick = () => host.loadImageDiagnostics?.()
  const copyAll = button('모두 복사', 'lp-button lp-button-quiet'); copyAll.onclick = () => {
    const text = JSON.stringify(host.imageDiagnostics || [], null, 2)
    void navigator.clipboard?.writeText(text).catch(() => {})
  }
  const clear = button('지우기', 'lp-button lp-button-quiet'); clear.onclick = () => host.clearImageDiagnostics?.()
  controls.append(refresh, copyAll, clear); content.append(controls)
  content.append(el('p', 'lp-copy', '실행 중에만 남는 진단이에요. 연결 과정, 정리해서 보낸 요청 내용, 결과, 제공자 오류를 기록해요. 토큰, 쿠키, API 키, 큰 이미지 데이터는 가려져요.'))
  if (host.imageDiagnostics == null) {
    content.append(el('p', 'lp-copy', '이미지 진단 불러오는 중…'))
    return page
  }
  if (!host.imageDiagnostics.length) {
    content.append(el('p', 'lp-copy', '이미지 요청 기록이 아직 없어요. 사진을 생성하거나 다시 시도한 뒤 이 화면을 새로고침하세요.'))
    return page
  }
  for (const entry of host.imageDiagnostics) {
    const detail = el('details', 'lp-card lp-image-diagnostic-entry')
    detail.dataset.status = entry.status
    const time = entry.createdAt ? new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''
    const summary = el('summary', '')
    summary.append(el('strong', '', `${entry.stage.replace(/_/g, ' ')}${entry.status === 'error' ? ' · 오류' : ''}`), el('span', 'lp-copy', `${time}${entry.source ? ` · ${entry.source}` : ''}`))
    detail.append(summary, el('p', entry.status === 'error' ? 'lp-warning' : 'lp-copy', entry.message || ''))
    if (entry.requestId) detail.append(el('p', 'lp-copy', `요청: ${entry.requestId}`))
    if (entry.payload !== undefined) {
      const json = JSON.stringify(entry.payload, null, 2)
      const pre = el('pre', 'lp-image-diagnostic-json', json)
      const copy = button('요청 내용 복사', 'lp-button lp-button-quiet'); copy.onclick = () => { void navigator.clipboard?.writeText(json).catch(() => {}) }
      detail.append(copy, pre)
    }
    content.append(detail)
  }
  return page
}

function contextSettings(host: SettingsViewHost): HTMLDivElement {
  const {page, content} = host.page('자료 및 시나리오', '롤플레이와 자유 모드에서 사용')
  let settings = clone(host.draft)
  const commit = (key: 'preferFullProfiles' | 'enableLorebooks', value: boolean) => { settings = {...settings, [key]: value}; host.update(settings) }
  content.append(toggle('전체 캐릭터 프로필 우선 사용', settings.preferFullProfiles, value => commit('preferFullProfiles', value), '간단 소개 대신 연결된 캐릭터 정의를 사용해요. 프로필이 클수록 컨텍스트를 더 써요. 연락처마다 다르게 정할 수 있어요.'))
  content.append(toggle('로어북 사용', settings.enableLorebooks, value => commit('enableLorebooks', value), '월드북 접근 권한이 필요해요. 롤플레이는 호스트가 활성화한 로어를 사용해요. 자유 모드는 전역 로어북과 페르소나·참가자에 연결된 로어북에서 상시 항목과 키워드 항목만 확인하며, 정규식/벡터 검색과 시간 기반 활성화는 쓸 수 없어요.'))

  const access = button('로어북 접근 관리', 'lp-button lp-button-quiet'); access.onclick = () => host.requestPermissions(); content.append(access)
  const logs=button('로어북 검색 기록','lp-button'); logs.onclick=()=>host.navigate('lore-log'); content.append(logs)
  const scenario = el('textarea', 'lp-textarea'); scenario.value = host.state.contextScenario || ''; scenario.maxLength = 12000
  const save = button('시나리오 저장', 'lp-button'); save.onclick = () => host.send('lumiphone:save_context_scenario', {scenario:scenario.value})
  content.append(fieldBlock('사용자 시나리오', scenario, '이 Pocket 세션이나 채팅에만 저장돼요. 비워 두면 지워져요.'), save)
  return page
}

export function renderSettingsView(host: SettingsViewHost): HTMLDivElement {
  if (host.section === 'lore-log') {
    const {page,content}=host.page('로어북 검색 기록','이 Pocket의 최근 검색 기록')
    const refresh=button('검색 기록 새로고침','lp-button'); refresh.onclick=()=>host.loadLoreLogs?.(); content.append(refresh)
    if (host.loreLogs == null) content.append(el('p','lp-copy','검색 기록 불러오는 중…'))
    else if (!host.loreLogs.length) content.append(el('p','lp-copy','검색 기록이 아직 없어요. 답장을 생성하거나 컨텍스트를 미리 보면 기록돼요.'))
    for (const log of host.loreLogs || []) {
      const detail=el('details','lp-card'); detail.append(el('summary','',`${log.createdAt} · ${log.mode} · ${log.status} · ${log.includedChars}자`))
      detail.append(el('p','lp-copy',`대화: ${host.state.conversations.find(c=>c.id===log.conversationId)?.title || log.conversationId}`),el('p','lp-copy',`로어북 ${log.bookIds.length}권 · 포함된 항목 ${log.entries.filter(e=>e.chars>0).length}개`))
      if (log.error) detail.append(el('p','lp-warning',log.error))
      if (log.status==='disabled') detail.append(el('p','lp-copy','이 요청에서는 로어북이 꺼져 있었어요.'))
      const list=el('ul','lp-copy')
      for(const entry of log.entries) list.append(el('li','',`${entry.title} · ${entry.reason} · ${entry.chars}자${entry.bookId ? ' · '+entry.bookId : ''}`))
      detail.append(list);content.append(detail)
    }
    return page
  }
  if (host.section === 'image-diagnostics') return imageDiagnostics(host)
  if (host.section === 'context') return contextCategories(host)
  if (host.section === 'context-sources') return contextSettings(host)
  if (host.section === 'context-delivery') return roleplayDelivery(host)
  if (host.section === 'prompt-review') return promptReview(host)
  if (host.section === 'tracker-macros') return trackerMacros(host)
  if (host.section === 'freeform' && host.freeformSession) return freeformSettings(host)
  if (!host.section) return categories(host)
  if (host.section === 'personalization') {
    const { page, content } = host.page('개인화', '나만의 Pocket 만들기')
    for (const [id, title, help] of [['appearance', '기기 모양', '기본으로 쓰는 테마와 배경화면'], ['persona', '페르소나 및 휴대폰 정체성', '내 휴대폰의 프로필과 모양(선택)']]) {
      const row = button('', 'lp-card lp-settings-category')
      const copy = el('span'); copy.append(el('strong', '', title), el('span', 'lp-copy', help))
      row.append(copy, el('span', 'lp-settings-chevron', '›'))
      row.addEventListener('click', () => host.navigate(id)); content.append(row)
    }
    return page
  }
  if (host.section === 'appearance') return appearance(host)
  if (host.section === 'persona') return persona(host)
  if (host.section === 'messages') return messages(host)
  if (host.section === 'generation') return generation(host)
  if (host.section === 'jev') return jevSettings(host)
  if (host.section === 'camera') return camera(host)
  if (host.section === 'notifications') return notifications(host)
  if (host.section === 'permissions') return permissions(host)
  if (host.section === 'data') return data(host)
  return categories(host)
}
