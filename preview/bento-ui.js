const Bento=globalThis.MuscleBento;
const betaQuery=new URLSearchParams(location.search);
const sampleMode=betaQuery.get('demo')==='1';
const localBeta=sampleMode||betaQuery.get('beta')==='1'||(location.protocol==='file:'&&!globalThis.IronStorage);
let chartLift='';
function bentoHeader(route,active){
 document.body.dataset.screen=route;
 document.body.classList.toggle('logging',active);
 document.body.classList.toggle('local-beta',localBeta);
 const tools=document.querySelector('#beta-tools');
 if(!localBeta)return;
 tools.innerHTML=sampleMode?
  button(icon('rotate-ccw'),'reset-sample','icon-button','title="重置示例" aria-label="重置示例"')+
  '<a class="sample-link" href="?beta=1#overview" aria-label="退出示例，回到我的 Beta 档案">退出示例'+icon('log-out')+'</a>':
  '<a class="sample-link" href="?demo=1#overview">试用示例'+icon('arrow-up-right')+'</a>';
}
function bentoOverview(report,saved){
 const v=Bento.dashboard(report,data.session,selectedDate,!!data.profile);
 const days=v.agenda.map((day,i)=>button(
  `<small>${day.month}</small><strong>${day.day}</strong><span>${day.name}</span>`,
  day.live?'agenda-resume':'open-plan','agenda-day'+(!i?(v.active&&!day.live?'':' current'):day.month===v.agenda[i-1].month?' same-month':''),
  `data-date="${day.date}" aria-label="${day.caption} ${day.name} ${day.label}"`)).join('');
 const agenda=days?`<section class="agenda"><h2>训练安排</h2><div class="agenda-days">${days}</div></section>`:'';
 const hero=`<section class="overview-next lead-tile">
    <img src="../miniprogram/assets/lead-${v.lift}.png" alt="" fetchpriority="high">
    <div class="lead-copy">${v.context?`<p class="lead-context">${v.context}</p>`:''}
     <h2 class="${v.title.length>8?'long-title':''}">${esc(v.title)}</h2><p>${esc(v.description)}</p>
     ${button(v.cta+icon('arrow-right'),v.action,'primary',`data-date="${v.featureDate}"`)}
    </div>
   </section>`;
 const records=`<button class="single-tile bento-tile" data-action="show-singles">
  <span class="bento-title">实测单次最佳${icon('chevron-right')}</span>
  <span class="bento-pb">${v.achievements.map(a=>`<span><b>${a.name}</b><strong class="${String(a.weight).length>3?'fraction':''}">${a.weight}${a.weight==='—'?'':'<small>kg</small>'}</strong></span>`).join('')}</span>
 </button>`;
 return `<div class="overview-heading"><h1>训练概览</h1>
   <label class="overview-date"><span>${v.caption}</span>${icon('chevron-down')}<input type="date" aria-label="查看日期" id="overview-date" max="2099-12-31" value="${selectedDate}"></label>
   ${selectedDate!==P.dateKey()?button('回到今天','today-date','link'):''}</div>
  ${saved}
  <div class="bento-grid ${agenda?'':'no-agenda'}">
   ${agenda}${hero}
   ${button(icon('plus')+'快速记录','free-log','quick-tile')}
   ${records}
   <section class="chart-tile bento-tile">${bentoChart(report.trends,v.lift)}</section>
  </div>
  <div class="overview-tools">
   ${button(icon(data.session?'clipboard-list':'calendar-days')+(data.session?'查看训练计划':'自由选择训练'),data.session?'browse-plan':'today','link')}
   ${button(icon('activity')+'恢复反馈','quick-feedback','link')}
  </div>`;
}
function bentoChart(trends,initial){
 const model=Bento.chart(trends.find(t=>t.id===(chartLift||initial))||trends[0]);
 const select=`<label class="trend-select"><span>${model.name}</span>${icon('chevron-down')}
   <select id="chart-lift" aria-label="查看主项趋势">${trends.map(t=>`<option value="${t.id}" ${t.id===model.id?'selected':''}>${t.name}</option>`).join('')}</select></label>`;
 const title=`<h2 class="bento-title">${select} · 近八周训练量 <small>kg·次</small></h2>`;
 if(model.empty)return title+'<p class="bento-empty">这八周还没有'+model.name+'工作组记录</p>';
 return title+`<div class="volume-plot">
   <div class="volume-axis" aria-hidden="true">${model.axis.map(n=>`<span>${n.toLocaleString('zh-CN')}</span>`).join('')}</div>
   <div class="volume-columns">${model.weeks.map(w=>`<button class="volume-column" data-action="week-detail"
    aria-label="${w.start} 至 ${w.end}，${w.sets} 组，${w.volume} kg·次" title="${w.end} · ${w.sets} 组 · ${w.volume} kg·次">
     <span style="height:${w.height}%"></span><small>${w.label}</small></button>`).join('')}</div>
  </div>`;
}
function bentoWorkout(session){
 const f=Bento.focus(session,data),r=session.sets[f.index],past=session.date!==P.dateKey();
 const title=r?`<h2>${esc(f.name)}</h2><strong class="focus-index">第 ${esc(f.number)} 组</strong>`:
  `<h2>${f.skipped?'已处理所有组':'本次训练已完成'}</h2>`;
 const timer=`<div class="focus-timer" id="timer" hidden>
   <div><span>组间休息</span>${button('跳过','skip','link','aria-label="结束休息"')}</div>
   <strong id="timer-value" role="timer">00:00</strong><div class="rest-actions">
   ${button('−15 秒','adjust-rest','','data-seconds="-15"')}${button('+15 秒','adjust-rest','','data-seconds="15"')}</div></div>`;
 const target=r?`<div class="focus-target"><span>${esc(f.label)}</span><strong>${esc(f.load)}</strong>${f.amount?`<b>× ${esc(f.amount)}</b>`:''}</div>`:'';
 const input=(name,field,value)=>`<label>${name}<input type="number" inputmode="${field==='weight'?'decimal':'numeric'}" min="${field==='weight'?0:1}" step="${field==='weight'?'any':1}" max="${field==='weight'?600:300}" data-current="${field}" data-index="${f.index}" value="${esc(value)}"></label>`;
 let fields='';
 if(past)fields='<p class="notice">训练草稿已跨日，请保存已完成组或放弃，再重新评估今天的计划。</p>';
 else if(r&&f.blocked)fields=`<p class="notice warning">${esc(f.tip)}</p>`;
 else if(r)fields=`<div class="focus-inputs">
   ${input(f.weightUnit==='杠铃总重 kg'?'实际重量 kg':esc(f.weightUnit),'weight',f.value)}
   ${input(f.unit==='次'?'实际次数':f.unit==='次/侧'?'每侧次数':'保持秒数','reps',r.reps)}</div>
   ${f.needsLoad?`<div class="start-hint"><span>${esc(f.tip)}</span>${button('记录试重','focus-trial','link',`data-id="${f.exercise}"`)}</div>`:''}
   <p class="focus-advice">${esc(r.advice||'')}</p>
   ${button(icon('check')+'完成本组','complete-current','primary complete-current',`data-index="${f.index}"`)}`;
 const rows=f.completed.map(s=>`<li><span>${esc(s.name)} 第 ${esc(s.index)} 组</span><b>${esc(s.dose)}</b>${s.valid?icon('check'):'<small>已标记</small>'}</li>`).join('');
 return `<section class="focus-pane" aria-label="当前组"><div aria-live="polite">${title}
  <p>已完成 ${f.done} / ${f.total} 组${f.skipped?' · 放弃 '+f.skipped+' 组':''}</p></div>
  ${session.mode==='test'?'<p class="notice">单次测试遇到失败、疼痛或动作失控，请立即停止加重。</p>':''}
  <div class="focus-metrics">${timer}${target}</div>${fields}
  ${rows?`<h3>已完成${f.done>3?' · 最近三组':''}</h3><ul class="focus-done">${rows}</ul>`:''}
  ${button('结束并保存','focus-finish',r?'link':'primary')}
 </section>`;
}
// Invalidate values carried from the reopened set without replacing the active input.
function refreshReopenedExercise(section,index){
 let first;
 section.querySelectorAll('[data-set][data-field="weight"]').forEach(input=>{
  const i=Number(input.dataset.set),row=data.session.sets[i];
  if(row.done||row.skipped)return;
  const entry=Bento.loadEntry(data.session,i,data);
  if(!first)first=row.calibrationRequired?entry.label+' · '+entry.load:'重量记录方式';
  if(i<index)return;
  if(i!==index&&row.calibrationRequired)input.value=entry.value;
  const target=input.closest('.set-row').querySelector('.set-target');
  target.querySelector('strong').textContent=(entry.label==='目标'?'本组目标':entry.label)+' · '+entry.target;
  const source=target.querySelector('details p');
  if(source)source.textContent=entry.source||'';
 });
 const summary=section.querySelector('.load-entry>span');
 if(summary&&first)summary.textContent=first;
}
// Mirror the existing row editor without re-rendering it during a blur or swallowing a tap.
function syncFocusInput(index){
 const pane=app.querySelector('.focus-pane');
 if(!pane)return;
 const row=data.session.sets[index],focus=Bento.focus(data.session,data);
 if(row.done||focus.index!==Number(pane.querySelector('[data-current]')?.dataset.index??-1)){
   pane.outerHTML=bentoWorkout(data.session);globalThis.lucide?.createIcons();tick();return;
 }
 if(focus.index!==index)return;
 pane.querySelectorAll('[data-current]').forEach(input=>{
   if(document.activeElement!==input)input.value=input.dataset.current==='weight'?focus.value:row[input.dataset.current];
 });
 const advice=pane.querySelector('.focus-advice');if(advice)advice.textContent=row.advice||'';
}
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='overview-date'&&el.value){
  const date=document.querySelector('#date');date.value=el.value;date.dispatchEvent(new Event('change',{bubbles:true}));
 }
 if(el.id==='chart-lift'){
  chartLift=el.value;const report=K.overview(data,selectedDate);
  app.querySelector('.chart-tile').innerHTML=bentoChart(report.trends,chartLift);
  globalThis.lucide?.createIcons();app.querySelector('#chart-lift').focus({preventScroll:true});
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');if(!el)return;
 const action=el.dataset.action;
 if(action==='reset-sample'&&sampleMode&&confirm('将示例档案恢复到第 3 组。只会替换示例中的试用记录。')){
   try{store.save(Bento.example());location.hash='overview';location.reload();}catch(err){error(err.message);}
 }
 if(action==='quick-feedback')feedbackDialog();
 if(action==='week-detail'){
  const chart=el.closest('.chart-tile'),previous=chart.querySelector('.week-detail');
  if(previous)previous.remove();
  if(el.getAttribute('aria-pressed')==='true'){el.setAttribute('aria-pressed','false');return;}
  const note=document.createElement('div');note.className='week-detail';note.setAttribute('role','status');
  note.textContent=el.getAttribute('aria-label');chart.append(note);
  chart.querySelectorAll('.volume-column').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
 }
 if(action==='show-singles')app.querySelector('.overview-achievements').scrollIntoView({block:'start'});
 if(action==='agenda-resume')app.querySelector('[data-action="resume"]').click();
 if(action==='focus-finish')app.querySelector('[data-action="finish"]').click();
 if(action==='focus-trial')calibrationDialog(el.dataset.id);
});
