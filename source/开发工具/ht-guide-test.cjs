'use strict';
// Optional browser regression suite. Run from a source package with Playwright installed.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('assert').strict,{pathToFileURL}=require('url');
const root=path.basename(__dirname)==='开发工具'?path.dirname(__dirname):__dirname;
const source=path.join(root,'htapp/index.html');
const standalone=path.join(root,'装好谈-装修报价与谈判助手.html');
const file=f=>pathToFileURL(path.resolve(f)).href;
const sample=n=>path.join(root,fs.existsSync(path.join(root,'视频复现'))?'视频复现':'',n);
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
 const contextTitle=p=>p.locator('#guideAnswers details[open]:visible summary').first().innerText();
 const reading=async(p,key,title)=>{
   await p.click(key);
   assert.match(await contextTitle(p),title);
 };
 const iso=p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('zht.sessions.'))));
 const checkSize=async(p,selector='#handbook')=>{
  const m=await p.locator(selector).evaluate(el=>[el.scrollWidth-el.clientWidth,el.getBoundingClientRect().left,innerWidth-el.getBoundingClientRect().right]);
  assert(m[0]<2&&m[1]>=-1&&m[2]>=-1,JSON.stringify(m));
 };
 async function first(p,w){
   const click=id=>p.click('#'+id);
   assert(await p.isVisible('#quickLesson'));
   await checkSize(p,'body');await click('skipLesson');
   assert(await p.isHidden('#quickLesson'));assert(await p.isVisible('#choose'));
   await p.reload();assert(await p.isHidden('#quickLesson'));
   await reading(p,'#howTo',/第一份/);
   assert.equal(await p.locator('#guideAnswers details').count(),12);
   for(const [q,title] of [['公开报价',/公开报价/],['比价',/比价/],['备份',/备份/],['照片',/照片/],['微信',/微信/],['房屋核查',/户型/]]){
     await p.fill('#guideQuery',q);assert.match(await contextTitle(p),title);await checkSize(p);
   }
   await p.fill('#guideQuery','xxxxxxx');assert(await p.isVisible('#guideEmpty'));
   await click('guideClear');assert.equal(await p.locator('#guideAnswers details:visible').count(),12);
   await click('replayLesson');await click('guideNext');await click('guideExit');
   assert(await p.isHidden('#handbook'));assert(await p.isVisible('#choose'));assert.deepEqual(await iso(p),{});
   console.log('PASS skip, reopen, help search, mid-exit',w);
 }
 async function tutorial(p,w){
   const click=id=>p.click('#'+id);
   await click('startLesson');
   assert(await p.isDisabled('#guidePrev'));
   for(const [i,answer] of [0,1,0,1].entries()){
     assert.equal(await p.innerText('#guideCount'),(i+1)+' / 4');
     const buttons=p.locator('#guideOptions button');
     await buttons.nth(1-answer).click();assert(await p.isVisible('#guideFeedback'));
     await buttons.nth(answer).click();
     assert.equal(await p.locator('#guideOptions .right').getAttribute('aria-pressed'),'true');
     assert(await p.locator('#guideFeedback').evaluate(e=>e.getBoundingClientRect().bottom<=e.parentElement.getBoundingClientRect().bottom+1));
     await checkSize(p);await checkSize(p,'#lessonPage');
     if(i===3)assert.match(await p.innerText('#guideFeedback'),/1,840/);
     if(i===2){await click('guidePrev');assert(await p.isVisible('#guideFeedback'));await click('guideNext')}

     await click('guideNext');
   }
   assert(await p.isHidden('#handbook'));assert(await p.isVisible('#choose'));assert(await p.isHidden('#quickLesson'));
   assert.deepEqual(await iso(p),{});await p.reload();assert(await p.isHidden('#quickLesson'));
   console.log('PASS practice 4 steps, right/wrong, back, complete, reload',w);
 }
 async function task(p){
   const click=id=>p.click('#'+id);
   await click('try');await p.fill('#htLimit','213795');await reading(p,'#formHelp',/预算/);
   await click('replayLesson');await p.keyboard.press('Escape');
   assert(await p.isVisible('#modal'));assert.equal(await p.inputValue('#htLimit'),'213795');
   await click('htConfirm');
   assert.match(await p.innerText('#metrics'),/210,218/);
   await reading(p,'#howTo',/报价明细/);await click('guideExit');
   await p.click('[data-cat="重复"]');assert.match(await p.innerText('#detail'),/腻子/);
   await click('goTalk');await p.fill('#htDraft','请核实两个项目是否重复。');await p.fill('#htAnswer','还没点整理的文字。');
   await p.waitForTimeout(280);
   const saved=await iso(p);assert.equal(Object.keys(saved).length,1);
   await reading(p,'#howTo',/微信/);await click('replayLesson');await click('guideNext');await click('guideExit');
   assert.equal(await p.inputValue('#htDraft'),'请核实两个项目是否重复。');
   assert.equal(await p.inputValue('#htAnswer'),'还没点整理的文字。');
   assert.deepEqual(await iso(p),saved);
   await click('htSim');await click('htD0');await click('htSim');
   assert.equal(await p.locator('[data-pick]:checked').count(),4);
   await click('confirmBatch');await click('htReview');
   assert.match(await p.innerText('#rev'),/净降\s*¥1,840/);
   await reading(p,'#howTo',/同一家/);await click('guideExit');
   assert(await p.isVisible('#rvUnlock'));
   assert(await p.isHidden('#revCopy'));assert(await p.isHidden('#revDraft'));
   assert.equal(await p.locator('.rv-check:visible,.rv-change:visible').count(),0);
   for(const id of ['signTab','report','contract']){
     await click(id);assert(await p.isVisible('#unlock'));
     assert(await p.isHidden('#copyThree'));assert(await p.isHidden('#document'));
     await click('dismiss');assert(await p.isVisible('#rvUnlock'));
   }
   await click('rvUnlock');await reading(p,'#formHelp',/签约/);await click('guideExit');await click('unlock');
   assert(await p.isVisible('#revCopy'));assert(await p.isVisible('#revDraft'));assert(await p.isHidden('#rvUnlock'));
   await click('signTab');assert(await p.isVisible('#copyThree'));await reading(p,'#howTo',/签约/);await click('guideExit');
   await click('report');
   assert(await p.isVisible('#document'));
   await click('contract');await reading(p,'#howTo',/签约/);await click('guideExit');
   assert(await p.isVisible('#printDoc'));await p.emulateMedia({media:'print'});assert(await p.isHidden('#handbook'));assert(await p.isHidden('#howTo'));
   await p.emulateMedia({media:'screen'});await click('sessions');await reading(p,'#formHelp',/备份/);
   await click('guideExit');await click('dismiss');await p.reload();await p.click('#resumeLast');
   assert.match(await p.innerText('#fileLabel'),/80 行/);
   console.log('PASS nested budget, saved drafts, sales/4 promises, free net 1840, cancel/confirm simulated unlock, revision evidence and signing, contract/print, session restore');
 }
 async function upload(p){
    await p.setInputFiles('#quoteFile',sample('装好谈-80行模拟报价.xlsx'));
    await p.waitForSelector('#iqRun',{timeout:15000});
    await reading(p,'#formHelp',/照片/);await p.click('#guideExit');
    assert(await p.isVisible('#iqRun'));await p.selectOption('#iqCity','上海');await p.click('#iqRun');
    await p.click('#review');await p.click('#pair');
    await p.setInputFiles('#pairFile',sample('装好谈-另一家模拟报价.csv'));
    await p.waitForSelector('.pairGrid');await reading(p,'#formHelp',/比价/);await p.click('#guideExit');await p.click('#dismiss');
    await p.click('#revTab');await p.setInputFiles('#revFile',sample('装好谈-模拟改价单.csv'));
    await p.waitForSelector('#rvUnlock');
    assert(await p.isHidden('#revCopy'));assert.match(await p.innerText('#rev'),/净降\s*¥1,840/);
    await p.click('#rvUnlock');await p.click('#unlock');await p.waitForSelector('#revCopy');
    assert.match(await p.innerText('#rev'),/净降\s*¥1,840/);
    assert(await p.locator('#revFile').evaluate(n=>n.multiple));assert(await p.locator('#quoteFile').evaluate(n=>n.multiple));
    console.log('PASS Excel before, alternate CSV, revision CSV');
 }
 const run=async(w,h,f,go,nosave=false)=>{
   const p=await open(w,h,f,nosave);try{await go(p,w)}catch(e){console.log('Failure',w,(await p.locator('dialog[open]').allTextContents()).join('').slice(0,190));throw e}finally{await p.close()}
 };
 await Promise.all([run(375,780,standalone,first),run(320,568,standalone,tutorial),run(1280,840,source,tutorial)]);
 await Promise.all([run(390,854,standalone,task),run(1360,840,source,task)]);
 await Promise.all([run(1200,820,standalone,upload),run(844,390,source,async(p,w)=>{
    await p.click('#startLesson');await p.keyboard.press('Escape');assert(await p.isHidden('#quickLesson'));
    await p.click('#howTo');await p.fill('#guideQuery','备份');await checkSize(p);await p.click('#guideExit');
    await p.click('#try');await p.click('#htConfirm');assert(await p.isVisible('#resultTab'));
    console.log('PASS no localStorage, landscape',w);
 },true)]);

 assert.deepEqual(errs,[]);console.log('PASS offline, no page errors');
 } finally {await b.close()}
})().catch(e=>{console.error(String(e.stack||e).slice(0,1200));process.exitCode=1})