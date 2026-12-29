// Shared view data for the web and WeChat beta. Prescriptions and totals stay in coach/planner.
(function(){
 const C=typeof module!=='undefined'?require('./catalog'):globalThis.MuscleCatalog;
 const P=typeof module!=='undefined'?require('./planner'):globalThis.MusclePlanner;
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
 function focus(session){
  if(!session)return null;
  const index=session.sets.findIndex(row=>!row.done&&!row.skipped);
  const done=session.sets.filter(row=>row.done),row=session.sets[index];
  const completed=done.slice(-3).map(s=>({key:s.key,name:s.exercise===row?.exercise?'':C.byId(s.exercise).name,
   index:s.index,dose:P.actualSetText(s),valid:s.success!==false&&s.quality!==false}));
  const result={index,completed,done:done.length,total:session.sets.length,skipped:session.sets.filter(r=>r.skipped).length};
  if(!row)return result;
  const exercise=C.byId(row.exercise);
  const [load,amount]=P.setTargetText(row).split(' × ');
  return {...result,exercise:row.exercise,name:exercise.name,number:row.index,load,amount:amount||'',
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
 const api={actualDate,calendarDate,dashboard,chart,focus,clock,localStore,example};
 if(typeof module!=='undefined')module.exports=api;else globalThis.MuscleBento=api;
})();
