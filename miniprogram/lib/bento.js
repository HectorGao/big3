// Shared view data for the web and WeChat beta. Prescriptions and totals stay in coach/planner.
(function(){
 const C=typeof module!=='undefined'?require('./catalog'):globalThis.MuscleCatalog;
 const P=typeof module!=='undefined'?require('./planner'):globalThis.MusclePlanner;
 const S=typeof module!=='undefined'?require('./science'):globalThis.MuscleScience;
 const K=typeof module!=='undefined'?require('./coach'):globalThis.MuscleCoach;
 const Store=typeof module!=='undefined'?require('./store'):globalThis.MuscleStore;
 const liftName=id=>C.lifts.find(l=>l.id===id).name;
 const actualDate=session=>session.actualDate||session.date||P.dateKey();
 function calendarDate(date){
  const month=Number(date.slice(5,7))+'月',day=date.slice(8),weekday='周'+'日一二三四五六'[new Date(date+'T12:00:00').getDay()];
  return {date,month,day,weekday,caption:month+Number(day)+'日 '+weekday};
 }
 function dashboard(report,session,date,hasProfile){
  const next=report.next,feature=session||next,lift=feature?.lift||'squat';
  const agenda=report.schedule.filter(p=>p.exercises.length&&p.date!==session?.date)
    .map(p=>({...calendarDate(p.date),name:liftName(p.lift),label:p.label,live:false}));
  // An open draft has its own date. Viewing another day must not move the draft or relabel that day.
  if(session&&session.date===date)agenda.unshift({...calendarDate(date),name:liftName(lift),label:'训练中',live:true});
  const done=session?.sets.filter(s=>s.done).length||0;
  let title=hasProfile?'暂无训练安排':'今天练什么？';
  let description=hasProfile?'查看训练日与恢复状态':'建档后生成两周计划';
  let action='profile',cta=hasProfile?'查看档案':'建立训练档案';
  if(session){
   title=liftName(lift)+' · '+K.labels[session.mode];
   description='已完成 '+done+' / '+session.sets.length+' 组';
   action='resume';cta=session.date===P.dateKey()?'继续训练':'查看草稿';
  }else if(next){
   title=liftName(lift)+' · '+next.label;
   description=next.duration?'预计 '+next.duration.label+' 分钟':next.exercises.length+' 个动作';
   action='open-plan';cta='查看逐组计划';
  }
  return {agenda:agenda.slice(0,3),title,description,cta,action,lift,caption:calendarDate(date).caption,
   featureDate:feature?.date||'',context:feature&&feature.date!==date?calendarDate(feature.date).caption+' · '+(session?'进行中':'下一次'):'',
   active:!!session,achievements:report.achievements.map(a=>({id:a.id,name:a.name,weight:a.measured?.weight??'—'}))};
 }
 function chart(trend){
  const peak=Math.max(0,...trend.weeks.map(w=>w.volume));
  const place=Math.pow(10,Math.floor(Math.log10(peak||1))-1);
  const step=Math.ceil(peak/(4*place))*place||1;
  const axis=Array.from({length:5},(_,i)=>Number(((4-i)*step).toFixed(2)));
  return {axis,empty:!peak,id:trend.id,name:trend.name,weeks:trend.weeks.map((w,i)=>({
   start:w.start,end:w.end,sets:w.sets,volume:Number(w.volume.toFixed(2)),
   height:peak&&w.volume?Math.max(1,w.volume/(4*step)*100):0,label:i===7?'近7天':(7-i)+'周前'
  }))};
 }
 // Keep the editable suggestion separate from the saved weight and the original target.
 // Beta 1 drafts lack starter. Reconstruct their view without migrating the archive.
 function loadEntry(session,index,data={}){
  const row=session.sets[index],ex=C.byId(row.exercise);
  let value=row.weight,label='目标',weight=row.targetWeight,tip='',source=row.loadSource||row.source;
  const pending=row.calibrationRequired&&!row.done&&!row.skipped;
  if(pending){
   const feedback=data.feedback?.find(f=>f.date===session.date);
   const fatigue=Math.max(Number(session.readiness?.fatigue||1),Number(feedback?.fatigue||1));
   const trials=(data.calibrations||[]).filter(t=>t.date===session.date&&t.exercise===row.exercise);
   const blocked=session.readiness?.pain||feedback?.pain||fatigue>=5||trials.some(t=>!t.quality||t.rir===0);
   const prior=session.sets.slice(0,index).reverse().find(s=>s.exercise===row.exercise&&s.done&&!s.skipped&&
     !s.warmup&&!s.calibration&&P.compatibleLoad(s,ex,row.machineId||'default'));
   const canSuggest=!blocked&&session.date===P.dateKey()&&!session.retrospective&&
      !['test','assessment'].includes(session.mode)&&!trials.length;
   const reference=canSuggest&&row.starter!==null?
     P.startingLoad(ex,{...data.profile,...session.researchContext?.profile},session.mode,fatigue):null;
   if(canSuggest&&prior&&prior.success!==false&&prior.quality!==false&&
      Number(prior.reps)>=Number(row.targetReps)&&(prior.rir==null||Number(prior.rir)>=Number(row.targetRir||2))){
    label='上组实际';weight=Number(prior.weight);tip='沿用上一组重量，可直接修改。';source=tip;
   }else if(reference&&!prior){
    label='起始参考';weight=reference.weight;tip=reference.tip;source=reference.source;
   }else{
    label='实际填写';weight=null;
    tip=blocked?'今天暂停该动作，保留已完成的记录。':prior?'上组未达预期，按实际情况减量或结束。':'按实际可控重量和完成量填写。';
    source=tip;
   }
   if((value===''||value==null)&&!row.weightEdited&&weight!=null)value=weight;
   if(blocked)return {value:'',label,load:'暂停',target:'暂停该动作',tip,source,blocked:true};
  }else if(weight==null&&row.done&&!row.calibrationId){
   const target=P.actualSetText(row),[load,amount]=target.split(' × ');
   return {value,label:'实际完成',load,amount,target,tip,source};
  }else if(weight==null){
   label=row.calibrationId?'已确认':'自选重量';
   weight=row.confirmedTargetWeight??row.userSelectedWeight??row.weight;
  }
  const target=P.setTargetText({...row,targetWeight:weight});
  const [load,amount]=target.split(' × ');
  return {value,label,load:weight==null||weight===''?'自选':load,amount:amount||'',
    target:weight==null||weight===''?(amount||'按实际填写'):target,tip,source};
 }
 function editSet(row,field,value){
  if(!row.calibrationRequired&&row.entryMode!=='inline')return S.reviseSet(row,field,value);
  const next={...row,[field]:value,rir:null,done:false,advice:''};
  if(row.entryMode==='inline'&&!row.calibrationId)next.calibrationRequired=true;
  if(field==='weight')next.weightEdited=true;
  return next;
 }
 function editPlan(ex,field,value){
  if(field!=='weight'||(!ex.calibrationRequired&&!ex.manualStart))return S.reviseSet({...ex,targetRir:ex.rir},field,value);
  const manual=value!==''&&value!=null;
  const source=manual?'自选计划重量，按实际余力调整。':ex.starter?.source||'请按实际可控重量填写。';
  return {...ex,weight:manual?value:null,calibrationRequired:!manual,manualStart:manual,loadSource:source,source,advice:''};
 }
 function toggleSet(session,index,data){
  if(session.date!==P.dateKey())throw Error('这份训练草稿已跨日，请先保存已完成组或放弃，再重新评估今天的计划。');
  const row={...session.sets[index]};
  if(row.skipped)throw Error('请先恢复该组');
  if(!row.done&&row.calibrationRequired){
   const entry=loadEntry(session,index,data);
   if(entry.blocked)throw Error(entry.tip);
   if(entry.value==null||String(entry.value).trim()==='')throw Error('请填写本组实际重量。');
   row.weight=Number(entry.value);row.entryMode='inline';row.calibrationRequired=false;
   row.source=row.loadSource='完成本组时确认的实际重量';
  }
  row.done=!row.done;
  if(!row.done&&row.entryMode==='inline'&&!row.calibrationId)row.calibrationRequired=true;
  if(row.done&&P.validateRecord({...session,completed:false,sets:[row]}))throw Error('请填写本组实际重量与次数。自重动作填 0 kg。');
  const sets=session.sets.slice();sets[index]=row;
  return {...session,sets,deadline:row.done?Date.now()+row.rest*1000:0};
 }
 function focus(session,data){
  if(!session)return null;
  const index=session.sets.findIndex(row=>!row.done&&!row.skipped);
  const done=session.sets.filter(row=>row.done),row=session.sets[index];
  const completed=done.slice(-3).map(s=>({key:s.key,name:s.exercise===row?.exercise?'':C.byId(s.exercise).name,
   index:s.index,dose:P.actualSetText(s),valid:s.success!==false&&s.quality!==false}));
  const result={index,completed,done:done.length,total:session.sets.length,skipped:session.sets.filter(r=>r.skipped).length};
  if(!row)return result;
  const exercise=C.byId(row.exercise);
  const entry=loadEntry(session,index,data);
  return {...result,...entry,exercise:row.exercise,name:exercise.name,number:row.index,
   weightUnit:row.weightUnit||exercise.weightUnit,unit:row.unit||exercise.unit,
   needsLoad:!!row.calibrationRequired};
 }
 function clock(seconds){
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 }
 // Sample data is opt-in. It has a different key from both live data and the empty beta notebook.
 function example(){
  const data=Store.empty(),today=P.dateKey(),weekday=new Date(today+'T12:00:00').getDay();
  const pb={};
  C.lifts.forEach(({id},i)=>{pb[id]={weight:[120,90,160][i],reps:1,date:K.add(today,-56)};});
  data.profile={age:30,weight:75,experience:'trained',goal:'strength',days:[weekday,(weekday+2)%7,(weekday+4)%7],increment:2.5,pb};
  for(let week=0;week<8;week++){
   C.lifts.forEach(({id},i)=>{
    const date=K.add(today,-55+7*week+2*i);
    const weight=[65,45,80][i]+[0,5,7.5,5,10,12.5,15,10][week];
    const sets=P.workSets({...C.byId(id),sets:[4,5,6,5,6,7,8,6][week],weight,reps:5,rest:180,rir:3})
     .map(s=>({...s,done:true,quality:true,success:true,rir:3}));
    data.history.push({id:'example-'+date,date,lift:id,mode:'intensity',rpe:7,completed:true,sets});
   });
  }
  // A customised example mirrors the reference. It never enters the user's plan generator.
  const plan=K.prescription(data,'squat',today,undefined,{mode:'volume'});
  plan.exercises=plan.exercises.slice(0,3).map((ex,i)=>i===0?
   {...ex,sets:4,reps:5,weight:80,rest:150,doseReason:'示例训练 · 自定 4 组，每组 5 次',loadSource:'示例档案自定重量'}:{...ex,sets:2});
  data.session=K.session(plan);
  data.session.sets[0].done=true;data.session.sets[1].done=true;
  data.session.startedAt=Date.now()-8*60*1000;
  data.session.deadline=Date.now()+135000;
  return Store.validate(data);
 }
 function localStore(driver,demo=false){
  const prefix=demo?'bento-sample-':'bento-beta-';
  const scoped={getStorageSync:key=>driver.getStorageSync(prefix+key),setStorageSync:(key,value)=>driver.setStorageSync(prefix+key,value)};
  const store=Store.createStore(scoped);
  if(!demo)return store;
  // Seeding happens inside load() so unavailable storage uses the standard read-error UI.
  return {...store,load(){
   const raw=scoped.getStorageSync(Store.KEY);
   if(raw===undefined||raw===null||raw==='')return store.save(example());
   return store.load();
  }};
 }
 const api={actualDate,calendarDate,dashboard,chart,loadEntry,editSet,editPlan,toggleSet,focus,clock,localStore,example};
 if(typeof module!=='undefined')module.exports=api;else globalThis.MuscleBento=api;
})();
