const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../miniprogram/lib/planner'),K=require('../miniprogram/lib/coach'),Store=require('../miniprogram/lib/store');
const R=require('../miniprogram/lib/routines'),{snapshot}=require('../server/research-export'),{prepare}=require('../research/prepare');
const date=P.dateKey(),profile={age:30,weight:75,experience:'trained',goal:'strength',days:[0,1,2,3,4,5,6],increment:2.5,pb:{}};
function storeFixture(){let raw;return Store.createStore({getStorageSync:()=>raw,setStorageSync:(k,v)=>{raw=v;}});}

test('free sets validate real inputs and keep workout/calibration/backup boundaries',()=>{
 const store=storeFixture();
 const input={date,exercise:'curl',weight:10,reps:10};
 for(const key of ['weight','reps'])for(const value of ['',null,' ',false])assert.throws(()=>store.logFreeSet({...input,[key]:value}));
 assert.throws(()=>store.logFreeSet({...input,date:K.add(date,1)}));assert.throws(()=>store.logFreeSet({...input,exercise:'unknown'}));
 assert.throws(()=>store.logFreeSet({...input,exercise:'plank',weight:2}));
 assert.equal(store.load().history.length,0);
 const record=store.logFreeSet(input),data=store.load();assert.equal(data.profile,null);
 assert.equal(record.mode,'free');assert.equal(record.lift,'free');assert.equal(record.rpe,null);
 assert.ok(P.validateRecord({...record,lift:'bench'}));
 assert.ok(P.validateRecord({...record,completed:true}));
 assert.ok(P.validateRecord({...record,sets:[{...record.sets[0],unit:'秒'}]}));
 const beforePlan=K.rolling({...data,profile,history:[]},date);
 assert.deepEqual(P.upcoming(profile,[record],date),P.upcoming(profile,[],date));
 assert.equal(K.rolling({...data,profile},date)[0].lift,beforePlan[0].lift);
 assert.throws(()=>R.fromRecord(record),/自由记录/);
 const plan=K.prescription({...data,profile},'bench',date);
 const session=K.session(plan);store.save({...data,profile,session});
 const timed=store.logFreeSet({date,exercise:'plank',weight:0,reps:35});
 assert.equal(timed.sets[0].unit,'秒');assert.deepEqual(store.load().session,session);
 const reopened=storeFixture();reopened.importRaw(store.exportRaw());assert.deepEqual(reopened.load(),store.load());
 assert.equal(P.prescribe('curl',profile,store.load().history,'volume',{date,reps:10}).weight,10);
 const recent=P.exerciseHistory(store.load().history,'curl',date);
 assert.equal(recent[0].id,record.id);assert.match(recent[0].summary,/10 kg × 10/);
 assert.deepEqual(store.load().profile.pb,{});
 const single=store.logFreeSet({date,exercise:'bench',weight:90,reps:1});
 assert.equal(single.completed,false);assert.deepEqual(store.load().profile.pb,{});
 assert.equal(K.achievements(store.load(),date).find(l=>l.id==='bench').measured,null);
});
test('free machine history never transfers between devices and skips prescription research samples',()=>{
 const store=storeFixture();
 const logged=store.logFreeSet({date,exercise:'legpress',weight:60,reps:10,machineId:'A'});
 store.logFreeSet({date,exercise:'legpress',weight:100,reps:10});
 const history=store.load().history;
 const load=machineId=>P.prescribe('legpress',profile,history,'volume',{date,reps:10,machineId}).weight;
 assert.equal(load('A'),60);assert.equal(load('B'),null);assert.equal(load('default'),null);
 const result=snapshot([{id:'person',consent:1,is_demo:0,data:JSON.stringify(store.load())}],'test');
 assert.equal(result.records[0].history[0].mode,'free');assert.equal(result.records[0].history[0].lift,'free');
 assert.equal(result.records[0].history[0].rpe,null);
 assert.equal(result.records[0].history.find(r=>r.sets[0].machineId).sets[0].machineId.length,64);
 assert.ok(logged.id);assert.equal(prepare(result).report.excluded.unsupportedSession,2);
});
