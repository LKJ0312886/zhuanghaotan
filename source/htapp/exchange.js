'use strict';
window.Exchange=(()=>{
const e=escapeHtml,$=k=>document.getElementById(k),m=auditQuote.money;
const types=['已含在原价','需另加费用','建议调整材料或工期','需要补充信息'];
function download(text,name,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12000)
}
function form(ticket){
 const rows=ticket.rows.map((x,i)=>`<fieldset><legend>${i+1}　${e(x.subject)}</legend><p>${e(x.question)}</p>
 <label>本项意见<select required name="choice${i}"><option value="">请选择</option>${types.map(v=>'<option>'+v+'</option>').join('')}</select></label>
 <label data-fee hidden>另加金额（元，只填本项额外收取的总金额）<input type="number" step=".01" min=".01" max="99999999" name="fee${i}"></label>
 <label>补充说明<textarea required name="reply${i}" rows="3" maxlength="700" placeholder="请注明材料、数量、施工范围、是否含税、是否另收费等"></textarea></label></fieldset>`).join('');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>装好谈 · 施工方回单</title><style>*{box-sizing:border-box}body{max-width:760px;margin:26px auto;padding:0 18px;color:#1b3d32;background:#f5f4ef;font:16px/1.65 "Microsoft YaHei",sans-serif}label,input,select,textarea{display:block;width:100%;font:inherit}h1{font-size:27px;margin:12px 0}fieldset{padding:16px 22px;background:white;border:1px solid #ccd8cd;border-radius:12px;margin:24px 0;min-width:0}p{white-space:pre-wrap;overflow-wrap:anywhere}label{font-size:14px;margin-top:12px}legend{font-size:18px;font-weight:bold;background:#e7efe5;border-radius:7px;padding:6px 12px;max-width:100%;overflow-wrap:anywhere}input,select,textarea{font-size:16px;border-radius:6px;border:1px solid #bdc7bc;padding:8px;margin-top:5px;background:white;color:inherit}button{font:inherit;background:#194938;color:white;padding:11px 20px;border:none;border-radius:8px;cursor:pointer}[hidden]{display:none}small{color:#7c4c2f}@media print{button{display:none}fieldset{break-inside:avoid}}</style></head>
 <body><small>装好谈　/　询价单 ${e(ticket.id)}</small><h1>麻烦帮我确认这 ${ticket.rows.length} 项</h1><p>请逐项填写。只有原报价外新增的收费才填入另加金额，不要重复计算。此回单用于询价，最终以双方确认的报价及合同为准。</p>
 <form>${rows}<button>保存回单给业主</button><p id="status">不联网。填好后将下载的 JSON 回单发还业主。</p></form>
 <script>
 const f=document.querySelector('form'),fields=Array.from(f.querySelectorAll('fieldset'));
 const update=()=>fields.forEach(el=>{const active=el.querySelector('select').selectedIndex===2;el.querySelector('[data-fee]').hidden=!active;el.querySelector('input').required=active});f.onchange=update;update();
 f.onsubmit=ev=>{ev.preventDefault();
 const answers=fields.map(el=>{const select=el.querySelector('select');return {type:select.value,fee:select.selectedIndex===2?el.querySelector('input').valueAsNumber:0,reply:el.querySelector('textarea').value.trim()}});
 if(answers.some(x=>!x.reply))return document.getElementById('status').textContent='请补齐说明。';
 const data={format:"HT-RETURN1",id:${JSON.stringify(ticket.id)},answers};
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));a.download="装好谈-施工方回单-"+data.id+".json";a.click();document.getElementById('status').textContent="回单已生成，请把下载的文件交还业主。";setTimeout(()=>URL.revokeObjectURL(a.href),10000)};
 <\/script></body></html>`
}
function prepare(st,{pop,close,redraw}){
 const selected=Deal.ordered(st);const issues=[...new Set([...selected,...st.audit.issues])].filter(x=>st.paid||st.audit.issues.find(t=>t.cat===x.cat)===x).slice(0,60);
 const rows=issues.map(x=>({subject:st.rows[x.i].name,question:x.ask}));
 if(!rows.length)rows.push({subject:'报价全单',question:'请核对含税总额，列明包含范围及所有可能需要另付的项目。'});
 pop('预览施工方将看到的内容',`<form id="htOutgoing"><p>只转交勾选的项目名和问题。预算、私人提醒、原报价、聊天记录均不会附上。对方可在浏览器填写后把回单交给你。</p>
 <div class="outRows">${rows.map((x,i)=>`<section><label><input type="checkbox" value="${i}" ${i<3?'checked':''}>${e(x.subject)}</label><textarea maxlength="400" rows="2" aria-label="询价内容">${e(x.question)}</textarea></section>`).join('')}</div>
 <p id="outWarn">一次最多 12 项。请先去掉不希望对方看到的信息。</p><button class="primary">生成可转交的询价单</button></form>`,true);
 $('htOutgoing').onsubmit=ev=>{ev.preventDefault();
 const picked=[...ev.target.querySelectorAll('input:checked')].map(n=>({subject:rows[+n.value].subject,question:n.closest('section').querySelector('textarea').value.trim()}));
 if(!picked.length||picked.length>12||picked.some(x=>!x.question))return $('outWarn').textContent='请选中 1～12 项，并填写每条问题。';
 const id='HTQ-'+Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 const ticket={id,rows:picked};(st.deal.tickets??=[]).push(ticket);
 download(form(ticket),'装好谈-询价单-'+id+'.html','text/html;charset=utf-8');close();redraw()
 }
}
function interpret(d,v){
 if(!v||v.format!=='HT-RETURN1'||!Array.isArray(v.answers)||!/^HTQ-[0-9A-F]{10}$/.test(v.id))throw Error('请导入施工方填写并导出的 JSON 回单。');
 const t=d.tickets?.find(x=>x.id===v.id);if(!t)throw Error('这张回单与本次沟通不匹配。请先读取发出询价单时保存的私人进度。');
 if(t.received)throw Error('本张询价单已登记，请勿重复导入。');
 if(v.answers.length!==t.rows.length)throw Error('回单条数与问题数不同，请核对完整文件。');
 const items=v.answers.map((ans,i)=>{
  if(!ans||typeof ans.reply!=='string'||!ans.reply.trim()||ans.reply.length>700||!types.includes(ans.type)||!Number.isFinite(ans.fee)||ans.fee>99999999||(ans.type===types[1]?ans.fee<=0:ans.fee!==0))throw Error('第 '+(i+1)+' 项请核实回复和金额。');
  return {...t.rows[i],reply:ans.reply.trim(),type:ans.type,fee:ans.fee,act:ans.type!==types[0]||Deal.inspect(ans.reply).hits.length>0}
 });
 return {t,items:items.sort((a,b)=>Number(b.act)-Number(a.act)),sum:Math.round(items.reduce((s,x)=>s+x.fee,0)*100)/100}
}
async function read(st,file,{pop,close,redraw}){
 if(!file)return;
 try{
 if(file.size>200000)throw Error('请核对文件，回单应小于 200 KB。');
 const d=st.deal,{t,items,sum}=interpret(d,JSON.parse(await file.text()));
 const need=items.filter(x=>x.act);const note=items.map(x=>x.subject+' · '+x.type+(x.fee?' '+m(x.fee):'')+'。'+x.reply).join('\n');
 pop('先看需要你决定的 '+need.length+' 项',`<p>另付提案合计 ${m(sum)}。尚未采纳，未写入原报价。请核实各项是否重叠。</p>
 <form id="htIncoming"><div class="outRows">${items.map((x,i)=>`<section><b>${e(x.subject)}　${e(x.type)}　${x.fee?m(x.fee):''}</b><p>${e(x.reply)}</p><label><input type="checkbox" value="${i}">把这条原话记入待核承诺</label></section>`).join('')}</div><p>勾选仅用于对照后续改价单，不代表同意变更。</p><button class="primary">记录回单，准备下一轮</button></form>`,true);
 $('htIncoming').onsubmit=ev=>{ev.preventDefault();
 if(t.received||d.awaiting)return;
 for(const c of ev.target.querySelectorAll('input:checked')){const x=items[+c.value];d.promises.push({subject:x.subject,text:x.type+(x.fee?' '+m(x.fee):'')+'。'+x.reply,kind:'custom',source:t.id})}
 t.received=true;d.stage=4;const pending=d.pending||[];Deal.receive(st,note);d.pending=pending;
 if(need.length){d.awaiting=true;d.analysis={hits:['回单中有 '+need.length+' 项需要决定'],amount:sum||null};d.notice='回单已整理，需讨论的项目排在前面。追加费只是施工方提议，请核实范围，确认后再改报价。';d.draft=''}
 close();redraw()}
 }catch(err){pop('回单暂时无法导入','<p>'+e(err instanceof SyntaxError?'请选择本单对应的 JSON 回单。':err.message)+'</p>')}
}
function mount(root,st,api){
 const d=st.deal;root.innerHTML=`<div class="htBlock"><h3>交给施工方一次填清</h3><p>生成一份只含问题的回单。由你转交，对方填写后发还。${d.tickets?.length?'已生成 '+d.tickets.length+' 份，待收 '+d.tickets.filter(x=>!x.received).length+' 份。':''}</p><div class="actions"><button id="htOut" class="quiet">预览询价单</button><button id="htIn" class="link" ${d.awaiting?'disabled':''}>导入回单</button><input hidden type="file" accept=".json" id="htInFile"></div><small>${d.awaiting?'请先处理本轮决定。':'转交前请保存私人进度，勿将进度文件发给商家。'}</small></div>`;
 $('htOut').onclick=()=>prepare(st,api);$('htIn').onclick=()=>$('htInFile').click();$('htInFile').onchange=ev=>{const file=ev.target.files[0];ev.target.value='';read(st,file,api)}
}
return {mount,interpret}
})();

