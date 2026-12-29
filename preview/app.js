/* Browser-only preview. Planning, catalog, geometry and persistence are shared with the mini program. */
const C=globalThis.MuscleCatalog,P=globalThis.MusclePlanner,A=globalThis.MuscleAnatomy,S=globalThis.MuscleScience,F=globalThis.MuscleFigures;
const qaName=new URLSearchParams(location.search).get('qa');
const driver=localBeta?{
 getStorageSync:key=>localStorage.getItem(key),
 setStorageSync:(key,value)=>localStorage.setItem(key,value)
}:globalThis.MuscleSync.driver(qaName);
const store=localBeta?Bento.localStore(driver,sampleMode):globalThis.MuscleStore.createStore(driver);
const app=document.querySelector('#app'),dialog=document.querySelector('#detail');
dialog.addEventListener('cancel',event=>{if(!canCloseEditor())event.preventDefault();});
let data=globalThis.MuscleStore.empty(),loadError='',page='today',lift='squat',muscle='quads',side='front',equipment='全部器械',query='',filter='all',selectedDate=P.dateKey(),freeMode='',readiness={fatigue:2,pain:false},overrides={},planEdits={},viewingSession=true,currentPlan;
try{data=store.load();readiness=K.feedback(data,P.dateKey())||readiness;}catch(e){loadError=e.message;}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>`<i data-lucide="${name}"></i>`;
const navs=[['overview','概览','layout-grid'],['today','今日训练','calendar-days'],['atlas','肌肉图谱','accessibility'],['history','训练记录','chart-no-axes-combined'],['profile','我的档案','user-round']];
const button=(label,action,cls='',extra='')=>`<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
function toast(message){const el=document.querySelector('#toast');el.textContent=message;el.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.style.display='none',3500);}
function error(message){let el=document.querySelector('#error');if(!el){el=document.createElement('div');el.id='error';el.className='error';app.prepend(el);}el.textContent=message;el.scrollIntoView({block:'nearest'});}
function commit(next){if(loadError)throw Error(loadError);const latest=store.load();if((latest.session?.id||null)!==(data.session?.id||null))throw Error('当前训练已在其他页面变化，请刷新后重试');store.save(next);data=next;render();}
let viewFrozen=false;
function plan(){
 if(viewFrozen&&data.session)return frozenPlan(data.session);
 const p=customBase(K.prescription(data,lift,selectedDate,readiness,{mode:freeMode||undefined}));
 for(const [original,chain] of Object.entries(overrides)){
   let id=original;
   for(const next of chain){
    if(!p.exercises.some(e=>e.id===id))break;
    try{
     const replacement=K.chooseExercise(data,p,next,id);
     p.exercises=p.exercises.map(e=>e.id===id?replacement:e);
     id=next;
    }catch(error){(p.adjustments||=[]).push(C.byId(next).name+' · '+error.message);break;}
   }
 }
 for(const id of addedExercises){
  if(p.exercises.some(e=>e.id===id))continue;
  try{p.exercises.push(K.chooseExercise(data,p,id));}
  catch(error){(p.adjustments||=[]).push(C.byId(id).name+' · '+error.message);}
 }
 p.exercises=p.exercises.map(e=>planEdits[e.id]||e);
 p.exerciseBackups=Object.fromEntries(Object.entries(backupChoices()).filter(([old,next])=>{
  try{K.chooseExercise(data,p,next,old);return true;}catch{return false;}
 }));
 return K.timedPlan(customOrder(p));
}
function heading(title,description='',tag=''){
 const action=['today','history'].includes(page)?button('快速记录','free-log','outline'):'';
 const header=`<div class="page-heading"><div><h1>${title}</h1>${description?`<p>${description}</p>`:''}</div>${tag?`<span class="tag">${tag}</span>`:''}${action}</div>`;
 if(page!=='today')return header;
 const active=data.session&&viewingSession,displayDate=active?data.session.date:selectedDate;
 const controls=`<div class="free-controls">
   <label>训练日期 <input id="today-date" type="date" value="${displayDate}" max="2099-12-31" ${active?'disabled':''}></label>
   <button data-action="today-date" aria-label="回到今天 ${P.dateKey()}" class="today-mark" ${active?'disabled':''}>回到今天</button>
   <label>训练日类型 <select id="free-mode" ${active?'disabled':''}>
     <option value="">按规划</option>${['technique','volume','intensity','recovery','test'].map(mode=>`<option value="${mode}" ${freeMode===mode?'selected':''}>${P.modes[mode]}</option>`).join('')}
   </select></label>
   ${data.profile?`<label>当天可用时间 <select id="available-time" ${data.session?.date===displayDate||viewFrozen?'disabled':''}>${K.timeBudgets.map(minutes=>`<option value="${minutes}" ${minutes===(data.session?.date===displayDate?data.session.availableMinutes||0:data.settings.timeByDate?.[displayDate]||0)?'selected':''}>${minutes?minutes+' 分钟':'不限'}</option>`).join('')}</select></label>`:''}
   ${active?'<p>已锁定本次计划。实际重量和次数可在下方逐组填写。</p>':''}
 </div>`;
 return header+(active?`<details class="locked-settings"><summary>查看本次训练设置</summary>${controls}</details>`:controls);
}
function mapMarkup(){return `<div class="anatomy-pair"><canvas id="body-map" class="body-map" aria-label="${side==='front'?'正面':'背面'}肌肉图"></canvas><canvas id="body-map-other" class="body-map alternate" aria-label="另一侧肌肉图"></canvas></div>`;}
function sideButtons(){return `<div class="segmented">${button('正面','side',side==='front'?'selected':'','data-side="front"')}${button('背面','side',side==='back'?'selected':'','data-side="back"')}</div>`;}
function liftNavigation(){return `<div class="segments browse-lifts">${C.lifts.map(l=>button('查看'+l.name+'计划','lift','outline',`data-lift="${l.id}"`)).join('')}</div>`;}
function fatigueMarkup(){const f=S.fatigueInfo(readiness.fatigue);return `<div class="fatigue-summary"><strong>${f.value} · ${f.label}</strong><p>${f.description}</p><p>${f.action}</p></div><details class="fatigue-guide"><summary>1–5 档的判断依据</summary>${S.fatigueLevels.map(l=>`<p><b>${l.value} ${l.label}</b>：${l.description}</p>`).join('')}<p>主观准备度筛查，不是医学量表；5 档或疼痛优先休息。</p></details>`;}
function muscleButtons(ids){return `<div class="muscle-tags">${C.muscles.filter(m=>!ids||ids.includes(m.id)).map(m=>button(m.name,'muscle',muscle===m.id?'selected':'',`data-id="${m.id}"`)).join('')}</div>`;}
function scheduleMarkup(){const upcoming=K.rolling(data,selectedDate).filter(p=>p.exercises.length).slice(0,4);if(!upcoming.length)return '';return `<div class="schedule-block"><h2>后续训练</h2>${upcoming.map(d=>`<div class="log-row">${d.date} · ${C.lifts.find(l=>l.id===d.lift).name} · ${d.label}${button('查看','open-plan','link',`data-date="${d.date}"`)}</div>`).join('')}<p class="text-muted">保存实际训练后重新推演，不把建议计入训练量。</p></div>`;}
function exerciseRows(exercises){
 return exercises.map(e=>`<div class="exercise-row"><span class="ex-number"></span><div class="ex-copy">${button(esc(e.name),'detail','ex-name',`data-id="${e.id}"`)}<small>${e.sets?`休息 ${e.rest} 秒 · ${e.unit==='秒'?'保持姿势与呼吸':'保留 '+e.rir+' 次余力'}`:esc(e.en)}</small>
 ${e.sets?`<div class="plan-fields">${[['weight',e.weightUnit,'0.5'],['sets','组数','1'],['reps',e.unit,'1']].map(([key,label,step])=>`<label><span>${key==='weight'?`<span class="plan-ref">${e.calibrationRequired&&e.starter?'起始参考 · ':''}</span>`:''}${label}</span><input type="number" min="${key==='weight'?0:1}" max="${key==='sets'?8:key==='weight'?600:300}" step="${step}" value="${esc(e[key]??e.starter?.weight)}" placeholder="${key==='weight'&&e.calibrationRequired?'按实际填写':''}" ${viewFrozen?'disabled':''} data-plan="${e.id}" data-field="${key}" aria-label="${e.name}计划${key==='weight'?'重量':key==='sets'?'组数':'次数'}"></label>`).join('')}</div><small class="load-source">${esc(e.loadSource||e.source)}</small><details class="prescription-reasons"><summary>安排依据</summary><p><b>为什么选它：</b>${esc(e.selectionReason||e.purpose)}</p><p><b>组次依据：</b>${esc(e.doseReason||'保持可控动作及目标余力。')}</p></details><small class="load-advice">${esc(e.advice||'')}</small>`:''}
 ${!viewFrozen&&!e.main&&e.sets&&!['test','assessment'].includes(currentPlan.mode)?button(`${icon('repeat-2')}替换动作`,'replace','link',`data-id="${e.id}"`):''}</div>${!e.sets?`<span class="tag">${e.equipment}</span>`:''}${button(icon('accessibility'),'detail','icon-button',`data-id="${e.id}" title="查看${e.name}示意" aria-label="查看${e.name}示意"`)}</div>`).join('');
}
function durationComposition(duration){
 return (duration?.parts||[]).map(part=>part.name+' '+part.label+' 分钟').join(' · ');
}
function today(){
 if(data.session&&viewingSession)return sessionPage();
 currentPlan=plan();const l=C.lifts.find(l=>l.id===lift),p=currentPlan;
 return heading('训练计划')+`<div class="dashboard"><section><div class="lifts">${C.lifts.map(l=>`<button class="lift-tile ${lift===l.id?'active':''}" data-action="lift" data-lift="${l.id}" aria-pressed="${lift===l.id}"><div class="equipment-photo" aria-hidden="true"></div><div class="lift-info"><div><strong>${l.name}</strong></div>${icon(lift===l.id?'circle-check':'arrow-up-right')}</div></button>`).join('')}</div>
 <div class="plan-band">
 ${p.mode==='setup'?`<div class="empty"><h2>建立训练档案</h2><p>填写年龄、体重和训练经验即可生成计划。三大项成绩可稍后补充。</p>${button('填写档案','profile','primary')}</div>`:`
   <h2>${l.name} · ${p.label}</h2>
   ${p.exercises.length?`<div class="metrics"><div><div class="metric-value"><span data-duration>${p.duration?.label||'待补全'}</span><small data-duration-unit ${p.duration?'':'hidden'}>分钟</small></div><div class="metric-label">预计用时</div></div><div><div class="metric-value">${p.exercises.length}<small>项</small></div><div class="metric-label">训练动作</div></div><div><div class="metric-value">${p.rpe??'—'}</div><div class="metric-label">目标 RPE</div></div></div>`:''}
   ${p.exercises.length?`<details data-duration-details class="set-rationale" ${p.duration?'':'hidden'}><summary>用时构成</summary><p data-duration-parts>${esc(durationComposition(p.duration))}</p><p class="text-muted">器械等待、更久的休息及现场调整会延长实际用时。</p></details>
    <p class="notice" data-time-note ${p.timeNote?'':'hidden'}>${esc(p.timeNote)}</p>
    ${p.availableMinutes>=90&&['volume','intensity'].includes(p.mode)&&!p.hasReadiness&&!p.previewOnly&&!viewFrozen?button('记录训练前状态','feedback','outline') :''}`:''}
   ${p.blockedReason?`<div class="notice">${esc(p.blockedReason)}</div>`:''}
   ${p.reason&&p.reason!==p.blockedReason?`<p class="text-muted">${esc(p.reason)}</p>`:''}
   ${data.profile?`<div class="readiness"><div class="row"><label for="fatigue">训练前疲劳程度</label><span class="tag">${readiness.fatigue} / 5</span></div><input id="fatigue" type="range" min="1" max="5" value="${readiness.fatigue}" aria-label="疲劳程度">${fatigueMarkup()}<label class="switch-label">今天有疼痛或明显不适<input id="pain" type="checkbox" ${readiness.pain?'checked':''}></label></div>`:''}
   <div class="plan-facts"></div>
   ${p.exercises.length?button(p.previewOnly?'仅预览 · 当天重新评估':data.session?'当前训练尚未结束':'开始本次训练','start','primary',!p.canStart||data.session?'disabled':''):''}
 `}
 </div>
 ${p.exercises.length?`<div class="section-head"><h2>${p.previewOnly?'动作预览':'训练动作'}</h2></div>
   <div class="warmup">${icon('flame')}<span>${(p.warmup||[]).map(esc).join('<br>')}</span></div>
   ${exerciseRows(p.exercises)}<details class="set-rationale"><summary>工作组的重量与次数依据</summary><p>${S.straightSets}</p></details>`:
   p.mode==='rest'?'':`<div class="section-head"><h2>相关动作</h2></div>${exerciseRows([C.byId(lift),...{squat:['goblet','split'],bench:['dbbench','pushup'],deadlift:['rdl','row']}[lift].map(C.byId)])}`}</section>
 <section class="map-panel"><div class="section-head"><h2>目标肌群</h2>${sideButtons()}</div>${mapMarkup()}<div class="muscle-legend"><span class="swatch"></span> 本次训练涉及肌群</div>${muscleButtons(l.muscles)}${button(`探索完整肌肉图谱 ${icon('arrow-up-right')}`,'atlas','link wide')}${scheduleMarkup()}</section></div>`;
}
function atlas(){
 const m=C.muscles.find(m=>m.id===muscle);
 return heading('肌肉图谱','',C.exercises.length+' 个动作')+`<div class="atlas-layout">
 <section class="atlas-left">${sideButtons()}${mapMarkup()}<div class="muscle-legend"><span class="swatch"></span>${m.name}</div>${muscleButtons()}</section>
 <section class="atlas-right"><div class="section-head"><h2>${atlasAll?'全部动作':m.name}</h2>
 <select id="equipment" aria-label="器械筛选">${C.equipment.map(e=>`<option ${equipment===e?'selected':''}>${e}</option>`).join('')}</select></div>
 <div class="atlas-search"><input id="search" type="search" placeholder="搜索中文、英文或别名" value="${esc(query)}" aria-label="搜索动作">
 ${button(atlasAll?'按选中肌群':'查看全部肌群','atlas-all','outline',`aria-pressed="${atlasAll}"`)}</div>
 <div id="atlas-results">${atlasResults()}</div>
 ${button(`进入${C.lifts.find(l=>l.id===m.lift).name}训练 ${icon('arrow-right')}`,'related','dark wide')}</section></div>`;
}
function field(name,label,value,attributes=''){return `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" ${attributes}></label>`;}
function equipmentDetailFields(profile){
 const selected=profile.equipmentDetails;
 return `<div class="equipment-detail"><label><input type="checkbox" name="useEquipmentDetails" ${selected?'checked':''}>按具体器械筛选</label>
 <fieldset class="equipment-settings" ${selected?'':'hidden'}><legend>勾选训练场地有的器械</legend>
 ${Object.entries(C.kit).map(([id,name])=>`<label><input type="checkbox" name="equipmentDetails" value="${id}" ${!selected||selected.includes(id)?'checked':''}>${name}</label>`).join('')}
 </fieldset></div>`;
}
function backupArea(){
 const input='<label class="field"><span>JSON 备份内容</span><textarea id="backup" placeholder="粘贴备份内容" maxlength="5000000"></textarea></label>';
 return `<div id="backup-area" class="backup-area" hidden>
  ${MuscleSync.offline?button('选择 JSON 文件','open-backup','outline')+'<details id="paste-backup"><summary>或粘贴备份内容</summary>'+input+'</details>':input}
  <p id="backup-summary" role="status">恢复将替换当前档案、历史和草稿，请先导出本机备份。</p>
  ${button('验证并恢复','import','dark')}
 </div>`;
}
function profile(){const manual=K.manualPB(data),p=data.profile||{age:'',weight:'',experience:'beginner',goal:'strength',days:[1,3,5],increment:2.5,pb:{}};return heading('我的档案','',MuscleSync.user?'账号同步':'仅本机保存')+`<form id="profile-form"><div class="form-layout"><section><h2>基础资料</h2><div class="grid2">${field('age','年龄 / 岁',p.age,'type="number" min="18" max="100" step="1" required placeholder="18–100"')}${field('weight','体重 / kg',p.weight,'type="number" min="30" max="350" step="0.1" required placeholder="例如 75"')}</div><label class="field"><span>训练经验</span><select name="experience"><option value="beginner" ${p.experience==='beginner'?'selected':''}>新手 / 重新开始</option><option value="trained" ${p.experience==='trained'?'selected':''}>有规律训练经验</option></select></label><label class="field"><span>主要目标</span><select name="goal"><option value="strength" ${p.goal==='strength'?'selected':''}>力量提升</option><option value="muscle" ${p.goal==='muscle'?'selected':''}>肌肉增长</option></select></label><div class="field"><span>每周可训练日</span><div class="days">${['一','二','三','四','五','六','日'].map((label,i)=>`<label class="day"><input type="checkbox" name="days" value="${(i+1)%7}" ${p.days.includes((i+1)%7)?'checked':''} aria-label="周${label}">${label}</label>`).join('')}</div></div><label class="field"><span>最小总重量增量 / kg（两侧合计）</span><select name="increment">${[0.5,1,1.25,2.5,5].map(n=>`<option value="${n}" ${Number(p.increment)===n?'selected':''}>${n} kg</option>`).join('')}</select></label><fieldset class="equipment-settings"><legend>可用器械</legend>${C.equipment.slice(1).map(name=>`<label><input type="checkbox" name="availableEquipment" value="${name}" ${!p.equipment||p.equipment.includes(name)?'checked':''}>${name}</label>`).join('')}</fieldset>${equipmentDetailFields(p)}<div class="notice">年龄、体重不直接换算安全重量。65 岁及以上默认技术适应模板；有伤病或健康限制时请先接受专业评估。</div></section><section><div class="section-head"><h2>手填三大项成绩</h2><span class="text-muted">可全部留空</span></div><p class="text-muted" style="margin-bottom:20px">1 次为实测单次 PB；2–10 次用于估算。<br>不必为填写资料而测试极限。</p>${C.lifts.map(l=>{const pb=manual[l.id]||{weight:'',reps:1,date:P.dateKey()};return `<div class="pb"><div class="pb-heading"><h3>${l.name}</h3><span>${l.en}</span></div><div class="grid2">${field(l.id+'Weight','总重量 / kg',pb.weight,'type="number" min="1" max="600" step="0.5" placeholder="暂不填写"')}${field(l.id+'Reps','完成次数',pb.reps,'type="number" min="1" max="10" step="1"')}</div>${field(l.id+'Date','记录日期',pb.date,`type="date" max="${P.dateKey()}"`)}</div>`;}).join('')}</section></div><div class="form-actions"><button type="submit" class="primary">${icon('check')}保存训练档案</button><span class="text-muted">保存后重新评估下一次计划，历史记录保持不变。</span></div></form><section class="section"><div class="section-head"><h2>数据与隐私</h2><span class="tag">${icon('shield-check')}${MuscleSync.user?'账号数据已启用同步':'仅保存在本机'}</span></div><p class="text-muted">${MuscleSync.user?'登录账号的档案与训练记录会同步到服务器，管理员可查看；研究使用需另行自愿授权。':MuscleSync.offline?'档案和训练记录只保存在本机，卸载或清除应用数据会丢失记录。请定期导出 JSON 备份并妥善保管。':'访客档案仅在此设备，不自动上传。清理浏览器存储会丢失记录，请定期导出。'}微信小程序目前仍使用独立的本机存储。</p><div class="form-actions">${button(icon('download')+'导出 JSON 备份','export','outline')}${button(icon('upload')+'恢复备份','import-panel','outline')}</div>${backupArea()}</section>`;}
let journalState={period:'month',anchor:'',day:'',limit:30};
function history(){
 const report=K.journal(data.history,{...journalState,anchor:journalState.anchor||P.dateKey(),filter});
 const {period,selected,days,exerciseCount,workSets,entries,dates}=report;
 const periods=[['week','周'],['month','月'],['all','全部']];
 const filters=[{id:'all',name:'全部'},...C.lifts,{id:'free',name:'自由记录'}];
 const range=period==='week'?'周':'月';
 const calendar=dates.length?`<div class="journal-nav">
   ${button(icon('chevron-left'),'journal-nav','icon-button',`data-id="${report.prev}" aria-label="上一${range}" ${report.prev?'':'disabled'}`)}
   <strong>${esc(report.label)}</strong>
   ${button(icon('chevron-right'),'journal-nav','icon-button',`data-id="${report.next}" aria-label="下一${range}" ${report.next?'':'disabled'}`)}
 </div>`:'';
 const grid=dates.length?`<div class="journal-grid">
   ${[...'一二三四五六日'].map(d=>`<span>${d}</span>`).join('')}
   ${dates.map(d=>d.date?button(`<span>${d.number}</span>${d.logged?`<small>${d.count} 组</small>`:''}`,'journal-day',
     ['journal-day',d.logged&&'logged',d.today&&'today',d.future&&'future'].filter(Boolean).join(' '),
     `data-id="${d.date}" aria-label="${d.date}，${d.count} 个有效组" aria-pressed="${d.date===selected}" ${d.logged?'':'disabled'}`):'<span></span>').join('')}
 </div>`:'';
 const rows=entries.map(r=>{
   const status=r.mode==='free'?r.dose:r.completed?'主项目标已完成':r.sessionCompleted?'本次动作已完成':'部分完成，周期未推进';
   const details=[r.date,r.duration,status,r.rpe==null?'':'RPE '+r.rpe].filter(Boolean).join(' · ');
   return `<div class="log-row"><div>${button(esc(r.name)+' · '+esc(r.label),'record','',`data-id="${esc(r.id)}"`)}
     <p>${esc(details)}</p></div>
     <div class="row"><b>${r.count} 组</b>${button(icon('arrow-up-right'),'record','icon-button',`data-id="${esc(r.id)}" aria-label="查看训练记录"`)}</div></div>`;
 }).join('');
 const empty=data.history.length?
   `<div class="empty"><h2>当前范围没有记录</h2>${button('查看全部记录','journal-reset','outline divider')}</div>`:
   `<div class="empty"><h2>还没有训练记录</h2><p>训练后可以在这里核对每组的重量和次数。</p>${button('开始一次训练 '+icon('arrow-right'),'today','primary divider')}</div>`;
 return heading('训练记录')+`<div class="journal">
   <section class="journal-calendar">
    <div class="journal-period" role="group" aria-label="统计范围">${periods.map(([id,title])=>button(title,'journal-period','',`data-id="${id}" aria-pressed="${period===id}"`)).join('')}</div>
    ${calendar}
    <div class="journal-summary">${[[days,'训练天数'],[workSets,'有效工作组'],[exerciseCount,'动作数']].map(([n,title])=>`<div><strong>${n}</strong><span>${title}</span></div>`).join('')}</div>
    ${grid}
   </section>
   <section class="journal-entries">
    <div class="muscle-tags">${filters.map(l=>button(l.name,'filter',filter===l.id?'selected':'',`data-id="${l.id}" aria-pressed="${filter===l.id}"`)).join('')}</div>
    ${selected?`<div class="journal-selection"><strong>${selected}</strong>${button('取消日期筛选','journal-day','link',`data-id="${selected}"`)}</div>`:''}
    ${rows||empty}
    ${report.more?button('显示更多记录（余 '+report.more+' 条）','journal-more','outline divider'):''}
    ${rows?'<p class="journal-note">有效工作组不含热身、试重、失败或动作未合格的组。</p>':''}
   </section></div>`;
}
let historyDraft=null;
function showHistoryRecord(record,editing=false){
 if(!record)return;
 historyDraft=record;
 const rows=record.sets.map((row,i)=>{
   const e=C.byId(row.exercise),unit=row.unit||e.unit,weightUnit=row.weightUnit||e.weightUnit;
   const machine=row.machineId&&row.machineId!=='default'?'<small>设备 · '+esc(row.machineId)+'</small>':'';
   const heading=`<h3>${esc(e.name)} · 第 ${esc(row.index||i+1)} 组</h3>${machine}`;
   if(!editing||!row.done)return `<div class="log-row"><div>${heading}<small>${row.done?'':'未完成 '}${row.quality===false?'动作未合格 ':''}${row.success===false?'未成功':''}</small></div><span>${esc(P.actualSetText(row))}</span></div>`;
   const status=(key,label)=>`<label class="field"><span>${label}</span><select name="${key}-${i}">${[['','未记录'],['true','是'],['false','否']].map(([value,name])=>`<option value="${value}" ${(typeof row[key]==='boolean'?String(row[key]):'')===value?'selected':''}>${name}</option>`).join('')}</select></label>`;
   return `<section class="section">${heading}<div class="grid2">
     ${field('weight-'+i,weightUnit,row.weight,'type="number" min="0" max="600" step="any" required')}
     ${field('reps-'+i,unit,row.reps,'type="number" min="1" max="300" step="1" required')}
     ${record.mode==='free'?'':status('quality','动作合格')+status('success','成功完成')}
     ${record.mode!=='free'&&unit!=='秒'?field('rir-'+i,'实际余力（可留空）',row.rir,'type="number" min="0" max="5" step="1"'):''}
   </div></section>`;
 }).join('');
 const title=`<div class="dialog-heading"><h2>${editing?'更正记录':esc(record.date)} · ${esc(P.recordName(record))}</h2>${button(icon('x'),'close','icon-button','aria-label="关闭"')}</div>`;
 const summary=K.recordSummary(record);
 const state=record.mode==='free'?summary.count+' 组 · '+(summary.dose||'无有效组'):(record.completed?'主项目标已完成':record.sessionCompleted?'本次动作已完成':'部分完成')+' · RPE '+esc(record.rpe);
 showDialog(title+(editing?`<form id="history-edit-form">${field('date','实际训练日期',record.date,`type="date" max="${P.dateKey()}" required`)}${rows}<p class="history-error error" role="alert" hidden></p><div class="form-actions"><button class="primary" type="submit">保存更正</button>${button('取消','cancel-record-edit','outline','type="button"')}</div></form>`:
   `<p class="text-muted">${state}</p>${rows}<p class="history-error error" role="alert" hidden></p><div class="form-actions">${button('更正记录','edit-record','outline')}${button('删除这次记录','remove','link',`data-id="${esc(record.id)}"`)}</div>`));
}
document.addEventListener('submit',event=>{
 if(event.target.id!=='history-edit-form')return;event.preventDefault();
 try{
   const form=new FormData(event.target),sets=historyDraft.sets.map((row,i)=>{
     if(!row.done)return {};
     const values={weight:form.get('weight-'+i),reps:form.get('reps-'+i)};
     for(const field of ['quality','success'])if(form.has(field+'-'+i)){
       const value=form.get(field+'-'+i);values[field]=value===''?null:value==='true';
     }
     if(form.has('rir-'+i))values.rir=form.get('rir-'+i);
     return values;
   });
   data=store.correctRecord(historyDraft,{date:form.get('date'),sets});
   journalState.anchor=form.get('date');journalState.day='';
   dialog.close();historyDraft=null;render();toast('训练记录已更正，成绩已重新计算');
 }catch(err){const alert=event.target.querySelector('.history-error');alert.hidden=false;alert.textContent=err.message;}
});
function sessionPage(){return workoutMarkup();}
function render(){globalThis.MuscleDragSort?.cancel();page=location.hash.slice(1)||'overview';if(!navs.some(n=>n[0]===page))page='overview';document.querySelector('#nav').innerHTML=navs.map(([id,name,i])=>`<a href="#${id}" aria-label="${name}" class="nav-item ${page===id?'active':''}" ${page===id?'aria-current="page"':''}>${icon(i)}<span>${id==='overview'?'<span class="wide-nav">训练</span>':''}${id==='profile'?'我的':name}</span></a>`).join('');document.querySelector('#page-label').textContent=navs.find(n=>n[0]===page)[1];const dateInput=document.querySelector('#date');dateInput.value=page==='history'?(journalState.day||journalState.anchor||P.dateKey()):data.session&&viewingSession&&page==='today'?data.session.date:selectedDate;dateInput.disabled=!!(data.session&&viewingSession&&page==='today');let todayBadge=document.querySelector('#today-badge');if(!todayBadge){todayBadge=document.createElement('span');todayBadge.id='today-badge';todayBadge.className='today-mark';dateInput.before(todayBadge);}todayBadge.textContent='今天 '+P.dateKey();dateInput.max=page==='history'?P.dateKey():'2099-12-31';dateInput.setAttribute('aria-label',page==='history'?'跳转到训练记录日期':'选择训练日期');bentoHeader(page,!!(page==='today'&&data.session&&viewingSession));app.innerHTML=(loadError?`<div id="error" class="error">${esc(loadError)}</div>`:'')+({overview,today,atlas,profile,history}[page])();globalThis.lucide?.createIcons();drawMap();renderExtras();coachExtras();workbenchExtras();routineExtras();decorateExerciseFolds();globalThis.lucide?.createIcons();tick();}
function drawMap(){document.querySelectorAll('.body-map').forEach((canvas,i)=>{const rect=canvas.getBoundingClientRect();if(!rect.width)return;const view=i?(side==='front'?'back':'front'):side;const ratio=devicePixelRatio||1;canvas.width=rect.width*ratio;canvas.height=rect.height*ratio;const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);const selected=page==='today'?C.lifts.find(l=>l.id===lift).muscles:[muscle];A.draw(ctx,rect.width,rect.height,view,selected);canvas.onclick=e=>{ctx.save();ctx.setTransform(1,0,0,1,0,0);const id=A.hit(ctx,e.offsetX,e.offsetY,rect.width,rect.height,view);ctx.restore();if(id){muscle=id;side=view;atlasAll=false;atlasLimit=12;if(page==='today')location.hash='atlas';render();}};});}
function tick(){const timer=document.querySelector('#timer');if(!timer)return;const n=Math.max(0,Math.ceil(((data.session?.deadline||0)-Date.now())/1000));timer.hidden=!n;document.querySelector('#timer-value').textContent=Bento.clock(n);}
function showDialog(content){globalThis.MuscleDragSort?.cancel();dialog.classList.remove('echo-dialog','echo-style-dialog','echo-admin-dialog');document.querySelector('#dialog-content').innerHTML=content;globalThis.lucide?.createIcons();if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
function showExercise(id){const ex=C.byId(id);if(!ex)return;figurePhase=0;showDialog(`<div class="row" data-exercise="${id}"><div><h2>${ex.name}</h2><p class="text-muted">${ex.en} · ${ex.weightUnit}</p></div>${button(icon('x'),'close','icon-button','aria-label="关闭" title="关闭"')}</div><div class="teaching-frame"><div class="teaching-crop"><img id="teaching-image" alt="${ex.name}阶段图" ${ex.media.available?`src="../miniprogram${ex.media.path}"`:'hidden'}></div></div><div class="figure-stage-nav">${button(icon('chevron-left'),'figure-prev','icon-button','aria-label="上一阶段"')}<span id="phase-label"></span>${button(icon('chevron-right'),'figure-next','icon-button','aria-label="下一阶段"')}${button(icon('maximize'),'figure-zoom','icon-button','aria-label="放大图册" title="放大图册"')}</div><p id="phase-cue"></p><p class="text-muted">${ex.purpose}</p><ol>${ex.steps.map(s=>`<li>${s}</li>`).join('')}</ol><div class="notice">${ex.caution}</div><p class="text-muted">${esc(ex.media.reviewLabel)}</p>`);drawFigure(id);}

document.addEventListener('click',event=>{
 const target=event.target.closest('[data-action]');if(!target)return;const a=target.dataset.action,id=target.dataset.id;
 try{
  if(navs.some(n=>n[0]===a)){location.hash=a;return;}
  if(a==='close'){event.preventDefault();if(canCloseEditor())dialog.close();return;}
  if(a==='today-date'){selectedDate=P.dateKey();readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};freeMode='';planEdits={};render();return;}
  if(a==='lift'){viewFrozen=false;addedExercises=[];viewingSession=false;lift=target.dataset.lift;side=lift==='deadlift'?'back':'front';muscle=C.lifts.find(l=>l.id===lift).muscle;overrides={};planEdits={};render();}
  if(a==='side'){atlasLimit=12;side=target.dataset.side;if(page==='atlas'&&C.muscles.find(m=>m.id===muscle).side!==side)muscle=side==='back'?'upperback':'chest';render();}
  if(a==='muscle'){muscle=id;atlasAll=false;atlasLimit=12;side=C.muscles.find(m=>m.id===id).side;if(page==='today')location.hash='atlas';render();}
  if(a==='detail')showExercise(id);
  if(a==='science')showScience();
  if(a==='related'){viewingSession=false;lift=C.muscles.find(m=>m.id===muscle).lift;side=lift==='deadlift'?'back':'front';location.hash='today';}
  if(a==='replace')showExercisePicker(id);
  if(a==='resume'){viewFrozen=false;viewingSession=true;if(page!=='today')location.hash='today';render();window.scrollTo(0,0);}
  if(a==='start'){viewFrozen=false;if(data.session)throw Error('已有进行中的训练');const p=plan();if(!p.canStart)throw Error(p.reason);const s=K.session(p);if(p.mode==='test'){if(!confirm('已安排保护者或安全杆、无疼痛，且热身动作稳定？不满足请取消测试。'))return;s.protectionConfirmed=true;}viewingSession=true;commit({...data,session:s});window.scrollTo(0,0);}
  if(a==='toggle-set'||a==='complete-current'){
    if(a==='complete-current'&&Bento.focus(data.session,data).index!==Number(target.dataset.index))throw Error('本组已变化，请核对后重试');
    const session=Bento.toggleSet(data.session,Number(target.dataset.index),data);
    commit({...data,session});}
  if(a==='adjust-rest')commit({...data,session:K.changeRest(data.session,Number(target.dataset.seconds))});
  if(a==='skip')commit({...data,session:{...data.session,deadline:0}});
  if(a==='finish'){if(!confirm('只保存已勾选的实际完成组。实际日期：'+Bento.actualDate(data.session)+'。现在结束训练？'))return;if(!data.session.sets.some(r=>r.done)){store.endEmpty(data.session.id);data=store.load();viewFrozen=false;addedExercises=[];overrides={};planEdits={};render();toast('已结束，本次未计入训练量');return;}const record=store.finish(data.session,Bento.actualDate(data.session));lastSavedId=record.id;data=store.load();selectedDate=record.date;readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};viewFrozen=false;addedExercises=[];planEdits={};overrides={};location.hash='overview';render();if(record.pbUpdates.length)toast('已更新'+record.pbUpdates.map(u=>C.lifts.find(l=>l.id===u.lift).name+(u.kind==='single'?'单次 PB':'估算最佳')).join('、'));}
  if(a==='discard'){if(confirm('放弃本次尚未保存的训练？历史记录不受影响。'))commit({...data,session:null});}
  if(a==='filter'){filter=id;journalState.day='';journalState.limit=30;render();}
  if(a==='journal-period'||a==='journal-reset'){
    if(a==='journal-reset')filter='all';
    journalState={period:id||'all',anchor:'',day:'',limit:30};render();
  }
  if(a==='journal-nav'&&id){journalState={...journalState,anchor:id,day:'',limit:30};render();}
  if(a==='journal-day'){
    journalState.day=journalState.day===id?'':id;journalState.limit=30;render();
    if(journalState.day&&matchMedia('(max-width:1050px)').matches)
      document.querySelector('.journal-entries .log-row')?.scrollIntoView({block:'nearest'});
  }
  if(a==='journal-more'){journalState.limit+=30;render();}
  if(a==='record')showHistoryRecord(data.history.find(r=>r.id===id));
  if(a==='edit-record')showHistoryRecord(historyDraft,true);
  if(a==='cancel-record-edit')showHistoryRecord(historyDraft);
  if(a==='remove'&&historyDraft?.id===id&&confirm('删除这次训练记录？将按余下记录重新计算成绩。')){
    try{data=store.removeRecord(historyDraft);historyDraft=null;dialog.close();render();}
    catch(err){const alert=dialog.querySelector('.history-error');alert.hidden=false;alert.textContent=err.message;}
  }
  if(a==='export'){if(MuscleSync.offline){IronBackup.save(store.exportRaw());return;}const blob=new Blob([store.exportRaw()],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=(sampleMode?'three-lift-sample-':'three-lift-')+P.dateKey()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('备份已导出');}
  if(a==='import-panel'){
    const area=document.querySelector('#backup-area');area.hidden=false;area.scrollIntoView({block:'nearest'});
  }
  if(a==='import'){
    const raw=document.querySelector('#backup').value;
    let info;
    try{info=MuscleStore.backupInfo(raw);}catch(error){
      document.querySelector('#backup-summary').textContent=error.message;return;
    }
    if(!confirm('备份含 '+info.records+' 条记录'+(info.latest?'，最近一次在 '+info.latest:'')+(info.draft?'，含训练草稿':'')+'。恢复将替换当前档案、历史和草稿，不会合并。确认已备份当前数据并继续？'))return;
    store.importRaw(raw);loadError='';data=store.load();lastSavedId='';viewingSession=true;viewFrozen=false;resetRoutine();planEdits={};overrides={};addedExercises=[];readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};
    journalState={period:'month',anchor:'',day:'',limit:30};filter='all';render();toast('备份已恢复');}
 }catch(e){error(e.message);}
});
document.addEventListener('change',event=>{const t=event.target;try{
 if(['date','today-date','free-mode','fatigue','pain'].includes(t.id)||t.name==='trainingEquipment'){viewFrozen=false;addedExercises=[];overrides={};}
 if(t.name==='trainingEquipment'){try{data=store.equipment([...document.querySelectorAll('[name="trainingEquipment"]:checked')].map(x=>x.value));overrides={};planEdits={};}finally{render();}return;}
 if(t.id==='date'&&t.value&&page==='history'){
   journalState={period:'month',anchor:t.value,day:t.value,limit:30};render();
   if(!document.querySelector('.journal-selection')){journalState.day='';toast('当天没有符合筛选条件的记录，已显示整月。');}
   return;
 }
 if(t.id==='date'&&t.value){selectedDate=t.value;readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};freeMode='';planEdits={};render();}
 if(t.id==='today-date'&&t.value){selectedDate=t.value;readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};planEdits={};render();}
 if(t.id==='available-time'){data=store.availableTime(selectedDate,Number(t.value));render();return;}
 if(t.id==='free-mode'){freeMode=t.value;overrides={};planEdits={};render();}
 if(t.id==='fatigue'||t.id==='pain'){if(selectedDate>P.dateKey())throw Error('未来状态尚未发生，请在训练当天填写反馈');if(t.id==='fatigue')readiness.fatigue=Number(t.value);else readiness.pain=t.checked;store.feedback({...readiness,date:selectedDate,soreness:readiness.soreness||{}});data=store.load();planEdits={};render();}
 if(t.id==='equipment'){equipment=t.value;atlasLimit=12;render();}
 if(t.name==='useEquipmentDetails')t.closest('.equipment-detail').querySelector('fieldset').hidden=!t.checked;
 updateTrainingInput(t);
 if(t.dataset.rir!==undefined){const session=structuredClone(data.session);session.sets[Number(t.dataset.rir)].rir=t.value===''?null:Number(t.value);commit({...data,session});}
 if(page==='profile')refreshEstimates();
 if(t.id==='rpe')commit({...data,session:{...data.session,rpe:Number(t.value)}});
 }catch(e){error(e.message);}
});
function updateTrainingInput(t){
 if(t.dataset.current){
   const field=app.querySelector('[data-set="'+t.dataset.index+'"][data-field="'+t.dataset.current+'"]');
   if(!field||field.disabled)return;
   field.value=t.value;t=field;
 }
 if(t.dataset.set!==undefined){
   const index=Number(t.dataset.set),current=data.session.sets[index];
   const before=t.dataset.field==='weight'?Bento.loadEntry(data.session,index,data).value:current[t.dataset.field];
   if(String(before??'')===t.value)return;
   const wasDone=current.done;data.session.sets[index]=Bento.editSet(data.session.sets[index],t.dataset.field,t.value);const row=t.closest('.set-row');row.querySelector('[data-field="reps"]').value=data.session.sets[index].reps;row.classList.remove('done');row.querySelector('.check').setAttribute('aria-pressed','false');
 // Keep the clicked button/select attached during blur; replacing it can swallow the following click.
 if(wasDone){
  row.querySelector('.check').innerHTML=icon('circle');
  row.querySelector('.set-identity small').textContent='待完成';
  row.querySelector('.skip-set').disabled=false;
  refreshReopenedExercise(row.closest('.training-exercise'),index);
  globalThis.lucide?.createIcons();
 }
 const reserve=row.querySelector('[data-rir]');if(reserve)reserve.value='';const advice=row.querySelector('.set-extra > span:last-child');if(advice)advice.textContent=data.session.sets[index].advice||'';
 try{store.updateSession(data.session);updateWorkoutProgress();syncFocusInput(index);}catch(e){toast('输入尚未保存：'+e.message);}
 }
 if(t.dataset.plan){
  const id=t.dataset.plan,ex=currentPlan.exercises.find(e=>e.id===id);
  const updated=Bento.editPlan(ex,t.dataset.field,t.value);planEdits[id]=updated;
  currentPlan.exercises=currentPlan.exercises.map(e=>e.id===id?updated:e);
  const row=t.closest('.exercise-row');
  row.querySelector('[data-field="reps"]').value=updated.reps;
  row.querySelector('.load-advice').textContent=updated.advice||'';
  row.querySelector('.load-source').textContent=updated.loadSource||updated.source;
  if(t.dataset.field==='weight')row.querySelector('.plan-ref').textContent=updated.calibrationRequired&&updated.starter?'起始参考 · ':'';
  currentPlan=K.timedPlan(currentPlan);
  app.querySelector('[data-duration]').textContent=currentPlan.duration?.label||'待补全';
  app.querySelector('[data-duration-unit]').hidden=!currentPlan.duration;
  app.querySelector('[data-duration-details]').hidden=!currentPlan.duration;
  app.querySelector('[data-duration-parts]').textContent=durationComposition(currentPlan.duration);
  const note=app.querySelector('[data-time-note]');note.textContent=currentPlan.timeNote;note.hidden=!currentPlan.timeNote;
 }
}
document.addEventListener('input',event=>{const t=event.target;try{updateTrainingInput(t);}catch(e){error(e.message);}if(page==='profile')refreshEstimates();if(t.id==='search'){query=t.value;atlasLimit=12;if(query&&!atlasAll){atlasAll=true;app.querySelector('.atlas-right h2').textContent='全部动作';const toggle=app.querySelector('[data-action="atlas-all"]');toggle.textContent='按选中肌群';toggle.setAttribute('aria-pressed','true');}updateAtlasResults();}});
document.addEventListener('submit',event=>{if(event.target.id!=='profile-form')return;event.preventDefault();try{const form=new FormData(event.target),pb={};C.lifts.forEach(l=>{if(form.get(l.id+'Weight')!=='')pb[l.id]={weight:Number(form.get(l.id+'Weight')),reps:Number(form.get(l.id+'Reps')),date:form.get(l.id+'Date')};});const profile={...data.profile,age:Number(form.get('age')),weight:Number(form.get('weight')),experience:form.get('experience'),goal:form.get('goal'),days:form.getAll('days').map(Number),increment:Number(form.get('increment')),equipment:form.getAll('availableEquipment'),equipmentDetails:form.has('useEquipmentDetails')?form.getAll('equipmentDetails'):undefined,pb};const message=P.validateProfile(profile);if(message)throw Error(message);planEdits={};data=store.saveProfile(profile,pb);render();toast('训练档案已保存');}catch(e){error(e.message);}});
function estimateMarkup(estimate,profile){if(!estimate)return '<p class="text-muted">填写 1–10 次的有效记录后显示估算。</p>';return `<div class="text-muted">${estimate.measured?'实测单次 PB':'估算单次 PB / e1RM'}</div><strong>${estimate.range} <small>kg</small></strong><p>Epley ${estimate.epley} · Brzycki ${estimate.brzycki}</p><p>保守训练基准 ${S.trainingMax(profile,estimate)} kg${estimate.relative?' · '+estimate.relative+' 倍体重':''}</p><p class="text-muted">接近极限、动作合格的记录才适用；范围为公式差异，不是置信区间。</p>`;}
function refreshEstimates(){const form=document.querySelector('#profile-form');if(!form)return;const p={age:form.elements.age.value,weight:form.elements.weight.value,experience:form.elements.experience.value};C.lifts.forEach(l=>{const el=document.querySelector('[data-estimate="'+l.id+'"]');if(el)el.innerHTML=estimateMarkup(S.estimatePB(form.elements[l.id+'Weight'].value,form.elements[l.id+'Reps'].value,p.weight),p);});}
function renderExtras(){
 if(page==='today'&&data.profile&&!app.querySelector('.training-equipment')){const controls=document.createElement('fieldset');controls.className='equipment-settings training-equipment';controls.innerHTML='<legend>可用器械</legend>'+C.equipment.slice(1).map(name=>`<label><input type="checkbox" name="trainingEquipment" value="${name}" ${!data.profile.equipment||data.profile.equipment.includes(name)?'checked':''} ${data.session?'disabled':''}>${name}</label>`).join('')+(data.session?'<p class="text-muted">当前训练已冻结；结束后可调整。</p>':'');app.querySelector('.free-controls')?.after(controls);}
 if(page==='today'&&data.session&&viewingSession){document.querySelectorAll('.set-row').forEach((row,i)=>{const input=row.querySelector('input[data-field="weight"]');const unit=data.session.sets[i]?.weightUnit||'kg';if(input)input.setAttribute('aria-label',`${data.session.sets[i]?.name||''}实际重量（${unit}）`);});}
 if(page==='today'&&data.session&&viewingSession&&data.session.requestedMode&&(data.session.requestedMode!==data.session.mode||data.session.adjustments?.length)&&!document.querySelector('.mode-adjustments')){const box=document.createElement('div');box.className='notice mode-adjustments';box.textContent=`用户选择：${K.labels[data.session.requestedMode]||data.session.requestedMode} · 系统实际：${K.labels[data.session.effectiveMode]||data.session.effectiveMode}${data.session.adjustments?.length?'；'+data.session.adjustments.join('；'):''}`;document.querySelector('.session-layout')?.prepend(box);}
 if(page==='profile'){
   const achievements=K.achievements(data);
   document.querySelectorAll('.pb').forEach((el,i)=>{const {id,measured}=achievements[i],best=data.profile?.estimatedPB?.[id];if(measured?.recordId||best){const note=document.createElement('div');note.className='notice auto-pb';note.innerHTML=(measured?.recordId?`单次最佳已自动更新：${measured.weight} kg · ${esc(measured.date)}。这是实际完成重量，不代表测试过极限。`:'')+(best?`<p>训练估算最佳：${S.estimatePB(best.weight,best.reps).range} kg<br>来源：${best.weight} kg × ${best.reps} 次，余力 ${best.rir} 次 · ${esc(best.date)}。估算不覆盖实测单次。</p>`:'');el.append(note);}});
   document.querySelectorAll('.pb').forEach((el,i)=>{if(!el.querySelector('.pb-summary')){const box=document.createElement('div');box.className='pb-summary';box.dataset.estimate=C.lifts[i].id;el.append(box);}});refreshEstimates();
   if(!app.querySelector('[data-action="science"]'))app.querySelector('.form-actions').insertAdjacentHTML('beforeend',button(icon('book-open')+'计算依据','science','outline'));
 }
 if(page==='today'&&!(data.session&&viewingSession)&&currentPlan?.estimate){const box=document.createElement('div');box.className='pb-summary';box.innerHTML=estimateMarkup(currentPlan.estimate,data.profile)+button('训练计算依据','science','link');app.querySelector('.plan-facts')?.append(box);}
 if(page==='today'&&!(data.session&&viewingSession)&&currentPlan&&(currentPlan.requestedMode||currentPlan.adjustments?.length)){
  const box=document.createElement('div');box.className='notice mode-adjustments';
  const mode=currentPlan.requestedMode?'用户选择 · '+K.labels[currentPlan.requestedMode]+' / 系统实际 · '+currentPlan.label:'';
  box.innerHTML=[mode,...(currentPlan.adjustments||[])].filter(Boolean).map(esc).join('<br>');
  app.querySelector('.plan-facts')?.append(box);
 }
 if(page==='atlas'){const selected=C.muscles.find(m=>m.id===muscle);if(selected.note){let p=app.querySelector('.anatomy-note');if(!p){p=document.createElement('p');p.className='notice anatomy-note';app.querySelector('.atlas-left').append(p);}p.textContent=selected.note;}}
 if(data.session&&viewingSession&&page==='today')document.querySelectorAll('.set-row').forEach(el=>{const i=Number(el.querySelector('[data-set]').dataset.set),row=data.session.sets[i];const entry=Bento.loadEntry(data.session,i,data);let extra=el.querySelector('.set-extra');if(!extra){extra=document.createElement('div');extra.className='set-extra';el.append(extra);}extra.innerHTML=`<div class="set-target"><strong>${entry.label==='目标'?'本组目标':esc(entry.label)} · ${esc(entry.target)}</strong>${entry.source?`<details><summary>重量来源</summary><p>${esc(entry.source)}</p></details>`:''}</div><label ${row.unit==='秒'?'hidden':''}>实际剩余次数 <select data-rir="${i}" ${row.skipped?'disabled':''} aria-label="${esc(row.name)}第${row.index}组剩余次数"><option value="">未记录</option>${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${row.rir!==null&&row.rir!==undefined&&Number(row.rir)===n?'selected':''}>${n===5?'5+':n} 次</option>`).join('')}</select></label><span>${esc(row.advice||(row.replacesExerciseId?'从 '+C.byId(row.replacesExerciseId).name+' 换入':''))}</span>`;});
 globalThis.lucide?.createIcons();
}
function showScience(){showDialog(`<div class="row"><h2>训练计算依据</h2>${button(icon('x'),'close','icon-button','aria-label="关闭"')}</div><div class="notice">当前是有文献依据的可校准起点，不保证个人最优效果。年龄、体重不对已完成的 PB 加成；新动作按器械、体重和训练经验提供轻负荷参考，具体公斤数是可修改的产品默认值。</div><p class="text-muted divider">Epley = 重量 × (1 + 次数 / 30)；Brzycki = 重量 × 36 / (37 − 次数)。单次记录直接视为实测值。保守基准取两者低值的 90%，新手或 65 岁以上取 85%，属于产品安全余量。</p><p class="text-muted divider">工作重量从目标次数和余力反算，并按器械增量向下取整；修改重量后次数随之调整。技术与恢复日另行降重。辅助动作按实际记录递增，未记录余力时不自动加重。</p>${S.sources.map(s=>`<div class="section"><a target="_blank" rel="noopener noreferrer" href="${s.url}">${s.title} ↗</a><p class="text-muted">${s.note}</p></div>`).join('')}`);}
function drawFigure(id){const ex=C.byId(id),img=document.querySelector('#teaching-image');if(!ex||!img)return;const count=ex.media.phases.length;const frame=ex.media.frames[figurePhase];if(frame)for(const key of ['width','height','left','top']){img.style[key]=frame[key]+'%';img.parentElement.style[key]=frame['viewport'+key[0].toUpperCase()+key.slice(1)]+'%';}document.querySelector('#phase-label').textContent=(figurePhase+1)+' / '+count+' · '+ex.media.phases[figurePhase];document.querySelector('#phase-cue').textContent=ex.media.available?ex.media.phaseCues[figurePhase]:'教学图正在制作或重绘，暂不展示旧简图。'+ex.media.phaseCues[figurePhase];img.onerror=()=>{img.hidden=true;document.querySelector('#phase-cue').textContent='教学图尚未审核或加载失败，暂不展示旧简图。'+ex.steps.join('；');};}
function calibrationDialog(id){
 const i=data.session?.sets.findIndex(r=>r.exercise===id&&!r.done&&!r.skipped),row=data.session?.sets[i];if(!row)return;const ex=C.byId(id),entry=Bento.loadEntry(data.session,i,data);
 showDialog(`<h2>${ex.name} · 试重</h2><p>目标 ${row.targetReps} ${row.unit}，${ex.unit==='秒'?'保持自然呼吸和身体稳定。':'预计还能做 '+(row.targetRir??3)+' 次。'}先选择可控轻负荷，不试到力竭。</p><form id="calibration-form" data-id="${id}">${field('weight',ex.weightUnit,entry.value,'type="number" min="0" max="600" step="any" required')}${field('increment','器械最小加重档位 / kg',data.profile.exerciseIncrements?.[id]||(ex.equipment==='哑铃'?0.5:data.profile.increment),'type="number" min="0.25" max="50" step="0.25" required')}${field('reps','本次实际完成（'+ex.unit+'）',row.reps,'type="number" min="1" max="300" required')}${ex.unit==='秒'?'':`<label class="field">完成后还能做几次<select name="rir">${[0,1,2,3,4,5].map(v=>`<option value="${v}" ${v===row.targetRir?'selected':''}>${v===5?'5+':v} 次</option>`).join('')}</select></label>`}${['machine-stack','assistance'].includes(ex.loadConvention)?machineField(row):''}<label class="switch-label">动作稳定，无疼痛<input name="quality" type="checkbox"></label><p class="text-muted">试重单独保存，计入恢复负荷，但不计工作组或 PB。已完成组不会被覆盖。</p><div class="form-actions"><button type="submit" class="primary">记录试重并评估</button>${button('取消','close','outline','type="button"')}</div></form>`);
}
document.addEventListener('click',event=>{const t=event.target.closest('[data-action]');if(!t)return;if(t.dataset.action==='calibrate')calibrationDialog(t.dataset.id);if(t.dataset.action==='figure-zoom'){const img=dialog.querySelector('#teaching-image');if(img)dialog.querySelector('.teaching-frame').classList.toggle('zoomed');}});
document.addEventListener('submit',event=>{if(event.target.id!=='calibration-form')return;event.preventDefault();try{const f=new FormData(event.target);const result=store.calibrate(data.session.id,event.target.dataset.id,{weight:f.get('weight'),reps:f.get('reps'),rir:f.get('rir'),quality:f.has('quality'),machineId:f.get('machineId'),increment:f.get('increment')});data=store.load();dialog.close();render();toast(result.trial.advice);}catch(e){toast(e.message);}});

window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});window.addEventListener('resize',()=>{drawMap();if(dialog.open){const title=dialog.querySelector('h2')?.textContent;const ex=C.exercises.find(e=>e.name===title);if(ex)drawFigure(ex.id);}});setInterval(tick,1000);render();
