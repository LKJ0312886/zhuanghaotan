'use strict';
// The lesson reads only the bundled example. Opening it never starts or replaces a quote.
window.startQuoteGuide=()=>{
  const el=id=>document.getElementById(id);
  const panel=el('handbook'), invite=el('quickLesson'), input=el('guideQuery');
  const marker='zht.intro.dismissed.v1';
  let practicing=false, at=0, picks=[], opener=null;
  function dismissInvite(){
    invite.hidden=true;
    try { localStorage.setItem(marker,'yes') } catch { /* The guide also works without storage. */ }
  }
  try { invite.hidden=localStorage.getItem(marker)==='yes' } catch { invite.hidden=false }
  // Starting a real task needs no extra confirmation and never forces the tour.
  for(const id of ['try','jumpRev','pasteBtn','resumeLast','askWithoutFile'])el(id).addEventListener('click',dismissInvite);
  el('quoteFile').addEventListener('change',dismissInvite);
  el('drop').addEventListener('drop',dismissInvite);
  el('skipLesson').onclick=()=>{dismissInvite();el('choose').focus({preventScroll:true})};

  const topics=[
    ['first','第一份报价从哪里导入？','新手 上传 图片 扫描 文件 微信 纸质 excel xlsx csv pdf 粘贴 表格',
     '点首页的“选择报价单”。Excel、PDF 和 CSV 一次选一份。同一份报价的照片可以多选，按页码拍全表头、单价和最后一页总计。',
     '先对照原单的页数和金额，再点“开始审查报价”。如果只有表格文字，点“粘贴表格”，连表头一起复制，点“读取明细”后核对并确认。',
     '没有明细？点“只有总价？先问明细”，选门店情况或粘贴销售原话。先问清全包范围、定金用途和退款条件。已有原单时，在改价复审里点“只拿到总价”，还可手填新总价对照。'],
    ['public','公开报价和视频中的报价有什么区别？','公开 实际 真实 示例 视频 预算 上海 光山 唐河 模拟',
     '点“试用公开报价”可以读入上海老房半包参考预算，或查看河南两份工程投标数据。每份都可下载 CSV，点来源能查原件。三份表来自不同项目，不能当成前后两版来算省了多少钱。',
     '上海表把主材费和辅材费相加，乘以（1＋损耗率），再加人工费，得到折算单价。合价保留原表数字。比如 PVC 下水管要问清材料栏与明细为何不同，先别把差额算成省下的钱。',
     '“视频模拟单”用于练习追问和改价复审，原价、改价和销售回复均为模拟数据。'],
    ['fix','照片漏页、数字读错或合计对不上怎么办？','导入 扫描 图片 小数点 识别 模糊 纠错 金额 差额 原图 总价 重拍 补行 部分',
     '展开“原图与页小计”，对照页码和小数点，特别留意米和平方米。在提示行改正数字，或点“完整表格与比价”补行、忽略重复项。已进入明细时点“核对原单”。',
     '漏页时“只查已读部分”只算读到的项目。先补拍，再把同一份报价的全部照片一起选上。合计仍有差异，看看总价里是否另算了税费或折扣。'],
    ['read','报价明细里，哪些钱值得先问？','查重 重复 漏项 审查 价格 单价 金额 省钱 核价 防水 材料 费用 结算 大额 每平',
     '初审每类第一项免费。先查“疑似重复”和“结算无上限”。同一面墙如果收了两笔钱，先问各做了哪道工序。解锁后能查看其余项目的分析。',
     '“需核对的项目合计”统计这些项目涉及的金额，实际能少付多少还要看改好的报价。没有单价参考时，仍可核对品牌、数量和包含的服务。',
     '想看每平方米报价，填建筑面积，再选承包方式和城市。点顶部“数据与规则”查价格出处。'],
    ['compare','两家公司怎么比价？','另一家 两家 不同公司 比较 对比 参考价 单价 同城 地区 配对',
     '先导入第一家报价。点“核对原单”，选好项目地区，再点“对比另一家报价”选第二家的文件。还在导入页时，可先点“完整表格与比价”。',
     '核实两家做的是同一处、同一工序，单位和包料范围也一致，再勾选并确认参照。若是同一家公司改了价格，请用“改价复审”。'],
    ['budget','预算和用料要求会发给施工方吗？','设置 隐私 设计师 限额 材料 修改 意向 优先',
     '用首页的“设置预算和用料要求”选好先问什么。打开报价后可在“预算与要求”里修改，修改前先保留自己写过的草稿。',
     '预算上限和私人备注不会自动写进询价消息。检查草稿后，点“复制草稿”，再粘贴到微信里自行发送。'],
    ['talk','怎么把微信回复记到报价里？','沟通 销售 赠品 赠送 免加价 不加钱 拉篮 语音 文字 消息 加价 五金 承诺 约定 怎么回 复制 追问 草稿',
     '起草询价消息和记录约定都免费。在“和施工方沟通”里粘贴对方原话，语音先在微信转成文字。“怎么回”帮你写回复，“整理回复”找出对方答应的条件。',
     '对方说“厨房多送两个拉篮”，要核对数量。说“客厅瓷砖升级 750×1500 连纹不加钱”，就看房间、规格和价格条件是否记对了。',
     '遇到加价提议，先选你的处理意见。对照金额和项目，勾选谈妥的内容，点“记下勾选的约定”。漏掉的内容可点“＋ 记一条”补上。'],
    ['revision','同一家发了新版，怎么查改动？','改价 复审 差额 对比 两版 涨价 降价 修改 后续 承诺 配对 追问 新报价',
     '先打开原报价，点“改价复审”里的“上传修改后的报价”。新版的多张照片可一次选齐。出现校对窗口时，确认页数和总计，再点“确认并对照改价”。',
     '总价差和已核实的约定条数可以免费看。解锁签约服务后，逐行看涨跌、逐条查依据。项目改了名字，先核实位置和施工范围，再手动配对。',
     '解锁后，逐条看“请确认”“只写了一部分”和“没有写清”的项目。比如水电写了封顶价，又说开槽另计，就问清算上开槽一共最多收多少。核对草稿后点“复制追问”，自行发给施工方。'],
    ['sign','签约前怎么核对、导出报告和协议？','合同 补充协议 打印 报告 收费 费用 支付 解锁 草稿 pdf 下载 签字 49.9',
     '签约服务每套房 49.9 元。签约前，同一套房改几次报价都能再核对，不重复收费。这里可以离线模拟解锁，不会扣款。',
     '从“改价复审”解锁后，可以查每一笔改动、看约定写在哪一行，复制追问发给施工方。点“签约前核对”可看三条协商稿，也能打开完整的“核价报告”和“补充协议”。',
     '在协议页点“修改签约信息与上限”，核实双方资料和金额。可“下载可编辑版”，也可点“打印 / 存为 PDF”，把打印目标选成另存为 PDF。'],
    ['save','下次怎么继续？换设备怎么备份？','我的进度 恢复 保存 找回 私人 本地 隐私 照片 换电脑 自动存档 记录 导出',
     '默认在本机保存。用原来的浏览器打开同一个文件，点“我的进度”，选要继续的报价。照片原图只供当次核对，请自己留好。',
     '换设备前打开这份报价，在“我的进度”展开“换设备或备份”，点“下载本单备份”。在新设备的同一菜单点“从私人备份恢复”。',
     '单份备份为明文，含预算和聊天内容，请勿发给施工方。共用设备时，可以在导入前取消自动保存。'],
    ['account','怎么注册、改密码或换设备登录？','账号 登录 注册 用户 密码 找回 退出 加密 备份 同步 访客',
     '点顶部“登录 / 注册”，选“注册账号”。请使用单独的长密码。账号只在当前浏览器和入口生效，刷新或关闭后要重新登录。本机没有短信找回功能。',
     '登录后点右上角账号名，可改密码或退出。换设备前点“下载加密备份”，在新设备点“从加密备份恢复”，用导出时的密码和一个未占用的账号名恢复。',
     '未登录时的报价保留在访客区，共用此浏览器的人可以看到。若要带入账号，请先下载单份备份，登录后从“我的进度”恢复。原访客记录仍然保留。'],
    ['room','需要先填户型或测温吗？','房屋核查 看房 房间 温度 潮湿 现场 户型图',
     '查报价可以直接开始。想记下看房时需要复核的位置，另点顶部“房屋核查”，按需查看“户型核查”和“看房建议”。点“返回装好谈”继续查报价。']
  ];
  function relevant(){
    if(el('modal').open){
      const box=el('inside');
      for(const [selector,key] of [['.htRecords','save'],['#intentForm','budget'],['.modalPay','sign'],['.pairGrid,#refs','compare'],['#editRows,#iq','fix'],['#text','first']])
        if(box.querySelector(selector))return key;
    }
    if(el('results').hidden)return 'first';
    const tab=document.querySelector('.tabs button.active')?.id;
    return ({resultTab:'read',dealTab:'talk',revTab:'revision',signTab:'sign',report:'sign',contract:'sign'})[tab]||'read';
  }
  // All answers are static. Queries are matched locally and never inserted as HTML.
  const normalize=value=>value.toLowerCase().replace(/[\s，。？！、？?]/g,'');
  const articles=topics.map(([key,title,tags,...lines])=>{
    const item=document.createElement('details'),heading=document.createElement('summary');
    heading.textContent=title;
    item.append(heading);
    for(const line of lines){const p=document.createElement('p');p.textContent=line;item.append(p)}
    return {key,item,title:normalize(title),terms:normalize([title,tags,...lines].join(' '))};
  });
  function search(){
    const query=normalize(input.value), primary=relevant();
    const weight=a=>Number(a.key===primary)+(query&&a.title.includes(query)?2:0);
    const sorted=articles.slice().sort((a,b)=>weight(b)-weight(a));
    let count=0;
    for(const {item,terms} of sorted){
      item.hidden=!!query&&!terms.includes(query);
      item.open=!item.hidden&&count===0;
      if(!item.hidden)count++;
    }
    el('guideAnswers').replaceChildren(...sorted.map(a=>a.item));
    el('guideClear').hidden=!input.value;
    el('guideEmpty').hidden=count>0;
    el('guideAnswers').hidden=!count;
    el('guideAnswers').scrollTop=0;
  }
  function present(isTour){
    practicing=isTour;
    el('manualPane').hidden=isTour;
    el('lessonPane').hidden=!isTour;
    el('guideName').textContent=isTour?'新手教程':'使用说明';
    el('guideExit').textContent=isTour?'跳过教程':'关闭';
    el('guideCount').textContent='';
    if(!panel.open){
      opener=document.activeElement;
      panel.showModal();
    }
    panel.scrollTop=0;
    el('guideName').focus({preventScroll:true});
  }
  function manual(){
    input.value='';search();present(false);
    el('guideAnswers').scrollTop=0;
  }
  el('howTo').onclick=el('formHelp').onclick=manual;
  input.oninput=search;
  el('guideAnswers').addEventListener('toggle',e=>{
    const item=e.target, container=el('guideAnswers');
    if(item.tagName!=='DETAILS'||!item.open||item.hidden||!panel.open||practicing)return;
    const area=container.getBoundingClientRect(),bounds=item.getBoundingClientRect();
    if(bounds.top<area.top||bounds.bottom>area.bottom)container.scrollTop+=bounds.top-area.top;
  },true);
  el('guideClear').onclick=()=>{input.value='';search();input.focus()};
  function exit(){
    if(practicing)dismissInvite();
    panel.close();
    const target=opener?.getClientRects().length?opener:el('choose');
    target.focus({preventScroll:true});
  }
  el('guideExit').onclick=exit;
  panel.oncancel=e=>{e.preventDefault();exit()};
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const b=panel.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)exit();
  };
  // Use the same prices as the 80-row sample and its revised version.
  function pages(){
    const old=window.SAMPLE, latest=window.Revision.sample();
    const find=(q,name)=>q.rows.find(r=>r.name===name).amount;
    const money=window.auditQuote.money;
    const putty=find(old,'客厅批腻子'),service=find(old,'工程管理'),changed=find(latest,'工程管理');
    const net=old.declaredTotal-latest.declaredTotal;
    const sum=old.rows.reduce((v,r)=>v+r.amount,0);
    const pair=(a,b,kind='')=>'<div class="practiceRow '+kind+'"><span>'+a+'</span><b>'+b+'</b></div>';
    return [
      {title:'拿到报价，先核对总价',lead:'首页点“选择报价单”，同一份报价的照片可以一起选。这次用样单练习，你的报价会原样保留。',
       sheet:pair('原单合计 · '+old.rows.length+' 行',money(old.declaredTotal))+pair('已读明细小计',money(sum),'accent'),
       question:'页数齐全，两边金额也一致，该点哪里？',options:['开始审查报价','改价复审'],answer:0,
       yes:'对。先审第一份报价，收到同一家公司改好的报价再做复审。',no:'改价复审要有前后两版报价。第一份先点“开始审查报价”。'},
      {title:'同一道工序，收费两次？',lead:'在“报价明细”点“疑似重复”，看看客厅墙面套餐已经包含哪些工序。',
       sheet:pair('客厅墙面套餐',money(find(old,'客厅墙面套餐')))+'<small>含批腻子和乳胶漆</small>'+pair('客厅批腻子',money(putty),'alert'),
       question:'怎么问，才能弄清这笔钱？',options:['总价还可以便宜点吗？','套餐里含腻子，另收费的是哪面墙？'],answer:1,
       yes:'问清施工位置和范围，就能判断是否重复。点“放进询价消息”，核对后自己发送。',no:'先问两项做的是不是同一面墙。只谈总价，容易漏掉重复收费。'},
      {title:'销售的哪句话算约定？',lead:'在“和施工方沟通”里粘贴对方的微信原话，点“整理回复”。加价或换料由你决定。',
       sheet:'<div class="practiceChat">“客厅腻子那笔可以减 3,840 元。还有个建议，柜体五金升级只要再加 2,000 元，要不要一起换？”</div>',
       question:'你打算保留原来的五金，该记下哪一条？',options:['取消单列的腻子费','加 2,000 元换五金'],answer:0,
       yes:'选“保留原方案”，等对方确认后勾选谈妥的内容，点“记下勾选的约定”。',no:'五金升级还在征求你的意见。保留原方案，只记下取消腻子费这一条。'},
      {title:'说好减 3,840 元，少了多少？',lead:'在“改价复审”上传同一家的新版报价，先免费看总价差和已核实的约定条数。解锁后能看到下面这样的逐项变化。',
       sheet:pair('客厅批腻子',money(putty)+' → 取消')+pair('工程管理费',money(service)+' → '+money(changed),'alert')+pair('总价',money(old.declaredTotal)+' → '+money(latest.declaredTotal)),
       question:'算上管理费的变化，总价实际少了多少？',options:[money(putty),money(net)],answer:1,
       yes:'对。腻子费少了 3,840 元，管理费多了 2,000 元，总价少了 1,840 元。模拟解锁后，点“复制追问”问清管理费为什么涨了。',no:'再看管理费。3,840 − 2,000 ＝ 1,840 元。多出的 2,000 元是管理费，和五金升级无关。'}
    ];
  }
  let lessons;
  function feedback(which){
    picks[at]=which;
    const lesson=lessons[at],right=which===lesson.answer,info=el('guideFeedback');
    el('guideOptions').querySelectorAll('button').forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===which));
      b.classList.toggle('right',i===lesson.answer);
    });
    info.textContent=right?lesson.yes:lesson.no;
    info.hidden=false;
    const body=el('lessonPage');
    if(body.scrollHeight>body.clientHeight)body.scrollTop=body.scrollHeight;
  }
  function renderStep(){
    const lesson=lessons[at],last=at===lessons.length-1,body=el('lessonPage');
    el('guideCount').textContent=(at+1)+' / '+lessons.length;
    [...el('guideRail').children].forEach((item,i)=>item.setAttribute('aria-current',i===at?'step':'false'));
    body.innerHTML='<h3 tabindex="-1" id="guideStepTitle">'+lesson.title+'</h3><p>'+lesson.lead+'</p>'+
      '<div class="practicePaper">'+lesson.sheet+'</div>'+
      '<b id="guideQuestion">'+lesson.question+'</b><div id="guideOptions" role="group" aria-labelledby="guideQuestion"></div>'+
      '<p id="guideFeedback" role="status" hidden></p>';
    lesson.options.forEach((label,i)=>{
      const b=document.createElement('button');
      b.type='button';b.textContent=label;b.setAttribute('aria-pressed','false');
      b.onclick=()=>feedback(i);
      el('guideOptions').append(b);
    });
    if(picks[at]!=null)feedback(picks[at]);
    el('guidePrev').disabled=at===0;
    el('guideNext').textContent=last?'完成教程':'下一步 →';
    body.scrollTop=0;
    panel.scrollTop=0;
    el('guideStepTitle').focus({preventScroll:true});
  }
  function start(){
    lessons=pages();picks=[];at=0;
    present(true);renderStep();
    // Keep the invitation out of the way when the user returns.
    dismissInvite();
  }
  el('startLesson').onclick=el('replayLesson').onclick=start;
  el('guidePrev').onclick=()=>{if(at>0){at--;renderStep()}};
  el('guideNext').onclick=()=>{
    if(at===lessons.length-1){exit();return}
    at++;renderStep();
  };
};
