const Bento=require('../../lib/bento');
const C=require('../../lib/catalog');
const P=require('../../lib/planner');
const S=require('../../lib/science');
const K=require('../../lib/coach');
const R=require('../../lib/routines');
const backupKey=plan=>[plan.date,plan.lift,plan.mode].join(':');
function swapChoices(data,plan,id,backup,liveSets=[]){
 const args={replaceId:id,liveSets};
 const recommended=K.exerciseOptions(data,plan,{...args,recommended:true}).map(e=>e.id);
 const options=K.exerciseOptions(data,plan,args).filter(option=>!option.disabledReason);
 const rank=e=>e.id===backup?-2:recommended.includes(e.id)?recommended.indexOf(e.id):recommended.length;
 return options.sort((a,b)=>rank(a)-rank(b)).map(e=>({id:e.id,name:e.name,reason:e.matchReason,
  label:(e.id===backup?'备用 · ':recommended.includes(e.id)?'推荐 · ':'')+e.name+' · '+e.equipment}));
}
Page({
 data:{exerciseNames:Object.fromEntries(C.exercises.map(e=>[e.id,e.name])),timeLabels:K.timeBudgets.map(m=>m?m+' 分钟':'不限'),timeIndex:0,foldedExercises:{},allPlanCollapsed:false,viewFrozen:false,selectedDate:P.dateKey(),freeMode:'',modeIndex:0,modeLabels:['按规划','技术日','容量日','强度日','恢复日','冲刺日'],modeValues:['','technique','volume','intensity','recovery','test'],lifts:C.lifts,lift:'squat',selected:['quads','glutes','core'],side:'front',plan:null,session:null,showSession:true,straightSets:S.straightSets,fatigueLevels:S.fatigueLevels,readiness:{fatigue:2,pain:false},error:'',detail:null,remaining:0,upcoming:[],rirOptions:['未记录','0 · 无余力','1 · 还能做 1 次','2 · 还能做 2 次','3 · 还能做 3 次','4 · 还能做 4 次','5 · 至少还能做 5 次']},
 onShow(){
  if(getApp().globalData.resumeWorkout){
   getApp().globalData.resumeWorkout=false;
   this.setData({showSession:true,viewFrozen:false});
  }
  const chosen=getApp().globalData.selectedDate;if(chosen){this.setData({viewFrozen:false,selectedDate:chosen,freeMode:'',modeIndex:0});getApp().globalData.selectedDate=null;}const lift=getApp().globalData.selectedLift;if(lift){this.setData({lift,showSession:false,viewFrozen:false});getApp().globalData.selectedLift=null;}this.refresh();clearInterval(this.timer);this.timer=setInterval(()=>this.tick(),1000);},
 chooseDate(e){this.setData({viewFrozen:false,selectedDate:e.detail.value,freeMode:'',modeIndex:0});this.refresh();},
 chooseToday(){this.setData({viewFrozen:false,selectedDate:P.dateKey(),freeMode:'',modeIndex:0});this.refresh();},
 chooseMode(e){const index=Number(e.detail.value);this.setData({viewFrozen:false,freeMode:this.data.modeValues[index],modeIndex:index});this.refresh();},
 chooseTime(e){try{getApp().store.availableTime(this.data.selectedDate,K.timeBudgets[Number(e.detail.value)]);this.refresh();}catch(error){this.setData({error:error.message});}},
 equipment(e){try{getApp().store.equipment(e.detail.value);this.refresh();}catch(error){this.refresh();this.setData({error:error.message});}},
 onHide(){clearInterval(this.timer);},onUnload(){clearInterval(this.timer);},
 refresh(){try{
  const d=getApp().store.load(),active=d.session&&this.data.showSession,viewDate=active?d.session.date:this.data.selectedDate||P.dateKey();
  this.setData({hasProfile:!!d.profile,equipmentRows:C.equipment.slice(1).map(name=>({name,selected:!d.profile?.equipment||d.profile.equipment.includes(name)}))});
  const previousByRow={};
  if(active){
    const seen=new Set();
    d.session.sets.forEach((row,index)=>{
      const machine=row.machineId||'default',key=JSON.stringify([row.exercise,machine]);
      if(seen.has(key))return;
      seen.add(key);
      const records=P.exerciseHistory(d.history,row.exercise,viewDate,machine);
      const ex=C.byId(row.exercise);
      const device=['machine-stack','assistance'].includes(ex.loadConvention)?' · '+(machine==='default'?'常用设备':machine):'';
      previousByRow[index]={title:ex.name+device,device,records};
    });
  }
  const title=active?'逐组记录':'今日训练';
  if(this.navTitle!==title){getApp().title?.(title);this.navTitle=title;}
  this.setData({previousByRow,focus:active?Bento.focus(d.session):null,setTargets:active?d.session.sets.map(P.setTargetText):[]});
  const lift=active?d.session.lift:this.data.lift,item=C.lifts.find(l=>l.id===lift);
  const readiness=K.feedback(d,viewDate)||{fatigue:2,pain:false,soreness:{}};
  let plan=this.data.viewFrozen&&d.session?K.frozenPlan(d.session):K.prescription(d,lift,viewDate,readiness,{mode:this.data.freeMode||undefined});
  if(this.routine&&this.routine.key!==backupKey(plan))this.routine=null;
  if(!active&&!this.data.viewFrozen&&this.routine){
   plan=K.timedPlan(R.apply(d,plan,this.routine.value));
   plan.routineName=this.routine.value.name;
  }
  if(!active&&!this.data.viewFrozen&&this.planBackups?.[backupKey(plan)])plan.exerciseBackups=this.planBackups[backupKey(plan)];
  const timeMinutes=d.session&&(active||this.data.viewFrozen)?d.session.availableMinutes||0:d.settings.timeByDate?.[viewDate]||0;
  this.setData({timeIndex:K.timeBudgets.indexOf(timeMinutes),allPlanCollapsed:plan.exercises.length>0&&plan.exercises.every(e=>this.data.foldedExercises[e.id]),lift,readiness,selected:item.muscles,side:lift==='deadlift'?'back':'front',session:d.session,plan,testStatus:K.testStatus(d,lift,viewDate,readiness),upcoming:K.rolling(d,viewDate).filter(p=>p.exercises.length).slice(0,5).map(p=>({...p,name:C.lifts.find(l=>l.id===p.lift).name+' · '+p.label})),error:'',date:P.dateKey(),viewDate,sessionLabel:active?K.labels[d.session.mode]:'',sessionMeasure:active&&d.session.sets.some(s=>s.unit==='秒')?'完成量':'次数'});this.tick();
 }catch(e){this.setData({error:e.message});}},
 showLoadSource(e){const row=this.data.session.sets[e.currentTarget.dataset.index];wx.showModal({title:'重量来源',content:row.loadSource||row.source,showCancel:false});},
 openPrevious(e){const detail=this.data.previousByRow[e.currentTarget.dataset.index];if(detail?.records.length)this.setData({previousDetail:detail});},
 closePrevious(){this.setData({previousDetail:null});},
 changeLift(e){this.setData({viewFrozen:false,lift:e.currentTarget.dataset.id,showSession:false});this.refresh();},
 browsePlan(){this.setData({showSession:false,viewFrozen:true});this.refresh();},
 resume(){if(this.data.session){this.setData({showSession:true,lift:this.data.session.lift});this.refresh();}},
 fatigue(e){this.setData({'readiness.fatigue':Number(e.detail.value)});this.saveReadiness();},
 pain(e){this.setData({'readiness.pain':e.detail.value});this.saveReadiness();},
 saveReadiness(){try{if(this.data.selectedDate>P.dateKey())throw Error('未来状态尚未发生，请在实际训练当天填写');getApp().store.feedback({...this.data.readiness,date:this.data.selectedDate,soreness:this.data.readiness.soreness||{}});this.refresh();}catch(e){this.setData({error:e.message});}},
 freeLog(){
  const selected=this.data.selectedDate;
  getApp().globalData.logDate=selected&&selected<=P.dateKey()?selected:P.dateKey();
  wx.navigateTo({url:'/pages/free-log/free-log'});
 },
 profile(){wx.switchTab({url:'/pages/profile/profile'});},
 atlas(e){getApp().globalData.selectedMuscle=e&&e.detail&&e.detail.id||C.lifts.find(l=>l.id===this.data.lift).muscle;wx.switchTab({url:'/pages/atlas/atlas'});},
 start(){try{const d=getApp().store.load();const fresh=K.prescription(d,this.data.lift,this.data.selectedDate,this.data.readiness,{mode:this.data.freeMode||undefined});if(d.session)throw new Error('已有进行中的训练');if(fresh.exercises.length&&fresh.mode===this.data.plan.mode&&fresh.date===this.data.plan.date){fresh.exercises=this.data.plan.exercises;fresh.exerciseBackups=this.data.plan.exerciseBackups;}if(!fresh.canStart)throw Error('只能在实际训练日期重新评估后开始');const save=()=>{d.session=K.session(fresh);if(fresh.mode==='test')d.session.protectionConfirmed=true;getApp().store.save(d);this.setData({showSession:true});this.refresh();wx.pageScrollTo?.({scrollTop:0,duration:0});};if(fresh.mode==='test')wx.showModal({title:'确认测试保护',content:'已有保护者或安全杆，无疼痛，且热身动作稳定？不满足请取消。',success:r=>{if(r.confirm){try{save();}catch(e){this.setData({error:e.message});}}}});else save();}catch(e){this.setData({error:e.message});}},
 toggleExercise(e){const id=e.currentTarget.dataset.id,foldedExercises={...this.data.foldedExercises,[id]:!this.data.foldedExercises[id]};this.setData({foldedExercises,allPlanCollapsed:this.data.plan.exercises.every(e=>foldedExercises[e.id])});},
 toggleAllExercises(){const closed=!this.data.allPlanCollapsed,foldedExercises={...this.data.foldedExercises};for(const e of this.data.plan.exercises)foldedExercises[e.id]=closed;this.setData({foldedExercises,allPlanCollapsed:closed});},
 editPlan(e){if(this.data.viewFrozen)return;const {index,field}=e.currentTarget.dataset;const plan=JSON.parse(JSON.stringify(this.data.plan));const ex=plan.exercises[index];plan.exercises[index]=S.reviseSet({...ex,targetRir:ex.rir},field,e.detail.value);this.setData({plan:K.timedPlan(plan)});},
 editSet(e){const {index,field}=e.currentTarget.dataset;const session=JSON.parse(JSON.stringify(this.data.session));session.sets[index]=S.reviseSet(session.sets[index],field,e.detail.value);this.setData({session,focus:Bento.focus(session)});try{getApp().store.updateSession(session);this.setData({error:''});}catch(error){this.setData({error:error.message});}},
 setRir(e){const session=JSON.parse(JSON.stringify(this.data.session));const value=Number(e.detail.value);session.sets[e.currentTarget.dataset.index].rir=value===0?null:value-1;try{this.persist(session);}catch(error){this.setData({error:error.message});}},
 persist(session){getApp().store.updateSession(session);this.setData({session,focus:Bento.focus(session),setTargets:session.sets.map(P.setTargetText),error:''});},
 completeCurrent(e){
  if(this.data.focus.index!==Number(e.currentTarget.dataset.index)||this.data.focus.index<0)return;
  this.toggleSet(e);
 },
 toggleSet(e){try{const session=JSON.parse(JSON.stringify(this.data.session));if(session.date!==P.dateKey())throw new Error('这份训练草稿已跨日，请先保存已完成组或放弃，再重新评估今天的计划。');const row=session.sets[e.currentTarget.dataset.index];if(row.skipped)throw Error('请先恢复该组');if(!row.done){if(row.calibrationRequired)throw Error('请先确认试重，不能将未知重量保存为工作组');const check={...session,completed:false,sets:[{...row,done:true}]};const error=P.validateRecord(check);if(error)throw new Error('先填写本组实际重量与次数。自重动作填 0 kg。');}row.done=!row.done;session.deadline=row.done?Date.now()+row.rest*1000:0;this.persist(session);this.tick();}catch(e){this.setData({error:e.message});}},
 setRpe(e){try{const session={...this.data.session,rpe:Number(e.detail.value)};this.persist(session);}catch(e){this.setData({error:e.message});}},
 tick(){const deadline=this.data.session&&this.data.session.deadline;const remaining=deadline?Math.max(0,Math.ceil((deadline-Date.now())/1000)):0;this.setData({remaining,timerText:Bento.clock(remaining)});},
 adjustTimer(e){
  try{this.persist(K.changeRest(this.data.session,Number(e.currentTarget.dataset.seconds)));this.tick();}
  catch(error){this.tick();this.setData({error:error.message});}
 },
 skipTimer(){try{this.persist({...this.data.session,deadline:0});this.tick();}catch(e){this.setData({error:e.message});}},
 finish(){wx.showModal({title:'保存本次训练？',content:'只保存已勾选的实际组。实际日期：'+Bento.actualDate(this.data.session),success:res=>{if(!res.confirm)return;try{if(!this.data.session.sets.some(r=>r.done)){getApp().store.endEmpty(this.data.session.id);this.refresh();wx.showToast({title:'未计入训练量'});return;}const record=getApp().store.finish(this.data.session,Bento.actualDate(this.data.session));this.routine=null;this.refresh();
    const result=K.recordSummary(record);
    const best=record.pbUpdates.map(u=>C.lifts.find(l=>l.id===u.lift).name+(u.kind==='single'?'单次 PB':'估算最佳')+'已更新');
    const summary=[result.name+' · '+result.label,result.exercises+' 个动作 · '+result.count+' 个有效工作组',result.duration?'用时 '+result.duration:'',...best];
    wx.showModal({title:'训练已保存',content:summary.filter(Boolean).join('\n'),showCancel:false});
   }catch(e){this.setData({error:e.message});}}});},
 actualDate(e){try{this.persist({...this.data.session,actualDate:e.detail.value});}catch(error){this.setData({error:error.message});}},
 requestTest(){try{const d=getApp().store.load();const st=K.testStatus(d,this.data.lift);if(!st.eligible)throw Error(st.reason);getApp().store.event({id:'test:'+Date.now(),kind:'test',date:P.dateKey(),lift:this.data.lift});this.refresh();}catch(e){this.setData({error:e.message});}},
 nextAttempt(){try{this.persist(K.nextAttempt(this.data.session,getApp().store.load().profile));}catch(e){this.setData({error:e.message});}},
 stopTest(){try{this.persist({...this.data.session,stopTest:true});}catch(e){this.setData({error:e.message});}},
 flag(e){try{const s=JSON.parse(JSON.stringify(this.data.session)),row=s.sets[e.currentTarget.dataset.index];row[e.currentTarget.dataset.field]=e.detail.value;if(s.mode==='test'&&!e.detail.value)s.stopTest=true;this.persist(s);}catch(error){this.setData({error:error.message});}},
 manual(){this.setData({manualEntry:{date:P.dateKey(),weight:0,reps:5},manualExercises:C.exercises,manualIndex:0});},
 manualField(e){this.setData({['manualEntry.'+e.currentTarget.dataset.field]:e.detail.value});},
 manualExercise(e){this.setData({manualIndex:Number(e.detail.value)});},
 saveManual(){try{const d=getApp().store.load(),m=this.data.manualEntry;d.history.unshift({id:'manual:'+Date.now(),date:m.date,lift:this.data.lift,mode:'manual',completed:false,rpe:7,sets:[{exercise:C.exercises[this.data.manualIndex].id,unit:C.exercises[this.data.manualIndex].unit,weightUnit:C.exercises[this.data.manualIndex].weightUnit,loadConvention:C.exercises[this.data.manualIndex].loadConvention,weight:Number(m.weight),reps:Number(m.reps),done:true,rir:null}]});getApp().store.save(d);this.setData({manualEntry:null});this.refresh();}catch(e){this.setData({error:e.message});}},
 discard(){wx.showModal({title:'放弃本次训练？',content:'本次尚未保存的组记录将被移除，历史训练不受影响。',success:r=>{if(r.confirm){try{const d=getApp().store.load();d.session=null;getApp().store.save(d);this.refresh();}catch(e){this.setData({error:e.message});}}}});},
 showDetail(e){const ex=C.byId(e.currentTarget.dataset.id);if(ex)wx.navigateTo({url:'/'+ex.media.pack+'/detail?id='+ex.id});},closeDetail(){this.setData({detail:null});},noop(){},
 routines(){
  try{
   const {plan,viewFrozen}=this.data;
   if(viewFrozen||!plan.exercises.length||['test','assessment'].includes(plan.mode))return;
   const d=getApp().store.load(),matches=r=>r.lift===plan.lift&&r.mode===plan.mode;
   const saved=d.favorites.filter(matches).map(r=>({id:r.id,name:r.name,count:r.exercises.length}));
   const recent=d.history.filter(matches).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(K.recordSummary);
   const name=C.lifts.find(l=>l.id===plan.lift).name+' · '+plan.label;
   this.setData({library:{name,saved,recent},error:''});
  }catch(error){this.setData({error:error.message});}
 },
 closeRoutines(){this.setData({library:null,error:''});},
 routineName(e){this.setData({'library.name':e.detail.value});},
 saveRoutine(){
  try{
   const {plan,library}=this.data;
   if(!library.name.trim())throw Error('请填写收藏名称');
   getApp().store.favorite(R.snapshot(plan,library.name));
   this.closeRoutines();wx.showToast({title:'已收藏当前方案'});
  }catch(error){this.setData({error:error.message});}
 },
 removeRoutine(e){
  const {id}=e.currentTarget.dataset;
  wx.showModal({title:'移除这份收藏？',content:'已保存的训练记录会保留。',success:r=>{
   if(!r.confirm)return;
   try{
    const store=getApp().store,d=store.load();
    d.favorites=d.favorites.filter(item=>item.id!==id);store.save(d);
    if(this.routine?.value.id===id){this.routine=null;this.refresh();}
    this.routines();
   }catch(error){this.setData({error:error.message});}
  }});
 },
 useRoutine(e){
  try{
   const d=getApp().store.load(),{id,past}=e.currentTarget.dataset,{plan}=this.data;
   const record=past&&d.history.find(r=>r.id===id);
   const value=record?R.fromRecord(record):d.favorites.find(r=>r.id===id);
   if(!value||value.lift!==plan.lift||value.mode!==plan.mode)throw Error('这份方案已变化，请重新选择');
   const next=K.timedPlan(R.apply(d,plan,value));
   if(!next.exercises.length)throw Error('根据当前状态和器械，这份方案没有可用动作');
   this.routine={key:backupKey(plan),value};
   this.setData({plan:{...next,routineName:value.name},library:null,foldedExercises:{},allPlanCollapsed:false,error:''});
  }catch(error){this.setData({error:error.message});}
 },
 resetRoutine(){this.routine=null;this.refresh();},
 addPlanExercise(){
  try{
   if(this.data.viewFrozen)return;
   const plan=this.data.plan;
   const choices=K.exerciseOptions(getApp().store.load(),plan).filter(e=>!e.disabledReason)
    .map(e=>({id:e.id,label:e.name+' · '+e.equipment,reason:e.purpose}));
   if(!choices.length)throw Error('当前器械、恢复或组数限制下没有可增加的动作');
   this.setData({swapPicker:{addition:true,choices,index:0},error:''});
  }catch(error){this.setData({error:error.message});}
 },
 savePlanAddition(){
  try{
   const plan=this.data.plan,{choices,index}=this.data.swapPicker;
   const ex=K.chooseExercise(getApp().store.load(),plan,choices[index].id);
   this.setData({plan:K.timedPlan({...plan,exercises:[...plan.exercises,ex]}),swapPicker:null,error:''});
  }catch(error){this.setData({swapPicker:null,error:error.message});}
 },
 replace(e){if(this.data.viewFrozen)return;const index=Number(e.currentTarget.dataset.index);const ex=this.data.plan.exercises[index];const options=K.replacementOptions(getApp().store.load(),this.data.plan,ex.id);if(!options.length){this.setData({error:'当前动作类型及恢复限制下没有合适替代'});return;}wx.showActionSheet({itemList:options.map(e=>e.name+' · '+e.equipment),success:r=>{try{const replacement=options[r.tapIndex];const plan=JSON.parse(JSON.stringify(this.data.plan));plan.exercises[index]=K.replaceExercise(getApp().store.load(),plan,ex.id,replacement.id);this.setData({plan:K.timedPlan(plan)});}catch(error){this.setData({error:error.message});}}});},
 planBackup(e){
  try{
   const id=e.currentTarget.dataset.id,plan=this.data.plan;
   if(this.data.viewFrozen||!plan.canStart)return;
   const backup=plan.exerciseBackups?.[id],choices=swapChoices(getApp().store.load(),plan,id,backup);
   if(!choices.length&&!backup)throw Error('当前器械和恢复条件下没有合适的备用动作');
   this.setData({swapPicker:{id,name:C.byId(id).name,choices,index:0,planning:true,backup},error:''});
  }catch(error){this.setData({error:error.message});}
 },
 savePlanBackup(e){
  const {id,choices,index}=this.data.swapPicker,plan=this.data.plan,backups={...plan.exerciseBackups};
  if(e.currentTarget.dataset.clear)delete backups[id];else backups[id]=choices[index].id;
  this.planBackups={...this.planBackups,[backupKey(plan)]:backups};
  this.setData({plan:{...plan,exerciseBackups:backups},swapPicker:null});
 },
 liveSwap(e){
  try{
   const id=e.currentTarget.dataset.id,data=getApp().store.load(),expected=this.data.session;
   const {plan,hasInput}=K.activeChoice(data,expected,id),backup=expected.exerciseBackups?.[id];
   const choices=swapChoices(data,plan,id,backup,expected.sets);
   if(!choices.length)throw Error('当前器械和恢复条件下没有可替换的辅助动作');
   if(e.currentTarget.dataset.backup){
    const next=choices.find(option=>option.id===backup);
    if(!next)throw Error('该备用动作当前不可用，请选择其他动作');
    const commit=()=>this.commitLiveSwap(expected,id,next.id,hasInput);
    if(hasInput||C.byId(id).family!==C.byId(next.id).family){
     wx.showModal({title:'换为'+next.name+'？',content:next.reason+(hasInput?' 将覆盖待完成组中已填写的内容。':''),success:r=>{if(r.confirm)commit();}});
    }else commit();
    return;
   }
   this.swapExpected=expected;
   this.setData({swapPicker:{id,name:C.byId(id).name,choices,index:0,hasInput},error:''});
  }catch(error){this.setData({error:error.message});}
 },
 chooseLiveSwap(e){this.setData({'swapPicker.index':Number(e.detail.value)});},
 closeLiveSwap(){this.swapExpected=null;this.setData({swapPicker:null});},
 saveLiveSwap(){
  const picker=this.data.swapPicker;
  this.commitLiveSwap(this.swapExpected,picker.id,picker.choices[picker.index].id,picker.hasInput);
 },
 commitLiveSwap(expected,id,next,confirmed){
  try{
   getApp().store.swapAccessory(expected,id,next,confirmed);
   this.closeLiveSwap();this.refresh();wx.showToast({title:'待完成组已替换'});
  }catch(error){this.closeLiveSwap();this.refresh();this.setData({error:error.message});}
 },
 skipSet(e){try{getApp().store.updateSession(this.data.session);getApp().store.skipSet(this.data.session.id,this.data.session.sets[e.currentTarget.dataset.index].key);this.refresh();}catch(error){this.setData({error:error.message});}},
 directLoad(e){const row=this.data.session.sets.find(r=>r.exercise===e.currentTarget.dataset.id&&!r.done&&!r.skipped);if(row)this.setData({manualLoad:{exercise:row.exercise,weight:row.weight,reps:row.reps,machineId:row.machineId==='default'?'':row.machineId||''},loadExercise:C.byId(row.exercise)});},
 loadField(e){this.setData({['manualLoad.'+e.currentTarget.dataset.field]:e.detail.value});},
 closeLoad(){this.setData({manualLoad:null});},
 saveLoad(){try{getApp().store.updateSession(this.data.session);getApp().store.chooseLoad(this.data.session.id,this.data.manualLoad.exercise,this.data.manualLoad);this.setData({manualLoad:null});this.refresh();}catch(error){this.setData({error:error.message});}},
 calibrate(e){const row=this.data.session.sets.find(r=>r.exercise===e.currentTarget.dataset.id&&!r.done&&!r.skipped);if(row)this.setData({trial:{exercise:row.exercise,weight:'',reps:row.targetReps,rir:row.targetRir??3,quality:false,increment:getApp().store.load().profile.exerciseIncrements?.[row.exercise]||(C.byId(row.exercise).equipment==='哑铃'?0.5:getApp().store.load().profile.increment),machineId:row.machineId==='default'?'':row.machineId||''},trialExercise:C.byId(row.exercise)});},
 trialField(e){this.setData({['trial.'+e.currentTarget.dataset.field]:e.detail.value});},
 closeTrial(){this.setData({trial:null});},
 saveTrial(){try{const result=getApp().store.calibrate(this.data.session.id,this.data.trial.exercise,this.data.trial);this.setData({trial:null});this.refresh();wx.showModal({title:result.trial.accepted?'试重已确认':'试重建议',content:result.trial.advice,showCancel:false});}catch(e){this.setData({error:e.message});}},
 skipPlan(){try{const p=this.data.plan;if(!p.skipAllowed)throw Error('该日不可直接跳过');getApp().store.event({id:p.planId,kind:'skip',date:p.date,lift:p.lift});this.refresh();wx.showToast({title:'已跳过，不计负荷'});}catch(e){this.setData({error:e.message});}}

});
