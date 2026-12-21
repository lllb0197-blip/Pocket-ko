import {renderLoveMeter} from './lumistry-love.js';
import { connectionHistory } from '../../domain/lumistry-connection-tools.js';
import { nearbyEncounterPossible } from '../../domain/lumistry-location.js';
import { rememberedClaims, voiceObservations, settledMessage } from '../../domain/lumistry-experience-tools.js';
import type { PhoneState } from '../../types.js';
import { activeDatingMatch, needsStarter, openingStarters, dateActivities, invitationText, agreedDates, type DateInvitationDraft } from '../../domain/lumistry-discovery-view.js';
import { snapshotActivityClock } from '../../domain/activity-clock.js';
import { el, button } from '../shared.js';
export interface DatingNextSteps {
    toolsOpen?:boolean;
    note?: {
        messageId: string;
        quote: string;
        kind: string;
        field: string;
        value: string;
        baseline: string;
        dirty: boolean;
        open?: boolean;
        parentOpen?: boolean;
        lifeOpen?: boolean;
    };
    scope?: string;
    planner?: DateInvitationDraft;
    pending?: string;
}
export interface NextStepsHost {
    visible?:boolean;
    state: PhoneState;
    owner: string;
    conversationId: string;
    ui: DatingNextSteps;
    action?(action: string, payload?: Record<string, unknown>): void;
    valid(): boolean;
    draft(): string;
    stage(value: string): void;
    render(): void;
    openTimeline(id: string): void;
}
const action = (label: string, run: () => void) => { const b = button(label, 'lp-button'); b.type = 'button'; b.addEventListener('click', run); return b; };
/** Closed by default, with lazy content so hidden panels consume no chat area or change animation receipts. */
export function renderDatingNextSteps(h:NextStepsHost):HTMLElement {
 const root=el('div','lumistry-chat-tools'),m=activeDatingMatch(h.state,h.owner,h.conversationId);
 if(!m||!h.valid()){h.ui.toolsOpen=false;return root;}
 const scope=JSON.stringify([h.state.chatId,h.state.characterId,h.owner,h.conversationId]);
 if(h.ui.scope!==scope){h.ui.scope=scope;h.ui.toolsOpen=false;h.ui.planner=undefined;h.ui.pending=undefined;h.ui.note=undefined;}
 const toggle=action(h.ui.toolsOpen?'관계 도구 닫기':'관계 도구',()=>{if(!h.valid()||h.ui.scope!==scope)return;h.ui.toolsOpen=!h.ui.toolsOpen;h.render();});toggle.classList.add('lumistry-chat-tools-toggle');toggle.setAttribute('aria-expanded',String(!!h.ui.toolsOpen));root.append(toggle);
 if(h.ui.toolsOpen){const panel=el('section','lumistry-chat-tools-panel');panel.setAttribute('aria-label','관계 도구');panel.append(renderLoveMeter(h.state,m.p.id,h.action,false,h.visible!==false),renderDatingToolsContent(h));root.append(panel);}
 return root;
}
function renderDatingToolsContent(h: NextStepsHost): HTMLElement {
    const box = el('div', 'lumistry-next-steps');
    const m = activeDatingMatch(h.state, h.owner, h.conversationId);
    if (!m || !h.valid()) {
        h.ui.scope = undefined;
        h.ui.planner = undefined;
        h.ui.pending = undefined;
        h.ui.note = undefined;
        return box;
    }
    const scope = JSON.stringify([h.state.chatId, h.state.characterId, h.owner, h.conversationId]);
    if (h.ui.scope !== scope) {
        h.ui.scope = scope;
        h.ui.planner = undefined;
        h.ui.pending = undefined;
        h.ui.note = undefined;
    }
    const stage = (text: string) => {
        if (!h.valid())
            return;
        if (h.draft().trim()) {
            h.ui.pending = text;
            h.render();
        }
        else {
            h.stage(text);
            h.ui.pending = undefined;
            h.ui.planner = undefined;
            h.render();
        }
    };
    if (h.ui.pending) {
        const pending = h.ui.pending;
        const review = el('section', 'lumistry-stage-review');
        review.setAttribute('aria-label', '초안 변경 검토');
        review.append(el('p', '', '입력창에 이미 작성한 글이 있어요.'), el('p', '', h.ui.pending));
        for (const label of ['초안에 추가', '초안 바꾸기', '취소'])
            review.append(action(label, () => {
                if (!h.valid() || h.ui.pending !== pending)
                    return;
                if (label !== '취소')
                    h.stage(label === '초안에 추가' ? h.draft() + '\n\n' + pending : pending);
                h.ui.pending = undefined;
                if (label !== '취소')
                    h.ui.planner = undefined;
                h.render();
            }));
        box.append(review);
        return box;
    }
    if (h.ui.planner) {
        const v = h.ui.planner;
        const editor = el('section', 'lumistry-date-editor');
        editor.setAttribute('aria-label', '데이트 계획');
        editor.append(el('strong', '', '데이트 계획'), el('p', '', '초대를 준비하세요. 채팅에서 둘 다 동의해야 데이트가 정해져요.'));
        const use = action('초대 사용', () => {
            if (h.ui.planner === v && v.activity.trim())
                stage(invitationText(v));
        });
        use.disabled = !v.activity.trim();
        for (const [key, label] of [['activity', '활동'], ['place', '장소 (선택)'], ['when', '언제 (이야기 시간)']] as const) {
            const wrap = el('label', 'lp-field'), input = el('input');
            input.value = v[key];
            input.type = 'text';
            if (key === 'activity') {
                input.required = true;
                input.setAttribute('aria-required', 'true');
            }
            input.addEventListener('input', () => {
                v[key] = input.value;
                if (key === 'activity')
                    use.disabled = !input.value.trim();
            });
            wrap.append(document.createTextNode(label), input);
            editor.append(wrap);
        }
        const choices = el('div', 'lumistry-actions');
        for (const idea of dateActivities(m.d, m.p))
            choices.append(action(idea, () => {
                if (!h.valid() || h.ui.planner !== v)
                    return;
                v.activity = idea;
                h.render();
            }));
        editor.append(choices);
        const clock = snapshotActivityClock(h.state);
        editor.append(el('p', 'lp-copy', clock.storyAt ? `이야기 시계: ${clock.storyAt}` : clock.storyTimeLabel ? `이야기 시간: ${clock.storyTimeLabel}` : '이야기 날짜를 몰라요. 시기를 직접 적어 주세요.'));
        editor.append(use, action('취소', () => {
            if (!h.valid() || h.ui.planner !== v)
                return;
            h.ui.planner = undefined;
            h.render();
        }));
        box.append(editor);
        return box;
    }
    const more = el('details', 'lumistry-chat-next');
    more.append(el('summary', '', '대화 아이디어'));
    if (needsStarter(h.state, h.owner, h.conversationId)) {
        more.append(el('p', '', '상대의 공개 프로필에서 이야기를 시작해 보세요.'));
        for (const text of openingStarters(m.p, m.d.populationWorld))
            more.append(action(text, () => stage(text)));
    }
    const recent = m.c.messages.filter(m=>settledMessage(m,h.state)).slice(-4);
    if (recent.length) {
        const recap = el('details');
        recap.append(el('summary', '', '지난번에 멈춘 곳'));
        for (const message of recent)
            recap.append(el('p', '', (message.sender === 'persona' ? '나: ' : m.p.alias + ': ') + (message.text || message.datingPhoto?.description || '첨부 사진')));
        more.append(recap);
    }
    const connection = connectionHistory(h.state, h.owner, h.conversationId);
    if (connection) {
        const history = el('details');
        history.append(el('summary', '', '이 대화'), el('p', '', connection.rhythm));
        if (connection.pause)
            history.append(el('p', '', 'Pocket이 이 대화를 멈춘 상태로 기록했어요. 말이 없다고 거절은 아니에요.'));
        if (connection.matchedStoryAt || connection.matchedStoryLabel)
            history.append(el('p', '', `매치된 이야기 시각: ${connection.matchedStoryAt || connection.matchedStoryLabel}`));
        if (connection.daysSinceMatch !== undefined)
            history.append(el('p', '', `매치 후 이야기 속에서 ${connection.daysSinceMatch}일이 지났어요. 활동이 없어도 불이익은 없어요.`));
        for (const e of connection.completed)
            history.append(el('p', '', `완료된 이벤트: ${e.title}${e.whenText ? ' — ' + e.whenText : ''}`));
        if (connection.canReflect)
            history.append(action('있었던 데이트 돌아보기', () => stage('함께 보낸 시간을 계속 떠올리고 있어요. 어땠어요?')));
        more.append(history);
    }
    const relationship = el('details');
    relationship.append(el('summary', '', '관계에 대해 이야기하기'));
    for (const [label, text] of [['천천히 가자고 이야기하기', '우리 천천히 서로 알아가 보는 건 어때요?'], ['가벼운 만남에 대해 이야기하기', '가벼운 만남도 괜찮아요, 아니면 다른 걸 찾고 있어요?'], ['장기적인 마음 이야기하기', '우리가 더 오래 만나게 된다면 어떤 관계를 원해요?'], ['독점 관계에 대해 묻기', '서로만 만나는 것과 다른 사람도 만나는 것에 대해 어떻게 생각해요? 말하고 싶지 않은 건 말하지 않아도 괜찮아요.'], ['마무리 메시지 초안', '이 만남은 여기까지 하고 싶어요. 추측하게 두기보다 분명히 말하고 싶었어요.']] as const)
        relationship.append(action(label, () => stage(text)));
    relationship.append(el('p', '', '편집할 수 있는 질문이나 내가 보낼 메시지예요. 관계를 정하거나, 경쟁 상대를 밝히거나, 저절로 전송되거나, 매치를 자동으로 끝내지 않아요.'));
    if (h.action) {
        if (nearbyEncounterPossible(m.p, m.d))
            relationship.append(action('마주칠 수 있게 하기', () => {
                if (h.valid())
                    h.action!('encounter', { profileId: m.p.id });
            }));
        const end = el('details');
        end.append(el('summary', '', '이 매치 끝내기'), el('p', '', '이 데이트 대화를 보관하고 답장을 멈춰요. 기록은 남아요. 바뀐 약속은 타임라인에서 직접 확인하세요.'), action('매치 끝내기 확인', () => {
            if (h.valid())
                h.action!('unmatch', { profileId: m.p.id });
        }));
        relationship.append(end);
    }
    more.append(relationship);
    const photos = el('details');
    photos.append(el('summary', '', '사진과 함께한 순간'));
    for (const [label, text] of [['지금 뭐 하는지 묻기', '지금 뭐 하는지 사진으로 보여줄래요? 내키면요.'], ['특별한 날 사진 부탁하기', '마음에 드는 날의 사진 하나 보내줄래요? 부담 갖지 말고요.'], ['받은 사진에 대해 묻기', '보내준 사진에는 어떤 이야기가 있어요?']] as const) {
        if (label === '받은 사진에 대해 묻기' && !m.c.messages.some(x => settledMessage(x,h.state) && x.sender !== 'persona' && x.datingPhoto))
            continue;
        photos.append(action(label, () => stage(text)));
    }
    more.append(photos);
    if (h.action) {
        const shared = el('details');
        shared.append(el('summary', '', '상대가 말한 것 기억하기'), el('p', '', '말한 그대로를 대화 메모로 저장해요. 상대의 주장일 뿐, 새 직업·장소·만남·관계의 증거가 아니에요.'));
        const select = el('select', 'lp-select');
        select.setAttribute('aria-label', '상대의 말');
        const messages = m.c.messages.filter(x => settledMessage(x,h.state) && (x.senderActorId || x.senderContactId) === m.p.contactId && x.text).slice(-8);
        const note = h.ui.note ||= { messageId: messages[0]?.id || '', quote: messages[0] && messages[0].text.length <= 800 ? messages[0].text : '', kind: 'life', field: 'work', value: '', baseline: '', dirty: false };
        shared.open = note.open ?? note.dirty;
        more.open = note.parentOpen ?? (more.open || note.dirty);
        shared.querySelector('summary')!.addEventListener('click', () => { note.open = !shared.open; });
        more.querySelector('summary')!.addEventListener('click', () => { note.parentOpen = !more.open; });
        for (const msg of messages) {
            const option = el('option', '', msg.text.length > 100 ? msg.text.slice(0, 100) + '…' : msg.text);
            option.value = msg.id;
            select.append(option);
        }
        if (note.messageId && !messages.some(x => x.id === note.messageId)) {
            const missing = el('option', '', '선택한 말을 더 이상 찾을 수 없어요');
            missing.value = note.messageId;
            select.append(missing);
        }
        select.value = note.messageId;
        const quote = el('textarea', 'lp-textarea');
        quote.setAttribute('aria-label', '정확한 인용');
        quote.maxLength = 800;
        quote.value = note.quote;
        quote.addEventListener('input', () => { note.quote = quote.value; note.dirty = true; updateNoteControls(); });
        select.addEventListener('change', () => { const msg = messages.find(x => x.id === select.value); note.messageId = select.value; quote.value = note.quote = msg && msg.text.length <= 800 ? msg.text : ''; note.dirty = true; note.value = ''; value.value = ''; note.baseline = ''; updateNoteControls(); });
        const kind = el('select', 'lp-select');
        kind.setAttribute('aria-label', '메모 분류');
        for (const value of ['life', 'place', 'routine', 'companion', 'style']) {
            const option = el('option', '', value);
            option.value = value;
            kind.append(option);
        }
        kind.value = note.kind;
        kind.addEventListener('change', () => { note.kind = kind.value; note.dirty = true; });
        const save = action('이 말 기억하기', () => {
            if (h.valid())
                h.action!('tools_note', { conversationId: h.conversationId, messageId: select.value, kind: kind.value, quote: quote.value });
        });
        save.disabled = !messages.some(x => x.id === note.messageId);
        shared.append(select, quote, kind, save);
        for (const n of rememberedClaims(h.state, h.owner, h.conversationId))
            shared.append(el('p', '', n.kind + ': ' + n.quote));
        const life = el('details');
        life.append(el('summary', '', '현재 생활 변화 검토'), el('p', '', 'Lumistry에서 만든 인물이 직접 말한 직장, 집, 일상, 고민을 현재 값으로 수락해요. 생성 기록, 정체성, 공개 프로필, 관계는 그대로예요. 기존 보관함 캐릭터는 원래 편집기를 쓰세요.'));
        const field = el('select', 'lp-select');
        field.setAttribute('aria-label', '현재 생활 항목');
        for (const key of ['work', 'residence', 'routine', 'pressure']) {
            const o = el('option', '', key);
            o.value = key;
            field.append(o);
        }
        field.value = note.field;
        field.addEventListener('change', () => { note.field = field.value; note.dirty = true; });
        const value = el('input', 'lp-input');
        value.setAttribute('aria-label', '인용에서 가져온 정확한 새 값');
        value.maxLength = 800;
        value.value = note.value;
        value.addEventListener('input', () => { note.value = value.value; note.dirty = true; note.baseline ||= JSON.stringify([m.p.privateFields, m.p.development?.revision]); updateNoteControls(); });
        life.open = note.lifeOpen ?? !!note.value;
        life.querySelector('summary')!.addEventListener('click', () => { note.lifeOpen = !life.open; });
        const accept = action('말한 현재 생활 값 수락', () => {
            if (h.valid())
                h.action!('tools_life_update', { profileId: m.p.id, conversationId: h.conversationId, messageId: select.value, quote: quote.value, field: field.value, value: value.value, baseline: note.baseline, confirm: true });
        });
        accept.disabled = !m.p.id.startsWith('dating_npc_') || !m.p.development || !messages.some(x => x.id === note.messageId) || !note.value.trim();
        const stale = el('p', '', '이 양식을 여는 동안 저장된 캐릭터가 바뀌었어요. 입력한 값은 남아 있어요. 양식을 지우고 바뀐 내용을 확인한 뒤 수락하세요.');
        const updateNoteControls = () => { const source = messages.find(x => x.id === note.messageId); const valid = !!source && !!note.quote.trim() && source.text.includes(note.quote); save.disabled = !valid; const changed = !!note.baseline && note.baseline !== JSON.stringify([m.p.privateFields, m.p.development?.revision]); stale.hidden = !changed; accept.disabled = !valid || !m.p.id.startsWith('dating_npc_') || !m.p.development || !note.value.trim() || !note.quote.includes(note.value) || changed || !note.baseline; };
        life.append(field, value, stale, accept);
        updateNoteControls();
        shared.append(life, action('저장 안 된 이 양식 지우기', () => {
            if (!h.valid())
                return;
            h.ui.note = undefined;
            h.render();
        }));
        more.append(shared);
        const voice = el('details');
        voice.append(el('summary', '', '말투와 연습'), el('pre', '', JSON.stringify(voiceObservations(h.state, h.owner, h.conversationId), null, 2)));
        if (m.d.generationSettings.experience?.voiceLab && m.p.development)
            voice.append(action('대화 연습 · 모델 요청 1회, 정식 이야기 아님', () => {
                if (h.valid())
                    h.action!('voice_lab', { profileId: m.p.id });
            }));
        if (m.p.development?.voiceLab)
            voice.append(el('p', '', '비공개 연습이에요. 이 말은 전송되지 않았고 실제 사건이 되지 않아요.'), el('pre', '', m.p.development.voiceLab.text));
        more.append(voice);
    }
    more.append(action('데이트 계획', () => {
        if (!h.valid())
            return;
        h.ui.planner = { activity: '', place: '', when: '' };
        h.render();
    }));
    more.append(renderAgreedDateSummaries(h.state, h.owner, h.conversationId, id => {
        if (h.valid())
            h.openTimeline(id);
    }));
    box.append(more);
    return box;
}
export function renderAgreedDateSummaries(state: PhoneState, owner: string, id: string, open: (id: string) => void): HTMLElement {
    const box = el('div', 'lumistry-agreed-plans');
    for (const row of agreedDates(state, owner, id)) {
        const summary = el('div', 'lumistry-agreed-plan');
        summary.append(el('p', '', `합의한 약속: ${row.event.title}${row.event.whenText ? ' — ' + row.event.whenText : ''}. 참석이 확정된 것은 아니에요.`));
        if (row.timeline)
            summary.append(action('이벤트 열기', () => {
                const current = agreedDates(state, owner, id).find(x => x.event.id === row.event.id);
                if (current?.timeline)
                    open(current.timeline.id);
            }));
        box.append(summary);
    }
    return box;
}
