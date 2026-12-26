const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../miniprogram/lib/coach'),P=require('../miniprogram/lib/planner'),S=require('../miniprogram/lib/store');
const {wechatStorage}=require('../miniprogram/lib/wechat-storage');
const date=P.dateKey(),profile={age:30,weight:75,experience:'trained',goal:'strength',days:[0,1,2,3,4,5,6],increment:2.5,pb:{bench:{weight:85,reps:1,date}}};
function memory(){
 const cache=new Map();
 return {cache,store:S.createStore({getStorageSync:key=>cache.get(key),setStorageSync:(key,value)=>cache.set(key,value)})};
}

test('Android resumes an older install, prefers committed records and never masks a storage failure',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),files=new Map();
 const old=JSON.stringify({...S.empty(),version:5,profile});
 const env={window:{addEventListener(){}},document:{addEventListener(){}},
  localStorage:{getItem:key=>key===S.KEY?old:null},
  IronStorage:{read:key=>files.get(key)??null,write:(key,raw)=>{files.set(key,raw);return true;}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../android/offline.js'),'utf8'),env);
 const open=()=>S.createStore(env.MuscleSync.driver());
 assert.equal(open().load().profile.age,30);
 open().save({...S.empty(),profile:{...profile,age:31}});
 assert.equal(files.get(S.KEY+'-v5-backup'),old);
 assert.equal(open().load().profile.age,31);
 env.IronStorage.write=()=>false;
 assert.throws(()=>open().save(S.empty()),/未能确认保存/);
 assert.throws(()=>open().importRaw(JSON.stringify(S.empty())),/未能确认保存/);
 assert.equal(open().load().profile.age,31);
 files.set(S.KEY,'');
 assert.throws(()=>open().load(),/无法读取手机/);
});

test('multi-set quick entry validates the entire batch, preserves a draft and never increments PB or cycle',()=>{
 const {store,cache}=memory();
 const d={...S.empty(),version:5,profile},session=K.session(K.prescription(d,'bench',date,null,{mode:'volume'}));
 const raw=JSON.stringify({...d,session});
 cache.set(S.KEY,raw);
 const sets=[{weight:'60',reps:'8'},{weight:60,reps:8},{weight:'62.5',reps:'6'}];
 const save=rows=>store.logFreeSet({date,exercise:'bench',sets:rows});
 for(const batch of [[],[...sets,{weight:'',reps:5}],[...sets,{weight:50,reps:0}],Array(21).fill(sets[0])]){
  assert.throws(()=>save(batch));assert.equal(store.exportRaw(),raw);
 }
 const record=save(sets);
 assert.equal(cache.get(S.KEY+'-v5-backup'),raw);
 assert.equal(store.load().version,S.VERSION);assert.deepEqual(store.load().session,session);
 assert.deepEqual(record.sets.map(r=>[r.index,r.weight,r.reps]),[[1,60,8],[2,60,8],[3,62.5,6]]);
 assert.equal(new Set(record.sets.map(r=>r.key)).size,3);
 assert.equal(K.recordSummary(record).dose,'22 次');
 assert.equal(record.completed,false);assert.deepEqual(store.load().profile.pb,profile.pb);
 assert.throws(()=>S.validate({...store.load(),version:5}),/多组自由记录/);
 assert.ok(P.validateRecord({...record,sets:record.sets.map((r,i)=>i?{...r,exercise:'squat'}:r)}));
 store.correctRecord(record,{date,sets:[{},{reps:9},{}]});
 assert.equal(K.recordSummary(store.load().history[0]).dose,'23 次');
 save([{weight:100,reps:1}]);assert.equal(store.load().profile.pb.bench.weight,85);
 const trend=K.overview(store.load(),date).trends.find(t=>t.id==='bench');
 assert.equal(trend.count,1);assert.equal(trend.weeks.at(-1).sets,4);
 const restored=memory().store;
 restored.importRaw(store.exportRaw());assert.deepEqual(restored.load(),store.load());
 assert.deepEqual(S.backupInfo(restored.exportRaw()),{records:2,latest:date,draft:true});
 assert.equal(save(Array(20).fill(sets[0])).sets.length,20);
});

test('recent sets keep units, skip failures and trials and only prefill a known machine',()=>{
 const {store}=memory(),log=(exercise,weight,reps,machineId)=>store.logFreeSet({date,exercise,weight,reps,machineId});
 log('legpress',70,10,'A');log('legpress',75,9,'A');log('legpress',100,8,'B');log('legpress',90,12);
 const plank=store.logFreeSet({date,exercise:'plank',sets:[{weight:0,reps:30},{weight:0,reps:45}]});
 assert.equal(K.recordSummary(plank).dose,'75 秒');
 const recent=P.recentExercises(store.load().history,date);
 assert.equal(recent.length,4);assert.equal(recent[0].dose,'自重 × 45 秒');
 assert.deepEqual(recent.slice(1).map(r=>[r.machineId,r.weight,r.reps]),[['','',''],['B',100,8],['A',75,9]]);
 const bad={...plank,sets:plank.sets.map((s,i)=>({...s,machineId:i?'A':'B'}))};
 assert.ok(P.validateRecord(bad));
 assert.deepEqual(P.recentExercises(store.load().history,K.add(date,-1)),[]);
 const suspect=[{warmup:true},{skipped:true},{success:false},{quality:false},{calibration:true}];
 assert.deepEqual(P.recentExercises([{...plank,sets:suspect.map(fields=>({...plank.sets[0],...fields}))}]),[]);
});

