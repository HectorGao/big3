const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../miniprogram/lib/catalog'),P=require('../miniprogram/lib/planner'),K=require('../miniprogram/lib/coach'),S=require('../miniprogram/lib/store');
const today=P.dateKey(),feedback={fatigue:2,pain:false,soreness:{}};
const base=()=>({...S.empty(),profile:{age:30,weight:75,experience:'trained',goal:'strength',days:[1,3,5],increment:2.5,pb:{squat:{weight:100,reps:1,date:K.add(today,-7)},bench:{weight:80,reps:1,date:K.add(today,-7)},deadlift:{weight:150,reps:1,date:K.add(today,-7)}}}});
function setup(){let raw,fail=false;const store=S.createStore({getStorageSync:()=>raw,setStorageSync:(k,v)=>{if(fail)throw Error('quota');raw=v;}});store.save(base());return {store,fail:()=>{fail=true;}};}
function draft(store,rows){const d=store.load();d.session={...K.session(K.prescription(d,'squat',today,feedback,{mode:'volume'})),sets:rows.map(s=>({exercise:'squat',weight:110,reps:1,done:true,quality:true,success:true,loadConvention:'barbell-total',...s}))};store.save(d);return d.session;}
test('all lift modes and equipment subsets strictly exclude unchecked types',()=>{
 const types=C.equipment.slice(1);
 for(let mask=0;mask<32;mask++)for(const lift of C.lifts)for(const mode of ['volume','intensity','recovery','technique']){
   const d=base();d.profile.equipment=types.filter((t,i)=>mask&(1<<i));
   const p=K.prescription(d,lift.id,today,feedback,{mode});
   assert.ok(p.exercises.every(e=>d.profile.equipment.includes(e.equipment)));
   assert.equal(new Set(p.exercises.map(e=>e.id)).size,p.exercises.length);
   for(const e of p.exercises)assert.ok(K.replacementOptions(d,p,e.id).every(x=>d.profile.equipment.includes(x.equipment)));
 }
});
test('excluding bodyweight actually replaces core with separately calibrated equipment',()=>{
 const d=base();d.profile.pb.deadlift={weight:150,reps:1,date:today};
 const before=K.prescription(d,'deadlift',today,feedback,{mode:'intensity'});
 d.profile.equipment=['杠铃','哑铃','器械','绳索'];
 const after=K.prescription(d,'deadlift',today,feedback,{mode:'intensity'});
 assert.ok(before.exercises.some(e=>e.id==='deadbug'));
 const e=after.exercises.find(e=>e.id==='pallof');assert.ok(e);assert.equal(e.weight,null);assert.equal(e.calibrationRequired,true);
 assert.match(after.adjustments.join(' '),/死虫式.*Pallof/);
 assert.throws(()=>K.replaceExercise(d,after,'pallof','side-plank'),/未勾选/);
 d.profile.equipment=['杠铃'];const limited=K.prescription(d,'deadlift',today,feedback,{mode:'recovery'});
 assert.deepEqual(limited.exercises.map(e=>e.id),['deadlift']);assert.match(limited.adjustments.join(' '),/省略/);
});
test('preferences persist, recalculate forecasts, and never mutate history or active targets',()=>{
 const {store}=setup();const before=store.load().history;
 const saved=store.equipment(['杠铃','绳索']);assert.deepEqual(store.load().profile.equipment,['杠铃','绳索']);
 assert.deepEqual(saved.history,before);assert.ok(K.rolling(saved).every(p=>p.exercises.every(e=>e.equipment!=='自重')));
 draft(store,[{}]);const raw=store.exportRaw();assert.throws(()=>store.equipment(['自重']),/训练已开始/);assert.equal(store.exportRaw(),raw);
});
test('weighted ground bridge is independent of bodyweight bridge and bench hip thrust',()=>{
 const e=C.byId('weighted-bridge');assert.equal(e.loadConvention,'barbell-total');assert.equal(e.unit,'次');assert.match(e.steps[0],/接地/);
 assert.ok(C.byId('bridge').alternatives.includes(e.id));
 const d=base();d.history=[{id:'bridge-old',date:K.add(today,-4),lift:'squat',mode:'volume',completed:false,rpe:7,sets:[{exercise:'hip-thrust',weight:100,reps:10,done:true,quality:true,rir:3,loadConvention:'barbell-total'}]}];
 assert.equal(P.prescribe(e.id,d.profile,d.history,'volume').weight,null);
});
test('successful actual single updates PB in the same save, including string inputs',()=>{
 const {store}=setup();const s=draft(store,[{weight:'112.5',reps:'1'}, {weight:120,reps:1,done:false}]);
 const r=store.finish(s);const d=store.load();assert.equal(d.profile.pb.squat.weight,112.5);assert.equal(d.profile.pb.squat.reps,1);assert.equal(d.profile.pb.squat.recordId,r.id);
 assert.equal(r.pbUpdates[0].previous.weight,100);assert.equal(d.history.length,1);assert.equal(d.session,null);
 assert.throws(()=>store.finish(s),/已经保存/);assert.equal(store.load().history.length,1);
});
test('multi-rep best updates estimated profile result but never overwrites measured single',()=>{
 const {store}=setup();const s=draft(store,[{weight:100,reps:5,rir:1}]);const r=store.finish(s),d=store.load();
 assert.equal(d.profile.pb.squat.weight,100);assert.equal(d.profile.pb.squat.reps,1);
 assert.equal(d.profile.estimatedPB.squat.weight,100);assert.equal(d.profile.estimatedPB.squat.reps,5);assert.equal(r.pbUpdates[0].kind,'estimate');
 assert.equal(K.achievements(d)[0].baseline,null);
});
test('failed, unconfirmed, warm-up, calibration, variants and unknown reserve do not update PB',()=>{
 for(const row of [{success:false},{quality:false},{quality:undefined},{success:undefined},{warmup:true},{calibration:true},{exercise:'pause-squat'},{loadConvention:'per-hand'},{reps:5,rir:null},{reps:5,rir:4}]){
   const {store}=setup(),s=draft(store,[{weight:120,...row}]);const r=store.finish(s);
   assert.deepEqual(store.load().profile.pb,base().profile.pb);assert.equal(r.pbUpdates.length,0);
 }
});
test('storage failure preserves original profile, history and draft atomically',()=>{
 const {store,fail}=setup();const s=draft(store,[{}]);const raw=store.exportRaw();fail();assert.throws(()=>store.finish(s),/quota/);assert.equal(store.exportRaw(),raw);
});
test('partial completion uses actual date, best qualified set, and never decreases PB',()=>{
 const {store}=setup();let s=draft(store,[{weight:105},{weight:115},{weight:120,success:false}]);
 const yesterday=K.add(today,-1);store.finish(s,yesterday);assert.equal(store.load().profile.pb.squat.date,yesterday);assert.equal(store.load().profile.pb.squat.weight,115);
 s=draft(store,[{weight:110}]);assert.equal(store.finish(s).pbUpdates.length,0);assert.equal(store.load().profile.pb.squat.weight,115);
});
test('historical corrections recalculate sourced bests, preserve manual PB and leave drafts frozen',()=>{
 const {store}=setup();
 const older=store.finish(draft(store,[{weight:110}]),K.add(today,-2));
 const newer=store.finish(draft(store,[{weight:120},{weight:115,reps:5,rir:1}]),K.add(today,-1));
 const data=store.load();data.session=K.session(K.prescription(data,'bench'));
 store.save(data);const frozen=store.load().session,entered=data.profile.manualPB;
 const changed=store.correctRecord(newer,{date:today,sets:[{weight:105},{quality:false}]});
 assert.deepEqual(changed.session,frozen);assert.deepEqual(changed.profile.manualPB,entered);
 assert.equal(changed.profile.pb.squat.recordId,older.id);assert.equal(changed.profile.pb.squat.weight,110);
 assert.equal(changed.profile.estimatedPB.squat,undefined);assert.equal(changed.history[0].date,today);
 assert.equal(changed.history[0].completed,false);assert.deepEqual(changed.history[0].pbUpdates,[]);
 assert.throws(()=>store.removeRecord(newer),/变化/);
 const requalified=store.correctRecord(changed.history[0],{date:today,sets:[{}, {quality:true,rir:2,reps:3}]});
 assert.equal(requalified.profile.estimatedPB.squat.reps,3);
 const remaining=store.removeRecord(requalified.history[0]);assert.equal(remaining.profile.estimatedPB.squat,undefined);
 assert.equal(K.achievements(remaining).find(l=>l.id==='squat').measured.weight,110);
 assert.deepEqual(store.removeRecord(remaining.history[0]).profile.pb,base().profile.pb);
});
test('legacy PB chain recovers hand entry before removing a source and never fabricates missing provenance',()=>{
 const {store}=setup();store.finish(draft(store,[{weight:110}]),K.add(today,-2));store.finish(draft(store,[{weight:120}]));
 const legacy=store.load();delete legacy.profile.manualPB;store.save(legacy);
 const first=store.removeRecord(legacy.history[1]);assert.equal(first.profile.manualPB.squat.weight,100);assert.equal(first.profile.pb.squat.weight,120);
 const last=store.removeRecord(first.history[0]);assert.equal(last.profile.pb.squat.weight,100);
 const orphan={...legacy,profile:{...legacy.profile,pb:{squat:legacy.profile.pb.squat}},history:[]};store.importRaw(JSON.stringify(orphan));
 assert.equal(store.load().profile.pb.squat,undefined);
});
test('invalid corrections and failed writes preserve original history and sources atomically',()=>{
 const {store,fail}=setup();const record=store.finish(draft(store,[{weight:110}]));
 const raw=store.exportRaw();
 for(const patch of [{weight:''},{reps:0},{rir:9},{quality:'false'}]){
   assert.throws(()=>store.correctRecord(record,{date:today,sets:[patch]}));assert.equal(store.exportRaw(),raw);
 }
 assert.throws(()=>store.correctRecord(record,{date:K.add(today,1),sets:[{}]}));
 fail();assert.throws(()=>store.removeRecord(record),/quota/);assert.equal(store.exportRaw(),raw);
});
test('a measured single below a manual multi-rep estimate remains visible through correction and deletion',()=>{
 const {store}=setup(),manual={squat:{weight:100,reps:5,date:K.add(today,-14)}};
 store.saveProfile(base().profile,manual);
 const report=()=>K.overview(store.load(),today).achievements.find(a=>a.id==='squat');
 const trainingMax=()=>K.prescription(store.load(),'squat',K.add(today,3),feedback,{mode:'volume'}).trainingMax;
 const original=trainingMax(),record=store.finish(draft(store,[{weight:105}]));
 assert.equal(report().measured.weight,105);assert.equal(report().measured.recordId,record.id);
 assert.equal(report().latest.range,'112.5–116.7');assert.equal(trainingMax(),original);
 const corrected=store.correctRecord(record,{date:today,sets:[{weight:95}]});
 assert.equal(report().measured.weight,95);assert.equal(report().latest.range,'112.5–116.7');assert.equal(trainingMax(),original);
 store.removeRecord(corrected.history[0]);assert.equal(report().measured,null);
 assert.equal(report().latest.range,'112.5–116.7');assert.equal(trainingMax(),original);
});
test('qualifying multi-rep bests rank independently of the measured single, including on upgrade',()=>{
 const {store}=setup(),manual={squat:{weight:150,reps:1,date:K.add(today,-14)}};
 store.saveProfile(base().profile,manual);
 const older=store.finish(draft(store,[{weight:95,reps:5,rir:1}]),K.add(today,-3));
 const newer=store.finish(draft(store,[{weight:100,reps:5,rir:2}]));
 assert.equal(store.load().profile.estimatedPB.squat.recordId,newer.id);
 assert.deepEqual(store.load().profile.pb,manual);
 const original=store.load();original.version=4;delete original.profile.estimatedPB;delete original.profile.manualPB;
 original.history.forEach(record=>{record.pbUpdates=[];});
 const upgraded=store.importRaw(JSON.stringify(original));
 assert.equal(upgraded.profile.estimatedPB.squat.recordId,newer.id);assert.deepEqual(upgraded.history,original.history);
 const corrected=store.correctRecord(upgraded.history[0],{date:today,sets:[{weight:90}]});
 assert.equal(corrected.profile.estimatedPB.squat.recordId,older.id);
 store.removeRecord(corrected.history.find(record=>record.id===older.id));
 assert.equal(store.load().profile.estimatedPB.squat.weight,90);assert.deepEqual(store.load().profile.pb,manual);
});
test('historical prescriptions use the baseline available on the selected date',()=>{
 const {store}=setup(),observed=K.add(today,-12),viewed=K.add(today,-6);
 const data=base();data.profile.pb.squat={weight:150,reps:1,date:today};store.save(data);
 store.finish(draft(store,[{weight:100}]),observed);
 const main=date=>K.prescription(store.load(),'squat',date,feedback,{mode:'volume'}).exercises[0];
 assert.equal(main(K.add(observed,-1)).calibrationRequired,true);
 assert.equal(main(viewed).capacity,90);assert.equal(main(viewed).calibrationRequired,false);
 assert.ok(main(viewed).loadSource.includes(observed));
 assert.equal(main(today).capacity,135);
 store.finish(draft(store,[{weight:160}]),today);
 assert.equal(main(viewed).capacity,90);
 assert.equal(main(today).capacity,144);
});
