'use strict';
window.Revision=(()=>{
  const esc=x=>String(x??'').replace(/[&<>"']/g,z=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
  const known=x=>Number.isFinite(x);
  const round=x=>Math.round((x+Number.EPSILON)*100)/100;
  const fmt=x=>known(x)?'¥'+x.toLocaleString('zh-CN',{maximumFractionDigits:2}):'待核';
  const signed=x=>known(x)?(x<0?'− ':x>0?'＋ ':'')+fmt(Math.abs(x)):'待核';
  const priceOf=r=>known(r.amount)?r.amount:known(r.qty)&&known(r.price)?round(r.qty*r.price):null;
  const clean=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[\s·，,。；;、：:()（）【】\-]/g,'');
  const unit=s=>clean(s).replace(/^(平方米|平方|平米|m\^?2|平)$/,'㎡').replace(/^(延米|延长米|m)$/,'米');
  const label=r=>r.ref+' '+r.name+' '+fmt(priceOf(r));
  const byName=r=>clean(r.name)+'|'+unit(r.unit);
  const fields=['name','unit','qty','price','amount','note'];
  const original=()=>window.SAMPLE.rows;
  function samplePromises(){
    return [
      {kind:'remove',subject:'客厅批腻子',text:'取消单列的客厅批腻子费',amount:3840},
      {kind:'window',subject:'阳台封窗',text:'原价含 4 扇开启扇',amount:4},
      {kind:'cap',subject:'水电改造',text:'水电含税总额封顶 6,300 元',amount:6300},
      {kind:'cabinet',subject:'主卧衣柜',text:'补齐板材品牌、基材和五金'}
    ]
  }
  function sample(){
    const rows=original().filter(r=>r.name!=='客厅批腻子').map((r,i)=>{
      const y={...r,ref:'CSV!'+(i+2)};
      if(r.name==='工程管理')y.amount=y.price=9500;
      if(r.name==='阳台封窗')y.note='断桥铝，含五金，原价含 4 扇开启扇';
      if(r.name==='主卧衣柜')y.note='按投影面积，含柜门，板材品牌为木语示例牌';
      y.raw=fields.map(k=>y[k]).join(' ');
      return y
    });
    return {rows,declaredTotal:208378,file:'装好谈-模拟改价单.csv',warnings:[],pairs:[],demo:true}
  }
  function allowedSample(st){
    return !!(st.sample&&window.SAMPLE&&st.rows.length===original().length&&st.rows.every((r,i)=>fields.every(k=>r[k]===original()[i][k])))
  }
  // Distinguish routine intake notices from warnings that can invalidate a comparison.
  // A manual total never bypasses a failed page or a disagreement in the underlying rows.
  function perPageOnly(batch){
    if(!Array.isArray(batch.pages))return false;
    const included=batch.pages.filter(p=>p&&!p.error&&!p.duplicate);
    return included.length>1&&included.every(p=>known(p.total))&&
      !included.some(p=>p.total===batch.declaredTotal)
  }
  function checkTotals(batch,confirmed){
    const rows=batch.rows,list=rows.map(priceOf);
    const total=round(list.reduce((acc,x)=>acc+(x??0),0));
    const missing=list.filter(n=>!known(n)).length;
    const errors=rows.filter(r=>[r.price,r.qty,r.amount].every(known)&&Math.abs((r.amountDigits===1&&window.QuoteImport?.lineProduct?window.QuoteImport.lineProduct(r):round(r.qty*r.price))-r.amount)>.02);
    const independent=perPageOnly(batch)?null:batch.declaredTotal;
    const manual=!known(independent)&&known(confirmed)&&confirmed>=0;
    const declared=manual?confirmed:independent;
    const gap=known(declared)?round(total-declared):null;
    const valid=!!rows.length&&Number.isFinite(total)&&!missing&&!errors.length&&known(gap)&&Math.abs(gap)<=.02;
    const message=[];
    if(missing)message.push(missing+' 行未读到合价');
    if(errors.length)message.push(errors.length+' 行乘积与合价不符（'+errors.slice(0,3).map(r=>r.ref).join('、')+'）');
    if(!known(gap))message.push(perPageOnly(batch)?'只找到各页小计，请从整单末尾补录独立总计。':'缺少整单合计');
    else if(Math.abs(gap)>.02)message.push('明细与票面相差 '+fmt(Math.abs(gap)));
    const warnings=(Array.isArray(batch.warnings)?batch.warnings:[]).map(String);
    const pages=Array.isArray(batch.pages)?batch.pages:[];
    const partial=!!batch.partial||pages.some(p=>!p||p.error||(!p.duplicate&&p.start>=p.end));
    const incomplete=rows.some(r=>!String(r.name||'').trim()||!String(r.unit||'').trim()||
        ![r.amount,r.price,r.qty].every(known)||(!r.intakeChecked&&(r.weak?.length||r.readAgain)));
    const audit=window.Intake?.diagnose&&Array.isArray(batch.subtotals||[])?
      window.Intake.diagnose({rows,pages:pages.filter(Boolean),declaredTotal:batch.declaredTotal,subtotals:batch.subtotals||[]}):null;
    const uncertainRows=incomplete||!!audit?.flags.length;
    if(partial)message.push('有页面未能读入，请补拍后一次选齐全部页面。');
    if(uncertainRows)message.push('还有项目、单位或金额需要核实，请对照原图后再复审。');
    if(audit?.diffs.length)message.push('明细与票面或分项小计不一致，请核实漏行、折扣及税费。');
    const notices=[];
    for(const w of warnings){
      const s=w.replace(/^照片 \d+ · /,'');
      if(/^使用本机 OCR 识别。|^共选 \d+ 张照片，已计入 \d+ 张。|^与第 \d+ 张为同一个文件，金额只计一次。|^公式单元格读取文件中保存的计算结果/.test(s)
        ||(known(declared)&&/^已按照片顺序汇总明细，无法从照片确认整单总价。/.test(s))
        ||(!uncertainRows&&!errors.length&&/^(已二次识别数字|有行的数量与单价乘积不同于合价|有明细缺数量或单价|有明细未提取到合价)/.test(s)))notices.push(w);
      else message.push(w)
    }
    return {total,valid,manual,missing,errors,declared,gap,message,notices,partial,uncertain:!!message.length}
  }
  const room=s=>clean(s).match(/次卧|主卧|主卫|次卫|书房|客厅|餐厅|厨房|阳台|玄关|儿童房/)?.[0]||'';
  const semantic=s=>{
    const n=clean(s);
    for(const [id,re] of [
      ['管理',/工程管理|项目管理|管理服务费|施工管理/],
      ['水电',/水电|强弱电|电路改造/],
      ['封窗',/封阳台|封窗|阳台窗|断桥铝/],
      ['饰面',/墙面套餐|墙面基层处理|腻子.*乳胶漆|批灰.*滚涂|乳胶漆.*腻子/],
      ['腻子',/批灰|腻子|刮大白/],
      ['定制',/定制(柜|收纳)|衣柜|书柜|鞋柜/],
      ['铺地砖',/地砖.*铺|铺.*地砖|铺.*地面砖/],
      ['清运',/垃圾(外运|清运)|清运费/],
      ['设计',/设计(费|服务|方案)/]
    ])if(re.test(n))return id;
    return n
  };
  // Only unique name + unit pairs are automatic. Other suggested matches need an owner action.
  function match(oldRows,newRows,pairs){
    const oldFree=new Set(oldRows.map((_,i)=>i)),newFree=new Set(newRows.map((_,i)=>i));
    const links=new Map(),manual=new Set();
    function bind(i,j){links.set(i,j);oldFree.delete(i);newFree.delete(j)}
    const index=rows=>{
      const map=new Map();
      rows.forEach((r,i)=>{
        const k=byName(r);
        map.set(k,!r.unit||map.has(k)?-1:i)
      });
      return map
    };
    const a=index(oldRows),b=index(newRows);
    a.forEach((i,k)=>{const j=b.get(k);if(i>=0&&j>=0)bind(i,j)});
    for(const p of Array.isArray(pairs)?pairs:[]){
      if(p&&oldFree.has(p.i)&&newFree.has(p.j)&&p.left===byName(oldRows[p.i])&&p.right===byName(newRows[p.j])){
        bind(p.i,p.j);manual.add(p.i)
      }
    }
    const candidates=new Map(),groups=new Map();
    for(const j of newFree){const k=semantic(newRows[j].name);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(j)}
    for(const i of oldFree){
      const r=oldRows[i],hit=(groups.get(semantic(r.name))||[]).find(j=>!room(r.name)||!room(newRows[j].name)||room(r.name)===room(newRows[j].name));
      if(hit!=null)candidates.set(i,hit)
    }
    return {oldFree,newFree,links,manual,candidates}
  }
  function change(a,b,i,j,manual,suggest){
    const prev=a?priceOf(a):0,next=b?priceOf(b):0;
    const delta=known(prev)&&known(next)?round(next-prev):null;
    const type=!b?'新版未列':!a?'新出现':!known(delta)?'金额待核':delta>0?'上涨':delta<0?'降低':'内容有改动';
    const details=[];
    if(a&&b){
      if(clean(a.name)!==clean(b.name))details.push('名称');
      if(a.qty!==b.qty||unit(a.unit)!==unit(b.unit))details.push('工程量');
      if(a.price!==b.price)details.push('单价');
      if(clean(a.note)!==clean(b.note))details.push('说明');
      if(!details.length&&delta===0&&!manual)return null
    }
    return {a,b,i,j,delta,prev,next,type,details,manual,suggest}
  }
  // 仅转换完整的中文整数金额。“六千三”可能指 6003 或 6300，留给业主确认。
  function capDigits(text){
    return text.replace(/([一二两三四五六七八九十百千零〇]+)(?=元)/g,(raw,part,index)=>{
      if(/[\d万点亿]/.test(text[index-1]||''))return raw;
      const m=part.replace(/两/g,'二').replace(/〇/g,'零').match(/^(?:([一二三四五六七八九])千)?(零?)(?:([一二三四五六七八九])百)?(零?)(?:([一二三四五六七八九])十)?(零?)([一二三四五六七八九])?$/);
      if(!m)return raw;
      const units=['千','百','十',''],digits=[m[1],m[3],m[5],m[7]];
      let canonical='',zero=false,value=0;
      for(let i=0;i<4;i++){
        const d=digits[i];
        if(!d){zero=!!canonical;continue}
        canonical+=(zero?'零':'')+d+units[i];zero=false;
        value+='零一二三四五六七八九'.indexOf(d)*10**(3-i)
      }
      return canonical===part.replace(/两/g,'二').replace(/〇/g,'零')?String(value):raw
    })
  }
  // 锁定真正的证据。新增赠品必须注明免费且不计价，套餐要在原行明确列出。
  function benefitCheck(p,oldRows,newRows,matcher){
    const A=window.Assist;
    const term=A?.benefit(p.text);
    let a=null,b=null;
    const result=(status,why)=>({...p,status,why,row:b,old:a,request:term?A.benefitLabel(term):''});
    if(!term)return result('review','暂时不能从原话确认规格，请人工对照。');
    const original=A.locate(term,oldRows);
    let selected=oldRows.flatMap((r,i)=>r.name===p.subject&&(!p.rowRef||p.rowRef===r.ref)?[i]:[]);
    if(p.awaitingLine)selected=[];
    if(selected.length>1||(!selected.length&&original.length>1))return result('review','原单中有不止一项可能对应。请确认具体房间和行号。');
    const idx=selected[0];
    a=oldRows[idx];
    const hits=A.locate(term,newRows,true);
    const label=A.benefitLabel(term);
    if(hits.length>1)return result('review','新版有多行提到这项内容，请核对是否重复收费。');
    if(!hits.length)return result('miss','新版没找到“'+term.room+term.item+'”的书面说明。请补列项目和费用。');
    b=hits[0].r;
    const j=hits[0].i;
    const raw=A.normalized(b.name+'，'+(b.note||''));
    const note=A.normalized(b.note);
    const standalone=A.itemMention(term,b.name);
    if(term.room&&term.room!==hits[0].area)return result('review','没有明确写出适用部位“'+term.room+'”。请先核对范围。');
    if(a&&matcher.links.get(idx)!==j)return result('review','承诺和新单所在行尚未对应。请核实改名或拆项。');
    if(!a){
      const link=[...matcher.links].find(([,n])=>n===j);
      if(link)a=oldRows[link[0]];
      else if(original.length)return result('review','原报价和新版尚未唯一配对，无法核实价格变化。');
    }
    if(A.excluded(raw))return result('review','本行有例外或收费条件。请核对“'+label+'”是否真的包含在原价内。');
    if(!known(priceOf(b))||a&&!known(priceOf(a)))return result('review','缺少可核对的价格。');
    if(!a&&priceOf(b)!==0)return result('miss','新增项目列价 '+fmt(priceOf(b))+'，尚未确认免费。');
    if(a&&priceOf(b)>priceOf(a))return result('miss','列价由 '+fmt(priceOf(a))+' 涨至 '+fmt(priceOf(b))+'，请解释差额。');
    if(a&&(unit(a.unit)!==unit(b.unit)||b.qty<a.qty||b.price>a.price))return result('review','单位、数量或单价有变化，请核对是否通过减量或提价抵消。');
    const writtenFree=/(?:赠送|赠品|无偿|免费|赠|送(?:给|你|您|了|[一二两三四五六七八九十\d])|免收|不加价|不加钱|无需加价|不用加钱|不涨价|不另(?:行)?(?:收|计|付|加)|不收钱|不收费|免单|零元|原价含|包含在原价|价格不变|原价不变|免差价)/;
    // 避免将同一报价行里另一件物品的“赠送”挪给当前约定。
    const clauses=note.split(/[，,。;；、]/);
      const evidence=clauses.filter(v=>A.itemMention(term,v));
      const proof=[...new Set(standalone?[...evidence,A.normalized(b.name),...clauses.filter(v=>
         /^(?:免费|免费赠送|赠送|不加钱|不加价|无偿|原价含|已含|价格不变|原价不变|不另收|不另收费)$/.test(v)
         ||term.type==='upgrade'&&(/^(?:免费)?升级/.test(v)||term.size&&v.includes(term.size))&&!/送|赠/.test(v)
      )]:evidence)];
    const free=proof.some(v=>writtenFree.test(v)&&(!/送货|配送|送到|送达|运输|送上楼/.test(v)))||priceOf(b)===0&&standalone;
    if(!free)return result('partial','已找到对应项目，还没写清这项是否免费。');
    if(term.type==='upgrade'&&!a)return result('review','升级项目缺少原价依据，请先对照原报价。');
    if(term.type==='upgrade'&&!term.size&&!term.specs.length)return result('review','原话只说升级，需补充具体型号或规格。');
    const text=standalone?raw:evidence.join('，');
    const dims=text.match(/\d+(?:mm|毫米)?x\d+(?:mm|毫米)?/g)||[];
    if(term.size&&(dims.length!==1||dims[0].replace(/毫米|mm/g,'')!==term.size))return result('partial','需要明确尺寸 '+term.size.replace('x','×')+'，请核对规格。');
    for(const spec of term.specs)if(!text.includes(spec)||text.includes('不'+spec)||text.includes('非'+spec))return result('partial','还要核对“'+spec+'”是否写进新版。');
    if(term.qty){
      const quantities=proof.map(v=>A.quantity(v)).filter(Boolean);
      const q=term.qty;
      if(!quantities.length&&standalone&&priceOf(b)===0)quantities.push({value:b.qty,unit:A.units(b.unit)});
      if(quantities.length!==1||quantities[0].value!==q.value||quantities[0].unit!==q.unit)return result('partial','请把“'+term.item+'”的免费数量写清为 '+q.value+q.unit+'，并核对单位。');
      if(term.extra&&a&&A.itemMention(term,a.name)&&b.qty<a.qty+q.value&&!/(?:多送|加赠|额外|再送|增送)/.test(note))return result('review','未写清是原有数量还是额外赠送，请确认新增数量。')
    }
    if(!term.qty&&term.type==='gift'&&standalone&&priceOf(b)>0)return result('review','项目仍有报价，请核对免费范围和实际收费。');
    return result('ok','已找到“'+label+'”的对应说明，'+(priceOf(b)===0?'该行列价为零。':'该行合价未增加。'))
  }
  function checkPromise(p,oldRows,newRows,matcher,valid){
    if(p.kind==='benefit')return benefitCheck(p,oldRows,newRows,matcher);
    const {links,candidates,newFree}=matcher;
    const name=clean(p.subject),kind=String(p.kind||'custom'),target=Number(p.amount);
    const exact=[],similar=[];
    if(name)oldRows.forEach((r,i)=>{
      const n=clean(r.name);
      if(n===name)exact.push(i);
      else if(name.length>=2&&(n.includes(name)||name.includes(n)))similar.push(i)
    });
    const idx=exact.length===1?exact[0]:!exact.length&&similar.length===1?similar[0]:null;
    const a=oldRows[idx],b=newRows[links.get(idx)];
    const result=(status,why)=>({...p,status,why,row:b||null,old:a||null});
    if(!a)return result('review','原单没有唯一对应行，请核实项目名称与部位。');
    if(!b){
      if(candidates.has(idx))return result('review','新版可能改了项目名称，请先对照两行。');
      if(kind==='remove'&&valid&&!newFree.size&&(!known(target)||Math.abs(priceOf(a)-target)<.02)){
        return result('ok','新版中未再单列 '+fmt(priceOf(a))+'。仍需核实是否并入其他项目。')
      }
      return result('review','新版未见原行，先核对是否漏页、改名或合并。')
    }
    const text=String(b.name+' '+(b.note||'')).normalize('NFKC').replace(/\s/g,'').replace(/(?<=\d),(?=\d{3}\b)/g,'');
    if(kind==='remove'){
      if(priceOf(b)===0&&valid)return result('ok','新版列价为零，请再核对范围。');
      return result('miss','新版仍有这项单列费用，合价 '+fmt(priceOf(b))+'。')
    }
    if(kind==='cap'){
      const scoped=window.auditQuote.capScope(text);
      const previous=window.auditQuote.capScope(p.text)||(window.Assist?.capWarning?.(p.source)||'');
      if(scoped||previous){
        const from=scoped?'新版':'原约定';
        return {...result('review',from+'写了“'+(scoped||previous)+'”。这项可能要另付，请确认全部算上后含税最多收多少。'),limitNote:scoped||previous}
      }
      const moneyText=capDigits(text);
      if(/(?:不封顶|无上限|不设上限|未封顶|不承诺|不保证|不作保证|视情况|待确认|另定|暂不|未定|不予承诺|取消封顶)/.test(text))return result('review','封顶条件还没谈妥，请确认含税最高结算金额。');
      const cap=moneyText.match(/(?:封顶|上限|不超过|最多|最高(?:结算|总价|金额)?)(?:价|额|为|不超|金额|人民币|:|¥|￥|≤)*(\d+(?:\.\d+)?)(万)?(?![\d.%％])/)
        ||moneyText.match(/(\d+(?:\.\d+)?)(万)?元(?:为上限|封顶)/);
      if(!cap){
        if(/封顶|上限|不超过|最多|最高/.test(text)&&!/%/.test(text))return result('review','上限金额需要人工核对，请用数字写清含税总额。');
        return result('miss',/预收/.test(text)?'只写了预收款，还得补上最多收多少。':'未找到明确的结算金额上限，请补充。')
      }
      if(/每(?:米|项|个|点|户|平|处|套|人)|单价|\/(?:米|㎡|m|点|个)|(?:\d|元)[起至到~\-]\d|[?？]|万[一二三四五六七八九千百]|不高于约/.test(text)||(moneyText.match(/封顶|上限|最高|最多|不超过/g)||[]).length>1)return result('review','请确认哪一个数字是这项工程的含税总上限。');
      if(/仅供|仅作|暂估|预估|自行承担|仅参考|以最终|暂定|另议|以实际为准|以结算为准|大约|左右|预计/.test(text))return result('review','写了一个金额，但还有暂估或额外收费条件。请确认书面上限。');
      const value=Number(cap[1])*(cap[2]?10000:1);
      if(!Number.isFinite(value)||/封顶(?:价|金额)?[约近]|不超过[约近]|(?:上限|封顶).{0,10}万(?:元)?[零一二三四五六七八九十百千]/.test(text))return result('review','金额写法有歧义，请确认准确的封顶金额。');
      if(!known(target)||target<=0)return result('review','识别到封顶 '+fmt(value)+'，需要确认约定金额。');
      if(value>target)return result('miss','新版上限 '+fmt(value)+' 高于约定的 '+fmt(target)+'。');
      if(value<=0||value<priceOf(b))return result('review','上限与当前列价相冲突，请核实。');
      if(/含税/.test(p.text)&&(!/含税/.test(text)||/不含税|未含税/.test(text)))return result('partial','金额已写，但未明确含税。');
      return result('ok','新版标明上限 '+fmt(value)+'，请核对适用范围。')
    }
    if(kind==='window'){
      const quantity=text.match(/([0-9一二两三四五六七八九十]+)(?:扇|个)?(?:开启扇|开窗扇|活动窗|开启窗)/)||text.match(/(?:开启扇|开窗扇|活动窗|开启窗)(?:数量|含|为|:|共)*([0-9一二两三四五六七八九十]+)(?:扇|个)?/);
      if(!quantity)return result('miss','未见可以打开的窗扇数量。');
      const q=Number(quantity[1])||'零一二三四五六七八九十'.indexOf(quantity[1].replace('两','二'));
      if(!known(target)||target<=0||q<=0)return result('review','请比对开启扇数量与约定。');
      if(q!==target)return result('partial','新版写了 '+q+' 扇，与约定的 '+target+' 扇不同。');
      if(!/(?:含|无加价|赠送|免费)[^，。；,;]{0,9}(?:开启扇|开窗扇|活动窗|开启窗)|(?:开启扇|开窗扇|活动窗|开启窗)[^，。；,;]{0,9}(?:已含|免费|含在|不加价)/.test(text)||/不含|另计|另加|另收|另付|自费|未含|另算|加价\d|暂定|加收|另行|不包|待定/.test(text)||!known(priceOf(a))||priceOf(a)!==priceOf(b)||a.qty!==b.qty||unit(a.unit)!==unit(b.unit))return result('partial','数量已写，仍需确认原价是否全包。');
      return result('ok',q+' 扇已写入，列价仍为 '+fmt(priceOf(b))+'。')
    }
    if(kind==='cabinet'){
      const missing=[];
      if(!/品牌.{2,}/.test(text)||/品牌待定|品牌未定|品牌另选|知名品牌/.test(text))missing.push('板材品牌');
      if(!/颗粒板|多层板|实木板|密度板|指接板|欧松板|纤维板|胶合板|刨花板|细木工板/.test(text))missing.push('基材种类');
      if(!/含五金|五金含|五金免费|铰链|滑轨|五金品牌/.test(text)||/不含五金|五金另/.test(text))missing.push('五金包含范围');
      return missing.length?result(missing.length===3?'miss':'partial','仍未写清'+missing.join('、')+'。'):result('ok','找到品牌、基材和五金描述，请逐字核对规格。')
    }
    return result('review','自定义承诺，请对照新单原文确认是否满足。')
  }
  function confirmationKey(c){
    const stamp=r=>r?[r.ref,...fields.map(k=>r[k])]:[];
    return JSON.stringify([c.kind,c.subject,c.text,c.amount,stamp(c.old),stamp(c.row)])
  }
  function analyze(st){
    const rev=st.revision,oldRows=st.rows,newRows=rev.rows;
    const a=checkTotals(st,rev.confirmed?.orig),b=checkTotals(rev,rev.confirmed?.latest),m=match(oldRows,newRows,rev.pairs);
    const orig=a.total,latest=b.total;
    const valid=a.valid&&b.valid&&!a.uncertain&&!b.uncertain;
    const unmatched=m.links.size===0;
    const isolated=unmatched&&newRows.length===1&&oldRows.length>1&&/全屋|合计|总额|打包|总价|整套|汇总|总包|套餐|整装/.test(newRows[0].name);
    const delta=round(latest-orig),changes=[];
    oldRows.forEach((r,i)=>{
      const j=m.links.get(i),x=change(r,newRows[j],i,j,m.manual.has(i),m.candidates.get(i));
      if(x)changes.push(x)
    });
    for(const j of m.newFree)changes.push(change(null,newRows[j],null,j,false));
    changes.sort((x,y)=>(y.delta||0)-(x.delta||0));
    if(isolated)changes.length=0;
    const raised=unmatched?null:round(changes.reduce((sum,d)=>sum+Math.max(d.delta||0,0),0));
    const reduced=unmatched?null:round(changes.reduce((sum,d)=>sum-Math.min(d.delta||0,0),0));
    const source=Array.isArray(st.deal?.promises)?st.deal.promises.filter(x=>x&&typeof x==='object'):[];
    const fallback=!source.length&&rev.demo&&allowedSample(st)&&!st.deal?.reviewChosen&&!st.deal?.pending?.length;
    const checks=(fallback?samplePromises():source).map((p,i)=>{
      const c=checkPromise(p,oldRows,newRows,m,valid);
      if(!valid)return {...c,status:'review',manual:false,why:'明细或合计仍待核实，暂不能判断是否落实。'};
      if(unmatched)return {...c,status:'review',manual:false,why:isolated?'新版只有一行打包价，请另要这项的明细。':'两版没有已对应的行，请先核对名称和单位。'};
      if(c.row&&c.kind==='custom'&&rev.ack?.[i]===confirmationKey(c))return {...c,status:'ok',manual:true,why:'你已对照新版原文，手动确认这条约定。'};
      return c
    });
    const pending=checks.filter(x=>x.status!=='ok');
    const summary=!valid?'新旧报价仍需核对合计':delta<0?'新报价净降 '+fmt(-delta):delta>0?'新报价多出 '+fmt(delta):'两版报价总额相同';
    const boundary=isolated?'新版只有打包价。只能核对总价，不能判断哪项涨了、哪项取消了。':unmatched?'两版没有已对应的行。先核对改名、合并和单位，再看各项差额。':'';
    const asks=[];
    if(valid&&unmatched)asks.push('请提供逐项明细，列出原价、新价、用料和另收费的项目，合并或改名的也请注明。');
    if(!valid)asks.push('请提供含完整明细和总计的更新版，便于对账。');
    for(const x of changes.filter(t=>valid&&!unmatched&&t.delta>0).slice(0,4)){
      if(x.a&&x.b){
        const unchanged=x.a.note&&x.a.note===x.b.note&&x.a.qty===x.b.qty&&x.a.unit===x.b.unit;
        asks.push(unchanged?(x.b.name==='工程管理'?'管理费':x.b.name)+'从 '+fmt(x.prev)+' 涨到 '+fmt(x.next)+'，两份都写着“'+String(x.a.note).slice(0,60)+'”。'+(/巡检/.test(x.a.note)?'巡检增加了几次？':'多了什么服务？')+'如果内容没变，还按原价可以吗？':x.b.name+'从 '+fmt(x.prev)+' 涨到 '+fmt(x.next)+'，这笔差价是怎么算的？');
      }
      else if(x.b)asks.push('新版出现“'+x.b.name+'” '+fmt(x.next)+'，请确认是更名还是新增费用。')
    }
    for(const p of pending.slice(0,6)){
      const title=p.subject||'之前谈的那项';
      if(!valid)continue;
      if(p.kind==='benefit')asks.push('之前谈的“'+(p.request||title)+'”，请把范围、数量、规格和是否另收费逐项写明，列出对应的新报价行号。');
      else if(p.kind==='cap'&&p.limitNote)asks.push(title+'提到“'+p.limitNote+'”。麻烦列出这部分的单价和数量，写清全部算上后含税最多收多少'+(known(p.amount)?'，还能按 '+fmt(p.amount)+' 封顶吗？':'。'));
      else if(p.kind==='cap'&&known(p.amount))asks.push(title+'之前说好'+(/含税/.test(p.text)?'含税 ':' ')+fmt(p.amount)+' 封顶，麻烦把上限写在这一行。');
      else if(p.kind==='cabinet'){
        const missing=p.why?.startsWith('仍未写清')?p.why.slice(4,-1):'板材品牌、基材种类、五金包含范围';
        asks.push(title+'用的'+(missing==='基材种类、五金包含范围'?'是哪种板？铰链和滑轨都包在原价里吗？麻烦写在备注里。':'材料，麻烦再补一下'+missing+'。'));
      }else if(p.kind==='window'&&known(p.amount))asks.push(title+'说好的 '+p.amount+' 扇开启扇还含在原价里吗？麻烦写清数量和费用。');
      else if(p.kind==='remove'&&known(p.amount))asks.push(title+'这笔 '+fmt(p.amount)+' 约好取消了，能标一下改在哪一行吗？');
      else asks.push(title+'这项，麻烦把之前说好的内容写进报价备注。');
    }
    if(valid&&!unmatched&&[...m.oldFree].some(i=>!checks.some(p=>p.kind==='remove'&&p.status==='ok'&&p.old===oldRows[i])))asks.push('原单有几项这次没看到，麻烦标一下哪些取消了，哪些合在别的项目里。');
    const follow=asks.length?'新版收到了，还有几处想跟您确认一下。\n'+asks.map((s,i)=>(i+1)+'. '+s).join('\n'):'方便把这版报价和附件一起发我吗？我想在签字前再核对一遍。';
    return {orig,latest,delta,valid,unmatched,isolated,boundary,changes,checks,summary,follow,a,b,m,raised,reduced,ok:checks.length-pending.length,fallback}
  }

  const statusNames={ok:'已写清',partial:'只写了一部分',miss:'没有写清',review:'请确认'};
  const evidence=r=>r?`<small>${esc(r.ref)}　${esc(r.name)} · ${fmt(priceOf(r))}</small><p>${esc(r.note||'该行没有备注')}</p>`:'';
  const viewLine=(r,tag)=>`<div class="rv-evidence"><small>${tag} · ${esc(r.ref)}</small><b>${esc(r.name)}　${fmt(priceOf(r))}</b><p>${esc(r.qty??'数量待核')}${esc(r.unit)} × ${fmt(r.price)}　${esc(r.note||'无备注')}</p></div>`;
  const active=new WeakMap(),reviewDrafts=new WeakMap();
  function reviewLines(batch,pop,back){
    const keys=['项目名称','单位','数量','单价','合价','说明'];
    const html=`<div class="rv-lines"><p>按原页核对修改版。修改后请回到复审页确认待核项目。</p>
      <div class="rv-btns"><button class="primary" id="rvBackQuick">返回复审核对</button>
      <button id="rvLinePrev" class="quiet">上一组</button><small id="rvLineNum"></small><button id="rvLineNext" class="quiet">下一组</button></div>
      <div id="rvLineList"></div></div>`;
    pop('核对新版的 '+batch.rows.length+' 行',html,true);
    const $=id=>document.getElementById(id);
    const fieldsPerPage=12,cap=Math.ceil(batch.rows.length/fieldsPerPage);let page=0;
    const draw=()=>{
      $('rvLineNum').textContent=(page+1)+' / '+cap;
      $('rvLinePrev').disabled=page===0;$('rvLineNext').disabled=page===cap-1;
      $('rvLineList').innerHTML=batch.rows.slice(page*fieldsPerPage,(page+1)*fieldsPerPage).map((r,k)=>{
        const i=k+page*fieldsPerPage;
        return `<section><small>${esc(r.ref)}</small><div>${fields.map((key,j)=>`<label>${keys[j]}<input data-id="${i}" data-key="${key}" value="${esc(r[key])}" ${j>=2&&j<=4?'type="number" step="any"':'maxlength="640"'}></label>`).join('')}</div></section>`
      }).join('')
    };
    $('rvLineList').oninput=event=>{
      const el=event.target,k=el.dataset.key,r=batch.rows[+el.dataset.id];
      if(!fields.includes(k)||!r)return;
      r[k]=el.type==='number'?(known(el.valueAsNumber)?el.valueAsNumber:null):el.value;
      r.edited=true;r.intakeChecked=false
    };
    $('rvBackQuick').onclick=back;
    $('rvLinePrev').onclick=()=>{if(page>0){page--;draw()}};
    $('rvLineNext').onclick=()=>{if(page+1<cap){page++;draw()}};
    draw()
  }
  const supported=x=>Array.isArray(x?.rows)&&x.rows.length>0&&x.rows.length<=5000&&x.rows.every(r=>r&&typeof r.name==='string'&&['qty','amount','price'].every(k=>r[k]==null||known(r[k])));
  function render(root,st,opts={}){
    const {save=()=>{},notify=()=>{},pop,close,city=st.city}=opts,token={};
    active.get(root)?.aborter?.abort();
    active.set(root,token);
    const q=s=>root.querySelector(s);
    const can=allowedSample(st),rev=st.revision;
    const ready=supported(rev)&&(!rev.demo||can);
    const openButtons=`<div class="rv-btns"><input type="file" multiple hidden id="revFile" accept=".xlsx,.xls,.csv,.pdf,.jpg,.jpeg,.png,.webp,.bmp,.txt">
      <button type="button" class="${ready?'quiet':'primary'}" id="revChoose">${ready?'换一份改价单':'上传修改后的报价'}</button>
      ${pop?'<button type="button" class="quiet" id="revTotalOnly">只拿到总价</button>':''}
      ${ready&&!rev.demo&&pop&&close?'<button type="button" class="quiet" id="revRecheck">重看新版明细</button>':''}
      ${can&&(!ready||!rev.demo)?'<button type="button" class="quiet" id="revSample">试用模拟改价单</button>':''}</div>`;
    const persist=()=>{save();render(root,st,opts)};
    const show=async(files,recheck=false)=>{
      if(!files.length&&!recheck)return;
      const status=q('#revProgress'),btns=root.querySelectorAll('.rv-btns button');
      const controller=new AbortController();
      token.aborter?.abort();token.aborter=controller;
      const live=()=>active.get(root)===token&&token.aborter===controller&&!controller.signal.aborted&&root.isConnected&&!root.hidden;
      const cancel=q('#revCancel');
      cancel.hidden=false;
      cancel.onclick=()=>{controller.abort();cancel.hidden=true;btns.forEach(x=>x.disabled=false);status.textContent='已停止，之前的结果保留。'};
      status.textContent='正在读取修改版…';
      btns.forEach(x=>x.disabled=true);
      try{
        const r=recheck?(reviewDrafts.get(rev)||{}):await window.Intake.read(files,{progress:t=>{if(live())status.textContent=t},signal:controller.signal});
        if(recheck){
          r.rows=structuredClone(rev.rows);r.partial=rev.partial;r.declaredTotal=rev.declaredTotal;
          r.pages=rev.pages||[];r.subtotals=rev.subtotals||[];r.warnings=rev.intakeNotes||rev.warnings||[]
        }
        if(!live())return;
        if(!supported(r))throw Error('未识别到可复核的条目。请换成有表头和合计的完整文件。');
        const photos=r.pages?.length||0;
        const file=recheck?rev.file:files.length>1?files.length+' 张改价单照片':files[0].name;
        const intakeNotes=[...(r.warnings||[])];
        r.warnings=[...intakeNotes];
        const commit=(data,wasModal)=>{
          if(!live())return;
          st.revision={file,rows:structuredClone(data.rows),warnings:[...(data.warnings||[])],intakeNotes,declaredTotal:data.declaredTotal??null,
            partial:!!data.partial,pages:data.pages||[],subtotals:data.subtotals||[],pairs:recheck?rev.pairs:[],confirmed:recheck?rev.confirmed:undefined,demo:false};
          if(photos)reviewDrafts.set(st.revision,data);
          if(wasModal)close();
          persist()
        };
        const diag=window.Intake.diagnose(r);
        const verify=recheck||photos||r.partial||r.warnings?.some(w=>String(w).includes('OCR'))||diag.flags.length||diag.diffs.length;
        if(!verify){commit(r,false);return}
        if(!pop||!close)throw Error('当前页面无法核对修改版，请刷新后再试。');
        status.textContent='';
        const examine=()=>{
          window.Intake.quick(r,{city:city||'未选',pop:(title,html)=>pop('核对修改版 · '+title,html,false),
            full:()=>{},run:data=>commit(data,true)});
          const box=document.getElementById('iq');
          if(!box)return;
          box.classList.add('rv-review');
          const tip=box.querySelector('.iqTip');
          tip.textContent=photos?'核对页码和总计，特别留意相邻照片是否拍到了同一行。识别错误可就地更正。关闭窗口会保留上一份改价结果。':'先核对数字与原文，关闭窗口会保留上一份改价结果。';
          const run=box.querySelector('#iqRun');
          run.textContent=r.partial?'只看已读项目 →':'确认并对照改价 →';
          const full=box.querySelector('#iqFull');
          full.textContent='查看全部明细';
          full.onclick=()=>reviewLines(r,pop,examine);
          if(photos){
            const info=document.createElement('p');
            info.className='rv-pages-tip';
            info.textContent='已收到 '+photos+' 张，计入 '+r.pages.filter(p=>!p.error&&!p.duplicate).length+' 张。'+(r.partial?'有照片没读到，暂不计算净降。':perPageOnly(r)?'目前只读到各页小计，请在下一步补录纸质单最后的总计。':'请确认已选齐本次修改版的所有页面。');
            box.querySelector('.iqSum').after(info)
          }
        };
        examine()
      }catch(e){if(live())status.textContent=e.message||'请检查文件格式。'}finally{
        if(token.aborter===controller){cancel.hidden=true;btns.forEach(x=>x.disabled=false)}
      }
    };
    const top=`<div class="rv-top"><div><h2>${ready?esc(rev.file):'上传同一家公司的新报价'}</h2><p>${ready?'按项目名称和单位对照，点击改动可看原文。':'照片可以一次选多张，也可以用 PDF、Excel 或 CSV。'}</p></div>${openButtons}</div><div class="rv-reading"><p id="revProgress" role="status"></p><button type="button" id="revCancel" class="quiet" hidden>停止读取</button></div>`;
    const bind=()=>{
      q('#revChoose').onclick=()=>q('#revFile').click();
      q('#revFile').onchange=e=>{const files=Array.from(e.currentTarget.files||[]);e.currentTarget.value='';return show(files)};
      if(q('#revRecheck'))q('#revRecheck').onclick=()=>show([],true);
      if(pop&&q('#revTotalOnly'))q('#revTotalOnly').onclick=()=>window.Deal.quickAsk(pop,st);
      if(q('#revSample'))q('#revSample').onclick=()=>{st.revision=sample();persist()}
    };
    if(!ready){
      const n=Array.isArray(st.deal?.promises)?st.deal.promises.length:0;
      root.innerHTML=`<section class="rv-body">${top}<div class="rv-empty"><small>原报价　${esc(st.file)}</small><h3>${fmt(checkTotals(st).total)}　·　${st.rows.length} 行</h3><p>${n?'已有 '+n+' 条承诺等着核对。':'可直接对照两版金额。沟通后记录的承诺也会在这里核对。'}</p>

        <small>请把改价单的每一页都拍全，保留最后的总计行。不同公司的方案请到“核对原单”比价。</small></div></section>`;
      bind();return
    }
    const d=analyze(st);
    const amountLine=(t,tag)=>`<div><small>${tag}合计</small><b>${fmt(t.total)}</b><small>${t.manual?'手录合计':'票面合计'}　${fmt(t.declared)}</small></div>`;
    const warnings=[...d.a.message.map(x=>'原单 · '+x),...d.b.message.map(x=>'新版 · '+x)];
    const notices=[...d.a.notices.map(x=>'原单 · '+x),...d.b.notices.map(x=>'新版 · '+x)];
    const totalInput=(key,data,tag)=>!data.partial&&(!known(data.declaredTotal)||perPageOnly(data))?`<label>${tag}合计（元）<input type="number" min="0" max="9999999999" step="0.01" placeholder="按原件填写" id="rv-${key}" value="${known(rev.confirmed?.[key])?rev.confirmed[key]:''}"></label>`:'';
    const totals=totalInput('orig',st,'原单')+totalInput('latest',rev,'新版');
    const fillTotals=totals?`<details class="rv-match" ${d.valid?'':'open'}><summary>手动核对票面合计</summary><p>请看原件最后的总计行。这里仅用来检查漏读，不会替代明细。没有写总价时请留空。</p><form id="rvTotals" class="rv-pick">${totals}<button type="submit" class="quiet">比对明细与票面合计</button></form></details>`:'';
    const manualOptions=()=>{
      const options=(set,rows)=>[...set].map(i=>`<option value="${i}">${esc(label(rows[i]))}</option>`).join('');
      return `<details class="rv-match" ${d.m.candidates.size?'open':''}><summary>${d.m.candidates.size?'有 '+d.m.candidates.size+' 行可能改名，点开核对':'两行其实是同一项？手动配对'}</summary><p>只在施工部位和范围相符时合并展示。施工方案拆分或合成多行时，请保留原行并向对方确认。</p><div class="rv-pick"><label>原单未对应的行<select id="revOld">${options(d.m.oldFree,st.rows)}</select></label><label>新版未对应的行<select id="revNew">${options(d.m.newFree,rev.rows)}</select></label><button type="button" class="quiet" id="revMatch">确认为同一项目</button></div><div id="revCandidate"></div></details>`
    };
    const chk=(p,i)=>`<div class="rv-check"><div class="rv-split"><b>${esc(p.subject||'其他约定')}</b><em class="rv-${p.status}">${p.manual?'业主已核对':statusNames[p.status]}</em></div><p>${esc(p.text)}</p><p class="rv-why">${esc(p.why)}</p>
       ${p.row?'<div class="rv-cite">'+evidence(p.row)+'</div>':p.old?'<small>原单　'+esc(label(p.old))+'</small>':''}
       ${d.valid&&p.kind==='custom'&&p.row?'<button type="button" class="quiet" data-rv-ack="'+i+'">'+(p.manual?'改回待核':'我已对照原文，确认已写入')+'</button>':''}</div>`;
    const changeLine=(x,i)=>`<details class="rv-change"><summary><div class="rv-diff"><span><small>${esc(x.type)}${x.manual?' · 手动对应':''}</small><b>${esc(x.b?.name||x.a?.name)}</b></span>
      <span>${x.a?fmt(x.prev):'—'}　→　${x.b?fmt(x.next):'—'}</span><strong class="${x.delta>0?'rv-up':''}">${d.unmatched?'待配对':x.delta===0?'金额不变':signed(x.delta)}</strong></div></summary>
      <div class="rv-read">${x.a?viewLine(x.a,'原单'):''}${x.b?viewLine(x.b,'新版'):''}</div>
      ${x.manual?'<button type="button" class="quiet" data-rev-unlink="'+x.i+'">解除手动对应</button>':''}
      ${x.suggest!=null?'<button type="button" class="quiet" data-rev-pick="'+x.i+'">对照可能的新名称</button>':''}</details>`;
    const highlight=d.changes.find(x=>x.delta>0&&x.a&&x.b);
    const contrast=d.unmatched?d.boundary:d.valid&&(d.reduced>0||d.raised>0)?'调低或取消 '+fmt(d.reduced)+'，新增或上调 '+fmt(d.raised)+'。':'';
    const budget=st.deal?.pref?.budget;const ownerView=known(budget)&&budget>0&&d.valid?(d.latest>budget?'超出预算 '+fmt(d.latest-budget):'预算余量 '+fmt(budget-d.latest))+'。':'';const most='';
    const proof=d.valid&&highlight&&highlight.a.note&&highlight.a.note===highlight.b.note?
       `<div class="rv-proof"><strong>${esc(highlight.b.name==='工程管理'?'工程管理费':highlight.b.name)}多了 ${fmt(highlight.delta)}</strong>　原价 ${fmt(highlight.prev)}，现价 ${fmt(highlight.next)}。两版备注都是“${esc(highlight.b.note)}”。</div>`:'';
    const tally=d.valid?d.summary:'暂不判断降了多少';
    const locked=st.paid!==true&&typeof opts.unlock==="function";
    root.innerHTML=`<section class="rv-body">${top}
      <div class="rv-balance"><div class="rv-split"><small>原单 ${st.rows.length} 行　·　新版 ${rev.rows.length} 行</small><small>${d.valid&&d.unmatched?'仅对照总价':d.valid?'两版明细与票面合计相符':'请先复核原件'}</small></div>
        <h3>${tally}</h3><p>${d.valid?(locked?d.unmatched?d.boundary:'这里只统计新版中能对上的约定。请逐项核对金额和施工范围。':contrast+most+ownerView):'当前只显示已读取的明细。请核对各页、折扣与税费，确认后再判断差额。'}</p>
        <div class="rv-numbers">${amountLine(d.a,'原单')}${amountLine(d.b,'新版')}<div><small>已找到依据的约定</small><b>${d.checks.length?d.ok+' / '+d.checks.length+' 条':'未录入承诺'}</b><small>${d.fallback?'按模拟对话核对':locked?'对照本单沟通记录':'见下方逐条核对结果'}</small></div></div></div>
      ${locked?'':proof}
      ${warnings.length?'<div class="rv-warn">'+warnings.map(esc).join('<br>')+'</div>':''}
      ${notices.length?'<details class="rv-notes"><summary>识别说明与页码提醒 · '+notices.length+' 条</summary>'+notices.map(w=>'<p>'+esc(w)+'</p>').join('')+'</details>':''}
      ${fillTotals}
      ${locked ? (d.valid&&!d.unmatched?
       '<section class="rv-unit"><div class="rv-split"><div><h3>哪些费用变了？哪些约定还没写进去？</h3><p>查看每一笔改动、约定对应的原文和下一轮追问。签约前可以反复核对。</p></div><button id="rvUnlock" class="primary">逐项复审 · ¥49.9 / 套</button></div></section>':
       d.valid?'<section class="rv-unit"><h3>先请对方补明细</h3><p>请把这次调整的项目、金额和包含范围列出来，没变的部分请注明按原单执行。收到后我再确认总价。</p></section>':'') : `
      <div class="rv-cols">
      <section class="rv-unit"><div class="rv-split"><h3>承诺核对</h3><small>${d.fallback?'模拟承诺':'来自本单沟通'}</small></div>
      <p class="rv-desc">${d.checks.length&&d.unmatched?'总价下降也不能证明约定已经写进新报价。':d.checks.length?'每项都列出谈好的条件和新版里的对应内容。':'当前没有待对照的承诺。沟通后可带着书面回复回来核对。'}</p>
      ${d.checks.map(chk).join('')}
      <div class="rv-reply"><label>可以直接发给施工方<textarea id="revDraft" rows="8" spellcheck="false">${esc(d.follow)}</textarea></label><div class="rv-split"><small>可编辑，不自动发送</small><button type="button" id="revCopy" class="primary">复制追问</button></div></div></section>
      <section class="rv-unit"><div class="rv-split"><h3>报价变化</h3><small>${d.unmatched?'待核对明细':d.changes.length+' 处 · 展开看原文'}</small></div>
      <p class="rv-desc">${d.m.links.size} 行已对应，原单 ${d.m.oldFree.size} 行和新版 ${d.m.newFree.size} 行未配对。未对应的行也可能改名、合并或漏读。</p>
      ${!d.isolated&&d.m.oldFree.size&&d.m.newFree.size?manualOptions():''}
      <div class="rv-rows" id="rvRows"></div><button id="revMore" type="button" class="quiet" hidden>查看更多变化</button>
      <p class="rv-desc">${d.unmatched?d.isolated?'打包项目和原单的逐项报价不能直接配对。拿到完整清单后，请点“换一份改价单”。':'先在上方对照同一项的两种写法，或请对方提供分项清单。':d.changes.length?'按名称及单位自动对应唯一的项目。未配对行分别计入新出现和新版未列，净差额按两版已读合计计算。':'没有发现可比行的金额或说明变化。'}</p></section></div>`}</section>`;
    bind();
    function bindTotals(){
    if(q('#rvTotals'))q('#rvTotals').onsubmit=event=>{
      event.preventDefault();const confirmed={};
      for(const key of ['orig','latest']){
        const el=q('#rv-'+key);if(el&&known(el.valueAsNumber))confirmed[key]=el.valueAsNumber
      }
      rev.confirmed=confirmed;persist()
    };
    }
    if(locked){
      bindTotals();
      if(q('#rvUnlock'))q('#rvUnlock').onclick=()=>opts.unlock();
      return
    }

    root.querySelectorAll('[data-rv-ack]').forEach(btn=>btn.onclick=()=>{
      const i=Number(btn.dataset.rvAck),c=d.checks[i];
      if(!c?.row||c.kind!=='custom')return;
      if(!Array.isArray(rev.ack))rev.ack=[];
      rev.ack[i]=c.manual?null:confirmationKey(c);persist()
    });
    bindTotals();
    const list=q('#rvRows');
    let shown=0;
    function more(){
      list.insertAdjacentHTML('beforeend',d.changes.slice(shown,shown+35).map(changeLine).join(''));
      shown+=35;
      q('#revMore').hidden=shown>=d.changes.length
    }
    more();q('#revMore').onclick=more;
    const pairArray=()=>Array.isArray(rev.pairs)?rev.pairs:[];
    const pick=()=>{
      const i=Number(q('#revOld').value),j=Number(q('#revNew').value);
      q('#revCandidate').innerHTML=`<div class="rv-read">${viewLine(st.rows[i],'原单')}${viewLine(rev.rows[j],'新版')}</div>`
    };
    const suggest=()=>{
      const i=Number(q('#revOld').value);
      if(d.m.candidates.has(i))q('#revNew').value=String(d.m.candidates.get(i));
      pick()
    };
    if(q('#revOld')){
      if(d.m.candidates.size)q('#revOld').value=String(d.m.candidates.keys().next().value);
      suggest();q('#revOld').onchange=suggest;q('#revNew').onchange=pick;
      q('#revMatch').onclick=()=>{
        const i=Number(q('#revOld').value),j=Number(q('#revNew').value);
        if(!d.m.oldFree.has(i)||!d.m.newFree.has(j))return;
        rev.pairs=[...pairArray(),{i,j,left:byName(st.rows[i]),right:byName(rev.rows[j])}];persist()
      }
    }
    list.onclick=ev=>{
      const node=ev.target.closest('button');if(!node)return;
      if(node.dataset.revUnlink!==undefined){
        const i=+node.dataset.revUnlink;rev.pairs=pairArray().filter(p=>p&&p.i!==i);persist()
      }else if(node.dataset.revPick!==undefined){
        q('#revOld').closest('details').open=true;q('#revOld').value=node.dataset.revPick;suggest();q('#revOld').focus()
      }
    };
    q('#revCopy').onclick=async()=>{
      const field=q('#revDraft');
      try{await navigator.clipboard.writeText(field.value);notify('追问已复制，请核对后自行发送。');q('#revCopy').textContent='已复制'}
      catch{field.focus();field.select();notify('已选中草稿，请手动复制。');q('#revCopy').textContent='已选中，请复制'}
    }
  }
  return {render,sample,samplePromises,analyze,allowedSample}
})();
