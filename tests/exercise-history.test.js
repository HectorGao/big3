const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../miniprogram/lib/planner');
const C=require('../miniprogram/lib/catalog');

test('现场履历按实际日期排序，只列同动作和设备，保留未达标结果与实际余力',()=>{
 const ex='cable-row';
 const row=(reps,extra={})=>({exercise:ex,weight:40,reps,loadConvention:'machine-stack',machineId:'A架',done:true,...extra});
 const record=(id,date,...sets)=>({id,date,sets});
 const records=[
   record('older','2026-01-01',row(7)),
   record('latest','2026-02-01',row(12,{rir:2}),row(11),row(8,{success:false}),row(2,{warmup:true}),row(3,{calibration:true}),row(5,{skipped:true}),row(9,{done:false})),
   record('wrong','2026-02-02',row(4,{machineId:'B架'}),row(4,{loadConvention:undefined}),row(4,{exercise:'pulldown'})),
   record('future','2026-04-01',row(8))
 ];
 const result=P.exerciseHistory(records,ex,'2026-03-01','A架');
 assert.deepEqual(result.map(r=>r.id),['latest','older']);
 assert.equal(result[0].summary,'40 kg × 12 / 11 / 8（失败） 次');
 assert.equal(result[0].reserve,'实际余力 2 / — / — 次');
 assert.equal(P.exerciseHistory(records,ex,'2026-03-01','B架')[0].id,'wrong');
 assert.deepEqual(P.exerciseHistory(records,ex,'2026-03-01'),[]);
});

test('动作履历用实际计量单位显示自重、每侧次数、变重组与保持时间',()=>{
 const recent=(id,sets)=>P.exerciseHistory([{id:'one',date:'2026-02-01',sets:sets.map(s=>({...s,exercise:id,done:true,loadConvention:C.byId(id).loadConvention}))}],id,'2026-02-02')[0];
 assert.equal(recent('plank',[{reps:45,weight:0}]).summary,'自重 × 45 秒');
 assert.equal(recent('split',[{reps:8,weight:10},{reps:6,weight:12}]).summary,'10 kg × 8 次/侧，12 kg × 6 次/侧');
});

test('逐组目标只读冻结值，保留计量单位和旧草稿的未知项',()=>{
 const row={targetWeight:80,targetReps:6,weight:80,reps:6,unit:'次',loadConvention:'machine-stack'};
 assert.equal(P.setTargetText({...row,weight:75,reps:5}),'80 kg × 6 次');
 assert.equal(P.setTargetText({...row,loadConvention:'per-hand',unit:'次/侧'}),'80 kg/只 × 6 次/侧');
 assert.equal(P.setTargetText({...row,loadConvention:'assistance'}),'80 kg 助力 × 6 次');
 assert.equal(P.setTargetText({...row,targetWeight:0,loadConvention:'bodyweight',unit:'秒'}),'自重 × 6 秒');
 assert.equal(P.setTargetText({...row,targetWeight:null,confirmedTargetWeight:65,weight:65}),'重量待定 × 6 次');
 const legacy=require('../miniprogram/lib/science').reviseSet({exercise:'squat',weight:70,reps:6,unit:'次',capacity:100},'weight',80);
 assert.ok(legacy.reps>0);assert.equal(P.setTargetText(legacy),'未记录');
 assert.equal(P.setTargetText({weight:75,reps:6}),'未记录');
 assert.equal(P.setTargetText({targetReps:5}),'重量未记录 × 5 （单位未记录）');
});
