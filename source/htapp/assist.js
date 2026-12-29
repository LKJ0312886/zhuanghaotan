'use strict';
window.Assist=(()=>{
 const $=s=>document.getElementById(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const cash=v=>window.auditQuote.money(v),fmt=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:2});
 // 顺序为半包、全包。资料中的单价用于整单量级参考，不进入行级差额。
 const prices={
  上海:{bands:[[795,1261],[1334,2324]],label:'中档',date:'2026-08-18',id:363872,scope:'半包侧重施工与辅材。全包包含主材、施工等。'},
  杭州:{bands:[[700,900],[1200,1800]],label:'中等',date:'2025-12-08',id:348860,scope:'半包按人工与辅料计，全包另含主材。'},
  成都:{bands:[[691,1149],[1083,2025]],label:'毛坯中档',date:'2026-08-06',id:362810,scope:'以毛坯房为基础，旧房另看拆旧和修复费用。'},
  北京:{bands:[[565,820],[1130,1850]],label:'施工基准',date:'2026-03-01',id:355548,scope:'含基础拆除和袋装垃圾运至小区指定点，不含电梯费与物业押金。'}
 };
 const link=r=>'<a target="_blank" rel="noopener" href="https://www.to8to.com/yezhu/z'+r.id+'.html">土巴兔 · '+r.date+' ↗</a>';
 const ranges=()=>'<h3>每平方米参考 · 元 / ㎡</h3>'+Object.entries(prices).map(([c,r])=>'<p><b>'+c+' '+r.label+'</b>　半包 '+r.bands[0].join('–')+'　全包 '+r.bands[1].join('–')+'　'+link(r)+'</p>').join('')+'<p>取各城市文章明列的区间。属于商业平台资料，未逐笔验证成交记录。各地分档、户型和包项不同，不能跨城套用。按输入建筑面积试算，原文面积算法未明确时须核对。未用于计算议价差额。</p>';
 function sizeResult(st,h){
  const a=st.audit,n=Number(h.area),band=prices[h.city],i=['半包','全包'].indexOf(h.pack),bud=st.deal.pref.budget;
  if(!Number.isFinite(n)||n<=0||n>99999)return ['输入建筑面积，看看每平米多少钱','以房本建筑面积为准，半包含人工和辅料，全包通常还含主材。'];
  const onlySubtotals=st.pages?.filter(p=>!p.error&&!p.duplicate)||[];
  if(st.partial||a.unknown||a.total<=0||st.declaredTotal!=null&&Math.abs(st.declaredTotal-a.total)>.02||st.warnings.some(t=>/漏页|漏行|未读到|漏读|识别失败|导入时有.*复核|导入时相差/.test(t))
    ||onlySubtotals.length>0&&(!st.declaredTotal||!onlySubtotals.some(p=>p.total===st.declaredTotal)))return ['整单金额待核','先确认页数、漏行、税费及优惠，明细合计需与原单一致。'];
  const v=Math.round(a.total/n*100)/100;
  const unit=cash(v)+' / ㎡',personal=bud?'个人预算折合 '+cash(bud/n)+' / ㎡，'+(Math.abs(a.total-bud)<.005?'与报价一致':(a.total>bud?'每平超出 ':'每平结余 ')+cash(Math.abs(a.total-bud)/n))+'。':'';
  if(!band||i===-1)return [unit+'　'+(!band?'暂缺同城区间':'选半包或全包看区间'),personal||'先看整单折合价，柜体、封窗、拆旧是否打包会影响比较。'];
  const [l,u]=band.bands[i],result=v>u?'高于参考上沿 '+fmt(v-u)+' 元/㎡':v<l?'低于参考下沿 '+fmt(l-v)+' 元/㎡':'在参考区间内';
  return [unit+'　'+result,h.city+' '+band.label+h.pack+' '+fmt(l)+'–'+fmt(u)+' 元/㎡　'+link(band)+'　'+(v>u?'先拆开看定制、拆旧和升级费。':v<l?'先查主材、清运有无漏列。':'仍需核对定制和拆旧范围。')];
 }
 function overview(st,pop,save){
  const a=st.audit,city=st.city.replace(/市$/,'');
  const h=st.unitInfo??={area:st.sample?'100':'',pack:st.sample?'全包':'',city:Object.hasOwn(prices,city)?city:'',base:st.city};
  if(h.base!==st.city){h.city=Object.hasOwn(prices,city)?city:'';h.base=st.city}
  const opts=arr=>arr.map(x=>'<option>'+x+'</option>').join('');
  $('areaPanel').innerHTML=`<div class="htSq">
    <div class="sqTitle"><b>每平方米报价</b><small>${st.sample?'模拟设置 · 可改':'按建筑面积折算'}</small></div>
    <div class="sqInputs"><label>建筑面积 <input id="unitArea" aria-label="建筑面积" type="number" inputmode="decimal" min=".01" max="99999" step=".01" placeholder="如 100"> ㎡</label>
    <select id="unitPack" aria-label="承包方式"><option value="">承包方式</option>${opts(['半包','全包','其他'])}</select>
    <select id="unitCity" aria-label="单平参考城市"><option value="">${city&&city!=='未选'&&!Object.hasOwn(prices,city)?esc(city):'其他城市'}</option>${opts(Object.keys(prices))}</select></div>
    <div class="sqResult" aria-live="polite"><strong id="sqMain"></strong><small id="sqSmall"></small></div>
    <button class="link" id="sqInfo">金额怎么算 ↗</button>
  </div>`;
  const recalc=()=>{const [main,small]=sizeResult(st,h);$('sqMain').textContent=main;$('sqSmall').innerHTML=small};
  for(const [id,k] of [['unitArea','area'],['unitPack','pack'],['unitCity','city']]){
   $(id).value=h[k];$(id)[k==='area'?'oninput':'onchange']=()=>{h[k]=$(id).value;recalc();save()}
  }
  recalc();
  $('sqInfo').onclick=()=>{
   const r=prices[h.city],n=+h.area,ok=n>0&&n<=99999&&!$('sqMain').textContent.includes('待核');
   pop('这几个数字怎么算',`<div class="calcDetail"><h3>每平米总价</h3><p>${ok?cash(a.total)+' ÷ '+fmt(n)+' ㎡ ＝ '+cash(a.total/n)+' / ㎡':'明细合计 ÷ 建筑面积。总额与面积完整后显示。'} ${ok&&st.deal.pref.budget?'你的预算折合 '+cash(st.deal.pref.budget/n)+' / ㎡。':''}</p>
   <p>${r?esc(h.city)+' · '+r.scope+' '+link(r):'没有对应城市资料时，只计算本单价格与个人预算。'} 这里使用商业平台区间，建筑面积和套内面积不能混算。请核对定制柜、封窗、软装、拆旧是否包含，参考城市只影响单平提示。</p>
   <h3>逐项单价对照</h3><p>能直接比价的有 ${a.match} 行，合计 ${cash(a.matchedValue)}，占已读金额 ${a.total>0?(100*a.matchedValue/a.total).toFixed(2)+'%':'待核'}。其余项目仍会检查重复收费、范围和结算条件。</p>
   <h3>需核对的项目合计 · ${cash(a.flaggedValue)}</h3>
   <p>${a.issues.length} 处提示涉及 ${a.flagged.length} 行明细，同一行只算一次。只累加已知的正数金额，含大额项目，和大额项目有重合，不能相加，也不代表能省的钱。</p>
   ${a.flagged.map(i=>'<div class="row"><span>'+esc(st.rows[i].ref)+'　'+esc(st.rows[i].name)+'</span><b>'+cash(window.auditQuote.amountOf(st.rows[i]))+'</b></div>').join('')}</div>`)
  }
 }
 // 按句取证，遇到否定、条件、疑问、单价描述，不把建议当作约定。
 const clean=t=>String(t).normalize('NFKC').replace(/\s/g,'').replace(/(\d),(?=\d{3}(?!\d))/g,'$1');
 const uncertain=/[?？]|吗|么$|吧$|能否|是否|要不要|不含|不包|不封|无上限|不设|没说|没答应|不承诺|不保证|无法|不能|不行|不可以|不取消|不减|暂|预估|大概|大约|左右|预计|考虑|建议|争取|申请|再说|再看|试试|如果|的话|可能|另[收算计付加]|另外|按实|单价|每[米扇平套个]|起步|起价|待定|不确定|为准|不一定|[/%％]|未确认|不提供|不补|不写|不包括|不支持|不同意|做不到|没法|除非|视情况/;
 const count=t=>/^[一二两三四五六七八九十]$/.test(t)?'零一二三四五六七八九十'.indexOf(t.replace('两','二')):+t;
 function capWarning(text){
  const parts=String(text).split(/[。；;！!\r\n,，]+/).map(clean).filter(Boolean);
  const newItem=/^(?:阳台|封窗|门窗|主卧|衣柜|柜体|厨房|瓷砖|地砖|五金|墙面|客厅|腻子|管理费|设计费)/;
  for(let i=0;i<parts.length;i++){
   const here=parts[i];
   if(!/水电|电路改造/.test(here)||!/封顶|上限|不超|最高|最多|包死/.test(here))continue;
   let end=i+1;
   while(end<parts.length&&!newItem.test(parts[end]))end++;
   const start=i&&/开槽|打孔|穿线|税费|布线|水电|材料费|人工费/.test(parts[i-1])?i-1:i;
   const excerpt=window.auditQuote.capScope(parts.slice(start,end).join('，'));
   if(excerpt)return excerpt
  }
  return ''
 }

 // 提取动作、对象、部位、赠品数量和尺寸，后续用实际清单找证据。
 const roomName=/(?:全屋|全房|全套|客餐厅|客厅|餐厅|厨房|卫生间|主卧|次卧|客卧|卧室|书房|儿童房|主卫|次卫|走廊|玄关|阳台|储藏室|衣帽间|浴室|露台|入户)/;
 const normalized=x=>clean(x||'').toLowerCase().replace(/全房|全套/g,'全屋').replace(/厨下/g,'厨房').replace(/美縫|美缝剂施工/g,'美缝').replace(/拉蓝/g,'拉篮').replace(/壁砖/g,'墙砖').replace(/地板砖/g,'地砖').replace(/水龙头/g,'龙头').replace(/抽屉轨道/g,'滑轨').replace(/防臭地漏/g,'地漏').replace(/(?:×|✕|＊|\*|乘以|乘)(?=\d)/g,'x');
 const gratis=/(?:无偿|免费|免收|赠送|赠品|赠与|加赠|附赠|赠(?=[一二两三四五六七八九十\d])|奉送|白送|(?:多|再|另|额外|加|随单)?送(?:给)?(?:你|您)?(?:了)?|不(?:再|用|需|会)?(?:额外|另行|另外|另)?(?:加钱|加价|涨价|加费|收费|计费|收钱|收取?费用|收费用|收|付费|计价|补差价)|免(?:费|单|加价|差价)|零元|原价不变|价格不变|不变价)/;
 const grade=/升级(?:成|至|为|到)?|换成|改成|更换为|改用|换为/;
 const measure=/(?:\d+(?:\.\d+)?|[一二两三四五六七八九十]{1,3})(?:个|只|组|套|对|副|件|把|樘|扇|支|块|盏|根|条|张|台|瓶|盒|层|米|平方米|平米|平|m2|m²|㎡|幅|床)/;
 const flags=/连纹|通铺|哑光|亮光|岩板|柔光|防滑|钢化|磨砂|全瓷|阻尼|静音|防臭|纯铜|烤漆|双层|恒温|加厚|抗菌|无缝|超白|304不锈钢|[Ee][01]|[Ee][Nn][Ff]/g;
 const dspec=/\d+(?:\.\d+)?(?:mm|毫米)?x\d+(?:\.\d+)?(?:mm|毫米)?/;
 const units=u=>u.replace(/^(?:平米|平|m2|m²|㎡)$/,'平方米').replace(/^只$/,'个');
 const quantity=t=>{
   const v=t.match(measure)?.[0];if(!v)return null;
   const [,n,u]=v.match(/^([0-9.一二两三四五六七八九十]+)(.+)$/);
   const [a,b]=n.split('十');
   const value=b==null?count(n):(a?count(a):1)*10+(b?count(b):0);
   return value>0&&Number.isFinite(value)?{value,unit:units(u)}:null
 };
 function excluded(t){
  const rest=t.replace(new RegExp(gratis,'g'),'');
  return /未送|不(?:再|能|会|予|是|保证|可|给|提供|含|包)?(?:送|赠|免费|升级|免单)|没(?:有)?(?:送|赠|免费)|不(?:再|可|能)?(?:承诺|保证)|并非|非免费|不含|未含|未包|不包括|不赠|不包|不能|仅送|仅限|需另|临时|暂定|部分|待定|另(?:行|外)?(?:收|算|计|加|购|付|做预算|结算|议)|另需|自费|自理|加(?:收|价|钱)|涨价|补差|收费|加\d+元|运费自付|加购|多收|额外付|以.{0,8}为准|[?？]/.test(rest)||/(?:不|未|免于|不能|不再|不给|不会|没|不予|不保证|并非|非|不含|不包|取消|拒绝|不是)(?:再|多)?(?:免费|赠送|送|赠|升级|不加钱)|不免费|没说|无赠品|不提供|单价另/.test(t)
 }
 function benefit(text){
   const raw=clean(text||'');
   if(raw.length>600||!gratis.test(raw)||excluded(raw)||/送货|配送|运输|寄送|送达|送到|送上楼|包邮|保修期|如果|可能|申请|争取|考虑|建议|是否|疑问|吗|吧$|能否|大概|满足|尚未|确认后|预估|待批/.test(raw))return null;
   const t=normalized(raw).replace(/^(?:[\u3400-\u9fff]{0,4}(?:哥|姐|先生|女士|老师|总|老板|师傅))?(?:您|你)?(?:放心|别担心|别着急|不用担心)/,'');
   // 复合对象或两套尺寸无法分清归属时，保留原话，避免把一项的数量套用到另一项。
   if((t.match(new RegExp(dspec,'g'))||[]).length>1||(t.replace(dspec,'').match(new RegExp(measure,'g'))||[]).length>1)return null;
   const room=t.match(roomName)?.[0]||'';
   const size=t.match(dspec)?.[0].replace(/毫米|mm/g,'')||'';
   const qty=quantity(t.replace(dspec,''));
   const type=grade.test(t)||size&&!/送|赠/.test(t)?'upgrade':'gift';
   // 以赠送动作的前后两侧提取名词，优先保留明确说出的材料、物件或工序。
   const cut=t.replace(roomName,'').replace(/^.{2,8}(?:里面|里|上面|下面|内|中)(?=(?:另外|多|再|加|另|额外)?(?:送|赠))/,'').replace(dspec,'').replace(measure,'')
    .replace(/^(?:这边|我们|咱们|我|再给你|给您|给你|帮你|帮您|这个|那个|把|还会|本次|这次|确实|都能|房子|家里|可以|同意)+/,'')
    .replace(new RegExp(gratis,'g'),'').replace(grade,'').replace(/^(?:给你|给您|全部|额外|另外|额|多|再|加|赠|含|的|会|做|装|包|也|再加|可|安装|了)+/,'')
    .replace(/(?:一起|这项|这一项|部分|的|就|了|是|给你|给您|全部|都|也|可以|给|费|价格|价钱|我们|包|服务|按原价|原价|免费)+$/,'')
    .replace(/[:，,。！!]/g,'');
   let item=cut;
   const specs=[];
   for(const key of t.match(flags)||[]){
    if(item.replace(key,'').length>=2&&item.includes(key)){item=item.replace(key,'');specs.push(key)}
    else if(!item.includes(key))specs.push(key)
   }
   item=item.replace(/^(?:做|送|的|个|换|多余的)+/,'').replace(/(?:费用|赠|这一项|做成|改为|做|为|按|变|至|到|改|换)+$/,'');
   if(item.length<2||item.length>24||/^(?:材料|升级|一个|方案|服务|价格|费用|清单|水电|安装|人工|五金|处理|标准|都能|放心|全包|全部|一起|也行|可以|一下|随便|品牌|老板|明天|优惠|配套)$/.test(item)||/(?:\d{3,}元|[，,;；!?？<>])/u.test(item))return null;
   if(!/送|赠|免费|无偿|免单|不加钱|不加价|不收费|不另收|不另计|不收钱|不收取/.test(t)&&!size&&!grade.test(t))return null;
   return {type,room,item,qty,size,specs:[...new Set(specs)],extra:/(?:多|额外|再|加|另)送|加赠/.test(raw)}
 }
 function itemMention(term,text){
   const t=normalized(text),it=term.item;
   if(it==='瓷砖')return /(?:瓷砖|地砖|墙砖)(?!胶|美缝|踢脚|拆|填缝)/.test(t);
   if(t.includes(it))return true;
   if(it==='地砖美缝'||it==='瓷砖美缝')return /(?:地砖|瓷砖)?美缝/.test(t)&&!/墙砖美缝/.test(t);
   return false
 }
 function locate(term,rows,notes=false){
  return rows.flatMap((r,i)=>{
    const name=normalized(r.name),s=name+(notes?'，'+normalized(r.note):'');
    const area=s.match(roomName)?.[0]||'';
    if(term.room&&term.room!==area&&area)return [];
    if(!itemMention(term,s)||/拆除|铲除|拆旧|搬运|清运/.test(name))return [];
    return [{i,r,area}]
  })
 }
 const benefitLabel=t=>[t.room+t.item,t.size.replace('x','×'),...t.specs,t.qty?t.qty.value+t.qty.unit:'',t.type==='upgrade'?'升级不加钱':t.extra?'额外赠送':'免费'].filter(Boolean).join(' · ');

 function extract(text,rows){
  const parts=String(text).split(/[。；;！!\r\n]+/).map(s=>s.trim()).filter(Boolean),out=[];
  const limited=capWarning(text);
  for(const sentence of parts){
   if(/如果|除非|前提是|条件是|仅限|满足.*才|假如|只要.*就|不是说|还没确定|别当真/.test(sentence))continue;
   const chunks=sentence.replace(/(\d)[,，](?=\d{3}(?!\d))/g,'$1')
    .replace(/(元|块|扇|五金|送(?:给)?(?:你|您)?了|不加钱|免费)\s+(?=[\u3400-\u9fff]{2})/g,'$1，')
    .split(/[，,]|(?:然后|并且|以及|同时|、)(?=[^，,。；;、]{0,18}(?:赠|送|免费|不加钱|升级|取消|封顶|开启扇))/);
   for(let j=0;j<chunks.length;j++){
    const part=chunks[j].trim(),t=clean(part),next=clean(chunks[j+1]||'');
    const safe=t.replace(/不(?:再|用|需|会)?(?:另行|另外|额外|另)(?:收费|加价|收取|加钱|计费|收|算|计)/g,'免费');
    if(!t||t.length>600||uncertain.test(safe)||/没法|非承诺|不算|并非|不是|待确认|待审批|要审批|未必|没确认|不做保证|没定|不敢|没承诺|不愿|行不行|可不可以|不可能|不能保证|还得|[~～]|[0-9][至到-][0-9]/.test(t)||/^(?:但|不过|前提|仅|只限|除外|以实际|不保证|不一定|不能|做不到|另算|另计|具体|要看|需申请|能行吗|可以吗|能否|还得|待确认|要申请|暂|只是|不承诺|最终按|最后按|按实|还要|不算|得问)/.test(next)||/^(?:如果|建议|暂定|还得|要是|假设|考虑|申请|希望|麻烦|能否)/.test(clean(chunks[j-1]||'')))continue;
    // 范围例外常常单写在下一句。先看相关上下文，再判断是否能当成无条件承诺。
    if(/水电|电路改造/.test(t)&&/封顶|上限|不超|最高|最多|包死/.test(t)&&limited)continue;
    let kind,alias,amount;
    const num=[...t.matchAll(/(\d+(?:\.\d+)?)(万|千)?(?:元|块)?/g)];
    const yuan=num.length===1?+num[0][1]*(num[0][2]==='万'?10000:num[0][2]==='千'?1000:1):null;
    const win=t.match(/(?:含|包|送|保留|开|有|配|带)(?:了|括|共|足|免费|原价|开启扇|可开|能开|可开启|开启|:|为)*([一二两三四五六七八九十]|\d+)(?:扇|个|樘)/)||t.match(/([一二两三四五六七八九十]|\d+)扇(?:开启扇|窗|开窗)?(?:原价|全部|都|已)*(?:含|包)/);
    if(/水电|电路改造/.test(t)&&/(?:封顶|上限|不超|最高|最多|包死)/.test(t)&&yuan>0&&!/\d[米个点天平方项路]|每|人工费|材料费|仅含|另外|还需|未含|预收|只含|另付|不含税/.test(t)){kind='cap';alias=/水电|电路改造/;amount=yuan}
    else if(/封窗|开启扇|开窗|窗户|窗扇|能打开的窗/.test(t)&&win&&/含|包|送|原价|免费/.test(t)&&!/多加|升级|加价|增配|另买/.test(t)){kind='window';alias=/封窗|外窗|窗户|窗扇/;amount=count(win[1]);if(!Number.isInteger(amount)||amount<=0||amount>500)continue}
    else if(/取消|去掉|删掉|免掉|减掉|减去|不再单列|不重复收|核减|扣掉/.test(t)&&yuan>0&&!/部分|优惠|折扣|先减/.test(t)){kind='remove';amount=yuan;alias=/腻子|批灰/.test(t)?/批腻子|刮腻子|批灰/:null}
    else if(/衣柜|柜体|柜子|橱柜|定制柜/.test(t)&&/补|列|写|标|注明|提供/.test(t)&&/品牌|牌子/.test(t)&&/基材|板芯/.test(t)&&/五金/.test(t)){kind='cabinet';alias=/衣柜|橱柜|定制柜|柜体/}
    else if(gratis.test(t)){
     const term=benefit(part);
     if(term){
       if(/^(?:不送|不含|未含|需加|要加|运费另|安装另|另收|收费|另付|另加|另算|要交|需补|每(?:套|张|件|米|个|扇|只|平方米)(?:另|加|收|补))/.test(next))continue;
       const matches=locate(term,rows);
       const unique=matches.length===1&&(!term.room||matches[0].area===term.room);
       const v={kind:'benefit',subject:unique?matches[0].r.name:term.room+term.item,term,
        awaitingLine:!unique,text:part,source:sentence};
       if(!out.some(x=>same(x,v)))out.push(v);
       continue
     }
     if(excluded(t)||/送|赠|升级|不加钱/.test(t))continue;
     if(/免费|不另收费/.test(t))kind='custom'
    }
    else if(/已含|原价含|免费|不另收费|不加钱|不另收|承诺|保证|补齐|写明|包含/.test(t)&&!/升级|加价|封顶|上限/.test(t)){kind='custom'}
    if(!kind||amount>999999999)continue;
    const byName=rows.filter(r=>clean(r.name).length>=2&&t.includes(clean(r.name))).sort((a,b)=>b.name.length-a.name.length);
    let hits=byName.length?byName.filter(r=>r.name.length===byName[0].name.length):alias?rows.filter(r=>alias.test(clean(r.name))):[];
    if(!byName.length&&amount&&kind==='remove'){
     const priced=hits.filter(r=>Math.abs(window.auditQuote.amountOf(r)-amount)<.005);
     if(priced.length)hits=priced;
    }
    if(!hits.length&&kind==='custom')continue;
    if(hits.length===1&&kind==='remove'&&Math.abs(window.auditQuote.amountOf(hits[0])-amount)>.005)kind='custom';
    const subject=hits.length===1?hits[0].name:'';
    const v={kind,subject,amount,text:part,source:sentence};
    if(!out.some(x=>same(x,v)))out.push(v)
   }
  }
  return out
 }
 function same(a,b){if(a.kind==='benefit'&&b.kind==='benefit')return a.subject===b.subject&&clean(a.text)===clean(b.text);return a.kind===b.kind&&a.subject===b.subject&&a.amount===b.amount&&((a.kind!=='custom'&&a.subject)||clean(a.text)===clean(b.text))}
 const labels={benefit:'赠送或升级',cap:'水电封顶',remove:'取消单列',window:'原价包含',cabinet:'柜体用料',custom:'人工对照'};
 function candidates(st){
  const ps=st.deal.pending||[];
  if(!ps.length)return '';
  return `<section id="splitReplies"><div class="row"><b>共 ${ps.length} 条，逐项核对</b><small>请对照上方原话，取消勾选不确定的内容</small></div>
  ${ps.map((p,i)=>`<div class="pickLine"><label><input type="checkbox" data-pick="${i}" ${p.checked!==false&&p.subject?'checked':''}><span><b>${esc(p.kind==='benefit'&&benefit(p.text)?benefitLabel(benefit(p.text)):labels[p.kind])} ${p.amount?esc(p.kind==='window'?p.amount+' 扇':cash(p.amount)):''}</b>　${esc(p.text)}</span></label><select data-pair-row="${i}" aria-label="第 ${i+1} 条对应项目"><option value="">选择对应项目</option>${p.kind==='benefit'?'<option value="later" '+(p.awaitingLine?'selected':'')+'>等新版补列或注明</option>':''}${st.rows.map((r,j)=>'<option value="'+j+'" '+(r.name===p.subject&&(!p.rowRef||r.ref===p.rowRef)&&!p.awaitingLine?'selected':'')+'>'+esc((r.ref?r.ref+'　':'')+r.name)+'</option>').join('')}</select></div>`).join('')}
  <div class="actions"><button class="primary" id="confirmBatch">记下勾选的约定</button><button class="link" id="skipBatch">先不记录</button></div><small id="pickMsg" role="status">没有对应行时选“等新版补列或注明”。原单有多个同名项目时，请查看行号。</small></section>`
 }
 function bind(st,redraw){
  const d=st.deal;if(!$('splitReplies'))return;
  const checks=Array.from(document.querySelectorAll('[data-pick]')),menus=Array.from(document.querySelectorAll('[data-pair-row]'));
  checks.forEach((c,i)=>{
   c.onchange=()=>d.pending[i].checked=c.checked;
   menus[i].onchange=()=>{const p=d.pending[i],term=benefit(p.text);p.awaitingLine=menus[i].value==='later'&&!!term;p.subject=p.awaitingLine?term.room+term.item:st.rows[menus[i].value]?.name||'';p.rowRef=st.rows[menus[i].value]?.ref||'';c.checked=!!menus[i].value;c.onchange()}
  });
  $('skipBatch').onclick=()=>{d.pending=[];d.reviewChosen=true;d.notice='没有添加新约定。原话保留在沟通记录里。';redraw()};
  $('confirmBatch').onclick=()=>{
   const picked=checks.flatMap((c,i)=>c.checked?[d.pending[i]]:[]);
   if(!picked.length||picked.some(p=>!p.subject))return $('pickMsg').textContent='请勾选需要复审的内容，并选好原报价项目。';
   const n=d.promises.length;
   for(const p of picked)if(!d.promises.some(q=>same(p,q)))d.promises.push({...p});
   d.pending=[];d.reviewChosen=true;d.notice='已记下 '+(d.promises.length-n)+' 条。收到新报价后，下面这些条件可以逐条对照。';redraw();
  }
 }
 return {benefit,benefitLabel,locate,normalized,excluded,quantity,units,itemMention,capWarning,overview,sizeResult,ranges,extract,candidates,bind,same}
})();

