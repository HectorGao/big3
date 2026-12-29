(function(){
  const P=typeof module!=='undefined'?require('./planner'):globalThis.MusclePlanner;
  const S=typeof module!=='undefined'?require('./science'):globalThis.MuscleScience;
  const C=typeof module!=='undefined'?require('./catalog'):globalThis.MuscleCatalog;
  const Release=typeof module!=='undefined'?require('./release'):globalThis.MuscleRelease;
  const labels={...P.modes,deload:'减量日',test:'PB 测试日',assessment:'次极限评估'};
  const add=(date,n)=>{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return P.dateKey(d);};
  const actual=(data,date)=>data.history.filter(r=>!P.validateRecord(r)&&r.date<=date).sort((a,b)=>b.date.localeCompare(a.date));
  const work=r=>r.sets.filter(s=>s.done&&!s.warmup&&!s.calibration&&s.success!==false&&s.quality!==false);
  const muscleRows=(r,id)=>r.sets.filter(s=>s.done&&C.byId(s.exercise)?.muscles.includes(id));
  function feedback(data,date){return (data.feedback||[]).find(f=>f.date===date)||null;}
  function recovery(data,date=P.dateKey(),input,activeSessionId){
    const f=input||feedback(data,date);
    const trials=(data.calibrations||[]).filter(t=>t.date<=date&&
      !(activeSessionId&&t.sessionId===activeSessionId&&t.quality===true&&(t.rir===null||t.rir>=2)));
    const history=[...actual(data,date),...trials.map(t=>({date:t.date,sets:[{...t,done:true}]}))].sort((a,b)=>b.date.localeCompare(a.date));
    return C.muscles.map(m=>{
      const recent=history.filter(r=>P.daysBetween(date,r.date)<=7&&muscleRows(r,m.id).length);
      const last=recent[0],days=last?P.daysBetween(date,last.date):null;
      const sets=recent.reduce((n,r)=>n+muscleRows(r,m.id).length,0);
      const hard=recent.reduce((n,r)=>n+muscleRows(r,m.id).filter(s=>s.rir!=null&&Number(s.rir)<=1).length,0);
      const soreness=Number(f?.soreness?.[m.id]||0);
      // ponytail: coarse recovery bands, not physiology; calibrate against longitudinal feedback, never display a percent.
      let level=!f?'unknown':'ready';
      if(days!==null&&days<2||soreness===2||f?.fatigue===3)level='reduce';
      if(days!==null&&days<1||soreness===3||f?.fatigue>=4||f?.pain)level='rest';
      if(days!==null&&days<3&&hard>=3)level=level==='rest'?'rest':'reduce';
      const label={unknown:'信息不足',ready:'可按计划',reduce:'建议减量',rest:'优先恢复'}[level];
      return {id:m.id,name:m.name,level,label,sets,hard,days,reason:(last?`最近 ${last.date}，7 天内 ${sets} 个相关负荷组（含试重）、${hard} 个近力竭组。`:'近 7 天无相关记录。')+(f?`疲劳 ${f.fatigue}/5，酸痛 ${soreness}/3。`:'缺少当天反馈，不能确认恢复。')};
    });
  }
  function manualPB(data){
    const profile=data.profile;
    if(!profile)return {};
    if(profile.manualPB)return {...profile.manualPB};
    const manual={};let records;
    for(const lift of C.lifts){
      let value=profile.pb[lift.id];
      const seen=new Set();
      while(value?.source==='training-single'){
        if(seen.has(value.recordId)){value=null;break;}
        seen.add(value.recordId);
        if(!records)records=new Map(data.history.map(record=>[record.id,record]));
        const updates=records.get(value.recordId)?.pbUpdates;
        value=Array.isArray(updates)?updates.find(u=>u?.lift===lift.id&&u.kind==='single')?.previous:null;
      }
      if(value&&P.validDate(value.date)&&value.date<=P.dateKey()&&S.estimatePB(value.weight,value.reps))manual[lift.id]=value;
    }
    return manual;
  }
  function achievements(data,date=P.dateKey()){
    const entered=manualPB(data),records=actual(data,date).filter(r=>r.mode!=='free');
    return C.lifts.map(l=>{
      const points=[];const singles=[];
      const pb=entered[l.id];
      if(pb&&pb.date<=date){const e=S.estimatePB(pb.weight,pb.reps);if(Number(pb.reps)===1)singles.push({date:pb.date,weight:pb.weight,source:'档案声明的单次 PB'});else points.push({...e,date:pb.date,weight:pb.weight,reps:pb.reps,source:'档案多次组',confidence:'未记录余力',reliable:false});}
      for(const r of records)for(const s of work(r).filter(s=>s.exercise===l.id&&s.weight>=1&&s.reps<=10&&P.compatibleLoad(s,C.byId(l.id)))){
        if(Number(s.reps)===1){if(s.quality===true&&s.success===true)singles.push({date:r.date,weight:Number(s.weight),recordId:r.id,source:s.pbAttempt?'确认合格的单次测试':'训练中实际完成的合格单次'});continue;}
        const e=S.estimatePB(s.weight,s.reps);if(!e)continue;
        const reliable=s.rir!=null&&Number(s.rir)<=2&&s.quality===true&&s.success===true;
        points.push({...e,date:r.date,weight:Number(s.weight),reps:Number(s.reps),rir:s.rir,source:'实际完成组',confidence:reliable?'近极限组估算':'本组余力较多或完成信息不足，仅作参考',reliable});
      }
      points.sort((a,b)=>a.date.localeCompare(b.date));
      const daily=[];for(const p of points){const prev=daily[daily.length-1]?.date===p.date?daily[daily.length-1]:null;if(!prev)daily.push(p);else if((p.reliable&&!prev.reliable)||(p.reliable===prev.reliable&&p.low>prev.low))Object.assign(prev,p);}
      singles.sort((a,b)=>b.weight-a.weight);
      const qualified=daily.filter(p=>p.reliable&&P.daysBetween(date,p.date)<=90).slice(-3);
      const median=qualified.length>=2?[...qualified].sort((a,b)=>a.low-b.low)[Math.floor((qualified.length-1)/2)]:null;
      return {...l,measured:singles[0]||null,points:daily,latest:daily[daily.length-1]||null,baseline:median};
    });
  }
  function effectiveProfile(data,date){
    const p=JSON.parse(JSON.stringify(data.profile));
    for(const [lift,pb] of Object.entries(p.pb)){
      if(pb.date>date){
        const manual=manualPB(data)[lift];
        if(manual&&manual.date<=date)p.pb[lift]=manual;else delete p.pb[lift];
      }
    }
    for(const a of achievements(data,date)){
      // A historical estimate must not replace a newer, explicitly supplied PB.
      if(a.baseline&&(!p.pb[a.id]||a.baseline.date>p.pb[a.id].date))p.pb[a.id]={weight:a.baseline.weight,reps:a.baseline.reps,date:a.baseline.date};
      if(a.measured?.recordId&&(!p.pb[a.id]||a.measured.date>=p.pb[a.id].date&&a.measured.weight>=S.estimatePB(p.pb[a.id].weight,p.pb[a.id].reps).low))p.pb[a.id]={weight:a.measured.weight,reps:1,date:a.measured.date};
    }
    return p;
  }
  function testStatus(data,lift,date=P.dateKey(),input){
    const rows=actual(data,date).filter(r=>r.lift===lift&&r.completed&&work(r).some(s=>s.exercise===lift));
    const lastTest=rows.find(r=>r.mode==='test'||r.mode==='assessment');
    const stable=rows.slice(0,2).length===2&&rows.slice(0,2).every(r=>work(r).filter(s=>s.exercise===lift).every(s=>s.rir!=null&&s.rir>=2&&s.reps>=s.targetReps));
    const recovered=recovery(data,date,input).filter(m=>C.lifts.find(l=>l.id===lift).muscles.includes(m.id)).every(m=>m.level==='ready');
    const eligible=data.profile?.experience==='trained'&&rows.length>=4&&stable&&(!lastTest||P.daysBetween(date,lastTest.date)>=28);
    const prep=rows.find(r=>r.mode==='deload'&&P.daysBetween(date,r.date)>=3&&P.daysBetween(date,r.date)<=10);
    const request=(data.events||[]).filter(e=>e.kind==='test'&&e.lift===lift&&e.date<=date&&!data.history.some(r=>r.planId===e.id)).pop();
    return {eligible,recovered,ready:!!(eligible&&recovered&&prep&&request&&P.daysBetween(date,request.date)>=7),request,prep,
      reason:!eligible?'需至少四次同项训练、最近两次稳定表现，评估后至少间隔 28 天再筛查。':!recovered?'先补充当天恢复反馈或等待恢复。':!prep?'先实际完成减量，再评估测试准备情况。':'当天热身和保护条件确认后决定；不强制冲击极限。'};
  }
  const accessories={
    squat:{volume:['split','curl-leg','pallof'],intensity:['leg-extension','row','side-plank']},
    bench:{volume:['dbbench','row','pressdown'],intensity:['row','pressdown']},
    deadlift:{volume:['curl-leg','pulldown','pallof'],intensity:['curl-leg','row','deadbug']}
  };
  const primaryChoices = {
    squat:['squat','legpress','goblet','db-front-squat','hack-squat','belt-squat','smith-squat','split','bodyweight-split-squat'],
    bench:['bench','machine-press','dbbench','db-floor-press','smith-bench','incline-machine-press','incline-dbbench','pushup','incline-pushup'],
    deadlift:['deadlift','trap-bar-deadlift','sumo','db-rdl','machine-hip-thrust','smith-rdl','weighted-bridge','bridge','cable-pull-through']
  };
  const lightModes=['recovery','technique','deload'];
  const stability=['brace','anti-rotation','lateral-brace'];
  const sharesPrimary=(a,b)=>a.primaryMuscles.some(m=>b.primaryMuscles.includes(m));
  function comparableRole(a,b) {
    return sharesPrimary(a,b)&&(a.family===b.family||stability.includes(a.family)&&stability.includes(b.family));
  }
  function selectionContext(data,date,readiness,history=actual(data,date),projected=[],liveSets=[],activeSessionId) {
    const weekly=new Map(),familiar=new Map();
    const count=(id,n)=>weekly.set(id,(weekly.get(id)||0)+n);
    for(const record of history){
      const days=P.daysBetween(date,record.date);
      if(days>90)break;
      for(const row of work(record)){
        if(days<7)count(row.exercise,1);
        const ex=C.byId(row.exercise);
        if(!familiar.has(ex.id)&&P.compatibleLoad(row,ex,data.profile?.machineIds?.[ex.id]||'default'))familiar.set(ex.id,record.date);
      }
    }
    for(const p of projected){
      if(p.date<=date&&P.daysBetween(date,p.date)<7)for(const e of p.exercises)count(e.id,Number(e.sets));
    }
    for(const row of work({sets:liveSets}))count(row.exercise,1);
    return {profile:data.profile,history,weekly,familiar,readiness,recoveryRows:recovery(data,date,readiness,activeSessionId)};
  }
  function accessoryIssue(e,plan,context,count,selected) {
    if(selected.has(e.id))return '计划已包含该动作';
    const unavailable=C.equipmentReason(e,context.profile);
    if(unavailable)return '器械不可用 · '+unavailable;
    if((plan.lift==='deadlift'||['recovery','deload'].includes(plan.mode))&&e.fatigueTags.includes('腰背承重'))return '本日不额外叠加腰背承重';
    if(context.recoveryRows.some(m=>e.muscles.includes(m.id)&&(Number(context.readiness?.soreness?.[m.id])>=2||m.days===0||m.days!==null&&m.days<3&&m.hard>=3)))return '相关肌群需要恢复';
    if((context.weekly.get(e.id)||0)+count>10)return '该动作近七天的实际及预计组数较多，暂不继续叠加';
    return '';
  }
  function rankedMatches(source,exercises,{familiar}) {
    const position=e=>e.id===source.id?-1:source.alternatives.includes(e.id)?source.alternatives.indexOf(e.id):Number.MAX_SAFE_INTEGER;
    return exercises.filter(e=>comparableRole(source,e)).sort((a,b)=>
      Number(b.family===source.family)-Number(a.family===source.family)||
      (familiar.get(b.id)||'').localeCompare(familiar.get(a.id)||'')||
      position(a)-position(b));
  }
  const timeBudgets=[0,30,45,60,90,120];
  const maxTestAttempts=3;
  const testRest=300;
  const extraAccessories={
    squat:['leg-extension','calf'],
    bench:['pulldown','lateral','cable-fly'],
    deadlift:['leg-extension','calf']
  };
  function warmupGuidance(mode){
    if(mode==='test')return [
      '先检查器械与保护条件，轻活动 5–8 分钟，再逐级热身。',
      '最后一个热身组后预留约 3–5 分钟。正式尝试之间按计划预留约 5 分钟，再根据当时状态决定是否继续。',
      '计划只列首试。整场最多三次正式尝试，动作失控、疼痛或余力不足时结束测试。'
    ];
    return ['轻活动 5–8 分钟，再逐组接近工作重量。','新动作从轻负荷开始，按动作稳定性和实际余力调整。','热身时疼痛、动作失控或余力不足，停止或减量。'];
  }
  function minuteRange(low,high){
    const min=Math.ceil(low/60),max=Math.ceil(high/60);
    return {min,max,label:min===max?String(min):min+'–'+max};
  }
  function estimateDuration(plan){
    const exercises=plan.exercises;
    if(!exercises.length)return null;
    const parts={
      '准备与换器械':[0,0], '热身':[5*60,8*60], '试重（可选）':[0,0],
      '执行工作组':[0,0], '组间休息':[0,0], '后续试举余量':[0,0]
    };
    const addTime=(name,min,max=min)=>{parts[name][0]+=min;parts[name][1]+=max;};
    const testing=plan.mode==='test';
    const primary=exercises.find(e=>e.main);
    if(testing)addTime('准备与换器械',120,240);
    if(primary&&(primary.weight>0||testing)){
      const ramps=plan.warmupSets?.length??3;
      if(testing)addTime('热身',Math.max(0,ramps-1)*110+210,Math.max(0,ramps-1)*180+330);
      else addTime('热身',ramps*65,ramps*125);
    }
    for(const [index,e] of exercises.entries()){
      const sets=Number(e.sets),reps=Number(e.reps);
      if(!Number.isInteger(sets)||sets<1||sets>8||!Number.isInteger(reps)||reps<1||reps>300)return null;
      const sides=e.measurement?.perSide?2:1,seconds=e.unit==='秒';
      const rest=Number(e.rest)||120;
      addTime('组间休息',(sets-(index===exercises.length-1?1:0))*rest);
      addTime('执行工作组',sets*(8+reps*sides*(seconds?1:2)),sets*(15+reps*sides*(seconds?1:4)));
      if(index){
        const sameStation=exercises[index-1].equipment===e.equipment;
        addTime('准备与换器械',sameStation?20:45,sameStation?60:120);
        if(e.main)addTime('准备与换器械',60,120);
      }
      if(e.calibrationRequired)addTime('试重（可选）',0,180);
      if(testing&&e.main&&!plan.stopTest)addTime('后续试举余量',0,Math.max(0,maxTestAttempts-sets)*(rest+35));
    }
    const ranges=Object.entries(parts).filter(([,times])=>times[1]>0);
    let low=0,high=0;
    const details=ranges.map(([name,[min,max]])=>{
      low+=min;high+=max;
      return {name,...minuteRange(min,max)};
    });
    return {...minuteRange(low,high),parts:details};
  }
  function lastMatchingIndex(rows,match){
    for(let i=rows.length-1;i>=0;i--)if(match(rows[i]))return i;
    return -1;
  }
  function timedPlan(plan,minutes=plan.availableMinutes||0,fit=false){
    const exercises=plan.exercises.slice();
    let duration=estimateDuration(plan),timeTrimmed=!!plan.timeTrimmed;
    while(fit&&minutes&&duration&&duration.max>minutes){
      let index=lastMatchingIndex(exercises,e=>!e.main&&e.sets>1);
      if(index>=0){
        const e=exercises[index],sets=e.sets-1;
        exercises[index]={...e,sets,prescribedSets:e.prescribedSets?.slice(0,sets),doseReason:'按当天可用时间保留 '+sets+' 组 × '+e.reps+' '+e.unit+'，组间休息 '+e.rest+' 秒。'};
      }else{
        index=lastMatchingIndex(exercises,e=>!e.main);
        if(index<0||exercises.length===1)break;
        exercises.splice(index,1);
      }
      timeTrimmed=true;
      duration=estimateDuration({...plan,exercises});
    }
    const notes=[];
    if(timeTrimmed)notes.push('已按可用时间精简辅助训练，保留主项与原定休息。');
    const extras=exercises.filter(e=>e.timeSupplement);
    if(extras.length)notes.push('结合近七天训练量补充 '+extras.map(e=>e.name).join('、')+'。');
    if(plan.mode==='test')notes.push('预计用时涵盖首次尝试及继续测试所需的余量。是否继续由实际表现和恢复决定。');
    if(minutes&&duration&&duration.max>minutes){
      const subject=exercises.every(e=>e.main)?'仅热身和主项':'当前动作安排';
      notes.push(subject+'预计 '+duration.label+' 分钟，'+(duration.min>minutes?'超过':'可能超过')+'可用的 '+minutes+' 分钟。');
    }else if(minutes>=90&&duration){
      if(!extras.length&&['volume','intensity'].includes(plan.mode)&&!plan.hasReadiness&&!plan.previewOnly)
        notes.push('记录当天疲劳和酸痛后，再判断是否适合补充动作。');
      notes.push(minutes+' 分钟是可用时间上限。按计划完成后可结束训练。');
    }
    const timeNote=notes.join(' ');
    return {...plan,exercises,availableMinutes:minutes,timeTrimmed,timeNote,duration,estimatedMinutes:duration?Math.round((duration.min+duration.max)/2):null};
  }
  function addTimeAccessories(data,plan,context,profile,projected){
    if(plan.availableMinutes<90||plan.previewOnly||!plan.hasReadiness||plan.timeTrimmed||
       !['volume','intensity'].includes(plan.mode)||profile.experience!=='trained'||
       Number(profile.age)>=65||Number(plan.readiness.fatigue)>2)return plan;
    const exposure=new Map();
    const count=(exercise,sets)=>{
      for(const muscle of exercise.muscles){
        const dose=sets*(exercise.primaryMuscles.includes(muscle)?1:0.5);
        exposure.set(muscle,(exposure.get(muscle)||0)+dose);
      }
    };
    for(const record of context.history){
      if(P.daysBetween(plan.date,record.date)>=7)break;
      for(const row of work(record))count(C.byId(row.exercise),1);
    }
    for(const day of projected.filter(p=>p.date<plan.date&&P.daysBetween(plan.date,p.date)<7))
      for(const e of day.exercises)count(e,Number(e.sets));
    const exercises=plan.exercises.slice();
    for(const e of exercises)count(e,Number(e.sets));
    const selected=new Set(exercises.map(e=>e.id)),families=new Set(exercises.map(e=>e.family));
    // Conservative defaults for optional work. These are not minimum targets or physiological limits.
    const limit=profile.goal==='muscle'?10:8;
    const maxExtras=plan.mode==='volume'&&profile.goal==='muscle'&&plan.availableMinutes>=120?2:1;
    let added=0;
    for(const id of extraAccessories[plan.lift]){
      if(added>=maxExtras)break;
      const candidate=rankedMatches(C.byId(id),C.exercises,context).find(e=>
        !families.has(e.family)&&!e.fatigueTags.includes('腰背承重')&&!accessoryIssue(e,plan,context,2,selected)&&
        e.primaryMuscles.every(m=>(exposure.get(m)||0)+2<=limit)&&
        context.recoveryRows.every(m=>!e.muscles.includes(m.id)||((m.days===null||m.days>=2)&&m.level==='ready')));
      if(!candidate)continue;
      const e=P.prescribe(candidate.id,profile,context.history,plan.mode,{
        sets:2,reps:candidate.isolation?12:10,rir:3,date:plan.date,calibrations:data.calibrations||[],
        machineId:profile.machineIds?.[candidate.id]||'default',fatigue:plan.readiness.fatigue
      });
      applyReadiness(e,plan.readiness.fatigue,plan.mode);
      e.rest=120;
      e.timeSupplement=true;
      e.selectionReason='可用时间充足且相关肌群近期组数较少，补充'+candidate.movementPattern+'。'+candidate.purpose+'。';
      e.doseReason=e.sets+' 组，每组 '+e.reps+' '+e.unit+'，预计还能做 '+e.rir+' 次。组间休息 '+e.rest+' 秒。';
      e.prescribedSets=Array.from({length:e.sets},(_,i)=>({index:i+1,weight:e.weight,reps:e.reps,rir:e.rir,rest:e.rest}));
      if(estimateDuration({...plan,exercises:[...exercises,e]}).max>plan.availableMinutes)continue;
      exercises.push(e);
      count(e,e.sets);
      selected.add(e.id);
      families.add(e.family);
      added++;
    }
    return added?timedPlan({...plan,exercises}):plan;
  }
  function prescription(data,lift,date=P.dateKey(),input,options={}){
    if(!C.lifts.some(l=>l.id===lift)||!P.validDate(date))throw Error('训练项目或日期无效');
    const requestedMode=options.mode||null;
    if(requestedMode&&!['volume','intensity','technique','recovery','deload','test','assessment'].includes(requestedMode))throw Error('训练日类型无效');
    const flags={viewDate:date,requestedMode,isToday:date===P.dateKey(),isSelectedDate:true,canStart:date===P.dateKey(),previewOnly:date!==P.dateKey()};
    if(P.validateProfile(data.profile))return {...P.makePlan({profile:data.profile,lift,date}),...flags,effectiveMode:'setup',adjustments:[],canStart:false,skipAllowed:false};
    const recorded=feedback(data,date);
    const history=actual(data,date),f=input||recorded||{fatigue:2,pain:false};
    const context=selectionContext(data,date,f,history,options.projected||[]),profile=effectiveProfile(data,date);
    const related=context.recoveryRows.filter(m=>C.lifts.find(l=>l.id===lift).muscles.includes(m.id));
    const limited=related.some(m=>m.days!==null&&m.days<2||m.days!==null&&m.days<3&&m.hard>=3||Number(f.soreness?.[m.id])>=2);
    const status=testStatus(data,lift,date,input),adjustments=[];
    const primary=primaryChoices[lift].find(id=>!C.equipmentReason(C.byId(id),profile));
    if(!primary){
      const reason='已选器械没有适合该项目的主导动作。'+C.equipmentReason(C.byId(lift),profile)+'。';
      return {...flags,lift,date,mode:'rest',label:labels.rest,effectiveMode:'rest',adjustments:[reason],skipAllowed:true,exercises:[],canStart:false,fatigue:S.fatigueInfo(f.fatigue),readiness:f,recovery:related,reason};
    }
    if(primary!==lift)adjustments.push('本次改为 '+C.byId(primary).name+' 为主的相关肌群训练，不等同于三大项专项练习，器械成绩不会更新三大项 PB。');
    const last=history.find(r=>r.lift===lift&&r.completed);
    let mode=requestedMode||options.suggestedMode||(last?.mode==='volume'?'intensity':'volume');
    const pb=profile.pb[lift];
    if(!requestedMode&&(profile.experience==='beginner'||!pb||P.daysBetween(date,pb.date)>180))mode='technique';
    if(!requestedMode&&status.request)mode=status.ready?(data.settings?.maxTesting?'test':'assessment'):'deload';
    if(mode==='test'&&(!data.settings?.maxTesting||!status.ready)){
      adjustments.push('暂不适合冲刺：'+(!data.settings?.maxTesting?'单次测试开关未开启。':status.reason)+' 改为次极限评估；恢复限制仍优先。');
      mode='assessment';
    }
    const established=history.filter(r=>r.lift===lift&&r.completed).length>=4;
    if((profile.experience==='beginner'&&!established||Number(profile.age)>=65)&&['intensity','assessment','test'].includes(mode)){
        adjustments.push(Number(profile.age)>=65?'65 岁及以上采用保守技术适应安排；这不是年龄换算力量的公式，进阶需结合个体评估。':'尚未建立至少四次稳定同项记录，先用技术日练习动作与余力判断。');mode='technique';
    }
    const latest=history.find(r=>r.lift===lift),highEffort=latest&&P.daysBetween(date,latest.date)<=7&&Number(latest.rpe)>=9;
    if(limited||Number(f.fatigue)>=4||highEffort){
      adjustments.push('已降级为恢复日：'+related.filter(m=>m.level==='reduce'||m.level==='rest').map(m=>m.name+'（'+m.reason+'）').join('；'));
      if(highEffort)adjustments.push('最近同项目主观强度达到 9–10，先减少负荷；这不替代逐组余力记录。');
      if(Number(f.fatigue)>=4)adjustments.push('当天疲劳为 '+f.fatigue+' 档，优先减少负荷与工作组。');
      mode='recovery';
    }
    if(f.pain||Number(f.fatigue)>=5){
      adjustments.push('疼痛、明显不适或疲劳 5 档，不生成负重建议。');
      return {...flags,lift,date,mode:'rest',label:labels.rest,effectiveMode:'rest',adjustments,skipAllowed:true,exercises:[],canStart:false,fatigue:S.fatigueInfo(f.fatigue),recovery:related,reason:adjustments.join(' ')};
    }
    if(primary!==lift&&['test','assessment'].includes(mode)){mode='volume';adjustments.push('当前不是三大项原动作，改为相关肌群容量训练，不进行极限测试。');}
    const muscle=profile.goal==='muscle',beginner=profile.experience==='beginner';
    const doses={volume:[beginner?2:3,lift==='deadlift'?5:muscle?8:6,3,180],intensity:[lift==='deadlift'?2:3,3,2,240],technique:[2,5,4,120],recovery:[2,5,5,120],deload:[2,lift==='deadlift'?5:6,4,180],assessment:[1,5,2,240],test:[1,1,1,testRest]};
    const normal=history.find(r=>r.lift===lift&&r.completed&&['volume','intensity'].includes(r.mode));
    if(mode==='deload')doses.deload[0]=Math.max(1,Math.ceil((normal?work(normal).filter(s=>s.exercise===lift).length:3)/2));
    if(primary!==lift&&mode==='intensity')doses.intensity=[2,6,3,180];
    if(Number(f.fatigue)===4)doses.recovery[0]=1;
    const [sets,reps,rir,rest]=doses[mode];
    let ids=accessories[lift][mode==='intensity'?'intensity':'volume'].slice();
    if(['recovery','technique'].includes(mode))ids=['deadbug'];
    if(mode==='test'||mode==='assessment')ids=[];
    if(mode==='deload')ids=ids.slice(0,2);
    if(beginner)ids=ids.slice(0,2);
    // Low-frequency cross-lift work replaces an accessory; it is not a diagnosed weakness.
    let supplement=null;
    const projected=options.projected||[];
    if(profile.days.length<=2&&mode==='volume'&&Number(f.fatigue)<=2&&!beginner){
      const candidate=lift==='bench'?'goblet':'dbbench',e=C.byId(candidate);
      const covered=history.filter(r=>P.daysBetween(date,r.date)<7).flatMap(work).some(s=>C.byId(s.exercise).primaryMuscles.some(m=>e.primaryMuscles.includes(m)))||projected.filter(p=>P.daysBetween(date,p.date)<7).some(p=>p.exercises.some(x=>x.primaryMuscles.some(m=>e.primaryMuscles.includes(m))));
      const available=context.recoveryRows.filter(m=>e.primaryMuscles.includes(m.id)).every(m=>!['reduce','rest'].includes(m.level));
      if(!covered&&available){supplement=candidate;ids=[...ids.slice(0,2),candidate];}
    }
    const occupied=new Set([primary]),slots=new Map(),accessoryCount=lightModes.includes(mode)?1:2;
    for(const id of ids){
      const source=C.byId(id),placement={lift,mode};
      const count=Number(f.fatigue)===3?Math.max(1,accessoryCount-1):accessoryCount;
      const issue=e=>accessoryIssue(e,placement,context,count,occupied);
      const candidate=rankedMatches(source,C.exercises,context).find(e=>!issue(e));
      if(!candidate){adjustments.push(source.name+' 的'+source.movementPattern+'训练本次省略（'+(issue(source)||'没有符合条件的备选')+'）。');continue;}
      occupied.add(candidate.id);
      slots.set(candidate.id,source);
      if(candidate.id!==id)adjustments.push(source.name+' → '+candidate.name+'。'+(issue(source)||'优先采用近期同设备训练的动作')+'。');
      if(supplement===id)adjustments.push('可训练日较少，安排 '+candidate.name+' 补足本周另一类动作。');
    }
    const exercises=[primary,...slots.keys()].map((id,index)=>{
      const e=C.byId(id),main=index===0;
      const count=main?sets:accessoryCount;
      const repeats=main?reps:e.unit==='秒'?20:e.group==='core'?8:e.isolation?12:10;
      const reserve=main?rir:Math.max(3,rir);
      const result=P.prescribe(id,profile,history,mode,{sets:count,reps:repeats,rir:reserve,main,date,calibrations:data.calibrations||[],machineId:profile.machineIds?.[id]||'default',fatigue:f.fatigue});
      result.rest=main?rest:e.group==='core'?90:120;
      result.selectionReason=main?(primary===lift?'直接练习'+C.lifts.find(l=>l.id===lift).name+'专项动作，保留可比较的同动作记录。':'按已选器械训练相关肌群；'+e.purpose+'。这不是三大项等价替代。'):e.purpose+'；'+(lift==='deadlift'?'重硬拉后避免重复高腰背负担。':'补充主项需要的训练量，不根据模板猜测个人弱项。');
      if(slots.get(id)?.id!==id&&slots.has(id))result.selectionReason='本日'+slots.get(id).movementPattern+'辅助位选择'+e.name+'（'+e.movementPattern+'）。'+e.purpose+'。';
      if(supplement&&slots.get(id)?.id===supplement)result.selectionReason='补足本周训练：可训练日较少，近期没有对应动作模式的实际训练。';
      applyReadiness(result,f.fatigue,mode);
      if(mode==='test'){
        const pb=S.estimatePB(profile.pb[lift]?.weight,profile.pb[lift]?.reps);
        if(pb){result.weight=S.roundLoad(pb.low*.9,Number(profile.increment));result.loadSource='近期同项能力约 90% 的保守首试；后续逐次确认，不预排极限。';result.calibrationRequired=false;}
      }
      result.doseReason=labels[mode]+'：'+result.sets+' 组，每组 '+result.reps+' '+e.unit+'，'+(e.unit==='秒'?'以呼吸和姿势稳定为停止标准。':'预计还能做 '+result.rir+' 次。')+' 休息 '+result.rest+' 秒。'+(Number(f.fatigue)===3?' 已计入当天中等疲劳的降量调整。':'');
      result.prescribedSets=Array.from({length:result.sets},(_,i)=>({index:i+1,weight:result.weight,reps:result.reps,rir:result.rir,rest:result.rest}));
      return result;
    });
    const main=exercises[0],warmupSets=main.weight>0?[{weight:S.roundLoad(main.weight*.4,Number(profile.increment)),reps:5},{weight:S.roundLoad(main.weight*.65,Number(profile.increment)),reps:3},{weight:S.roundLoad(main.weight*.8,Number(profile.increment)),reps:1}].filter(s=>s.weight>0&&s.weight<main.weight):[];
    const plan=timedPlan({...flags,lift,date,primaryExerciseId:primary,specialist:primary===lift,mode,label:labels[mode],researchContext:{schema:1,date,plannerVersion:Release?.version||null,build:Release?.build||null,profile:{age:profile.age,weight:profile.weight,experience:profile.experience,goal:profile.goal}},readiness:JSON.parse(JSON.stringify(f)),hasReadiness:!!recorded,effectiveMode:mode,adjustments,skipAllowed:['recovery','deload'].includes(mode),exercises,fatigue:S.fatigueInfo(f.fatigue),recovery:related,testStatus:status,planId:['test','assessment'].includes(mode)&&status.request?status.request.id:date+':'+lift,
      reason:'按当天恢复状态和训练目标安排动作。优先采用同动作、同器械记录，新动作给出轻负荷参考。 '+(status.request?status.reason:'未来建议不计实际负荷。'),
      warmup:warmupGuidance(mode),warmupSets,rpe:mode==='test'?'逐次确认':String(10-main.rir),trainingMax:main.capacity,scienceNote:'组次、间隔与试重阈值是可校准的产品规则，不保证个人最优效果。'},data.settings?.timeByDate?.[date]||0,true);
    return addTimeAccessories(data,plan,context,profile,projected);
  }
  function rolling(data,start=P.dateKey()){
    if(P.validateProfile(data.profile))return [];
    const result=[],history=actual(data,start),virtual=[];
    const consumed=new Set(history.filter(r=>r.mode!=='free').map(r=>r.planId).filter(Boolean));
    for(let i=0;i<14;i++){
      const date=add(start,i),events=(data.events||[]).filter(e=>e.date===date&&!consumed.has(e.id));
      const completed=history.filter(r=>r.date===date&&r.mode!=='free');
      if(completed.length){result.push({date,mode:'completed',label:'已记录',records:completed,exercises:[],reason:'只统计实际完成组'});continue;}
      if(events.some(e=>e.kind==='skip'||e.kind==='defer')){result.push({date,mode:'rest',label:events.some(e=>e.kind==='defer')?'已延期':'已跳过',exercises:[],reason:'不计实际训练量；后续按实际记录重算'});continue;}
      const forced=(data.events||[]).find(e=>e.kind==='defer'&&e.to===date&&!consumed.has(e.id));
      if(!forced&&!data.profile.days.includes(new Date(date+'T12:00:00').getDay())){result.push({date,mode:'rest',label:'休息日',exercises:[],reason:'非偏好训练日，仍可自由选择项目'});continue;}
      const candidates=C.lifts.map((l,index)=>{
        const recent=[...virtual,...history].filter(r=>r.lift===l.id).sort((a,b)=>b.date.localeCompare(a.date));
        const last=recent[0],gap=last?P.daysBetween(date,last.date):99;
        const lower=l.id!=='bench'?[...virtual,...history].find(r=>(['squat','deadlift'].includes(r.lift)||r.exercises?.some(e=>e.group==='squat'||e.group==='hinge'))&&P.daysBetween(date,r.date)<2):null;
        const upper=l.id==='bench'?virtual.find(r=>P.daysBetween(date,r.date)<2&&r.exercises?.some(e=>e.primaryMuscles.includes('chest'))):null;
        const count=[...virtual,...history].filter(r=>r.lift===l.id&&P.daysBetween(date,r.date)<14).length;
        return {...l,index,gap,count,blocked:gap<2||!!lower||!!upper};
      }).sort((a,b)=>Number(a.blocked)-Number(b.blocked)||a.count-b.count||b.gap-a.gap||a.index-b.index);
      const chosen=forced?candidates.find(l=>l.id===forced.lift):candidates[0];
      if(chosen.blocked&&!forced){result.push({date,mode:'rest',label:'恢复间隔',exercises:[],reason:'预计相关负荷密集，不把漏练补成连续大重量'});continue;}
      const f=i===0?feedback(data,date):{fatigue:2,pain:false};
      const last=[...virtual,...history].find(r=>r.lift===chosen.id);
      const mode=chosen.blocked?'recovery':last?.mode==='volume'?'intensity':'volume';
      const plan=prescription(data,chosen.id,date,f,{suggestedMode:mode,projected:virtual});
      if(i>0&&plan.testStatus?.request&&P.daysBetween(date,plan.testStatus.request.date)>=7&&plan.testStatus.eligible&&plan.mode==='deload'){
        plan.label=data.settings.maxTesting?'PB 测试候选':'次极限评估候选';plan.reason+=' 仅候选窗口：必须实际完成减量并通过当天检查，否则继续延期。';
      }
      if(forced)plan.planId=forced.id;
      if(i>0)plan.reason+=' 预计恢复正常，未假设力量增长。';
      result.push(plan);if(plan.exercises.length)virtual.unshift({date,lift:chosen.id,mode:plan.mode,exercises:plan.exercises});
    }
    return result;
  }
  function frozenPlan(s){
 const exercises=[...new Set(s.sets.map(r=>r.exercise))].map(id=>{
  const rows=s.sets.filter(r=>r.exercise===id),r=rows[0],e=C.byId(id);
  return {...e,main:id===(s.primaryExerciseId||s.lift),sets:rows.length,reps:r.targetReps||r.reps,weight:r.targetWeight??null,starter:r.starter,rir:r.targetRir,rest:r.rest,calibrationRequired:r.targetWeight==null,loadSource:r.loadSource,selectionReason:r.selectionReason,doseReason:r.doseReason,prescribedSets:rows.map(x=>({weight:x.targetWeight,reps:x.targetReps,rir:x.targetRir}))};
 });
 return timedPlan({warmup:warmupGuidance(s.mode),warmupSets:s.warmupSets,availableMinutes:s.availableMinutes,timeTrimmed:s.timeTrimmed,hasReadiness:!!s.readiness,stopTest:s.stopTest,lift:s.lift,date:s.date,mode:s.mode,label:labels[s.mode],exercises,canStart:false,skipAllowed:false,requestedMode:s.requestedMode,adjustments:s.adjustments||[],fatigue:S.fatigueInfo(s.readiness?.fatigue||2),rpe:s.rpe,reason:'进行中训练的原定目标。实际填写的重量、次数和完成状态保留在当前训练中。'});
}
  function recordSummary(record){
    const rows=work(record),duration=record.elapsedSeconds;
    const summary={id:record.id,date:record.date,lift:record.lift,mode:record.mode,
      name:P.recordName(record),label:P.modes[record.mode],completed:record.completed,
      sessionCompleted:!!record.sessionCompleted,rpe:record.rpe,count:rows.length,
      exercises:new Set(rows.map(s=>s.exercise)).size,attempts:record.sets.filter(s=>s.done).length};
    if(!record.retrospective&&!['free','manual'].includes(record.mode)&&Number.isInteger(duration)&&duration>=0&&duration<86400){
      summary.duration=duration<60?'不足 1 分钟':Math.floor(duration/60)+' 分钟';
    }
    if(record.mode==='free'){
      const first=rows[0];
      if(first)summary.dose=first.unit==='秒'?rows.reduce((sum,row)=>sum+Number(row.reps),0)+' 秒':
        rows.reduce((sum,row)=>sum+Number(row.reps),0)+' '+first.unit;
    }
    return summary;
  }
  function journal(history,{period='month',anchor=P.dateKey(),filter='all',day='',limit=30}={}){
    const today=P.dateKey(),month=period==='month',week=period==='week';
    if(!P.validDate(anchor)||anchor<'1000-01-01'||anchor>today)anchor=today;
    const first=new Date(anchor+'T12:00:00');
    const monday=(first.getDay()+6)%7;
    let start='',end=today,prev='',next='',label='全部记录';
    if(month){
      start=anchor.slice(0,7)+'-01';
      first.setDate(1);
      first.setMonth(first.getMonth()+1);
      next=P.dateKey(first);end=add(next,-1);prev=add(start,-1);
      label=start.slice(0,4)+' 年 '+Number(start.slice(5,7))+' 月';
    }else if(week){
      start=add(anchor,-monday);end=add(start,6);prev=add(start,-7);next=add(start,7);
      label=start.slice(5)+' 至 '+end.slice(5);
      if(start.slice(0,4)!==today.slice(0,4)||end.slice(0,4)!==today.slice(0,4))label=start+' 至 '+end;
    }
    const records=history.filter(r=>r.date>=start&&r.date<=end&&r.date<=today&&(filter==='all'||filter===r.lift))
      .sort((a,b)=>b.date.localeCompare(a.date));
    const days=new Map(),exercises=new Set();
    let workSets=0;
    for(const record of records){
      const rows=work(record);
      days.set(record.date,(days.get(record.date)||0)+rows.length);
      workSets+=rows.length;
      for(const row of rows)exercises.add(row.exercise);
    }
    const dates=[];
    if(month||week){
      const offset=(new Date(start+'T12:00:00').getDay()+6)%7;
      for(let i=0;i<offset;i++)dates.push({key:'space'+i});
      for(let date=start;date<=end;date=add(date,1)){
        const count=days.get(date);
        dates.push({key:date,date,number:Number(date.slice(-2)),count:count||0,
          logged:days.has(date),today:date===today,future:date>today});
      }
    }
    const selected=days.has(day)?day:'';
    const visible=selected?records.filter(r=>r.date===selected):records;
    return {period,label,prev:prev>='1000-01-01'?prev:'',next:next<=today?next:'',dates,selected,workSets,
      days:days.size,exerciseCount:exercises.size,recordCount:records.length,
      entries:visible.slice(0,limit).map(recordSummary),more:Math.max(0,visible.length-limit)};
  }
  function changeRest(session,seconds,now=Date.now()){
    if(!Number.isFinite(session?.deadline)||session.deadline<=now||![-15,15].includes(seconds))throw Error('本次休息已经结束');
    const deadline=session.deadline+seconds*1000;
    return {...session,deadline:deadline<=now?0:deadline};
  }
  function overview(data,date=P.dateKey()){
    const history=actual(data,date),schedule=rolling(data,date);
    const trends=C.lifts.map(l=>({...l,weeks:Array.from({length:8},(_,i)=>{
      const end=add(date,-(7-i)*7),start=add(end,-6);const rows=history.filter(r=>r.date>=start&&r.date<=end).flatMap(work).filter(s=>s.exercise===l.id);
      return {start,end,sets:rows.length,volume:rows.reduce((n,s)=>n+Number(s.weight)*Number(s.reps),0)};
    }),count:new Set(history.filter(r=>P.daysBetween(date,r.date)<28&&work(r).some(s=>s.exercise===l.id)).map(r=>r.date)).size}));
    return {schedule,trends,achievements:achievements(data,date),recovery:recovery(data,date),recent:history.slice(0,5),next:schedule.find(p=>p.exercises.length)||null};
  }
  function applyReadiness(e,value,mode){
    const f=S.fatigueInfo(value);
    if(value>=5)return e;
    if(!['recovery','deload'].includes(mode)&&[2,3].includes(Number(value))){
      if(e.weight!==null&&e.weight>0){
        const lighter=e.loadConvention==='assistance'?e.weight+e.increment:S.roundLoad(e.weight*f.load,e.increment);
        if(lighter>0)e.weight=lighter;
        else if(Number(value)===3){
          e.weight=null;e.calibrationRequired=e.calibration=true;e.starter=null;
          e.loadSource+='。减量后不足一档，请选更轻的器械或换动作。';
        }
      }
      e.sets=Math.max(1,e.sets+f.sets);e.rir=e.unit==='秒'?null:Math.min(5,(e.rir||3)+f.rir);
      e.loadSource=e.loadSource.replace(/。$/,'')+'；疲劳 '+value+' 档保守调整（产品规则，需热身核对）';e.source=e.loadSource;
    }
    return e;
  }
  function choiceContext(data,plan,replaceId,liveSets){
    const old=replaceId?plan.exercises.find(x=>x.id===replaceId):null;
    const count=Number(old?.sets)||(lightModes.includes(plan.mode)?1:2);
    const readiness=plan.readiness||{fatigue:2,pain:false};
    const context=selectionContext(data,plan.date,readiness,undefined,[],liveSets,plan.activeSessionId);
    const selected=new Set(plan.exercises.map(e=>e.id));
    const limit=lightModes.includes(plan.mode)?4:data.profile?.experience==='beginner'?14:24;
    let blocked='';
    if(replaceId&&(!old||old.main))blocked='不能替换主导动作';
    else if(!data.profile||['rest','setup','test','assessment'].includes(plan.mode)||readiness.pain||readiness.fatigue>=5)blocked='当前训练不添加或替换负重动作';
    else if(!old&&(plan.exercises.length>=8||plan.exercises.reduce((n,x)=>n+Number(x.sets),0)+count>limit))blocked='本日已达到保守训练量上限，不再加组';
    return {old,count,context,issue:e=>blocked||accessoryIssue(e,plan,context,count,selected)};
  }
  function replacementReason(original,next){
    if(comparableRole(original,next))return original.family===next.family?'同为'+next.movementPattern+'，保留该辅助位的训练用途。':original.movementPattern+'改为'+next.movementPattern+'，继续训练躯干稳定。';
    const muscles=next.primaryMuscles.map(id=>C.muscles.find(m=>m.id===id).name).join('、');
    return '训练重点由'+original.movementPattern+'改为'+next.movementPattern+'，主要训练'+muscles+'。';
  }
  function chooseExercise(data,plan,id,replaceId,liveSets=[]){
    const e=C.byId(id);
    if(!e)throw Error('未知动作');
    const {old,count,context,issue}=choiceContext(data,plan,replaceId,liveSets);
    const problem=issue(e);
    if(problem)throw Error(problem);
    const light=lightModes.includes(plan.mode);
    const technical=['front-squat','pause-squat','tempo-squat','pause-bench','close-bench','sumo','trap-bar-deadlift','smith-rdl'].includes(id);
    const reps=e.unit==='秒'?20:technical?5:e.group==='core'?8:e.isolation?12:10;
    const rir=light?5:Math.max(old?.rir??3,technical?4:3);
    const result=P.prescribe(id,effectiveProfile(data,plan.date),context.history,plan.mode,{
      sets:count,reps,rir,date:plan.date,calibrations:data.calibrations||[],machineId:data.profile.machineIds?.[id]||'default',fatigue:context.readiness.fatigue
    });
    const safeCount=result.sets;
    applyReadiness(result,context.readiness.fatigue,plan.mode);
    // The old slot has already had its set count adjusted for today's fatigue.
    if(old)result.sets=safeCount;
    result.rest=technical?180:e.group==='core'?90:120;
    result.selectionReason=old?'替换'+old.name+'。'+replacementReason(old,e):'补充'+e.movementPattern+'训练。'+e.purpose+'。';
    result.doseReason=result.sets+' 组 × '+result.reps+' '+e.unit+'，'+(result.rir===null?'以姿势稳定为准':'预计还能做 '+result.rir+' 次')+'，休息 '+result.rest+' 秒。';
    result.prescribedSets=Array.from({length:result.sets},(_,i)=>({index:i+1,weight:result.weight,reps:result.reps,rir:result.rir,rest:result.rest}));
    return result;
  }
  function exerciseOptions(data,plan,{muscle,equipment,query='',replaceId,recommended=false,liveSets=[]}={}){
    const {old,context,issue}=choiceContext(data,plan,replaceId,liveSets);
    let matches=C.searchExercises({muscle,equipment,query}).filter(e=>e.id!==replaceId);
    if(recommended&&old)matches=rankedMatches(old,matches,context).filter(e=>!issue(e)).slice(0,3);
    return matches.map(e=>({...e,disabledReason:issue(e),matchReason:old?replacementReason(old,e):''}));
  }
  function replaceExercise(data,plan,originalId,replacementId){
    if(!originalId)throw Error('请选择要替换的动作');
    return chooseExercise(data,plan,replacementId,originalId);
  }
  function replacementOptions(data,plan,id){
    return exerciseOptions(data,plan,{replaceId:id,recommended:true}).filter(e=>!e.disabledReason);
  }
  function pendingWork(row){return !row.done&&!row.skipped&&!row.warmup&&!row.calibration;}
  function activeChoice(data,s,id){
    if(!s||s.date!==P.dateKey()||s.retrospective)throw Error('请在实际训练日期操作当前训练');
    if(['test','assessment'].includes(s.mode)||id===(s.primaryExerciseId||s.lift))throw Error('只能替换普通训练的辅助组');
    const pending=s.sets.filter(row=>row.exercise===id&&pendingWork(row));
    if(!pending.length)throw Error('该动作没有待替换的组');
    const assessed=s.readiness||{},updated=feedback(data,s.date)||{};
    const fatigue=Math.max(Number(assessed.fatigue||2),Number(updated.fatigue||1));
    const soreness=Object.fromEntries(C.muscles.map(m=>[m.id,Math.max(assessed.soreness?.[m.id]||0,updated.soreness?.[m.id]||0)]));
    const plan=frozenPlan(s);
    plan.activeSessionId=s.id;
    plan.readiness={fatigue,pain:!!(assessed.pain||updated.pain),soreness};
    if(fatigue===4)plan.mode='recovery';
    plan.exercises.find(e=>e.id===id).sets=fatigue===4?1:pending.length;
    const hasInput=pending.some(r=>r.entryMode==='manual'||r.calibrationId||r.rir!=null||r.reps!==r.targetReps||r.weight!==(r.targetWeight??''));
    return {pending,plan,hasInput};
  }
  function swapPending(data,s,id,nextId,confirmed=false){
    const {pending,plan,hasInput}=activeChoice(data,s,id);
    if(hasInput&&!confirmed)throw Error('请确认替换已填写的待完成组');
    const chosen=chooseExercise(data,plan,nextId,id,s.sets);
    const replaced=new Set(pending.slice(0,chosen.sets));
    const removedForRecovery=new Set(pending.slice(chosen.sets));
    const last=lastMatchingIndex(s.sets,row=>row.exercise===id);
    const replacement=P.workSets(chosen).map(row=>({...row,quality:true,success:true,replacesExerciseId:id}));
    const sets=s.sets.flatMap((row,i)=>{
      const retained=replaced.has(row)?[]:removedForRecovery.has(row)?[{...row,skipped:true,skipReason:'换动作后根据恢复情况减量'}]:[row];
      return i===last?[...retained,...replacement]:retained;
    });
    const exerciseBackups={...s.exerciseBackups};
    delete exerciseBackups[id];
    return {...s,sets,exerciseBackups};
  }
  function session(plan){
    if(!plan.canStart||plan.previewOnly)throw Error('未来或过去日期只能查看建议，请在实际训练日期重新评估');
    const s=P.createSession(plan);
    s.startedAt=Date.now();
    const exerciseBackups=Object.fromEntries(Object.entries(plan.exerciseBackups||{}).filter(([id,next])=>
      plan.exercises.some(e=>e.id===id&&!e.main)&&C.byId(next)&&!plan.exercises.some(e=>e.id===next)));
    return {...s,warmupSets:plan.warmupSets,availableMinutes:plan.availableMinutes,timeTrimmed:plan.timeTrimmed,primaryExerciseId:plan.primaryExerciseId||plan.lift,specialist:plan.specialist!==false,planId:plan.planId,requestedMode:plan.requestedMode,effectiveMode:plan.effectiveMode||plan.mode,adjustments:plan.adjustments||[],readiness:plan.readiness||{fatigue:plan.fatigue.value,pain:false},exerciseBackups,sets:s.sets.map(row=>({...row,quality:true,success:true,pbAttempt:plan.mode==='test'}))};
  }
  function nextAttempt(s,profile){
    if(s.mode!=='test'||!s.protectionConfirmed)throw Error('请先确认保护条件');
    const rows=s.sets.filter(r=>r.exercise===s.lift),last=rows[rows.length-1];
    if(rows.length>=maxTestAttempts||!last.done||last.success===false||last.quality===false||last.rir==null||last.rir<1||s.stopTest)throw Error('测试已结束或条件不足，不再加重');
    const step=Number(profile.increment);if(step/last.weight>.05)throw Error('器械档位过大，停止加重');
    return {...s,sets:[...s.sets,{...last,key:s.lift+'-'+rows.length,index:rows.length+1,weight:Number(last.weight)+step,targetWeight:Number(last.weight)+step,done:false,rir:null}]};
  }
  const api={timeBudgets,timedPlan,manualPB,labels,add,feedback,recovery,achievements,testStatus,prescription,rolling,overview,recordSummary,journal,changeRest,session,nextAttempt,replaceExercise,replacementOptions,frozenPlan,chooseExercise,exerciseOptions,applyReadiness,pendingWork,activeChoice,swapPending};
  if(typeof module!=='undefined')module.exports=api;else globalThis.MuscleCoach=api;
})();
