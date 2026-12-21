import { datingVisualIdentityKey } from '../../domain/lumistry-visual.js';
import type { DatingHost } from './lumistry.js';
import type { DatingProfile, DatingState } from '../../domain/lumistry.js';
import { publicDatingProfile } from '../../domain/lumistry.js';
import { publicHighlight, publicPresentationQuotes, varietyProfile, publicProfileTips, publicEvidence, sharedConversationEvidence, localQualityReport, discoveryEstimate } from '../../domain/lumistry-experience-tools.js';
import { settingsSectionState } from '../../domain/lumistry-setup.js';
import { normalizeExperience, EXPERIENCE_PRESETS } from '../../domain/lumistry-experience.js';
import { el, button } from '../shared.js';
const act = (label: string, fn: () => void) => { const b = button(label, 'lp-button'); b.type = 'button'; b.addEventListener('click', fn); return b; };
export function browsingTools(h: DatingHost, d: DatingState, available: DatingProfile[]): HTMLElement {
    const box = el('details', 'lumistry-browsing-tools');
    box.append(el('summary', '', '다르게 둘러보기'));
    const last = d.decisions.at(-1);
    if (last?.status === 'passed' && last.action === 'pass')
        box.append(act('마지막 넘기기 취소', () => h.action('tools_rewind', { profileId: last.profileId })));
    box.append(act('다른 사람 고르기', () => { const current = available.find(p => p.id === h.ui.discoverPick) || available[0]; const others = available.filter(p => p.id !== current?.id); const p = varietyProfile(others, h.state.roleplayNow || h.state.roleplayClockLabel || h.owner); h.ui.discoverPick = p?.id; h.ui.discoverCollection = 'all'; h.render(); }), act(d.tools?.presentation === 'bio' ? '사진 먼저 보기' : '소개 먼저 보기', () => h.action('tools_presentation', { value: d.tools?.presentation === 'bio' ? 'photo' : 'bio' })), act(d.experiencePreferences?.paused ? '성인 주제 다시 켜기' : '성인 주제 잠시 끄기 · 글과 사진', () => h.action('tools_pause', { paused: !d.experiencePreferences?.paused })));
    const variety = [...box.querySelectorAll('button')].find(b => b.textContent === '다른 사람 고르기');
    if (variety)
        variety.disabled = available.length < 2;
    const mood = el('details');
    mood.append(el('summary', '', '새 프로필의 분위기'));
    const baseline = JSON.stringify(settingsSectionState(d, 'experience'));
    for (const tone of ['grounded', 'balanced', 'chaotic'] as const)
        mood.append(act(tone === 'grounded' ? '차분함' : tone === 'balanced' ? '균형' : '장난스러움', () => { h.ui.moodReview = { tone, baseline }; h.render(); }));
    if (h.ui.moodReview) {
        const draft = h.ui.moodReview;
        const review = el('section', 'lp-stack');
        review.append(el('p', '', `분위기: ${d.generationSettings.experience?.tone || '균형'} → ${draft.tone}. 앞으로 작성되는 프로필에 적용돼요. 저장된 범위가 대화만이라면 프로필과 대화 모두로 바뀌어요. 필터, 정체성, 성인 수위, 기존 인물은 그대로예요. 더 찾기는 직접 눌러야 실행돼요.`), act('검토한 분위기 적용', () => h.action('setup_direct', { group: 'experience', baseline: draft.baseline, value: { experience: { ...normalizeExperience(d.generationSettings.experience), tone: draft.tone, scope: normalizeExperience(d.generationSettings.experience).scope === 'B' ? 'C' : normalizeExperience(d.generationSettings.experience).scope, ...EXPERIENCE_PRESETS[draft.tone] } } })), act('되돌릴 때까지 임시 적용', () => h.action('tools_tone', { tone: draft.tone, baseline: JSON.stringify(normalizeExperience(d.generationSettings.experience)) })), act('분위기 변경 취소', () => { h.ui.moodReview = undefined; h.render(); }));
        mood.append(review);
    }
    if (d.tools?.temporaryTone)
        mood.append(act('이전 분위기로 되돌리기', () => h.action('tools_restore_tone')));
    box.append(mood);
    const work = el('details'), estimate = discoveryEstimate(d);
    work.append(el('summary', '', '더 찾기가 하는 일'), el('p', '', `준비된 프로필 ${estimate.ready}개${estimate.ready === 1 ? ' 있음' : ' 있음'}. 더 찾기의 목표는 ${estimate.target}개예요. ${estimate.deficit ? `${estimate.deficit}개를 더 만들려면 보통 새 프로필당 모델 요청이 ${estimate.typicalCalls.join('–')}회쯤 필요해요.` : '이미 충분히 준비되어 있어서 더 찾기를 눌러도 새로 추가되지 않아요.'} ${estimate.note}`));
    box.append(work);
    const activity = el('details');
    activity.append(el('summary', '', '활동 요약'), el('p', '', `저장된 인물 ${d.profiles.length}명 · 매치 ${d.decisions.filter(x => x.status === 'matched').length}건 · 확인이 필요한 초안 ${d.discoveryJob?.slots.filter(s => s.status === 'failed').length || 0}개. 저장된 기록 수이며 접속 상태가 아니에요.`));
    box.append(activity);
    const blocked = d.profiles.filter(p => d.tools?.blocked.includes(p.id));
    if (blocked.length) {
        const restore = el('details');
        restore.append(el('summary', '', `차단한 데이트 프로필 · ${blocked.length}`), el('p', '', '차단을 풀어도 매치나 일반 연락은 복원되지 않아요.'));
        for (const p of blocked)
            restore.append(act('차단 해제: ' + p.alias, () => h.action('tools_unblock', { profileId: p.id })));
        box.append(restore);
    }
    return box;
}
export function profileEvidenceTools(h: DatingHost, d: DatingState, p: DatingProfile): HTMLElement {
    const box = el('details', 'lumistry-evidence-tools');
    box.append(el('summary', '', '이 카드에 대해'));
    const highlight = publicHighlight(p, d.profiles, h.state.roleplayClockPrecision === 'exact' || h.state.roleplayClockSource === 'manual' ? (h.state.roleplayNow || '').slice(0, 10) : '');
    if (highlight)
        box.append(el('strong', '', '공개 프로필의 한 부분'), el('p', '', highlight.text), el('small', '', '인용: ' + highlight.source + '. 실시간 상태가 아니에요.'));
    const written = publicPresentationQuotes(p);
    for (const line of [...written.flags, ...written.style])
        box.append(el('p', '', `상대가 쓴 글: “${line}”`));
    const added = d.tools?.published[p.id];
    if (added)
        box.append(el('p', '', `찾기 목록에 추가됨: ${added}. 앱에 등록된 시각이며 이야기 속 가입일이 아니에요.`));
    const images = el('details');
    images.append(el('summary', '', '생성된 이미지 일관성 검토'), el('p', '', '검사하면 선택한 이미지와 관련 외모 정보를 작성용 모델에 한 번 보내요. 이미지를 볼 수 있는 모델이어야 하고 비용은 제공자에 따라 달라요. 결과는 참고용이며 이미지를 다시 만들거나 정체성을 바꾸지 않아요.'));
    p.photos.forEach((photo, index) => {
        if (photo.source.kind !== 'gallery')
            return;
        const imageId = photo.source.imageId;
        const run = act(`사진 ${index + 1} 검사 · 모델 요청 1회`, () => h.action('image_check', { profileId: p.id, index, confirm: true }));
        run.disabled = !!h.ui.profileBusy || !h.generation;
        images.append(run);
        const report = d.tools?.imageReports?.find(r => r.profileId === p.id && r.imageId === imageId);
        if (report)
            images.append(el('p', '', report.identity === datingVisualIdentityKey(p) ? '참고용 이미지 검사이며 동일 인물임을 보장하지 않아요.' : '이전 결과예요. 검사 이후 외모가 바뀌었어요.'), el('pre', '', report.summary));
    });
    if (p.photos.length)
        box.append(images);
    const provenance = el('details');
    provenance.append(el('summary', '', '여기서 공개되는 것은?'), el('p', '', '공개 프로필과 실제로 나에게 보낸 메시지만 보여요. 취향이 맞는다고 해서 동의하거나 비공개 정보에 접근할 수 있는 것은 아니에요.'));
    for (const fact of publicEvidence(p).slice(0, 8))
        provenance.append(el('strong', '', fact.source), el('p', '', fact.text));
    const shared = sharedConversationEvidence(h.state, h.owner, p.id);
    if (shared.length) {
        provenance.append(el('h3', '', '이 데이트 대화에서 상대가 말한 것'));
        for (const m of shared)
            provenance.append(el('p', '', m.text, true));
    }
    const known = el('details');
    known.append(el('summary', '', '내 프로필이 상대에게 알려주는 것'), el('pre', '', JSON.stringify(d.self ? publicDatingProfile(d.self) : {}, null, 2)), el('p', '', '이 대화에서 내가 보낸 메시지와 명시적으로 허용한 연결 정보는 상대가 알게 될 수 있어요. 상대의 숨은 생각이나 다른 대화는 드러나지 않아요.'));
    provenance.append(known);
    box.append(provenance);
    if (p.id === 'self') {
        const tips = publicProfileTips(p);
        box.append(el('p', '', `데이트 별명: ${p.alias}. Pocket 페르소나: ${h.state.pocketPersona.displayName || '제공되지 않음'}. 일부러 다르게 둘 수 있고 자동으로 맞춰지지 않아요.`), el('strong', '', '프로필 아이디어 (선택)'), el('p', '', tips.join(' ') || '소개, 질문, 사진 설명이 모두 있어요. 프로필 점수는 없어요.'), act('페르소나를 검토용 초안으로 읽기 · 모델 요청', () => {
            if (h.generation && !h.ui.profileBusy)
                h.action('self_generate');
        }), el('p', '', '페르소나 새로고침은 검토용 초안을 만들어요. 데이트 별명과 공개 범위는 일부러 다르게 둘 수 있어요.'));
    }
    else {
        const saved = !!d.tools?.shortlist.includes(p.id);
        box.append(act(saved ? '관심 목록에서 제거' : '나중에 보기로 저장', () => h.action('tools_shortlist', { profileId: p.id, selected: !saved })));
        const block = el('details');
        block.append(el('summary', '', '데이트 상대 차단'), el('p', '', '이 데이트 관계를 멈추고 채팅을 보관해요. 기록을 지우거나, 일반 Pocket 연락을 바꾸거나, 이미 일어난 일을 없애지 않아요.'), act('차단 확인', () => h.action('tools_block', { profileId: p.id, confirm: true })));
        box.append(block);
    }
    return box;
}
export function qualityTools(d: DatingState): HTMLElement { const box = el('details'); box.append(el('summary', '', '저장된 인물 통계'), el('pre', '', JSON.stringify(localQualityReport(d), null, 2))); return box; }
export function sampleProfile(): HTMLElement { const box = el('details', 'lumistry-sample'); box.append(el('summary', '', '먼저 가상 예시 보기'), el('h3', '', '예시 — 로완, 성인'), el('p', '', '주로 책이나 작은 수리거리, 아니면 묻다 만 질문과 함께 있어요. 조용히 함께 있는 걸 즐기는 사람을 찾아요.'), el('p', '', 'Q: 좋은 오후란? 서두르지 않고 나누는 이야기.'), el('p', '', '사진 설명: 단순한 방에 앉아 소매를 걷고 카메라를 보는 성인. 설명용 예시이며 저장된 인물, 매치, 세계관 사실, 이미지 요청이 아니에요.')); return box; }
