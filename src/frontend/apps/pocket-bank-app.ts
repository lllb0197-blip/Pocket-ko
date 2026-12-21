import { korean } from '../korean.js'
import { el } from '../shared.js'
import { nativeFor, nativeStoryDate } from '../../domain/native-apps.js'
import { formatMoney } from '../../domain/pocket-wallet.js'
import { act, form, input, select, type NativeHost } from './native-ui.js'
import { avatar, bottomNav, empty, go, header, icon, scroll, subBack, textButton, tool } from './native-chrome.js'

export function renderBank(h:NativeHost,root:HTMLElement,back:HTMLElement):void {
  const wallet=nativeFor(h.state).wallet,panel=h.ui.panels.bank||'home',money=(n:number)=>formatMoney(n,wallet.currency)
  const navigate=(view:string,id?:string)=>go(h,view,id),send=(action:string,data:any,view='home')=>h.action('bank',action,data,()=>navigate(view))
  const nav=()=>bottomNav(h,[['home','홈','wallet'],['activity','활동','chart'],['plans','약속','calendar'],['settings','설정','settings']],panel)
  const card=()=>{const face=el('div','bk-debit-card'),top=el('div','bk-card-top');top.append(el('strong','','pocket'),icon('wallet'));const chip=el('span','bk-chip');chip.setAttribute('aria-hidden','true');face.append(top,chip,el('span','bk-card-number','••••  ••••  ••••  0427'));const foot=el('div','bk-card-foot');foot.append(el('span','',h.state.pocketPersona.displayName),el('strong','','체크카드'));face.append(foot);return face}
  const transactionRows=(limit:number)=>{const list=el('div','bk-transactions');for(const tx of [...wallet.transactions].reverse().slice(0,limit)){
    const row=textButton('',()=>navigate('transaction',tx.id),'bk-transaction'),copy=el('span','bk-transaction-copy');copy.append(el('strong','',tx.label),el('small','',tx.external?`${tx.payer} 결제`:tx.category));row.append(avatar(tx.category,'bk-merchant'),copy,el('strong',tx.amount>0?'bk-income':'',`${tx.external?'':tx.amount>0?'+':''}${money(tx.external?Math.abs(tx.amount):tx.amount)}`));list.append(row)
  }if(!wallet.transactions.length)list.append(empty('새로운 시작','결제와 입금 내역이 여기에 표시돼요.','wallet'));return list}
  const editor=(title:string,...children:Node[])=>{root.append(header(title,subBack(h,['loan_add','bill_add'].includes(panel)?'plans':'home')),scroll(...children));root.classList.add('na-editor')}
  if(['add','pay','transfer'].includes(panel)){
    const incoming=panel==='add',transfer=panel==='transfer',title=incoming?'돈 추가':transfer?'송금':'결제 기록'
    const amount=input(h,'bank-amount','금액','number'),label=input(h,'bank-label',transfer?'받는 사람':'설명'),category=select(h,'bank-category','분류',['Food','Travel','Home','Shopping','Gift','Salary','Transfer','Other'].map(c=>[c,korean(c)]),incoming?'Salary':transfer?'Transfer':'Food')
    amount.classList.add('bk-amount-field');const available=el('div','bk-available');available.append(el('span','','사용 가능 잔액'),el('strong','',money(wallet.balance)))
    editor(title,available,form(h,title,[amount,label,category,...(!incoming?[input(h,'bank-payer','결제한 사람','text','나')]:[])],incoming?'잔액에 추가':transfer?'송금':'결제 저장',d=>send('transaction',{amount:Math.abs(Number(d['bank-amount']))*(incoming?1:-1),label:transfer?`${d['bank-label']}에게 이체`:d['bank-label'],category:d['bank-category'],payer:d['bank-payer']||'나'})));return
  }
  if(panel==='transaction'){
    const tx=wallet.transactions.find(t=>t.id===h.ui.selected.bank);if(!tx){navigate('home');return}
    const detail=el('div','bk-receipt');detail.append(avatar(tx.category,'bk-receipt-icon'),el('h2','',tx.label),el('strong','bk-receipt-amount',money(tx.amount)),el('span','',tx.at.slice(0,10)||'이야기 날짜 미설정'))
    const fields=el('dl','bk-receipt-fields');for(const [a,b]of [['분류',tx.category],['결제한 사람',tx.payer],['계좌',wallet.currency]])fields.append(el('dt','',a),el('dd','',b));detail.append(fields)
    if(!['Loan','Bill','Stream'].includes(tx.category))detail.append(textButton('이 거래 취소',()=>send('transaction_delete',{id:tx.id}),'na-button na-danger'));editor('거래',detail);return
  }
  if(panel==='settings'){
    root.append(header('지갑 설정',back));const body=scroll();body.classList.add('bk-settings')
    const linked=h.state.trackers.find(t=>t.id===wallet.trackerId),sync=el('section','bk-sync')
    sync.append(el('h2','','돈 트래커'),el('p','',linked?`${linked.label} 트래커가 이 지갑의 잔액을 함께 써요. 은행 결제와 카운터 변경이 서로 맞춰져요.`:'기존 돈 카운터를 연결하면 이 잔액을 함께 써요.'))
    if(linked)sync.append(textButton('트래커 연결 해제',()=>send('tracker_unlink',{},'settings')))
    else{
      const targets=h.state.trackers.filter(t=>t.kind==='counter'||t.kind==='meter');if(targets.length){const choice=select(h,'bank-tracker','돈 트래커',targets.map(t=>[t.id,`${t.label} · ${t.value} ${t.unit}`]));const actions=el('div','bk-sync-choices');actions.append(textButton('트래커 잔액 사용',()=>send('tracker_link',{trackerId:h.ui.drafts['bank-tracker']||targets[0].id,source:'tracker'},'settings')),textButton('은행 잔액 사용',()=>send('tracker_link',{trackerId:h.ui.drafts['bank-tracker']||targets[0].id,source:'bank'},'settings')));sync.append(choice,actions)}else sync.append(el('small','','트래커에서 숫자 카운터나 미터를 만들면 여기에 연결할 수 있어요.'))
    }
    body.append(sync,form(h,'잔액 조정',[input(h,'amount','잔액','number',String(wallet.balance))],'잔액 저장',d=>send('balance',d,'settings')))
    const currencies:string[]=typeof (Intl as any).supportedValuesOf==='function'?(Intl as any).supportedValuesOf('currency'):['USD','EUR','GBP','JPY','BRL','PYG'];if(!currencies.includes(wallet.currency))currencies.unshift(wallet.currency)
    body.append(form(h,'통화',[select(h,'currency','통화',currencies.map(c=>[c,c]),wallet.currency),input(h,'factor','환산 비율 (선택)','number')],'통화 변경',d=>send('currency',d,'settings')),form(h,'사용자 통화',[input(h,'customCurrency','통화 이름 또는 기호'),input(h,'customFactor','환산 비율 (선택)','number')],'사용자 통화 쓰기',d=>send('currency',{currency:d.customCurrency,factor:d.customFactor},'settings')));root.append(body,nav());root.classList.add('na-editor');return
  }
  if(panel==='loan_add'||panel==='bill_add'){
    if(panel==='loan_add')editor('새 대출',form(h,'대출 정보',[input(h,'name','대출 이름'),input(h,'amount','원금','number'),input(h,'months','기간 (개월)','number','12'),input(h,'annualRate','연이자 (%)','number','0')],'대출 추가',d=>send('loan_add',d,'plans')))
    else editor('새 청구서',form(h,'청구서 정보',[input(h,'name','청구서 이름'),input(h,'amount','금액','number'),input(h,'day','매월 날짜','number','1'),select(h,'repeat','반복',[['monthly','매달'],['once','한 번']],'monthly'),input(h,'date','일회성 청구서 날짜','date')],'청구서 추가',d=>send('bill_add',d,'plans')));return
  }
  if(panel==='loan'){
    const loan=wallet.loans.find(l=>l.id===h.ui.selected.bank);if(!loan){navigate('plans');return}
    const summary=el('section','bk-loan-detail');summary.append(el('span','','남은 금액'),el('strong','',money(loan.remaining)),el('p','',`매월 ${money(loan.payment)} · 연이자 ${(loan.annualRate*100).toFixed(1)}%`));const progress=el('progress');progress.max=loan.principal;progress.value=loan.principal-loan.remaining;progress.setAttribute('aria-label','대출 상환 완료');summary.append(progress,textButton('할부금 내기',()=>send('loan_pay',{id:loan.id,mode:'installment'},'plans'),'na-button na-primary'),textButton('전액 상환',()=>send('loan_pay',{id:loan.id,mode:'full'},'plans')))
    editor(loan.name,summary,form(h,'조기 상환',[input(h,'early-amount','상환 금액','number'),input(h,'early-payer','결제한 사람','text','나')],'조기 상환하기',d=>send('loan_pay',{id:loan.id,mode:'early',amount:d['early-amount'],payer:d['early-payer']},'plans')));return
  }
  if(panel==='plans'){
    const bills=h.ui.drafts['bank-plan-kind']==='bills',switcher=el('div','bk-plan-switch');for(const [id,label]of [['loans','대출'],['bills','청구서']]){const b=textButton(label,()=>{h.ui.drafts['bank-plan-kind']=id;h.render()});b.setAttribute('aria-pressed',String(bills===(id==='bills')));switcher.append(b)}
    root.append(header('예정된 결제',back,tool(bills?'청구서 추가':'대출 추가','add',()=>navigate(bills?'bill_add':'loan_add'))));const body=scroll(switcher),list=el('div','bk-obligations')
    if(!bills)for(const loan of wallet.loans){const tile=textButton('',()=>navigate('loan',loan.id),'bk-obligation');tile.append(icon('wallet'),el('strong','',loan.name),el('span','',`${money(loan.remaining)} 남음`),el('small','',`월 ${money(loan.payment)}`));list.append(tile)}
    else for(const bill of wallet.bills){const paid=bill.paid.includes(bill.repeat==='once'?bill.date:nativeStoryDate(h.state).slice(0,7)),tile=el('section','bk-obligation');tile.append(icon('calendar'),el('strong','',bill.name),el('span','',money(bill.amount)),el('small','',bill.repeat==='once'?bill.date:`매월 ${bill.day}일`));const pay=textButton(paid?'납부함':'청구서 납부',()=>send('bill_pay',{id:bill.id},'plans'),'na-button na-small');pay.disabled=paid||h.busy;pay.setAttribute('aria-label',`${paid?'납부함':'청구서 납부'} ${bill.name}`);tile.append(pay,tool(`청구서 ${bill.name} 제거`,'trash',()=>send('bill_delete',{id:bill.id},'plans')));list.append(tile)}
    if(!list.childElementCount)list.append(empty(bills?'예정된 청구서가 없어요':'잠시 숨 돌릴 여유',bills?'정기 결제를 챙기려면 청구서를 추가하세요.':'진행 중인 대출이 여기에 표시돼요.','calendar'));body.append(list);root.append(body,nav());return
  }
  if(panel==='activity'){
    root.append(header('활동',back));const body=scroll(),spending=wallet.transactions.filter(t=>t.amount<0&&!t.external),categories=new Map<string,number>();for(const t of spending)categories.set(t.category,(categories.get(t.category)||0)+Math.abs(t.amount))
    const total=spending.reduce((n,t)=>n-t.amount,0),chart=el('section','bk-spending');chart.append(el('span','','총 지출'),el('strong','',money(total)));const bars=el('div','bk-category-bars');for(const [category,value]of [...categories].sort((a,b)=>b[1]-a[1]).slice(0,5)){const row=el('div');row.append(el('span','',category),el('strong','',money(value)));const bar=el('i');bar.style.setProperty('--share',`${Math.max(2,value/Math.max(total,1)*100)}%`);row.append(bar);bars.append(row)}chart.append(bars);body.append(chart,el('h2','bk-section-title','거래 내역'),transactionRows(100));root.append(body,nav());return
  }
  root.append(header('pocket 은행',back,tool('지갑 설정','settings',()=>navigate('settings'))));const body=scroll(),balance=el('section','bk-balance');balance.append(el('span','','사용 가능 잔액'),el('strong','lp-wallet-balance',money(wallet.balance)));body.append(balance,card())
  const actions=el('div','bk-quick-actions');for(const [id,label,name]of [['add','돈 추가','add'],['pay','결제','wallet'],['transfer','송금','send'],['activity','분석','chart']]){const b=tool(label,name,()=>navigate(id),'bk-quick-action');b.append(el('span','',label));actions.append(b)}body.append(actions)
  const stats=el('div','bk-stats'),spent=wallet.transactions.filter(t=>t.amount<0&&!t.external).reduce((n,t)=>n-t.amount,0),income=wallet.transactions.filter(t=>t.amount>0).reduce((n,t)=>n+t.amount,0)
  for(const [label,value]of [['들어온 돈',income],['나간 돈',spent]] as const){const stat=textButton('',()=>navigate('activity'),'bk-stat');stat.append(el('small','',label),el('strong','',money(value)));stats.append(stat)}body.append(stats)
  const recent=el('div','bk-section-head');recent.append(el('h2','','최근 활동'),textButton('모두 보기',()=>navigate('activity'),'na-text-button'));body.append(recent,transactionRows(5));root.append(body,nav())
}
