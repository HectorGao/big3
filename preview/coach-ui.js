const K=globalThis.MuscleCoach;
let selectedPlan=null,figurePhase=0,lastSavedId='';
function overview(){
 const o=K.overview(data,selectedDate);
 const next=o.next,session=data.session;
 let title,detail,action;
 if(session){
   title=C.lifts.find(l=>l.id===session.lift).name+' · '+K.labels[session.mode];
   detail=session.date+' · 已完成 '+session.sets.filter(row=>row.done).length+' / '+session.sets.length+' 组';
   action=button('继续当前训练','resume','primary');
 }else if(!data.profile){
   title='建立第一份训练计划';
   detail='填写训练经验和可训练日，即可查看动作、组数与建议重量。三大项成绩可稍后补充。';
   action=button('建立训练档案','profile','primary');
 }else if(next){
   title=C.lifts.find(l=>l.id===next.lift).name+' · '+next.label;
   detail=next.date+' · '+next.exercises.length+' 个动作 · 预计 '+next.duration.label+' 分钟';
   action=button('查看逐组计划','open-plan','primary',`data-date="${next.date}"`);
 }else{
   title='暂无可执行的计划';
   detail='核对可训练日与恢复状态后，重新安排训练。';
   action=button('查看训练档案','profile','primary');
 }
 const metrics=o.achievements.map(a=>`<article class="lift-summary">
   <h3>${a.name}</h3><div class="metric-value">${a.measured?a.measured.weight:'—'}${a.measured?'<small>kg</small>':''}</div>
   <p class="metric-label">实测单次最佳</p>${a.measured?`<p class="text-muted">${esc(a.measured.date+' · '+a.measured.source)}</p>`:''}
   <div class="estimated">估算单次（e1RM） ${a.latest?a.latest.range+' kg':'—'}</div>
   ${a.latest?`<p class="text-muted">${esc(a.latest.date+' · '+a.latest.weight+' kg × '+a.latest.reps+' · '+a.latest.confidence)}</p>`:''}
   ${a.points.length?`<details class="estimate-trend"><summary>近期估算趋势</summary><div class="mini-trend">${a.points.slice(-8).map(p=>`<div><span style="height:${Math.max(8,p.low/Math.max(...a.points.map(x=>x.high))*60)}px"></span><small>${p.low}</small><small>${p.date.slice(5)}</small></div>`).join('')}</div></details>`:''}
 </article>`).join('');
 const last=lastSavedId&&data.history.find(r=>r.id===lastSavedId);
 const summary=last&&K.recordSummary(last);
 const saved=summary?`<section class="saved-training" role="status"><div><h2>${esc(summary.name)}已保存</h2>
   <p>${[summary.mode==='free'?summary.date:summary.exercises+' 个动作',summary.count+' 个有效组',summary.duration||summary.dose].filter(Boolean).join(' · ')}</p></div>
   ${button('查看记录','record','outline',`data-id="${esc(summary.id)}"`)}</section>`:'';
 return heading('训练概览')+saved+`
   <section class="section overview-next">
     <div><p class="metric-label">${session?'进行中的训练':'下一次训练'}</p><h2>${esc(title)}</h2><p class="text-muted">${esc(detail)}</p></div>
     <div class="form-actions">${action}${button('快速记录','free-log','outline')}${session?button('查看训练计划','browse-plan','link'):button('自由选择训练','today','link')}</div>
   </section>
   <section class="section overview-achievements"><h2>三大项成绩</h2><div class="summary-grid">${metrics}</div></section>
   <section class="section overview-calendar"><div class="section-head"><h2>未来两周</h2>${o.schedule.length?`<span class="text-muted">${o.schedule[0].date} — ${o.schedule.at(-1).date}</span>`:''}</div>
     ${o.schedule.length?`<div class="calendar">${o.schedule.map(p=>`<button class="calendar-day ${p.mode} ${p.date===P.dateKey()?'today':''} ${p.date===selectedDate?'selected-date':''}" data-action="open-plan" data-date="${p.date}" aria-label="${p.date} ${p.lift?C.lifts.find(l=>l.id===p.lift).name+' ':''}${p.label}" ${p.date===P.dateKey()?'aria-current="date"':''}><small>${p.date.slice(5)}${p.date===P.dateKey()?' · 今天':''}</small><strong>${p.lift?C.lifts.find(l=>l.id===p.lift).name:p.label}</strong>${p.lift?`<span>${p.label}</span>`:''}</button>`).join('')}</div>`:'<p class="text-muted">建立档案后，将按可训练日排出两周计划。</p>'}
   </section>
   <section class="section overview-volume"><h2>近八周主项训练量</h2><p class="text-muted">各主项独立统计实际成功工作组。每列为一周，显示组数与总负荷（kg·次）。</p>
     ${o.trends.some(t=>t.weeks.some(w=>w.sets))?`<div class="summary-grid">${o.trends.map(t=>`<article class="lift-summary"><h3>${t.name} · 近 28 天有 ${t.count} 个训练日</h3><div class="mini-trend">${t.weeks.map(w=>`<div title="${w.start} 至 ${w.end}：${w.sets} 组，${w.volume} kg·次"><span style="height:${w.volume?Math.max(3,w.volume/Math.max(...t.weeks.map(x=>x.volume),1)*80):0}px"></span><small>${w.sets} 组</small><small>${w.volume}</small><small>${w.end.slice(5)}</small></div>`).join('')}</div></article>`).join('')}</div>`:'<p class="text-muted">近八周还没有主项工作组记录。</p>'}
   </section>
   <section class="section"><div class="section-head"><h2>恢复与反馈</h2>${button('记录当天状态','feedback','outline')}</div><p class="text-muted">按已记录的负荷、间隔和主观反馈估计恢复状态。</p>
     ${o.recovery.some(m=>m.days!==null||m.level!=='unknown')?`<div class="recovery-list">${o.recovery.map(m=>`<div><strong>${m.name}</strong><span class="tag ${m.level==='rest'?'red':''}">${m.label}</span><p class="text-muted">${esc(m.reason)}</p></div>`).join('')}</div>`:'<p class="text-muted">填写当天反馈后，可查看各肌群的建议。</p>'}
   </section>
   <section class="section"><h2>最近训练</h2>${o.recent.length?o.recent.map(K.recordSummary).map(r=>`<div class="log-row"><span>${r.date} · ${esc(r.name)}</span><span>${r.count} 个有效组 · ${r.mode==='free'?P.modes.free:r.completed?'完成目标':r.sessionCompleted?'完成训练':'部分完成'}</span></div>`).join(''):'<p class="text-muted">尚无训练记录。</p>'}</section>`;

}
function openPlan(date){
 const p=K.rolling(data,selectedDate).find(p=>p.date===date);if(!p)return;selectedPlan=p;
 showDialog(`<div class="row"><h2>${date} · ${p.label}</h2>${button(icon('x'),'close','icon-button','aria-label="关闭"')}</div><p class="notice">${esc(p.reason)}</p>${p.exercises.map(e=>`<div class="section"><h3>${e.name}</h3>${e.prescribedSets.map(s=>`<p>第 ${s.index} 组 · ${s.weight===null?'待试重':s.weight+' '+e.weightUnit} × ${s.reps} ${e.unit} · ${e.rir==null?'静态保持':'预计还能做 '+s.rir+' 次'} · 休息 ${s.rest} 秒</p>`).join('')}${button('查看动作','detail','link',`data-id="${e.id}"`)}</div>`).join('')}${p.lift?`<div class="form-actions">${button('查看此日训练','view-selected','outline')}${button('今天练此项目','train-selected','primary')}${button('延期','defer','outline')}${button('跳过这一天','skip-plan','outline')}</div>`:''}`);
}
function feedbackDialog(){sorenessDialog();}
function manualDialog(){retroDialog();}
function canCloseEditor(){
 const form=dialog.querySelector('#free-log-form');
 if(!form||!form.dataset.edited)return true;
 return confirm('还有未保存的组，确认离开并放弃填写内容？');
}
function freeLogDialog(){
 const chosen=page==='history'?(journalState.day||P.dateKey()):selectedDate;
 const date=chosen>P.dateKey()?P.dateKey():chosen;
 showDialog(`<div class="dialog-heading"><h2>快速记录</h2>${button(icon('x'),'close','icon-button','aria-label="关闭"')}</div>
   <form id="free-log-form"><div class="free-log-body">
   ${field('date','实际日期',date,`type="date" max="${P.dateKey()}" required`)}
   <div id="free-current" hidden></div>
   <div id="free-picker">
   <div id="recent-exercises"></div>
   <label class="field"><span>查找动作</span><input type="search" name="query" placeholder="中文、英文或别名"></label>
   <label class="field"><span>动作</span><select name="exercise" required><option value="">选择已完成的动作</option>
   ${C.exercises.map(e=>`<option value="${e.id}">${e.name}</option>`).join('')}</select></label>
   </div>
   <div id="free-log-values"></div><p class="error" role="alert"></p></div>
   <button type="submit" class="primary" disabled>保存 1 组</button></form>`);
 renderRecentExercises(dialog.querySelector('#free-log-form'));
}
// Resizing an Android WebView for the keyboard can move the focused row off screen.
window.addEventListener('resize',()=>{
 const input=document.activeElement;
 if(input?.matches('#free-log-form input'))input.scrollIntoView({block:'nearest'});
});
function renderRecentExercises(form){
 const list=P.recentExercises(data.history,form.elements.date.value);
 form.querySelector('#recent-exercises').innerHTML=list.length?`<p class="text-muted">最近练过</p><div class="recent-actions">${list.map((item,index)=>
   button(esc(item.name)+(item.dose?`<small>${esc(item.dose)}</small>`:'')+(item.machineId?`<small>${esc(item.machineId)}</small>`:''),'recent-exercise','outline',`type="button" data-index="${index}"`)).join('')}</div>`:'';
}
function freeLogRow(ex,index,values={}){
 const bodyweight=ex.loadConvention==='bodyweight';
 return `<div class="free-dose">
   <span class="row-number">${index+1}</span>
   ${bodyweight?'<span>自重</span>':`<input name="weight" type="number" inputmode="decimal" min="0" max="600" step="any" aria-label="第 ${index+1} 组${esc(ex.weightUnit)}" value="${esc(values.weight)}" required>`}
   <input name="reps" type="number" inputmode="numeric" min="1" max="300" step="1" aria-label="第 ${index+1} 组${esc(ex.unit)}" value="${esc(values.reps)}" required>
   ${index?button(icon('minus'),'remove-free-set','icon-button',`type="button" aria-label="移除第 ${index+1} 组"`):''}
 </div>`;
}
function showFreePicker(form,open){
 const selected=C.byId(form.elements.exercise.value);
 const current=form.querySelector('#free-current');
 current.hidden=!selected;
 current.innerHTML=selected?`<strong>${esc(selected.name)}</strong>
   ${button(open?'收起选择':'更换动作','change-free','link',`type="button" aria-expanded="${open}" aria-controls="free-picker"`)}`:'';
 form.querySelector('#free-picker').hidden=!!selected&&!open;
}
function freeLogFields(form,previous){
 const exercise=C.byId(form.elements.exercise.value);
 showFreePicker(form,false);
 form.dataset.edited='';
 form.dataset.exercise=exercise?.id||'';
 form.dataset.sourceWeight=previous?.machineId&&previous.reps?String(previous.weight):'';
 form.querySelector('button[type="submit"]').disabled=!exercise;
 form.querySelector('button[type="submit"]').textContent='保存 1 组';
 form.querySelector('[role="alert"]').textContent='';
 form.querySelector('#free-log-values').innerHTML=exercise?`
   ${['machine-stack','assistance'].includes(exercise.loadConvention)?field('machineId','设备名称（可选）',previous?.machineId,'maxlength="80" placeholder="例如 健身房 A · 腿举机"'):''}
   ${previous?.reps?`<p class="text-muted" data-prefill>上次实际 · ${previous.date}，请核对本次完成量</p>`:''}
   <div class="free-dose text-muted"><span>组</span><span>${exercise.loadConvention==='bodyweight'?'负荷':esc(exercise.weightUnit)}</span><span>${esc(exercise.unit)}</span></div>
   <div class="free-rows">${freeLogRow(exercise,0,previous)}</div>
   ${button(icon('plus')+'复制上一组','add-free-set','outline','type="button"')}`:'';
 globalThis.lucide?.createIcons();
}
function freeValues(form){
 return [...form.querySelectorAll('.free-rows .free-dose')].map(row=>({
   weight:row.querySelector('[name="weight"]')?.value??0,reps:row.querySelector('[name="reps"]').value
 }));
}
document.addEventListener('click',event=>{
 const control=event.target.closest('#free-log-form button[data-action]');
 if(!control)return;
 const form=control.form,action=control.dataset.action,rows=freeValues(form);
 if(action==='change-free'){showFreePicker(form,form.querySelector('#free-picker').hidden);return;}
 if(action==='recent-exercise'){
   const item=P.recentExercises(data.history,form.elements.date.value)[Number(control.dataset.index)];
   if(!item)return;
   if(rows.some(r=>r.reps||r.weight)&&!confirm('替换当前未保存的组？'))return;
   form.elements.query.value='';
   form.elements.query.dispatchEvent(new Event('input',{bubbles:true}));
   form.elements.exercise.value=item.id;
   freeLogFields(form,item);
   return;
 }
 const ex=C.byId(form.elements.exercise.value);
 if(action==='add-free-set'&&rows.length<P.freeSetLimit)rows.push({...rows[rows.length-1]});
 else if(action==='remove-free-set')rows.splice(Number(control.closest('.free-dose').querySelector('.row-number').textContent)-1,1);
 else return;
 form.dataset.edited='yes';
 form.querySelector('.free-rows').innerHTML=rows.map((row,i)=>freeLogRow(ex,i,row)).join('');
 form.querySelector('[data-action="add-free-set"]').hidden=rows.length>=P.freeSetLimit;
 form.querySelector('button[type="submit"]').textContent=rows.length===1?'保存 1 组':'保存 '+rows.length+' 组';
 globalThis.lucide?.createIcons();
 if(action==='add-free-set')form.querySelector('.free-rows .free-dose:last-child input').scrollIntoView({block:'nearest'});
});
document.addEventListener('input',event=>{
 const form=event.target.form;if(form?.id!=='free-log-form')return;
 if(['weight','reps','machineId'].includes(event.target.name))form.dataset.edited='yes';
 if(event.target.name==='machineId'&&form.dataset.sourceWeight){
   for(const input of form.querySelectorAll('[name="weight"]')){
     if(input.value===form.dataset.sourceWeight)input.value='';
   }
   form.dataset.sourceWeight='';
   form.querySelector('[data-prefill]').textContent='设备已更改，请填写这台器械的实际重量。';
 }
 if(event.target.name!=='query')return;
 const select=form.elements.exercise,selected=C.byId(select.value);
 const matches=C.searchExercises({query:event.target.value});
 if(selected&&!matches.includes(selected))matches.unshift(selected);
 select.replaceChildren(new Option(matches.length?'选择已完成的动作':'没有匹配的动作',''),
   ...matches.map(ex=>new Option(ex.name,ex.id,false,ex.id===selected?.id)));
});
document.addEventListener('change',event=>{
 const form=event.target.form;
 if(form?.id!=='free-log-form')return;
 if(event.target.name==='exercise'){
   if(freeValues(form).some(row=>row.reps||row.weight)&&!confirm('替换当前未保存的组？')){
     form.elements.exercise.value=form.dataset.exercise;showFreePicker(form,false);return;
   }
   freeLogFields(form);
 }
 if(event.target.name==='date'){
   renderRecentExercises(form);
   const source=form.querySelector('[data-prefill]');
   if(source)source.textContent='日期已更改，请核对该次实际完成量。';
 }
});
document.addEventListener('submit',event=>{
 const form=event.target;if(form.id!=='free-log-form')return;
 event.preventDefault();
 try{
   const input=Object.fromEntries(new FormData(form));
   const record=store.logFreeSet({...input,sets:freeValues(form)});
   if(page==='history'){filter='free';journalState={period:'month',anchor:record.date,day:'',limit:30};}
   lastSavedId=record.id;data=store.load();dialog.close();render();toast('已保存 '+record.sets.length+' 组');
 }catch(e){
   const alert=form.querySelector('[role="alert"]');
   alert.textContent=e.message;alert.scrollIntoView({block:'nearest'});
 }
});
document.addEventListener('click',event=>{const t=event.target.closest('[data-action]');if(!t)return;try{
 const a=t.dataset.action;
 if(a==='open-plan')openPlan(t.dataset.date);
 if(a==='feedback')feedbackDialog();
 if(a==='manual')manualDialog();
 if(a==='free-log')freeLogDialog();
 if(a==='view-selected'){selectedDate=selectedPlan.date;readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};freeMode='';lift=selectedPlan.lift;viewingSession=false;overrides={};planEdits={};dialog.close();location.hash='today';render();}
 if(a==='train-selected'){selectedDate=P.dateKey();readiness=K.feedback(data,selectedDate)||{fatigue:2,pain:false};freeMode='';lift=selectedPlan.lift;viewingSession=false;overrides={};planEdits={};dialog.close();location.hash='today';render();}
 if(a==='skip-plan'){store.event({id:selectedPlan.planId||selectedPlan.date+':'+selectedPlan.lift,kind:'skip',date:selectedPlan.date,lift:selectedPlan.lift});data=store.load();dialog.close();render();}
 if(a==='skip-today'){const p=plan();if(!p.skipAllowed)throw Error('该计划不可直接跳过');store.event({id:p.planId||p.date+':'+p.lift,kind:'skip',date:p.date,lift:p.lift});data=store.load();render();toast('已跳过，不计实际负荷；两周建议已更新');}
 if(a==='defer')showDialog(`<h2>延期训练</h2><form id="defer-form">${field('date','期望训练日',K.add(selectedPlan.date,1),`type="date" min="${K.add(selectedPlan.date,1)}" required`)}<p class="text-muted">届时按实际负荷重新评估，不保证沿用原处方。</p><button class="primary">保存延期</button></form>`);
 if(a==='request-test'){const st=K.testStatus(data,lift);if(!st.eligible)throw Error(st.reason);store.event({id:'test:'+Date.now(),kind:'test',date:P.dateKey(),lift});data=store.load();render();toast('已进入准备阶段；完成减量后再评估');}
 if(a==='next-attempt'){store.updateSession(K.nextAttempt(data.session,data.profile));data=store.load();render();}
 if(a==='stop-test'){store.updateSession({...data.session,stopTest:true});data=store.load();render();}
 if(a==='figure-prev'||a==='figure-next'){const ex=C.byId(dialog.querySelector('[data-exercise]')?.dataset.exercise);if(!ex)return;figurePhase=(figurePhase+(a==='figure-next'?1:-1)+ex.media.phases.length)%ex.media.phases.length;drawFigure(dialog.querySelector('[data-exercise]')?.dataset.exercise);}
 }catch(e){error(e.message);}});
