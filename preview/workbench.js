const equipmentClass=name=>({'杠铃':'barbell','哑铃':'dumbbell','自重':'bodyweight','器械':'machine','绳索':'cable'}[name]||'');
const equipmentBadge=name=>`<span class="equipment-badge ${equipmentClass(name)}">${esc(name)}</span>`;
let pickerState=null,addedExercises=[],atlasAll=false,atlasLimit=12;
const planBackups=new Map();
function backupChoices(){
 const key=JSON.stringify([MuscleSync.user?.id||'guest',selectedDate,lift,freeMode]);
 if(!planBackups.has(key))planBackups.set(key,{});
 return planBackups.get(key);
}
const exerciseFolds=new Map();
function foldKey(id,session=false){return JSON.stringify([MuscleSync.user?.id||'guest',session?'actual':'plan',data.session?.id||selectedDate,lift,session?data.session.mode:freeMode,id]);}
function compactDose(e,rows){
 const values=rows||[e],known=values.filter(r=>r.weight!==null&&r.weight!==undefined&&r.weight!==''&&!r.calibrationRequired),weights=[...new Set(known.map(r=>Number(r.weight)))].sort((a,b)=>a-b),reps=[...new Set(values.filter(r=>r.reps!==''&&r.reps!==null&&Number.isFinite(Number(r.reps))&&Number(r.reps)>0).map(r=>Number(r.reps)))].sort((a,b)=>a-b);
 const range=ns=>ns.length<2?ns[0]:ns[0]+'–'+ns.at(-1);
 const convention=e.loadConvention||C.byId(e.id||e.exercise)?.loadConvention;
 const unit={'barbell-total':'kg 总重','per-hand':'kg / 只','single-implement':'kg 单只','machine-stack':'kg 标重',assistance:'kg 助力'}[convention]||e.weightUnit||'kg';
 const reference=rows?.find(r=>!r.skipped&&r.calibrationRequired);
 const guide=reference?Bento.loadEntry(data.session,data.session.sets.indexOf(reference),data):null;
 const start=rows?guide?.value:e.starter?.weight;
 const prefix=reference?.weightEdited?'已填 ':'参考 ';
 const weight=!known.length?(start!=null&&start!==''?prefix+start+' '+unit:'按实际填写'):convention==='bodyweight'&&weights.every(w=>w===0)?'自重':range(weights)+' '+unit;
 return `<span class="fold-load">${esc(weight)}${known.length&&reference&&!reference.weightEdited&&start!=null&&start!==''?' · 含参考值':''}</span><span>${rows?rows.length:e.sets} 组 × ${reps.length?esc(range(reps)):'待填写'} ${esc(e.unit)}</span>${rows?`<small>${rows.filter(r=>r.done).length} / ${rows.length} 组完成${rows.some(r=>r.skipped)?' · '+rows.filter(r=>r.skipped).length+' 组已放弃':''}</small>`:''}`;
}
function setExerciseFold(row,closed,animate=false){
 const before=row.getBoundingClientRect().height;
 row.getAnimations().forEach(a=>a.finish());
 const id=row.dataset.foldExercise,active=row.dataset.foldActual==='true',e=active?C.byId(id):currentPlan?.exercises.find(e=>e.id===id);if(e)row.querySelector('.fold-dose').innerHTML=compactDose(e,active?data.session.sets.filter(r=>r.exercise===id):null);
 row.classList.toggle('is-folded',closed);row.querySelector('.exercise-body').hidden=closed;row.querySelector('.fold-dose').hidden=!closed;
 const b=row.querySelector('[data-action="fold-exercise"]');b.setAttribute('aria-expanded',String(!closed));b.title=(closed?'展开':'收起')+b.dataset.name;b.setAttribute('aria-label',b.title);b.innerHTML=icon(closed?'chevron-down':'chevron-up');
 exerciseFolds.set(row.dataset.foldKey,closed);
 if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const after=row.getBoundingClientRect().height;row.classList.add('fold-animating');const a=row.animate([{height:before+'px'},{height:after+'px'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'});const done=()=>row.classList.remove('fold-animating');a.onfinish=done;a.oncancel=done;}
}
function updateFoldAll(){const rows=[...app.querySelectorAll('[data-fold-key]')],all=rows.length>0&&rows.every(r=>r.classList.contains('is-folded'));const button=app.querySelector('[data-action="fold-all"]');if(button){button.innerHTML=icon(all?'unfold-vertical':'fold-vertical')+(all?'全部展开':'全部收起');button.setAttribute('aria-expanded',String(!all));}globalThis.lucide?.createIcons();}
function decorateExerciseFolds(){
 if(page!=='today')return;const active=!!(data.session&&viewingSession),rows=[...app.querySelectorAll(active?'.training-exercise':'.exercise-row')];
 for(const row of rows){
  const id=active?row.dataset.workoutExercise:row.querySelector('[data-plan]')?.dataset.plan;
  const e=active?C.byId(id):currentPlan?.exercises.find(e=>e.id===id);if(!e||row.dataset.foldKey)continue;
  row.dataset.foldKey=foldKey(id,active);row.dataset.foldExercise=id;row.dataset.foldActual=String(active);row.classList.add('foldable-exercise');
  const body=document.createElement('div');body.className='exercise-body';body.id='exercise-body-'+id;
  const dose=document.createElement('div');dose.className='fold-dose';dose.innerHTML=compactDose(e,active?data.session.sets.filter(r=>r.exercise===id):null);
  let tools;
  if(active){
   const head=row.firstElementChild;tools=document.createElement('div');tools.className='fold-tools';head.lastElementChild.before(tools);tools.append(head.lastElementChild);
   head.firstElementChild.append(dose);for(const child of [...row.children])if(child!==head)body.append(child);row.append(body);
  }else{
   const copy=row.querySelector('.ex-copy'),name=copy.querySelector('.ex-name'),badge=copy.querySelector('.equipment-badge'),head=document.createElement('div');head.className='fold-heading';head.append(name);if(badge)head.append(badge);
   body.append(...copy.childNodes);copy.append(head,dose,body);tools=document.createElement('div');tools.className='fold-tools';row.lastElementChild.before(tools);tools.append(row.lastElementChild);
  }
  const detail=tools.querySelector('[data-action="detail"]');detail.className='fold-detail icon-button';detail.innerHTML=icon('book-open')+'<span>图解</span>';detail.setAttribute('aria-label','查看'+e.name+'动作图解');detail.title='查看'+e.name+'动作图解';
  tools.insertAdjacentHTML('afterbegin',button(icon('chevron-up'),'fold-exercise','icon-button',`type="button" data-id="${id}" data-name="${esc(e.name)}" aria-controls="${body.id}"`));
  setExerciseFold(row,exerciseFolds.get(row.dataset.foldKey)===true);
 }
 const first=app.querySelector('[data-fold-key]');if(first&&!app.querySelector('[data-action="fold-all"]')){let toolbar=app.querySelector('.routine-toolbar');if(!toolbar){toolbar=document.createElement('div');toolbar.className='fold-toolbar';first.before(toolbar);}toolbar.insertAdjacentHTML('beforeend',button(icon('fold-vertical')+'全部收起','fold-all','outline','type="button"'));}
 updateFoldAll();
}
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-action]');if(!b)return;
 if(b.dataset.action==='fold-exercise'){const row=b.closest('[data-fold-key]');setExerciseFold(row,!row.classList.contains('is-folded'),true);updateFoldAll();}
 if(b.dataset.action==='fold-all'){const rows=[...app.querySelectorAll('[data-fold-key]')],closed=!rows.every(r=>r.classList.contains('is-folded'));rows.forEach(row=>setExerciseFold(row,closed,true));updateFoldAll();}
});
function frozenPlan(s){return K.frozenPlan(s);}
function sessionToolbar(){const s=data.session;if(!s)return '';const done=s.sets.filter(r=>r.done).length,skipped=s.sets.filter(r=>r.skipped).length;return `<div class="workout-toolbar"><div><span class="live-dot"></span><strong>${C.lifts.find(l=>l.id===s.lift).name}训练进行中</strong><small>${done} / ${s.sets.length} 组已完成${skipped?' · '+skipped+' 组已放弃':''}</small></div>${button(icon(viewingSession?'clipboard-list':'play')+(viewingSession?'查看训练计划':'继续当前训练'),viewingSession?'browse-plan':'resume',viewingSession?'outline':'primary')}</div>`;}
function previousWorkout(e,rows,date){
 const current=rows.find(row=>!row.done&&!row.skipped)||rows.at(-1);
 const history=P.exerciseHistory(data.history,e.id,date,current.machineId||'default');
 if(!history.length)return '<p class="history-empty text-muted">暂无可比的同动作记录</p>';
 const latest=history[0];
 const machine=['machine-stack','assistance'].includes(e.loadConvention)?
   ' · '+esc(current.machineId&&current.machineId!=='default'?current.machineId:'常用设备'):'';
 return `<aside class="previous-workout" aria-label="上次实际表现">
   <p class="previous-label">上次实际 · ${latest.date}${machine}</p>
   <strong>${esc(latest.summary)}</strong>
   <details><summary>近期记录（${history.length}）</summary>
   ${history.map(h=>`<div class="previous-entry"><time>${h.date}</time><div>${esc(h.summary)}${h.reserve?`<small>${esc(h.reserve)}</small>`:''}</div></div>`).join('')}
   </details></aside>`;
}
function workoutMarkup(){
 const s=data.session,ids=[...new Set(s.sets.map(r=>r.exercise))];
 return heading('逐组记录','',K.labels[s.mode])+sessionToolbar()+`<section class="session-layout">${bentoWorkout(s)}<div class="workout-detail"><h2>全部动作与组次</h2>${ids.map(id=>{
 const e=C.byId(id),rows=s.sets.map((r,i)=>({...r,rowIndex:i})).filter(r=>r.exercise===id);
 const pending=rows.find(r=>!r.done&&!r.skipped),unknown=pending?.calibrationRequired;
 for(const row of rows)row.entry=Bento.loadEntry(s,row.rowIndex,data);
 return `<section class="training-exercise" data-workout-exercise="${id}"><header><div><div class="exercise-heading">${button(esc(e.name),'detail','ex-name',`data-id="${id}"`)}${equipmentBadge(e.equipment)}</div><p>${esc(e.weightUnit)} · ${rows.length} 组 · 组间休息 ${esc(rows[0].rest)} 秒</p></div>${button(icon('book-open')+'动作图解','detail','outline',`data-id="${id}"`)}</header>${previousWorkout(e,rows,s.date)}${pending&&!pending.entry.blocked&&s.date===P.dateKey()?`<div class="load-entry"><span>${unknown?esc(pending.entry.label+' · '+pending.entry.load):'重量记录方式'}</span><div>${button(icon('scale')+'记录试重','calibrate','outline',`data-id="${id}"`)}${button(icon('pencil-line')+'批量填写','direct-load','outline',`data-id="${id}"`)}</div></div>`:''}<div class="set-head"><span>组次</span><span>${esc(e.weightUnit)}</span><span>${e.unit==='秒'?'秒':e.unit}</span><span>完成</span></div>${rows.map(r=>`<div class="set-row ${r.done?'done':''} ${r.skipped?'skipped':''}"><div class="set-identity"><strong>第 ${esc(r.index)} 组</strong><small>${r.skipped?'已放弃':r.done?'已完成':r.entry.blocked?'已暂停':'待完成'}</small>${button(icon(r.skipped?'undo-2':'circle-slash')+(r.skipped?'恢复该组':'放弃该组'),r.skipped?'undo-set':'skip-set','skip-set link',`data-index="${r.rowIndex}" ${r.done?'disabled':''}`)}</div><input type="number" min="0" max="600" step="any" value="${esc(r.entry.value)}" placeholder="实际" ${r.entry.blocked||r.skipped?'disabled':''} data-set="${r.rowIndex}" data-field="weight" aria-label="${e.name}第${esc(r.index)}组重量"><input type="number" min="1" max="300" value="${esc(r.reps)}" ${r.skipped?'disabled':''} data-set="${r.rowIndex}" data-field="reps" aria-label="${e.name}第${esc(r.index)}组${e.unit}">${button(icon(r.done?'circle-check':'circle'),'toggle-set','check',`data-index="${r.rowIndex}" aria-pressed="${r.done}" aria-label="${e.name}第${esc(r.index)}组完成" ${r.entry.blocked||r.skipped?'disabled':''}`)}</div>`).join('')}</section>`;}).join('')}<section class="session-effort"><div class="row"><label for="rpe">本次主项感觉强度</label><strong>${s.rpe} / 10</strong></div><input id="rpe" type="range" min="1" max="10" value="${s.rpe}"><p>6 约余 4 次 · 7 约余 3 次 · 8 约余 2 次 · 9 约余 1 次 · 10 无余力</p></section><div class="session-finish"><span>已勾选 ${s.sets.filter(r=>r.done).length} 组</span>${button(icon('check')+'结束并保存','finish','primary')}${button('放弃本次训练','discard','link')}</div></div></section>`;
}
function exerciseLibraryCard(e,{picker=false,current=false,choose='加入'}={}){
 const muscles=e.primaryMuscles.map(id=>C.muscles.find(m=>m.id===id).name).join('、');
 const thumb=e.media.thumbnail;
 return `<article class="picker-exercise ${current?'current-exercise':''}" data-library-exercise="${e.id}">
  <div class="picker-image">${thumb?`<img src="./${thumb}" alt="" width="104" height="85" loading="lazy" decoding="async">`:icon('dumbbell')}</div>
  <div class="library-card-copy"><div class="exercise-heading"><strong>${esc(e.name)}</strong>${equipmentBadge(e.equipment)}</div>
  <p>${esc(muscles)} · ${esc(e.movementPattern)} · ${esc(e.unit)}</p>
  ${e.matchReason?`<p>${esc(e.matchReason)}</p>`:''}
  ${e.disabledReason?`<small class="text-muted">${esc(e.disabledReason)}</small>`:''}
  <div class="library-card-actions">${button(icon('book-open')+'图解',picker?'picker-detail':'detail','link',`type="button" data-id="${e.id}" aria-label="查看${e.name}图解"`)}
  ${picker&&!current?button(choose,'picker-select','outline',`type="button" data-id="${e.id}" ${e.disabledReason?'disabled':''}`):''}</div></div></article>`;
}
function libraryResults(list,limit,action,options){
 const count=`<p class="library-count text-muted">${list.length} 个匹配动作</p>`;
 if(!list.length)return count+'<div class="empty">没有匹配动作，请调整筛选。</div>';
 return count+list.slice(0,limit).map(e=>exerciseLibraryCard(e,options)).join('')+
  (list.length>limit?button('查看更多',action,'outline library-more','type="button"'):'');
}
function atlasResults(){
 return libraryResults(C.searchExercises({muscle:atlasAll?'':muscle,equipment,query}),atlasLimit,'atlas-more');
}
function updateAtlasResults(){
 const results=app.querySelector('#atlas-results');
 if(results){results.innerHTML=atlasResults();globalThis.lucide?.createIcons();}
}
function showExercisePicker(replaceId,intent='plan'){
 const original=C.byId(replaceId),expected=intent==='active'?structuredClone(data.session):null;
 if(expected)K.activeChoice(data,expected,replaceId);
 const group=intent==='retro'?data.retroDraft.lift:intent==='active'?expected.lift:lift;
 const targets=original?.primaryMuscles||C.lifts.find(l=>l.id===group).muscles;
 const targetSide=C.muscles.find(m=>m.id===targets[0])?.side||'front';
 pickerState={replaceId,intent,expected,targets,side:targetSide,muscle:'',equipment:'',query:'',recommended:!!original,limit:12,retroId:data.retroDraft?.id};
 renderPicker();
}
function renderPicker(){
 const p=pickerState,original=C.byId(p.replaceId);
 const title=p.intent==='backup'?'为 '+original.name+' 选备用动作':original?'替换 '+original.name:'增加训练动作';
 showDialog(`<div class="dialog-heading"><h2>${title}</h2>${button(icon('x'),'close','icon-button','aria-label="关闭"')}</div>
 <input id="picker-search" type="search" placeholder="按中文、英文或别名搜索" aria-label="搜索动作" value="${esc(p.query)}">
 <div class="exercise-picker"><aside><div class="picker-sides">${['front','back'].map(side=>button(side==='front'?'正面':'背面','picker-side','outline',`data-side="${side}"`)).join('')}</div>
 <canvas id="picker-map" aria-label="肌群选择图"></canvas><div id="picker-muscles"></div></aside>
 <section><div class="picker-types">${['',...C.equipment.slice(1)].map(name=>button(name||'全部器械','picker-type','type-filter '+equipmentClass(name),`data-type="${name}"`)).join('')}</div>
 ${original?`<div class="picker-tabs">${button('推荐替换','picker-tab','outline','data-tab="recommended"')}${button('全部动作','picker-tab','outline','data-tab="all"')}${p.intent==='backup'&&backupChoices()[p.replaceId]?button('清除备用','clear-backup','link'):''}</div>
 ${exerciseLibraryCard({...original,disabledReason:'原计划动作'},{picker:true,current:true})}`:''}
 <div id="picker-results"></div></section></div>`);
 dialog.classList.add('library-dialog');dialog.scrollTop=0;updatePicker();
}
function selectPickerMuscle(id){
 const p=pickerState;
 p.muscle=p.muscle===id?'':id;
 if(p.muscle)p.side=C.muscles.find(m=>m.id===id).side;
 p.recommended=false;p.limit=12;updatePicker();
}
function updatePicker(){
 const p=pickerState,canvas=dialog.querySelector('#picker-map');
 if(!p||!canvas)return;
 dialog.querySelector('#picker-muscles').innerHTML=[{id:'',name:'全部肌群'},...C.muscles].map(m=>button(m.name,'picker-muscle','muscle-filter'+(p.muscle===m.id?' selected':'')+(p.targets.includes(m.id)?' target-muscle':''),`data-id="${m.id}" aria-pressed="${p.muscle===m.id}"`)).join('');
 for(const b of dialog.querySelectorAll('[data-action="picker-type"],[data-action="picker-tab"],[data-action="picker-side"]')){
  const selected=b.dataset.type===p.equipment||b.dataset.side===p.side||b.dataset.tab===(p.recommended?'recommended':'all');
  b.setAttribute('aria-pressed',String(selected));
 }
 const plan=p.expected?K.activeChoice(data,p.expected,p.replaceId).plan:currentPlan;
 const list=p.intent==='retro'?C.searchExercises(p):K.exerciseOptions(data,plan,{...p,liveSets:p.expected?.sets});
 const choose=p.intent==='backup'?'设为备用':p.replaceId?'替换':'加入';
 dialog.querySelector('#picker-results').innerHTML=p.recommended&&!list.length?
  '<div class="empty">没有符合当前条件的推荐。可在全部动作中查看每项限制。</div>':
  libraryResults(list,p.limit,'picker-more',{picker:true,choose});
 const w=canvas.clientWidth,h=w*620/320,dpr=devicePixelRatio||1;
 if(w){
  canvas.width=w*dpr;canvas.height=h*dpr;
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  A.draw(ctx,w,h,p.side,[...new Set([...p.targets,...(p.muscle?[p.muscle]:[])])]);
  canvas.onclick=e=>{
   ctx.save();ctx.setTransform(1,0,0,1,0,0);const id=A.hit(ctx,e.offsetX,e.offsetY,w,h,p.side);ctx.restore();
   if(id)selectPickerMuscle(id);
  };
 }
 globalThis.lucide?.createIcons();
}
function confirmNewRole(original,next){
 if(!original||original.family===next.family)return true;
 const stable=['anti-rotation','brace','lateral-brace'];
 if(stable.includes(original.family)&&stable.includes(next.family))return true;
 return confirm('训练用途将由'+original.movementPattern+'改为'+next.movementPattern+'。确认使用'+next.name+'？');
}
function swapActiveExercise(id,next,expected){
 const {hasInput,plan}=K.activeChoice(data,expected,id);
 K.chooseExercise(data,plan,next,id,expected.sets);
 if(!confirmNewRole(C.byId(id),C.byId(next)))return;
 if(hasInput&&!confirm('待替换的组中已有填写。是否用新动作的独立建议覆盖这些未完成输入？'))return;
 store.swapAccessory(expected,id,next,hasInput);
 data=store.load();
 if(dialog.open)dialog.close();
 render();toast('待完成组已换为'+C.byId(next).name+'，请核对新动作重量');
}
function selectFromLibrary(id){
 const p=pickerState,e=C.byId(id);
 if(!p||!e)return;
 if(p.intent==='active'){swapActiveExercise(p.replaceId,id,p.expected);return;}
 if(p.intent==='retro'){addRetroExercise(e,p.retroId);return;}
 K.chooseExercise(data,currentPlan,id,p.replaceId);
 if(p.intent==='backup'){backupChoices()[p.replaceId]=id;dialog.close();render();return;}
 if(!confirmNewRole(C.byId(p.replaceId),e))return;
 if(p.replaceId){
  const previous=p.replaceId,added=addedExercises.indexOf(previous);
  if(added>=0)addedExercises[added]=id;
  else{
   const original=Object.keys(overrides).find(k=>overrides[k].at(-1)===previous)||previous;
   overrides[original]=[...(overrides[original]||[]),id];
  }
  routineState.order=routineState.order.map(id=>id===previous?e.id:id);
  delete planEdits[previous];
  delete backupChoices()[previous];
 }else addedExercises.push(id);
 dialog.close();render();
}
function directLoadDialog(id){const row=data.session.sets.find(r=>r.exercise===id&&!r.done&&!r.skipped),e=C.byId(id);if(!row)return;showDialog(`<div class="dialog-heading"><h2>${e.name} · 批量填写</h2>${button(icon('x'),'close','icon-button','aria-label="关闭"')}</div><form id="direct-load-form" data-id="${id}"><p class="notice">这是你选择的工作重量，不是经过验证的推荐。使用可控重量；疼痛或动作失控时停止。</p>${field('weight',e.weightUnit,Bento.loadEntry(data.session,data.session.sets.indexOf(row),data).value,'type="number" min="0" max="600" step="0.5" required')}${field('reps',e.unit,row.reps,'type="number" min="1" max="300" required')}${['machine-stack','assistance'].includes(e.loadConvention)?machineField(row):''}<button class="primary" type="submit">填写本动作待完成组</button></form>`);}
function machineField(row){return field('machineId','设备名称（可不填）',row.machineId==='default'?'':row.machineId||'','maxlength="80" placeholder="例如：健身房 A · 2 号腿举"')+'<p class="text-muted">不填表示沿用常用设备。更换设备请另取名称，避免混用标重。</p>';}
function updateWorkoutProgress(){if(!data.session)return;const s=data.session,done=s.sets.filter(r=>r.done).length,skipped=s.sets.filter(r=>r.skipped).length;const progress=app.querySelector('.workout-toolbar small'),finish=app.querySelector('.session-finish>span');if(progress)progress.textContent=done+' / '+s.sets.length+' 组已完成'+(skipped?' · '+skipped+' 组已放弃':'');if(finish)finish.textContent='已勾选 '+done+' 组';}
function workbenchExtras(){
 document.querySelectorAll('.training-equipment label').forEach(el=>{el.classList.add('type-choice',equipmentClass(el.querySelector('input')?.value));});
 document.querySelectorAll('.exercise-row').forEach(row=>{const id=row.querySelector('[data-action="detail"]')?.dataset.id,e=C.byId(id);if(e&&!row.querySelector('.equipment-badge'))row.querySelector('.ex-copy')?.insertAdjacentHTML('afterbegin',equipmentBadge(e.equipment));});
 if(page==='today'&&!(data.session&&viewingSession)){
   if(data.session&&!app.querySelector('.workout-toolbar'))app.insertAdjacentHTML('afterbegin',sessionToolbar());
   const section=app.querySelector('.section-head h2');const start=app.querySelector('[data-action="start"]');
   if(!viewFrozen&&currentPlan?.exercises.length&&start&&!['test','assessment'].includes(currentPlan.mode)&&!app.querySelector('[data-action="add-exercise"]'))section?.parentElement.insertAdjacentHTML('beforeend',button(icon('plus')+'增加动作','add-exercise','outline add-exercise'));
   if(start&&!viewFrozen&&!['test','assessment'].includes(currentPlan.mode)){
    app.querySelectorAll('.exercise-row').forEach(row=>{
     const id=row.querySelector('[data-action="replace"]')?.dataset.id;
     if(!id)return;
     const backup=C.byId(currentPlan.exerciseBackups?.[id]);
     row.querySelector('.ex-copy').insertAdjacentHTML('beforeend',button(icon('bookmark')+(backup?'备用 · '+backup.name:'设备用动作'),'pick-backup','link',`data-id="${id}"`));
    });
   }
 }
 if(page==='today'&&data.session&&viewingSession){
  const s=data.session;
  if(s.date===P.dateKey()&&!s.retrospective&&!['test','assessment'].includes(s.mode)){
   app.querySelectorAll('[data-workout-exercise]').forEach(section=>{
    const id=section.dataset.workoutExercise;
    if(id===(s.primaryExerciseId||s.lift)||!s.sets.some(row=>row.exercise===id&&K.pendingWork(row)))return;
    const backup=C.byId(s.exerciseBackups?.[id]);
    section.querySelector('header').insertAdjacentHTML('afterend',`<div class="live-swap-actions">
     ${backup?button(icon('bookmark')+'换备用 · '+backup.name,'active-backup','outline',`data-id="${id}" data-next="${backup.id}"`):''}
     ${button(icon('repeat-2')+'替换待完成组','active-replace','outline',`data-id="${id}"`)}</div>`);
   });
  }
 }
 globalThis.lucide?.createIcons();
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-action]');if(!t)return;try{
 const action=t.dataset.action;
 if(action==='browse-plan'){viewFrozen=true;viewingSession=false;lift=data.session.lift;selectedDate=data.session.date;freeMode=data.session.requestedMode||data.session.mode;if(page!=='today')location.hash='today';render();window.scrollTo(0,0);}
 if(action==='add-exercise')showExercisePicker();
 if(action==='pick-backup')showExercisePicker(t.dataset.id,'backup');
 if(action==='clear-backup'){delete backupChoices()[pickerState.replaceId];dialog.close();render();}
 if(action==='active-replace')showExercisePicker(t.dataset.id,'active');
 if(action==='active-backup')swapActiveExercise(t.dataset.id,t.dataset.next,structuredClone(data.session));
 if(action==='add-retro-exercise')showExercisePicker(undefined,'retro');
 if(action==='picker-muscle')selectPickerMuscle(t.dataset.id);
 if(action==='picker-side'){pickerState.side=t.dataset.side;updatePicker();}
 if(action==='picker-type'){pickerState.equipment=t.dataset.type;pickerState.limit=12;updatePicker();}
 if(action==='picker-tab'){
  pickerState.recommended=t.dataset.tab==='recommended';
  if(pickerState.recommended){pickerState.muscle='';pickerState.equipment='';pickerState.query='';dialog.querySelector('#picker-search').value='';}
  pickerState.limit=12;updatePicker();
 }
 if(action==='picker-more'){pickerState.limit+=12;updatePicker();}
 if(action==='atlas-more'){atlasLimit+=12;updateAtlasResults();}
 if(action==='atlas-all'){atlasAll=!atlasAll;atlasLimit=12;render();}
 if(action==='picker-detail'){showExercise(t.dataset.id);dialog.querySelector('#dialog-content').insertAdjacentHTML('afterbegin',button(icon('arrow-left')+'返回动作选择','back-picker','outline'));}
 if(action==='back-picker')renderPicker();
 if(action==='picker-select')selectFromLibrary(t.dataset.id);
 if(action==='direct-load')directLoadDialog(t.dataset.id);
 if(action==='skip-set'||action==='undo-set'){store.updateSession(data.session);store.skipSet(data.session.id,data.session.sets[Number(t.dataset.index)].key);data=store.load();render();}
 }catch(error){
  if(dialog.open&&dialog.querySelector('#picker-results')){
   let alert=dialog.querySelector('.picker-error');
   if(!alert){alert=document.createElement('p');alert.className='error picker-error';alert.setAttribute('role','alert');dialog.querySelector('#picker-search').after(alert);}
   alert.textContent=error.message;alert.scrollIntoView({block:'nearest'});
  }else toast(error.message);
 }});
document.addEventListener('input',e=>{
 if(e.target.id==='picker-search'){pickerState.query=e.target.value;pickerState.recommended=false;pickerState.limit=12;updatePicker();}
});
document.addEventListener('submit',e=>{if(e.target.id!=='direct-load-form')return;e.preventDefault();try{const f=new FormData(e.target);store.updateSession(data.session);store.chooseLoad(data.session.id,e.target.dataset.id,{weight:f.get('weight'),reps:f.get('reps'),machineId:f.get('machineId')});data=store.load();dialog.close();render();toast('已填写待完成组，原计划目标保留');}catch(error){toast(error.message);}});
document.addEventListener('close',()=>{if(!dialog.open)dialog.classList.remove('library-dialog');},true);
