'use strict';
window.quoteCompare=(()=>{
 const key=(r)=>String(r.name||'').normalize('NFKC').replace(/\s/g,'').toLowerCase()+'|'+auditQuote.unit(r.unit);
 const usable=r=>r.name&&r.unit&&r.qty>0&&r.price>0&&(r.amount==null||Math.abs(r.amount-r.qty*r.price)<.021);
 function semantic(r){
   const t=(r.name+' '+(r.note||'')).normalize('NFKC').replace(/\s/g,'');
   const room=t.match(/主卧|次卧|书房|玄关|客厅|主卫|次卫|卫生间|阳台|厨房/)?.[0]||'';
   const type=/腻子|批灰|基层处理/.test(t)&&/乳胶漆|滚涂|滚刷/.test(t)?'墙面基层与面漆':/强弱电|水电线路|水电改造/.test(t)?'水电施工':/封窗|封阳台|阳台窗/.test(t)?'封窗':/定制收纳|全屋定制|定制柜体/.test(t)?'定制柜体':/铲墙皮|铲除.{0,5}(?:腻子|抹灰)/.test(t)?'铲除基层':'';
   return {room,type};
 }
 function pairs(rows,other){
  function map(rs){
   const groups=new Map();
   for(const r of rs)if(!r.skip&&r.name&&r.unit){const k=key(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
   return groups;
  }
  const a=map(rows),b=map(other),result=[];
  for(const [k,list] of a){
   if(list.length!==1||b.get(k)?.length!==1)continue;
   const x=list[0],y=b.get(k)[0];if(!usable(x)||!usable(y))continue;
   result.push({x,y,diff:Math.round((x.price-y.price)*x.qty*100)/100})
  }
  const picked=new Set(result.flatMap(v=>[v.x,v.y]));
  const candidates=new Map(),original=new Map();
  for(const [groups,byType] of [[b,candidates],[a,original]])for(const list of groups.values())if(list.length===1&&!picked.has(list[0])&&usable(list[0])){
    const r=list[0],tag=semantic(r);if(!tag.type)continue;
    const key=tag.type+'|'+auditQuote.unit(r.unit);if(!byType.has(key))byType.set(key,[]);byType.get(key).push(r)
  }
  for(const [k,rs] of original){
    const ys=candidates.get(k);if(rs.length!==1||ys?.length!==1)continue;
    const x=rs[0],y=ys[0],a1=semantic(x),b1=semantic(y);if(a1.room&&b1.room&&a1.room!==b1.room)continue;
    result.push({x,y,diff:Math.round((x.price-y.price)*x.qty*100)/100,guess:a1.type})
  }
  return result.sort((a,b)=>b.diff-a.diff)
 }
 function button({s,city,back,pop}){
  const $=id=>document.getElementById(id),e=escapeHtml,m=auditQuote.money;
  $('pair').onclick=()=>{
   s.city=city();
   if(s.city==='未选'){$('feedback').textContent='先选择项目所在城市，再导入当地另一份报价。';$('city').focus();return}
   $('pairFile').click()
  };
  $('pairFile').onchange=async ev=>{
   const input=ev.target,file=input.files[0];input.value='';if(!file)return;
   const msg=$('feedback'),btn=$('pair');btn.disabled=true;msg.textContent='正在本机读取对照单…';
   try{
    const other=await QuoteImport.parse(file,t=>{msg.textContent=t});
    if(!input.isConnected||!$('modal').open)return;
    if(city()==='未选'){msg.textContent='请先选择项目所在城市。';return}
    s.city=city();
    const results=pairs(s.rows,other.rows);
    if(!results.length){msg.textContent='没有可唯一配对的同单位项目。请用“参照”手动核实别名、套餐或拆项。';return}
    const brief=r=>e(r.ref)+'　'+e(r.qty)+e(r.unit)+' × '+m(r.price)+'<br>'+e(r.note||'未写规格，请向对方确认');
    pop('核实另一家报价中的 '+results.length+' 组候选项目',`<p>本单　${e(s.file)}　 /　 对照单　${e(file.name)}　 /　 ${e(s.city)}</p>
     <p>优先匹配同名明细，近义工序用词表推荐，须先核实范围。逐项确认地点、施工范围、工艺、材料、税费和数量条件相同。勾选后以对照单价替代本行原有参考。下方差额按本单数量试算。</p>
     ${other.warnings.length?'<p class="warning">'+other.warnings.map(e).join('　')+'</p>':''}
     <div class="editgrid pairGrid"><table><thead><tr><th>同口径</th><th>项目</th><th>本单</th><th>对照单</th><th>本单减对照</th></tr></thead><tbody>${results.map(({x,y,diff,guess},i)=>`<tr><td><input type="checkbox" aria-label="确认 ${e(x.name)}" data-pair="${i}"></td><td>${e(x.name)}${guess?'<b>近义候选 · '+e(guess)+'</b>':''}${x.qty!==y.qty?'<b>量不同</b>':''}${x.note!==y.note?'<b>说明不同</b>':''}${x.low?'<b>已有参照</b>':''}</td><td>${brief(x)}</td><td>${e(y.name)}<br>${brief(y)}</td><td>${m(diff)}</td></tr>`).join('')}</tbody></table></div>
     <p>对照单只代表该施工方的报价。未勾选行保留原有依据，可返回明细继续手动填入价格区间。</p>
     <div class="actions"><button class="quiet" id="pairBack">返回明细</button><button class="primary" id="pairAccept" disabled>确认所选参照</button></div>`,true);
    $('pairBack').onclick=back;
    const marked=()=>[...document.querySelectorAll('[data-pair]:checked')];
    document.querySelector('.pairGrid').onchange=()=>{const n=marked().length;$('pairAccept').disabled=!n;$('pairAccept').textContent='确认 '+n+' 项参照'};
    $('pairAccept').onclick=()=>{
     const checks=marked();if(!checks.length)return;
     for(const c of checks){
      const {x,y}=results[+c.dataset.pair];
      Object.assign(x,{low:y.price,high:y.price,place:s.city,provider:file.name+' '+y.ref+' '+y.name+' '+y.qty+y.unit+' × '+m(y.price)+' '+(y.note||'')})
     }
     back();$('feedback').textContent='已对照 '+file.name+' 应用 '+checks.length+' 个单价。建议保留两份原表。'
    }
   }catch(ex){msg.textContent=ex.message||'请检查对照单格式。'}finally{btn.disabled=false}
  }
 }
 return {pairs,button}
})();

