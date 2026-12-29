'use strict';
/*
  公开预算导入复核，需 Node.js、playwright 和 Google Chrome。
  在解压后的工程目录执行 node 资料/公开预算导入测试.cjs base1.pdf base2.pdf
  不联网。测试仅将文件传给本地 htapp/index.html 的 QuoteImport.parse，无需注册或密钥。

  来源为河南省政府采购网《2025年滑县困难重度残疾人家庭无障碍改造项目竞争性磋商文件》
  滑财购磋商-2025-32，2025 年 9 月。原始 PDF 共 64 页，文件 SHA-256
  498ae750dc10aec9d3b1ff2ea7ccd1a166297145b9a9f7fc8f0c4c8ecf9de17d
  https://pdswgs.zfcg.henan.gov.cn/cmsweb81e27e/huaxian/rootfiles/2025/09/23/d3763433bb1b4401b04b22ddda974ae8.pdf#page=33
  从原件无损提取第 33 至 39 页为 base1.pdf，第 40 至 43 页为 base2.pdf。
  页码从封面 1 开始计数，原件页脚比实际页码小 1。请勿使用会将文字栅格化的打印工具。
  可选拆页方法（在已安装 pypdf 的 Python 环境，将原件命名为 source.pdf）：
  from pypdf import PdfReader, PdfWriter
  src = PdfReader("source.pdf")
  for i, pages in enumerate((range(32,39), range(39,43)),1):
      dst = PdfWriter()
      for p in pages: dst.add_page(src.pages[p])
      dst.write(f"base{i}.pdf")

  这里的两包来自同一项目，供开发时修复错列、复查文本型 PDF 导入。未测扫描 OCR、
  私人家装成交价或风险判断的准确率。按原件顺序逐行校对，未在导入器中存放样例或答案。
*/
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [a='base1.pdf',b='base2.pdf']=process.argv.slice(2);
const fields=['项目名称','改造户数','工程量','单位','单价','合价'];
// 原件对照表，m 与 m2 分别归一为米、㎡，项目名称合并换行。
const expected=[
  [a,1110007,[
   ['地面硬化',95,4926,'㎡',53,261078],
   ['坡道扶手',62,298,'米',203,60494],
   ['橱柜',320,1146,'米',410,469860],
   ['靠墙扶手',44,222,'米',78,17316],
   ['智能窗帘',4,4,'套',620,2480],
   ['过道感应灯',3,3,'套',20,60],
   ['盲道',1,87,'块',18,1566],
   ['太阳能灯',10,10,'套',180,1800],
   ['电气配线2.5平方铜线',1,150,'米',12,1800],
   ['电气配线4平方铜线',3,260,'米',16,4160],
   ['插座',4,9,'个',23,207],
   ['双控开关',4,7,'个',23,161],
   ['灯口、灯泡',4,7,'套',26,182],
   ['马桶扶手',4,4,'个',130,520],
   ['燃气探测器',2,2,'个',83,166],
   ['智能音箱',341,341,'个',259,88319],
   ['摄像头',206,206,'个',160,32960],
   ['烟雾报警器',2,4,'个',25,100],
   ['智能照明开关',17,19,'个',60,1140],
   ['语音对讲门铃',44,44,'个',118,5192],
   ['可视门铃',3,3,'个',219,657],
   ['太阳能',76,76,'个',1900,144400],
   ['智能门窗闭合器',1,1,'套',628,628],
   ['智能油烟机',1,1,'个',1600,1600],
   ['智能门锁',1,1,'套',540,540],
   ['智能晾衣架',1,1,'个',700,700],
   ['橡塑台阶斜坡板',2,2,'米',63,126],
   ['升降洗面池',1,1,'个',5780,5780],
   ['升降餐桌',2,2,'张',2850,5700],
   ['晾衣架',3,3,'个',105,315]
  ]],
  [b,1202711.5,[
   ['地面硬化',126,6357,'㎡',53,336921],
   ['坡道扶手',40,188.1,'米',203,38184.3],
   ['橱柜',361,1308.3,'米',410,536403],
   ['靠墙扶手',42,229.9,'米',78,17932.2],
   ['整改电源线路',1,100,'米',16,1600],
   ['高位遥控开关',1,1,'个',30,30],
   ['坡道',2,2,'处',180,360],
   ['电气配线4平方铜线',12,740,'米',16,11840],
   ['插座',11,25,'个',23,575],
   ['双控开关',13,26,'个',23,598],
   ['灯口、灯泡',8,15,'套',26,390],
   ['马桶扶手',3,3,'个',130,390],
   ['智能音箱',354,354,'个',259,91686],
   ['摄像头',191,192,'个',160,30720],
   ['烟雾报警器',1,1,'个',25,25],
   ['智能照明开关',10,10,'个',60,600],
   ['语音对讲门铃',52,52,'个',118,6136],
   ['可视门铃',9,9,'个',219,1971],
   ['太阳能',66,66,'个',1900,125400],
   ['密码刀具箱',10,10,'个',95,950]
  ]]
];
async function test(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
  const page=await browser.newPage({offline:true});
  const index=path.resolve(__dirname,'../htapp/index.html');
  await page.goto(pathToFileURL(index).href);
  console.log('Chrome',browser.version());
  for(const [file,total,lines] of expected){
   const t=Date.now();
   const data=fs.readFileSync(file).toString('base64');
   const result=await page.evaluate(async encoded=>{
     const data=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
     return await window.QuoteImport.parse(new File([data],'预算.pdf',{type:'application/pdf'}));
   },data);
   const {rows,declaredTotal,warnings}=result;
   if(rows.length!==lines.length)errors.push([file,'行数',lines.length,rows.length]);
   if(declaredTotal!==total)errors.push([file,'表尾总价',total,declaredTotal]);
   let good=0,sum=0;
   for(const [j,row] of rows.entries()){
    const households=row.note.match(/改造户数\s*(\d+)/)?.[1];
    const actual=[row.name,Number(households),row.qty,row.unit,row.price,row.amount];
    const wrong=fields.filter((k,i)=>actual[i]!==lines[j]?.[i]);
    if(wrong.length)errors.push([file,j+1,wrong.join('、'),lines[j],actual]);
    else good++;
    if(Math.round(row.qty*row.price*100)!==Math.round(row.amount*100))errors.push([file,j+1,'数量乘单价与行价不符']);
    sum+=Math.round(row.amount*100);
   }
   const delta=(sum-Math.round(total*100))/100;
   console.log(path.basename(file),'6 项逐行吻合',good+'/'+lines.length,'读到',rows.length,'行，表尾',declaredTotal,'行价合计',sum/100,'差额',delta,'元，耗时',Date.now()-t,'毫秒，提示',warnings);
   if(delta!==0)errors.push([file,'合计差额',delta]);
  }
  if(errors.length){console.error(errors);process.exitCode=1}
 }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1});

