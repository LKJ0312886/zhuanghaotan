'use strict';
// Local, password-protected workspaces. Only the current page retains a CryptoKey.
// A project backup exported separately as JSON still needs to be kept private.
(()=>{
 const $=id=>document.getElementById(id);
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 const dbName='zht.accounts.v1:'+location.pathname;
 const notice=message=>Object.assign(new Error(message),{publicMessage:message});
 const conflict='另一页已更新了这个账号。请先下载本单备份，再退出并重新登录。';
 const badLogin='账号或密码不正确，请检查后重试。';
 const random=n=>crypto.getRandomValues(new Uint8Array(n));
 const base64=data=>{
   const v=new Uint8Array(data);let s='';
   for(let i=0;i<v.length;i+=16384)s+=String.fromCharCode(...v.subarray(i,i+16384));
   return btoa(s);
 };
 const binary=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const normalized=s=>s.trim().normalize('NFKC').toLowerCase();
 const validName=s=>/^[\p{L}\p{N}_.-]{2,24}$/u.test(s);
 const dbOpen=()=>new Promise((resolve,reject)=>{
   if(!window.indexedDB||!window.crypto?.subtle||!window.isSecureContext){
     reject(notice('这个浏览器无法使用本机账号。请用新版 Chrome 或 Edge 打开，或继续访客试用。'));return;
   }
   const req=indexedDB.open(dbName,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('accounts',{keyPath:'user'});
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>resolve(req.result);
 });
 // Compare revisions inside one transaction. Never overwrite another tab's newer changes.
 async function accountRow(user,update,expected){
   const db=await dbOpen();
   try{
     return await new Promise((resolve,reject)=>{
       const tx=db.transaction('accounts',update?'readwrite':'readonly'),store=tx.objectStore('accounts');
       let result,failure;
       tx.oncomplete=()=>resolve(result);
       tx.onabort=()=>reject(failure||tx.error||new Error('aborted'));
       const q=store.get(user);
       q.onsuccess=()=>{
         result=q.result;if(!update)return;
         if(expected===null?!!result:result?.version!==expected){
           failure=notice(expected===null?'这个账号已在本机注册。请直接登录，或换个账号名。':conflict);
           tx.abort();return;
         }
         store.put(update);
       };
     });
   }finally{db.close()}
 }
 async function derive(password,salt){
   const material=await crypto.subtle.importKey('raw',enc.encode(password.normalize('NFC')),'PBKDF2',false,['deriveKey']);
   return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,
     {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 const params=(user,iv)=>({name:'AES-GCM',iv,additionalData:enc.encode('zht.local.v1/'+user)});
 async function seal(user,key,salt,value){
   const iv=random(12);
   const cipher=await crypto.subtle.encrypt(params(user,iv),key,enc.encode(value));
   return {user,salt,iv,cipher,version:base64(random(16))};
 }
 async function unlock(user,password,record){
   const key=await derive(password,record?.salt||random(16));
   if(!record)throw notice(badLogin);
   try{
     const clear=await crypto.subtle.decrypt(params(user,record.iv),key,record.cipher);
     const data=JSON.parse(dec.decode(clear));
     if(data?.schema!==1||!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw Error();
     for(const [id,r] of Object.entries(data.records)){
       if(!/^(HT|ZQ)-[A-Z0-9]{6}$/.test(id)||r.progress?.id!==id||!Array.isArray(r.progress.rows)||!Number.isFinite(r.at))throw Error();
     }
     return {key,data};
   }catch{throw notice(badLogin)}
 }
 async function create(user,password,data){
   const salt=random(16),key=await derive(password,salt);
   const row=await seal(user,key,salt,JSON.stringify(data));
   await accountRow(user,row,null);
   return workspace(row,key,data);
 }
 function workspace(row,key,data){
   const user=row.user;
   let pending=Promise.resolve(),failure=null,serial=0,confirmed=0;
   function persist(){
     const ticket=++serial,value=JSON.stringify(data);
     pending=pending.then(async()=>{
       const next=await seal(user,key,row.salt,value);
       await accountRow(user,next,row.version);
       row=next;confirmed=ticket;failure=null;
     }).catch(error=>{failure=error.publicMessage||'账号保存失败。请检查浏览器存储空间，并下载本单备份。'});
     return pending;
   }
   return {
     user,
     get paused(){return data.paused===true},
     get dirty(){return serial!==confirmed},
     get error(){return failure},
     list:()=>Object.values(data.records),
     read:id=>structuredClone(data.records[id]),
     pause(v){data.paused=v;return persist()},
     write(record){data.records[record.progress.id]=structuredClone(record);return persist()},
     async ready(){await pending;if(failure)throw notice(failure)},
     async change(current,next){
       await this.ready();
       await unlock(user,current,row);
       const salt=random(16),newKey=await derive(next,salt);
       const updated=await seal(user,newKey,salt,JSON.stringify(data));
       await accountRow(user,updated,row.version);
       row=updated;key=newKey;
     },
     async archive(){
       await this.ready();
       return JSON.stringify({format:'ZHT-LOCAL-1',user,salt:base64(row.salt),iv:base64(row.iv),cipher:base64(row.cipher)});
     }
   };
 }
 // The backup is authenticated before creating a fresh, independent local account.
 async function fromFile(file,user,password){
   if(!file||file.size>70e6)throw notice('请选择不超过 70 MB 的加密账号备份。');
   let row;
   try{
     const x=JSON.parse(await file.text());
     if(x.format!=='ZHT-LOCAL-1'||!validName(x.user))throw Error();
     row={user:x.user,salt:binary(x.salt),iv:binary(x.iv),cipher:binary(x.cipher).buffer};
     if(row.salt.length!==16||row.iv.length!==12)throw Error();
   }catch{throw notice('请选用“下载加密备份”保存的账号文件。单份报价请在“我的进度”中恢复。')}
   let opened;
   try{opened=await unlock(row.user,password,row)}catch{throw notice('备份密码不正确，或文件不完整。请用导出时的密码重试。')}
   return create(user,password,opened.data);
 }
 const panel=$('accountDialog');
 const titles={login:'本机账号',register:'本机账号',import:'恢复账号',change:'修改密码',profile:'我的账号'};
 let current=null,app,mode='login',busy=false,attempts=0,waitUntil=0;
 let remembered='';
 const prompt=(s,ok=false)=>{
   const msg=$('accountNotice');msg.textContent=s;msg.classList.toggle('accountOk',ok);
   if(s&&panel.open)panel.scrollTop=panel.scrollHeight;
 };
 function displayPassword(id,label,auto){
   return '<label for="'+id+'">'+label+'</label><div class="accountPassword"><input type="password" id="'+id+'" name="'+id+'" maxlength="256" autocomplete="'+auto+'" required><button type="button" data-reveal="'+id+'" aria-pressed="false">显示</button></div>';
 }
 function hide(){
   if(busy)return;
   panel.close();$('accountContent').replaceChildren();prompt('');remembered='';
 }
 function header(){
   $('accountLabel').textContent=current?current.user:'登录 / 注册';
   $('accountBtn').classList.toggle('signed',!!current);
   $('accountBtn').title=current?'我的账号 · '+current.user:'登录或注册本机账号';
 }
 function screen(kind){
   if(busy)return;
   if($('accName'))remembered=$('accName').value;
   mode=kind;prompt('');
   const change=mode==='change',createMode=mode==='register',restore=mode==='import',login=mode==='login';
   $('accountTitle').textContent=titles[kind];
   const root=$('accountContent');
   if(mode==='profile'){
     root.innerHTML='<div class="accountIdentity"><span id="accInitial"></span><div><b id="accWho"></b><p id="accTotal"></p></div></div>'+
       '<p class="accountHint">报价只保存在本机。换设备或清理浏览器前，先下载加密备份。刷新或关闭本页后需要重新登录。</p>'+
       '<div class="accountMenu"><button id="accProgress">查看我的进度<span>→</span></button><button id="accChange">修改密码<span>→</span></button><button id="accBackup">下载加密备份<span>↓</span></button></div>'+
       '<p class="accountHint" id="accountLeave"></p><button id="accLogout" class="quiet">退出登录</button>';
     $('accInitial').textContent=Array.from(current.user)[0].toUpperCase();
     $('accWho').textContent=current.user;
     $('accTotal').textContent='本机账号 · '+current.list().length+' 份报价';
     $('accountLeave').textContent=app.leaveHint();
     $('accProgress').onclick=()=>{hide();$('sessions').click()};
     $('accChange').onclick=()=>screen('change');
     $('accBackup').onclick=()=>run(async()=>{
       await app.flush();const file=await current.archive();
       app.download(file,'装好谈-账号备份-'+new Date().toISOString().slice(0,10)+'.json','application/json');
       prompt('请保存好文件和当前密码。备份仅包含已保存的报价，恢复时请使用导出时的密码。',true);
     });
     $('accLogout').onclick=()=>run(async()=>{
       await app.flush();
       if(!app.mayLeave())return;
       busy=false;hide();switchTo(null,'已退出登录，当前为访客。');
     });
     if(current.error)prompt(current.error);
   }else{
     const intro=change?'修改后用新密码登录。之前导出的加密备份仍需使用原密码。':
       restore?'选择从装好谈导出的加密备份。用备份密码在本机恢复为独立账号，请取一个尚未使用的账号名。':
       createMode?'报价、预算和沟通记录会加密保存在这个浏览器里。请记好密码，本机账号无法在线找回。':
       '登录后，接着核对上次的报价和施工方的回复。';
     const nav=login||createMode?'<div class="accountTabs"><button type="button" data-to="login" aria-pressed="'+login+'">登录</button><button type="button" data-to="register" aria-pressed="'+createMode+'">注册账号</button></div>':'';
     root.innerHTML=nav+'<p class="accountHint">'+intro+'</p>'+
       '<form id="accountForm" autocomplete="on">'+
       (restore?'<label for="accFile">加密账号备份</label><input type="file" id="accFile" accept=".json" required>':'')+
       (!change?'<label for="accName">'+(restore?'恢复后的账号名':'账号名')+'</label><input id="accName" name="username" placeholder="2 至 24 个字，可用中文、英文或数字" autocapitalize="none" spellcheck="false" maxlength="48" autocomplete="username" required>':
         '<input type="text" hidden id="accOwner" autocomplete="username">'+displayPassword('accOld','当前密码','current-password'))+
       displayPassword('accPass',change?'新密码':restore?'备份密码':'密码',login||restore?'current-password':'new-password')+
       (change||createMode?'<div class="pwdRule" id="accRule">至少 15 个字符，可以用一句容易记住的长句。</div>'+displayPassword('accAgain',change?'再次输入新密码':'确认密码','new-password'):'')+
       '<button type="submit" id="accountSubmit" class="primary">'+(change?'保存新密码':createMode?'注册并登录':restore?'恢复并登录':'登录')+'</button></form>'+
       (change?'<button class="accountLink" data-to="profile">返回我的账号</button>':restore?'<button class="accountLink" data-to="login">返回登录</button>':
       '<div class="accountBottom"><button class="accountLink" data-to="import">从加密备份恢复</button><button id="stayGuest" class="accountLink">继续访客使用</button></div>')+
       (!change?'<p id="accGuestNote" class="accountHint"></p>':'');
     if(change)$('accOwner').value=current.user;
     else{
       $('accName').value=remembered;
       $('accGuestNote').textContent='访客进度单独保存，未加密。'+app.leaveHint();
     }
     for(const btn of root.querySelectorAll('[data-to]'))btn.onclick=()=>screen(btn.dataset.to);
     for(const btn of root.querySelectorAll('[data-reveal]'))btn.onclick=()=>{
       const field=$(btn.dataset.reveal),show=field.type==='password';
       field.type=show?'text':'password';btn.textContent=show?'隐藏':'显示';btn.setAttribute('aria-pressed',String(show));
     };
     if($('stayGuest'))$('stayGuest').onclick=hide;
     if($('accRule'))$('accPass').oninput=()=>{
       const n=Array.from($('accPass').value.normalize('NFC')).length;
       $('accRule').textContent=n<15?'还差 '+(15-n)+' 个字符。可以用一句容易记住的长句。':'长度已满足要求。请勿复用其他网站的密码。';
     };
     $('accountForm').onsubmit=ev=>{ev.preventDefault();run(authorize)};
   }
   if(!panel.open)panel.showModal();
   panel.scrollTop=0;
   const focus=mode==='profile'?$('accountClose'):change?$('accOld'):restore?$('accFile'):$('accName');
   focus.focus({preventScroll:true});
 }
 async function run(fn){
   if(busy)return;
   prompt('');busy=true;panel.setAttribute('aria-busy','true');
   const fields=Array.from(panel.querySelectorAll('input,button'));
   fields.forEach(e=>e.disabled=true);
   try{await fn()}catch(e){
     prompt(e.publicMessage||'本机存储不可用或空间不足。请检查浏览器设置，或继续访客试用。');
     if(e.publicMessage===badLogin){
       attempts++;if(attempts>=5){waitUntil=Date.now()+30000;attempts=0}
     }
   }finally{
     fields.forEach(e=>e.disabled=false);
     panel.removeAttribute('aria-busy');busy=false;
   }
 }
 async function authorize(){
   const user=current?current.user:normalized($('accName').value);
   if(!window.crypto?.subtle||!window.indexedDB||!window.isSecureContext)throw notice('本机账号需要浏览器加密和本地数据库支持。请用新版 Chrome 或 Edge 打开，或以访客身份继续。');
   const password=$('accPass').value.normalize('NFC');
   if(!validName(user))throw notice('账号名需 2 至 24 个字符，可用中英文、数字、点、下划线或短横线。');
   if(mode==='register'||mode==='change'){
     if(Array.from(password).length<15||!password.trim())throw notice('请使用至少 15 个字符的密码，可以用一句长句。');
     if($('accAgain').value.normalize('NFC')!==password)throw notice('两次输入的密码不一致，请重新确认。');
   }
   if(waitUntil>Date.now())throw notice('连续尝试了多次，请在 '+Math.ceil((waitUntil-Date.now())/1000)+' 秒后重试。');
   if(mode==='change'){
     const old=$('accOld').value;
     if(old.normalize('NFC')===password)throw notice('新密码需要和当前密码不同。');
     await app.flush();await current.change(old,password);
     attempts=0;busy=false;screen('profile');prompt('密码已修改。请用新密码登录，并重新下载加密备份。',true);return;
   }
   await app.flush();
   if(!app.mayLeave())return;
   let next;
   if(mode==='register'){
     if(await accountRow(user))throw notice('这个账号已在本机注册。请直接登录，或换个账号名。');
     next=await create(user,password,{schema:1,paused:false,records:{}});
   }
   if(mode==='import')next=await fromFile($('accFile').files[0],user,password);
   if(mode==='login'){
     const row=await accountRow(user);
     const opened=await unlock(user,password,row);
     next=workspace(row,opened.key,opened.data);
   }
   const message=mode==='register'?'注册成功，已登录本机账号。':mode==='import'?'已恢复账号备份。':'已登录，可从“我的进度”继续。';
   attempts=0;busy=false;hide();switchTo(next,message);
 }
 // Replace the entire private UI, including the room iframe and draft controls, on identity changes.
 const ids=['shellHeader','shellMain','modal','houseWin','handbook'];
 const clean=ids.map(id=>$(id).cloneNode(true));
 function switchTo(next,message){
   if(app){
     app.stop();
     ids.forEach((id,i)=>$(id).replaceWith(clean[i].cloneNode(true)));
   }
   current=next;
   app=window.startQuoteDesk(current);
   window.startQuoteGuide();
   header();
   $('accountBtn').onclick=()=>{app.flush();screen(current?'profile':'login')};
   if(message){window.scrollTo(0,0);app.notify(message)}
 }
 $('accountClose').onclick=hide;
 panel.oncancel=ev=>{ev.preventDefault();hide()};
 panel.onclick=ev=>{
   if(ev.target!==panel)return;
   const r=panel.getBoundingClientRect();
   if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)hide();
 };
 window.addEventListener('pageshow',e=>{if(e.persisted&&current)location.reload()});
 switchTo(null,'');
 window.quoteDeskReady=true;
 const help=document.getElementById('openHelp');
 if(help)help.hidden=true;
})();
