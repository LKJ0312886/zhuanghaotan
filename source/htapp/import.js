'use strict';
window.QuoteImport=(()=>{
 // In the web build load the document readers only when a file needs them.
 // The self-contained download and source distribution already have them.
 function loadReaders(){
  if(window.QAImportAssets)return Promise.resolve(window.QAImportAssets);
  return once('readers',()=>new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   const fail=()=>reject(Error('未能加载文件识别组件。请重试或粘贴报价明细。也可以使用完整离线版。'));
   const timer=setTimeout(fail,45000);
   script.src='vendor/import-deps.js';
   script.onload=()=>{clearTimeout(timer);if(window.QAImportAssets)resolve(window.QAImportAssets);else fail()};
   script.onerror=()=>{clearTimeout(timer);fail()};
   document.head.append(script);
  }));
 }
 const libs=new Map();
 const utf=new TextDecoder('utf-8');
 const cls=v=>String(v??'').replace(/\uFEFF/g,'').replace(/\s+/g,' ').trim();
 async function bytes(id){
  const assets=await loadReaders();
  if(!assets||!Object.hasOwn(assets,id))throw Error('找不到本地导入组件，请使用完整的离线版。');
  if(!globalThis.DecompressionStream)throw Error('请使用支持离线解压的新版 Chrome 或 Edge。');
  const raw=atob(assets[id]),compressed=new Uint8Array(raw.length);
  for(let j=0;j<raw.length;j++)compressed[j]=raw.charCodeAt(j);
  return new Uint8Array(await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 }
 const codeUrl=parts=>URL.createObjectURL(new Blob(parts,{type:'text/javascript'}));
 const once=(id,f)=>{if(!libs.has(id))libs.set(id,Promise.resolve().then(f).catch(e=>{libs.delete(id);throw e}));return libs.get(id)};
 function js(id){
  return once(id,async()=>new Promise(async(resolve,reject)=>{
   try{
    const script=document.createElement('script');script.src=codeUrl([await bytes(id)]);script.async=false;
    script.onload=()=>{URL.revokeObjectURL(script.src);resolve()};script.onerror=()=>{URL.revokeObjectURL(script.src);reject(Error('加载离线识别组件失败。'))};document.head.append(script)
   }catch(e){reject(e)}
  }))
 }
 async function pdfjs(){return once('pdfjs',async()=>{
   const pdfUrl=codeUrl([await bytes('pdf')]),worker=codeUrl([await bytes('pdfworker')]);
   const pdf=await import(pdfUrl);pdf.GlobalWorkerOptions.workerSrc=worker;
   return pdf
 })}
 class PdfLocalResources{
  async fetch({kind,filename}){
   if(kind!=='cMapUrl'||!filename.endsWith('.bcmap'))throw Error('仅加载内置字符映射。');
   return await bytes(filename)
  }
 }
 async function timeout(p,seconds,text){
  let timer;
  try{return await Promise.race([p,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error(text)),seconds*1000)})])}finally{clearTimeout(timer)}
 }
 async function newOCR(notify){
  notify('正在准备本机中文识别组件…');
  await js('tess');
  const workerPath=codeUrl([await bytes('core'),'\n;',await bytes('tessworker')]);
  try{
   const model=await bytes('chi_sim');
   const worker=await timeout(window.Tesseract.createWorker([{code:'chi_sim',data:model}],1,{
    workerPath,workerBlobURL:false,cacheMethod:'none',
    logger:m=>{if(m.status==='recognizing text')notify('正在识别中文和数字 '+Math.round(m.progress*100)+'%')},
    errorHandler:()=>{}
   }),40,'本地文字识别启动超时。请使用新版 Chrome 或 Edge。');
   await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1',user_defined_dpi:'300'});
   return worker
  }finally{URL.revokeObjectURL(workerPath)}
 }
 function canvas(w,h){
  const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);
  return c
 }
 const rowBase=()=>({rows:[],warnings:[],declaredTotal:null});
 function shrinkWarn(s,p){if(!s.warnings.includes(p))s.warnings.push(p)}
 function number(v){
  if(v==null)return null;
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  const s=cls(v).normalize('NFKC').replace(/^(?:人民币|¥|RMB|CNY|\$)\s*/i,'').replace(/\s*元$/,'').replace(/(\d),(?=\d{3}(?:,|\.|$))/g,'$1');
  return /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Number.isFinite(Number(s))?Number(s):null
 }


 const first=(arr,test)=>arr.findIndex(test);
 const clean=v=>cls(v).replace(/[\s，。、:：/|％"“”'‘’（）()【】\[\]￥¥元*]/g,'').toLowerCase();
 const headings={
  name:/^(?:项目|预算项目|项目名称|内容|工种|材料|材料名称|名称|名称及规格|施工内容|分项名称|工程内容|工序名称|费用名称|收费项目|工作内容|装修内容|项目内容|项目名称及规格|项目名称规格|(?:分项|工程|装修|清单|工艺|施工|装饰|工作|装饰工程|装饰装修|服务|费用|材料|报价|预算|价格|子目|定额)(?:项目)?(?:名称|项目|明细|项目名称|项目内容|内容))$/,
  qty:/^(?:数量|(?:施工|计划|预算|改造|实际|清单|合同|设计|估算|核定|本次)?工程量|工程数量|暂估数量|用量|面积|预估数量|工程用量|预估工程量|计量|合计数量|施工面积|数量工程量|工程量数量|qty)(?:㎡|m²|m2|米|平米|平方米|m|项)?$/,
  price:/^(?:折算综合单价|含税综合单价|综合单价|单价|报价单价|合同单价|预算单价|全包单价|总单价|单价合计|含税单价|不含税单价|材料单价|主材单价|人工单价|单价含税|单价人民币|单位价格|price)(?:㎡|m²|m2|米|平米|平方米|m|项)?$/,
  amount:/^(?:金额|合价|总价|合计|小计|费用|预估金额|项目合价|合计价|合计金额|总金额|金额小计|金额合计|合计总价|人民币金额|含税金额|工程造价|预算金额|预算合价|合计费用|工程总价|总计|合计人民币|项目金额|报价金额|报价合计|含税合价|综合合价|amount|total)$/,
  unit:/^(?:单位|工程单位|计价单位|计量单位|单位名称|项目单位|unit)$/,
  index:/^(?:序号|编号|项目编号|条目|序|项次|序列号|序列|no\.?|id)$/,
  location:/^(?:区域|位置|房间|空间|区域名称|空间名称|房间名称|楼层|部位|施工区域|项目位置|施工部位)$/,
  note:/(?:工艺|品牌|推荐|型号|规格|说明|做法|备注|施工要求|技术要求|描述|材料|主材|辅材|范围|标准|包含|不含|说明书|技术参数|结算方式|特征|详情|注释|施工方法|等级|系列)/
 };
 function header(cells){
  const keys=cells.map(clean),map={notes:[],labels:keys};
  for(let j=0;j<keys.length;j++){
   const k=Object.keys(headings).find(t=>headings[t].test(keys[j]));
   if(k==='note'){map.notes.push(j);continue}
   if(!k)continue;
   const last=map[k];
   if(last===undefined){map[k]=j;continue}
   if(k==='price'&&(/综合|含税|合计|全包/.test(keys[j])||/材料|主材|人工/.test(keys[last]))){map.notes.push(last);map[k]=j}
   if(k==='amount'&&/合计|总价|金额/.test(keys[j]))map[k]=j;
  }
  if(map.name===undefined||[map.qty,map.price,map.unit,map.amount].filter(i=>i!==undefined).length<2)return null;
  if(map.price!==undefined&&/人工|材料|主材/.test(keys[map.price])&&keys.filter(t=>/(?:人工|主材|材料|辅材)(?:费|单价|价格)/.test(t)).length>1){map.notes.push(map.price);delete map.price}
  return map
 }
 const units=/^(?:m[\u00b2\u00b3²³23]?|㎡|钢?米|方|平方|平方米|平米|平|立方米|平米|立方|延米|延长米|包|次|条|间|件|宗|只|工日|天|项|组|个|套|张|桶|盒|卷|台|箱|根|块|樘|位|点|点位|批|盏|支|片|扇|处|kg|kgf|公斤|吨|㎡|m\^2)$/i;
 function normalUnit(v){
  let s=cls(v).replace(/\s/g,'');
  if(/^(?:m(?:²|2|\^2)|㎡|平方|平方米|平米)$/i.test(s))return '㎡';
  if(/^(?:m(?:³|3|\^3)|立方|立方米)$/i.test(s))return 'm³';
  if(/^m$/i.test(s))return '米';
  return s
 }
 const isGrand=/^(?:合计|总计|总价|总报价|总合计|工程总造价|工程总价|工程合计|合计金额|工程总计|报价合计|报价总计|报价总额|预算合计|预算总价|合同总额|总金额|工程造价总计|含税总价)(?:含税|不含税|人民币|大写|小写|含管理费|含税金)?$/;
 const isSub=/^(?:小计|累计|第.{0,10}页|本页|本项|本章|本节|分项|分部|分类|部分|阶段|直接费|直接工程费|上页|转下页|承前页|合计.{0,5}大写|预算说明|制表|审核|经办|下浮前|甲方|乙方|签字|单价|编号|项目名称|备注|说明|注[:：])|(?:小计|合计|汇总|汇总表|报价单|报价表|结算表|明细表|工程预算书)$/;
 function totalOf(cells){
  const idx=cells.findIndex(c=>isGrand.test(clean(c)));
  if(idx>=0){const nums=cells.slice(idx+1).map(number).filter(n=>n!=null);if(nums.length)return nums.at(-1)}
  const m=cells.map(cls).join(' ').match(/^(?:总合计|工程总价|报价合计|合计金额|本单总价|报价总计|总计|合计|总报价|总金额|工程总造价)[\s：:￥¥元()（）]*([\d.,，]+)\s*元?$/);
  return m?number(m[1]):null
 }
 function decodeCSV(s,sep){
  if(!sep)return s.split(/\r?\n/).map((raw,i)=>({line:i+1,raw,cells:raw.trim().split(/\s+/)}));
  let records=[],cells=[],quoted=false,str='',start=0,n=1,line=1;
  for(let i=0;i<=s.length;i++){
   const ch=s[i];
   if(quoted&&ch!==undefined){
    if(ch==='"'){if(s[i+1]==='"'){str+='"';i++}else quoted=false}
    else{str+=ch;if(ch==='\n')n++}
   }else if(ch==='"'&&!str){quoted=true}
   else if(ch===sep){cells.push(str);str=''}
   else if(ch===undefined||ch==='\n'){
    cells.push(str.trim());records.push({line,raw:s.slice(start,i).trim(),cells});cells=[];str='';line=++n;start=i+1
   }else str+=ch
  }
  return records
 }
 function detectSep(s){
  const lines=s.split(/\r?\n/).filter(x=>x.trim()).slice(0,24);
  let best='',max=0;
  for(const sep of ['\t',',','|',';','，','；']){
   const counts=lines.map(x=>x.split(sep).length-1),score=counts.filter(n=>n>=2).length;
   if(score>max&&score>=Math.max(1,Math.floor(lines.length*.3))){best=sep;max=score}
  }
  return best
 }
 function fallback(cells){
  const a=cells.map(cls),idx=a.findIndex((u,i)=>i>0&&units.test(u));
  const firstNum=a.findIndex((s,i)=>i>0&&number(s)!=null);
  let k=idx>=0&&idx<=firstNum?idx+1:firstNum;
  if(k<1)return null;
  const label=a.slice(number(a[0])==null?0:1,idx===k-1?idx:k);
  if(!label.length)return null;
  let unit=idx===k-1?a[idx]:'',name=label.join(' ');
  if(!unit&&a[k]&&units.test(a[k])){unit=a[k];k++}
  const list=[];
  for(;k<a.length&&list.length<3&&number(a[k])!=null;k++)list.push(number(a[k]));
  if(list.length===0||!unit&&list.length<2)return null;
  return {name,unit:normalUnit(unit),qty:list.length>=2?list[0]:null,price:list.length>=2?list[1]:null,amount:list.length===1?list[0]:list[2]??null,note:a.slice(k).join(' ')}
 }
 function table(records,ref,out,opt={}){
  let map=opt.previous||null,assumed=0,ignored=0,section='',declared=[],metadata=true,found=records.some(r=>header(r.cells)),sectionStart=out.rows.length;
  for(const rec of records){
   const a=rec.cells.map(cls),head=header(a),raw=(rec.raw??a.join(' ')).trim(),line=ref(rec.line);
   if(!raw)continue;
   if(head){map=head;metadata=false;continue}
   const total=totalOf(a);
   if(total!=null){declared.push(total);continue}
   if(found&&metadata)continue;
   const label=map?a[map.name]:a[0];
   const kind=clean(label||a.find(Boolean));
   if((isSub.test(kind)||isGrand.test(kind))&&!units.test(a[map?.unit])){
    if(/小计/.test(kind)&&out.rows.length>sectionStart){
     const value=number(a[map?.amount])??a.map(number).filter(x=>x!=null).at(-1);
     if(value!=null)(out.subtotals??=[]).push({ref:line,label:label||'小计',start:sectionStart,end:out.rows.length,value});
     sectionStart=out.rows.length
    }
    continue
   }
   if(/(?:第\s*\d+\s*页.{0,10}共\s*\d+\s*页)/.test(raw))continue;
   if(!map&&a.every(c=>number(c)==null))continue;
   let parsed;
   if(map){
    const take=k=>a[map[k]]||'',n=take('name'),loc=take('location');
    const qty=number(take('qty')),price=number(take('price')),amount=number(take('amount')),unit=normalUnit(take('unit'));
    const rest=a.flatMap((v,k)=>{
     if(!v||[map.name,map.index,map.location,map.unit,map.qty,map.price,map.amount].includes(k))return [];
     const title=map.labels[k]||'';
     if(title==='合价小数位')return [];
     return [title&&/品牌|型号|材料|人工|单价|主材|辅材|产地|户数/.test(title)?title+' '+v:v]
    }).join('，');
    if(!n&&qty==null&&price==null&&amount==null){
     if(rest&&out.rows.length&&rec.continuation){const last=out.rows.at(-1);last.note+=(last.note?'，':'')+rest;last.raw+=' / '+raw}
     continue
    }
    if(qty==null&&price==null&&amount==null&&!unit&&!rest){
     if(n&&/^(?:(?:[一二三四五六七八九十\d]+[、.．])?\s*(?:客厅|主卧|次卧|阳台|卫生间|厨房|书房|餐厅|客餐厅|玄关|儿童房|卧室|过道|走廊|洗衣间|全屋))(?:工程|项目|部分)?$/.test(n))section=n.replace(/^[一二三四五六七八九十\d]+[、.．]/,'');
     continue
    }
    if(qty==null&&price==null&&amount==null&&!/(另|结算|暂|议|估|实测|未定|不含|甲供|自购|实收|单计|增项|包干|现场|待定|未计|计取|核算|实量|定价|未列|按实)/.test(raw))continue;
    const pos=loc||section;
    const name=pos&&n&&!n.includes(pos)?pos+n:n;
    if(!name){if(price!=null||amount!=null)ignored++;continue}
    if(/^[\d.,:：\s]+$/.test(name))continue;
    const nonNums=['qty','price','amount'].map(k=>take(k)).filter(v=>v&&number(v)==null&&v!=='—'&&v!=='-');
    const note=[rest,...nonNums].filter(Boolean).join('，');
    parsed={name,unit,qty,price,amount,note};
    // 仅在表中明确指定按角列示时采用一位小数。默认仍按分核对。
    const dp=map.labels.indexOf('合价小数位');
    if(dp>=0&&a[dp]==='1')parsed.amountDigits=1;
    if(opt.whitespace&&[qty,price,amount].filter(x=>x!=null).length<2&&a.length>1){
     const alt=fallback(a);if(alt&&alt.qty!=null&&alt.price!=null){parsed=alt;assumed++}
    }
   }else{
    parsed=fallback(a);
    if(!parsed){if(a.filter(t=>number(t)!=null).length>=2)ignored++;continue}
    assumed++
   }
   if(!parsed.name||isSub.test(clean(parsed.name))||isGrand.test(clean(parsed.name)))continue;
   if(opt.ocr){
    const changed=rec.glyph?.[map?.unit];
    if(changed)parsed.unit=changed;
    parsed.name=parsed.name.replace(/臣室/g,'卧室').replace(/^[,，。“”‘’]+|[，。,“”‘’]+$/g,'');
   }
   if(opt.ocr&&rec.second)parsed.readAgain=true;
   if(opt.ocr){
    if(rec.range)parsed.ocrBand=rec.range;
    if(rec.confidence&&map){
     const keys=['name','unit','qty','price','amount'].filter(k=>map[k]!=null);
     const weak=keys.filter(k=>!(k==='unit'&&rec.glyph?.[map.unit])&&a[map[k]]&&rec.confidence[map[k]]>0&&rec.confidence[map[k]]<(k==='name'?35:58));
     if(weak.length)parsed.weak=weak;
    }
   }
   out.rows.push({ref:line,...parsed,raw});
   if(out.rows.length>5000)throw Error('单次明细请控制在 5,000 行以内，建议按分项拆分。')
  }
  if(declared.length){
   const v=declared.at(-1);
   if(out.declaredTotal!=null&&out.declaredTotal!==v)shrinkWarn(out,'存在多个不同的合计金额，暂取最后一处，请核对是否跨页重复。');
   out.declaredTotal=v
  }
  if(assumed)shrinkWarn(out,'部分报价缺少明确的表头，暂按项目、单位、数量、单价、金额排列，请复核列顺序。');
  if(ignored)shrinkWarn(out,'有疑似金额行缺少可定位的项目名称，请对照原表检查。');
  return map
 }
 function finish(out){
  const revisit=out.rows.filter(r=>r.readAgain);
  if(revisit.length)shrinkWarn(out,'已二次识别数字，请对照原件确认 '+revisit.slice(0,6).map(r=>r.ref).join('、')+(revisit.length>6?' 等 '+revisit.length+' 行。':'。'));
  const mis=out.rows.filter(r=>r.ref.match(/^(?:图片·|P\d+·)/)&&[r.qty,r.price,r.amount].every(v=>v!=null)&&Math.abs(r.price*r.qty-r.amount)>.02);
  if(mis.length)shrinkWarn(out,'有行的数量与单价乘积不同于合价，请先核对原件 '+mis.slice(0,6).map(r=>r.ref).join('、')+'。');
  if(out.rows.some(r=>r.qty==null||r.price==null))shrinkWarn(out,'有明细缺数量或单价，原表未注明的值保留为空。');
  if(out.rows.some(r=>r.amount==null))shrinkWarn(out,'有明细未提取到合价，请对照原件或按数量和单价复算。');
  if(!out.rows.length)shrinkWarn(out,'未识别到可复核的报价行。请粘贴带表头的明细，或上传清晰的表格。');
  return out
 }
 function text(value){
  let s=String(value??'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  if(s.length>3500000)throw Error('文本过长，请分批粘贴。');
  const out=rowBase(),sep=detectSep(s),records=decodeCSV(s,sep);
  table(records,n=>'文本!'+n,out,{whitespace:!sep});
  return finish(out)
 }
 async function spreadsheet(data,notify){
  notify('正在读取表头、数量和单价…');await js('sheet');
  if(data[0]===80&&data[1]===75){
   const view=new DataView(data.buffer,data.byteOffset,data.byteLength);let total=0;
   for(let i=0;i<view.byteLength-46;i++){
    if(view.getUint8(i)===80&&view.getUint32(i,true)===0x02014b50){
     total+=view.getUint32(i+24,true);
     if(total>160*1024*1024)throw Error('工作簿展开后过大，请复制报价页到新工作簿。');
     i+=45+view.getUint16(i+28,true)+view.getUint16(i+30,true)+view.getUint16(i+32,true)
    }
   }
  }
  const xl=window.XLSX,book=xl.read(data,{type:'array',cellFormula:true,cellHTML:false,cellStyles:false,cellNF:false,cellDates:false,bookVBA:false,sheetRows:5501});
  const out=rowBase();let sourceCount=0,missing=false,formula=false;
  for(const [index,name] of book.SheetNames.entries()){
   if(book.Workbook?.Sheets?.[index]?.Hidden){shrinkWarn(out,'隐藏工作表未计入，请在原文件检查。');continue}
   const sheet=book.Sheets[name];if(!sheet?.['!ref'])continue;
   const range=xl.utils.decode_range(sheet['!fullref']||sheet['!ref']);
   if(range.e.r>5499||range.e.c-range.s.c>200)throw Error('工作表范围过大，请复制需要核查的报价列到新表。');
   const rows=[];notify('正在读取工作表“'+name+'”…');
   for(let i=range.s.r;i<=range.e.r;i++){
    const cells=[];
    for(let j=range.s.c;j<=range.e.c;j++){
     const cell=sheet[xl.utils.encode_cell({r:i,c:j})];
     if(cell?.f)formula=true;
     if(cell?.f&&cell.v==null)missing=true;
     cells.push(cell?.t==='e'?'':cell?.v??'')
    }
    if(cells.some(v=>cls(v)!==''))rows.push({line:i+1,cells})
   }
   const before=out.rows.length;
   if(/汇总|总览|封面|统计|说明|索引|总表/.test(name)&&book.SheetNames.length>1){
    shrinkWarn(out,'工作表“'+name+'”按汇总或说明页跳过，请与明细页结果核对。');continue
   }
   const prev=out.declaredTotal;
   out.declaredTotal=null;
   table(rows,n=>name+'!'+n,out);
   if(out.rows.length>before)sourceCount++;
   else out.declaredTotal=prev
  }
  if(sourceCount>1){out.declaredTotal=null;shrinkWarn(out,'已合并多个明细工作表，未将各页合计当作总报价，请排查版本或分项重复。')}
  if(formula)shrinkWarn(out,'公式单元格读取文件中保存的计算结果，请与最新报价核对。');
  if(missing)shrinkWarn(out,'部分公式未保存结果，请用表格软件重算并保存。');
  return finish(out)
 }


 function byRows(items,ocr=false){
  const rows=[];
  items.sort((a,b)=>a.y-b.y||a.x-b.x);
  for(const p of items){
   const last=rows.at(-1),threshold=Math.max(1,Math.min(p.h,last?.height||p.h)*(ocr?.65:.55));
   if(!last||Math.abs(last.y-p.y)>threshold)rows.push({y:p.y,height:p.h,words:[p]});
   else{last.y=(last.y*last.words.length+p.y)/(last.words.length+1);last.height=Math.max(last.height,p.h);last.words.push(p)}
  }
  return rows.map(r=>{
   let groups=[];
   for(const t of r.words.sort((a,b)=>a.x-b.x)){
    const g=groups.at(-1),gap=g?t.x-g.x-g.w:0;
    if(g&&gap<Math.max(2,Math.min(g.h,t.h)*(ocr?.82:.65))&&!(g.w>0&&gap>=.35*g.h&&number(g.str)!=null&&number(t.str)!=null)){
     g.str+=t.str;g.w=Math.max(g.w,t.x+t.w-g.x);g.h=Math.max(g.h,t.h)
    }else groups.push({...t})
   }
   return groups
  })
 }
 function alignedCells(groups,cols){
  if(!cols||cols.length===groups.length)return groups.map(x=>x.str);
  let index=0;
  const a=Array(cols.length).fill('');
  for(const g of groups){
   const mid=g.x+Math.min(g.w,g.h*1.2)/2;
   while(index+1<cols.length&&mid>(cols[index].x+cols[index+1].x)/2+.2*cols[index].w)index++;
   a[index]+=g.str
  }
  return a
 }
 function positioned(rows){
  const records=[];let cols,headerRow;
  rows.forEach((r,k)=>{
   let cells=r.map(x=>x.str),raw=cells.join(' ');
   if(header(cells)){cols=r;headerRow=true}
   else if(headerRow&&r.length!==cols.length&&!/合计|总计/.test(raw))cells=alignedCells(r,cols);
   if(cells.length===1&&/\s/.test(cells[0]))cells=cells[0].split(/\s+/);
   records.push({cells,raw,line:k+1,continuation:headerRow});
  });
  return records
 }
 function rules(voters,minimum){
  const positions=[];let j=-10;
  for(let i=0;i<voters.length;i++){
   if(voters[i]<minimum)continue;
   if(i-j<=2)positions.at(-1).end=i;else positions.push({start:i,end:i});
   j=i
  }
  return positions.filter(t=>t.end-t.start<=12).map(t=>Math.round((t.start+t.end)/2))
 }
 function prep(c){
  const w=c.width,h=c.height,ctx=c.getContext('2d',{willReadFrequently:true}),raw=ctx.getImageData(0,0,w,h),pix=raw.data;
  const ys=new Uint32Array(h),xs=new Uint32Array(w);
  for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4){
   const tone=(pix[j]+pix[j+1]*2+pix[j+2])>>2;
   if(tone<195){ys[y]++;xs[x]++}
  }
  const rowEdges=rules(ys,w*.52),colEdges=rules(xs,h*.52);
  const white=(x,y)=>{if(x<0||x>=w||y<0||y>=h)return;let k=4*(x+y*w);pix[k]=pix[k+1]=pix[k+2]=255};
  for(let i of rowEdges)for(let j=-3;j<=3;j++)for(let x=0;x<w;x++)white(x,i+j);
  for(let i of colEdges)for(let j=-3;j<=3;j++)for(let y=0;y<h;y++)white(i+j,y);
  if(rowEdges.length||colEdges.length)ctx.putImageData(raw,0,0);
  // In a unit cell, distinguish the shape of the printed m with a raised exponent.
  // Require three narrow vertical stems in the lower portion, plus a separate mark on the upper right.
  function areaGlyph(x0,x1,y0,y1){
   const ink=(x,y)=>pix[4*(x+y*w)+1]<120;
   let a=w,b=0,u=h,d=0;
   for(let y=y0+4;y<y1-3;y++)for(let x=x0+4;x<x1-3;x++)if(ink(x,y)){a=Math.min(a,x);b=Math.max(b,x);u=Math.min(u,y);d=Math.max(d,y)}
   const width=b-a+1,height=d-u+1;
   if(width<12||height<14||width/height<.7||width/height>1.7)return '';
   let hits=0,other=0,base=0;
   for(let y=u;y<u+height*.22;y++)for(let x=a;x<=b;x++)if(ink(x,y)){if(x>a+.56*width)hits++;else other++}
   if(hits<4||other>1)return '';
   for(let y=Math.round(u+.58*height);y<=d-1;y++){
    let spans=0,prev=false;
    for(let x=a;x<=b;x++){const z=ink(x,y);if(z&&!prev)spans++;prev=z}
    if(spans===3)base++
   }
   return base>.23*height?'㎡':''
  }
  return {colEdges,rowEdges,areaGlyph,height:h}
 }
 const chunks=(edges,v)=>edges.findIndex((x,i)=>i<edges.length-1&&v>x&&v<edges[i+1]);
 function ocrCells(data,pre){
  const {colEdges:x,rowEdges:y,areaGlyph}=pre;
  let words=data.tsv.split(/\r?\n/).map(line=>line.split('\t')).filter(t=>t[0]==='5'&&t[11]?.trim()).map(t=>({x:+t[6],y:+t[7]+.5*t[9],w:+t[8],h:+t[9],str:t[11].trim(),conf:+t[10]}));
  if(x.length>=4&&y.length>=3&&x.length<80&&y.length<580){
   const cells=Array.from({length:y.length-1},()=>Array.from({length:x.length-1},()=>[]));
   for(const t of words){
    const i=chunks(x,t.x+t.w/2),j=chunks(y,t.y);
    if(i>=0&&j>=0)cells[j][i].push(t)
   }
   const matrix=cells.map((r,j)=>{
    const row=r.map(c=>c.map(t=>t.str).join(''));
    return {cells:row,raw:row.join(' '),line:j+1,range:[y[j]/pre.height,y[j+1]/pre.height],confidence:r.map(c=>c.length?Math.min(...c.map(t=>t.conf)):0)}
   });
   const u=matrix.map(r=>header(r.cells)).find(Boolean)?.unit;
   if(u!=null){
    for(const [k,row] of matrix.entries()){
     if(header(row.cells))continue;
     const m=areaGlyph(x[u],x[u+1],y[k],y[k+1]);
     if(m&&!/^(?:m[³3]|立方米|立方)$/i.test(row.cells[u]))row.glyph={[u]:m}
    }
   }
   if(matrix.some(r=>header(r.cells)))return matrix
  }
  const plain=decodeCSV(data.text.replace(/\r\n?/g,'\n'),'');
  const groups=byRows(words.filter(t=>t.str!=='“”'),true);
  const fallback=positioned(groups);
  for(const [k,row] of fallback.entries()){
   const parts=groups[k];
   if(parts.length)row.range=[Math.min(...parts.map(p=>p.y-p.h/2))/pre.height,Math.max(...parts.map(p=>p.y+p.h/2))/pre.height];
   if(row.cells.length===parts.length)row.confidence=parts.map(p=>p.conf)
  }
  if(plain.some(p=>header(p.cells))&&!fallback.some(p=>header(p.cells)))return plain;
  return fallback
 }
 async function scan(c,worker,notify){
  const pre=prep(c);
  const result=await timeout(worker.recognize(c,{}, {text:true,tsv:true}),90,'图片识别耗时过长。建议裁切到表格范围，分张重试。');
  const records=ocrCells(result.data,pre);
  for(const r of records)r.cells=r.cells.map(v=>v.replace(/^[“”‘’]+|[“”‘’]+$/g,'').replace(/(\d)[xX](?=\d)/g,'$1×'));
  // Reread only questionable numeric cells using an independent thresholded image.
  // Never manufacture a cell by multiplication. The original OCR transcription stays in raw.
  const map=records.map(r=>header(r.cells)).find(Boolean),indices=[map?.qty,map?.price,map?.amount];
  if(indices.every(i=>i!=null)&&pre.colEdges.length>=4){
   const revise=[];
   for(const [n,r] of records.entries()){
    if(!r.confidence||!r.cells[map.name]||totalOf(r.cells)!=null)continue;
    const nums=indices.map(j=>number(r.cells[j]));
    if(nums.filter(v=>v!=null).length<2)continue;
    if(nums.includes(null)||Math.abs(nums[0]*nums[1]-nums[2])>.02)revise.push(n)
   }
   if(revise.length){
    notify('有数字需要复核，正在二次读取…');
    const ctx=c.getContext('2d'),buf=ctx.getImageData(0,0,c.width,c.height),px=buf.data;
    for(let k=0;k<px.length;k+=4)px[k]=px[k+1]=px[k+2]=px[k+1]<125?0:255;
    ctx.putImageData(buf,0,0);
    const second=await timeout(worker.recognize(c,{}, {text:true,tsv:true}),80,'复核数字超时，请将报价表分张上传。');
    const again=ocrCells(second.data,pre);
    for(const n of revise){
     const a=records[n],b=again[n];
     if(!b?.confidence)continue;
     for(const j of indices){
      const v=number(b.cells[j]),old=number(a.cells[j]);
      if(v!=null&&old!==v&&(old==null||b.confidence[j]>a.confidence[j]+3)){
       a.cells[j]=b.cells[j];a.second=true
      }
     }
    }
   }
  }
  return records
 }
 function ocrWarning(out){
  shrinkWarn(out,'使用本机 OCR 识别。签约前请对照原图检查重要金额、规格和单位，尤其是米与平方米。');
 }
 async function imageFile(file,notify){
  notify('正在读取报价照片…');
  const im=await createImageBitmap(file);
  const out=rowBase();
  if(Math.min(im.width,im.height)<60||im.width*im.height>46000000){im.close();throw Error('图片尺寸不适合识别，请导入清晰的表格近照。')}
  const fac=Math.min(2,Math.max(1,1700/im.width),2800/Math.max(im.width,im.height));
  const c=canvas(im.width*fac,im.height*fac),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);im.close();
  const w=await newOCR(notify);
  try{const records=await scan(c,w,notify);ocrWarning(out);table(records,n=>'图片·'+n,out,{ocr:true,whitespace:false});out.ocrText=records.map(r=>r.raw).join('\n')}
  finally{await w.terminate()}
  return finish(out)
 }
 // Text PDFs can wrap a single heading or item name over several baselines.
 // Use the drawn rules only for geometry. Every cell value still comes from the text layer.
 async function ruledText(page,v,words,previousGrid){
  const scale=Math.min(2,1700/v.width,2200/v.height);
  const viewport=page.getViewport({scale}),c=canvas(viewport.width,viewport.height);
  const ctx=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height;
  await page.render({canvasContext:ctx,viewport,isEditing:false}).promise;
  const ink=ctx.getImageData(0,0,w,h).data,ys=new Uint32Array(h),xs=new Uint32Array(w);
  for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4){
   if(ink[j]+2*ink[j+1]+ink[j+2]<780){ys[y]++;xs[x]++}
  }
  const y=rules(ys,w*.52);
  if(y.length<2||y.length>580)return null;
  const x=rules(xs,Math.max(h*.13,(y.at(-1)-y[0])*.50));
  if(x.length<4||x.length>80)return null;
  const span=x.map(z=>z/w),same=previousGrid?.length===span.length&&span.every((z,i)=>Math.abs(z-previousGrid[i])<.012);
  const grid=Array.from({length:y.length-1},()=>Array.from({length:x.length-1},()=>[]));
  for(const t of words){
   const col=chunks(x,(t.x+t.w/2)*scale),row=chunks(y,(t.y-t.h*.35)*scale);
   if(row>=0&&col>=0)grid[row][col].push(t)
  }
  const records=grid.map((cells,i)=>{
   const values=cells.map(cell=>byRows(cell).flat().map(t=>t.str).join(''));
   return {cells:values,line:i+1,raw:values.join(' '),continuation:true}
  });
  const head=records.map(r=>header(r.cells)).find(Boolean);
  if(!head&&!same)return null;
  return {records,span}
 }

 async function pdfFile(data,notify){
  notify('正在读取 PDF…');
  const out=rowBase(),lib=await pdfjs();
  const task=lib.getDocument({data,useWorkerFetch:false,BinaryDataFactory:PdfLocalResources,verbosity:0,isEvalSupported:false,enableXfa:false,useSystemFonts:true,useWasm:false});
  let worker,doc,previous,previousGrid,nScans=0;
  try{
   doc=await task.promise;
   if(doc.numPages>120)throw Error('请先将报价单拆分成 120 页以内的文件。');
   for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i),progress=t=>notify('第 '+i+'/'+doc.numPages+' 页　'+t);
    progress('正在定位报价行…');
    const src=await page.getTextContent(),v=page.getViewport({scale:1}),words=src.items.filter(a=>cls(a.str)).map(t=>{
     const [x,y]=v.convertToViewportPoint(t.transform[4],t.transform[5]);return {str:cls(t.str),x,y,w:t.width,h:t.height||9}
    });
    let records=positioned(byRows(words)),ocr=false;
    // Prefer ordinary text flow unless the column headings are split or a ruled table continues.
    const layout=records.map(r=>header(r.cells)).find(Boolean);
    const labels=words.map(t=>t.str).join('').replace(/\s+/g,'');
    const splitHead=(!layout||[layout.qty,layout.unit,layout.price,layout.amount].some(j=>j==null))&&/(?:项目|名称|内容)/.test(labels)&&/(?:单价|合价|总价|金额)/.test(labels);
    if(words.length&&(previousGrid||splitHead)){
     let grid;
     try{grid=await ruledText(page,v,words,previousGrid)}catch{ /* Keep the original text parser for unrenderable pages. */ }
     if(grid){
      const tails=records.filter(r=>totalOf(r.cells)!=null);
      records=grid.records;
      if(tails.length&&!records.some(r=>totalOf(r.cells)!=null))records.push(...tails)
     }
     previousGrid=grid?.span
    }else previousGrid=undefined;
    const readable=records.filter(r=>r.cells.some(t=>/[\u4e00-\u9fa5]/.test(t))&&r.cells.some(t=>number(t)!=null)).length;
    if(!readable&&!records.some(r=>header(r.cells))&&(words.length<18||!words.some(t=>/[\u4e00-\u9fa5]/.test(t.str)))){
     if(nScans>=12)throw Error('扫描件较多，请按每份不超过 12 页拆分后识别。');
     nScans++;ocr=true;ocrWarning(out);progress('正在渲染扫描页…');
     const scale=Math.min(3,1900/v.width,2600/Math.max(v.width,v.height)),viewport=page.getViewport({scale});
     const c=canvas(viewport.width,viewport.height),canvasContext=c.getContext('2d',{willReadFrequently:true});
     const job=page.render({canvasContext,viewport,isEditing:false});await job.promise;
     worker??=await newOCR(t=>notify('扫描件　'+t));
     records=await scan(c,worker,progress)
    }
    const before=out.rows.length;
    previous=table(records,n=>'P'+i+'·'+n,out,{ocr,previous})||previous;
    if(before===out.rows.length&&!records.some(r=>totalOf(r.cells)!=null))shrinkWarn(out,'PDF 第 '+i+' 页未读到报价明细，请核对原页。');
    page.cleanup()
   }
  }catch(e){if(e.name==='PasswordException')throw Error('PDF 受到密码保护，请先使用可读取的副本。');throw e}
  finally{if(worker)await worker.terminate();await task.destroy()}
  return finish(out)
 }
 async function parse(file,callback=()=>{}){
  const notify=t=>{if(typeof callback==='function')callback(t)};
  if(!file?.size)throw Error('文件为空，请重新选择。');
  if(file.size>35*1024*1024)throw Error('单个文件不能超过 35 MB，请压缩或拆分后重试。');
  const ext=String(file.name||'').split('.').at(-1).toLowerCase();
  try{
   if(!window.QAImportAssets&&/^(jpg|jpeg|png|webp|bmp|xlsx|xls|xlsm|xlsb|ods|pdf)$/.test(ext)){
    notify('正在加载文件识别组件，报价文件留在本机…');
    await loadReaders();
   }
   if(/^(jpg|jpeg|png|webp|bmp)$/.test(ext))return await imageFile(file,notify);
   if(!/^(xlsx|xls|xlsm|xlsb|ods|csv|txt|tsv|pdf)$/.test(ext))throw Error('请选择 Excel、PDF、图片、CSV 或文本报价。');
   const data=new Uint8Array(await file.arrayBuffer());
   if(ext==='pdf')return await pdfFile(data,notify);
   if(/^(csv|txt|tsv)$/.test(ext)){
    let s;
    try{s=new TextDecoder(data[0]===255&&data[1]===254?'utf-16le':'utf-8',{fatal:true}).decode(data)}catch{s=new TextDecoder('gb18030').decode(data)}
    const out=text(s);for(const r of out.rows)r.ref=r.ref.replace(/^文本/,ext.toUpperCase());return out
   }
   return await spreadsheet(data,notify)
  }catch(e){
   if(/[\u4e00-\u9fa5]/.test(e.message||''))throw e;
   throw Error('文件未能正常读取。请检查格式和密码，也可直接粘贴带表头的原始明细。')
  }
 }
 function lineProduct(r){
  if(!Number.isFinite(r.qty)||!Number.isFinite(r.price))return null;
  const x=r.qty*r.price;
  if(r.amountDigits!==1)return Math.round(x*100)/100;
  const v=Math.abs(x)*10;
  return Math.sign(x)*Math.round(v+Number.EPSILON*Math.max(1,v)*2)/10
 }
 return Object.freeze({parse,text,lineProduct})
})();

