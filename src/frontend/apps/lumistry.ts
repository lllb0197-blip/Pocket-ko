import { korean } from '../korean.js'
import {renderMyInterests} from './lumistry-interests.js';
import {acknowledgeSetupSettings} from './lumistry-settings-state.js';
import {renderLoveMeter} from '../components/lumistry-love.js';
import type {LovePreferences} from '../../domain/lumistry-love.js';
import {polishLumistry,waitingSkeleton,attachDiscoveryGesture,profileEditorDirty,clearProfileEditor,type VisualMemory} from '../lumistry-visual-polish.js';
import {publicProfileDiff} from '../../domain/lumistry-experience-tools.js';
import {browsingTools,profileEvidenceTools,qualityTools,sampleProfile} from './lumistry-browsing-tools.js';
import {hasPriorLike,discoverProfiles,sharedInterestHints,frontQuestion,type MatchNotice} from '../../domain/lumistry-discovery-view.js';
import {renderAgreedDateSummaries} from '../components/lumistry-next-steps.js';
import {renderSimplePlay} from './lumistry-simple-play.js';
import {renderPreferenceLibrary} from './lumistry-preference-library.js';
import {makePreferenceDraft,preferenceDraftDirty,type PreferenceDraft} from '../../domain/lumistry-preference-draft.js';
import {profileEditSignature} from '../../domain/lumistry-profile-edit.js';
import {frontendPerformance,performanceNow} from '../../domain/performance.js';
import {settingsSectionState} from '../../domain/lumistry-setup.js';
import {renderSettingsDashboard} from './lumistry-setup.js';
import type {SetupDraft,SetupPreset,ApplyGroup} from '../../domain/lumistry-setup.js';
import type {ExperiencePreferences} from '../../domain/lumistry-experience-preferences.js';
import {adultPreferencesEditor} from './lumistry-adult-preferences.js';
import {worldGuideEditor,worldReviewEditor} from './lumistry-world.js';
import {extraWorldOptions,worldGenreValues,type WorldGuide} from '../../domain/lumistry-world-catalog.js';
import {worldBaseline,type WorldReview} from '../../domain/lumistry-world-reading.js';
import type {SavedDatingProfileSummary} from '../../domain/lumistry-saved-profiles.js';
import {datingLocationLabel,hasKnownDistance,reviewedSettingKey,profileSettingKey,nearbyEncounterPossible} from '../../domain/lumistry-location.js';
import {renderSimpleFilters,filterChips,emptyFilterExplanation,leaveFilters,filtersDirty,type FilterSession} from './lumistry-filters.js';
import {measurementTelemetry,subtractUsage} from '../../domain/lumistry-measurements.js';
import {emptyCreationTelemetry} from '../../domain/lumistry-creation-telemetry.js';
import {creationSummary} from '../../domain/lumistry-creation-telemetry.js';
import {WORLD_CAPABILITIES,normalizePopulationWorld,worldDefaults,type PopulationWorld} from '../../domain/lumistry-world-core.js';
import { normalizeExperience, EXPERIENCE_PRESETS } from '../../domain/lumistry-experience.js';
import { heightCm, heightRange, displayHeight, formatHeight, type HeightUnit } from '../../domain/lumistry-height.js';
import { discoveryQualitySummary, discoveryUsageSummary } from '../../domain/lumistry-pipeline.js';
import { DATING_TROPES, MAIN_DATING_TROPES } from '../../domain/lumistry-tropes.js';
import { conversationUnreadForDevice } from '../../domain/device.js';
import type { PhoneState } from '../../types.js';
import { DATING_FIELDS, datingFor, normalizeDatingProfile, publicDatingProfile, type DatingProfile, type DatingDecision } from '../../domain/lumistry.js';
import { DATING_OPTIONS } from '../../domain/lumistry-options.js';
import { button, el, formatTime } from '../shared.js';

export function profileAuthoringSources(authoring: NonNullable<DatingProfile['authoring']>, voiceLab?: { text: string }): HTMLElement {
    const sources=el('div','lp-stack');
    sources.append(el('p','lp-copy','프로필 편집용 비공개 원본 자료.'));
    const add=(label:string,text:string)=>{const section=el('details');section.append(el('summary','',label),el('pre','lumistry-authoring-source',text));sources.append(section);};
    for(const [label,record] of [['원본 자료',authoring.dossier],['추출한 색인',authoring.index],['공개 작성',authoring.public]] as const)if(record)add(label,record.text);
    for(const [i,record] of authoring.photos.entries())add(`원래 사진 작성 ${i+1}`,record.text);
    add('추출한 사실의 출처',JSON.stringify(authoring.provenance,null,2));
    if(voiceLab)add('진단용 말투 연습',voiceLab.text);
    return sources;
}