document.addEventListener('submit',event=>{const id=event.target.id;if(!['feedback-form','defer-form','manual-form'].includes(id))return;event.preventDefault();try{const form=new FormData(event.target);
 if(id==='feedback-form'){readiness={fatigue:Number(form.get('fatigue')),pain:form.has('pain'),soreness:Object.fromEntries(C.muscles.map(m=>[m.id,Number(form.get(m.id))]))};store.feedback({...readiness,date:event.target.dataset.date});}
 if(id==='defer-form')store.event({id:selectedPlan.planId||selectedPlan.date+':'+selectedPlan.lift,kind:'defer',date:selectedPlan.date,lift:selectedPlan.lift,to:form.get('date')});
 if(id==='manual-form'){const d=store.load();const exercise=form.get('exercise');d.history.unshift({id:'manual:'+Date.now(),date:form.get('date'),lift:form.get('lift'),mode:'manual',completed:false,rpe:7,sets:[{exercise,loadConvention:C.byId(exercise).loadConvention,unit:C.byId(exercise).unit,weightUnit:C.byId(exercise).weightUnit,weight:Number(form.get('weight')),reps:Number(form.get('reps')),done:true,rir:null}]});store.save(d);}
 data=store.load();planEdits={};dialog.close();render();}catch(e){error(e.message);}});
