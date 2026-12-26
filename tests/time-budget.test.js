const test=require('node:test');
const assert=require('node:assert/strict');
const K=require('../miniprogram/lib/coach');
const P=require('../miniprogram/lib/planner');
const Store=require('../miniprogram/lib/store');

const today=P.dateKey();
function fixture(){
  return {...Store.empty(),profile:{age:30,weight:80,experience:'trained',goal:'strength',days:[0,1,2,3,4,5,6],increment:2.5,pb:{squat:{weight:120,reps:1,date:today}}}};
}
function plan(data){
  return K.prescription(data,'squat',today,K.feedback(data,today),{mode:'volume'});
}

test('a time budget is date-specific, fits auxiliaries and preserves the primary, warm-up and rests',()=>{
  const records=fixture(),full=plan(records);
  let raw;
  const store=Store.createStore({getStorageSync:()=>raw,setStorageSync:(_,value)=>{raw=value;}});
  store.save(records);
  const limited=plan(store.availableTime(today,30));
  assert.ok(full.duration.min<full.duration.max);
  assert.ok(full.duration.max>30);
  assert.ok(limited.duration.max<=30);
  assert.ok(limited.exercises.length<full.exercises.length);
  assert.deepEqual(limited.exercises[0],full.exercises[0]);
  assert.deepEqual(limited.warmupSets,full.warmupSets);
  for(const e of limited.exercises)assert.equal(e.rest,full.exercises.find(a=>a.id===e.id).rest);
  assert.equal(K.prescription(store.load(),'squat',K.add(today,1)).availableMinutes,0);
  assert.match(limited.timeNote,/辅助/);
  assert.equal(plan(store.availableTime(today,0)).duration.label,full.duration.label);
  assert.throws(()=>store.availableTime(today,17));
  assert.throws(()=>Store.validate({...records,settings:{...records.settings,timeByDate:{invalid:30}}}));
  const started=K.session(limited);
  store.save({...records,session:started});
  assert.throws(()=>store.availableTime(today,45),/锁定/);
  assert.deepEqual(K.frozenPlan(store.load().session).duration,limited.duration);
  const legacy=structuredClone(started);delete legacy.warmupSets;delete legacy.availableMinutes;
  assert.ok(K.frozenPlan(legacy).duration.max>0);
});

test('duration follows edited working dose, timed unilateral work and transition order',()=>{
  const p=plan(fixture()),main=p.exercises[0];
  const hold={...main,main:false,id:'side-plank',equipment:'自重',unit:'秒',measurement:{perSide:true},sets:2,reps:60,calibrationRequired:false};
  const oneSide={...hold,measurement:{perSide:false}};
  const measured=exercises=>K.timedPlan({...p,exercises}).duration;
  assert.equal(measured([main,hold]).min-measured([main,oneSide]).min,2);
  assert.ok(measured([main,hold]).max>measured([main]).max);
  assert.ok(measured([hold,main]).min!==measured([main,hold]).min);
  assert.ok(measured([{...main,sets:5}]).max>measured([main]).max);
  assert.equal(measured([{...main,reps:''}]),null);
  const impossible={...main,sets:8,reps:6,rest:300};
  const tooLong=K.timedPlan({...p,exercises:[impossible,hold]},30,true);
  assert.deepEqual(tooLong.exercises,[impossible]);
  assert.ok(tooLong.duration.min>30);
  assert.match(tooLong.timeNote,/仅热身和主项.*超过可用的 30/);
  const edited=K.timedPlan({...p,exercises:[impossible,hold]},30);
  assert.equal(edited.exercises.length,2);
  assert.match(edited.timeNote,/超过可用的 30/);
  assert.equal(K.prescription({...fixture(),settings:{maxTesting:false,timeByDate:{[today]:30}}},'squat',today,{fatigue:2,pain:true}).canStart,false);
});