export interface DatingUI {
    loveDraft?:LovePreferences;visualMemory?:VisualMemory;editorSource?:DatingProfile;editorInitial?:string;editorLeave?:()=>void;libraryView?:Record<string,{search:string;category:string}>;
    supportExport?:unknown;
    worldSources?:import('../../domain/lumistry-world-reading.js').WorldSourceChoice[];worldSourceIds?:string[];worldSourceSearch?:string;worldSourcePage?:number;worldSourceWarnings?:string[];
    worldEvidenceDraft?:string;worldContextDraft?:string;worldGuideDraft?:WorldGuide;worldReview?:WorldReview;worldSettingsBaseline?:string;worldFieldsDraft?:Array<{key:string;label:string;options:string[]}>;
    savedProfiles?:SavedDatingProfileSummary[];
    savedProfileId?:string;
    savedProfileName?:string;
    savedProfileDeleteId?:string;
    populationWorldDraft?:PopulationWorld;
    authoringArchive?:unknown;
    heightUnit?: HeightUnit;
    profileDiffPending?:ReturnType<typeof publicProfileDiff>;
    savedProfileDiff?:ReturnType<typeof publicProfileDiff>;
    matchNoticeKey?:string;
    discoverCollection?:'all'|'liked'|'saved';discoverPick?:string;setupQuick?:boolean;moodReview?:{tone:'grounded'|'balanced'|'chaotic';baseline:string};
    tab: string;
    draft?: DatingProfile;
    editor?: DatingProfile;
    editingNpc?: boolean;
    selectedProfileId?: string;
    worldContext?: string;
    world?: ReturnType<typeof datingFor>['worldFields'];
    description: string;
    contactId: string;
    busy: boolean;
    profileBusy?: boolean;
    profileStatus?: string;
    profileError?: string;
    profileAction?: string;
    settingsPage?:string;setup?:SetupDraft;setupGroups?:ApplyGroup[];setupPresets?:SetupPreset[];setupName?:string;setupDeleteId?:string;contentDraft?:ExperiencePreferences;contentEdited?:boolean;directBaseline?:{group:ApplyGroup;signature:string};settingsBaselines?:Partial<Record<ApplyGroup,string>>;appThemeDraft?:string;
    pendingProfile?: DatingProfile;
    pendingProfileKind?: string;
    status: string;
    error: string;
    photoIndex: Record<string, number>;
    photoTarget?: string;
    photoBrief?: string;
    filterSessions?:Record<string,FilterSession>;
    filterScope?:string;
    filterLeave?:()=>void;
    filterDraft?: ReturnType<typeof datingFor>['filters'];
    generationDraft?: ReturnType<typeof datingFor>['generationSettings'];
    pipelineDraft?: ReturnType<typeof datingFor>['pipeline'];
    bankDraft?: {
        enabled: boolean;
        chance: number;
    };
    photoPlanIndex?: number;
    selfEditing?: boolean;
    selfPage?:string;characterSection?:string;selfBaseline?:string;preferenceDraft?:PreferenceDraft;preferenceLeave?:()=>void;
    panelHistory?: string[];
    views?: Record<string, { scroll: number; details: string[]; anchor?:{key:string;offset:number} }>;
}
export const newDatingUI = (): DatingUI => ({ tab: 'discover', description: '', contactId: '', busy: false, status: '', error: '', photoIndex: {} });
export function backDating(ui: DatingUI): boolean {
    if(profileEditorDirty(ui)){ui.editorLeave=()=>{clearProfileEditor(ui);backDating(ui);};return true;}
    if(ui.preferenceDraft&&preferenceDraftDirty(ui.preferenceDraft)){ui.preferenceLeave||=()=>{ui.preferenceDraft=undefined;ui.selfPage=undefined;};return true;}
    if(ui.tab==='self'&&ui.selfPage){ui.selfPage=undefined;ui.selfEditing=false;ui.preferenceDraft=undefined;return true;}
    if(ui.tab==='settings'&&ui.settingsPage&&ui.settingsPage!=='home'){ui.settingsPage='home';ui.directBaseline=undefined;return true;}
    if(ui.tab==='filters'&&filtersDirty(ui)){ui.filterLeave=()=>{backDating(ui);};return true;}
    if (ui.photoTarget) ui.photoTarget = undefined;
    else if (ui.draft) { ui.draft = undefined; ui.editingNpc = false; }
    else if (ui.selfEditing) ui.selfEditing = false;
    else if (ui.selectedProfileId) ui.selectedProfileId = undefined;
    else if (['filters', 'settings', 'generate'].includes(ui.tab)) {
        ui.tab = ui.panelHistory?.pop() || 'discover';
    } else return false;
    return true;
}
function openPanel(h: DatingHost, tab: string, settingsPage='home'): void {
    if(profileEditorDirty(h.ui)){h.ui.editorLeave=()=>{clearProfileEditor(h.ui);openPanel(h,tab,settingsPage);};h.render();return;}
    if(h.ui.preferenceDraft&&preferenceDraftDirty(h.ui.preferenceDraft)){h.ui.preferenceLeave=()=>{h.ui.preferenceDraft=undefined;h.ui.selfPage=undefined;openPanel(h,tab,settingsPage);};h.render();return;}
    leaveFilters(h.ui,()=>{if(h.ui.tab!==tab){(h.ui.panelHistory||=[]).push(h.ui.tab);if(tab==='settings'){h.ui.settingsPage=settingsPage;h.ui.directBaseline=undefined;}}h.ui.tab=tab;});h.render();
}
export {acknowledgeSetupSettings} from './lumistry-settings-state.js';
export function acknowledgeWorldReview(ui:DatingUI,d:ReturnType<typeof datingFor>):void {
 const saved=ui.settingsBaselines?.world;if(!saved)return;
 // Accepting world suggestions owns world facts, not unsaved appearance/job choices.
 try{const old=JSON.parse(saved),current=settingsSectionState(d,'world');ui.settingsBaselines!.world=JSON.stringify({...current,appearanceDiversity:old.appearanceDiversity,adultJobs:old.adultJobs,allTropes:old.allTropes});}catch{/* Retain invalid/stale baselines so the server refuses an unsafe overwrite. */}
}
export interface DatingHost {
    visible?:boolean;
    openTimeline?(id:string):void;matchNotices?:MatchNotice[];dismissMatchNotices?():void;planDate?(conversationId:string):void;
    creationConfiguration?:unknown;
    connectionSettings?:import('../../domain/authoring-policy.js').AuthoringPolicy;
    connections?:Array<{id:string;name:string;model?:string;provider:string}>;
    saveConnectionSettings?(settings:import('../../domain/authoring-policy.js').AuthoringPolicy):void;
    state: PhoneState;
    owner: string;
    ui: DatingUI;
    generation: boolean;
    backgroundEnabled: boolean;
    automaticReplies: boolean;
    images: boolean;
    action(action: string, payload?: Record<string, unknown>): void;
    render(): void;
    back(): void;
    openConversation(id: string): void;
    gallery(profileId: string): void;
}
const ICONS: Record<string, string> = {
    flask: '<path d="M9 3h6M10 3v6.2L4.6 18.4A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-2.6L14 9.2V3"/><path d="M7.4 15h9.2"/><circle cx="11" cy="17.6" r=".6" fill="currentColor"/><circle cx="14" cy="12.6" r=".6" fill="currentColor"/>',
    molecule: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="7" r="3"/><circle cx="18" cy="18" r="2"/><path d="M8.2 14.8l7.6-5.6M8.9 17.4l7.2.4"/>',
    envelope: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7.5L12 13.5l8.5-6"/>',
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.8 3.4-5.8 7-5.8s6.4 2 7 5.8"/><path d="M19 3v3M17.5 4.5h3"/>',
    testChat:'<path d="M8 3h8M9 3v14a3 3 0 0 0 6 0V3M9 10h6M5 10H2v8h4l3 3"/><circle cx="12" cy="14" r=".7"/>',
    beakerPerson:'<path d="M6 3h12M7 3v17h10V3"/><circle cx="12" cy="9" r="2"/><path d="M9 16c0-4 6-4 6 0"/>',
    brand: '<path d="M9 3h6M10 3v5.4L5.2 17A2 2 0 0 0 6.9 20h10.2a2 2 0 0 0 1.7-3L14 8.4V3"/><path d="M12 17.4s-2.8-1.7-2.8-3.8a1.5 1.5 0 0 1 2.8-.7 1.5 1.5 0 0 1 2.8.7c0 2.1-2.8 3.8-2.8 3.8z" fill="currentColor" stroke="none"/>',
    heart: '<path d="M12 20.5S3.5 15.6 3.5 9.4A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8.5 1.8c0 6.2-8.5 11.1-8.5 11.1z"/>',
    sparkle: '<path d="M11 3l1.9 6.1L19 11l-6.1 1.9L11 19l-1.9-6.1L3 11l6.1-1.9z"/><path d="M19 3v4M17 5h4"/>',
    x: '<circle cx="12" cy="12" r="9"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    refresh: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20.5 20.5L16 16"/>',
    chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3 3-2.5 4 3.5"/>',
    chat: '<path d="M4 5h16v11H9.5L5 20v-4H4z"/>',
    archive: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8M9 12h6"/>',
    edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.4v.1"/>'
};
function icon(name: string): SVGSVGElement {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="lumistry-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
    return t.content.firstElementChild as SVGSVGElement;
}
const DOODLES: Record<string, string> = {
    camera: '<path class="p2 k" d="M12 26h14l6-10h18l6 10h12v40H12z" stroke-width="3.5" stroke-linejoin="round"/><circle class="w k" cx="40" cy="45" r="14" stroke-width="3.5"/><circle class="m2 k" cx="40" cy="45" r="8" stroke-width="2.5"/><path class="hl" d="M35 41q2-4 6-3" fill="none" stroke-width="3" stroke-linecap="round"/><circle class="y k" cx="60" cy="33" r="3" stroke-width="2"/>',
    star: '<path class="y k" d="M40 6l9.6 19.4 21.4 3.1-15.5 15.1 3.7 21.3L40 54.8 20.8 64.9l3.7-21.3L9 28.5l21.4-3.1z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle class="kdf" cx="33.0" cy="36" r="2.8"/><circle class="kdf" cx="47.0" cy="36" r="2.8"/><path class="kd" d="M35.0 43.0q5.0 5.0 10.0 0" fill="none" stroke-width="2.6" stroke-linecap="round"/><circle class="r" cx="28.0" cy="42.0" r="3.2" opacity=".85"/><circle class="r" cx="52.0" cy="42.0" r="3.2" opacity=".85"/>',
    heart: '<path class="r k" d="M40 70S10 52 10 30a15 15 0 0 1 30-5 15 15 0 0 1 30 5c0 22-30 40-30 40z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle class="kdf" cx="33.0" cy="38" r="2.8"/><circle class="kdf" cx="47.0" cy="38" r="2.8"/><path class="kd" d="M35.0 45.0q5.0 5.0 10.0 0" fill="none" stroke-width="2.6" stroke-linecap="round"/><circle class="r" cx="28.0" cy="44.0" r="3.2" opacity=".85"/><circle class="r" cx="52.0" cy="44.0" r="3.2" opacity=".85"/>',
    bubbles: '<circle class="m2 k" cx="28" cy="50" r="17" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="hl" d="M18 46a11 11 0 0 1 7-7" fill="none" stroke-width="3.5" stroke-linecap="round"/><circle class="p2 k" cx="54" cy="28" r="12" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="hl" d="M48 26a7 7 0 0 1 4-4" fill="none" stroke-width="3" stroke-linecap="round"/><circle class="l2 k" cx="57" cy="58" r="9" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>',
    tube: '<g transform="rotate(25 40 40)"><path class="w k" d="M30 12h20v46a10 10 0 0 1-20 0z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="l k" d="M30 40h20v18a10 10 0 0 1-20 0z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><rect class="y k" x="26" y="7" width="28" height="9" rx="4" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle class="hlf" cx="36" cy="50" r="2.5"/><circle class="hlf" cx="45" cy="45" r="2"/><circle class="kf" cx="38" cy="26" r="2.4"/><circle class="kf" cx="46" cy="26" r="2.4"/><path class="ks" d="M38 31q4 4 8 0" fill="none" stroke-width="2.4" stroke-linecap="round"/></g>',
    cloud: '<path class="w k" d="M24 58a14 14 0 0 1-1-28 17 17 0 0 1 32-3 14 14 0 0 1 5 31z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="hl2" d="M26 33a10 10 0 0 1 8-8" fill="none" stroke-width="3" stroke-linecap="round"/><circle class="kf" cx="35.05" cy="44" r="2.38"/><circle class="kf" cx="46.95" cy="44" r="2.38"/><path class="ks" d="M36.75 49.95q4.25 4.25 8.5 0" fill="none" stroke-width="2.21" stroke-linecap="round"/><circle class="r" cx="30.8" cy="49.1" r="2.72" opacity=".85"/><circle class="r" cx="51.2" cy="49.1" r="2.72" opacity=".85"/><path class="b" d="M20 68l-3 6M40 69l-3 7M60 68l-3 6" fill="none" stroke-width="3.5" stroke-linecap="round"/>',
    sprout: '<path class="k" d="M40 70V38" fill="none" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="g1 k" d="M40 44C22 44 12 32 12 18c16 0 28 10 28 26z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="g2 k" d="M40 34C54 34 66 26 68 12c-16-1-28 8-28 22z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="c k" d="M22 70h36l-4 -10H26z" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>',
    flask: '<path class="w k" d="M30 8h20M34 8v22L14 60a8 8 0 0 0 7 12h38a8 8 0 0 0 7-12L46 30V8" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path class="p" d="M20 50h40l8 12a8 8 0 0 1-7 10H21a8 8 0 0 1-7-10z"/><path class="k" d="M34 8v22L14 60a8 8 0 0 0 7 12h38a8 8 0 0 0 7-12L46 30V8M30 8h20" fill="none" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle class="kf" cx="32" cy="56" r="2.6"/><circle class="kf" cx="48" cy="56" r="2.6"/><path class="ks" d="M35 62q5 5 10 0" fill="none" stroke-width="2.6" stroke-linecap="round"/><circle class="r" cx="26" cy="62" r="3.4"/><circle class="r" cx="54" cy="62" r="3.4"/><circle class="ms" cx="52" cy="16" r="3" fill="none" stroke-width="2.5"/>'
};
function doodle(name: string): SVGSVGElement {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="lumistry-doodle" viewBox="0 0 80 80" aria-hidden="true" focusable="false">${DOODLES[name] || DOODLES.flask}</svg>`;
    return t.content.firstElementChild as SVGSVGElement;
}
function bubbleField(): HTMLElement {
    const field = el('span', 'lumistry-bubbles');
    field.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 7; i++)
        field.append(el('i'));
    return field;
}
const EMPTY_DOODLES: Record<string, string> = { person: 'sprout', flask: 'flask', chat: 'cloud', heart: 'heart' };
function empty(ico: string, text: string): HTMLElement {
    const box = el('div', 'lp-card lumistry-empty');
    box.append(doodle(EMPTY_DOODLES[ico] || 'flask'), el('p', 'lp-copy', text));
    return box;
}
const title = (s: string) => korean(s.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()));
function control(label: string, value: string, onChange: (s: string) => void, type = 'text'): HTMLElement {
    const wrapper = el('label', 'lp-label', label), input = el(type === 'textarea' ? 'textarea' : 'input', type === 'textarea' ? 'lp-textarea' : 'lp-input');
    if (input instanceof HTMLInputElement) {
        input.type = type;
        if (type === 'number' && label === '나이') {
            input.min = '18';
            input.max = '9999';
            input.step = '1';
        }
    }
    input.value = value;
    input.addEventListener('input', () => onChange(input.value));
    wrapper.append(input);
    return wrapper;
}
function choices(label: string, value: string, options: string[] | undefined, change: (s: string) => void): HTMLElement {
    if (!options?.length)
        return control(label, value, change);
    const details = el('details', 'lumistry-choice'), summary = el('summary', '', label + (value ? ': ' + value.split(', ').map(x => korean(x)).join(', ') : ''));
    const selected = new Set(value.split(',').map(x => x.trim()).filter(Boolean));
    const list = el('div', 'lumistry-choice-list');
    const publish = () => { const result = [...selected].join(', '); summary.textContent = label + (result ? ': ' + [...selected].map(x => korean(x)).join(', ') : ''); change(result); };
    const search=el('input','lp-input'),more=act('선택지 더 보기',()=>{limit+=20;refresh();});let limit=20;
    search.type='search';search.placeholder='검색: '+label;search.setAttribute('aria-label','검색: '+label+' 선택지');
    const refresh=()=>{list.replaceChildren();const matches=options.filter(v=>(v+' '+korean(v)).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>Number(selected.has(b))-Number(selected.has(a)));const shown=options.length>20?matches.slice(0,limit):matches;
    for (const option of shown) {
        const label = el('label', 'lp-row'), check = el('input');
        check.type = 'checkbox';
        check.checked = selected.has(option);
        check.addEventListener('change', () => {
            if (check.checked)
                selected.add(option);
            else
                selected.delete(option);
            publish();
        });
        label.append(check, el('span', 'lp-copy', option));
        list.append(label);
    }
      more.hidden=matches.length<=limit;
    };
    if(options.length>20){search.addEventListener('input',()=>{limit=20;refresh();});details.append(search);}
    refresh();
    const custom = control('기타 / 직접 입력', [...selected].filter(x => !options.includes(x)).join(', '), value => {
        for (const item of [...selected])
            if (!options.includes(item))
                selected.delete(item);
        value.split(',').map(x => x.trim()).filter(Boolean).forEach(x => selected.add(x));
        publish();
    });
    details.prepend(summary);details.append(list,custom);if(options.length>20)details.append(more);
    return details;
}
function heightControl(h: DatingHost, initial: string, change: (value: string) => void, range = false): HTMLElement {
    const box = el('div', 'lp-stack lumistry-height-control');
    const output = el('output', 'lp-copy lumistry-range-label');
    let value = initial, unit = h.ui.heightUnit || datingFor(h.state, h.owner).heightUnit;
    const parsed = heightRange(value), existing = value.split(',').map(heightCm).filter((n): n is number => n !== undefined);
    let low = parsed?.[0] ?? (existing.length ? Math.min(...existing) : range ? 140 : 170);
    let high = parsed?.[1] ?? (existing.length ? Math.max(...existing) : 220);
    const floor = Math.min(100, low), ceiling = Math.max(250, high, low);
    const toggles = el('div', 'lp-row lumistry-height-units');
    toggles.setAttribute('role', 'group'); toggles.setAttribute('aria-label', '키 단위');
    const inputs: HTMLInputElement[] = [];
    const buttons: Array<[HTMLButtonElement, HeightUnit]> = [];
    const update = () => {
        output.textContent = '키: ' + (value ? displayHeight(value, unit) : range ? '키 상관없음' : '설정 안 됨');
        for (const [button, choice] of buttons) button.setAttribute('aria-pressed', String(choice === unit));
        inputs.forEach((input, i) => {
            input.min = String(unit === 'metric' ? floor : Math.floor(floor / 2.54));
            input.max = String(unit === 'metric' ? ceiling : Math.ceil(ceiling / 2.54));
            input.value = String(unit === 'metric' ? i ? high : low : Math.round((i ? high : low) / 2.54));
            input.setAttribute('aria-valuetext', formatHeight(i ? high : low, unit));
        });
    };
    for (const [name, choice] of [['미터법 (cm)', 'metric'], ['야드파운드법 (ft/in)', 'imperial']] as const) {
        const button = act(name, () => { unit = choice; h.ui.heightUnit = choice; update(); h.action('height_units', { unit: choice }); });
        buttons.push([button, choice]); toggles.append(button);
    }
    for (let i = 0; i < (range ? 2 : 1); i++) {
        const name = range ? i ? '최대 키' : '최소 키' : '키';
        const label = el('label', 'lp-label', name), input = el('input', 'lumistry-height-slider');
        input.type = 'range'; input.step = '1'; input.setAttribute('aria-label', name);
        input.addEventListener('input', () => {
            const cm = unit === 'metric' ? Number(input.value) : Math.round(Number(input.value) * 2.54);
            if (i) high = Math.max(cm, low); else low = range ? Math.min(cm, high) : cm;
            value = range ? `${low}–${high} cm` : `${low} cm`;
            change(value); update();
        });
        inputs.push(input); label.append(input); box.append(label);
    }
    box.prepend(output, toggles);
    if (range && value && !parsed && existing.length > 1) box.append(el('p', 'lp-copy', '슬라이더를 움직이면 저장된 개별 키가 범위로 바뀌어요.'));
    if (value && !parsed && !existing.length) box.append(el('p', 'lp-copy', '슬라이더를 움직이기 전까지 저장된 키가 유지돼요.'));
    box.append(act(range ? '키 취향 지우기' : '키 지우기', () => { value = ''; change(value); update(); }));
    update(); return box;
}
function ageRange(filters: {
    minAge: number;
    maxAge: number;
}): HTMLElement {
    const box = el('div', 'lp-stack'), label = el('span', 'lp-copy lumistry-range-label');
    const track = el('div', 'lumistry-age-range');
    const lower = el('input'), upper = el('input');
    const ceiling = Math.max(99, filters.maxAge);
    for (const input of [lower, upper]) {
        input.type = 'range';
        input.min = '18';
        input.max = String(ceiling);
        input.step = '1';
    }
    lower.value = String(filters.minAge);
    upper.value = String(filters.maxAge);
    lower.setAttribute('aria-label', '최소 나이');
    upper.setAttribute('aria-label', '최대 나이');
    const update = () => { label.textContent = `나이 범위: ${filters.minAge}–${filters.maxAge}`; lower.setAttribute('aria-valuetext', String(filters.minAge)); upper.setAttribute('aria-valuetext', String(filters.maxAge)); track.style.setProperty('--range-start', `${100 * (filters.minAge - 18) / (ceiling - 18)}%`); track.style.setProperty('--range-end', `${100 * (filters.maxAge - 18) / (ceiling - 18)}%`); lower.style.zIndex = filters.minAge >= ceiling - 1 ? '3' : '1'; };
    lower.addEventListener('input', () => { filters.minAge = Math.min(Number(lower.value), filters.maxAge); lower.value = String(filters.minAge); update(); });
    upper.addEventListener('input', () => { filters.maxAge = Math.max(Number(upper.value), filters.minAge); upper.value = String(filters.maxAge); update(); });
    update();
    track.append(lower, upper);
    box.append(label, track);
    return box;
}
function act(label: string, fn: () => void, primary = false, ico?: string, danger = false,confirmAction?:string): HTMLButtonElement {
    const b = button(label, 'lp-button' + (primary ? ' lp-button-primary' : '') + (danger ? ' lp-button-danger' : ''));
    if(confirmAction)b.dataset.confirmAction=confirmAction;
    b.addEventListener('click', fn);
    if (ico)
        b.prepend(ico.startsWith('doodle:') ? doodle(ico.slice(7)) : icon(ico));
    return b;
}
function editor(h: DatingHost, p: DatingProfile, self: boolean): HTMLElement {
    const card = el('form', 'lp-card lp-stack lumistry-editor');
    if(h.ui.editorSource!==p){h.ui.editorSource=p;h.ui.editorInitial=profileEditSignature(p);}
    card.addEventListener('submit', e => e.preventDefault());
    const section=h.ui.characterSection||'identity';
    if(self){const nav=el('nav','lumistry-library-actions');nav.setAttribute('aria-label','캐릭터 스튜디오 항목');for(const [id,name] of [['identity','기본'],['appearance','외모'],['details','자세한 정보']]){const b=act(name,()=>{h.ui.characterSection=id;h.render();});b.setAttribute('aria-current',section===id?'page':'false');nav.append(b);}card.append(nav);}
    if(!self||section==='identity'){card.append(el('h2', 'lp-title', self ? '내 Lumistry 프로필' : '프로필 초안 검토'), control('표시 이름 / 별명', p.alias, v => p.alias = v), control('나이', String(p.age || ''), v => p.age = Number(v), 'number'), choices('인칭 대명사', p.pronouns, DATING_OPTIONS.pronouns, v => p.pronouns = v), control('내 소개', p.bio, v => p.bio = v, 'textarea'));
    const anon = el('label', 'lp-row'), check = el('input');
    check.type = 'checkbox';
    check.checked = p.anonymous;
    check.addEventListener('change', () => p.anonymous = check.checked);
    anon.append(check, el('span', 'lp-copy', '익명 프로필 — 별명 사용, 사진은 선택'));
    card.append(anon);}
    if(!self||section==='appearance'){
    const looks=el('details','lumistry-editor-appearance');looks.dataset.lumistryDetail='profile-appearance';looks.append(el('summary','','외모'),el('p','lp-copy','이 정보는 사진에 반영돼요. 공개 프로필과 비공개 관심사는 따로 편집해요.'));
    if(p.person){const labels:Record<string,string>={tags:'종족 / 전체 외모',skin:'피부, 털 또는 비늘',face:'얼굴',eyes:'눈',hair:'머리',build:'체격',height:'키',distinctive:'눈에 띄는 특징',usualStyle:'평소 옷차림과 스타일'};for(const [key,label] of Object.entries(labels)){if(key==='height'&&!p.person.appearance.height)continue;looks.append(control(label,p.person.appearance[key as keyof typeof p.person.appearance]||'',v=>(p.person!.appearance as Record<string,string>)[key]=v,'textarea'));}}
    else looks.append(control('외모',p.phoneProfile.appearance,v=>p.phoneProfile.appearance=v,'textarea'));
    if(self){looks.open=true;looks.dataset.forceOpen='true';}
    card.append(looks);}
    if (!self)
        card.append(control('거리 (km)',hasKnownDistance(p)?String(p.distanceKm):'',v=>{p.distanceKm=v.trim()?Number(v):100001;if(v.trim())p.location={...p.location,mode:'radius'};},'number'));
    if(!self){const key=reviewedSettingKey(datingFor(h.state,h.owner));if(key&&profileSettingKey(p)!==key)card.append(el('p','lp-copy','이 배경에 속하는지 확인되지 않았어요. 검토한 세계관에 속하는 인물일 때만 확인하세요.'),act('현재 배경 확인',()=>{p.location={mode:hasKnownDistance(p)?'radius':'setting',settingKey:key};h.render();},false,'check'));}
    if(!self||section==='public'||section==='details'){
    const details = el('details'), summary = el('summary', '', '프로필 세부 정보와 공개 범위');
    details.append(summary);
    for (const key of [...DATING_FIELDS, ...new Set([...datingFor(h.state,h.owner).worldFields.map(w=>w.key),...(datingFor(h.state,h.owner).worldGuide?.species.length?['species']:[])])]) {
        details.append(key === 'height' ? heightControl(h, p.fields[key] || '', v => p.fields[key] = v) : choices(title(key), p.fields[key] || '', key==='kinks'?[...DATING_OPTIONS.kinks,...worldGenreValues(datingFor(h.state,h.owner).worldGuide,datingFor(h.state,h.owner).populationWorld!)]:extraWorldOptions(datingFor(h.state,h.owner))[key]||DATING_OPTIONS[key], v => p.fields[key] = v));
        const row = el('label', 'lp-row'), hidden = el('input');
        hidden.type = 'checkbox';
        hidden.checked = p.hiddenFields.includes(key);
        hidden.addEventListener('change', () => {
            p.hiddenFields = p.hiddenFields.filter(k => k !== key);
            if (hidden.checked)
                p.hiddenFields.push(key);
        });
        row.append(hidden, el('span', 'lp-copy', '공개 프로필에서 숨기기'));
        details.append(row);
    }
    if(self&&section==='public'){details.open=true;details.dataset.forceOpen='true';}
    card.append(details);}

    if(!self||section==='private'||section==='details'){
    const privateSection = el('details');
    privateSection.append(el('summary', '', '사생활과 말투'));
    if(!self)privateSection.append(adultPreferencesEditor(p,datingFor(h.state,h.owner).populationWorld!));
    else {if(section==='private'){privateSection.open=true;privateSection.dataset.forceOpen='true';}privateSection.append(el('p','lp-copy','성인 관심사와 종족 끌림은 나 탭의 전용 목록에서 편집하세요. 관련된 사생활과 말투 정보는 모델/제공자 맥락에 들어갈 수 있어요.'));}
    for (const key of Object.keys(p.privateFields))
        privateSection.append(choices(title(key), p.privateFields[key] || '', DATING_OPTIONS[key], v => p.privateFields[key] = v));
    privateSection.append(el('p', 'lp-muted', '숨긴 항목은 프로필 세부 정보에 남아요. 아래 비공개 정보는 그 내용을 복사하지 않고 덧붙여요.'));
    for (const key of ['personality', 'textingStyle'] as Array<'personality' | 'textingStyle'>)
        privateSection.append(control(title(key), p.phoneProfile[key], v => p.phoneProfile[key] = v, 'textarea'));
    if (p.person) {
        const person = p.person;
        const dossier = el('details');
        dossier.append(el('summary', '', self ? '페르소나의 생활, 친밀함, 말투 · 비공개' : 'NPC의 생활, 친밀함, 말투 · 비공개 편집'));
        for (const [group, values] of Object.entries({ life: person.life, intimacy: person.intimacy, presentation: person.presentation || {}, writingVoice: person.writingVoice || {} })) {
            const section = el('details');
            section.append(el('summary', '', title(group)));
            for (const key of Object.keys(values))
                section.append(control(group === 'intimacy' && ['kinks', 'role', 'boundaries', 'sexualInterests'].includes(key) ? '추가 ' + title(key).toLowerCase() + ' details' : title(key), (values as Record<string, string>)[key], v => (values as Record<string, string>)[key] = v, 'textarea'));
            dossier.append(section);
        }
        const a = person.availability;
        if (!self) dossier.append(control('하루 일과', a.routine, v => a.routine = v, 'textarea'), control('앱 사용 습관', a.appHabits, v => a.appHabits = v, 'textarea'), control('보통 답장 최소 시간 (초)', String(a.minReplySeconds), v => a.minReplySeconds = Number(v), 'number'), control('보통 답장 최대 시간 (초)', String(a.maxReplySeconds), v => a.maxReplySeconds = Number(v), 'number'));
        privateSection.append(dossier);
    }
    if (!self && p.photoPlan.length) {
        const plans = el('details');
        plans.append(el('summary', '', '개별 사진 설명'));
        p.photoPlan.forEach((plan, i) => {
            const row = el('div', 'lp-stack');
            row.append(el('h3', 'lp-title', `사진 ${i + 1}`), control('설명글', plan.caption, v => plan.caption = v), control('사진에 보이는 것', plan.description, v => plan.description = v, 'textarea'), control(plan.visual ? '대체 프롬프트 (편집하면 사용자 프롬프트로 바뀜)' : '이미지 프롬프트', plan.prompt, v => { plan.prompt = v; plan.visual = undefined; }, 'textarea'));
            if (plan.visual) {
                const visual = plan.visual, fields = el('details');
                fields.append(el('summary', '', '생성 계획 상세'));
                for (const key of ['camera', 'interaction', 'spatial', 'environment', 'lighting'] as const)
                    fields.append(control(title(key), visual[key], v => visual[key] = v, 'textarea'));
                visual.subjects.forEach((subject, index) => {
                    const section = el('details');
                    section.append(el('summary', '', `피사체 ${String.fromCharCode(65 + index)} · ${subject.id}`));
                    for (const key of ['position', 'clothing', 'expression', 'pose', 'action', 'gaze'] as const)
                        section.append(control(title(key), subject[key], v => subject[key] = v, 'textarea'));
                    fields.append(section);
                });
                row.append(fields);
            }
            plans.append(row);
        });
        card.append(plans);
    }
    card.append(privateSection);}
    card.append(el('p', 'lp-copy', '공개 항목은 매치에게 보여요. 비공개 항목은 캐릭터의 비밀이지만 관련 내용은 비공개 맥락으로 모델/제공자에게 전송될 수 있어요. 여러 값은 쉼표로 구분하세요.'));
    const save = act(self ? '프로필 저장' : 'NPC 수락', () => {if(self)h.ui.profileDiffPending=publicProfileDiff(datingFor(h.state,h.owner).self,p);h.action(self ? 'self' : h.ui.editingNpc ? 'edit' : 'accept', { profile: p, ...(self&&h.ui.selfBaseline!==undefined?{baseline:h.ui.selfBaseline}:{}) });}, true, 'check');
    save.disabled = h.ui.busy;
    const bar=el('div','lumistry-save-bar'),dirty=el('span','','초안을 검토하세요');dirty.setAttribute('role','status');
    const discard=act(self?'캐릭터 편집 내용 버리기':'초안 버리기',()=>{clearProfileEditor(h.ui);h.render();},false,'x');
    bar.append(dirty,save,discard);card.append(bar);
    const preview=el('aside','lumistry-editor-preview');preview.setAttribute('aria-label','데이트 카드 실시간 미리보기');
    const paint=()=>{dirty.textContent=profileEditorDirty(h.ui)?'저장 안 된 변경 사항':'저장 안 된 편집 없음';preview.replaceChildren(el('h2','lp-title','데이트 카드 미리보기'),profileCard(h,p,false));};
    card.addEventListener('input',paint);card.addEventListener('change',paint);paint();
    const layout=el('div','lumistry-editor-layout');layout.append(card,preview);return layout;
}
function photoInventory(p: DatingProfile) {
    return [...p.photoPlan.map((plan, planIndex) => ({ plan, planIndex, photo: p.photos.find(x => x.planIndex === planIndex) })), ...p.photos.filter(x => x.planIndex === undefined || !p.photoPlan[x.planIndex]).map(photo => ({ plan: undefined, planIndex: undefined, photo }))];
}
function portrait(p: DatingProfile, photo?: DatingProfile['photos'][number], description = ''): HTMLElement {
    const frame = el('span', 'lumistry-portrait');
    let hash = 0;
    for (const char of p.alias) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    frame.style.setProperty('--portrait-hue', String(hash % 360));
    if (photo?.url) {
        const image = el('img');image.draggable=false; image.src = photo.url; image.alt = description || photo.caption || `${p.alias} 프로필 사진`; image.loading = 'lazy';
        image.addEventListener('load',()=>frame.classList.add('lumistry-pixels-ready'));
        image.addEventListener('error', () => { image.remove(); frame.classList.add('lumistry-portrait-fallback'); });
        frame.append(image);
    } else frame.classList.add('lumistry-portrait-fallback');
    const fallback = el('span', 'lumistry-portrait-placeholder');
    const mascot = doodle('flask');
    mascot.classList.add('lumistry-mascot');
    fallback.append(bubbleField(), mascot, el('span', 'lumistry-photo-label', '아직 사진 없음'), el('span', 'lumistry-monogram', p.alias.slice(0, 1).toUpperCase()));
    frame.append(fallback);
    return frame;
}
function portraitIdentity(p: DatingProfile, compact = false): HTMLElement {
    const overlay = el(compact ? 'span' : 'div', 'lumistry-portrait-identity');
    const fields = publicDatingProfile(p).fields as Record<string, string>;
    overlay.append(el(compact ? 'strong' : 'h2', 'lumistry-portrait-name', `${p.alias}, ${p.age}`));
    if (fields.occupation) overlay.append(el(compact ? 'small' : 'p', '', fields.occupation));
    overlay.append(el(compact ? 'small' : 'p', 'lumistry-portrait-distance', datingLocationLabel(p)));
    return overlay;
}
function profileCard(h: DatingHost, p: DatingProfile, canManage = false): HTMLElement {
    const card = el('article', 'lp-card lumistry-profile');
    const inventory = photoInventory(p), body = el('div', 'lumistry-profile-body');
    const photoCopy = el('div', 'lumistry-photo-copy');
    let hero: HTMLElement;
    const showPhoto = (requested: number, focusLabel?: string) => {
        const index = Math.max(0, Math.min(requested, inventory.length - 1)), entry = inventory[index], photo = entry?.photo;
        h.ui.photoIndex[p.id] = index;
        const nextHero = portrait(p, photo, entry?.plan?.description);
        nextHero.classList.add('lumistry-hero');
        if (inventory.length > 1) {
            const pagination = el('div', 'lumistry-photo-pagination');
            pagination.setAttribute('aria-label', '프로필 사진');
            inventory.forEach((_, i) => {
                const dot = button('', 'lumistry-photo-segment'); dot.setAttribute('aria-label', `사진 ${i + 1} / ${inventory.length}`);
                dot.setAttribute('aria-current', i === index ? 'true' : 'false');
                dot.addEventListener('click', () => showPhoto(i, `사진 ${i + 1} / ${inventory.length}`)); pagination.append(dot);
            });
            nextHero.append(pagination);
            for (const [label, offset, cls, ico] of [['이전 사진', -1, 'previous', 'chevronLeft'], ['다음 사진', 1, 'next', 'chevronRight']] as const) {
                const arrow = act(label, () => showPhoto((index + offset + inventory.length) % inventory.length, label), false, ico);
                arrow.classList.add('lumistry-photo-arrow', 'lumistry-photo-' + cls);
                arrow.setAttribute('aria-label', label); nextHero.append(arrow);
            }
        }
        if(!photo?.url&&entry?.plan?.description){nextHero.classList.add('lumistry-described-photo');const description=el('div','lumistry-photo-description-card');description.tabIndex=0;description.setAttribute('aria-label','저장된 사진 설명이에요. 이미지는 만들지 않아도 돼요');description.append(el('strong','','글로 설명한 사진'),el('p','lumistry-photo-description',entry.plan.description));nextHero.append(description);}
        nextHero.append(portraitIdentity(p));
        if (canManage) {
            const capture = act(photo ? '이 사진 다시 만들기' : '이 사진 만들기', () => {
                const current = inventory[h.ui.photoIndex[p.id] || 0];
                h.action('photo', { profileId: p.id, ...(current?.planIndex !== undefined ? { planIndex: current.planIndex } : {}), ...(current?.photo ? { index: p.photos.indexOf(current.photo) } : {}) });
            }, false, 'doodle:camera');
            capture.classList.add('lumistry-photo-camera');
            capture.setAttribute('aria-label', photo ? '이 사진 다시 만들기' : '이 사진 만들기');
            capture.title = photo ? '표시된 사진 다시 만들기' : '표시된 사진 생성';
            capture.disabled = !h.images || h.ui.busy;
            nextHero.append(capture);
        }
        if (hero) hero.replaceWith(nextHero); else card.prepend(nextHero);
        hero = nextHero;
        if (focusLabel) [...hero.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === focusLabel)?.focus({ preventScroll: true });
        photoCopy.replaceChildren();
        if (entry?.plan?.caption || photo?.caption) photoCopy.append(el('p', 'lumistry-caption', entry?.plan?.caption || photo?.caption));

    };
    showPhoto(h.ui.photoIndex[p.id] || 0);
    if(h.ui.tab==='discover')card.dataset.first=datingFor(h.state,h.owner).tools?.presentation||'photo';
    body.append(photoCopy); card.append(body);
    if (p.pronouns) body.append(el('p', 'lp-copy', p.pronouns));
    const bio=p.bio?el('p', 'lumistry-bio', p.bio, true):undefined;
    const fields = (publicDatingProfile(p).fields || {}) as Record<string, string>, chips = el('div', 'lumistry-tags');
    const more = el('details', 'lumistry-profile-facts'); more.append(el('summary', '', '이 사람 더 알아보기'));
    if(bio){if(h.ui.tab==='discover'&&p.bio.length>135){body.append(el('p','lumistry-bio lumistry-bio-preview',p.bio.slice(0,132).trimEnd()+'…'));more.append(bio);}else body.append(bio);}
    const front=h.ui.tab==='discover'?frontQuestion(p):undefined;
    const moreChips = el('div', 'lumistry-tags');
    for (const [k, v] of Object.entries(fields)) if (v) {
        const tag = el('span', 'lumistry-tag'); tag.append(el('strong', '', `${title(k)}: `), document.createTextNode(k === 'height' ? displayHeight(v, h.ui.heightUnit || datingFor(h.state, h.owner).heightUnit) : v.split(', ').map(x => korean(x)).join(', ')));
        (['interests', 'intentions', 'monogamy'].includes(k)&&chips.childElementCount<2 ? chips : moreChips).append(tag);
    }
    if (chips.childElementCount) body.append(chips);
    for (const prompt of p.person?.prompts || []) {
        const answer = el('div', 'lumistry-profile-answer'); answer.append(el('h3', '', prompt.question), el('p', 'lumistry-bio', prompt.answer)); (h.ui.tab==='discover'&&prompt!==front?more:body).append(answer);
    }
    if (moreChips.childElementCount) more.append(moreChips);
    if (more.childElementCount > 1) body.append(more);
    if(canManage)body.append(profileEvidenceTools(h,datingFor(h.state,h.owner),p));
    if (canManage) {
        const tools = el('details', 'lumistry-profile-tools lumistry-context-menu');
        const menuLabel = el('summary', '', '⋯'); menuLabel.setAttribute('aria-label', '프로필 및 사진 옵션');
        tools.append(menuLabel);
        const actions = el('div', 'lumistry-actions');
        const generate = act('사진 생성', () => { h.ui.photoTarget = p.id; h.ui.photoBrief = ''; h.render(); }, false, 'camera');
        generate.disabled = !h.images || h.ui.busy;
        if (p.id !== 'self') {
            const develop = act(p.development?.error ? '배경 이야기 다시 만들기' : 'NPC 프로필 발전시키기', () => h.action('enrich', { profileId: p.id }), false, 'sparkle');
            develop.disabled = Boolean(h.ui.profileBusy) || !h.generation || (!!p.development && !datingFor(h.state, h.owner).pipeline.enrichment) || (!!p.development && !datingFor(h.state, h.owner).decisions.some(x => x.profileId === p.id && (x.status === 'matched' || x.exchanged)) && !h.state.contacts.find(c => c.id === p.contactId)?.presence.lastSceneAt);
            if (p.development) {
                const decision = datingFor(h.state, h.owner).decisions.find(x => x.profileId === p.id);
                const canPortray = decision?.exchanged || h.state.contacts.find(c => c.id === p.contactId)?.presence.lastSceneAt;
                if (!p.development.error && (canPortray ? p.development.portrayal : p.development.match)) { develop.textContent = '배경 이야기 완성됨'; develop.disabled = true; }
                develop.title = p.development.error || '배경 이야기는 서로 매치된 뒤 만들어지고, 연락처를 교환하거나 만남이 확정되면 더 깊어져요.';
            }
            if(datingFor(h.state,h.owner).generationSettings.experience?.voiceLab){const lab=act('대화 연습 · 모델 요청, 정식 이야기 아님',()=>h.action('voice_lab',{profileId:p.id}),false,'sparkle');lab.disabled=h.ui.busy||!h.generation||!p.development||!datingFor(h.state,h.owner).decisions.some(x=>x.profileId===p.id&&x.status==='matched');actions.append(lab);}
            if(!datingFor(h.state,h.owner).decisions.some(x=>x.profileId===p.id&&x.status==='matched')){
                const force=act('강제 매치',()=>h.action('force_match',{profileId:p.id}),false,'doodle:heart');force.disabled=!!h.ui.busy||!datingFor(h.state,h.owner).self;actions.append(force);
            }
            actions.append(develop, act('프로필 편집', () => { h.ui.draft = structuredClone(p); h.ui.editingNpc = true; h.render(); }, false, 'edit'));
            if (!datingFor(h.state, h.owner).decisions.some(x => x.profileId === p.id && x.conversationId))
                actions.append(act('프로필 제거', () => h.action('remove', { profileId: p.id }), false, 'trash', true,'remove'));
        }
        const rewriting=el('details','lp-stack');rewriting.append(el('summary','','공개 항목 하나 다시 쓰기'));
        const item=el('select','lp-select');item.setAttribute('aria-label','다시 쓸 공개 항목');
        const addItem=(value:string,label:string)=>{const option=el('option','',label);option.value=value;item.append(option);};
        addItem('bio','소개');p.person?.prompts.forEach((_q,i)=>addItem(`answer:${i}`,`답변 ${i+1}`));p.photoPlan.forEach((_plan,i)=>addItem(`caption:${i}`,`설명글 ${i+1}`));
        const rewrite=act('다시 쓴 초안 만들기',()=>{const [target,index]=item.value.split(':');h.action('rewrite_item',{profileId:p.id,target,...(index!==undefined?{index:Number(index)}:{})});},false,'sparkle');rewrite.disabled=!h.generation||!!h.ui.profileBusy;rewriting.append(item,rewrite);actions.append(rewriting);
        actions.append(generate, act('갤러리에서 선택', () => h.gallery(p.id), false, 'image'));
        const currentPhoto = () => inventory[h.ui.photoIndex[p.id] || 0]?.photo;
        if (p.photos.length) {
            const reroll = act('이 사진 다시 뽑기', () => { const photo = currentPhoto(); if (photo) h.action('photo', { profileId: p.id, index: p.photos.indexOf(photo) }); }, false, 'refresh');
            const remove = act('이 사진 제거', () => { const photo = currentPhoto(); if (photo) h.action('photo_remove', { profileId: p.id, index: p.photos.indexOf(photo) }); }, false, 'trash', true);
            tools.addEventListener('toggle', () => { reroll.disabled = remove.disabled = !currentPhoto() || h.ui.busy; });
            actions.append(reroll, remove);
        }
        tools.append(actions);
        if(p.hasPrivateAuthoring)tools.append(act('비공개 작성 내역 보기',()=>h.action('inspect_profile_authoring',{profileId:p.id}),h.ui.busy,'eye'));
        else if(p.authoring){const inspector=el('details','lp-stack');inspector.append(el('summary','','비공개 작성 내역 보기'),profileAuthoringSources(p.authoring,p.development?.voiceLab));tools.append(inspector);}

        if (p.photoPlan.length) {
            const plans = el('details');
            plans.append(el('summary', '', '계획된 사진'));
            p.photoPlan.forEach((plan, planIndex) => {
                const row = el('div', 'lp-stack'), existing = p.photos.findIndex(x => x.planIndex === planIndex);
                row.append(el('p', 'lp-copy', `${planIndex + 1}. ${plan.caption || title(plan.kind)}`));
                const generate = act(existing >= 0 ? '이 계획 사진 다시 뽑기' : '이 사진 만들기', () => h.action('photo', { profileId: p.id, planIndex, ...(existing >= 0 ? { index: existing } : {}) }), false, existing >= 0 ? 'refresh' : 'camera');
                generate.disabled = !h.images || h.ui.busy;
                row.append(el('p', 'lumistry-bio', plan.description), generate);
                plans.append(row);
            });
            tools.append(plans);
        }
        if (p.id !== 'self') {
            const encounter = el('details', 'lumistry-encounter');
            const canEncounter=nearbyEncounterPossible(p,datingFor(h.state,h.owner)),encounterButton=act(p.encounterAvailable?'우연한 만남 가능':'근처에서 마주칠 수 있게 하기',()=>h.action('encounter',{profileId:p.id}),false,p.encounterAvailable?'check':undefined);encounterButton.disabled=!canEncounter;
            encounter.append(el('summary','','롤플레이에서 마주칠 가능성'),el('p','lp-copy',canEncounter?'이 사람을 근처에서 마주칠 수 있게 해요. 만남이나 연락처 교환이 확정되는 것은 아니에요.':'이 위치에서는 근처에서 마주칠 수 없어요. 거리와 배경을 먼저 확인하세요. \'어디든\'은 가깝다는 뜻이 아니에요.'),encounterButton);
            tools.append(encounter);
        }
        card.prepend(tools);
    }
    for (const [name, position] of [['star', 'tl'], ['bubbles', 'tr']]) {
        const sticker = doodle(name);
        sticker.classList.add('lumistry-sticker', 'lumistry-sticker-' + position);
        card.append(sticker);
    }
    return card;
}
function connectionActions(h: DatingHost, p: DatingProfile, x: DatingDecision): HTMLElement {
    const card = el('div', 'lumistry-connection-actions lp-stack');
    if (x.status === 'matched' && x.conversationId) {
        card.append(act('데이트 채팅 열기', () => h.openConversation(x.conversationId!), true, 'chat'));
        if(h.planDate)card.append(act('데이트 계획',()=>h.planDate!(x.conversationId!)));
        card.append(renderAgreedDateSummaries(h.state,h.owner,x.conversationId,id=>h.openTimeline?.(id)));
        if (p.privateFields.photoOpener && !h.state.conversations.find(c => c.id === x.conversationId)?.messages.length) {
            const opener = act('받을 사진 만들기', () => h.action('photo', { profileId: p.id, incoming: true }), false, 'camera');
            opener.disabled = h.ui.busy || !h.images;
            card.append(opener);
        }
        const exchange = el('details');
        exchange.append(el('summary', '', x.exchanged ? '연락처 교환함' : '연락처 교환하기'));
        let agreed = Boolean(x.exchanged);
        const label = el('label', 'lp-row'), check = el('input');
        check.type = 'checkbox';
        check.checked = agreed;
        check.addEventListener('change', () => { agreed = check.checked; ordinary.disabled = !agreed || h.ui.busy; });
        label.append(check, el('span', 'lp-copy', '두 캐릭터가 연락처 교환에 동의했어요.'));
        const ordinary = act('일반 메시지 열기', () => {
            if (agreed)
                h.action('exchange', { profileId: p.id, confirmed: true });
        }, false, 'chat');
        ordinary.disabled = !agreed || h.ui.busy;
        exchange.append(label, ordinary);
        card.append(exchange, act('매치 해제', () => h.action('unmatch', { profileId: p.id }), false, 'x', true,'unmatch'));
    }
    if (x.status === 'unmatched' && x.conversationId)
        card.append(act('보관된 채팅 읽기', () => h.openConversation(x.conversationId!), false, 'chat'));
    if (x.status === 'evaluating')
        card.append(act('중단된 평가 복구', () => h.action('recover'), false, 'refresh'));
    if (x.status === 'error')
        card.append(act('실패한 좋아요 제거', () => h.action('clear_error', { profileId: p.id }), false, 'trash', true,'remove'));
    return card;
}
function connectionStatus(x: DatingDecision): string {
    return x.status === 'error' ? '확인 필요' : x.status === 'evaluating' ? '관심 확인 중' : x.status === 'pending' ? '대기 중' : x.status === 'matched' ? '매치됨' : title(x.status);
}
function matchTile(h: DatingHost, p: DatingProfile, x: DatingDecision): HTMLElement {
    const tile = button('', 'lumistry-match-card'); tile.setAttribute('aria-label', `${p.alias}, ${p.age} · ${connectionStatus(x)} · 프로필 보기`);
    const photo = p.photos.find(photo => photo.url), plan = photo ? (photo.planIndex !== undefined ? p.photoPlan[photo.planIndex] : undefined) : p.photoPlan[0];
    const frame = portrait(p, photo, plan?.description); frame.append(portraitIdentity(p, true), el('span', 'lumistry-match-status', connectionStatus(x))); tile.append(frame);
    tile.addEventListener('click', () => { h.ui.selectedProfileId = p.id; h.render(); });
    return tile;
}
function inboxRow(h: DatingHost, p: DatingProfile, x: DatingDecision, cachedConversation?: import('../../types.js').PocketConversation): HTMLButtonElement | null {
    const c = cachedConversation || h.state.conversations.find(c => c.id === x.conversationId);
    if (!c||c.channel!=='dating'||c.datingOwnerId!==h.owner||c.archived) return null;
    const row = button('', 'lumistry-inbox-row');
    const avatar = el('span', 'lp-avatar', p.alias.slice(0, 1).toUpperCase()), photo = p.photos.find(photo => photo.url);
    if (photo) { const image = el('img'); image.src = photo.url; image.alt = ''; image.loading = 'lazy'; image.addEventListener('error', () => image.remove()); avatar.append(image); }
    const copy = el('span', 'lumistry-inbox-copy'), top = el('span', 'lumistry-inbox-top');
    const latest = c.messages.filter(m => m.sender !== 'system').at(-1);
    top.append(el('strong', '', p.alias, true));
    if (latest) { const time = el('time', '', formatTime(latest.createdAt)); time.dateTime = latest.createdAt; top.append(time); }
    const preview = latest ? `${latest.sender === 'persona' ? '나: ' : ''}${latest.text || (latest.datingPhoto || latest.imageId ? '사진' : '메시지')}` : '매치됐어요. 인사해 보세요.';
    copy.append(top, el('span', 'lumistry-inbox-preview', preview)); row.append(avatar, copy);
    const unread = conversationUnreadForDevice(h.state, c, h.owner);
    row.dataset.datingConversation=c.id;row.dataset.unreadCount=String(unread);
    if (unread) { row.classList.add('has-unread'); row.append(el('span', 'lp-unread', String(unread))); }
    row.setAttribute('aria-label', `${p.alias}${unread ? `, 안 읽음 ${unread}개` : ''}: ${preview}`);
    row.addEventListener('click', () => h.openConversation(c.id)); return row;
}
function sectionHeading(titleText: string, subtitle: string): HTMLElement {
    const heading = el('div', 'lumistry-section-heading'); heading.append(el('h1', '', titleText), el('p', 'lp-copy', subtitle)); return heading;
}

function savedProfileControls(h:DatingHost):HTMLElement {
 const box=el('details','lp-card lp-stack lumistry-saved-profiles');box.dataset.lumistryDetail='saved-profiles';
 box.append(el('summary','','저장된 데이트 프로필'),el('p','lp-copy','다른 채팅에서 쓸 비공개 사본을 보관해요. 사본을 불러와 검토한 뒤 프로필 저장을 누르면 적용돼요. 매치와 대화는 원래 채팅에 남아요.'));
 const refresh=act(h.ui.savedProfiles?'저장된 사본 새로고침':'저장된 사본 둘러보기',()=>h.action('saved_profile_list'));refresh.disabled=h.ui.busy;box.append(refresh);
 const entries=h.ui.savedProfiles;
 if(entries){
  const select=el('select','lp-select');select.setAttribute('aria-label','저장된 데이트 프로필');const empty=el('option','','저장된 사본 선택');empty.value='';select.append(empty);
  for(const entry of entries){const option=el('option','',entry.name+(entry.personaName?' · '+entry.personaName:''));option.value=entry.id;select.append(option);}
  select.value=h.ui.savedProfileId||'';select.disabled=h.ui.busy;select.addEventListener('change',()=>{h.ui.savedProfileId=select.value;h.ui.savedProfileDeleteId=undefined;h.render();});box.append(select);
  if(!entries.length)box.append(el('p','lp-copy','저장된 재사용 사본이 아직 없어요.'));
  const entry=entries.find(e=>e.id===h.ui.savedProfileId);
  if(entry){
   box.append(el('p','lp-copy','저장 시각: '+entry.updatedAt+' · 불러오면 저장 안 된 현재 편집 내용이 바뀌어요. 저장하기 전까지 사용 중인 프로필은 그대로예요.'));
   const load=act('불러와서 검토',()=>h.action('saved_profile_load',{profileId:entry.id,revision:entry.revision}),true);load.disabled=h.ui.busy||!!h.ui.profileBusy;box.append(load);
   const remove=act('저장된 사본 삭제',()=>{h.ui.savedProfileDeleteId=entry.id;h.render();},false,undefined,true);remove.disabled=h.ui.busy;box.append(remove);
   if(h.ui.savedProfileDeleteId===entry.id){const confirm=act('사본 삭제 확인',()=>h.action('saved_profile_delete',{profileId:entry.id,revision:entry.revision}),false,undefined,true);confirm.disabled=h.ui.busy;box.append(el('p','lp-copy','이 재사용 사본만 삭제돼요. 사용 중인 프로필과 채팅은 남아요.'),confirm,act('사본 유지',()=>{h.ui.savedProfileDeleteId=undefined;h.render();}));}
  }
 }
 const active=datingFor(h.state,h.owner).self,current=h.ui.selfEditing||!active?h.ui.editor:active;
 if(current){
  box.append(control('저장된 사본 이름',h.ui.savedProfileName??current.alias,v=>h.ui.savedProfileName=v));
  const payload=()=>({name:h.ui.savedProfileName??current.alias,profile:current});
  const save=act('새 사본으로 저장',()=>h.action('saved_profile_save',payload()));save.disabled=h.ui.busy||!!h.ui.profileBusy;box.append(save);
  const entry=entries?.find(e=>e.id===h.ui.savedProfileId);
  if(entry){const update=act('선택한 사본 업데이트',()=>h.action('saved_profile_save',{...payload(),profileId:entry.id,revision:entry.revision}));update.disabled=save.disabled;box.append(update);}
  box.append(el('p','lp-copy','사본을 저장해도 사용 중인 프로필이 바뀌거나 무언가 생성되지 않아요. 외모, 답변, 공개 설정, 갤러리 참조가 포함돼요.'));
 }
 return box;
}

export function renderLumistry(h:DatingHost):HTMLDivElement {
    const start=performanceNow();try{return polishLumistry(renderLumistryContent(h),h);}finally{frontendPerformance.record('ui','lumistry.'+(h.ui.tab==='settings'?(h.ui.settingsPage||'home'):h.ui.tab),performanceNow()-start);}
}
function renderLumistryContent(h: DatingHost): HTMLDivElement {
    const page = el('div', 'lp-page lumistry');
    page.dataset.pocketApp = 'dating';
    page.dataset.lumistryScope = `${h.state.chatId}:${h.state.characterId}:${h.owner}`;
    page.dataset.lumistryView = h.ui.tab==='self'&&h.ui.selfPage ? 'self:'+h.ui.selfPage : h.ui.photoTarget ? `photo:${h.ui.photoTarget}` : h.ui.draft ? `draft:${h.ui.draft.id}` : h.ui.selfEditing ? 'self:edit' : h.ui.selectedProfileId ? `profile:${h.ui.selectedProfileId}` : h.ui.tab;
    if(h.ui.tab==='settings')page.dataset.lumistryView='settings:'+(h.ui.settingsPage||'home')+(h.ui.settingsPage==='setup'?':'+(h.ui.setup?.step||0):'');
    page.dataset.lumistryTheme = datingFor(h.state).theme;
    const nav = el('div', 'lp-nav');
    const brand = el('span', 'lumistry-brand');
    brand.setAttribute('aria-hidden', 'true');
    brand.append(icon('brand'));
    nav.append(act('뒤로', h.back, false, 'chevronLeft'), el('span', 'lp-nav-title', 'Lumistry'), brand);
    page.append(nav);
    if (h.owner !== h.state.pocketPersonaActorId) {
        const entries = Object.entries(h.state.lumistry || {}).filter(([owner, d]) => owner === h.owner || d.profiles.some(p => p.contactId === h.owner));
        const content = el('div', 'lp-content');
        content.append(el('p', 'lp-copy', 'NPC의 휴대폰이라 볼 수만 있어요. 조건이 맞는 보관함 NPC는 참여를 켰을 때만 데이트를 시작할 수 있어요. 매치는 데이트나 연애 관계가 아니에요.'));
        for (const [owner, d] of entries) {
            if (owner === h.owner && d.self)
                content.append(profileCard(h, d.self));
            for (const x of d.decisions) {
                const p = d.profiles.find(p => p.id === x.profileId);
                if (!p || (owner !== h.owner && p.contactId !== h.owner))
                    continue;
                const card = el('article', 'lp-card lp-stack');
                card.append(el('h2', 'lp-title', owner === h.owner ? p.alias : d.self?.alias || '매치'), el('p', 'lp-copy', title(x.status)));
                if (x.connectionIntent)
                    card.append(el('p', 'lp-copy', `둘러보는 중: ${x.connectionIntent}`));
                if (x.conversationId)
                    card.append(act(x.status === 'unmatched' ? '보관된 채팅 읽기' : '데이트 채팅 읽기', () => h.openConversation(x.conversationId!), false, 'chat'));
                content.append(card);
            }
        }
        if (!entries.length)
            content.append(empty('flask', '이 NPC의 데이트 활동이 아직 없어요.'));
        page.append(content);
        return page;
    }
    const tabs = el('nav', 'lumistry-tabs');
    tabs.setAttribute('aria-label', 'Lumistry 탭');
    for (const [key, label, ico] of [['discover', '둘러보기', 'flask'], ['matches', '매치', 'molecule'], ['inbox', '받은 메시지', 'testChat'], ['self', '나', 'beakerPerson']]) {
        const b = act(label, () => {
            if(profileEditorDirty(h.ui)){h.ui.editorLeave=()=>{clearProfileEditor(h.ui);h.ui.tab=key;h.render();};h.render();return;}
            if(h.ui.preferenceDraft&&preferenceDraftDirty(h.ui.preferenceDraft)){h.ui.preferenceLeave=()=>{h.ui.preferenceDraft=undefined;h.ui.selfPage=undefined;h.ui.tab=key;h.render();};h.render();return;}
            h.ui.selfPage=undefined;h.ui.preferenceDraft=undefined;
            if(!leaveFilters(h.ui,()=>{h.ui.tab=key;})){h.render();return;}
            h.ui.selfEditing = false;
            h.ui.draft = undefined;
            h.ui.photoTarget = undefined;
            h.ui.panelHistory = [];
            h.ui.selectedProfileId = undefined;
            h.render();
        }, false, ico);
        b.setAttribute('aria-current', h.ui.tab === key ? 'page' : 'false');
        tabs.append(b);
    }
    page.append(tabs);
    const content = el('div', 'lp-content');
    const d = datingFor(h.state, h.owner);
    if(h.matchNotices?.length){const notices=h.matchNotices,notice=el('section','lumistry-match-notice');const key=JSON.stringify(notices.map(n=>[n.profileId,n.conversationId,n.forced])),fresh=h.ui.matchNoticeKey!==key;h.ui.matchNoticeKey=key;notice.dataset.new=String(fresh);notice.setAttribute('role',fresh?'status':'region');notice.setAttribute('aria-label','새 매치');notice.setAttribute('aria-live',fresh?'polite':'off');notice.append(el('strong','',notices.length>1?`새 매치 ${notices.length}건`:notices[0].forced?'매치가 만들어졌어요':'서로 좋아요를 눌렀어요.'));for(const n of notices){const person=d.profiles.find(p=>p.id===n.profileId);notice.append(act(`인사하기${notices.length>1?' → '+(person?.alias||'내 매치'):''}`,()=>{h.dismissMatchNotices?.();h.openConversation(n.conversationId);}));}notice.append(act('닫기',()=>{h.dismissMatchNotices?.();h.render();}));content.append(notice);}

    page.append(content);
    const preferenceScope=JSON.stringify([h.state.chatId,h.state.characterId,h.owner]);
    if(h.ui.preferenceDraft&&h.ui.preferenceDraft.scope!==preferenceScope){h.ui.preferenceDraft=undefined;h.ui.preferenceLeave=undefined;h.ui.selfPage=undefined;}
    if(h.ui.editorLeave){const warning=el('section','lp-card lp-stack');warning.setAttribute('role','alertdialog');warning.setAttribute('aria-label','저장 안 된 프로필 변경');warning.append(el('h2','lp-title','저장 안 된 변경 사항'),el('p','lp-copy','계속 편집하거나 이 초안을 버리세요. 저장된 프로필은 바뀌지 않았어요.'),act('계속 편집',()=>{h.ui.editorLeave=undefined;h.render();}),act('변경 사항 버리고 나가기',()=>{const go=h.ui.editorLeave;clearProfileEditor(h.ui);go?.();h.render();},false,undefined,true));content.append(warning);return page;}
    if(h.ui.preferenceLeave){const warning=el('div','lp-card lp-stack');warning.dataset.draftWarning='true';warning.setAttribute('role','alertdialog');warning.setAttribute('aria-label','저장 안 된 취향');warning.append(el('h2','lp-title','저장 안 된 취향'),el('p','lp-copy','나가기 전에 계속 편집하거나 초안을 버리세요. 저장된 취향은 바뀌지 않았어요.'),act('계속 편집',()=>{h.ui.preferenceLeave=undefined;h.render();}),act('변경 사항 버리고 나가기',()=>{const go=h.ui.preferenceLeave;h.ui.preferenceLeave=undefined;go?.();h.render();},false,undefined,true));content.append(warning);return page;}
    const settingsTools=h.ui.tab==='settings'?el('details','lp-card lumistry-settings-section'):undefined;
    const diagnostics=el('div','lp-stack');
    if(settingsTools)settingsTools.append(el('summary','','문제 해결 및 보관함'),diagnostics,qualityTools(d));
    const exportDiagnostics=act('모든 Lumistry 진단 내보내기',()=>h.action('export_diagnostics',{frontendPerformance:frontendPerformance.snapshot('ui')}),!!h.ui.busy,'download');

    diagnostics.append(el('p','lp-copy','설정, 측정값, 실패 기록, 보관된 복구 자료를 담은 비공개 파일 하나.'));
    diagnostics.append(act('민감 정보 뺀 지원 파일 미리보기',()=>h.action('export_diagnostics',{redacted:true}),false,'eye'));
    if(h.ui.supportExport){const preview=el('details','lp-card');preview.open=true;preview.append(el('summary','','민감 정보를 뺀 지원 파일'),el('p','lp-copy','기술적인 수치만 있어요. 공유 전에 검토하세요. 완전한 익명을 보장하지 않아요.'));const text=JSON.stringify(h.ui.supportExport,null,2),body=el('pre','',text);body.style.maxHeight='240px';body.style.overflow='auto';preview.append(body,act('지원 파일 다운로드',()=>{const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='lumistry-support.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}),act('미리보기 닫기',()=>{h.ui.supportExport=undefined;h.render();}));content.append(preview);}

    if (h.ui.tab === 'filters') {
        content.append(renderSimpleFilters(h,d,{ageRange,choices,height:(value,change)=>heightControl(h,value,change,true)}));
        const extras=el('details');extras.append(el('summary','','나의 비공개 관심사 · 필터와 별개'),act('내 관심사',()=>{h.ui.tab='self';h.ui.selfPage='interests';h.render();}),act('세계관 및 고급 설정',()=>openPanel(h,'settings')));content.append(extras);
        return page;
    }
    if (h.ui.tab === 'self' && (!d.self || h.ui.selfEditing)) page.dataset.lumistryView = 'self:edit';
    if (d.discoveryJob && d.discoveryJob.status !== 'complete' && !h.ui.profileBusy) {
        const progress=el('div','lp-copy');const parked=d.discoveryJob.slots.filter(slot=>slot.status==='failed').length;progress.textContent=parked?`저장된 초안 ${parked}개를 확인해야 해요. 준비된 프로필은 계속 볼 수 있어요. 자세한 내용은 저장된 작성 내역을 여세요.`:d.discoveryJob.lastError||'저장된 찾기 진행 내역이 있어요. 더 찾기를 누르면 남은 후보를 이어서 만들어요.';diagnostics.append(progress);
    }
    if(h.ui.tab==='settings'&&h.ui.settingsPage==='technical'){
    const periodUsage=subtractUsage(d.discoveryAccounting,d.measurementBaseline?.accounting),periodTelemetry=measurementTelemetry(d.creationTelemetry||emptyCreationTelemetry(),d.measurementBaseline);
    if(periodUsage.calls)diagnostics.append(el('p','lp-copy',`찾기 사용량: 이번 측정 기간 호출 ${periodUsage.calls}회. 전체 보고된 호출 ${periodUsage.reported}회에서 입력 ${periodUsage.input.toLocaleString()} + 출력 ${periodUsage.output.toLocaleString()} 토큰. 보고되지 않은 사용량은 제외했어요.`));
    {
        const t=creationSummary(periodTelemetry),panel=el('details','lumistry-progress');panel.append(el('summary','','생성 측정값'),el('p','lp-copy',`게시 ${t.published} · 미완성 ${t.unfinished} · 중단된 후보 ${t.abandoned}. 호출 ${t.usage.calls}회, 전체 측정 ${t.usage.reported}/${t.usage.calls}. 보고된 토큰 입력 ${t.usage.input.toLocaleString()} + 출력 ${t.usage.output.toLocaleString()} (추론 ${t.usage.reasoning.toLocaleString()} 포함). 보고되지 않은 사용량은 제외.`),el('p','lp-copy',`사진 호출 ${t.photoCalls}회에서 사진 기록 ${t.photoRecords}개 수락, 중단된 요청 ${t.interrupted}개. 첫 시도 통과 ${t.firstPassAccepted}/${t.firstPass}, 복구 ${t.repairsAccepted}/${t.repairs}, 보고된 토큰 입력 ${t.repairUsage.input.toLocaleString()} + 출력 ${t.repairUsage.output.toLocaleString()}. 캐시 입력 확인 ${t.cachedReported}/${t.usage.calls}, 보고된 캐시 입력 토큰 ${t.cachedInput.toLocaleString()}.${t.callsPerPublished===undefined?'':` 게시된 후보당 복구를 포함해 ${t.callsPerPublished.toFixed(2)}회 호출.${t.tokensPerPublished===undefined?'':' '+Math.round(t.tokensPerPublished).toLocaleString()+' 토큰이 게시된 후보당 보고됨.'}`} 전체 합계에는 미완성·중단된 작업도 포함되며 금액은 알 수 없어요.`));panel.append(el('p','lp-copy',`오류 상태 기록된 요청 ${t.validationReported}/${t.usage.calls}: 오류 없음 ${t.validResponses}, 오류 있음 ${t.invalidResponses}. 요청 크기 기록 ${t.sectionReported}/${t.usage.calls}. 원본 바이트는 제공자 토큰이 아니에요.`));panel.append(act('생성 측정값 내보내기',()=>{const payload={version:1,exportedAt:new Date().toISOString(),settings:d.generationSettings.creation,configuration:h.creationConfiguration,publishedPlans:d.profiles.flatMap(p=>p.creationPlan?[{planId:p.creationPlan.id,contract:p.creationPlan.creationContract,work:{roleId:p.creationPlan.work.roleId,family:p.creationPlan.work.family,domain:p.creationPlan.work.domain},species:p.creationPlan.species?{id:p.creationPlan.species.id,family:p.creationPlan.species.family}:undefined,speciesPolicy:p.creationPlan.speciesPolicyVersion,speciesCatalog:p.creationPlan.speciesCatalogVersion,creativeSpecies:p.creationPlan.creativeSpecies?.status,appearance:p.creationPlan.appearance,aesthetic:p.creationPlan.aesthetic,experience:p.creationPlan.experience,photoCount:p.creationPlan.photoCount,questionCount:p.creationPlan.questionCount}]:[]),lifetime:d.discoveryAccounting,measurementStartedAt:d.measurementBaseline?.startedAt,cumulative:periodTelemetry,jobs:[d.discoveryJob,d.draftJob].filter(Boolean).map(j=>({id:j!.id,contract:j!.creationContract,scheduling:j!.scheduling,invocation:j!.invocation,spent:j!.spent,metrics:j!.metrics,plans:j!.slots.map(s=>({slot:s.id,planId:s.plan?.id,policy:s.plan?.policyVersion,catalog:s.plan?.catalogVersion,species:s.plan?.species?{id:s.plan.species.id,family:s.plan.species.family}:undefined,speciesPolicy:s.plan?.speciesPolicyVersion,speciesCatalog:s.plan?.speciesCatalogVersion,creativeSpecies:s.plan?.creativeSpecies?.status,appearance:s.plan?.appearance,aesthetic:s.plan?.aesthetic,status:s.status}))})),limits:'보고된 토큰 사용량만 표시해요. 추론은 출력에 포함돼요. 금액은 알 수 없어요. 프롬프트 문서는 현재 지침이며 과거에 보낸 요청 원문이 아니에요.'};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='lumistry-creation-measurements.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},false,'download'));const archiveButton=act('측정값 보관 후 초기화',()=>h.action('archive_measurements'),false,'archive',true,'archive_measurements');archiveButton.disabled=!!(h.ui.profileBusy||h.ui.busy);panel.append(archiveButton,el('p','lp-copy',`이 기간을 보관하고 화면의 수치와 최근 진단을 지워요. 프로필, 초안, 누적 사용량, 지출 한도는 유지돼요.${d.measurementBaseline?' 현재 기간 시작: '+d.measurementBaseline.startedAt+'.':''} 이전 기간에서 넘어온 후보에는 전체 프로필 평균 비용이 표시되지 않아요.`));
        const saved=el('details');saved.append(el('summary','','보관된 측정 기간'));
        for(const archive of d.measurementArchives||[])saved.append(act(`${archive.createdAt} · 호출 ${archive.calls}회 · 보고된 토큰 ${(archive.input+archive.output).toLocaleString()}`,()=>h.action('archive_read',{archiveId:archive.id}),false,'eye'));
        if(!d.measurementArchives?.length)saved.append(el('p','lp-copy','보관된 기간이 아직 없어요.'));panel.append(saved);
        if((h.ui.authoringArchive as any)?.kind==='measurements')panel.append(el('pre','lumistry-authoring-source',JSON.stringify(h.ui.authoringArchive,null,2)),act('보관된 측정값 다운로드',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(h.ui.authoringArchive,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='lumistry-archived-measurements.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},false,'download'),act('보관함 닫기',()=>{h.ui.authoringArchive=undefined;h.render()},false,'x'));
        diagnostics.append(panel);
    }
    }
    const authoringJobs=[['찾기',d.discoveryJob],['직접 작성 초안',d.draftJob]] as const;
    if(h.ui.tab==='discover')for(const [label,job] of authoringJobs)for(const slot of job?.slots||[]){const proposal=slot.progress?.draft.speciesProposal;
        if(slot.plan?.creativeSpecies?.status!=='reserved'||!proposal)continue;
        const review=el('section','lumistry-progress lp-stack');review.append(el('strong','','임시 종족 검토 · '+proposal.name),el('p','lp-copy','이 캐릭터에게만 수락돼요. 세계에 새 종족이 생기는 것은 아니에요. 계속하기 전에 신체와 배경이 맞는지 검토하세요.'));
        for(const key of ['bodyPlan','limbs','surface','face','currentForm','compatibility','minAdultAge','requires'])review.append(el('p','lp-copy',key+': '+(Array.isArray(proposal[key])?proposal[key].join(', '):String(proposal[key]))));
        const payload={slotId:slot.id,jobId:job!.id,planRevision:slot.plan.revision,manual:label==='직접 작성 초안',proposalSnapshot:JSON.stringify(proposal)};
        review.append(act('이 캐릭터의 종족으로 수락',()=>h.action('species_accept',payload),h.ui.profileBusy,'check'),act('임시 종족 거절',()=>h.action('species_reject',payload),h.ui.profileBusy,'x'));content.append(review);
    }
    if(h.ui.tab==='discover'&&!h.ui.profileBusy&&!h.ui.profileError&&d.discoveryJob?.lastError&&['partial','paused'].includes(d.discoveryJob.status)){
        const attention=el('section','lumistry-progress');attention.setAttribute('role','alert');attention.append(el('strong','','저장된 찾기 작업을 확인해야 해요'),el('p','lp-copy',d.discoveryJob.lastError),act('저장된 작업 검토',()=>openPanel(h,'settings','technical')));content.append(attention);
    }
    if(h.ui.tab==='settings'&&h.ui.settingsPage==='technical'&&authoringJobs.some(([,job])=>job?.slots.some(s=>s.progress||s.quarantinedProgress))){
        const inspect=el('details','lumistry-progress');inspect.append(el('summary','','비공개 미완성 작성 내역'),el('p','lp-copy','편집자만 보는 자료예요. 미완성 인물은 공개 프로필이나 연락처가 아니에요.'));
        for(const [label,job] of authoringJobs){
            for(const slot of job?.slots.filter(s=>s.progress||s.quarantinedProgress)||[]){
                const section=el('details');
                const draft={jobId:job!.id,slotId:slot.id,manual:label==='직접 작성 초안'};
                section.append(el('summary','',`${label} · ${slot.id} · ${slot.progress?.task||'저장 검토'}`),act('저장된 초안 보기',()=>h.action('inspect_draft_authoring',draft),h.ui.busy,'eye'));
                if(slot.status==='failed')section.append(el('p','lp-copy',slot.quarantineReason||slot.progress?.problems.slice(0,2).join('; ')||(slot.progress?.lastAttempt?.outcome==='provider-failed'&&slot.progress.lastAttempt.issues?.some(i=>i.code==='timeout')?'제공자가 결과를 돌려주기 전에 시간이 초과됐어요. 작성용 추론/출력 설정을 확인한 뒤 이 초안 다시 시도와 더 찾기를 누르세요. 저장된 정보와 수락된 작업은 유지돼요.':'제공자 요청이 멈췄어요. 작성용 연결 설정을 확인한 뒤 이 초안을 다시 시도하세요.')));
                for(const issue of slot.progress?.issues||[])section.append(el('p','lp-copy',`${issue.recordId||issue.labels.join(', ')||'초안'} · ${issue.code}: ${issue.message}`));
                section.append(act('비공개 복구 자료 내보내기',()=>h.action('export_repair_evidence',draft),h.ui.busy,'download'));
                section.append(el('p','lp-copy','비공개 자료에는 이 초안의 작성 및 Lumistry 요청 데이터가 제공자 형식으로 바뀌기 전 상태로 담겨요.'));
                if(slot.status==='failed'&&!slot.quarantinedProgress&&slot.plan?.creativeSpecies?.status!=='rejected'&&!slot.progress?.draft.speciesProposal)section.append(act('이 초안 다시 시도',()=>h.action('retry_slot',{slotId:slot.id,manual:label==='직접 작성 초안'}),h.ui.profileBusy,'refresh'));
                inspect.append(section);
            }
            if(job?.slots.some(s=>s.progress)&&!h.ui.profileBusy)inspect.append(act(label==='찾기'?'미완성 찾기 버리기':'미완성 직접 작성 초안 버리기',()=>h.action(label==='찾기'?'discard_discovery':'discard_manual'),false,'trash',true));
        }
        inspect.append(el('p','lp-copy','버리면 선택한 작업과 사용량 요약이 지워져요. 게시된 프로필과 원래 생성 기록은 남아요.'));
        diagnostics.append(inspect);
    }
    for(const [jobLabel,job] of authoringJobs) if(h.ui.tab==='settings'&&h.ui.settingsPage==='technical'&&job?.metrics.length){
        const usage = discoveryUsageSummary(job), detail = el('details', 'lumistry-progress');
        detail.append(el('summary', '', `${jobLabel} 사용량`), el('p','lp-copy',`백엔드 작성 버전: ${job.authoringRevision}`), el('p', 'lp-copy', `${jobLabel==='직접 작성 초안'?(job.reviewDraft?'준비된 초안 1개':'준비된 초안 0개'):(d.measurementBaseline?job.metrics.reduce((n,m)=>n+m.accepted,0):usage.published)+'개 프로필 저장됨'} · 보관된 요청 ${usage.attempts}개 · 수정이 필요한 응답 ${usage.rejected}개`));
        detail.append(el('p', 'lp-copy', usage.reportedAttempts ? `요청 ${usage.attempts}개 중 ${usage.reportedAttempts}개에서 입력 ${usage.promptTokens.toLocaleString()} + 출력 ${usage.completionTokens.toLocaleString()} 토큰이 보고됐어요. 보고되지 않은 사용량과 중단된 요청은 제외되며 청구 합계가 아니에요.` : '이 요청들의 토큰 사용량을 제공자가 알려주지 않았어요. 글자 크기와 출력 한도는 토큰 요금이 아니에요.'));
        if(job.invocation){const i=job.invocation,elapsed=(at:string)=>Math.max(0,(Date.parse(at)-Date.parse(i.startedAt))/1000).toFixed(1);detail.append(el('p','lp-copy',`실행 목표 ${job.scheduling?.readyTarget||5}, 묶음 상한 ${job.scheduling?.photoBatchCap||5}, 동시 작업 ${job.scheduling?.workers||1}. 시작 시 준비된 프로필 ${i.startingReady}개.${i.firstPublishedAt?' 첫 새 프로필: '+elapsed(i.firstPublishedAt)+'s.':''}${i.completedAt?' 목표 완료: '+elapsed(i.completedAt)+'s.':''}`));}
        const quality = discoveryQualitySummary(job);
        if (quality.attempts) {
            detail.append(el('p', 'lp-copy', `현재 진행: 첫 시도 ${quality.first}개 중 ${quality.firstAccepted}개 통과 · 복구 ${quality.repairs}개 중 ${quality.repairsAccepted}개 통과.`));
            detail.append(el('p', 'lp-copy', `현재 요청 ${quality.attempts}개 중 ${quality.measured}개에서 측정된 토큰 ${quality.tokens.toLocaleString()}, 보고된 추론 토큰 ${quality.reasoning.toLocaleString()} (출력에 포함).${quality.tokensPerProfile !== undefined ? ` 저장된 프로필당 측정 토큰 ${quality.tokensPerProfile.toLocaleString()}.` : ' 작업이 아직 끝나지 않아 프로필당 비용은 추정할 수 없어요.'}`));
        }
        const providerFailures=job.metrics.filter(m=>m.failureLayer==='provider').length;
        const authoringFailures=job.metrics.filter(m=>['authoring','validation','parse','protected-field'].includes(m.failureLayer||'')).length;
        if(providerFailures||authoringFailures)detail.append(el('p','lp-copy',`제공자 실패 ${providerFailures}회 · 수정이 필요한 작성 응답 ${authoringFailures}개. 분류되지 않은 이전 시도는 위 합계에 남아 있어요.`));
        const attempts=el('details');attempts.append(el('summary','','최근 요청 진단'));
        for(const metric of job.metrics.slice(-8)){
            const measured=typeof metric.promptTokens==='number'&&typeof metric.completionTokens==='number'?`입력 ${metric.promptTokens.toLocaleString()} + 출력 ${metric.completionTokens.toLocaleString()} 토큰`:'사용량 알 수 없음';
            attempts.append(el('p','lp-copy',`${metric.task||metric.stage||'기록 안 된 단계'} · ${metric.failureLayer==='provider'?'제공자 실패':['authoring','validation','parse','protected-field'].includes(metric.failureLayer||'')?'수정 필요':metric.checkpoint?'저장된 진행':'분류 안 됨'} · ${measured}${metric.unresolvedLabels?.length?' · '+metric.unresolvedLabels.join(', '):''}${metric.validationIssues?.length?' · '+metric.validationIssues.map(i=>(i.recordId?i.recordId+': ':'')+i.code).join(', '):''}`));
        }
        detail.append(attempts);
        diagnostics.append(detail);
    }
    if ((h.ui.profileBusy || h.ui.profileStatus || h.ui.profileError) && (h.ui.tab!=='discover'||h.ui.profileAction!=='discover'||h.ui.profileError||h.ui.pendingProfile)) {
        const status = el('details', 'lumistry-progress');status.dataset.lumistryDetail='profile-progress';
        status.open = Boolean(h.ui.profileError);
        if (h.ui.profileError) status.setAttribute('data-force-open', '');
        const worldReading=h.ui.profileAction==='world',imageChecking=h.ui.profileAction==='image_check';
        status.append(el('summary', '', imageChecking?(h.ui.profileError?'이미지 검사 확인 필요':h.ui.profileBusy?'저장된 이미지 검사 중':'이미지 검사 완료'):worldReading?(h.ui.profileError?'세계관 읽기 확인 필요':h.ui.profileBusy?'세계관 읽는 중':'세계관 읽기 완료'):h.ui.profileError ? '프로필 생성 확인 필요' : h.ui.pendingProfile ? '프로필 준비됨 · 검토' : h.ui.profileBusy?'프로필 생성 중':h.ui.profileStatus?.match(/^\d+ profiles ready/)?.[0]||'프로필 업데이트 완료'));
        status.setAttribute('role', h.ui.profileError ? 'alert' : 'status');
        const statusText=el('p','lp-copy',h.ui.profileError||h.ui.profileStatus||(worldReading?'세계관 자료 읽는 중…':'백그라운드에서 프로필 만드는 중…'));statusText.dataset.lumistryProfileStatus='';status.append(statusText);
        if(h.ui.worldReview&&h.ui.tab==='settings'&&h.ui.settingsPage!=='world')status.append(act('세계관 제안 검토',()=>{h.ui.settingsPage='world';h.render();}));
        if (h.ui.pendingProfile)
            status.append(act('생성된 프로필 검토', () => {
                if (h.ui.pendingProfileKind === 'self_draft') {
                    h.ui.editor = h.ui.pendingProfile;
                    h.ui.draft = undefined;
                    h.ui.tab = 'self';
                    h.ui.selfEditing = true;
                }
                else {
                    h.ui.draft = h.ui.pendingProfile;
                    h.ui.editingNpc = h.ui.pendingProfileKind === 'edit_draft';
                }
                h.ui.pendingProfile = undefined;
                h.ui.pendingProfileKind = '';
                h.render();
            }, true, 'edit'));
        if (h.ui.profileBusy)
            status.append(act(imageChecking?'이미지 검사 취소':worldReading?'세계관 읽기 취소':'프로필 생성 취소', () => h.action('cancel_profiles'), false, 'x'));
        else
            status.append(act('닫기', () => { h.ui.profileStatus = ''; h.ui.profileError = ''; h.ui.profileAction=undefined; h.render(); }));
        content.append(status);
    }
    if (h.ui.error) {
        const error = el('div', 'lp-card lumistry-error');error.append(el('strong','','확인 필요'),el('p','',h.ui.error),el('p','lp-copy','저장된 프로필과 통과한 단계는 유지돼요.'));
        error.prepend(icon('alert'));
        error.setAttribute('role', 'alert');
        content.append(error);
    }
    if (h.ui.busy) {
        const status = el('div', 'lumistry-inline-status');const statusText=el('span','',h.ui.status||'작업 중…');statusText.dataset.lumistryInlineStatus='';status.append(statusText);
        status.setAttribute('role', 'status');
        status.append(act('취소', () => h.action('cancel'), false, 'x'));
        content.append(status);
    }
    if (h.ui.photoTarget) {
        const p = h.ui.photoTarget, box = el('div', 'lp-card lp-stack');
        box.append(control('사진 설명', h.ui.photoBrief || '', v => h.ui.photoBrief = v, 'textarea'), act('사진 한 장 생성', () => h.action('photo', { profileId: p, description: h.ui.photoBrief || '' }), true, 'camera'), act('뒤로', () => { h.ui.photoTarget = undefined; h.render(); }, false, 'chevronLeft'));
        content.append(box);
        return page;
    }
    if (h.ui.draft) {
        content.append(editor(h, h.ui.draft, false));
        return page;
    }
    if (h.ui.tab === 'settings') {
        content.classList.add('lumistry-settings');
        const destination=h.ui.settingsPage||'home';
        const appearance=el('section','lp-card lp-stack'),discovery=el('section','lp-card lp-stack lumistry-settings-section'),people=el('details','lumistry-settings-section'),personality=el('details','lp-card lp-stack lumistry-settings-section'),worldOverview=el('section','lp-card lp-stack lumistry-world-overview'),pipeline=el('details','lp-card lumistry-settings-section');
        let bankPart:HTMLElement=el('details');
        const settings=h.ui.generationDraft ||= structuredClone(d.generationSettings);
        if(destination==='app') {
        const label = el('label', 'lp-label', '테마'), select = el('select', 'lp-select');
        for (const [value, name] of [['sticker', '스티커 연구소'], ['distillery', '증류소'], ['modern', '모던']]) {
            const option = el('option', '', name); option.value = value; option.selected = (h.ui.appThemeDraft??d.theme) === value; select.append(option);
        }
        select.disabled = h.ui.busy;
        select.addEventListener('change', () => h.ui.appThemeDraft=select.value);
        label.append(select);
        appearance.append(el('h2', 'lp-title', '앱 테마'), label, el('p', 'lp-copy', '이 테마를 적용하려면 앱 및 연동을 저장하세요.'));

        }
        if(destination==='world') {
        const adultRow=el('label','lp-row'),adultInput=el('input');adultInput.type='checkbox';adultInput.checked=settings.adultJobs!==false;adultInput.addEventListener('change',()=>settings.adultJobs=adultInput.checked);adultRow.append(adultInput,el('span','','성인 산업 직업 포함'));
        const appearanceRow=el('label','lp-row'),appearanceInput=el('input');appearanceInput.type='checkbox';appearanceInput.checked=settings.appearanceDiversity!==false;appearanceInput.addEventListener('change',()=>settings.appearanceDiversity=appearanceInput.checked);appearanceRow.append(appearanceInput,el('span','','외모 다양하게'));
        people.dataset.lumistryDetail='people-appearance';people.append(el('summary','','인물과 외모'),el('p','lp-copy','종족은 세계관 선택을 따라요. 새 인물의 피부색, 얼굴, 머리, 옷은 자동으로 다양해져요. 저장된 인물의 외모는 그대로예요.'),appearanceRow,el('p','lp-copy','사람과 비슷한 캐릭터의 피부색, 얼굴, 머리를 다양하게 계획해요.'),adultRow,el('p','lp-copy','직업의 다양성일 뿐, 끌림이나 성적 취향을 정하지 않아요.'));
        const toggle = el('label', 'lp-row'), input = el('input');
        input.type = 'checkbox'; input.checked = settings.allTropes;
        input.addEventListener('change', () => settings.allTropes = input.checked);
        toggle.append(input, el('span', '', '전체 인물 유형 사용'));
        const catalog = el('details'); catalog.append(el('summary', '', `인물 유형 ${DATING_TROPES.length}개 모두 보기`));
        catalog.append(el('p', 'lp-copy', '기본 9가지: ' + MAIN_DATING_TROPES.map(t => t.label).join(', ')));
        for (const trope of DATING_TROPES.filter(t => !t.main)) catalog.append(el('p', 'lp-copy', `${trope.label}${trope.condition !== 'any' ? ` (${trope.condition} 배경)` : ''} — ${trope.profile}`));
        people.append(toggle,el('p','lp-copy','끄면 기본 유형 9가지만 사용해요. 켜면 전체 목록에서 어울리는 아이디어를 더해요.'),catalog);
        }
        if(destination==='discovery') {
        discovery.append(el('h2','lp-title','찾기'));
        const speed=el('details','lumistry-settings-section');speed.append(el('summary','','생성 속도'),el('p','lp-copy','묶음이 클수록 호출이 줄어요. 프로필 두 개가 토큰을 함께 쓸 수 있어요.'));
        settings.creation ||= {readyTarget:5,photoBatchCap:5,workers:1};
        for(const [key,labelText,values] of [['readyTarget','준비해 둘 프로필',[5,10,25]],['photoBatchCap','요청당 설명할 사진',[3,4,5]],['workers','한 번에 생성할 프로필',[1,2]]] as const){
            const label=el('label','lp-label',labelText),select=el('select','lp-select');
            for(const value of values){const option=el('option','',String(value));option.value=String(value);option.selected=settings.creation[key]===value;select.append(option);}
            select.addEventListener('change',()=>{(settings.creation as any)[key]=Number(select.value)});label.append(select);if(key==='readyTarget')discovery.append(label);else speed.append(label);
        }
        discovery.append(speed);
        }
        if(destination==='world') {
        h.ui.worldSettingsBaseline||=worldBaseline(d);
        const world=h.ui.populationWorldDraft ||= structuredClone(d.populationWorld||normalizePopulationWorld(undefined,d.worldContext));
        const worldBox=el('section','lp-stack');
        const worldKind=el('select','lp-select');worldKind.setAttribute('aria-label','인구 세계관 프로필');
        for(const kind of ['modern','historical','fantasy','cyberpunk','spacefaring','custom'] as const){const option=el('option','',title(kind));option.value=kind;option.selected=world.kind===kind;worldKind.append(option);}
        worldKind.addEventListener('change',()=>{h.ui.populationWorldDraft=worldDefaults(worldKind.value as PopulationWorld['kind']);h.render();});const worldLabel=el('label','lp-label','세계관 종류');worldLabel.append(worldKind);worldBox.append(worldLabel,el('p','lp-copy','세계관 종류는 시대/기술 기본값을 정해요. 종족과 마법은 별개라서 현대 배경에도 인간이 아닌 사람과 검토된 마법이 있을 수 있어요.'));
        const capabilities=el('details','lumistry-settings-section');capabilities.append(el('summary','','기술과 제도'),el('p','lp-copy','이 배경에 존재하는 것을 고르세요. 어떤 직업과 세부 사항이 그럴듯한지 제한해요.'));
        for(const cap of WORLD_CAPABILITIES){const row=el('label','lp-row'),input=el('input');input.type='checkbox';input.checked=world.capabilities.includes(cap);input.addEventListener('change',()=>{world.capabilities=input.checked?[...world.capabilities,cap]:world.capabilities.filter(c=>c!==cap)});row.append(input,el('span','',title(cap.replaceAll('_',' '))));capabilities.append(row);}
        worldBox.append(capabilities,control('이 세계관의 최대 성인 나이',String(world.maxAdultAge),v=>world.maxAdultAge=Math.round(Math.max(18,Math.min(9999,Number(v)||99))),'number'));
        worldBox.append(worldGuideEditor(h,world));
        worldOverview.append(el('h2','lp-title','세계관과 배경'));
        const palette=h.ui.worldGuideDraft?.species||d.worldGuide?.species||[];
        const worldStatus=el('p','lp-copy',`${title(world.kind)} · ${palette.length?palette.length+'개 종족 선택됨':'선택한 종족 목록 없음'}`);worldStatus.setAttribute('role','status');worldOverview.append(worldStatus,el('p','lp-copy','이야기를 읽어 배경을 제안받고 검토하세요. 직접 편집할 수도 있어요.'));
        const readWorld=act('세계관 읽고 필터 제안받기',()=>h.action('world',{extraEvidence:h.ui.worldEvidenceDraft,selectedSourceIds:h.ui.worldSourceIds}),false,'sparkle');readWorld.disabled=h.ui.busy||!!h.ui.profileBusy||!h.generation;worldOverview.append(readWorld);
        worldOverview.append(act('읽을 자료 선택',()=>h.action('world_sources'),false,'eye'));
        if(h.ui.worldSources){const picker=el('details','lp-stack');picker.open=true;picker.append(el('summary','','다음에 읽을 자료'));const search=el('input','lp-input');search.type='search';search.placeholder='자료 찾기';search.value=h.ui.worldSourceSearch||'';const rows=el('div','lp-stack'),pager=el('div','lp-row');
          const draw=()=>{const found=h.ui.worldSources!.filter(s=>s.label.toLowerCase().includes(search.value.toLowerCase()));const page=Math.max(0,Math.min(h.ui.worldSourcePage||0,Math.max(0,Math.ceil(found.length/24)-1)));rows.replaceChildren();pager.replaceChildren();rows.append(el('p','lp-copy',`자료 ${found.length}개, 최대 64개 선택 가능. 설정 발췌는 모두 합쳐 24,000자까지예요.`));for(const source of found.slice(page*24,page*24+24)){const label=el('label','lp-row'),choice=el('input');choice.type='checkbox';choice.checked=(h.ui.worldSourceIds||[]).includes(source.id);choice.addEventListener('change',()=>{const ids=new Set(h.ui.worldSourceIds||[]);if(choice.checked){if(ids.size>=64){choice.checked=false;return;}ids.add(source.id);}else ids.delete(source.id);h.ui.worldSourceIds=[...ids];});label.append(choice,document.createTextNode(source.label+(source.originalCharacters===undefined?' · 내용 읽지 않음':` · ${source.originalCharacters}자`)));rows.append(label);if(source.reason)rows.append(el('small','lp-copy',source.reason));}if(page)pager.append(act('이전 자료',()=>{h.ui.worldSourcePage=page-1;draw();}));if((page+1)*24<found.length)pager.append(act('다음 자료',()=>{h.ui.worldSourcePage=page+1;draw();}));};
          search.addEventListener('input',()=>{h.ui.worldSourceSearch=search.value;h.ui.worldSourcePage=0;draw();});picker.append(search,rows,pager,...(h.ui.worldSourceWarnings||[]).map(w=>el('p','lp-copy',w)));draw();worldOverview.append(picker);
        }
        const advanced = el('details', 'lumistry-advanced-settings lumistry-settings-section');advanced.dataset.lumistryDetail='world-manual';
        advanced.append(el('summary', '', '세계관 세부 편집'),worldBox);
        advanced.append(control('추가 세계관 근거 (선택)',h.ui.worldEvidenceDraft||'',v=>h.ui.worldEvidenceDraft=v,'textarea'),el('p','lp-copy','자료에서 읽지 못하는 설정을 추가하세요. 다음에 세계관 읽기를 직접 누를 때 근거로 쓰이며 자동으로 확정되지 않아요.'));
        const separate=act('별도 배경 시작',()=>h.action('setting_new'),false,'plus');separate.disabled=!reviewedSettingKey(d)||h.ui.busy;advanced.append(el('p','lp-copy','요약을 다듬어도 같은 배경으로 유지돼요. 다른 세계로 옮길 때는 별도 배경을 쓰세요. 저장된 인물과 매치는 그대로예요.'),separate);
        if (d.worldContext)
            {const summary=el('details');summary.append(el('summary','','저장된 세계관 요약'),el('p','lumistry-bio',d.worldContext));advanced.append(summary);}
        if(h.ui.worldReview)worldOverview.append(worldReviewEditor(h,h.ui.worldReview));
        if (h.ui.world&&!h.ui.worldReview) {
            const preview = el('div', 'lp-card lp-stack');
            preview.append(el('h2', 'lp-title', '배경 제안 검토'), control('세계관 맥락', h.ui.worldContext || '', v => h.ui.worldContext = v, 'textarea'));
            for (const w of h.ui.world)
                preview.append(control('분류 이름', w.label, v => w.label = v), control(`${w.label} options`, w.options.join(', '), v => w.options = v.split(',').map(x => x.trim()).filter(Boolean)));
            preview.append(act('제안 수락', () => h.action('world_accept', { worldFields: h.ui.world, worldContext: h.ui.worldContext }), true, 'check'), act('버리기', () => { h.ui.world = undefined; h.render(); }, false, 'x'));
            worldOverview.append(preview);
        }

        worldOverview.append(advanced);
        }
        if(destination==='experience') {
        personality.append(el('summary','','성격과 분위기'));
        personality.append(el('p','lp-copy','새 프로필의 분위기와 대화 속 깜짝 요소(선택)를 고르세요.'));
        const experience = settings.experience = normalizeExperience(settings.experience);
        const modes = el('div', 'lumistry-actions');
        for (const [value,label] of [['A','프로필만'],['B','대화만'],['C','둘 다']] as const) {
            const choose=act(label,()=>{experience.scope=value;h.render();},experience.scope===value);
            choose.setAttribute('aria-pressed',String(experience.scope===value));modes.append(choose);
        }
        const tones=el('div','lumistry-actions');
        for (const value of ['grounded','balanced','chaotic'] as const) {
            const choose=act(title(value),()=>{Object.assign(experience,EXPERIENCE_PRESETS[value],{tone:value});h.render();},experience.tone===value);
            choose.setAttribute('aria-pressed',String(experience.tone===value));tones.append(choose);
        }
        personality.append(el('h3','','추가 성격을 적용할 곳'),modes,el('h3','','분위기'),tones);
        const tuning=el('details');tuning.append(el('summary','','성격 세부 조정'));
        for(const [field,label,group] of [['tropeRate','프로필 유형 빈도','profile'],['exaggeration','프로필 과장 정도','profile'],['socialLift','소셜 기회 상승','social'],['socialIntensity','소셜 강도','social']] as const){
            const row=el('label','lp-stack'),slider=el('input'),value=el('span','',String(experience[field]));slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.value=String(experience[field]);slider.disabled=group==='profile'?experience.scope==='B':experience.scope==='A';slider.setAttribute('aria-label',label);slider.addEventListener('input',()=>{experience[field]=Number(slider.value);value.textContent=slider.value;});row.append(el('span','',label),slider,value);tuning.append(row);
        }
        const parody=el('label','lp-row'),parodyInput=el('input');parodyInput.type='checkbox';parodyInput.checked=experience.parody;parodyInput.addEventListener('change',()=>experience.parody=parodyInput.checked);parody.append(parodyInput,el('span','','가상의 봇/사기 계정 패러디 포함'));
        const lab=el('label','lp-row'),labInput=el('input');labInput.type='checkbox';labInput.checked=experience.voiceLab;labInput.addEventListener('change',()=>experience.voiceLab=labInput.checked);lab.append(labInput,el('span','','매치 말투 연습 도구 켜기'));
        tuning.append(parody,lab,el('p','lp-copy','소셜 상승은 글쓰기 기회를 일정 범위에서 늘리는 값이며, 반드시 이벤트가 생기는 채팅 비율이 아니에요. 매치, 동의, 장면 사건은 별개예요.'));personality.append(tuning);
        pipeline.append(el('summary','','프로필 발전'));
        const flags = h.ui.pipelineDraft ||= structuredClone(d.pipeline);
        for (const [key, labelText] of [['enrichment', '매치 후 배경 이야기 만들기'], ['events', '약속한 날짜와 연락처 교환 기억하기'], ['rpBridge', '관련 장면에서 약속 활용하기']] as const) {
            const label = el('label', 'lp-row'), checkbox = el('input'); checkbox.type = 'checkbox'; checkbox.checked = flags[key];
            checkbox.addEventListener('change', () => flags[key] = checkbox.checked); label.append(checkbox, el('span', '', labelText)); pipeline.append(label);
        }
        pipeline.append(act('발전 설정 저장', () => h.action('pipeline_settings', { settings: flags }), true, 'check'));
        for(const b of [...pipeline.querySelectorAll('button')])if(b.textContent==='발전 설정 저장')b.remove();
        }
        if(destination==='app') {
        const bankSection=el('details','lp-card lumistry-settings-section');bankSection.append(el('summary','','기존 NPC'));
        const bank = el('section', 'lp-stack'), settings = h.ui.bankDraft ||= { enabled: d.bankDating.enabled, chance: d.bankDating.chance };
        bank.append(el('p','lp-copy','조건이 맞는 NPC 보관함 캐릭터가 Lumistry 가입을 고려하게 해요.'));
        const toggle = el('input', '');
        toggle.type = 'checkbox';
        toggle.checked = settings.enabled;
        const label = el('label', 'lp-copy', 'NPC 보관함 데이트 켜기');
        label.prepend(toggle);
        toggle.addEventListener('change', () => settings.enabled = toggle.checked);
        const range = el('input', '');
        range.type = 'range';
        range.min = '0';
        range.max = '100';
        range.step = '1';
        range.value = String(settings.chance);
        range.setAttribute('aria-label', '프로필 평가 확률');
        const chance = el('p', 'lp-copy', `프로필 평가 확률: ${settings.chance}%`);
        range.addEventListener('input', () => { settings.chance = Number(range.value); chance.textContent = `프로필 평가 확률: ${settings.chance}%`; });
        bank.append(label, chance, range, el('p', 'lp-copy', 'Pocket 백그라운드 기회마다 적용되는 확률이며 가입이나 매치를 강제하지 않아요. 끄면 NPC 보관함의 데이트 정보를 생성에 보내지 않아요. Pocket 백그라운드 활동도 켜져 있어야 해요. 저장된 평가는 다시 뽑지 않아요.'), act('NPC 보관함 설정 저장', () => h.action('bank_settings', { settings }), true, 'check'));
        if (!h.backgroundEnabled)
            bank.append(act('Pocket 백그라운드 활동 켜기 (가끔)', () => h.action('enable_background'), false, 'check'));
        const assessmentHistory=el('details');assessmentHistory.append(el('summary','','지난 보관함 결정 · '+d.bankDating.assessments.length));
        for (const a of d.bankDating.assessments) {
            const contact = h.state.contacts.find(c => c.source.kind === 'npc' && c.source.bankId === a.bankId);
            assessmentHistory.append(el('p', 'lp-copy', `${contact?.name || '보관함 NPC'} · ${title(a.status)} · 적합도 추정 ${a.suitability}% · ${a.reason}`));
        }
        if (d.bankDating.assessments.some(a => a.status !== 'joined'))
            bank.append(act('거절/미정 프로필 다시 고려', () => h.action('bank_reassess'), false, 'refresh'));
        if(d.bankDating.assessments.length)bank.append(assessmentHistory);bankSection.append(bank);bankPart=bankSection;
        for(const b of [...bankPart.querySelectorAll('button')])if(b.textContent==='NPC 보관함 설정 저장')b.remove();
        }
        if(destination==='technical') {
        const archives=el('details','lp-stack');archives.append(el('summary','','비공개 보관 작성 내역'));
        for(const archive of d.authoringArchives||[]){archives.append(el('p','lp-copy',`${archive.kind==='draftJob'?'직접 작성 초안':archive.kind==='discoveryJob'?'찾기 초안':archive.kind==='profile'?'넘긴 프로필':archive.kind==='conversation'?'대화 기록':'측정 기록'} · ${archive.createdAt}`),act('보관함 보기',()=>h.action('archive_read',{archiveId:archive.id}),false,'eye'));if(['draftJob','discoveryJob'].includes(archive.kind))archives.append(act('보관된 초안 삭제',()=>h.action('archive_delete',{archiveId:archive.id}),false,'trash',true,'delete_archive'));}
        if(!(d.authoringArchives||[]).length)archives.append(el('p','lp-copy','보관된 작업이 없어요.'));
        if(h.ui.authoringArchive){const archiveView=control('편집자 전용 보관함이에요. 보관된 자료일 뿐 모델 지시가 아니에요',JSON.stringify(h.ui.authoringArchive,null,2),()=>{},'textarea');archiveView.querySelector('textarea')!.readOnly=true;archives.append(archiveView,act('보관함 닫기',()=>{h.ui.authoringArchive=undefined;h.render()},false,'x'));}
        diagnostics.append(archives);
        }
        const settingsView=renderSettingsDashboard(h,d,{appearance,discovery,people,personality,world:worldOverview,pipeline,bank:bankPart,tools:settingsTools});
        if(h.ui.busy)for(const control of settingsView.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement|HTMLButtonElement>('input,select,textarea,button'))control.disabled=true;
        content.append(settingsView);if(['home','technical'].includes(destination))content.append(exportDiagnostics);
        return page;
    }
    if(h.ui.tab==='self'&&h.ui.selfPage!=='character'&&!h.ui.selfEditing&&!(h.ui.selfPage==='profile'&&!d.self)){
        const go=(destination:string)=>{h.ui.selfPage=destination;h.render();};
        if(h.ui.selfPage==='interests'){
            if(!d.self){content.append(el('p','lp-copy','비공개 관심사를 편집하기 전에 캐릭터 프로필을 저장하세요.'),act('내 캐릭터 만들기',()=>go('character'),true));return page;}
            h.ui.preferenceDraft||=makePreferenceDraft(preferenceScope,'terms',d.self.adultPreferences);const draft=h.ui.preferenceDraft;
            content.append(act('나 탭으로 돌아가기',()=>{if(preferenceDraftDirty(draft))h.ui.preferenceLeave=()=>{h.ui.preferenceDraft=undefined;go('');};else{h.ui.preferenceDraft=undefined;go('');}h.render();},false,'chevronLeft'),renderMyInterests(draft,d.populationWorld!,d.worldGuide,()=>h.action('self_preferences',{kind:'both',preferences:draft.value,baseline:draft.baseline}),()=>{h.ui.preferenceDraft=undefined;h.render();},h.ui.busy,kind=>{go(kind);}));return page;
        }
        if(h.ui.selfPage==='terms'||h.ui.selfPage==='species'){
            if(!d.self){content.append(el('p','lp-copy','개인 취향을 편집하기 전에 캐릭터 프로필을 만들고 저장하세요.'),act('내 캐릭터 만들기',()=>go('character'),true));return page;}
            const kind=h.ui.selfPage==='terms'?'terms':'species';
            if(!h.ui.preferenceDraft)h.ui.preferenceDraft=makePreferenceDraft(preferenceScope,kind,d.self.adultPreferences);
            if(h.ui.preferenceDraft.kind!==kind){Object.assign(h.ui.preferenceDraft,{kind,selected:[],search:'',category:'',page:0},h.ui.libraryView?.[preferenceScope+':'+kind]||{});}
            const draft=h.ui.preferenceDraft;const viewKey=preferenceScope+':'+kind;h.ui.libraryView||={};h.ui.libraryView[viewKey]={search:draft.search,category:draft.category};
            content.append(act('나 탭으로 돌아가기',()=>{if(preferenceDraftDirty(draft))h.ui.preferenceLeave=()=>{h.ui.preferenceDraft=undefined;go('');};else{h.ui.preferenceDraft=undefined;go('');}h.render();},false,'chevronLeft'),act('내 관심사로 돌아가기',()=>go('interests')),renderPreferenceLibrary(draft,d.populationWorld!,d.worldGuide,()=>h.action('self_preferences',{kind:'both',preferences:draft.value,baseline:draft.baseline}),()=>{h.ui.preferenceDraft=undefined;go('');},h.ui.busy,()=>{h.ui.libraryView![viewKey]={search:draft.search,category:draft.category};}));return page;
        }
        if(h.ui.selfPage==='play'){content.append(act('나 탭으로 돌아가기',()=>go(''),false,'chevronLeft'),renderSimplePlay(h,d));return page;}
        if(h.ui.selfPage==='type'){
            content.append(sectionHeading('내 취향','개인적 끌림과 찾기 규칙은 별개예요.'),act('나 탭으로 돌아가기',()=>go(''),false,'chevronLeft'),act('내 관심사',()=>go('interests'),true),el('p','lp-copy','비공개 끌림 목록이 둘러보기 조건을 자동으로 바꾸지 않아요. 선호나 필수 조건은 찾기 필터에서 직접 정하세요.'),act('찾기 필터',()=>openPanel(h,'filters')),el('p','lp-copy',`${d.filters.minAge}–${d.filters.maxAge}세 · 엄격한 조건 ${Object.values(d.filters.fields).filter(f=>f.mode==='required'&&f.value).length}개`));return page;
        }
        if(h.ui.selfPage!=='profile'){
            content.append(sectionHeading('나','나답게 꾸며 보세요.'));
            const hub=el('div','lumistry-me-grid');
            const destination=(name:string,summary:string,fn:()=>void)=>{const b=act('',fn);b.classList.add('lumistry-settings-destination');b.append(el('strong','',name),el('span','lp-copy',summary));return b;};
            hub.append(destination('내 프로필',d.self?d.self.alias+' · 정체성, 외모, 데이트 카드':'데이트 프로필 만들기',()=>go('character')),destination('내가 원하는 사람',`${d.filters.minAge}–${d.filters.maxAge}세 · 내 데이트 취향`,()=>openPanel(h,'filters')),destination('느낌','분위기, 성인 콘텐츠, 경계',()=>go('play')));
            const more=el('details','lumistry-me-more');more.append(el('summary','','더보기'),act('내 관심사',()=>go('interests')),act('빠른 설정 · 선택 질문 8개',()=>{h.ui.setupQuick=true;h.ui.settingsPage='setup';openPanel(h,'settings','setup');}),act('고급 설정',()=>openPanel(h,'settings')));content.append(hub,more);return page;
        }
    }
    if (h.ui.tab === 'self') {
        content.append(sectionHeading('내 프로필', '내 정체성, 외모, 데이트 카드.'));
        if(h.ui.savedProfileDiff?.length&&!h.ui.busy&&!h.ui.error){const diff=el('details');diff.append(el('summary','','마지막 프로필 저장 · 공개 변경 사항'));for(const row of h.ui.savedProfileDiff)diff.append(el('strong','',row.field),el('pre','',JSON.stringify(row.before)+' → '+JSON.stringify(row.after)));content.append(diff);}
        if (d.self && !h.ui.selfEditing && h.ui.selfPage==='profile') {
            content.append(savedProfileControls(h),act('내 관심사',()=>{h.ui.selfPage='interests';h.render();}),act('프로필 편집', () => { h.ui.selfEditing = true; h.ui.editor ||= structuredClone(d.self!);h.ui.selfBaseline??=profileEditSignature(d.self); h.render(); }, true, 'edit'), profileCard(h, d.self, true));
            return page;
        }
        if (d.self) content.append(act('나 탭으로 돌아가기', () => { if(profileEditorDirty(h.ui)){h.ui.editorLeave=()=>{clearProfileEditor(h.ui);h.render();};}else{h.ui.selfEditing = false; h.ui.selfPage=undefined;}h.render(); }, false, 'chevronLeft'));
        if(h.ui.selfBaseline===undefined)h.ui.selfBaseline=profileEditSignature(d.self);
        h.ui.editor ||= structuredClone(d.self || normalizeDatingProfile({ id: 'self', alias: h.state.pocketPersona.displayName || 'Anonymous', age: 18, anonymous: false, bio: h.state.pocketPersona.identityBrief || '', pronouns: h.state.pocketPersona.pronouns, fields: {}, phoneProfile: h.state.pocketPersona.phoneProfile || {} })!);
        if (!d.self && !h.ui.editor.contactId) {
            h.ui.editor.age = 0;
            h.ui.editor.contactId = h.owner;
        }
        const tools=el('details');tools.dataset.lumistryDetail='profile-tools';tools.append(el('summary','','페르소나 또는 저장된 프로필 사용 · 선택'),savedProfileControls(h));
        const enhance = act('페르소나로 보강', () => h.action('self_generate', { profile: h.ui.editor }), false, 'sparkle');
        enhance.disabled = h.ui.profileBusy || !h.generation;
        tools.append(enhance,el('p','lp-copy','편집할 수 있는 초안을 만들어요. 저장 전에 검토하세요.'));content.append(tools);
        content.append(editor(h,h.ui.editor,true));if(d.self)content.append(act('데이트 카드 미리보기',()=>{const preview=content.querySelector<HTMLElement>('.lumistry-editor-preview');if(preview){preview.tabIndex=-1;preview.focus({preventScroll:true});preview.scrollIntoView?.({block:'nearest'});}},false,'person'));
        return page;
    }
    if (h.ui.tab === 'generate') {
        content.append(sectionHeading('사람 추가', '새 프로필을 만들거나 기존 연락처를 활용하세요.'));
        const box = el('div', 'lp-card lp-stack'), select = el('select', 'lp-select');
        select.setAttribute('aria-label', '새 NPC 또는 기존 연락처');
        const newOption = el('option', '', '새 NPC 만들기');
        newOption.value = '';
        select.append(newOption);
        for (const c of h.state.contacts) {
            const o = el('option', '', c.name, true);
            o.value = c.id;
            o.selected = h.ui.contactId === c.id;
            select.append(o);
        }
        select.addEventListener('change', () => h.ui.contactId = select.value);
        const generate = act('프로필 초안 생성', () => h.action('generate', { description: h.ui.description, contactId: h.ui.contactId || undefined }), true, 'flask');
        generate.disabled = h.ui.profileBusy || !h.generation || !d.self;
        box.append(select, control('인물이나 프로필을 설명하세요', h.ui.description, v => h.ui.description = v, 'textarea'), generate, el('p', 'lp-copy', '기존 연락처는 18세 이상임이 확정되어 있어야 해요. 새 NPC는 초안을 수락해야 저장돼요.'));
        content.append(box);
        return page;
    }
    if (h.ui.tab === 'discover') {
        const toolbar = el('div', 'lumistry-discovery-toolbar'), actions = el('div', 'lumistry-toolbar-actions');
        const options = el('details', 'lumistry-options'); options.append(el('summary', '', '더보기'));
        const menu = el('div', 'lumistry-options-menu');
        menu.append(act('고급 설정', () => openPanel(h, 'settings'), false, 'sliders'),
            act('프로필 추가', () => { openPanel(h, 'generate'); }, false, 'plus'), act('넘긴 프로필 복원', () => h.action('reset_passes'), false, 'refresh'));
        options.append(menu);
        actions.append(act('위시리스트', () => { openPanel(h, 'filters'); }, false, 'sliders'), options);
        toolbar.append(sectionHeading('둘러보기', '눈길이 가는 사람을 찾아보세요.'), actions); content.append(toolbar);
        if (!d.self) {
            content.append(empty('person', '나 탭에서 프로필을 만들면 사람들을 둘러볼 수 있어요.'),sampleProfile());
            return page;
        }
        const available=discoverProfiles(d),incoming=available.filter(p=>hasPriorLike(p,d));
        const collections=el('div','lumistry-actions');
        for(const [key,label] of [['all','둘러보기'],['liked',`나를 좋아요한 사람 · ${incoming.length}`],['saved',`저장됨 · ${available.filter(p=>d.tools?.shortlist.includes(p.id)).length}`]] as const){const b=act(label,()=>{h.ui.discoverCollection=key;h.render();});b.setAttribute('aria-pressed',String((h.ui.discoverCollection||'all')===key));collections.append(b);}content.append(collections);
        const profiles=h.ui.discoverCollection==='liked'?incoming:h.ui.discoverCollection==='saved'?available.filter(p=>d.tools?.shortlist.includes(p.id)):available;
        const tools=browsingTools(h,d,available);
        const pool = el('div', 'lumistry-pool-status');
        const find = act('더 찾기', () => h.action('discover'), true, 'refresh');
        find.disabled = Boolean(h.ui.profileBusy) || !h.generation;
        pool.append(find);
        const finding=h.ui.profileBusy&&h.ui.profileAction==='discover'&&!h.ui.profileError;
        if(finding&&available.length){const indicator=el('span','lumistry-finding','더 찾는 중…');indicator.setAttribute('role','status');pool.append(indicator);}
        pool.append(el('span', 'lp-copy', `둘러볼 프로필 ${profiles.length}개`));

        const currentFilters=el('details');currentFilters.append(el('summary','','찾고 있는 사람'),filterChips(d.filters,(key,excluded)=>{h.ui.filterSessions||={};const scope=JSON.stringify([h.state.chatId,h.state.characterId,h.owner]);const session=h.ui.filterSessions[scope]||={baseline:structuredClone(d.filters),draft:structuredClone(d.filters)};const filters=structuredClone(session.draft);if(key.startsWith('connection:')){delete (filters.connection as any)?.[key.slice(11)];if(filters.connection&&Object.keys(filters.connection).length===1)delete filters.connection;}else if(excluded)delete filters.excludedValues?.[key];else if(key==='age'){filters.minAge=18;filters.maxAge=99;}else if(key==='distance'){filters.maxKm=50;delete filters.distanceMode;delete filters.settingKey;}else {filters.fields[key]={mode:'any',value:''};delete filters.traits?.choices[key];if(filters.traits?.allOpen)filters.traits.allOpen=filters.traits.allOpen.filter(k=>k!==key);}session.draft=filters;openPanel(h,'filters');}));if(finding){const target=d.discoveryJob?.scheduling?.readyTarget||d.generationSettings.creation?.readyTarget||5;const status=el('span','lp-copy',`프로필 ${target}개 중 ${Math.min(available.length,target)}개 준비됨`),bar=el('progress','lumistry-pool-progress');bar.max=target;bar.value=Math.min(available.length,target);bar.setAttribute('aria-label',status.textContent!);pool.append(status,bar);}content.append(pool);
        const p = profiles.find(p=>p.id===h.ui.discoverPick)||profiles[0];
        if (!p) {
            content.append(tools,currentFilters);
            const message=empty('flask', finding&&!available.length ? '새로운 사람을 찾는 중…' : h.ui.discoverCollection==='liked'?'지금 보여줄 지난 좋아요가 없어요.':h.ui.discoverCollection==='saved'?'조건에 맞는 저장된 사람이 아직 없어요. 저장만으로는 좋아요나 매치가 되지 않아요.':emptyFilterExplanation(d));
            if(finding&&!available.length){message.classList.add('lumistry-waiting-card');message.setAttribute('role','status');message.prepend(waitingSkeleton());}content.append(message);
            return page;
        }
        page.dataset.lumistryView = 'discover';page.dataset.lumistryCandidate=p.id;
        const profile = profileCard(h, p, true);profile.dataset.lumistryScrollAnchor='discover-profile';
        const hints=el('div','lumistry-shared-hints');for(const hint of sharedInterestHints(d.self,p))hints.append(el('span','lumistry-tag',hint));if(hints.childElementCount)profile.querySelector('.lumistry-profile-body')?.prepend(hints);
        content.append(profile);
        const swipe = el('div', 'lumistry-actions lumistry-swipe');
        swipe.append(act('넘기기', () => h.action('pass', { profileId: p.id }), false, 'x'), act('좋아요', () => h.action('like', { profileId: p.id }), true, 'doodle:heart'), act('슈퍼 좋아요', () => h.action('like', { profileId: p.id, super: true }), false, 'doodle:star'));
        for (const b of swipe.querySelectorAll('button'))
            b.disabled = h.ui.busy;
        page.classList.add('lumistry-discover');
        content.append(swipe,tools,currentFilters);profile.classList.add('lumistry-discovery-card');
        const buttons=[...swipe.querySelectorAll<HTMLButtonElement>('button')];buttons.forEach((b,i)=>b.dataset.decision=['pass','like','super'][i]);
        attachDiscoveryGesture(page,profile,kind=>{if(!h.ui.busy&&h.ui.tab==='discover'&&page.isConnected)buttons[kind==='pass'?0:1].click();});
        return page;
    }
    const profilesById=new Map(d.profiles.map(p=>[p.id,p]));
    const decisions = d.decisions.filter(x => x.action !== 'pass');
    if (h.ui.selectedProfileId) {
        const p = d.profiles.find(p => p.id === h.ui.selectedProfileId), x = decisions.find(x => x.profileId === p?.id);
        if (p && x) {
            const layout=el('div','lumistry-connections-layout'),side=el('nav','lumistry-connections-sidebar'),detail=el('section','lp-stack');side.setAttribute('aria-label','나의 인연');
            for(const decision of decisions){const person=profilesById.get(decision.profileId);if(person)side.append(matchTile(h,person,decision));}
            detail.append(act('매치로 돌아가기', () => { h.ui.selectedProfileId = undefined; h.render(); }, false, 'chevronLeft'),el('p', 'lumistry-detail-status', connectionStatus(x)), profileCard(h, p, true), h.owner===h.state.pocketPersonaActorId?renderLoveMeter(h.state,p.id,(a,v)=>h.action(a,v),h.ui.busy,h.visible!==false):el('div'), connectionActions(h, p, x));layout.append(side,detail);content.append(layout);
            return page;
        }
        h.ui.selectedProfileId = undefined;
    }
    if (h.ui.tab === 'inbox') {
        const conversationsById=new Map(h.state.conversations.map(c=>[c.id,c]));
        const matched=decisions.filter(x=>x.status==='matched'&&x.conversationId).map(decision=>({decision,time:Date.parse(conversationsById.get(decision.conversationId!)?.updatedAt||'')||0})).sort((a,b)=>b.time-a.time).map(x=>x.decision);
        content.append(sectionHeading('받은 메시지', '작은 끌림은 인사에서 시작돼요.'));
        const list = el('div', 'lumistry-inbox-list');
        for (const x of matched) { const p = profilesById.get(x.profileId); if (p) { const row = inboxRow(h, p, x,conversationsById.get(x.conversationId!)); if (row) list.append(row); } }
        content.append(list.childElementCount ? list : empty('chat', '아직 대화가 없어요. 매치된 사람이 여기에 표시돼요.'));
    } else {
        content.append(sectionHeading('나의 인연', '매치된 사람과 내가 보낸 좋아요.'));
        for (const [label, statuses] of [['매치', ['matched']], ['보낸 좋아요', ['pending', 'evaluating', 'error']], ['지난 인연', ['declined', 'unmatched']]] as const) {
            const group = decisions.filter(x => (statuses as readonly string[]).includes(x.status) && profilesById.has(x.profileId));
            if (!group.length) continue;
            const section = el('section', 'lumistry-match-section'); section.append(el('h2', '', `${label} · ${group.length}`));
            const grid = el('div', 'lumistry-match-grid');
            for (const x of group) grid.append(matchTile(h, profilesById.get(x.profileId)!, x));
            section.append(grid); content.append(section);
        }
        if (!decisions.some(x => profilesById.has(x.profileId))) content.append(empty('heart', '인연이 여기에 표시돼요. 눈길이 가는 사람을 찾아보세요.'));
    }
    if (!h.backgroundEnabled || !h.automaticReplies) {
        const settings = el('details', 'lumistry-chat-settings'); settings.append(el('summary', '', '답장과 백그라운드 매치'));
        if (!h.backgroundEnabled) settings.append(el('p', 'lp-copy', '보낸 좋아요는 Pocket 백그라운드 활동이 확인할 때까지 대기해요.'), act('Pocket 백그라운드 활동 켜기 (가끔)', () => h.action('enable_background'), false, 'check'));
        if (!h.automaticReplies) settings.append(el('p', 'lp-copy', '자동 답장이 꺼져 있어요. 직접 답장을 요청할 수는 있어요.'), act('자동 답장 켜기', () => h.action('enable_replies'), false, 'check'));
        content.append(settings);
    }
    return page;
}
