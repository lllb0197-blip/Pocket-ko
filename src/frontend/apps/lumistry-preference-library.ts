import {el,button} from '../shared.js';
import {frontendPerformance,performanceNow} from '../../domain/performance.js';
import {ADULT_PREFERENCES,ADULT_PREFERENCE_BY_ID,ADULT_PREFERENCE_CATEGORIES,ADULT_PREFERENCE_STATES,preferenceEligible,type AdultPreferenceState} from '../../domain/lumistry-adult-preferences.js';
import {SPECIES_CATALOG,speciesRequirements} from '../../domain/lumistry-species.js';
import {assignPreferences,preferenceChanges,preferenceDraftDirty,type PreferenceDraft} from '../../domain/lumistry-preference-draft.js';
import type {PopulationWorld} from '../../domain/lumistry-world-core.js';
import type {WorldGuide} from '../../domain/lumistry-world-catalog.js';
export const LIBRARY_PAGE_SIZE=24;
interface Row {id:string;label:string;group:string;description:string;status:string;search:string;}
const names=new Map(ADULT_PREFERENCE_STATES.map(([id,label])=>[id,id==='private_not_shared'?'캐릭터의 비밀 · 밝히지 않음':label]));
const stateName=(state:string)=>names.get(state as AdultPreferenceState)||'기록 안 됨';
function click(label:string,fn:()=>void):HTMLButtonElement {const b=button(label,'lp-button');b.addEventListener('click',fn);return b;}
function select(label:string,options:Array<[string,string]>,value:string,change:(v:string)=>void):HTMLLabelElement {
 const box=el('label','lp-label',label),input=el('select','lp-select');input.setAttribute('aria-label',label);
 for(const [v,name] of options){const o=el('option','',name);o.value=v;input.append(o);}input.value=value;input.addEventListener('change',()=>change(input.value));box.append(input);return box;
}
export function renderPreferenceLibrary(d:PreferenceDraft,world:PopulationWorld,guide:WorldGuide|undefined,save:()=>void,cancel:()=>void,busy=false,onViewChange:()=>void=()=>{}):HTMLElement {
 const started=performanceNow(),root=el('section','lp-stack lumistry-library'),terms=d.kind==='terms',heading=terms?'성인 취향':'종족 끌림';
 root.dataset.preferenceLibrary=d.kind;
 root.append(el('h2','lp-title',heading),el('p','lp-copy',terms?'내 비공개 관심사와 경계예요. 관심은 동의가 아니며 다른 사람에게 관심사를 부여하지 않아요.':'내 캐릭터가 관심 있는 대상이에요. 찾기 조건, 내 종족, 세계의 인구 구성과는 별개예요.'));
 const impact=el('div','lp-card lp-stack');impact.append(el('strong','','무엇이 바뀌나요?'),el('p','lp-copy','이 채팅에서 이 페르소나의 취향 목록만 바뀌어요. 필터, 세계관 사실, 다른 사람, 기존 기록은 그대로예요. 관련 기록은 모델/제공자 맥락에 들어갈 수 있어요. 캐릭터 비밀은 캐릭터가 밝히지 않는다는 뜻이지 제공자에게 전송되지 않는다는 뜻이 아니에요.'));root.append(impact);
 const known=new Set<string>(),rows:Row[]=[],enabled=new Set(guide?.species.map(s=>s.id)||[]);
 const add=(id:string,label:string,group:string,description:string,status:string)=>{known.add(id);rows.push({id,label,group,description,status,search:[id,label,group,description].join(' ').toLowerCase()});};
 if(terms)for(const t of ADULT_PREFERENCES)add(t.id,t.label,ADULT_PREFERENCE_CATEGORIES[t.category as keyof typeof ADULT_PREFERENCE_CATEGORIES]?.name||t.category,t.description,preferenceEligible(t,world)?'사용 가능한 용어':'세계관 요소 필요');
 else {for(const s of SPECIES_CATALOG){const required=speciesRequirements(s.id);const compatible=!required.length||required.some(set=>set.every(c=>world.capabilities.includes(c)));add(s.id,s.label,s.group||s.family,s.appearance,enabled.has(s.id)?'검토한 종족 구성에 있음':compatible?'검토한 종족 구성에 없음, 설정 검토 필요':'세계관 요소 필요');}
 for(const s of guide?.species||[])if(!known.has(s.id))add(s.id,s.label,'직접 만든 / 설정 속 종족',s.appearance,'검토한 종족 구성에 있음');}
 for(const id of Object.keys(d.value[d.kind]))if(!known.has(id))add(id,ADULT_PREFERENCE_BY_ID.get(id)?.label||id,'유지된 저장 항목','기존에 직접 만들었거나 이전 버전의 취향이에요. 저장된 ID와 상태를 그대로 유지해요.','저장된 항목');
 const summary=el('p','lp-copy'),status=el('p','lp-copy');status.tabIndex=-1;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const updateSummary=()=>{const map=d.value[d.kind];summary.textContent=`항목 ${rows.length}개 · 기록 ${Object.keys(map).length}개 · 저장 안 된 변경 ${preferenceChanges(d).length}개 · 선택 ${d.selected.length}개`;};
 const controls=el('div','lp-stack'),search=el('input','lp-input');search.type='search';search.placeholder='이름, 설명, 분류 검색';search.setAttribute('aria-label','검색: '+heading);search.value=d.search;
 controls.append(search,select('분류',[['','모든 분류'],...[...new Set(rows.map(r=>r.group))].map(g=>[g,g] as [string,string])],d.category,v=>{d.category=v;d.page=0;onViewChange();paint();}),select('기록된 상태',[['','모든 선택지'],['recorded','기록한 것만'],['unrecorded','기록 안 됨'],...ADULT_PREFERENCE_STATES.map(x=>[...x] as [string,string])],d.state,v=>{d.state=v;d.page=0;paint();}),select('세계관 상태',[['','모든 세계관 상태'],...[...new Set(rows.map(r=>r.status))].map(s=>[s,s] as [string,string])],d.world,v=>{d.world=v;d.page=0;paint();}));
 const matches=()=>rows.filter(r=>(!d.search||r.search.includes(d.search.toLowerCase().trim()))&&(!d.category||r.group===d.category)&&(!d.world||r.status===d.world)&&(!d.state||(d.state==='recorded'?!!d.value[d.kind][r.id]:d.state==='unrecorded'?!d.value[d.kind][r.id]:d.value[d.kind][r.id]===d.state)));
 const bulk=el('div','lp-card lp-stack'),selection=el('div','lumistry-library-actions');
 const selectCategory=click('분류 선택',()=>{d.selected=rows.filter(r=>r.group===d.category).map(r=>r.id);paint();});
 const selectMode=click('여러 개 선택',()=>{d.selecting=!d.selecting;paint();});
 selection.append(click('모두 선택: '+rows.length,()=>{d.selected=rows.map(r=>r.id);paint();}),click('필터된 항목 선택',()=>{d.selected=matches().map(r=>r.id);paint();}),selectCategory,click('선택 해제',()=>{d.selected=[];paint();}));
 let assignment:AdultPreferenceState|''='opt_in';const assign=click('선택 항목에 적용',()=>{assignPreferences(d,d.selected,assignment);paint();});
 bulk.append(el('strong','','일괄 편집'),el('p','lp-copy','체크박스는 작업할 줄을 고르는 것이며 관심을 나타내지 않아요.'),selection,select('선택 항목을 다음으로 설정',[...ADULT_PREFERENCE_STATES.map(x=>[...x] as [string,string]),['','기록된 상태 제거']],assignment,v=>{assignment=v as AdultPreferenceState|'';}),assign);
 const undo=click('마지막 변경 취소',()=>{const prior=d.undo.pop();if(prior)d.value=prior;d.review=false;paint();});const tools=el('div','lumistry-library-actions');tools.append(selectMode,undo);
 const list=el('ul','lumistry-library-list'),info=el('div','lp-card lp-stack');info.hidden=true;
 const pages=el('div','lumistry-library-actions'),previous=click('이전 페이지',()=>{d.page--;paint();status.focus();}),next=click('다음 페이지',()=>{d.page++;paint();status.focus();});pages.append(previous,next);
 const review=el('div','lp-card lp-stack'),footer=el('div','lumistry-library-actions');
 const reviewButton=click('변경 사항 검토',()=>{d.review=true;d.page=0;paint();}),saveButton=click('취향 저장',save),cancelButton=click('편집 취소',cancel);
 footer.append(reviewButton,saveButton,cancelButton);
 root.append(summary,controls,tools,bulk,status,list,info,pages,review,footer);
 const paint=()=>{
  const start=performanceNow(),filtered=matches(),changes=preferenceChanges(d),count=d.review?changes.length:filtered.length;
  d.page=Math.max(0,Math.min(d.page,Math.max(0,Math.ceil(count/LIBRARY_PAGE_SIZE)-1)));updateSummary();
  status.textContent=`${d.review?'변경 '+changes.length+'개 검토 중':filtered.length+'개 일치'} · ${Math.max(1,Math.ceil(count/LIBRARY_PAGE_SIZE))}쪽 중 ${d.page+1}쪽.`;
  assign.disabled=busy||!d.selected.length;undo.disabled=busy||!d.undo.length;reviewButton.disabled=busy||!preferenceDraftDirty(d);saveButton.hidden=!d.review;saveButton.disabled=busy||!preferenceDraftDirty(d);cancelButton.disabled=busy;
  controls.hidden=d.review;bulk.hidden=d.review||!d.selecting;tools.hidden=d.review;selectMode.textContent=d.selecting?'선택 끝내기':'여러 개 선택';selectMode.setAttribute('aria-pressed',String(!!d.selecting));selectCategory.disabled=!d.category;list.hidden=d.review;review.hidden=!d.review;info.hidden=true;
  previous.disabled=d.page===0;next.disabled=(d.page+1)*LIBRARY_PAGE_SIZE>=count;
  list.replaceChildren();review.replaceChildren();
  if(d.review){review.append(el('h3','lp-title','저장 전 검토'),el('p','lp-copy','아래 변경만 적용돼요. 기존 필터, 이미지, 세계관 선택은 저장된 채로 남아요.'),click('계속 편집',()=>{d.review=false;d.page=0;paint();}));
   for(const c of changes.slice(d.page*LIBRARY_PAGE_SIZE,(d.page+1)*LIBRARY_PAGE_SIZE))review.append(el('p','lp-copy',`${rows.find(r=>r.id===c.id)?.label||c.id}: ${stateName(c.before)} → ${stateName(c.after)}`));
  }else for(const row of filtered.slice(d.page*LIBRARY_PAGE_SIZE,(d.page+1)*LIBRARY_PAGE_SIZE)){
   const item=el('li','lp-card lp-stack lumistry-library-row'),label=el('label','lp-row'),check=el('input');check.type='checkbox';check.hidden=!d.selecting;check.checked=d.selected.includes(row.id);check.setAttribute('aria-label','선택: '+row.label);check.addEventListener('change',()=>{d.selected=d.selected.filter(id=>id!==row.id);if(check.checked)d.selected.push(row.id);updateSummary();assign.disabled=busy||!d.selected.length;});label.append(check,el('strong','',row.label));item.append(label,el('span','lp-muted',row.group+' · '+row.status));
   const stateControl=select(row.label+' preference',[['','기록 안 됨'],...ADULT_PREFERENCE_STATES.map(x=>[...x] as [string,string])],d.value[d.kind][row.id]||'',value=>{assignPreferences(d,[row.id],value as AdultPreferenceState|'');updateSummary();undo.disabled=false;reviewButton.disabled=!preferenceDraftDirty(d);if(d.state){paint();status.focus();}});
   const about=click('자세히: '+row.label,()=>{info.replaceChildren(el('h3','lp-title',row.label),el('p','lp-copy',row.description),el('p','lp-copy',row.status),el('p','lp-copy','세계관에서 가능하다고 해서 누군가의 신체, 관심, 허락이 정해지는 것은 아니에요. 개인 특성은 따로 확인해야 해요.'),click('세부 정보 닫기',()=>{info.hidden=true;about.focus({preventScroll:true});}));item.after(info);info.hidden=false;info.querySelector('button')?.focus();});item.append(stateControl,about);list.append(item);
  }
  if(!count&&!d.review)list.append(el('li','lp-copy','일치 항목이 없어요. 검색어나 필터를 지우면 전체 목록을 볼 수 있어요.'));
  frontendPerformance.record('ui','library.patch',performanceNow()-start,list.childElementCount);
 };
 search.addEventListener('input',()=>{d.search=search.value;d.page=0;onViewChange();paint();});paint();
 if(busy)for(const control of root.querySelectorAll<HTMLInputElement>('input,select,button'))control.disabled=true;
 frontendPerformance.record('ui','library.open',performanceNow()-started);return root;
}
