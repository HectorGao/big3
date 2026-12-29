(function () {
  const C = typeof module !== 'undefined' ? require('./catalog') : globalThis.MuscleCatalog;
  const S = typeof module !== 'undefined' ? require('./science') : globalThis.MuscleScience;
  const modes = { setup:'完善资料', volume:'容量日', intensity:'强度日', recovery:'恢复日', technique:'技术日', deload:'减量日', test:'冲刺日', assessment:'次极限评估', manual:'补记训练', free:'自由记录', rest:'休息日' };
  const DAY = 86400000;
  const dateKey = (d = new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  function validDate(s) {
    if(typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d=new Date(s+'T12:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,10)===s;
  }
  const daysBetween = (a,b) => (Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/DAY;
  const numberIn = (v,min,max) => (typeof v==='number'||typeof v==='string') && String(v).trim()!=='' && Number.isFinite(Number(v)) && Number(v)>=min && Number(v)<=max;
  function validateProfile(p) {
    if(!p || !numberIn(p.age,18,100) || !Number.isInteger(Number(p.age))) return '首版适用于 18–100 岁健康成年人，请填写整数年龄。';
    if(!numberIn(p.weight,30,350)) return '请填写 30–350 kg 范围内的体重。';
    if(!['beginner','trained'].includes(p.experience)) return '请选择训练经验。';
    if(!['strength','muscle'].includes(p.goal)) return '请选择训练目标。';
    if(!Array.isArray(p.days)||!p.days.length||p.days.length>7||new Set(p.days).size!==p.days.length||p.days.some(d=>!Number.isInteger(d)||d<0||d>6)) return '请至少选择一个可训练日。';
    if(![0.5,1,1.25,2.5,5].includes(Number(p.increment))) return '请选择可用的总重量增量。';
    if(p.equipment!==undefined&&(!Array.isArray(p.equipment)||p.equipment.some(e=>!C.equipment.slice(1).includes(e))))return '器械选项无效。';
    if(p.equipmentDetails!==undefined&&(!Array.isArray(p.equipmentDetails)||new Set(p.equipmentDetails).size!==p.equipmentDetails.length||p.equipmentDetails.some(id=>!Object.prototype.hasOwnProperty.call(C.kit,id))))return '具体器械选项无效。';
    if(p.exerciseIncrements!==undefined&&(!p.exerciseIncrements||typeof p.exerciseIncrements!=='object'||Array.isArray(p.exerciseIncrements)||Object.entries(p.exerciseIncrements).some(([id,n])=>!C.byId(id)||!numberIn(n,0.25,50))))return '动作最小加重档位无效。';
    if(p.machineIds!==undefined&&(!p.machineIds||typeof p.machineIds!=='object'||Array.isArray(p.machineIds)||Object.entries(p.machineIds).some(([id,value])=>!C.byId(id)||typeof value!=='string'||!value.trim()||value.length>80)))return '器械标识无效。';
    if(!p.pb || typeof p.pb!=='object'||Array.isArray(p.pb)) return 'PB 数据格式不正确。';
    for(const [lift,pb] of Object.entries(p.pb)) {
      if(!C.lifts.some(l=>l.id===lift)) return '未知三大项。';
      if(!pb || !numberIn(pb.weight,1,600)||!numberIn(pb.reps,1,10)||!Number.isInteger(Number(pb.reps))) return 'PB 需填写 1–600 kg、1–10 次；没有 PB 请留空。';
      if(!validDate(pb.date)||pb.date>dateKey()) return 'PB 日期无效或晚于今天。';
    }
    return null;
  }
  function estimateMax(weight,reps) {
    if(!numberIn(weight,1,600)||!numberIn(reps,1,10)||!Number.isInteger(Number(reps))) throw new Error('PB 数值无效');
    return Number(reps)===1 ? Number(weight) : Math.round(Number(weight)*(1+Number(reps)/30)*10)/10;
  }
  function compatibleLoad(row,ex,machineId='default'){
    if(row.entryMode==='free'&&['machine-stack','assistance'].includes(ex.loadConvention)&&!row.machineId)return false;
    if(row.loadConvention)return row.loadConvention===ex.loadConvention&&(!['machine-stack','assistance'].includes(ex.loadConvention)||(row.machineId||'default')===machineId);
    // Legacy free-weight barbell values are unambiguous; other equipment needs confirmation.
    return ex.loadConvention==='barbell-total'||ex.loadConvention==='bodyweight';
  }
  function exerciseHistory(history,id,date,machineId='default',limit=5) {
    const ex=C.byId(id);
    if(!ex)return [];
    const matches=[];
    for(const record of history){
      if(record.date>date)continue;
      const sets=record.sets.filter(s=>s.exercise===id&&s.done&&!s.skipped&&!s.warmup&&!s.calibration&&
        !s.calibrationRequired&&(!s.unit||s.unit===ex.unit)&&compatibleLoad(s,ex,machineId));
      if(sets.length)matches.push({id:record.id,date:record.date,sets});
    }
    return matches.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit).map(({id,date,sets})=>{
      const weight=w=>Number(w)===0&&ex.loadConvention==='bodyweight'?'自重':Number(w)+' kg';
      const sameWeight=sets.every(s=>Number(s.weight)===Number(sets[0].weight));
      const reps=s=>s.reps+(s.success===false?'（失败）':s.quality===false?'（动作未合格）':'');
      const summary=sameWeight?weight(sets[0].weight)+' × '+sets.map(reps).join(' / ')+' '+ex.unit:
        sets.map(s=>weight(s.weight)+' × '+reps(s)+' '+ex.unit).join('，');
      const reserve=ex.unit!=='秒'&&sets.some(s=>s.rir!=null)?
        '实际余力 '+sets.map(s=>s.rir==null?'—':Number(s.rir)===5?'5+':s.rir).join(' / ')+' 次':'';
      return {id,date,summary,reserve};
    });
  }
  // Light starting references, never a capacity estimate or a completed set.
  // Ratios and caps are product defaults. See docs/prescription-evidence.md.
  function startingLoad(ex,profile,mode,fatigue=2){
    if(!ex||ex.loadConvention==='bodyweight'||!numberIn(profile?.weight,30,350)||
       ['test','assessment','rest','manual'].includes(mode)||Number(fatigue)>=5)return null;
    const mass=Number(profile.weight),novice=profile.experience==='beginner'||Number(profile.age)>=65;
    const light=['recovery','deload','technique'].includes(mode)||Number(fatigue)>=3;
    const step=Number(profile.exerciseIncrements?.[ex.id]??(ex.equipment==='哑铃' ? .5 : profile.increment??2.5));
    if(!numberIn(step,.25,50))return null;
    if(ex.loadConvention==='assistance'){
      // Higher counterweight makes these movements easier.
      const ratio=.7+(novice ? .1 : 0)+(light ? .1 : 0);
      const weight=Number((Math.ceil((mass*ratio-1e-8)/step)*step).toFixed(2));
      if(weight>=mass)return null;
      return {weight,tip:'助力越大越轻松，按这台器械的标重调整。',source:'按体重和器械档位给出助力参考，实际助力取决于设备。'};
    }
    const bar=ex.loadConvention==='barbell-total',dumbbell=ex.equipment==='哑铃';
    let ratio,cap,tip;
    if(bar){
      [ratio,cap]=['deadlift','sumo','trap-bar-deadlift'].includes(ex.id)?[.2,15]:ex.group==='push'?[.1,10]:[.15,10];
      tip='总重包含杠铃杆。可用轻型练习杆，杆太重就换动作。';
    }else if(dumbbell){
      [ratio,cap]=ex.isolation?[.025,2]:ex.measurement.perSide?[.04,4]:ex.id==='goblet'?[.08,6]:[.06,5];
      tip=ex.loadConvention==='per-hand'?'按每只哑铃记录，动作不稳时减重。':'按一只哑铃的重量记录。';
    }else{
      [ratio,cap]=['legpress','hack-squat','belt-squat'].includes(ex.id)?[.2,15]:
        ex.equipment==='绳索'||ex.isolation||ex.measurement.perSide?[.06,5]:[.12,10];
      tip='按本机标重记录，档位不合适时用更轻的一档。';
    }
    const raw=Math.min(mass*ratio,cap)*(novice ? .75 : 1)*(light ? .7 : 1);
    // A large configured step is not proof that the user can lift that much.
    let weight=Number(S.roundLoad(raw,step).toFixed(2));
    if(weight<=0){
      weight=Number((S.roundLoad(raw,.5)||S.roundLoad(raw,.25)).toFixed(2));
      if(weight<=0)return null;
      tip='参考值低于常用档位，若无合适的轻器械可换动作。';
    }
    return {weight,tip,source:'按动作、体重、经验和器械档位给出的轻负荷参考。'+tip};
  }
  function prescribe(id,profile,history,mode,{sets=2,reps=10,rir=3,main=false,date=dateKey(),calibrations=[],machineId='default',fatigue=2}={}) {
    const ex=C.byId(id);if(!ex)throw Error('未知动作');
    const increment=Number(profile.exerciseIncrements?.[id]||(ex.equipment==='哑铃'?0.5:profile.increment));
    const effort=mode==='recovery'?5:mode==='technique'||mode==='deload'?Math.max(4,rir):rir;
    const bodyweight=ex.loadConvention==='bodyweight',assistance=ex.loadConvention==='assistance';
    const eligibleRows=r=>r.sets.filter(s=>s.exercise===id&&s.done&&!s.warmup&&!s.calibration&&s.success!==false&&s.quality!==false&&compatibleLoad(s,ex,machineId));
    const prior=history.filter((r,i)=>history.findIndex(x=>x.id===r.id)===i&&r.date<=date&&daysBetween(date,r.date)<=90&&eligibleRows(r).length).sort((a,b)=>b.date.localeCompare(a.date));
    const rows=prior[0]?eligibleRows(prior[0]):[];
    const trials=calibrations.filter(t=>t.exercise===id&&t.accepted&&t.quality&&t.date<=date&&daysBetween(date,t.date)<=60&&compatibleLoad(t,ex,machineId)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
    const latestAttempt=history.filter(r=>r.date<=date&&daysBetween(date,r.date)<=7&&r.sets.some(s=>s.exercise===id&&s.done&&compatibleLoad(s,ex,machineId))).sort((a,b)=>b.date.localeCompare(a.date))[0];
    const failedAttempt=latestAttempt?.sets.some(s=>s.exercise===id&&s.done&&(s.success===false||s.quality===false));
    let capacity=null,weight=bodyweight?0:null,source=bodyweight?'自重动作：以姿势、幅度和难度控制，不自动加公斤数':'缺少可比记录，按实际可控重量填写。';
    const pb=profile.pb[id],estimate=pb&&daysBetween(date,pb.date)>=0&&daysBetween(date,pb.date)<=180?S.estimatePB(pb.weight,pb.reps):null;
    let recent=trials[0]&&(!prior[0]||trials[0].date>=prior[0].date)?trials[0]:rows[0];
    if(main&&recent&&estimate&&Number(recent.weight)>estimate.high*1.2){recent=null;source='异常高成绩需核实；暂不提高处方';}
    if(!bodyweight){
      if(recent){
        const reserveKnown=numberIn(recent.rir,0,5),sameReps=Number(recent.reps)===reps;
        if(sameReps){weight=Number(recent.weight);source='同动作实际记录 '+(recent.date||prior[0]?.date)+'；按当前器械标重';}
        if(!assistance&&reserveKnown&&Number(recent.reps)<=10&&Number(recent.reps)+Number(recent.rir)<=12&&Number(recent.weight)>0){
          capacity=Number(recent.weight)*(1+(Number(recent.reps)+Number(recent.rir))/30);
          if(!sameReps&&reps+effort<=12&&reps<=10){weight=S.loadForReps(capacity,reps,effort,increment);source='同动作实际组与余力估算；热身后确认';}
        }
        // Missing RIR in a recent set must not hide a valid, same-lift PB.
        if(!sameReps&&weight===null){
          if(estimate&&reps<=10&&reps+effort<=15){
            capacity=S.trainingMax(profile,estimate);weight=S.loadForReps(capacity,reps,effort,increment);
            source='近期同动作组缺少可靠的次数换算依据；采用 '+pb.date+' 同主项 PB/e1RM 的保守训练基准，热身后确认';
          }else source='目标次数变化，请按实际可控重量填写。';
        }
        const stable=prior.length>=2&&prior.slice(0,2).every(r=>{
          const done=eligibleRows(r),target=done[0]?.targetSetCount;
          return Number.isInteger(target)&&target>0&&done.length>=target&&done.every(s=>s.quality===true&&s.targetSetCount===target&&numberIn(s.rir,3,5)&&Number(s.reps)>=Number(s.targetReps)&&Number(s.targetReps)===reps);
        });
        if(weight!==null&&stable&&!failedAttempt&&!['recovery','technique','deload','test','assessment'].includes(mode)&&!trials.some(t=>t===recent)){
          if(weight>0&&increment/weight<=0.05){weight=Math.max(0,weight+(assistance?-increment:increment));source+='；连续两次达标，调整一档';}
          else {reps=Math.min(reps+1,15);source+='；器械档位超过 5%，先增加一次';}
        }
        if(weight!==null&&rows.some(s=>s.rir!=null&&Number(s.rir)<=1||s.targetReps&&Number(s.reps)<Number(s.targetReps))){
          weight=assistance?weight+increment:S.roundLoad(weight*.95,increment);sets=Math.max(1,sets-1);source+='；近期未达标，减量';
        }
      }else if(estimate){
        capacity=S.trainingMax(profile,estimate);weight=S.loadForReps(capacity,reps,effort,increment);source='同主项 PB/e1RM → 保守训练基准';
      }
      if(failedAttempt&&weight!==null){
        weight=assistance?weight+increment:S.roundLoad(weight*.9,increment);sets=Math.max(1,sets-1);source+='；最近出现失败或动作失控，降量并重新确认';
      }
      if(weight!==null&&['recovery','technique','deload'].includes(mode)){
        if(assistance)weight+=increment;
        else weight=S.roundLoad(capacity?Math.min(weight,capacity*(mode==='recovery'?.5:mode==='deload'?.65:.55)):weight*(mode==='recovery'?.6:.75),increment);
        source+='；低负荷日';
      }
    }
    if(weight===0&&!bodyweight&&!assistance&&(Number(recent?.weight)>0||estimate)){
      weight=null;source+='。减量后不足一档，请按可控的轻负荷填写或换动作。';
    }
    const calibrationRequired=weight===null;
    const starter=calibrationRequired&&!failedAttempt&&!recent&&!estimate?startingLoad(ex,profile,mode,fatigue):null;
    if(starter)source=starter.source;
    return {...ex,sets,reps,weight,starter,capacity:capacity?Math.round(capacity*10)/10:null,rir:ex.measurement.kind==='duration'?null:effort,source,loadSource:source,calibration:calibrationRequired,calibrationRequired,machineId,increment,rest:main?mode==='intensity'?240:180:ex.isolation?90:120,main};
  }
  const freeSetLimit=20;
  function recentExercises(history,date=dateKey()) {
    const items=[],seen=new Set();
    const recent=history.filter(r=>r.date<=date).sort((a,b)=>b.date.localeCompare(a.date));
    for(const record of recent){
      for(let i=record.sets.length-1;i>=0;i--){
        const row=record.sets[i],exercise=C.byId(row.exercise);
        if(!row.done||row.skipped||row.warmup||row.calibration||row.quality===false||row.success===false||!exercise)continue;
        const machine=['machine-stack','assistance'].includes(exercise.loadConvention);
        const machineId=machine&&row.machineId&&row.machineId!=='default'?row.machineId:'';
        const key=JSON.stringify([exercise.id,machineId]);
        if(seen.has(key))continue;
        seen.add(key);
        const comparable=(!machine||machineId)&&compatibleLoad(row,exercise,machineId)&&(!row.unit||row.unit===exercise.unit);
        items.push({id:exercise.id,name:exercise.name,machineId,date:record.date,
          weight:comparable?Number(row.weight):'',reps:comparable?Number(row.reps):'',
          dose:comparable?actualSetText(row):''});
        if(items.length===4)return items;
      }
    }
    return items;
  }
  function recordName(record) {
    return record.mode==='free'?C.byId(record.sets[0].exercise).name:C.lifts.find(l=>l.id===record.lift).name;
  }
  function validateRecord(r) {
    if(!r||typeof r.id!=='string'||!r.id||r.id.length>100||!validDate(r.date)||r.date>dateKey())return '训练记录标识或日期无效。';
    const free=r.mode==='free';
    if(free){
      if(r.lift!=='free'||r.completed!==false||r.rpe!==null||r.planId)return '自由记录不能归入专项周期或附加计划强度。';
    }else{
      if(!C.lifts.some(l=>l.id===r.lift))return '训练项目无效。';
      if(!['volume','intensity','recovery','technique','deload','test','assessment','manual'].includes(r.mode)||typeof r.completed!=='boolean'||!numberIn(r.rpe,1,10))return '训练类型或用力程度无效。';
    }
    if(!Array.isArray(r.sets)||!r.sets.length||r.sets.length>100||!r.sets.some(s=>s?.done))return '至少需要一组实际完成记录。';
    for(const s of r.sets) if(!s||!C.byId(s.exercise)||typeof s.done!=='boolean'||!numberIn(s.weight,0,600)||!numberIn(s.reps,1,300)||!Number.isInteger(Number(s.reps))||s.targetReps!==undefined&&(!numberIn(s.targetReps,1,300)||!Number.isInteger(Number(s.targetReps)))) return '每组需填写有效重量和次数。';
    if(free){
      const first=r.sets[0],exercise=C.byId(first.exercise);
      if(r.sets.length>freeSetLimit)return '一次最多记录 '+freeSetLimit+' 组。';
      for(const row of r.sets){
        if(!row.done||row.warmup||row.calibration||row.pbAttempt||row.rir!=null||row.entryMode!=='free')return '自由记录只能保存实际完成组。';
        if(row.exercise!==first.exercise||row.machineId!==first.machineId)return '一次只记录同一个动作和同一台器械。';
        if(row.loadConvention!==exercise.loadConvention||row.unit!==exercise.unit||row.weightUnit!==exercise.weightUnit)return '自由记录应保留动作原有的计量单位。';
        if(exercise.loadConvention==='bodyweight'&&Number(row.weight)!==0)return '自重动作请记为 0 kg。';
        if(row.machineId!=null&&(typeof row.machineId!=='string'||!row.machineId.trim()||row.machineId.length>80))return '器械名称应为 1–80 个字符。';
      }
    }
    if(r.sets.some(s=>s.done&&s.calibrationRequired))return '请填写实际完成的重量和次数。';
    if(r.sets.some(s=>s.done&&s.skipped))return '放弃的组不能计入已完成训练。';
    if(r.completed && !r.sets.some(s=>s.exercise===r.lift&&s.done)) return '完成主项后才能推进周期。';
    if(r.sets.some(s=>s.rir!==null&&s.rir!==undefined&&(!numberIn(s.rir,0,5)||!Number.isInteger(Number(s.rir)))))return '每组剩余次数需为 0–5 或留空。';
    if(r.sets.some(s=>s.capacity!==null&&s.capacity!==undefined&&!numberIn(s.capacity,0.1,1000)))return '训练基准无效。';
    if(r.completed && r.sets.some(s=>s.exercise===r.lift&&(!s.done || s.targetReps!==undefined&&Number(s.reps)<Number(s.targetReps)))) return '主项次数未达到目标，不能标记完成。';
    return null;
  }
  function makePlan({profile,history=[],lift='squat',date=dateKey(),readiness={},mode}){
    if(!C.lifts.some(l=>l.id===lift)||!validDate(date))throw Error('训练项目或日期无效');
    const reason=validateProfile(profile),fatigue=S.fatigueInfo(readiness.fatigue??2);
    if(reason)return {lift,date,mode:'setup',label:modes.setup,reason,exercises:[],warmup:[],fatigue,canStart:false,previewOnly:date!==dateKey()};
    const K=typeof module!=='undefined'?require('./coach'):globalThis.MuscleCoach;
    return K.prescription({profile,history,calibrations:[],feedback:[],events:[],settings:{maxTesting:false}},lift,date,{...readiness,fatigue:fatigue.value},{mode});
  }
  function planView(args){
    const today=makePlan(args);
    if(today.mode!=='rest')return {...today,blockedReason:''};
    for(let i=1;i<=21;i++){
      const d=new Date(today.date+'T12:00:00');d.setDate(d.getDate()+i);
      if(!args.profile.days.includes(d.getDay()))continue;
      const next=makePlan({...args,date:dateKey(d),readiness:{fatigue:2,pain:false}});
      if(next.exercises.length)return {...next,canStart:false,previewOnly:true,blockedReason:today.reason,fatigue:today.fatigue,reason:'预计 '+next.date+' 的参考计划，按恢复正常估算；必须在训练当天重新评估。'};
    }
    return {...today,canStart:false,previewOnly:false,blockedReason:today.reason};
  }
  function upcoming(profile,history=[],start=dateKey()) {
    if(validateProfile(profile)) return [];
    const latest=history.filter(r=>r.mode!=='free'&&!validateRecord(r)&&r.date<=start).sort((a,b)=>b.date.localeCompare(a.date))[0];
    let index=latest?(C.lifts.findIndex(l=>l.id===latest.lift)+1)%3:0;
    const result=[];
    for(let i=0;i<14;i++) {
      const d=new Date(start+'T12:00:00');d.setDate(d.getDate()+i);
      if(profile.days.includes(d.getDay())) {result.push({date:dateKey(d),lift:C.lifts[index].id,name:C.lifts[index].name});index=(index+1)%3;}
    }
    return result;
  }
  function setTargetText(row) {
    const hasWeight=numberIn(row.targetWeight,0,600),hasReps=numberIn(row.targetReps,1,300);
    if(!hasWeight&&!hasReps)return '未记录';
    const convention=row.loadConvention;
    let load=row.targetWeight===null?'重量待定':'重量未记录';
    if(hasWeight){
      const unit=convention==='per-hand'?'kg/只':convention==='assistance'?'kg 助力':convention?'kg':row.weightUnit||'（单位未记录）';
      load=convention==='bodyweight'&&Number(row.targetWeight)===0?'自重':Number(row.targetWeight)+' '+unit;
    }
    return hasReps?load+' × '+Number(row.targetReps)+' '+(row.unit||'（单位未记录）'):load+' · 完成量未记录';
  }
  function actualSetText(row) {
    const ex=C.byId(row.exercise);
    return setTargetText({...row,targetWeight:row.weight,targetReps:row.reps,
      unit:row.unit||ex?.unit,loadConvention:row.loadConvention||ex?.loadConvention});
  }
  function workSets(e) {
    return Array.from({length:e.sets},(_,i)=>({
      key:e.id+'-'+i,exercise:e.id,name:e.name,unit:e.unit,weightUnit:e.weightUnit,
      loadConvention:e.loadConvention,machineId:e.machineId,measurement:e.measurement,
      calibrationRequired:!!e.calibrationRequired,selectionReason:e.selectionReason,
      ...(e.calibrationRequired?{starter:e.starter||null}:{}),
      doseReason:e.doseReason,loadSource:e.loadSource,index:i+1,
      weight:e.weight===null?'':e.weight,targetWeight:e.weight,targetSetCount:e.sets,
      reps:e.reps,targetReps:e.reps,capacity:e.capacity||null,targetRir:e.rir,
      rir:null,source:e.source||'',done:false,rest:e.rest
    }));
  }
  function createSession(plan) {
    if(plan.previewOnly)throw new Error('未来计划仅供预览，请在训练当天重新评估。');
    if(!plan.exercises.length) throw new Error('当前没有可开始的训练');
    if(plan.exercises.some(e=>!C.byId(e.id)||!numberIn(e.sets,1,8)||!Number.isInteger(Number(e.sets))||!numberIn(e.reps,1,300)||!Number.isInteger(Number(e.reps))||!(e.calibrationRequired&&e.weight===null)&&!numberIn(e.weight,0,600)))throw new Error('请填写有效重量、1–8 组和有效次数，再开始训练。');
    return {id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),date:plan.date,lift:plan.lift,mode:plan.mode,researchContext:plan.researchContext?JSON.parse(JSON.stringify(plan.researchContext)):null,completed:false,rpe:7,sets:plan.exercises.flatMap(workSets),deadline:0};
  }
  const api={modes,recordName,dateKey,validDate,daysBetween,validateProfile,estimateMax,validateRecord,makePlan,planView,upcoming,createSession,workSets,setTargetText,actualSetText,prescribe,startingLoad,compatibleLoad,exerciseHistory,freeSetLimit,recentExercises};
  if(typeof module!=='undefined')module.exports=api;else globalThis.MusclePlanner=api;
})();
