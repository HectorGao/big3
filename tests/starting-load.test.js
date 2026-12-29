const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../miniprogram/lib/catalog');
const K=require('../miniprogram/lib/coach');
const P=require('../miniprogram/lib/planner');
const B=require('../miniprogram/lib/bento');
const Store=require('../miniprogram/lib/store');

function atNewExercise(){
 const d=B.example();
 for(const index of [2,3])d.session=B.toggleSet(d.session,index,d);
 assert.equal(d.session.sets[4].exercise,'split');
 return d;
}

test('new exercise references cover every loaded movement, preserve bodyweight and respect the direction of assistance',()=>{
 const {profile}=B.example();
 const beginner={...profile,experience:'beginner'},older={...profile,age:70};
 for(const ex of C.exercises){
  const ref=P.startingLoad(ex,profile,'volume');
  if(ex.loadConvention==='bodyweight'){
   assert.equal(ref,null);
   assert.equal(P.prescribe(ex.id,profile,[],'volume').weight,0);
   continue;
  }
  assert.ok(ref?.weight>0,ex.id);
  assert.equal(P.startingLoad(ex,profile,'test'),null);
  assert.equal(P.startingLoad(ex,profile,'assessment'),null);
  assert.equal(P.startingLoad(ex,profile,'volume',5),null);
  for(const other of [P.startingLoad(ex,beginner,'volume'),P.startingLoad(ex,older,'volume'),
   P.startingLoad(ex,profile,'recovery'),P.startingLoad(ex,profile,'volume',3)]){
   assert.ok(other.weight>0,ex.id);
   if(ex.loadConvention==='assistance')assert.ok(other.weight>=ref.weight&&other.weight<profile.weight,ex.id);
   else assert.ok(other.weight<=ref.weight,ex.id);
  }
 }
 const guide=id=>P.startingLoad(C.byId(id),profile,'volume').weight;
 assert.equal(guide('split'),3);
 assert.equal(guide('goblet'),6);
 assert.equal(guide('curl-leg'),2.5);
 assert.equal(guide('assisted-pullup'),52.5);
 assert.equal(guide('row'),4.5);
 assert.equal(P.startingLoad(C.byId('split'),{...profile,weight:40,exerciseIncrements:{split:10}},'volume').weight,1.5);
 assert.equal(P.startingLoad(C.byId('assisted-dip'),{...profile,weight:40,exerciseIncrements:{'assisted-dip':50}},'volume'),null);
});

test('real compatible loads take precedence, a different machine and unrelated PBs do not supply the weight',()=>{
 const {profile}=B.example(),date=K.add(P.dateKey(),-8);
 const set={exercise:'curl-leg',loadConvention:'machine-stack',machineId:'A',weight:12.5,reps:10,quality:true,done:true};
 const history=[{id:'gym',date,sets:[set]}];
 const same=P.prescribe('curl-leg',profile,history,'volume',{machineId:'A'});
 assert.equal(same.weight,12.5);assert.equal(same.starter,null);
 const other=P.prescribe('curl-leg',profile,history,'volume',{machineId:'B'});
 assert.equal(other.weight,null);assert.equal(other.starter.weight,2.5);
 assert.deepEqual(P.prescribe('curl-leg',{...profile,pb:{}},[],'volume').starter,other.starter);
 const failed=[{id:'miss',date:P.dateKey(),sets:[{...set,success:false}]}];
 assert.equal(P.prescribe('curl-leg',profile,failed,'volume',{machineId:'A'}).starter,null);
 const small=[{id:'small',date,sets:[{...set,weight:2.5}]}];
 const light=P.prescribe('curl-leg',profile,small,'recovery',{machineId:'A'});
 assert.equal(light.weight,null);assert.equal(light.starter,null);assert.match(light.source,/不足一档/);
});