function coachExtras(){
 if(data.session&&viewingSession&&page==='today')document.querySelectorAll('.set-row').forEach(el=>{const i=Number(el.querySelector('[data-set]').dataset.set),row=data.session.sets[i];const flags=document.createElement('div');flags.className='set-extra';flags.innerHTML=`<label><input type="checkbox" data-row-flag="${i}" ${row.skipped?'disabled':''} data-flag="quality" ${row.quality!==false?'checked':''}>动作合格</label><label><input type="checkbox" data-row-flag="${i}" ${row.skipped?'disabled':''} data-flag="success" ${row.success!==false?'checked':''}>成功完成（失败时取消）</label>`;el.append(flags);});
 if(page==='today'){
  const section=document.createElement('div');section.className='section';section.innerHTML=button('补记实际训练','manual','outline')+button('记录肌群酸痛','feedback','outline');
  if(!(data.session&&viewingSession)&&plan().skipAllowed)section.innerHTML+=button('跳过恢复 / 减量日','skip-today','outline');
  if(data.profile&&!data.session){const st=K.testStatus(data,lift);section.innerHTML+=`<h3>测试准备</h3><p class="text-muted">${st.reason}</p>${button(data.settings.maxTesting?'申请单次测试准备':'申请次极限评估准备','request-test','outline',st.eligible?'':'disabled')}`;}
  app.append(section);
  if(data.session&&viewingSession){const box=document.createElement('div');box.className='section';box.innerHTML=`<label class="field">实际训练日期<input id="actual-date" type="date" max="${P.dateKey()}" value="${data.session.actualDate||P.dateKey()}"></label>`+(data.session.mode==='test'?`<p class="notice">最多三次。失败、疼痛或动作失控立即停止加重。成功但仍轻松的单次是实际成绩，不证明已到极限。</p>${button('下一次尝试','next-attempt','outline')}${button('停止测试','stop-test','outline')}`:'');app.append(box);}
 }
 if(page==='profile'){const box=document.createElement('label');box.className='switch-label section';box.innerHTML=`主动开启单次 PB 测试（有经验者）<input type="checkbox" id="max-testing" ${data.settings.maxTesting?'checked':''}>`;app.append(box);}
}
document.addEventListener('change',event=>{try{
 if(event.target.dataset.rowFlag!==undefined){const s=structuredClone(data.session);const row=s.sets[Number(event.target.dataset.rowFlag)];row[event.target.dataset.flag]=event.target.checked;if(s.mode==='test'&&!event.target.checked)s.stopTest=true;store.updateSession(s);data=store.load();}
 if(event.target.id==='max-testing'){const d=store.load();d.settings.maxTesting=event.target.checked;store.save(d);data=store.load();}
 if(event.target.id==='actual-date'){store.updateSession({...data.session,actualDate:event.target.value});data=store.load();}
}catch(e){error(e.message);}});
