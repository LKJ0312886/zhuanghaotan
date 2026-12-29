'use strict';
window.Deal=(()=>{
const m=auditQuote.money,e=escapeHtml,$=k=>document.getElementById(k);
const kinds=['先控增项','先谈总价','先保材料'],tones=['温和沟通','直接简洁','逐项书面确认'],limits=['不降材料规格','费用变化先问我','工期不能延长'];
const defaults=(demo=false)=>({budget:demo?210000:null,priority:kinds[0],tone:tones[0],limits:limits.slice(0,2),note:''});
function setup(pop,initial,next,label){
 const a=initial||defaults();
 const pills=(name,vs,selected,multi=false)=>vs.map(s=>`<label class="htChip"><input type="${multi?'checkbox':'radio'}" name="${name}" value="${s}" ${(multi?selected.includes(s):selected===s)?'checked':''}><span>${s}</span></label>`).join('');
 pop('预算和用料要求',`<form id="intentForm" class="htForm">
 <div class="htSecure"><b>仅你可见</b>　预算和私人备注不会写进询价消息。</div>
 <label>能接受的总价上限（元，可留空）<input type="number" id="htLimit" name="budget" step=".01" min="1" max="999999999" value="${a.budget??''}" placeholder="例如 210000"></label>
 <fieldset><legend>这次最想先解决什么？</legend>${pills('priority',kinds,a.priority)}</fieldset>
 <fieldset><legend>哪些不能改？可多选</legend>${pills('limits',limits,a.limits,true)}</fieldset>
 <fieldset><legend>沟通语气</legend>${pills('tone',tones,a.tone)}</fieldset>
 <label>留给自己的提醒（可选）<input name="note" maxlength="120" placeholder="例如，家里有老人，保留防滑砖" value="${e(a.note)}"></label>
 <small>这里只起草消息。遇到加价、换料或改工期，由你决定怎么回。</small>
 <button class="primary" id="htConfirm">${e(label)}　→</button></form>`);
 $('intentForm').onsubmit=ev=>{
   ev.preventDefault();const f=new FormData(ev.target);
   next({budget:Number(f.get('budget'))||null,priority:f.get('priority'),limits:f.getAll('limits'),tone:f.get('tone'),note:f.get('note').trim()})
 }
}
function newDeal(pref){return {pref,stage:0,messages:[],promises:[],draft:'',decisions:[],awaiting:false,notice:'',remote:''}}
function ordered(st,selected){
 const p=st.deal.pref.priority,rank=p===kinds[0]?['开口','重复','大额','漏项','单价','规格','算术']:p===kinds[1]?['重复','单价','大额','开口','算术','漏项','规格']:['规格','大额','漏项','开口','重复','单价','算术'];
 const issues=st.audit.issues,arr=[];
 if(selected)arr.push(selected);
 for(const cat of rank){
  const x=issues.find(x=>x.cat===cat&&!arr.includes(x)&&x.kind===(cat==='大额'?(p===kinds[2]?'cabinet':'window'):null))||issues.find(x=>x.cat===cat&&!arr.includes(x));
  if(x)arr.push(x);
 }
 return arr.slice(0,3)
}
function build(st,selected){
 const p=st.deal.pref,head=p.tone===tones[1]?'这几项请核对一下。':p.tone===tones[2]?'请在每一项下写明金额和包含的内容，改好后发我一份新报价。':'您好，我看了一遍报价，有几处想问问您。';
 const items=ordered(st,selected).map((x,i)=>{
   const r=st.rows[x.i],who=r.name+'，';
  let q=x.ask;
   if(x.cat==='开口')q=(x.base?'这笔 '+m(x.base)+' 是预估数吗？':'写的是按实结算。')+'最后按什么算，最多收多少？';
   if(x.cat==='重复')q=(x.links.length?'和“'+st.rows[x.links[0]].name+'”':'和另外一行')+'算的是同一个地方吗？如果是，麻烦把重复那笔去掉。';
   if(x.kind==='window')q=(r.amount?m(r.amount)+' 里':'原价里')+'有几扇窗可以打开？五金、玻璃和吊装还要另付钱吗？';
  if(x.kind==='cabinet')q='麻烦按房间列出柜体板材品牌、基材和五金型号，注明抽屉有没有额外费用。';
  if(x.cat==='重复'&&r.amount&&/批腻子/.test(r.name)&&x.links.some(k=>/含批腻子/.test(st.rows[k].note||'')))return (i+1)+'. 套餐里已经含了批腻子，'+r.name+'这笔 '+m(r.amount)+' 是另外哪个地方的？';
  return (i+1)+'. '+who+q;
 });
 const bound=p.limits.map(l=>l===limits[0]?'材料按原来的规格':l===limits[1]?'要加钱的地方先跟我确认':'工期按原定日期').join('，');
 return [head,...items,items.length?'':'请列明报价内包含和另付的项目，提供含税明细及工期。',bound?bound+'。':'请把确认的内容写进修订报价。'].filter(Boolean).join('\n')
}
function privateInfo(st,total=st.audit.total){
 const p=st.deal.pref;if(!p.budget)return '未设上限，可随时调整';
 const dif=Math.round((total-p.budget)*100)/100;
 return dif>0?'高出你的预算 '+m(dif):dif<0?'低于你的预算 '+m(-dif):'刚好达到你的预算上限'
}

// 只有销售答复时不建虚拟报价行，不把“全包”当成已经核实的单项上限。
function noList(text,choice='auto',price=''){
 const t=String(text||'').normalize('NFKC').replace(/\s/g,'');
 const deposit=/定金|订金|意向金|锁价金|诚意金|先交|先付|付完.*(?:清单|明细)/.test(t);
 const pack=/全包|都包|包干|一口价|无增项|全含|全包含/.test(t);
 const stop=/不让拍|不能拍|不给拍|不能带走|不让带走|不许拍|不给明细|不提供明细|不给清单/.test(t);
 const match=t.replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').match(/(?:^|[^\d.])(\d+(?:\.\d{1,2})?)(万|千)?(?:元|块)?(?:是|做|就|的|都|全部|可以|包)?(?:全包|包干|一口价|无增项|全含)/);
 const total=match?+match[1]*(match[2]==='万'?10000:match[2]==='千'?1000:1):null;
 const raw=String(price||'').normalize('NFKC').trim();
 const entered=/^(?:\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.\d{1,2})?$/.test(raw)?+raw.replace(/,/g,''):null;
 const invalid=!!raw&&!(entered>0&&entered<1e9);
 const amount=entered>0&&!invalid?entered:null;
 const scenario=choice==='auto'?(deposit?'pay':pack?'pack':stop?'paper':'total'):choice;
 const label=amount?'您写的总价是 '+m(amount)+'。':'';
 const detail='麻烦发一份能留存的报价，列明项目、数量、单价、材料和另收费的部分。';
 let note,draft;
 if(scenario==='pay'){
  note='先弄清楚这笔钱的用途、抵扣方式和退款条件。催付信息不能说明施工范围。';
  draft='我想先核对明细再决定是否付款。'+detail+'这笔钱抵哪一项？什么情况下能退、多久退？请一并写下来。'
 }else if(scenario==='pack'){
  const quoted=amount||((total>0&&total<1e9&&!/[?？]|可能|预计|不全包|不是|如果|假如|[到至~～\-]|不含|另计/.test(t))?total:null);
  note='“全包”没说清水电怎么算。先核对哪些费用另收，不把整套房的总价记成水电上限。';
  draft=(quoted?'想跟您确认一下，'+m(quoted)+' 是含税总价吗？':'请写清含税总价。')+'水电、开槽和清运都算在里面吗？水电如果按实结算，请写清计价方式和最高金额。'+detail
 }else if(scenario==='paper'){
  note='纸单无法带走时，先请对方在微信或纸上写清改动。没有明细，无法判断具体哪项变了。';
  draft=label+'不方便发整张报价的话，能把改过的项目、原价和新价逐条写给我吗？哪些材料换了、哪些费用另收，也请一并标明。我核对后再确认。'
 }else{
  note='总价只说明一共收多少。要核对涨价、减项和口头约定，还需要分项明细。';
  draft=label+detail+'这次改了哪几项？麻烦把原价和新价并排列出来，水电的含税上限也请写上。'
 }
 if(deposit&&scenario!=='pay')draft+='请先写清付款用途、抵扣和退款条件，我核对完再决定是否付款。';
 return {scenario,note,draft,invalid,amount}
}
function quickAsk(pop,st=null){
 const ref=st?.declaredTotal;
 const topics=(st?.deal?.promises||[]).map(p=>String(p.subject||'').trim()).filter(Boolean);
 const names=[...new Set(topics)].slice(0,8);
 pop('没有明细，先问什么？','<div class="gapTools"><label>眼下的情况<select id="gapChoice"><option value="auto">根据销售原话整理</option><option value="total">只给了总价</option><option value="paper">纸单不能带走或只改了总数</option><option value="pay">要先交钱才给明细</option><option value="pack">对方说全包</option></select></label><label>销售原话（选填）<textarea id="gapQuote" rows="2" maxlength="1600" placeholder="如：13 万是全包，或者先交定金再给明细"></textarea></label><label>新总价（元，可留空）<span class="htTotal"><input id="gapNumber" inputmode="decimal" maxlength="18" placeholder="例如 208378"><small id="gapDiff"></small></span></label><p id="gapHint" role="status" class="gapNotice"></p><label>发给施工方的话，可修改<textarea id="gapReply" rows="5" maxlength="4000"></textarea></label><div class="gapBottom"><button class="primary" type="button" id="gapCopy">复制追问</button><button class="link" type="button" id="gapReset">重新整理</button><small id="gapState" role="status">仅本次查看，不写入报价。</small></div></div>');
 const reply=$('gapReply'),state=$('gapState');
 let edited=false;
 reply.oninput=()=>{edited=true};
 function update(){
  const r=noList($('gapQuote').value,$('gapChoice').value,$('gapNumber').value);
  const diff=Number.isFinite(ref)&&r.amount!=null?Math.round((r.amount-ref)*100)/100:null;
  $('gapDiff').textContent=r.invalid?'请按元填写正数':diff==null?'':diff===0?'与原单总价相同':(diff<0?'比原单少 ':'比原单多 ')+m(Math.abs(diff));
  $('gapHint').textContent=r.note;
  $('gapCopy').disabled=r.invalid;
  if(edited){state.textContent='保留了手改内容。点“重新整理”可换成新草稿。';return}
  reply.value=r.draft+(names.length?' 还请逐项说明'+names.join('、')+'这几项改在哪里。':'');
  state.textContent='仅本次查看，不写入报价。'
 }
 for(const id of ['gapChoice','gapQuote','gapNumber'])$(id).oninput=update;
 $('gapReset').onclick=()=>{edited=false;update()};
 $('gapCopy').onclick=async()=>{
  if(!reply.value.trim()){state.textContent='请先填写要问的内容。';reply.focus();return}
  try{await navigator.clipboard.writeText(reply.value);state.textContent='已复制，请核对后自行发送。'}
  catch{reply.focus();reply.select();state.textContent='文字已选中，请手动复制。'}
 };
 update()
}
function inspect(text){
 // 逐句排除已经明确不涨价的升级；同一条消息里真正的另收费仍须业主决定。
 const t=text.split(/([，,。；;!！\n])/).map(part=>{
  const s=part.replace(/(?:不再|无需|不用|不必|不会|不)(?:再|要)?(?:额外|另行|另外|另)?(?:加钱|加价|收费|计费|涨价|加收|补差价|收钱)/g,'免费');
  return /免费|无偿|赠送|原价不变|价格不变/.test(s)&&!/加[钱价收]|补差|另[计付收加算]|要加|需加|涨价|降级|换成便宜|[?？]|不免费|不保证/.test(s)
   ?s.replace(/升级|换成|改成|额外赠送|额外送/g,''):s
 }).join('').normalize('NFKC').replace(/(\d)[,，](?=\d{3}(?:\D|$))/g,'$1').replace(/(?:不再|无需|不用|不必|不会|不)(?:再|要)?(?:另行|另外|额外|另)(?:计费|收费|加收|支付|收取|收|付|计|算|加)(?!入)/g,'');
 const hits=[];
 if(/尾款|订金|签合同|付钱|打款|订货|确认下单|先交|预交|首付|加[价钱收]|补[差款]|另[付加计算收]|上浮|升级|多[付收]|费用增加|增项|额外|贵了|涨价|增加.{0,8}元|加\s*\d|预付|定金|订金|转账|付款/.test(t))hits.push('费用或付款');
 if(/换一下|换个|换款|换种|改用|调整用料|换掉|降[标级配]|改成|更换|替换|换[成料用板玻门砖窗木线漆品]|同等|同档|平替|升级|型号变动/.test(t))hits.push('材料或方案');
 if(/延[期后长]|顺延|推迟|晚交|工期调整/.test(t))hits.push('工期');
 if(/签[约字署单]|同意|授权|现在定|先定/.test(t))hits.push('签约或授权');
 const n=t.match(/(?:加价|加收|补差价?|另[付加收]|多[付收]|增加|加)\s*(?:人民币|¥|￥)?\s*(\d+(?:\.\d+)?)\s*(万|千)?\s*(元|块)?/);
 const amount=n&&!/^\s*(?:[%％㎡/每扇套米个张天]|平方)/.test(t.slice(n.index+n[0].length))&&!/(?:不|无需|无需再|不用|不再|免|不另|不需要|没有|无需另|不会再|不用再|不会|无需额外)$/.test(t.slice(0,n.index))&&!/(?:每米|每扇|每个|每平方|单价|每套)/.test(t)?(+n[1])*(n[2]==='万'?10000:n[2]==='千'?1000:1):0;
 if(amount&&!hits.length)hits.push('费用变化');
 return {hits,amount:amount>0&&amount<1e9?amount:null};
}
function replyAdvice(text,analysis){
 if(analysis.hits.length)return '对方提到了'+analysis.hits.join('、')+'。先把原方案和变化后的总价、材料、工期并排列清。单独一条消息不能证明这些都已写入报价。';
 if(/包含|都包|放心|标配|正常|没问题|公司大|质保/.test(text))return '对方作了概括性说明。需要再核对哪些数量、材料和费用真正写进报价。';
 return '先核对项目和金额。没识别到的内容，可以点“＋ 记一条”补上。'
}
function recommend(st){
 const d=st.deal,p=d.pref,a=d.analysis;
 if(!d.awaiting||!a)return '';
 if(a.hits.includes('签约或授权')||/定金|订金|转账|先付款/.test(d.last))return '建议先要明细。等待正式报价和变更条款写清，再决定是否签字或付款。';
 if(st.partial||st.audit.unknown||st.declaredTotal!=null&&Math.abs(st.declaredTotal-st.audit.total)>.02)return '建议先要明细。原报价有金额或页数待核，目前不能确定是否超预算。';
 if(a.amount&&p.budget&&st.audit.total+a.amount>p.budget)return '加上这笔就超预算了。可以先保留原配置，问清原价里包括哪些配件。';
 if(p.limits.includes(limits[2])&&a.hits.includes('工期'))return '你要求工期不延长。建议保留原交付日期，请对方给出新的施工安排。';
 if(p.limits.includes(limits[0])&&a.hits.includes('材料或方案'))return '你要求保留材料规格。建议先看原型号与新型号的书面对照，再考虑变更。';
 if(p.priority===kinds[1])return '你最在意总价。建议让对方列明修改前后的含税总额和每项价差。';
 return '建议先要明细。请对方写清原价包含什么，哪些是可选费用，再决定。'
}
const ask=(p)=>'谢谢，麻烦把刚才说的具体项目、数量、收费上限和不另收费的范围写进新报价，改动的地方请标出来。'+(p.limits.includes(limits[0])?'原有材料规格请保留。':'');
const choices=['保留原方案','先要明细','可以考虑，先看新版'];
function decide(st,n){
 const d=st.deal;d.decisions.push(choices[n]);d.awaiting=false;d.stage=d.stage===1?2:d.stage;d.needs=false;
 const limit=Assist.capWarning(d.last);
 d.draft=[/五金/.test(d.last||'')?'五金先不升级，还是按原价。麻烦把柜子用的板材、铰链和滑轨写在报价里，哪些要另付也标一下。':'还是按原来的方案吧，费用和材料先别动。麻烦把说好的几项写进新报价。','能把两套方案都发我吗？我想看看具体换了什么、多少钱，会不会影响工期。先按原方案留着。','我想先看看换过以后的总价和明细。等我看完再定，先别下单。'][n];
 if(n===1&&noList(d.last).scenario==='pay')d.draft=noList(d.last).draft;
 if(limit)d.draft+=' 水电提到“'+limit+'”，请单列这部分的价格，并写明算上它以后含税最多收多少。';
 if(n===0&&d.pref.limits.includes(limits[2]))d.draft+='工期请按原约定执行。';
 d.notice='回复可以直接改，复制后自己发给对方。'
}
function receive(st,text){
 const d=st.deal;d.messages.push({by:'施工方',text});d.last=text;d.inbox='';d.pending=Assist.extract(text,st.rows).filter(v=>!d.promises.some(p=>Assist.same(p,v)));d.analysis=inspect(text);d.awaiting=d.analysis.hits.length>0;d.needs=true;
 const limit=Assist.capWarning(text),gap=noList(text);
 const simple=!limit&&!d.pending.length&&!d.awaiting&&['pack','paper'].includes(gap.scenario);
 d.notice=d.pending.some(p=>p.kind==='benefit')&&!d.awaiting?'请核对赠送范围、数量和规格。升级即使免费，也要确认是否接受新方案。':simple?gap.note:limit?'对方还提到“'+limit+'”。先确认这笔费用算不算在上限里，暂不把水电封顶记作谈妥的条件。':replyAdvice(text,d.analysis);
 d.draft=d.awaiting?'':simple?gap.draft:limit?'水电这项还提到“'+limit+'”。这笔怎么计费？麻烦把所有费用算在一起，写清含税最多收多少。':ask(d.pref)
}
function start(st,selected){const d=st.deal;if(d.awaiting)return;d.draft=build(st,selected);if(d.pending?.length)return;d.notice='预算和私人备注不会放进下面的消息里。';d.last='';d.analysis=null;d.needs=false}
function demo(st){
 const d=st.deal;if(!Revision.allowedSample(st)||d.awaiting)return;
 if(!d.stage){
  d.messages.push({by:'我的草稿',text:d.draft||build(st)});
   d.messages.push({by:'施工方',text:'客厅腻子那笔可以去掉。窗户我们按标配做，都包在里面了。'});
   d.messages.push({by:'业主追问',text:'标配有几扇能打开？还有水电最多收多少，衣柜用什么板子，能一起写进报价吗？'});
  receive(st,'客厅腻子那笔可以减 3,840 元。还有个建议，柜体五金升级只要再加 2,000 元，要不要一起换？');d.stage=1;
 }else if(d.stage===2){
  d.messages.push({by:'我的草稿',text:d.draft});
   const msg='取消单列腻子 3,840 元，封窗原价含 4 扇开启扇，水电含税封顶 6,300 元，主卧衣柜补齐板材品牌、基材和五金。';
   receive(st,msg);d.stage=3;d.reviewChosen=true;
   d.notice='对照上面的回复，勾选需要在改价单里核对的内容。';d.draft='麻烦把改好的完整报价发我一份。';
 }
}
function manualPromise(st,{pop,close,redraw}){
 const d=st.deal;
 pop('确认一条施工方承诺',`<form id="htPromise" class="htForm"><label>对应的原报价项目<select name="item">${st.rows.map((r,i)=>'<option value="'+i+'">'+e(r.ref+' '+r.name)+'</option>').join('')}</select></label><label>承诺类型<select name="kind"><option value="custom">其他书面承诺，人工对照</option><option value="cap">结算封顶（元）</option><option value="remove">取消单列费（元）</option><option value="window">原价包含开启扇（扇）</option><option value="cabinet">柜体品牌、基材和五金</option></select></label><label>约定数字（封顶、取消或开启扇时填写）<input name="amount" type="number" min="0" step=".01" max="999999999"></label><label>对方明确承诺的内容<textarea name="text" rows="3" maxlength="600" required>${e((d.last||'').slice(0,600))}</textarea></label><small>请只保留对应这一项的原话。加入清单不代表已写入合同。</small><p id="prErr"></p><button class="primary">确认并加入复审清单</button></form>`);
 $('htPromise').onsubmit=ev=>{ev.preventDefault();const f=new FormData(ev.target),kind=f.get('kind'),num=f.get('amount'),text=f.get('text').trim();
 if(!text||(['cap','remove','window'].includes(kind)&&num==='')||(kind==='window'&&!Number.isInteger(+num)))return $('prErr').textContent='请核对承诺原文和对应数字。';
 const r=st.rows[+f.get('item')];d.promises.push({subject:r.name,text,kind,amount:num===''?undefined:+num,source:d.last||text});close();redraw()}
}
function card(p){return '<div class="htPromise"><b>'+e(p.subject)+'</b><span>'+e(p.text)+'</span></div>'}
function render(root,st,api){
 const d=st.deal,p=d.pref,example=Revision.allowedSample(st),a=d.analysis,extra=a?.amount,can=example&&d.stage<3,redraw=()=>render(root,st,api),on=(k,f)=>{if($(k))$(k).onclick=f};
 if(!d.draft&&!d.awaiting&&!d.last)start(st);
 const last=d.last||'',question=d.awaiting;
 const limitMessage=question&&Assist.capWarning(last);
 const subtitle=limitMessage?'这笔费用算在封顶价里吗？':question?(a.amount?'这笔 '+m(a.amount)+' 要加吗？':'对方想改方案，怎么回？'):d.pending?.length?'哪些话要在新报价里核对？':d.stage===3?'等报价改好，再核对这几项':d.stage===2?'回复施工方':d.last?'收到的回复':'准备发给施工方的消息';
 root.innerHTML=`<div class="htGrid"><div class="htWork">
 <div class="row"><div class="htKicker">${example?'模拟对话':'消息草稿'}</div><small>${d.messages.length?'已整理 '+d.messages.length+' 条消息':'草稿待确认'}</small></div>
 <h2>${subtitle}</h2>
 ${last?'<div class="htBubble"><b>施工方'+(example&&d.stage!==4?' · 示例回复':' · 你录入的回复')+'</b><p>'+e(last)+'</p></div>':''}
 ${question?`<div class="htPause"><b>涉及${e(a.hits.join(' / '))}</b><p>${e(limitMessage?d.notice:recommend(st))}</p>${extra?'<h3>若另加 '+m(extra)+'，按原报价试算为 '+m(st.audit.total+extra)+'</h3><p>'+e(privateInfo(st,st.audit.total+extra))+'。这里只算这次加价，还没扣对方答应免掉的费用。</p>':''}<div class="actions">${choices.map((s,i)=>'<button class="'+(i?'quiet':'primary')+'" id="htD'+i+'">'+s+'</button>').join('')}</div></div>`:
 `${Assist.candidates(st)}<p class="htHint">${e(d.notice)}</p>
 ${d.stage===3?'<div class="htMini">'+d.promises.map(card).join('')+'</div>':''}
 <label class="htDraftLabel">消息内容<textarea id="htDraft" rows="${d.stage===3?2:d.stage===2?3:7}" maxlength="4000">${e(d.draft)}</textarea></label>
 <div class="actions"><button class="${example?'quiet':'primary'}" id="htCopy">复制草稿</button>
 ${can?'<button id="htSim" class="primary">'+(d.stage===0?'看销售怎么回 →':'看销售的第二次回复 →')+'</button>':''}
 ${example&&[3,4].includes(d.stage)&&!d.pending?.length?'<button class="primary" id="htReview">打开改好的样单 →</button>':''}
 <button class="link" id="htRedo">重新起草</button></div>`}
 ${d.messages.length?'<details class="htLog" '+(question&&example?'open':'')+'><summary>查看沟通过程 · '+d.messages.length+' 条</summary>'+d.messages.map(v=>'<div><b>'+e(v.by)+'</b><p>'+e(v.text)+'</p></div>').join('')+'</details>':''}
 </div><aside class="htSide">
 <div class="htBlock"><div class="row"><b>我的预算</b><button class="link" id="htChange">修改</button></div><div class="htBudget">${p.budget?m(p.budget):'暂不设限'} <small>仅自己可见</small></div>
 <p>${e(privateInfo(st))}</p><div class="htPills">${[p.priority,p.tone,...p.limits].map(x=>'<span>'+e(x)+'</span>').join('')}</div>
 ${p.note?'<p>自己留意　'+e(p.note)+'</p>':''}
 ${d.decisions.length?'<p>最近决定　'+e(d.decisions.at(-1))+'</p>':''}</div>
 <div class="htBlock"><h3>${'粘贴微信回复'}</h3><textarea id="htAnswer" rows="4" maxlength="2000" placeholder="长按语音转文字，多条回复可一起粘贴。例，水电封顶 6300 元，封窗原价含 4 扇开启扇。" ${question?'disabled':''}>${e(d.inbox||'')}</textarea>
 <div class="actions"><button class="primary" id="htRead" ${question||d.pending?.length?'disabled':''}>整理回复</button><button class="link" id="htReply">怎么回</button></div><p id="htMsg" role="status">${question?'先选好这笔费用怎么处理。':d.pending?.length?'先确认这批内容，或选择暂不记录。':'勾选后才会记到这份报价里。'}</p></div>
 <div class="htBlock"><div class="row"><b>待核承诺 · ${d.promises.length}</b><button id="htAdd" class="link">＋ 记一条</button></div>${d.promises.length?'<details><summary>查看已记内容</summary>'+d.promises.map(card).join('')+'</details>':'<p>把对方承诺的金额和范围记下来，收到新报价再核对。</p>'}<button id="htToRev" class="htText">上传新版报价 →</button></div>
 </aside></div>`;
 const ext=document.createElement('details');ext.id='otherForm';ext.className='htLog';ext.innerHTML='<summary>其他方式 · 施工方填写询价单</summary><div></div>';root.querySelector('.htSide').append(ext);Exchange.mount(ext.querySelector('div'),st,{...api,redraw});
 Assist.bind(st,redraw);$('htAnswer').oninput=ev=>d.inbox=ev.target.value;api.save?.();
 if($('htDraft'))$('htDraft').oninput=ev=>d.draft=ev.target.value;
 on('htCopy',()=>api.copy(d.draft));on('htRedo',()=>{start(st);redraw()});on('htSim',()=>{demo(st);redraw()});
 for(let n=0;n<3;n++)on('htD'+n,()=>{decide(st,n);redraw();if(window.innerWidth<=820)root.scrollIntoView({block:'start'})});
 on('htChange',api.change);on('htToRev',()=>api.tab('revTab'));
 on('htReview',()=>{if(!st.revision||st.revision.demo)st.revision=Revision.sample();api.tab('revTab')});
 on('htRead',()=>{const msg=$('htAnswer').value.trim();if(!msg)return $('htMsg').textContent='请先粘贴一条施工方原话。';
 if(example){d.stage=4;d.reviewChosen=true;d.promises=d.promises.filter(p=>!p.demo);if(st.revision?.demo)st.revision=null}
 if(d.draft)d.messages.push({by:'上轮草稿 · 发送情况未确认',text:d.draft});receive(st,msg);redraw();if(window.innerWidth<=820)root.scrollIntoView({block:'start'})});
 on('htAdd',()=>manualPromise(st,{...api,redraw}));on('htReply',()=>suggest(st,api,redraw));
}
function suggest(st,api,redraw){
 const {pop,close}=api,d=st.deal,raw=$('htAnswer')?.value.trim()||d.last||'';
 const analysis=inspect(raw),personal=d.pref;
 const pending=raw?Assist.extract(raw,st.rows):[];
 const limit=Assist.capWarning(raw);
 const first=ordered(st)[0];
 let note='',draft='';
 if(!raw){
   note=first?'先谈「'+st.rows[first.i].name+'」。按你的意向，先把容易增加费用的条件问清楚。':'请施工方列明总价、包含的项目和可能另外收费的项目。';
   draft=d.draft||build(st)
 }else if(limit){
   note='回复里还写着“'+limit+'”。水电的封顶金额可能只管其中一部分。';
   draft='水电提到“'+limit+'”，这笔费用怎么算？能把单价和数量列出来，写清全部算上后含税最多收多少吗？我核对完再确认。'
 }else if(analysis.hits.length){
   const preview={...st,deal:{...d,awaiting:true,last:raw,analysis}};
   note=recommend(preview);
   if(d.last===raw&&!d.awaiting&&d.decisions.length&&d.draft)draft=d.draft;
   else if(analysis.hits.includes('签约或授权')||/付款|定金|转账|订金/.test(raw))
     draft='我先核对完整报价和付款条件，请把收费项目、退款条件和对应的合同条款发过来。我核对后再回复。';
   else if(analysis.hits.includes('工期'))
     draft='请把原交付日期、新交付日期和变化原因列清楚。涉及加价或换料的部分也请单列，我确认前先按原约定安排。';
   else draft='麻烦把原方案和新方案放在一起，列出品牌、型号、含税总价和差价。请保留原方案，等我确认后再改。'
 }else if(['pack','paper'].includes(noList(raw).scenario)&&!pending.length){
   const gap=noList(raw);note=gap.note;draft=gap.draft
 }else if(pending.length){
   note='这段话里有 '+pending.length+' 项具体内容可以追问。请先核对数字，再请对方把这些条件写进新版。';
   draft='麻烦把下面几项逐条写进新版报价，并标明对应行号。\n'+pending.map((v,i)=>(i+1)+'. '+v.text).join('\n')+'\n其他项目如有变化，也请标出修改前后的金额。'
 }else if(/含|送|标配|放心|质保/.test(raw)){
   note='对方说已经包含，最好请对方写清数量和收费范围。';
   draft='谢谢，麻烦把原价包含的数量、型号和安装范围写进报价。超过这些数量怎么收费？请把单价也列出来。'
 }else {note=replyAdvice(raw,analysis);draft=ask(personal)}
 const service=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&!!window.htNonce;
 pop('这句可以怎么回',`<p>${e(note)}</p><label class="htDraftLabel">给施工方的回复 · 可以修改<textarea id="htReplyText" rows="6" maxlength="4000">${e(draft)}</textarea></label>
 <div class="actions"><button id="copyReply" class="primary">复制回复</button>${!d.awaiting?'<button class="quiet" id="keepReply">放入草稿</button>':''}${service?'<button class="link" id="onlineAdvice">更多建议</button>':''}</div><small>请确认金额和用料后再发送。</small>`);
 $('copyReply').onclick=()=>{const s=$('htReplyText').value.trim();if(s){close();api.copy(s)}};
 if($('keepReply'))$('keepReply').onclick=()=>{const s=$('htReplyText').value.trim();if(s){d.draft=s;close();redraw()}};
 if(service)$('onlineAdvice').onclick=()=>online(st,api,redraw)
}
function online(st,{pop,close},redraw){
 const d=st.deal,p=d.pref;
 if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||!window.htNonce)return;
 const preview=['谈判重点　'+p.priority,'沟通语气　'+p.tone,'业主要求　'+p.limits.join('、'),...ordered(st).map(x=>st.rows[x.i].name+'　'+x.ask),'销售原话　'+($('htAnswer')?.value.trim()||d.last||'暂无')].join('\n');
 pop('确认要提交的文字',`<p>确认后，以下文字将交由第三方服务商米醋处理，可能产生服务费。请先去掉姓名、地址和电话。预算底线和私人备注不会自动填入。不会向施工方发送。</p><textarea rows="10" id="htPreview" maxlength="6500">${e(preview)}</textarea><div class="actions"><button id="htRequest" class="primary">同意并分析这段文字</button></div><p id="htRemoteStatus" role="status"></p>`);
 const btn=$('htRequest'),status=$('htRemoteStatus');
 btn.onclick=async()=>{
  btn.disabled=true;status.textContent='正在生成建议…';
  try{
   const res=await fetch('/advice',{method:'POST',headers:{'Content-Type':'application/json','X-HT-Token':window.htNonce},body:JSON.stringify({text:$('htPreview').value}),signal:AbortSignal.timeout(47000)});
   const data=await res.json();if(!res.ok||!data.advice)throw Error(data.error||'暂时无法获取建议');
   if(!btn.isConnected||!$('modal').open)return;d.messages.push({by:'沟通建议 · 仅供业主查看',text:data.advice});
   pop('给你的建议，尚未发送',`<textarea id="advisorCopy" rows="10" readonly>${e(data.advice)}</textarea><p>建议已写入沟通记录。金额与变更仍由你确认。</p><button class="primary" id="htBack">返回沟通</button> <button class="quiet" id="advisorPick">选中建议</button>`);$('advisorPick').onclick=()=>$('advisorCopy').select();$('htBack').onclick=close;redraw()
  }catch(err){status.textContent=(err.name==='TimeoutError'?'获取建议超时。':err.message)+' 仍可使用本地沟通建议。';btn.disabled=false}
 }
}
return {noList,quickAsk,setup,defaults,newDeal,start,render,ordered,build,privateInfo,inspect,receive,decide,demo}
})();