test('beta.1 drafts gain a reference without rewriting their data, and only completion records a set',()=>{
 const d=atNewExercise(),s=d.session;
 s.sets=s.sets.map(({starter,...row})=>row);
 const before=JSON.stringify(d),f=B.focus(s,d);
 assert.equal(f.label,'起始参考');assert.equal(f.load,'3 kg/只');assert.equal(f.amount,'10 次/侧');
 assert.equal(f.value,3);assert.equal(s.sets[4].weight,'');assert.equal(s.sets[4].targetWeight,null);
 const next=B.toggleSet(s,4,d),done=next.sets[4];
 assert.equal(JSON.stringify(d),before);
 assert.equal(done.weight,3);assert.equal(done.done,true);assert.equal(done.targetWeight,null);
 assert.equal(done.calibrationRequired,false);assert.equal(d.calibrations.length,0);
 assert.equal(next.sets[5].weight,'');assert.equal(B.focus(next,d).label,'上组实际');
 assert.doesNotThrow(()=>Store.validate({...d,session:next}));
});

test('cleared and manually edited weights survive reopening, and missed reps or poor quality stop carry-over',()=>{
 const d=atNewExercise(),s=d.session;
 const edit=(field,value)=>{s.sets[4]=B.editSet(s.sets[4],field,value);};
 edit('weight','');
 assert.equal(B.focus(JSON.parse(JSON.stringify(s)),d).value,'');
 assert.throws(()=>B.toggleSet(s,4,d),/实际重量/);
 edit('weight','2.5');assert.equal(s.sets[4].reps,10);
 edit('reps','11');
 const next=B.toggleSet(s,4,d);
 assert.equal(B.focus(next,d).value,2.5);
 assert.equal(next.sets[4].targetReps,10);
 assert.equal(B.loadEntry(next,4,d).target,'2.5 kg/只 × 11 次/侧');
 const undone=B.toggleSet(next,4,d);
 assert.equal(B.focus(undone,d).value,2.5);
 assert.equal(B.loadEntry(undone,5,d).value,3);
 assert.equal(B.focus(B.toggleSet(undone,4,d),d).value,2.5);
 for(const patch of [{reps:7},{quality:false},{success:false},{rir:0}]){
  const copy=structuredClone(next);
  Object.assign(copy.sets[4],patch);
  assert.equal(B.focus(copy,d).value,'');
 }
 next.sets[5]=B.editSet(next.sets[5],'weight','1.5');
 assert.equal(B.focus(next,d).value,'1.5');
});

test('pain, exhaustion and stopped trials suppress suggested values and cannot be bypassed with inline completion',()=>{
 const d=atNewExercise(),s=d.session,date=s.date;
 for(const extra of [{feedback:[{date,pain:true}]},{feedback:[{date,fatigue:5}]},
  {calibrations:[{date,exercise:'split',quality:false,rir:3}]},
  {calibrations:[{date,exercise:'split',quality:true,rir:0}]}]){
  const data={...d,...extra};
  assert.equal(B.focus(s,data).blocked,true);
  assert.throws(()=>B.toggleSet(s,4,data),/暂停/);
 }
 const past={...s,date:K.add(date,-1)};
 assert.equal(B.focus(past,d).value,'');
 assert.throws(()=>B.toggleSet(past,4,d),/跨日/);
});

test('selecting a starting weight in the plan preserves reps and does not fabricate a calibration',()=>{
 const d=B.example(),plan=P.prescribe('split',d.profile,[],'volume');
 const chosen=B.editPlan(plan,'weight','2.5');
 assert.equal(chosen.reps,plan.reps);assert.equal(chosen.calibrationRequired,false);
 const row=P.workSets(chosen)[0];
 assert.equal(row.done,false);assert.equal(row.targetWeight,'2.5');assert.equal(row.calibrationId,undefined);
 const cleared=B.editPlan(chosen,'weight','');
 assert.equal(cleared.weight,null);assert.equal(cleared.starter.weight,3);
 assert.equal(cleared.calibrationRequired,true);
});
