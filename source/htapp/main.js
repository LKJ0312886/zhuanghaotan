'use strict';
window.startQuoteDesk=account=>{
const lifecycle=new AbortController();
const life={signal:lifecycle.signal};
let stopped=false,pending=Promise.resolve(),writing=false;

const $=k=>document.getElementById(k),e=escapeHtml,A=auditQuote,m=A.money;
const put=(k,v)=>$(k).textContent=v,action=(k,f)=>$(k).onclick=f;
const modal=$('modal'),show=(k,b)=>$(k).hidden=!b,html=(k,h)=>$(k).innerHTML=h;
let pref=null,aborter=null;let st=null,mode='resultTab',cat='全部',idx=0,draft=null,delay,readNo=0,after='resultTab';
const defaults=()=>({rate:5,owner:'',builder:'',code:'',address:'',extra:''});
function toast(msg){if(stopped)return;put('status',msg);show('status',true);clearTimeout(delay);delay=setTimeout(()=>show('status',false),3300)}
function pop(title,h,wide=false){if(stopped)return;put('modalTitle',title);html('inside',h);$('formHelp').hidden=!$('inside').querySelector('#iq,#editRows,#text,#intentForm,#refs,.htRecords,.pairGrid,.modalPay');modal.classList.toggle('wide',wide);if(!modal.open)modal.showModal();modal.scrollTop=0}
function close(){modal.close()}
action('dismiss',close);modal.addEventListener('close',()=>{readNo++;aborter?.abort()});
function saveFile(data,name,type='text/html;charset=utf-8'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
async function copy(s){try{await navigator.clipboard.writeText(s);toast('已复制')}catch{if(stopped)return;pop('选中文字即可复制','<textarea rows="9" readonly id="clip"></textarea>');$('clip').value=s;$('clip').select()}}
action('askWithoutFile',()=>Deal.quickAsk(pop));
function previewPref(){put('intent',pref?'修改预算和用料要求':'设置预算和用料要求')}
action('intent',()=>Deal.setup(pop,pref||Deal.defaults(),p=>{pref=p;close();previewPref()},'保存预算和要求'));
function change(){Deal.setup(pop,st.deal.pref,p=>{st.deal.pref=p;pref=p;previewPref();if(!st.deal.awaiting)Deal.start(st);close();view('dealTab')},'按新要求修改草稿')}
action('editIntent',change);
function home(){flush();homeProgress();show('intro',true);show('results',false);window.scrollTo(0,0);put('mainNav',st?'返回本单':'我的报价')}
action('home',home);action('replace',home);action('mainNav',()=>st?view(mode):home());
action('house',()=>{if(!$('houseFrame').hasAttribute('srcdoc')&&!$('houseFrame').hasAttribute('src')){if(window.roomBundle)$('houseFrame').srcdoc=window.roomBundle;else $('houseFrame').src='house.html'}$('houseWin').showModal()});
action('leaveHouse',()=>$('houseWin').close());
action('sources',()=>pop('价格依据与审计规则',`<p>内置上海 2025 版人工费中 12 个工序。先确认地区、单位、工艺和纯人工口径。对于包工包料、未收录城市或不明确的项目，可在“核对原单”中点“参照”，补入同口径的本地书面报价。</p>
<div class="srcTable"><table><thead><tr><th>序号</th><th>上海住宅人工费</th><th>元 / 单位</th></tr></thead><tbody>${A.priceList.map(([n,name,u,p])=>'<tr><td>'+n+'</td><td>'+name+'</td><td>'+p+' / '+u+'</td></tr>').join('')}</tbody></table></div>
<p><a target="_blank" rel="noopener" href="${A.src}">上海市室内装饰行业协会，2025 年 1 月 13 日原表 ↗</a></p>
<p>差额下沿按可比单价上沿核算。上沿增加疑似重叠金额，按参考下沿复算。无价漏项、未封顶和未确认口径单列。每处金额最多计一次。</p>
<p>人工费采用协会参考点价。业主补录的区间保留自填来源。不同墙面工步面积一致不会直接判重。材料与收口检查根据本单能找到的文字提示，由双方确认是否适用。</p>
<p>上海示范文本第一条第八款的 5% 对应非项目变更部分的合同总价增幅。工具中单项上限由双方另行商定。<a target="_blank" rel="noopener" href="${A.contract}#page=5">查阅示范文本 ↗</a></p><p>报价在本机识别。名称相近的项目由工序词表推荐，勾选时需核实差异。示例对话保存在本机。若使用在线建议，只有在你预览并确认后才会把选中的文字交给第三方服务。私人进度请妥善保存。演示解锁不会实际扣款。</p>${Assist.ranges()}`));
function state(data,file,city,sample=false){
 sample=sample||(/^装好谈-80行模拟报价/.test(file)&&Revision.allowedSample({sample:true,rows:data.rows}));
 const id='HT-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0').slice(-6);
 return {file,city,sample,partial:!!data.partial,deal:Deal.newDeal(pref||Deal.defaults()),rows:structuredClone(data.rows),pages:data.pages||[],subtotals:data.subtotals||[],declaredTotal:data.declaredTotal??null,warnings:[...(data.warnings||[])],opts:defaults(),answers:{},supp:{},paid:false,id}
}
function view(tab='resultTab'){
 if(!st.paid){
  if(['signTab','report','contract'].includes(tab))tab='resultTab';
  for(const k of ['document','sign','rev','talk'])html(k,'')
 }
 st.audit=A.inspect(st.rows,st.city);const a=st.audit;
 show('intro',false);show('results',true);put('mainNav','我的报价');
 put('fileLabel',(st.sample?'模拟报价　':'')+st.file+'　·　'+st.city+'　·　'+st.rows.length+' 行');

 const original=publicList.find(v=>v.id===st.publicId);
 show('publicOrigin',!!original);
 html('publicOrigin',original?'<strong>'+e(original.tag)+'</strong>　'+(st.rows.some(r=>r.edited||r.skip)||st.rows.length!==original.n?'本单已编辑。原件说明　':'')+e(original.scope)+'　'+sourceLink(original):'');
 const dif=st.declaredTotal==null?0:Math.abs(st.declaredTotal-a.total);
 const w=[st.partial?'有页面没能读出，以下只统计已读部分。':'',dif>.02?'原单与明细相差 '+m(dif)+'，请核实税费、优惠或漏行。':'',a.unknown?'有 '+a.unknown+' 行金额缺失。':'',...st.warnings.filter(x=>/旧版问题|不一致|漏页|漏行|有差异|复核数字|未读到|漏读|失败/.test(x)).slice(0,2)].filter(Boolean);
 if(original&&dif>.02&&!st.rows.some(r=>r.edited||r.skip)&&st.rows.length===original.n){
  const v=w.findIndex(t=>t.startsWith('原单与明细相差'));
  if(v>=0)w[v]='原表总额 '+m(st.declaredTotal)+'，逐行相加 '+m(a.total)+'，相差 '+m(dif)+'。可能与分项取整有关，请对照原件。'
 }
 show('warning',!!w.length);put('warning',w.join('　'));
 const block=(t,v,b)=>'<div><span>'+t+'</span><b>'+v+'</b><small>'+b+'</small></div>';
 Assist.overview(st,pop,schedule);
 html('metrics',block(st.partial||a.unknown||dif>.02?'已读明细小计':'原报价合计',m(a.total),Deal.privateInfo(st))+block('单价差与疑似重复费',a.hi?m(a.lo)+(a.hi!==a.lo?' – '+m(a.hi):''):'未算出差额',a.hi?'实际少付多少，等新版再算':'仍可核对施工范围和上限')+block('需核对的项目合计',m(a.flaggedValue),a.issues.length+' 处提醒涉及 '+a.flagged.length+' 行')+block('其中，大额项目',m(a.largeValue),a.issues.filter(x=>x.cat==='大额').length+' 组，已计入待核项目'));
 budgetSummary();put('orderStatus',st.paid?'已解锁 · 模拟订单':st.sample?'模拟报价':'仅在本机读取');
 show('buy',!st.paid);put('htNext',st.paid?'全部明细已展开':'哪些钱可能还得另付？');$('htNext').nextElementSibling.textContent=st.paid?'点击下方项目查看原文和询价建议。':'每类可先看一项。想继续谈，可以把问题复制给施工方。';
 cat='全部';idx=0;openTab(tab);window.scrollTo(0,0)
}
function sample(p,fast=false){
 st=state(window.SAMPLE,'上海住宅装修工程报价单.xlsx','上海',true);st.deal=Deal.newDeal(p);
 if(fast){st.revision=Revision.sample();st.deal.promises=Revision.samplePromises();st.deal.stage=3;st.deal.notice='样例中已记录四项承诺。';st.deal.draft='请按约定更新报价。'}
 view(fast?'revTab':'resultTab')
}
action('try',()=>Deal.setup(pop,pref||Deal.defaults(true),p=>{close();sample(p)},'查看 80 行模拟报价'));
// 真实表按普通文件导入，模拟对话仅在原有视频练习中提供。
const publicList=window.PUBLIC_QUOTES||[];
const sourceLink=it=>'<a href="'+e(it.url)+'" rel="noopener noreferrer" target="_blank">'+e(it.source)+' ↗</a>';
const asFile=it=>new File(['\uFEFF',it.csv],it.file,{type:'text/csv;charset=utf-8'});
action('realQuotes',()=>{
 pop('试用公开报价',`<div class="publicList">
 <p>点来源查看原件，或下载整理后的明细核对。</p>
 ${publicList.map(it=>`<section><div class="pubTop"><h3>${e(it.title)}</h3><strong>¥${e(it.amount)}</strong></div>
 <small>${e(it.tag)}　·　${it.n} 行</small><p>${e(it.scope)}</p>
 <div class="pubAction"><button type="button" class="primary" id="open-${it.id}">读入报价</button>
 <button type="button" class="link" id="csv-${it.id}">下载 CSV</button>${sourceLink(it)}</div></section>`).join('')}
 <small>想练习议价和复审？请回首页选择“视频模拟单”。</small></div>`);
 for(const it of publicList){
  action('open-'+it.id,()=>load([asFile(it)]));
  action('csv-'+it.id,()=>saveFile('\uFEFF'+it.csv,it.file,'text/csv;charset=utf-8'))
 }
});
action('jumpRev',()=>sample(pref||Deal.defaults(true),true));
const tabs=['resultTab','dealTab','revTab','signTab','report','contract'];
function openTab(k){
 if(['signTab','report','contract'].includes(k)&&!st.paid)return buy(k);
 mode=k;for(const id of tabs)$(id).classList.toggle('active',id===k);
 const headings={resultTab:st.audit.issues.length?'有 '+st.audit.issues.length+' 处需要核对':'暂未发现明显问题，请核对原单',dealTab:'和施工方沟通',revTab:'两版报价对照',signTab:'签约前的补充约定',report:'逐项核价报告',contract:'防增项补充协议'};
 put('rTitle',headings[k]);
 for(const [id,b] of Object.entries({analysis:k==='resultTab',summary:k==='resultTab',docs:k==='report'||k==='contract',talk:k==='dealTab',rev:k==='revTab',sign:k==='signTab'}))show(id,b);
 if(k==='resultTab')list();
 if(k==='dealTab')Deal.render($('talk'),st,{pop,close,copy,change,tab:openTab,save:schedule});
 if(k==='revTab')Revision.render($('rev'),st,{save:schedule,notify:toast,pop,close,city:st.city,unlock:()=>buy('revTab')});
 if(k==='signTab')sign();
 if(['report','contract'].includes(k)){html('document',auditDocument(st,k));show('settings',k==='contract')}
 schedule();if(window.scrollY>120)window.scrollTo(0,0);
}
for(const k of tabs)action(k,()=>openTab(k));
action('startDeal',()=>openTab('dealTab'));
function sign(){
 const cap=st.audit.issues.find(x=>x.cat==='开口'&&x.base),pct=st.opts.rate;
 const lines=['合同总价为____元。按签字确认的报价和图纸执行，另行收费项目请逐一列明。','增减项目、材料替换或工期变动，请先列明做法、金额和工期影响，经双方书面确认后再实施。',cap?'在原约定范围内，'+st.rows[cap.i].name+'按实际完成量结算，最高为 '+m(cap.base*(1+pct/100))+'，超过部分须事先另行书面协商。':'按实结算的项目请逐项列明单价、计量办法、预算量和最高金额。'];
 html('sign',`<div class="htGrid"><section class="htWork"><div class="htKicker">签约现场　/　协商草稿</div><h2>对方不签整份附件，怎么谈？</h2><p>可以先商量把下面三句写进双方认可的主合同补充栏，或写在修改后的报价上，双方核对后再签字。</p>${lines.map((l,i)=>'<div class="htLine"><b>0'+(i+1)+'</b><p>'+e(l)+'</p></div>').join('')}<small>${cap?'末条上限按本单 '+m(cap.base)+' 加 '+pct+'% 试算，须双方另行接受。':''}请把金额、范围和图纸版本补齐。</small><div class="actions"><button class="primary" id="copyThree">复制三条协商稿</button><button class="quiet" id="allTerms">修改完整协议</button></div></section><aside class="htBlock"><h3>签之前，再问一句</h3><p>“那就用您公司的合同格式。麻烦把刚才说好的几项，标在对应的报价行上，我们一起看一遍。”</p><p>如果对方仍不愿明确重点费用，建议先保留报价和书面回复，暂缓付款。</p><p>你已记录 ${st.deal.promises.length} 条承诺。</p><button class="htText" id="seeRev">去改价复审 →</button></aside></div>`);
 action('copyThree',()=>copy(lines.join('\n')));action('allTerms',()=>openTab('contract'));action('seeRev',()=>openTab('revTab'))
}
function waterCalc(quoted){
 pop('算算防水面积',`<form id="measure" class="htForm"><p>把图纸上的防水地面面积和每段墙的长度、高度填进来。高度不同的墙请分开填。</p><label>地面合计（㎡）<input name="floor" type="number" min="0" step=".01" required></label><label>墙面数据，每行填“长度 高度”，单位为米<textarea name="walls" placeholder="例如 6 1.8&#10;4 0.3" rows="3"></textarea></label><div class="fields"><label>扣除面积（㎡）<input name="deduct" type="number" min="0" step=".01" value="0"></label><label>另加面积（㎡）<input name="extra" type="number" min="0" step=".01" value="0"></label></div><button class="primary">复算</button><p id="wat"></p></form>`);
 $('measure').onsubmit=ev=>{ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target));const walls=f.walls.split(/\n/).filter(x=>x.trim()).map(l=>{const a=l.trim().split(/[，, *×xX]+/);return {length:a.length===2?a[0]:'',height:a[1]}});
 const v=A.waterproof({...f,walls,quoted});put('wat',v?'地面 ＋ 各墙长 × 高 − 扣除 ＋ 另加 ＝ '+v.area+' ㎡。原报 '+quoted+' ㎡，原报减复算为 '+v.difference+' ㎡。请向施工方核对量尺记录。':'请检查每行长高和扣除面积。')}
}
function budgetSummary(){
 const b=A.budget(st);
 html('extra',b.count?'<b>另报费用　'+b.value+'</b>　已录入 '+b.count+' 项，另有 '+b.need+' 项待询。明细加已询补价为 '+m(st.audit.total+b.lo)+(b.hi===b.lo?'':' ～ '+m(st.audit.total+b.hi))+'，未扣除可谈差额。':'<b>还没定价的费用</b>　'+(b.need?b.need+' 项待询价。点“记录回复”填入施工方补价，再单独汇总。':'暂无需要补价的项目。'))
}
function buy(next='resultTab'){
 after=next;pop('装好谈 · 签约服务',`<div class="modalPay"><p>${e(st.file)}　 /　 ${st.rows.length} 行报价</p><b class="price">¥49.9 <small>一套房 · 签约期</small></b>
<div class="original"><b>每次改价，逐行对照</b><p>看哪笔费用加了、哪笔减了，逐条查约定写在哪一行。没写清的，整理成下一轮追问。</p><b>签字前带走三条约定</b><p>查看全部初审明细，下载核价报告和补充协议。同一套房在这份记录里继续换单，签约前不重复收费。</p></div>
<p class="muted">每类第一项、基础询价、总价差和约定核实条数都可免费看。这里模拟解锁，不扣款。</p>
<button id="unlock" class="primary">试用完整服务（模拟 ¥49.9）</button><button class="link" id="later">继续免费查看</button></div>`);
 action('later',close);action('unlock',()=>{st.paid=true;close();view();if(after!=='resultTab')openTab(after);toast('签约服务已模拟解锁，未扣款')})
}
action('buy',()=>buy());
function list(){
 const arr=st.audit.issues,first=c=>arr.findIndex(x=>x.cat===c);
 const counts=['全部',...Object.keys(A.labels)].map(c=>[c,arr.filter(x=>x.cat===c||c==='全部').length]).filter(([c,n])=>c==='全部'||c!=='算术'||n);
 html('filters',counts.map(([c,n])=>`<button class="${cat===c?'on':''}" data-cat="${c}" ${!n?'disabled':''}>${A.labels[c]||c}　${n}</button>`).join(''));
 $('filters').querySelectorAll('button').forEach(b=>b.onclick=()=>{cat=b.dataset.cat;idx=cat==='全部'?0:first(cat);list()});
 const filtered=arr.map((x,j)=>({...x,j})).filter(x=>cat==='全部'||x.cat===cat);
 put('count','共 '+filtered.length+' 处，点选查看原文');
 html('items',filtered.map(x=>{const r=st.rows[x.i],lock=!st.paid&&first(x.cat)!==x.j;
 return `<button class="item ${idx===x.j?'selected':''}" data-item="${x.j}"><span><em>${A.labels[x.cat]}</em><small>${e(r.ref)}</small></span><span><b>${e(r.name)}</b><small>${lock?'解锁后显示逐项分析':e(x.title)}</small></span><span>${lock?'解锁 ↗':x.hi?m(x.hi):x.base?'预收 '+m(x.base):x.amount?'涉及 '+m(x.amount):'待核实'}</span></button>`}).join('')||'<p class="original">未发现符合规则的项目。可以回到原单添加当地参考价，或检查是否存在漏行。</p>');
 $('items').querySelectorAll('button').forEach(b=>b.onclick=()=>{const j=+b.dataset.item;if(!st.paid&&j!==first(arr[j].cat))return buy();idx=j;$('items').querySelectorAll('button').forEach(el=>el.classList.toggle('selected',el===b));detail()});
 detail()
}
function detail(){
 const x=st.audit.issues[idx];if(!x){html('detail','<h2>等待更多可核对信息</h2><p>还可以和施工方核对用料、施工范围和可能单收的费用。</p>');return}
 const r=st.rows[x.i],o=st.opts;
 html('detail',`<div class="row"><span class="tag">${A.labels[x.cat]}</span><small>${e(r.ref)}</small></div><h2>${e(x.title)}</h2>
 ${[...x.links,x.i].map(k=>'<div class="original"><p><b>'+e(st.rows[k].ref)+(st.warnings.some(w=>String(w).includes('OCR'))?' · OCR 转写':'')+'</b>　'+e(st.rows[k].raw||st.rows[k].name)+'</p>'+(st.rows[k].edited?'<p>修订后　'+e([st.rows[k].name,st.rows[k].qty,st.rows[k].unit,st.rows[k].price,st.rows[k].amount,st.rows[k].note].join(' '))+'</p>':'')+'</div>').join('')}
 <p><b></b>${e(x.plain)}</p><p>${e(x.why)}</p>${x.calc?'<div class="calculation">'+e(x.calc)+'</div>':''}
 ${x.base?'<div class="calculation">拟谈上限　'+m(x.base)+' ×（1 + '+o.rate+'%）＝ '+m(x.base*(1+o.rate/100))+'</div><p class="muted">单项比例是协商提案，可在协议中修改。</p>':''}
 ${x.ref?x.ref.manual?'<small>'+e(x.ref.source)+'</small>':'<a target="_blank" rel="noopener" href="'+A.src+'">'+e(x.ref.source)+' ↗</a>':''}
 <h3>可以这样问</h3><p>${e(x.ask)}</p><details class="htLog"><summary>如果对方说“${e(x.reply)}”</summary><p>${e(x.follow)}</p></details><div class="actions">${x.kind==='waterproof'?'<button class="quiet" id="measureBtn">复算防水面积</button>':''}<button id="goTalk" class="primary">放进询价消息</button><button class="quiet" id="copyAsk">复制询价</button><button class="link" id="note">${st.answers[idx]?'查看回复':'记录回复'} ↗</button></div>`);
 if($('measureBtn'))action('measureBtn',()=>waterCalc(x.quantity));
 action('goTalk',()=>{Deal.start(st,x);openTab('dealTab')});
 action('copyAsk',()=>copy('关于 '+r.ref+' 的“'+r.name+'”，'+x.ask));
 action('note',()=>{
  const allow=['漏项','开口'].includes(x.cat),v=st.supp?.[idx];
  pop('记录本项书面回复',`<form id="noteForm"><p>${e(r.ref+'　'+r.name+'　/　'+x.title)}</p><textarea rows="4" maxlength="360" id="answer" placeholder="写下确认的范围、经办人和回复日期"></textarea>${allow?'<p>只填原单以外的新增金额。若报价已含，请两栏填 0。尚未询价时留空。</p><div class="fields"><label>最少另付（元）<input id="minExtra" type="number" min="0" max="99999999" step=".01"></label><label>最多另付（元）<input id="maxExtra" type="number" min="0" max="99999999" step=".01"></label></div><div><input type="checkbox" id="extraCheck"> 我已核对补价与其他条目没有重复</div>':''}<p id="replyErr"></p><div class="actions"><button class="primary" id="keep">写入审计报告</button></div></form>`);
  $('answer').value=st.answers[idx]||'';
  if(v&&allow){$('minExtra').value=v.lo;$('maxExtra').value=v.hi;$('extraCheck').checked=true}
  $('noteForm').onsubmit=ev=>{
   ev.preventDefault();const answer=$('answer').value.trim();st.supp??={};
   if(allow){
    const a=$('minExtra').value,b=$('maxExtra').value;
    if(a!==''||b!==''){
     if(a===''||b===''||+b<+a||!answer||!$('extraCheck').checked)return put('replyErr','请写明回复依据，填齐上下限，并确认金额没有重复。');
     st.supp[idx]={lo:+a,hi:+b}
    }else st.supp[idx]=null
   }
   st.answers[idx]=answer;close();budgetSummary();detail()
  }
 })
}
action('downloadDoc',()=>{if(!st?.paid)return;const title=mode==='contract'?'防增项补充协议':'报价单逐项红线审计报告';saveFile(portable(title,$('document').innerHTML),title+'-'+st.id+'.html')});
action('printDoc',()=>st?.paid&&window.print());action('copyDoc',()=>st?.paid&&copy($('document').innerText));
action('settings',()=>{
 const fields={rate:'单项上浮提案（%）',code:'主合同编号',owner:'业主姓名',builder:'施工方名称',address:'施工地址',extra:'另行确认事项'};
 pop('修改协议中的协商条件','<form id="setForm"><div class="fields">'+Object.entries(fields).map(([k,t])=>'<label class="'+(['address','extra'].includes(k)?'all':'')+'">'+t+'<input name="'+k+'" value="'+e(st.opts[k])+'" '+(k==='rate'?'type="number" required min="0" max="100" step=".1"':'maxlength="120"')+'></label>').join('')+'</div><p>比例按本单列出的未封顶项目分别试算，签署前请与施工方确认。设为 0 即按报价封顶。</p><button class="primary">更新条款</button></form>');
 $('setForm').onsubmit=ev=>{ev.preventDefault();st.opts=Object.fromEntries(new FormData(ev.target));st.opts.rate=Number(st.opts.rate);close();openTab(mode)}
});
// 进度仅写入当前来源的本机存储，独立编号防止演示覆盖真实项目。
const storageKey='zht.sessions.3.',optKey='zht.remember.3';
let timer,paused=false,broken=false,lastWritten='';
if(account)paused=account.paused;
else try{paused=localStorage.getItem(optKey)==='off'}catch{broken=true}
$('remember').checked=!paused;
function snapshot(){
 const {audit,...rest}=st;
 return {format:'HT2',...rest,lastTab:mode}
}
function records(){
 if(account)return account.list().map(({progress:x,at})=>({key:x.id,at,file:x.file,tab:x.lastTab,sample:x.sample,len:x.rows.length,answers:x.deal?.promises?.length||0})).sort((a,b)=>b.at-a.at);

 const list=[];
 try{
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);if(!key?.startsWith(storageKey))continue;
   try{
    const {at,progress:x}=JSON.parse(localStorage.getItem(key));
    if(x&&Array.isArray(x.rows)&&Number.isFinite(at)&&key===storageKey+x.id)list.push({key,at,file:x.file,tab:x.lastTab,sample:x.sample,len:x.rows.length,answers:x.deal?.promises?.length||0})
   }catch{}
  }
 }catch{broken=true}
 return list.sort((a,b)=>b.at-a.at)
}
function noteSave(){
 if(stopped)return;
 put('saveState',paused?'本次不保存':broken||account?.error?'保存失败 · 请备份':account?(account.dirty?'加密保存中…':'已加密保存'):'已在本机保存');
}
function flush(){
 clearTimeout(timer);
 if(!st||paused||stopped)return pending;
 try{
  const x=snapshot(),value=JSON.stringify(x);if(lastWritten===value&&!broken){noteSave();return pending}
  if(account){
   lastWritten=value;
   const saving=account.write({at:Date.now(),progress:x});
   noteSave();
   pending=saving.then(()=>{if(!stopped){broken=!!account.error;noteSave()}});
   return pending;
  }
  localStorage.setItem(storageKey+st.id,JSON.stringify({at:Date.now(),progress:x}));
  lastWritten=value;broken=false
 }catch{broken=true;lastWritten=''}
 noteSave()
}
function schedule(){
 if(stopped)return;
 clearTimeout(timer);
 if(st&&!paused){
  put('saveState',account?'加密保存中…':'本机保存中…');
  if(account){
   if(!writing){writing=true;queueMicrotask(()=>{writing=false;if(!stopped)flush()})}
  }else timer=setTimeout(flush,160);
 }else noteSave()
}
function toggle(v){
 paused=!v;$('remember').checked=v;
 if(account)pending=account.pause(paused).then(()=>{if(!stopped){broken=!!account.error;noteSave()}});
 else try{localStorage.setItem(optKey,v?'on':'off');broken=false}catch{broken=true}
 if(v)flush();noteSave();homeProgress()
}
function openRecord(key){
 if(stopped)return;flush();
 try{const v=account?account.read(key):JSON.parse(localStorage.getItem(key));restore(v.progress);close();toast('已回到上次的进度。')}
 catch{toast('进度无法读取，请查看其他记录或导入备份。')}
}
function homeProgress(){
 const list=records(),last=list.find(v=>!v.sample)||list[0];
 put('sessions',list.length?'我的进度 · '+list.length:'我的进度');
 show('resumeLast',!!last&&!paused);
 if(last&&!paused){put('resumeLast','继续'+(last.sample?'模拟':'上次')+'沟通 · '+last.len+' 行报价 →');action('resumeLast',()=>openRecord(last.key))}
 $('remember').parentElement.lastChild.textContent=broken?' 无法自动保存，请用「我的进度」备份':account?' 加密保存到本机账号':' 自动保存访客进度（未加密）';
}
function showSessions(){
 flush();const list=records();
 pop(account?'我的进度 · '+account.user:'我的进度 · 访客',`<div class="htRecords"><div class="htSecure"><label><input id="autoToggle" type="checkbox" ${paused?'':'checked'}> ${account?'加密保存到本机账号':'在此浏览器自动保存'}</label><p>${broken?'浏览器存储不可用或空间不足，请下载私人备份。':account?'仅在本机加密保存，原图不存入进度。':'访客记录未加密，共用此浏览器的人可见。'}关闭后停止写入，已有记录保留。</p></div>
 <h3>继续上次沟通</h3>
 ${list.length?list.map((v,i)=>'<button class="savedRow" data-record="'+i+'"><span><b>'+e(v.sample?'模拟案例 · '+v.file:v.file)+'</b><small>'+e(new Date(v.at).toLocaleString('zh-CN'))+'　'+v.len+' 行　·　'+v.answers+' 条承诺　·　'+e(tabs.includes(v.tab)?$(v.tab).textContent:'报价明细')+'</small></span><strong>继续 →</strong></button>').join(''):'<p>打开报价以后，在这里继续上次的沟通。</p>'}
 <details class="htLog" ${broken||paused?'open':''}><summary>换设备或备份</summary><p>本单备份是明文，包含预算、地址和沟通记录，请勿转发。${account?'如需加密，请点右上角账号名，下载加密备份。':''}</p><div class="actions">${st?'<button id="save" class="quiet">下载本单备份</button>':''}<button id="openLog" class="link">从私人备份恢复</button></div></details></div>`);
 $('autoToggle').onchange=ev=>{toggle(ev.target.checked);showSessions()};
 document.querySelectorAll('[data-record]').forEach(el=>el.onclick=()=>openRecord(list[+el.dataset.record].key));
 if($('save'))action('save',()=>saveFile(JSON.stringify(snapshot()),'装好谈-私人进度-'+st.id+'.json','application/json'));
 action('openLog',()=>$('logFile').click())
}
action('sessions',showSessions);action('saveState',showSessions);
$('remember').onchange=ev=>toggle(ev.target.checked);
for(const ev of ['click','input','change','submit'])document.addEventListener(ev,event=>{if(!event.target.closest('#handbook,#howTo,#formHelp,#accountDialog,#accountBtn')&&st&&!$('results').hidden)schedule()},{...life,capture:false});
window.addEventListener('pagehide',flush,life);
window.addEventListener('beforeunload',ev=>{
 if(account){flush();if(account.dirty){ev.preventDefault();ev.returnValue=true}}
},life);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()},life);
homeProgress();
function restore(x){
 if(x.unitInfo&&(!['area','city','pack'].every(k=>typeof x.unitInfo[k]==='string')||x.unitInfo.city&&!Object.hasOwn({上海:1,北京:1,杭州:1,成都:1},x.unitInfo.city)))throw Error();
 if(![x.revision,x].every(b=>!b||['pages','subtotals'].every(k=>b[k]==null||Array.isArray(b[k])&&b[k].every(t=>t&&typeof t==='object'))))throw Error();
 if(x.deal?.pending&&(!Array.isArray(x.deal.pending)||x.deal.pending.length>250||!x.deal.pending.every(v=>v&&typeof v.subject==='string'&&typeof v.text==='string'&&['remove','cap','window','custom','cabinet','benefit'].includes(v.kind)&&(v.amount==null||Number.isFinite(v.amount)))))throw Error();
 if(!['ZQA1','HT2'].includes(x.format)||!Array.isArray(x.rows)||!x.rows.length||x.rows.length>5000||!x.rows.every(r=>r&&typeof r.name==='string'&&['qty','price','amount','low','high'].every(k=>r[k]==null||Number.isFinite(r[k])))||!Array.isArray(x.warnings)||typeof x.opts?.rate!=='number'||x.opts.rate<0||x.opts.rate>100||!/^(HT|ZQ)-[A-Z0-9]{6}$/.test(x.id)||!x.answers||typeof x.city!=='string'||typeof x.file!=='string')throw Error();if(![x.answers,x.supp||{}].every(v=>typeof v==='object')||!Object.values(x.answers).every(t=>typeof t==='string')||!Object.values(x.supp||{}).every(v=>v==null||Number.isFinite(v.lo)&&Number.isFinite(v.hi)&&v.hi>=v.lo&&v.lo>=0)||!x.rows.every(r=>['ref','unit','note','raw','provider','place'].every(k=>r[k]==null||typeof r[k]==='string')))throw Error();if(x.format==='ZQA1'){x.deal=Deal.newDeal(Deal.defaults());x.answers={};x.supp={};x.warnings.push('旧版问题顺序不同，旧问题回复请保留原存档复查。')}
 if(typeof x.deal?.draft!=='string'||!Number.isSafeInteger(x.deal.stage)||typeof x.deal.pref?.note!=='string'||(x.deal.pref.budget!=null&&!Number.isFinite(x.deal.pref.budget))||x.deal.awaiting&&(!Array.isArray(x.deal.analysis?.hits)||!x.deal.analysis.hits.every(t=>typeof t==='string'))||x.deal.tickets&&(!Array.isArray(x.deal.tickets)||!x.deal.tickets.every(t=>t&&/^HTQ-[0-9A-F]{10}$/.test(t.id)&&Array.isArray(t.rows)&&t.rows.length<=12&&t.rows.every(r=>typeof r.subject==='string'&&typeof r.question==='string'))))throw Error();if(!x.deal||!Array.isArray(x.deal.promises)||!Array.isArray(x.deal.messages)||!Array.isArray(x.deal.decisions)||!Array.isArray(x.deal.pref?.limits)||typeof x.deal.pref.tone!=='string'||typeof x.deal.pref.priority!=='string'||!x.deal.promises.every(v=>v&&typeof v.text==='string'&&typeof v.subject==='string')||!x.deal.messages.every(v=>v&&typeof v.text==='string'))throw Error();
 if(x.revision){if(!Array.isArray(x.revision.rows)||x.revision.rows.length>5000)throw Error();Revision.analyze(x)}
 A.inspect(x.rows,x.city);x.paid=x.paid===true;st=x;pref=st.deal.pref;previewPref();view(tabs.includes(x.lastTab)?x.lastTab:'resultTab')
}
$('logFile').onchange=async ev=>{
 const f=ev.target.files[0];ev.target.value='';if(!f)return;
 try{if(f.size>35e6)throw Error();flush();const saved=JSON.parse(await f.text());if(stopped)return;
 if(saved?.format==='ZHT-LOCAL-1'){close();toast('请从登录页面选择“从加密备份恢复”。');return}
 if(records().some(r=>r.key===(account?'':storageKey)+saved.id))saved.id='HT-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0').slice(-6);
 restore(saved);close()}catch{if(stopped)return;close();toast('存档无法读取，请使用本版本保存的私人备份。')}
};
action('choose',ev=>{ev.stopPropagation();$('quoteFile').click()});$('drop').onclick=ev=>{if(ev.target!==$('quoteFile'))$('quoteFile').click()};
for(const t of ['drop','dragover','dragleave'])$('drop').addEventListener(t,ev=>{ev.preventDefault();$('drop').classList.toggle('over',t==='dragover');if(t==='drop')load([...ev.dataTransfer.files])});
$('quoteFile').onchange=ev=>{const files=[...ev.target.files];ev.target.value='';load(files)};
async function load(files){
 if(!files?.length||stopped)return;const ticket=++readNo;aborter?.abort();aborter=new AbortController();
 pop('在本机读取报价','<p id="loading">正在识别报价明细…</p><progress style="width:100%"></progress>');
 try{
  const data=await Intake.read(files,{progress:t=>{if(ticket===readNo&&$('loading'))put('loading',t)},signal:aborter.signal});
  if(ticket!==readNo)return;
  const file=files.length===1?files[0].name:files.length+' 张纸质报价照片';
  const entry=publicList.find(it=>it.file===file);
  const it=entry&&files[0].size===asFile(entry).size&&(await files[0].text())===entry.csv?entry:null;
  if(ticket!==readNo||stopped)return;
  const fromImport=(d,c)=>{
   const s=state(d,file,c);
   if(it){
    s.publicId=it.id;
    if(it.id==='sh')s.unitInfo={area:'72',pack:'半包',city:'',base:c}
   }
   return s
  };
  const pricing=it?.id==='sh'?' 原表合价保留到角，汇总可能有舍入差异。折算单价＝（主材＋辅材）×（1＋损耗率）＋人工。':'';
  Intake.quick(data,{pop,city:it?.city||'未选',context:it?it.scope+pricing:'',
   full:(d,c)=>review(fromImport(d,c)),run:(d,c)=>{st=fromImport(d,c);close();view()}})
 }catch(ex){if(ticket===readNo)pop('未能读取文件','<p>'+e(ex.message)+'</p><button id="retry" class="primary">粘贴明细</button>');if($('retry'))action('retry',paste)}
}
function paste(){
 pop('粘贴报价明细','<p>可直接从电子表格复制含表头的整块数据。支持 Tab 或逗号分列。</p><textarea id="text" rows="9" placeholder="项目名称,单位,数量,单价,金额,规格及说明&#10;铲除墙面抹灰层,㎡,200,45,9000,纯人工"></textarea><div class="actions"><button class="primary" id="readText">读取明细</button></div>');
 action('readText',()=>{try{review(state(QuoteImport.text($('text').value),'粘贴的报价明细','未选'))}catch(ex){put('modalTitle','请检查表头或分隔符')}})
}
action('pasteBtn',paste);action('review',()=>review(structuredClone(st)));
function review(s){
 draft=s;if(!s.rows.length){pop('未能识别报价行','<p>'+e(s.warnings.join(' '))+'</p><button class="primary" id="again">改用粘贴明细</button>');action('again',paste);return}
 const fields=['name','unit','qty','price','amount','note'];
 pop('核对导入的 '+s.rows.length+' 行明细',`<div class="row"><span>${e(s.file)}　 /　 先校正数字，再运行审计</span><label>项目地区<select id="city"><option value="未选">暂不定价</option><option>上海</option><option>其他城市</option></select></label><input id="localName" placeholder="填写项目所在城市" maxlength="18" hidden></div>
 ${s.warnings.length?'<div class="warning">'+s.warnings.map(e).join('　')+'</div>':''}
 <div class="row"><small>可直接改表。浅橙色行请核对，原始文字可点行号查看。</small><button id="pair" class="quiet">对比另一家报价</button><input type="file" id="pairFile" hidden accept=".xlsx,.xls,.csv,.pdf,.jpg,.jpeg,.png,.webp,.txt"><input id="filterRow" placeholder="搜索项目或行号"></div>
 <div class="editgrid"><table><colgroup>${[10,18,6,8,9,10,26,13].map(n=>'<col style="width:'+n+'%">').join('')}</colgroup><thead><tr>${['原行','项目名称','单位','数量','单价','合价','规格及说明','工具'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody id="editRows"></tbody></table></div>
 <div class="row" style="margin-top:16px"><div><button id="addLine" class="link">＋ 补一行</button><small id="previewSum"></small></div><button id="runAudit" class="primary">确认并免费审计　→</button></div><p class="muted" id="feedback">上海匹配协会参考价。其他城市可点“参照”补充本地报价。未选地区仍可检查重复、漏项、规格及结算。</p>`,true);
 $('city').value=['未选','上海'].includes(s.city)?s.city:'其他城市';
 if($('city').value==='其他城市'){$('localName').value=s.city;show('localName',true)}
 $('city').onchange=()=>show('localName',$('city').value==='其他城市');
 const city=()=> $('city').value==='其他城市'?$('localName').value.trim()||'未选':$('city').value;
 quoteCompare.button({s,city,pop,back:()=>review(s)});
 function sum(){const valid=s.rows.filter(r=>!r.skip);put('previewSum',valid.length+' 行　/　已读合价 '+m(valid.reduce((n,r)=>n+(r.amount??(r.qty||0)*(r.price||0)),0))+(s.declaredTotal!=null?'　原单 '+m(s.declaredTotal):''))}
 function rows(){
 const key=$('filterRow').value.trim();html('editRows',s.rows.map((r,i)=>{
 if(key&&!String(r.name+r.ref+r.note).includes(key))return '';
 return `<tr data-i="${i}" class="${r.qty==null||r.price==null||r.amount==null||Math.abs(QuoteImport.lineProduct(r)-r.amount)>.02?'flag':''}"><td><button data-action="raw">${e(r.ref)}</button></td>${fields.map((k,j)=>'<td><input aria-label="'+e(r.ref+' '+k)+'" data-k="'+k+'" '+(j>=2&&j<=4?'type="number" step="any"':'maxlength="500"')+' value="'+e(r[k])+'"></td>').join('')}<td><button data-action="calc">复算</button>　<button data-action="ref">${r.low?'已参照':'参照'}</button>　<button data-action="skip">${r.skip?'恢复':'忽略'}</button></td></tr>`
 }).join(''));sum()
 }
 rows();$('filterRow').oninput=rows;
 $('editRows').oninput=ev=>{const k=ev.target.dataset.k,i=+ev.target.closest('tr').dataset.i;if(!k)return;const r=s.rows[i];r[k]=ev.target.type==='number'?(ev.target.value===''?null:ev.target.valueAsNumber):ev.target.value;r.edited=true;if(['name','unit','note'].includes(k))r.low=null;sum()};
 $('editRows').onclick=ev=>{
 const act=ev.target.dataset.action;if(!act)return;const i=+ev.target.closest('tr').dataset.i,r=s.rows[i];
 if(act==='calc'){if(r.price==null||r.qty==null){put('feedback','这行还缺数量或单价。');return}r.amount=QuoteImport.lineProduct(r);r.edited=true;rows()}
 if(act==='skip'){r.skip=!r.skip;rows();put('feedback',r.skip?'该行不计入本次审计和明细合计。':'已恢复该行。')}
 if(act==='raw')put('feedback',r.ref+'　'+(r.raw||'手动补录'));
 if(act==='ref'){
 s.city=city();if(s.city==='未选'){put('feedback','请先选择上海或填写其他城市的名称。');$('city').focus();return}
 const pos=document.querySelector('.editgrid').scrollTop;
 pop('添加同一地区、同一工艺的参考价',`<form id="refs"><p>${e(s.city)}　 /　 ${e(r.name)}　 /　 元每${e(r.unit||'单位')}</p><div class="fields"><label>单价下沿<input type="number" min=".01" step=".01" name="low" required value="${e(r.low)}"></label><label>单价上沿<input type="number" min=".01" step=".01" name="high" required value="${e(r.high)}"></label><label class="all">书面来源及日期<input required maxlength="120" name="provider" value="${e(r.provider)}" placeholder="例如，同小区同工艺的另一份报价及日期"></label></div><p>只有一个价格时上下沿填相同值。请确认计量单位、工作内容和材料范围一致。</p><div class="actions"><button class="primary">应用到本行</button><button type="button" class="quiet" id="returnGrid">返回明细</button></div><p id="refErr"></p></form>`);
 const back=()=>{review(s);document.querySelector('.editgrid').scrollTop=pos};
 action('returnGrid',back);$('refs').onsubmit=ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(ev.target));if(+d.low>+d.high||!d.provider.trim())return put('refErr','请检查价格上下沿与来源。');Object.assign(r,{low:+d.low,high:+d.high,provider:d.provider,place:s.city});back()}
 }
 };
 action('addLine',()=>{s.rows.push({ref:'补录'+(s.rows.length+1),name:'',unit:'',qty:null,price:null,amount:null,note:'',raw:''});$('filterRow').value='';rows();const t=document.querySelector('.editgrid');t.scrollTop=t.scrollHeight});
 action('runAudit',()=>{
 const arr=s.rows.filter(r=>!r.skip);if(!arr.length||arr.some(r=>!r.name?.trim()))return put('feedback','请填写空白项目名称，或忽略该行。');
 if(arr.length>5000)return put('feedback','每次可审核 5,000 行，请分批核对。');
 if(city()==='未选'&&$('city').value==='其他城市')return put('feedback','请填写城市名称，或选择暂不定价。');
 if(st?.id===s.id){
  const old=new Map();
  const key=(x,list,city)=>JSON.stringify([x.cat,x.title,city,...[x.i,...x.links].map(j=>list[j])]);
  st.audit.issues.forEach((x,j)=>old.set(key(x,st.rows,st.city),[st.answers[j],st.supp?.[j]]));
  s.answers={};s.supp={};
  A.inspect(arr,city()).issues.forEach((x,j)=>{const v=old.get(key(x,arr,city()));if(v){if(v[0])s.answers[j]=v[0];if(v[1])s.supp[j]=v[1]}})
 }
 const altered=st?.id===s.id&&JSON.stringify(arr)!==JSON.stringify(st.rows);
 s.rows=arr;s.city=city();if(s.sample&&!Revision.allowedSample(s))s.sample=false;
 if(altered){s.revision=null;if(!s.deal.awaiting){s.deal.draft='';s.deal.stage=s.sample?0:4}}
 st=s;close();view()
 })
}

function leaveHint(){
 if(broken||account?.error)return '有改动未能保存，建议先从“我的进度”下载本单备份。';
 if(st&&paused)return '当前没有自动保存，请先下载本单备份。';
 if($('houseFrame').hasAttribute('src')||$('houseFrame').hasAttribute('srcdoc'))return '切换身份后，房屋核查中的临时内容会关闭，请先保留需要的记录。';
 if(!st&&pref)return '尚未关联报价的预算要求仅本次有效。';
 return account?'退出后回到访客页面，已保存的报价下次登录可见。':'请用原来的浏览器和文件登录。';
}
function mayLeave(){
 const room=$('houseFrame').hasAttribute('src')||$('houseFrame').hasAttribute('srcdoc');
 if(room||st&&(paused||broken||account?.error)||!st&&pref)return confirm(leaveHint()+' 确认切换身份吗？');
 return true;
}
return {flush,leaveHint,mayLeave,download:saveFile,notify:toast,
 stop(){stopped=true;lifecycle.abort();readNo++;aborter?.abort();clearTimeout(timer);clearTimeout(delay);st=null;draft=null;pref=null}
};
};
