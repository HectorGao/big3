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
  return K.prescription(data,'squat',today,{fatigue:2,pain:false},{mode:'volume'});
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
