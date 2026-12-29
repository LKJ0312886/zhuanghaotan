'use strict';
// Optional browser regression suite. Run from a source package with Playwright installed.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('assert').strict,{pathToFileURL}=require('url');
const root=path.basename(__dirname)==='开发工具'?path.dirname(__dirname):__dirname;
const source=path.join(root,'htapp/index.html');
const standalone=path.join(root,'装好谈-装修报价与谈判助手.html');
const file=f=>pathToFileURL(path.resolve(f)).href;
const sample=n=>path.join(root,fs.existsSync(path.join(root,'示例报价'))?'示例报价':'',n);
(async()=>{
 if(!fs.existsSync(standalone))throw Error('请先用 ht-build.py 生成单文件版。');
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
 const errs=[];
 try{
 const open=async(w,h,f=source,nosave=false)=>{
  const p=await b.newPage({offline:true,viewport:{width:w,height:h},acceptDownloads:true});
  p.setDefaultTimeout(4500);p.on('pageerror',e=>errs.push(e.message));
  p.on('request',r=>{if(/^http/.test(r.url()))errs.push(r.url())});
  if(nosave)await p.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('Unavailable')}})});
  await p.goto(file(f));await p.evaluate(()=>document.fonts.ready);return p;
 };

 const {randomUUID}=require('node:crypto');
 const pass=randomUUID(),newPass=randomUUID(),secondary=randomUUID();
 const secret='私有草稿-'+randomUUID(),visitor='访客单据-'+randomUUID();
 const signin=async(p,name,ps,kind='login',fail=null,file=null)=>{
   await p.click('#accountBtn');
   if(kind!=='login')await p.click('[data-to="'+kind+'"]');
   await p.fill('#accName',name);await p.fill('#accPass',ps);
   if(kind==='register')await p.fill('#accAgain',ps);
   if(file)await p.setInputFiles('#accFile',file);
   await p.click('#accountSubmit');
   if(fail){
      await p.locator('#accountNotice:not(:empty)').waitFor();
      assert.match(await p.innerText('#accountNotice'),fail);await p.click('#accountClose');
   }else{
      await p.waitForFunction(()=>!document.querySelector('#accountDialog').open||document.querySelector('#accountNotice').innerText);
      assert.equal(await p.innerText('#accountNotice'),'');
      assert.equal(await p.innerText('#accountLabel'),name.toLowerCase());
   }
 };
 const logout=async p=>{
   if(!await p.isVisible('#accLogout'))await p.click('#accountBtn');
   await p.click('#accLogout');await p.waitForSelector('#accountDialog',{state:'hidden'});
   assert.equal(await p.innerText('#accountLabel'),'登录 / 注册');
   assert.equal(await p.locator('#results textarea').count(),0);
   assert(!await p.locator('body').innerText().then(s=>s.includes(secret)));
 };
 const make=async(p,t)=>{
   await p.click('#try');await p.click('#htConfirm');await p.click('#dealTab');
   await p.fill('#htDraft',t);await p.fill('#htAnswer',t+'原话');
 };
 const restored=async p=>{
   await p.click('#resumeLast');assert.equal(await p.inputValue('#htDraft'),secret);
   assert.equal(await p.inputValue('#htAnswer'),secret+'原话');
 };
 const download=async p=>{
   await p.click('#accountBtn');
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('#accBackup')]);
   const data=await fs.promises.readFile(await d.path());
   for(const v of [secret,pass,newPass,visitor,'模拟报价','210218'])assert(!data.toString().includes(v));
   const parsed=JSON.parse(data);assert.equal(parsed.format,'ZHT-LOCAL-1');
   await p.click('#accountClose');
   return {name:'test.json',mimeType:'application/json',buffer:data};
 };
 const guest=p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('zht.sessions.3.'))));
 const test=async(f,w,h)=>{
  const p=await open(w,h,f);p.setDefaultTimeout(12000);
  try{
   assert(await p.isVisible('#accountBtn'));
   assert(await p.locator('#accountLabel').evaluate(x=>x.scrollWidth<=x.clientWidth));
   await p.click('#accountBtn');await p.click('[data-to="register"]');await p.fill('#accName','业主A');await p.fill('#accPass','weak');await p.fill('#accAgain','weak');await p.click('#accountSubmit');
   assert.match(await p.innerText('#accountNotice'),/15/);
   await p.fill('#accPass',pass);await p.click('#accountSubmit');assert.match(await p.innerText('#accountNotice'),/不一致/);
   await p.click('#stayGuest');
   await make(p,visitor);await p.waitForTimeout(350);const saved=await guest(p);
   assert(Object.keys(saved).length===1);
   await signin(p,'业主A',pass,'register');
   assert(await p.isHidden('#resumeLast'));assert(await p.isHidden('#results'));assert.equal(await p.locator('#htDraft').count(),0);
   await make(p,secret);
   await p.waitForFunction(()=>document.getElementById('saveState').innerText==='已加密保存');
   assert.deepEqual(await guest(p),saved);
   const clean=await p.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage));
   assert(!clean.includes(secret)&&!clean.includes(pass));
   const backup=await download(p);await p.reload();
   assert.equal(await p.innerText('#accountLabel'),'登录 / 注册');
   await signin(p,'业主a',pass,'register',/已在本机注册/);
   await signin(p,'业主A',secondary,'login',/不正确/);
   await signin(p,'业主B',secondary,'register');assert(await p.isHidden('#resumeLast'));
   await p.click('#remember');await p.click('#accountBtn');await logout(p);
   assert(await p.isChecked('#remember'));
   await signin(p,'业主B',secondary);assert(!await p.isChecked('#remember'));await logout(p);
   await signin(p,'业主A',pass);await restored(p);
   await p.click('#accountBtn');await p.click('#accChange');
   await p.fill('#accOld',secondary);await p.fill('#accPass',newPass);await p.fill('#accAgain',newPass);await p.click('#accountSubmit');
   await p.locator('#accountNotice:not(:empty)').waitFor();assert.match(await p.innerText('#accountNotice'),/不正确/);
   await p.fill('#accOld',pass);await p.click('#accountSubmit');await p.waitForSelector('#accLogout');
   assert.match(await p.innerText('#accountNotice'),/已修改/);await logout(p);
   await signin(p,'业主A',pass,'login',/不正确/);
   await signin(p,'业主A',newPass);await restored(p);
   await p.fill('#htDraft',secret+'最新');await logout(p);
   await signin(p,'业主A',newPass);await p.click('#resumeLast');assert.equal(await p.inputValue('#htDraft'),secret+'最新');
   await logout(p);
   await signin(p,'恢复账户',newPass,'import',/备份密码不正确/,backup);
   await signin(p,'恢复账户',pass,'import',null,backup);await restored(p);await logout(p);
   await p.click('#resumeLast');assert.equal(await p.inputValue('#htDraft'),visitor);
   await p.click('#howTo');await p.fill('#guideQuery','账号');assert.match(await p.locator('#guideAnswers details[open] summary').first().innerText(),/注册/);
   console.log('PASS',w,'guest, validations, duplicate, private storage, reload, second account, password change, encrypted archive and recovery');
  }catch(e){console.log('FAIL at width',w,await p.innerText('#accountNotice'),errs);throw e}finally{await p.close()}
 };
 await Promise.all([test(source,375,780),test(standalone,1280,860)]);
 const context=await b.newContext({offline:true,viewport:{width:821,height:800}});
 const p=await context.newPage();p.setDefaultTimeout(10000);await p.goto(file(standalone));
 assert(await p.locator('#accountLabel').evaluate(x=>x.scrollWidth<=x.clientWidth));
 await signin(p,'多页测试',pass,'register');
 const other=await p.context().newPage();other.setDefaultTimeout(8000);await other.goto(file(standalone));
 await signin(other,'多页测试',pass);await make(p,secret);await p.waitForFunction(()=>document.querySelector('#saveState').innerText==='已加密保存');
 await make(other,visitor);await other.waitForFunction(()=>document.querySelector('#saveState').innerText.includes('失败'));
 await other.click('#accountBtn');await other.waitForSelector('#accountNotice:not(:empty)');assert.match(await other.innerText('#accountNotice'),/另一页/);
 await other.close();await p.reload();await signin(p,'多页测试',pass);await restored(p);
 console.log('PASS concurrent tab conflict, latest committed data preserved');
 await context.close();

 assert.deepEqual(errs,[]);console.log('PASS offline, no page errors');
 } finally {await b.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,1200));process.exitCode=1})