test('journal uses Monday boundaries and calendar months, keeps failed attempts and paginates without changing counts',()=>{
 const row={exercise:'bench',weight:70,reps:8,done:true};
 const record=(id,date,sets=[row])=>({id,date,lift:'bench',mode:'volume',sets,completed:false,rpe:7});
 const rows=[row,{...row,exercise:'plank'},{...row,done:false},{...row,quality:false},{...row,success:false},{...row,warmup:true},{...row,calibration:true}];
 const history=[record('leap','2024-02-29',rows),record('again','2024-02-29'),record('failed','2024-02-27',[{...row,success:false}]),
  record('earlier','2024-02-25'),record('next','2024-03-03'),record('monday','2024-03-04')];
 const month=K.journal(history,{anchor:'2024-02-11',limit:2});
 assert.equal(month.dates.filter(d=>d.date).length,29);assert.equal(month.dates[3].date,'2024-02-01');
 assert.equal(month.dates.at(-1).count,3);assert.equal(month.prev,'2024-01-31');assert.equal(month.next,'2024-03-01');
 assert.deepEqual([month.days,month.workSets,month.exerciseCount,month.more],[3,4,2,2]);
 const week=K.journal(history,{anchor:'2024-03-03',period:'week',day:'2024-02-27'});
 assert.deepEqual(week.dates.map(d=>d.date).slice(0,2),['2024-02-26','2024-02-27']);
 assert.equal(week.dates.at(-1).date,'2024-03-03');assert.equal(week.days,3);assert.equal(week.workSets,4);
 assert.equal(week.entries.length,1);assert.equal(week.entries[0].count,0);assert.equal(week.entries[0].attempts,1);
 assert.equal(K.journal(history,{period:'all',filter:'free'}).recordCount,0);
 assert.equal(K.journal(history,{period:'all'}).entries[0].id,'monday');
 assert.equal(K.journal(history,{period:'all',day:'2024-02-29'}).entries.length,2);
 assert.equal(K.journal(history,{anchor:'2001-01-01'}).prev,'2000-12-31');
 assert.equal(K.journal(history,{period:'week',anchor:'2023-01-01'}).dates[0].date,'2022-12-26');
 assert.equal(K.journal(history,{anchor:date}).next,'');assert.equal(K.journal(history,{anchor:'bad'}).label,K.journal(history).label);
});

test('changing rest changes the absolute deadline without restarting expired timers or rewriting lifts',()=>{
 const session={deadline:100000,sets:[{weight:20,done:true}]};
 const longer=K.changeRest(session,15,90000);
 assert.equal(longer.deadline,115000);assert.equal(session.deadline,100000);assert.deepEqual(longer.sets,session.sets);
 assert.equal(K.changeRest(session,-15,90000).deadline,0);
 assert.throws(()=>K.changeRest(session,15,100000));assert.throws(()=>K.changeRest(session,30,94000));assert.throws(()=>K.changeRest({},15));
});

test('elapsed time is based on actual start and discarded for missing clocks, stale clocks or retrospective logs',()=>{
 for(const kind of ['fresh','missing','stale','future','retro']){
  const {store}=memory(),data={...S.empty(),profile};
  const s=K.session(K.prescription(data,'bench',date,null,{mode:'volume'}));
  assert.ok(Number.isSafeInteger(s.startedAt));
  s.sets[0].done=true;s.sets[0].weight=55;s.sets[0].calibrationRequired=false;
  s.startedAt=kind==='missing'?undefined:Date.now()-({fresh:125000,stale:86401000,future:-60000,retro:120000})[kind];
  if(kind==='retro'){s.retrospective=true;data.retroDraft=s;}else data.session=s;
  store.save(data);
  const record=kind==='retro'?store.finishRetrospective():store.finish(s);
  assert.equal(K.recordSummary(record).duration,kind==='fresh'?'2 分钟':undefined);
 }
});

test('large WeChat archives switch slots only after a verified write and preserve the previous version after failure',()=>{
 const keys=new Map(),files=new Map();
 let fail=false,truncate=false;
 const wx={env:{USER_DATA_PATH:'wxfile://usr'},getStorageSync:k=>keys.get(k),
  setStorageSync(k,v){if(fail||JSON.stringify(v).length>1000000)throw Error('quota');keys.set(k,v);},
  getFileSystemManager:()=>({readFileSync:p=>files.get(p),writeFileSync:(p,data)=>files.set(p,truncate?data.slice(0,-1):data)})};
 const driver=wechatStorage(wx),store=S.createStore(driver);
 const old=JSON.stringify({...S.empty(),version:5});keys.set(S.KEY,old);
 const r=memory().store.logFreeSet({date,exercise:'bench',sets:Array(10).fill({weight:50,reps:5})});
 const large={...store.load(),history:Array.from({length:600},(_,i)=>({...r,id:String(i)}))};
 assert.ok(JSON.stringify(large).length>1000000);store.save(large);
 assert.equal(keys.get(S.KEY+'-v5-backup'),old);assert.equal(keys.get(S.KEY).slot,0);
 const original=store.exportRaw();assert.deepEqual(store.load(),large);
 const next={...large,history:large.history.slice(1)};
 truncate=true;assert.throws(()=>store.save(next),/写入失败/);assert.equal(store.exportRaw(),original);
 truncate=false;fail=true;assert.throws(()=>store.save(next),/写入失败/);assert.equal(store.exportRaw(),original);
 fail=false;store.save(next);assert.equal(keys.get(S.KEY).slot,1);assert.equal(store.load().history.length,599);
 assert.equal(files.size,2);
 files.set('wxfile://usr/'+S.KEY+'-1.json','');assert.throws(()=>store.load(),/读取失败/);
 assert.throws(()=>store.save(S.empty()),/读取失败/);
});