test('90 and 120 minutes can add accessory work while preserving the main lift and rest',()=>{
  const data=fixture(),readiness={date:today,fatigue:1,pain:false,soreness:{}};
  data.profile.goal='muscle';
  data.feedback=[readiness];
  const plans=minutes=>plan({...data,settings:{...data.settings,timeByDate:{[today]:minutes}}});
  const base=plans(60),long=plans(90),extended=plans(120);
  assert.deepEqual(base.exercises,extended.exercises.slice(0,base.exercises.length));
  assert.deepEqual(base.warmupSets,extended.warmupSets);
  assert.equal(long.exercises.filter(e=>e.timeSupplement).length,1);
  assert.equal(extended.exercises.filter(e=>e.timeSupplement).length,2);
  for(const e of extended.exercises.filter(e=>e.timeSupplement)){
    assert.equal(e.sets,2);
    assert.equal(e.rest,120);
    assert.equal(e.rir,3);
    assert.ok(!e.fatigueTags.includes('腰背承重'));
  }
  assert.ok(extended.duration.max<120);
  assert.match(extended.timeNote,/补充.*120 分钟是可用时间上限/);
  const manual=K.chooseExercise(data,extended,'seated-calf');
  const edited=K.timedPlan({...extended,exercises:[...extended.exercises,manual]});
  assert.ok(edited.duration.max>extended.duration.max);
  let raw;
  const store=Store.createStore({getStorageSync:()=>raw,setStorageSync:(_,value)=>{raw=value;}});
  store.save(data);store.availableTime(today,120);
  assert.equal(store.load().settings.timeByDate[today],120);
  assert.deepEqual(store.load().history,[]);
});

test('extra time respects prior work, fatigue, missing feedback and testing restrictions',()=>{
  const data=fixture(),readiness={date:today,fatigue:1,pain:false,soreness:{}};
  data.settings.timeByDate={[today]:120};
  const get=(mode,feedback)=>K.prescription(data,'squat',today,feedback,{mode});
  assert.equal(get('volume',readiness).exercises.some(e=>e.timeSupplement),false);
  data.feedback=[readiness];
  data.history=[{
    id:'weekly-press',date:K.add(today,-3),lift:'squat',mode:'volume',completed:false,rpe:7,
    sets:Array.from({length:8},()=>({exercise:'legpress',weight:65,reps:10,rir:3,done:true}))
  }];
  const candidates=get('volume',readiness).exercises.filter(e=>e.timeSupplement);
  assert.ok(candidates.every(e=>!e.primaryMuscles.includes('quads')));
  assert.equal(get('volume',{...readiness,fatigue:3}).exercises.some(e=>e.timeSupplement),false);
  assert.equal(get('volume',{...readiness,pain:true}).canStart,false);
  for(const mode of ['recovery','technique','deload','test','assessment'])
    assert.ok(get(mode,readiness).exercises.every(e=>!e.timeSupplement));
  const future=K.add(today,1);data.settings.timeByDate[future]=120;
  assert.equal(K.prescription(data,'bench',future,readiness,{mode:'volume'}).exercises.some(e=>e.timeSupplement),false);
});

test('a qualified PB day estimates the warm-up and optional attempts without booking extra work sets',()=>{
  const data=fixture(),readiness={date:today,fatigue:1,pain:false,soreness:{}};
  data.feedback=[readiness];
  data.settings={maxTesting:true,timeByDate:{[today]:120}};
  data.events=[{id:'test:squat',kind:'test',date:K.add(today,-8),lift:'squat'}];
  data.history=[-4,-8,-12,-16].map((days,i)=>({
    id:'squat-prep-'+i,date:K.add(today,days),lift:'squat',mode:i?'volume':'deload',
    completed:true,rpe:7,sets:[{exercise:'squat',weight:80,reps:5,targetReps:5,done:true,quality:true,rir:3}]
  }));
  const p=K.prescription(data,'squat',today,readiness,{mode:'test'});
  assert.equal(p.mode,'test');
  assert.equal(p.exercises.length,1);
  assert.equal(p.exercises[0].sets,1);
  const durationPart=name=>p.duration.parts.find(part=>part.name===name);
  assert.ok(durationPart('准备与换器械').min>0);
  assert.ok(durationPart('热身').min>=10);
  assert.ok(durationPart('后续试举余量').max>=10);
  assert.ok(p.duration.max>p.duration.min+10);
  assert.match(p.warmup.join(' '),/保护.*三次/);
  const s=K.session(p);
  assert.deepEqual(K.frozenPlan(s).duration,p.duration);
  assert.ok(K.frozenPlan({...s,stopTest:true}).duration.max<p.duration.max);
});
