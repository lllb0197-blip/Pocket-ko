import { korean } from '../korean.js'
import {connectionOverrideControls,renderLumistryConnection} from './lumistry-connection.js';
import {attachSettingsSaveBar} from './lumistry-save-bar.js';
import {el,button} from '../shared.js';
import {QUICK_SETUP_IDS,quickSetupAnswers,SETUP_QUESTIONS,SETUP_SECTIONS,APPLY_GROUPS,makeSetupDraft,recommendSetup,assertSetupDraft,setupGroupState,settingsSectionState,type SetupDraft,type ApplyGroup,type SetupQuestion} from '../../domain/lumistry-setup.js';
import {THEME_GROUPS,defaultExperiencePreferences,type ExperiencePreferences} from '../../domain/lumistry-experience-preferences.js';
import {datingFor,type DatingState} from '../../domain/lumistry.js';
import type {DatingHost} from './lumistry.js';
import {acknowledgeSetupSettings} from './lumistry-settings-state.js';
const act=(label:string,fn:()=>void,primary=false)=>{const b=button(label,'lp-button'+(primary?' lp-primary':''));b.addEventListener('click',fn);return b;};
const text=(label:string,value:string,change:(v:string)=>void,area=false)=>{const l=el('label','lp-label',label),input=area?el('textarea','lp-input'):el('input','lp-input');input.value=value;input.addEventListener('input',()=>change(input.value));l.append(input);return l;};
const select=(label:string,value:string,options:readonly (readonly [string,string])[],change:(v:string)=>void)=>{const l=el('label','lp-label',label),s=el('select','lp-select');for(const [value,name] of options){const o=el('option','',name);o.value=value;s.append(o);}s.value=value;s.addEventListener('change',()=>change(s.value));l.append(s);return l;};
const groups=(label:string,values:string[],change:(v:string[])=>void)=>{const box=el('fieldset','lp-stack lumistry-theme-picks');box.append(el('legend','',label));for(const g of THEME_GROUPS){const row=el('label','lp-row'),input=el('input');input.type='checkbox';input.checked=values.includes(g.id);input.addEventListener('change',()=>{values=input.checked?[...values,g.id]:values.filter(v=>v!==g.id);change([...values]);});row.append(input,el('span','',g.label));box.append(row);}box.append(act('모든 그룹 선택',()=>{change(THEME_GROUPS.map(g=>g.id));for(const input of box.querySelectorAll<HTMLInputElement>('input'))input.checked=true;values=THEME_GROUPS.map(g=>g.id);}),act('그룹 지우기',()=>{change([]);for(const input of box.querySelectorAll<HTMLInputElement>('input'))input.checked=false;values=[];}));return box;};
export function experiencePreferencesEditor(p:ExperiencePreferences,change:(p:ExperiencePreferences)=>void):HTMLElement {
 const box=el('section','lp-stack lumistry-experience-editor'),update=()=>change(structuredClone(p));
 box.append(el('h2','lp-title','만나고 싶은 주제'),el('p','lp-copy','내가 겪을 이야기에 대한 선택이에요. 페르소나의 관심사로 기록되거나 모든 캐릭터에게 적용되지 않아요.'),select('글',p.text,[['inherit','현재 글 방식 유지'],['nonsexual','성적이지 않게'],['suggestive','플러팅 / 은근하게'],['explicit','어울릴 때 노골적으로']],v=>{p.text=v as any;update();}),select('주제 다양성',p.themes,[['compatible','어울리는 주제 다양하게'],['selected','내가 고른 그룹만']],v=>{p.themes=v as any;update();}),select('얼마나 자주',String(p.frequency??''),[['','현재 빈도 유지'],['0','내가 요청할 때만'],['20','가끔'],['50','어울릴 때 자주']],v=>{if(v)p.frequency=Number(v) as any;else delete p.frequency;update();}));
 const allowed=groups('허용하는 그룹',p.groups,v=>{p.groups=v as any;update();});box.append(allowed);const mode=box.querySelectorAll('select')[1];const visibility=()=>allowed.hidden=p.themes!=='selected';mode.addEventListener('change',visibility);visibility();
 box.append(groups('어디서든 피하기',p.avoid,v=>{p.avoid=v as any;update();}),text('추가 경계',p.boundaries,v=>{p.boundaries=v;update();},true));
 const photoGroupsBox=groups('사진용 별도 그룹',p.photos.groups,v=>{p.photos.groups=v as any;update();});
 const photos=el('details');photos.dataset.lumistryDetail='experience-photos';photos.append(el('summary','','사진 취향 · 글과 별개'),select('사진',p.photos.level,[['inherit','현재 사진 방식 유지'],['ordinary','성적이지 않은 평범한 사진'],['suggestive','어울릴 때 은근하게'],['explicit','어울릴 때 노골적으로']],v=>{p.photos.level=v as any;update();}),select('사진 주제',p.photos.useTextGroups?'text':'separate',[['text','글에서 허용한 그룹 사용'],['separate','별도 그룹 선택']],v=>{p.photos.useTextGroups=v==='text';update();}),photoGroupsBox,text('사진 전용 경계',p.photos.boundaries,v=>{p.photos.boundaries=v;update();},true),el('p','lp-copy','전체 회피 주제는 여전히 적용돼요. 사진 선택만으로 이미지가 생성되거나 전송되지 않아요.'));
 const photoMode=photos.querySelectorAll('select')[1];const photoVisibility=()=>photoGroupsBox.hidden=p.photos.useTextGroups;photoMode.addEventListener('change',photoVisibility);photoVisibility();box.append(photos);return box;
}
function facts(h:DatingHost,d:DatingState):HTMLElement {const box=el('aside','lp-card lp-stack lumistry-setup-facts');box.append(el('strong','','검토할 사실'),el('p','lp-copy','Pocket 페르소나: '+(h.state.pocketPersona.displayName||'이름 모름')),el('p','lp-copy',d.self?'저장된 Lumistry 프로필: 나이 '+d.self.age+(d.self.pronouns?' · '+d.self.pronouns:''):'저장된 데이트 프로필이 없어요. 모르는 개인 정보는 모르는 채로 둬요.'),el('p','lp-copy','이 사실이 취향 질문의 답이 되지는 않아요.'),act('내 프로필 열기',()=>{h.ui.tab='self';h.render();}));return box;}
function start(h:DatingHost,d:DatingState,step?:number){h.ui.setup||=structuredClone(d.setupDraft||makeSetupDraft(d));if(step!==undefined)h.ui.setup.step=step;h.ui.settingsPage='setup';h.render();}
function question(h:DatingHost,d:DatingState,draft:SetupDraft,q:SetupQuestion,number?:number):HTMLElement {
 const box=el('section','lp-card lp-stack lumistry-setup-question');box.dataset.setupQuestion=q.id;
 const current=draft.answers[q.id];box.append(el('h2','lp-title',`${number??SETUP_QUESTIONS.indexOf(q)+1}. ${q.title}`));if(q.help)box.append(el('p','lp-copy',q.help));
 const set=(v:any)=>{draft.answers[q.id]=v;};
 if(q.kind==='age'){
  const age=current as any;const row=el('div','lumistry-setup-age');for(const [key,label] of [['min','최소 나이'],['max','최대 나이']] as const){const l=text(label,age?String(age[key]):'',v=>set({...((draft.answers.age as any)||{min:d.filters.minAge,max:d.filters.maxAge}),[key]:Number(v)}));const input=l.querySelector('input')!;input.type='number';input.min='18';input.max='9999';row.append(l);}box.append(row);
 }else if(q.kind==='single')box.append(select('답변 선택',typeof current==='string'?current:'',[['','현재 값 유지 / 건너뛰기'],...q.options],v=>{if(v)set(v);else delete draft.answers[q.id];}));
 else {
  const options=q.id==='requirements'?Object.entries(d.filters.fields).filter(([k,v])=>k!=='gender'&&v.value&&v.mode!=='any').map(([k,v])=>[k,k+': '+v.value] as const):q.options;
  let values=Array.isArray(current)?[...current]:[];
  for(const [value,label] of options){const row=el('label','lp-row'),input=el('input');input.type='checkbox';input.checked=values.includes(value);input.addEventListener('change',()=>{if(q.id==='themes'&&value==='compatible'&&input.checked){values=['compatible'];for(const c of box.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))if(c!==input)c.checked=false;}else{values=values.filter(v=>v!==value&&(q.id!=='themes'||v!=='compatible'));if(input.checked)values.push(value);if(q.id==='themes')for(const c of box.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))if(c.dataset.value==='compatible')c.checked=values.includes('compatible');}set([...values]);});input.dataset.value=value;row.append(input,el('span','',label));box.append(row);}
  if(!options.length)box.append(el('p','lp-copy','추가로 설정한 취향이 없어요. 필요할 때 상세 필터를 이용하세요.'));
 }
 const skip=act('건너뛰기 · 현재 값 유지',()=>{delete draft.answers[q.id];h.render();});box.append(skip);
 if(q.id==='world'||q.id==='speciesPack')box.append(act('세계관 직접 읽기',()=>{h.ui.settingsPage='world';h.action('world',{extraEvidence:h.ui.worldEvidenceDraft});}),act('세계관 편집기 열기',()=>{h.ui.settingsPage='world';h.render();}));
 if(q.id==='requirements')box.append(act('상세 필터 열기',()=>{h.ui.tab='filters';h.render();}),el('p','lp-copy','필터 저장은 별도로 직접 해야 해요. 설정은 나중에 이어서 할 수 있어요.'));
 return box;
}
const friendly=(value:string)=>korean(({inherit:'현재 값 유지',appearanceDiversity:'외모 다양성',allTropes:'프로필 아이디어 다양성',adultJobs:'성인 산업 직업',populationWorld:'세계관',worldGuide:'세계관 세부 정보',worldContext:'세계관 요약',content:'콘텐츠 및 사진 취향',creation:'생성 작업량',pipeline:'발전과 연속성',bank:'기존 NPC',A:'프로필',B:'대화',C:'둘 다'} as Record<string,string>)[value]||value.replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' '));
function concise(v:any):string {if(v===undefined)return '설정 안 됨';if(typeof v==='boolean')return v?'예':'아니요';if(typeof v!=='object')return friendly(String(v));if(Array.isArray(v))return v.length?v.map(x=>typeof x==='object'?x.label||concise(x):THEME_GROUPS.find(g=>g.id===x)?.label||friendly(String(x))).join(', '):'없음';return Object.entries(v).filter(([k])=>k!=='version').map(([k,value])=>friendly(k)+': '+concise(value)).join(' · ');}
function differences(before:any,after:any):HTMLElement {const box=el('div','lp-stack');for(const k of new Set([...Object.keys(before),...Object.keys(after)])){if(JSON.stringify(before[k])===JSON.stringify(after[k]))continue;const item=el('details');item.append(el('summary','',friendly(k)),el('p','lp-copy','이전: '+concise(before[k])),el('p','lp-copy','추천: '+concise(after[k])));box.append(item);}return box;}
function review(h:DatingHost,d:DatingState,draft:SetupDraft):HTMLElement {
 const box=el('section','lp-stack lumistry-setup-review');box.append(el('h1','lp-title','내 경험 검토'),el('p','lp-copy','적용할 그룹을 고르세요. 고르지 않은 그룹과 건너뛴 설정은 그대로예요. 기존 인물과 기록도 유지돼요.'));
 let result:ReturnType<typeof recommendSetup>;try{result=recommendSetup(d,h.ui.setupQuick?{...draft,answers:quickSetupAnswers(draft.answers)}:draft);}catch(error){box.append(el('p','lumistry-error',String(error)),act('질문으로 돌아가기',()=>{draft.step=0;h.render();}));return box;}
 h.ui.setupGroups||=result.recommendations.filter(r=>r.changed).map(r=>r.group);const selected=h.ui.setupGroups;
 for(const r of result.recommendations){const card=el('section','lp-card lp-stack'),row=el('label','lp-row'),check=el('input');check.type='checkbox';check.checked=selected.includes(r.group);check.addEventListener('change',()=>{h.ui.setupGroups=check.checked?[...h.ui.setupGroups!,r.group]:h.ui.setupGroups!.filter(g=>g!==r.group);});row.append(check,el('strong','',APPLY_GROUPS.find(([g])=>g===r.group)![1]));card.append(row);for(const reason of r.reasons)card.append(el('p','lp-copy',reason));if(!r.changed)card.append(el('p','lp-copy','추천할 변경이 없어요.'));
  if(draft.baseline[r.group]!==JSON.stringify(setupGroupState(d,r.group))){card.append(el('p','lumistry-error','설정을 시작한 뒤 저장된 값이 바뀌었어요. 새로고침하고 이 그룹을 검토한 뒤 적용하세요.'),differences(JSON.parse(draft.baseline[r.group]),setupGroupState(d,r.group)));}
  card.append(differences(r.before,r.after));box.append(card);
 }
 for(const conflict of result.conflicts)box.append(el('p','lumistry-error',conflict));
 const apply=act('선택한 추천 적용',()=>h.action('setup_apply',{draft,expectedRevision:draft.revision,groups:h.ui.setupGroups,...(h.ui.setupQuick?{quick:true}:{})}),true);apply.disabled=h.ui.busy;box.append(apply,act('추천 새로고침',()=>h.action('setup_refresh',{draft,expectedRevision:draft.revision})),act('질문으로 돌아가기',()=>{draft.step=0;h.ui.setupGroups=undefined;h.render();}),text('이 재사용 설정의 이름',h.ui.setupName||'',v=>h.ui.setupName=v),act('재사용 프리셋으로 저장',()=>h.action('setup_preset_save',{name:h.ui.setupName,answers:h.ui.setupQuick?quickSetupAnswers(draft.answers):draft.answers})),el('p','lp-copy','저장된 프리셋에는 경험 선택만 담기고 페르소나 정보, 대화, 확정된 세계관 사실은 담기지 않아요. 세계관 선택은 매번 검토하세요.'));
 return box;
}
export function renderGuidedSetup(h:DatingHost,d:DatingState):HTMLElement {
 const draft=h.ui.setup||=structuredClone(d.setupDraft||makeSetupDraft(d)),box=el('section','lp-stack lumistry-guided-setup');box.append(act('설정 대시보드',()=>{h.action('setup_save',{draft,expectedRevision:draft.revision});h.ui.settingsPage='home';h.render();}));
 if(h.ui.setupQuick)draft.view='quick';if(draft.view==='quick')h.ui.setupQuick=true;
 if(draft.step===6){box.append(review(h,d,draft));return box;}
 if(h.ui.setupQuick){box.append(el('h1','lp-title','빠른 설정 · 선택 질문 8개'),facts(h,d),el('p','','건너뛰면 현재 설정이 유지돼요. 상세 설정은 언제든 쓸 수 있어요.'));for(const [i,q] of SETUP_QUESTIONS.filter(q=>(QUICK_SETUP_IDS as readonly string[]).includes(q.id)).entries())box.append(question(h,d,draft,q,i+1));box.append(act('추천 검토',()=>{draft.step=6;h.action('setup_save',{draft,expectedRevision:draft.revision});h.render();}),act('전체 설정 사용',()=>{h.ui.setupQuick=false;delete draft.view;draft.step=0;h.render();}));return box;}

 box.append(el('h1','lp-title',`6단계 중 ${draft.step+1}단계 · ${SETUP_SECTIONS[draft.step]}`));const progress=el('progress');progress.max=6;progress.value=draft.step+1;progress.setAttribute('aria-label','설정 진행 상황');box.append(progress);
 const nav=el('nav','lumistry-setup-steps');nav.setAttribute('aria-label','설정 항목');for(const [i,name] of SETUP_SECTIONS.entries()){const b=act(name,()=>{draft.step=i;h.render();});b.setAttribute('aria-current',i===draft.step?'step':'false');nav.append(b);}box.append(nav);
 if(draft.step===0)box.append(facts(h,d));
 for(const q of SETUP_QUESTIONS.filter(q=>q.section===draft.step))box.append(question(h,d,draft,q));
 if(draft.step===3){box.append(text('추가 경계 (선택)',String(draft.answers.boundaries||''),v=>draft.answers.boundaries=v,true));const photoGroupsBox=groups('사진용 별도 그룹',Array.isArray(draft.answers.photoGroups)?draft.answers.photoGroups:[],v=>draft.answers.photoGroups=v);photoGroupsBox.hidden=draft.answers.photoMode!=='separate';const photos=el('details');photos.append(el('summary','','사진 취향 (선택)'),select('사진 수위',String(draft.answers.photoLevel||''),[['','기존 사진 설정 유지'],['ordinary','성적이지 않은 평범한 사진'],['suggestive','어울릴 때 은근하게'],['explicit','어울릴 때 노골적으로']],v=>{if(v)draft.answers.photoLevel=v;else delete draft.answers.photoLevel;}),select('사진 주제',String(draft.answers.photoMode||''),[['','현재 값 유지'],['text','글에서 허용한 그룹 사용'],['separate','별도 그룹 선택']],v=>{if(v)draft.answers.photoMode=v;else delete draft.answers.photoMode;photoGroupsBox.hidden=v!=='separate';}),photoGroupsBox,text('사진 전용 경계',String(draft.answers.photoBoundaries||''),v=>draft.answers.photoBoundaries=v,true));box.append(photos,select('세계관 용어 사용 범위',String(draft.answers.vocabulary||''),[['','현재 값 유지'],['automatic','어울리면 자동으로 사용'],['custom','직접 고른 항목 유지']],v=>{if(v)draft.answers.vocabulary=v;else delete draft.answers.vocabulary;}),el('p','lp-copy','451개 용어를 고를 필요는 없어요. 사용할 수 있다고 해서 개인 관심사가 되는 것은 아니에요.'));
 }
 const actions=el('div','lumistry-actions');if(draft.step>0)actions.append(act('뒤로',()=>{draft.step--;h.action('setup_save',{draft,expectedRevision:draft.revision});h.render();}));
 const advance=(skip=false)=>{if(h.ui.busy)return;const previous=draft.step;if(skip){for(const q of SETUP_QUESTIONS.filter(q=>q.section===draft.step))delete draft.answers[q.id];if(draft.step===3)for(const key of ['boundaries','photoLevel','photoMode','photoGroups','photoBoundaries','vocabulary'])delete draft.answers[key];}draft.step++;try{assertSetupDraft(draft);}catch(error){draft.step=previous;h.ui.error=error instanceof Error?error.message:String(error);h.render();return;}h.ui.setupGroups=undefined;h.action('setup_save',{draft,expectedRevision:draft.revision});h.render();};
 actions.append(act('이 항목 건너뛰기',()=>advance(true)),act(draft.step===5?'추천 검토':'저장하고 다음',()=>advance(),true));for(const b of actions.querySelectorAll('button'))b.disabled=h.ui.busy;box.append(actions);return box;
}
export interface SettingsParts {appearance:HTMLElement;discovery:HTMLElement;people:HTMLElement;personality:HTMLElement;world:HTMLElement;pipeline:HTMLElement;bank:HTMLElement;tools?:HTMLElement;}
function unpack(details:HTMLElement):HTMLElement {const body=el('section','lp-stack '+details.className);for(const [key,value] of Object.entries(details.dataset))body.dataset[key]=value;const summary=details.querySelector(':scope > summary');if(summary)body.append(el('h2','lp-title',summary.textContent||''));for(const child of [...details.children])if(child!==summary)body.append(child);return body;}
export function renderSettingsDashboard(h:DatingHost,d:DatingState,parts:SettingsParts):HTMLElement {
 const page=h.ui.settingsPage||'home',box=el('section','lp-stack lumistry-settings-dashboard');
 if(page==='setup')return renderGuidedSetup(h,d);
 const go=(id:string)=>{h.ui.settingsPage=id;h.ui.directBaseline=undefined;h.render();};
 if(page==='home'){
  box.append(el('h1','lp-title','고급 설정'),el('p','lp-copy',`분위기 ${korean(d.generationSettings.experience?.tone||'균형')} · 배경 ${korean(d.populationWorld?.kind||'현재')} · 검토한 종족 ${d.worldGuide?.species.length||0}개 · 준비할 프로필 ${d.generationSettings.creation?.readyTarget||5}개`),act(d.setupApplied?'내 설정 편집':d.setupDraft?'설정 안내 이어서 하기':'설정 안내 · 선택',()=>start(h,d,d.setupApplied?0:undefined),true),el('p','lp-copy','선택 도구예요. 자주 쓰는 설정은 나 탭에 있어요.'));
  const destinations=[['experience','내 경험','분위기, 대화 다양성, 성인 주제, 발전'],['world','세계관과 인물','배경, 종족, 외모, 직업'],['discovery','찾기와 성능','필터, 준비할 프로필, 묶음과 동시 작업'],['app','앱 및 연동','테마와 NPC 보관함 참여 (선택)'],['connection','연결','앱 전용 연결과 작성 설정']] as const;
  const grid=el('div','lumistry-settings-grid');for(const [id,title,description] of destinations){const card=act('',()=>go(id));card.classList.add('lumistry-settings-destination');card.append(el('strong','',title),el('span','lp-copy',description));grid.append(card);}box.append(grid,act('내 관심사',()=>{h.ui.tab='self';h.ui.selfPage='interests';h.render();}),act('내 프로필',()=>{h.ui.tab='self';h.render();}),act('저장된 설정',()=>{go('presets');h.action('setup_presets_list');}),act('기술 설정 및 보관함',()=>go('technical')));return box;
 }
 box.append(act('설정 대시보드',()=>go('home')));
 if(page==='presets'){
  box.append(el('h1','lp-title','저장된 설정'),el('p','lp-copy','불러오면 검토용 질문지 초안이 바뀌며 사용 중인 설정은 그대로예요.'),act('저장된 설정 새로고침',()=>h.action('setup_presets_list')));
  for(const p of h.ui.setupPresets||[]){const card=el('section','lp-card lp-stack');card.append(el('h2', 'lp-title', p.name, true),el('p','lp-copy',p.updatedAt),act('불러와서 검토',()=>h.action('setup_preset_load',{presetId:p.id,revision:p.revision})),act('현재 설정으로 업데이트',()=>h.action('setup_preset_save',{presetId:p.id,revision:p.revision,name:p.name,answers:(h.ui.setup||d.setupDraft||makeSetupDraft(d)).answers})));if(h.ui.setupDeleteId===p.id)card.append(act('설정 삭제 확인',()=>h.action('setup_preset_delete',{presetId:p.id,revision:p.revision})),act('설정 유지',()=>{h.ui.setupDeleteId=undefined;h.render();}));else card.append(act('설정 삭제',()=>{h.ui.setupDeleteId=p.id;h.render();}));box.append(card);}
  if(!h.ui.setupPresets?.length)box.append(el('p','lp-copy','불러온 저장 설정이 없어요. 설정 검토에서 이름을 붙여 프리셋을 저장하세요.'));box.append(act('설정 검토 열기',()=>start(h,d,6)));return box;
 }
 if(page==='connection'){box.append(renderLumistryConnection(h));return box;}
 if(page==='technical'){box.append(el('h1','lp-title','기술 설정 및 보관함'));if(parts.tools)box.append(unpack(parts.tools));return box;}
 const group=page as ApplyGroup;h.ui.settingsBaselines||={};h.ui.settingsBaselines[group]||=JSON.stringify(settingsSectionState(d,group));h.ui.directBaseline={group,signature:h.ui.settingsBaselines[group]!};
 const generation=h.ui.generationDraft!;
 if(page==='experience'){
  box.append(el('h1','lp-title','내 경험'),connectionOverrideControls(h),unpack(parts.personality));h.ui.contentDraft||=structuredClone(d.experiencePreferences||defaultExperiencePreferences());if(!d.experiencePreferences)box.append(el('p','lp-copy','성인 콘텐츠 취향이 아직 설정되지 않았어요. 값을 바꾸면 적용되고, 건드리지 않은 항목은 지금처럼 작동해요.'));box.append(experiencePreferencesEditor(h.ui.contentDraft,p=>{h.ui.contentDraft=p;h.ui.contentEdited=true;}),unpack(parts.pipeline),act('설정 안내로 조정',()=>start(h,d,3)));
 }else if(page==='world'){
  box.append(el('h1','lp-title','세계관과 인물'),parts.world,unpack(parts.people),act('설정 안내로 조정',()=>start(h,d,1)));
 }else if(page==='discovery'){
  box.append(el('h1','lp-title','찾기와 성능'),act('찾기 필터 편집',()=>{h.ui.tab='filters';h.render();}),parts.discovery,act('설정 안내로 조정',()=>start(h,d,0)));
 }else if(page==='app'){
  box.append(el('h1','lp-title','앱 및 연동'),parts.appearance,unpack(parts.bank),act('설정 안내로 조정',()=>start(h,d,5)));
 }
 attachSettingsSaveBar(h,box,d,group,{experience:'경험 저장',world:'세계관과 인물 저장',discovery:'찾기 성능 저장',app:'앱 및 연동 저장'}[group],()=>{acknowledgeSetupSettings(h.ui,d,[group],true);h.render();});
 if(h.ui.setup)box.append(act('내 설정으로 돌아가기',()=>{h.ui.settingsPage='setup';h.render();}));return box;
}
