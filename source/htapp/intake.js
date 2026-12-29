'use strict';
window.Intake=(()=>{
 const images=new WeakMap();
 const e=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const isPhoto=f=>/\.(?:jpg|jpeg|png|webp|bmp)$/i.test(f.name);
 const money=n=>Number.isFinite(n)?'¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2}):'未读出';
 const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.021;
 const product=r=>Number.isFinite(r.price)&&Number.isFinite(r.qty)?(window.QuoteImport?.lineProduct?.(r)??Math.round(r.price*r.qty*100)/100):null;
 const sum=rs=>Math.round(rs.reduce((s,r)=>s+(r.amount??product(r)??0),0)*100)/100;
 const fields={name:'项目名称',unit:'单位',qty:'数量',price:'单价',amount:'合价',note:'原单说明'};
 const stop=s=>{if(s?.aborted)throw new DOMException('已停止读取','AbortError')};
 function diagnose(d){
  const flags=[],diffs=[];
  d.rows.forEach((r,i)=>{
   const numeric=['qty','price','amount'],missing=['name','unit',...numeric].filter(k=>r[k]==null||r[k]==='');
   let why=[];
   if(missing.length)why.push('缺少'+missing.map(k=>fields[k]).join('、'));
   if(product(r)!=null&&r.amount!=null&&!near(product(r),r.amount))why.push('按数量和单价复算为 '+money(product(r))+'，比原行合价'+(product(r)<r.amount?'少':'多')+money(Math.abs(r.amount-product(r)))+'。请先核对原件。');
   if(r.weak?.length&&!r.intakeChecked)why.push(r.weak.map(k=>fields[k]).join('、')+'识别不清');
   if(r.readAgain&&!r.intakeChecked)why.push('数字经过二次识别');
   if(r.unit&&/^(?:r|m[t7r]|由|叫|卅|只员|[?？*])$/i.test(r.unit))why.push('单位可能误读');
   if(/[�□]/.test(r.name+r.note))why.push('文字中有无法识别的符号');
   if(r.qty===0&&r.amount>0)why.push('工程量为 0 但有收费');
   if(why.length)flags.push({i,why})
  });
  const portions=[...(d.subtotals||[])];
  for(const p of d.pages||[])if(!p.error&&!p.duplicate&&p.total!=null&&p.end>p.start&&d.pages.length>1&&(!near(p.total,d.declaredTotal)||!near(p.total,sum(d.rows))))portions.push({label:'照片 '+p.index+' 标注合计',...p,value:p.total});
  if(d.declaredTotal!=null)portions.push({label:'原单合计',start:0,end:d.rows.length,value:d.declaredTotal});
  for(const p of portions){
   const rows=d.rows.slice(p.start,p.end),actual=sum(rows);
   if(!near(actual,p.value))diffs.push({label:p.label,ref:p.ref,start:p.start,end:p.end,value:p.value,actual})
  }
  return {flags,diffs,total:sum(d.rows)}
 }
 async function read(files,{progress=()=>{},signal}={}){
  const all=Array.from(files||[]),n=all.length;
  if(!n)throw Error('请先选择一份报价单。');
  if(n>1&&!all.every(isPhoto))throw Error('可批量选择同一份报价的多张照片。Excel、PDF 和其他文件请一次选一份。');
  stop(signal);
  if(n===1&&!isPhoto(all[0])){
   const d=await window.QuoteImport.parse(all[0],x=>{if(!signal?.aborted)progress(x)});stop(signal);return d
  }
  const d={rows:[],warnings:[],declaredTotal:null,subtotals:[],pages:[]};
  images.set(d,all);
  const digests=new Map(),warn=s=>{if(s&&!d.warnings.includes(s))d.warnings.push(s)};
  for(let j=0;j<n;j++){
   stop(signal);
   const f=all[j],index=j+1,prefix=n>1?'照片 '+index+' · ':'';
   const page={index,name:f.name,start:d.rows.length,end:d.rows.length,total:null};
   d.pages.push(page);
   const notify=x=>{if(!signal?.aborted)progress('第 '+index+' / '+n+' 张　'+x)};
   try{
    notify('正在读取 '+f.name);
    if(n>1&&globalThis.crypto?.subtle&&f.size<=35*1024*1024&&f.arrayBuffer&&all.some((g,i)=>i!==j&&g.size===f.size)){
     let hash;
     try{hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',await f.arrayBuffer()))).join('-')}catch{}
     if(hash){
      if(digests.has(hash)){page.duplicate=digests.get(hash);warn(prefix+'与第 '+page.duplicate+' 张为同一个文件，金额只计一次。');continue}
      page.digest=hash
     }
    }
    stop(signal);
    const part=await window.QuoteImport.parse(f,notify);stop(signal);
    for(const t of part.warnings||[])warn(/^使用本机 OCR/.test(t)?t:prefix+t);
    page.total=part.declaredTotal??null;
    if(!part.rows.length)throw Error('没有读出项目，请检查是否漏页或需要重新拍摄。');
    if(part.rows.length+d.rows.length>5000)throw Error('合并明细超过 5,000 行，这张未计入，请分批读取。');
    for(const r of part.rows)d.rows.push({...r,ref:n===1?r.ref:'照片'+index+'·'+String(r.ref).replace(/^图片·/,''),photo:index});
    for(const p of part.subtotals||[])d.subtotals.push({...p,start:page.start+p.start,end:page.start+p.end,ref:prefix+p.ref});
    page.end=d.rows.length;
    if(page.digest)digests.set(page.digest,index)
   }catch(ex){
    stop(signal);
    page.error=ex.message||'无法读取，请重新拍摄这一页。';
    warn('第 '+index+' 张「'+f.name+'」未计入。'+page.error)
   }
   if(page.digest)page.digest=undefined
  }
  const ok=d.pages.filter(p=>!p.error&&!p.duplicate);
  if(!ok.length)throw Error('没有读到可分析的报价明细。'+(d.pages[0]?.error||'请重新拍摄清晰的表格。'));
  const missing=d.pages.filter(p=>p.error);
  if(missing.length){d.partial=true;warn('有 '+missing.length+' 张照片未能计入，仅核对已读部分，请勿将小计当作全部报价。')}
  else if(ok.length===1)d.declaredTotal=ok[0].total;
  else{
   const final=ok.at(-1).total;
   if(near(final,sum(d.rows)))d.declaredTotal=final;
   else if(ok.every(p=>near(p.total,sum(d.rows.slice(p.start,p.end)))))d.declaredTotal=Math.round(ok.reduce((s,p)=>s+p.total,0)*100)/100;
   else warn('已按照片顺序汇总明细，无法从照片确认整单总价。请留意跨页重复和缺页。')
  }
  if(n>1)warn('共选 '+n+' 张照片，已计入 '+ok.length+' 张。请核对纸质单页码是否齐全，重叠拍摄可能重复计费。');
  stop(signal);return d
 }
 function quick(data,{pop,full,run,context='',city='未选'}){
  if(!data?.rows?.length)return full(data,city);
  const refs=images.get(data)||[],isOther=!!city&&!['未选','上海'].includes(city);
  const diag=diagnose(data);
  const photo=refs.length>0,partial=data.partial,readOnly=diag.flags.length===0;
  const caution=partial?'有照片未计入，以下为已读部分':diag.flags.length?'有 '+diag.flags.length+' 行建议先确认':diag.diffs.length?'小计与明细不同':'未发现明显的数字冲突';
  pop('已读出 '+data.rows.length+' 行报价',`<div class="hIntake" id="iq">
   <div class="iqSum"><div><small>已读明细小计</small><strong id="iqTotal">${money(diag.total)}</strong></div><div><b class="${partial||!readOnly||diag.diffs.length?'iqRust':''}">${e(caution)}</b><small>${data.declaredTotal==null?'暂未确认整单总价':'原单合计 '+money(data.declaredTotal)}</small></div></div>
   ${context?'<p class="iqTip">'+e(context)+'</p>':''}
   <div class="iqCity"><label>项目地区<select id="iqCity"><option value="未选">先查收费和漏项</option><option value="上海">上海</option><option value="其他">其他城市</option></select></label><input id="iqLocal" aria-label="城市名称" maxlength="18" placeholder="填写城市名" ${isOther?'':'hidden'}></div>
   <small id="iqPlace"></small>
   <div id="iqDiff" role="status"></div>
   ${photo?'<details class="iqGroup" '+(partial?'open':'')+'><summary>'+refs.length+' 张原图与页小计'+(partial?' · 查看未计入的照片':'')+'</summary><div id="iqPages"></div></details>':''}
   ${data.warnings?.length?'<details class="iqGroup"><summary>读取说明 · '+data.warnings.length+' 条</summary>'+data.warnings.map(x=>'<p>'+e(x)+'</p>').join('')+'</details>':''}
   ${readOnly?'':'<div id="iqEdits"></div><div id="iqNav"></div>'}
   <p class="iqTip">${photo||data.warnings?.some(s=>String(s).includes('OCR'))?'照片识别可能漏行或误读。请留意小数点和米、平方米。':'可先查看结果，之后仍能校正原单。'} 需要补行、忽略重复项或对比另一家公司，请打开完整表格。</p>
   <p id="iqError" role="alert"></p>
   <div class="iqActions"><button class="quiet" id="iqFull">完整表格与比价</button><button class="primary" id="iqRun">${partial?'只查已读部分':'开始审查报价'}　→</button></div></div>`,false);
  const root=document.getElementById('iq'),$=id=>root.querySelector('#'+id);
  $('iqCity').value=isOther?'其他':city==='上海'?'上海':'未选';
  $('iqLocal').value=isOther?city:'';
  function setCity(){
   $('iqLocal').hidden=$('iqCity').value!=='其他';
   $('iqPlace').textContent=$('iqCity').value==='上海'?'可匹配上海公开的部分纯人工参考价。':'不用填市场价。先查报价中有哪些费用和施工内容没说清。'
  }
  $('iqCity').onchange=setCity;setCity();
  function photoView(index,band){
   const f=refs[index-1];
   if(!f)return '';
   return '<details class="iqPic" data-photo="'+index+'" data-band="'+(band?band.join(','):'')+'"><summary>'+(band?'看原图中的这一行':'查看原图')+'</summary><div></div></details>'
  }
  root.addEventListener('toggle',async event=>{
   const t=event.target;if(!t.matches('.iqPic'))return;
   const target=t.querySelector('div'),f=refs[+t.dataset.photo-1];
   if(!t.open){target.replaceChildren();return}
   if(!f||!isPhoto(f))return;
   const b=t.dataset.band?t.dataset.band.split(',').map(Number):null;
   if(b&&b.length===2&&b.every(Number.isFinite)){
    let im;
    try{
     im=await createImageBitmap(f);
     if(!t.open||!t.isConnected)return;
     const top=Math.max(0,b[0]-.008)*im.height,bottom=Math.min(1,b[1]+.008)*im.height;
     const c=document.createElement('canvas');c.width=Math.min(1800,im.width);c.height=Math.max(2,Math.round((bottom-top)*c.width/im.width));
     c.getContext('2d').drawImage(im,0,top,im.width,bottom-top,0,0,c.width,c.height);target.replaceChildren(c);return
    }catch{}finally{im?.close()}
   }
   const img=new Image(),url=URL.createObjectURL(f);
   img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.alt=f.name;img.src=url;
   img.onclick=()=>img.classList.toggle('iqLarge');target.replaceChildren(img)
  },true);
  function update(){
   const now=diagnose(data);
   $('iqTotal').textContent=money(now.total);
   $('iqDiff').innerHTML=now.diffs.slice(0,5).map(d=>'<p class="iqNotice">'+e(d.label)+' '+money(d.value)+'，对应明细 '+money(d.actual)+'。相差 '+money(Math.abs(d.value-d.actual))+'，请查漏行、折扣和税费。</p>').join('')+(now.diffs.length>5?'<small>另有 '+(now.diffs.length-5)+' 处小计差异。</small>':'');
   if(photo)$('iqPages').innerHTML=(data.pages||[]).map(p=>'<div class="iqPage"><span>'+p.index+' · '+e(p.name)+'</span><b class="'+(p.error?'iqRust':'')+'">'+(p.error?e(p.error):p.duplicate?'与第 '+p.duplicate+' 张一致，未重复计入':(p.end-p.start)+' 行 · '+money(sum(data.rows.slice(p.start,p.end))))+'</b>'+photoView(p.index)+'</div>').join('')
  }
  update();
  let page=0;
  function edits(){
   if(readOnly)return;
   const take=3,top=page*take,last=Math.min(top+take,diag.flags.length);
   $('iqEdits').innerHTML=diag.flags.slice(top,last).map(({i,why})=>{
    const r=data.rows[i],field=k=>'<label class="iqF-'+k+'">'+fields[k]+'<input data-id="'+i+'" data-key="'+k+'" value="'+e(r[k])+'" '+(['qty','price','amount'].includes(k)?'type="number" step="any" inputmode="decimal"':'type="text" maxlength="640"')+'></label>';
    return `<section class="iqEdit"><small>${e(r.ref)}</small><b>${e(r.name)}</b><p class="iqRust">${e(why.join('。'))}</p>${photoView(r.photo,r.ocrBand)}<details><summary>${r.photo?'对照识别文字':'查看原文'}</summary><p>${e(r.raw||r.name)}</p></details>
      ${r.amountDigits===1?'<p class="iqTip">'+e(r.note)+'</p>':''}
      <div class="iqFields">${['qty','unit','price','amount'].map(field).join('')}</div><details><summary>修改名称或说明</summary><div class="iqText">${field('name')+field('note')}</div></details>
      <div class="iqRowActions"><button data-calc="${i}" type="button">用复算值替换合价</button><button type="button" data-confirm="${i}">${r.intakeChecked?'已核对 ✓':'我已核对'}</button></div></section>`
   }).join('');
   $('iqNav').innerHTML=diag.flags.length>take?'<button id="iqPrev" '+(page?'':'disabled')+'>上一组</button><small>第 '+(top+1)+' 至 '+last+' 行，共 '+diag.flags.length+' 行</small><button id="iqNext" '+(last===diag.flags.length?'disabled':'')+'>下一组</button>':'';
   for(const button of ['iqPrev','iqNext'])if($(button))$(button).onclick=()=>{page+=button==='iqPrev'?-1:1;edits();$('iqEdits').scrollIntoView({block:'start'})}
  }
  edits();
  root.addEventListener('input',ev=>{
   const input=ev.target,k=input.dataset.key;if(!k)return;
   const r=data.rows[+input.dataset.id];
   r[k]=input.type==='number'?(Number.isFinite(input.valueAsNumber)?input.valueAsNumber:null):input.value;
   r.edited=true;r.intakeChecked=false;input.closest('.iqEdit').querySelector('[data-confirm]').textContent='我已核对';update()
  });
  root.addEventListener('click',ev=>{
   const a=ev.target.dataset;
   if(a.confirm!=null){
    const r=data.rows[+a.confirm];r.intakeChecked=!r.intakeChecked;
    ev.target.textContent=r.intakeChecked?'已核对 ✓':'我已核对'
   }
   if(a.calc!=null){
    const r=data.rows[+a.calc],value=product(r);
    if(value==null){$('iqError').textContent='请先填写数量和单价。';return}
    const node=ev.target.closest('.iqEdit').querySelector('[data-key=amount]');
    node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));$('iqError').textContent=''
   }
  });
  function next(action){
   const place=$('iqCity').value==='其他'?$('iqLocal').value.trim():$('iqCity').value;
   if(!place){$('iqError').textContent='请填所在城市，或选“先查收费和漏项”。';$('iqLocal').focus();return}
   if(action===run&&data.rows.some(r=>!r.name?.trim())){$('iqError').textContent='有空白项目名，请填写或在完整表格里忽略该行。';return}
   const now=diagnose(data);data.warnings??=[];
   for(const row of now.diffs.slice(0,6)){
    const s=(row.ref?row.ref+' ':'')+row.label+'与已读明细有差异，导入时相差 '+money(Math.abs(row.actual-row.value))+'。';
    if(!data.warnings.includes(s))data.warnings.push(s)
   }
   if(now.flags.length){const s='导入时有 '+now.flags.length+' 行需要复核数字或文字，请对照原件。';if(!data.warnings.includes(s))data.warnings.push(s)}
   action(data,place)
  }
  $('iqRun').onclick=()=>next(run);$('iqFull').onclick=()=>next(full)
 }
 return Object.freeze({read,quick,diagnose})
})();

