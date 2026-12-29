const C=require('../../lib/catalog');const P=require('../../lib/planner');
const K=require('../../lib/coach');
Page({
 data:{history:[],lifts:[...C.lifts,{id:'free',name:'自由记录'}],filter:'all',
  total:0,workSets:0,error:'',detail:null,editing:false,today:P.dateKey(),flagOptions:['未记录','是','否'],
  weekdays:['一','二','三','四','五','六','日'],period:'month',anchor:'',day:'',limit:30,report:null},
 onShow(){getApp().title?.('训练记录');
  const saved=getApp().globalData.showFreeHistory;
  if(saved){
   getApp().globalData.showFreeHistory=null;
   this.setData({period:'month',anchor:saved,day:'',filter:'free',detail:null,limit:30});
  }
  this.refresh();
 },
 refresh(){
  try{
   const data=getApp().store.load(),{period,anchor,filter,day,limit}=this.data;
   const {entries,...report}=K.journal(data.history,{period,anchor:anchor||P.dateKey(),filter,day,limit});
   this.setData({report,history:entries,total:data.history.length,workSets:report.workSets,day:report.selected,today:P.dateKey(),error:''});
  }catch(error){this.setData({error:error.message});}
 },
 resetRange(){this.setData({filter:'all',period:'all',anchor:'',day:'',limit:30});this.refresh();},
 range(e){this.setData({period:e.currentTarget.dataset.period,anchor:'',day:'',limit:30});this.refresh();},
 shift(e){const anchor=e.currentTarget.dataset.date;if(anchor){this.setData({anchor,day:'',limit:30});this.refresh();}},
 selectDay(e){
  const date=e.currentTarget.dataset.date;
  this.setData({day:date===this.data.day?'':date,limit:30});this.refresh();
  if(this.data.day&&wx.pageScrollTo)wx.pageScrollTo({selector:'#selected-date',duration:180});
 },
 more(){this.setData({limit:this.data.limit+30});this.refresh();},
 filter(e){this.setData({filter:e.currentTarget.dataset.id,day:'',limit:30});this.refresh();},
 freeLog(){
  getApp().globalData.logDate=this.data.day||this.data.today;
  wx.navigateTo({url:'/pages/free-log/free-log'});
 },
 detail(e){
  try{
   const record=getApp().store.load().history.find(r=>r.id===e.currentTarget.dataset.id);
   if(!record)throw Error('这条记录已经删除');
   this.recordSnapshot=record;
   const sets=record.sets.map((s,i)=>{const ex=C.byId(s.exercise);return {...s,displayKey:i,name:ex.name,actual:P.actualSetText(s),index:s.index||i+1,unit:s.unit||ex.unit,weightUnit:s.weightUnit||ex.weightUnit,qualityIndex:s.quality==null?0:s.quality?1:2,successIndex:s.success==null?0:s.success?1:2};});
   this.setData({detail:{...record,name:P.recordName(record),sets},editing:false,error:''});
  }catch(err){this.setData({error:err.message});}
 },
 close(){this.recordSnapshot=null;this.setData({detail:null,editing:false,error:''});},noop(){},
 edit(){this.setData({editing:true,error:''});},
 cancelEdit(){this.detail({currentTarget:{dataset:{id:this.recordSnapshot.id}}});},
 editDate(e){this.setData({'detail.date':e.detail.value});},
 editSet(e){
  const {index,field}=e.currentTarget.dataset;
  this.setData({['detail.sets['+index+'].'+field]:['qualityIndex','successIndex'].includes(field)?Number(e.detail.value):e.detail.value});
 },
 saveEdit(){
  try{
   const {date,mode,sets}=this.data.detail,updates=sets.map(s=>{
    if(!s.done)return {};
    const update={weight:s.weight,reps:s.reps};
    if(mode!=='free'){
     update.quality=s.qualityIndex===0?null:s.qualityIndex===1;
     update.success=s.successIndex===0?null:s.successIndex===1;
     if(s.unit!=='秒')update.rir=s.rir??null;
    }
    return update;
   });
   getApp().store.correctRecord(this.recordSnapshot,{date,sets:updates});
   this.setData({anchor:date,day:''});this.close();this.refresh();wx.showToast({title:'训练记录已更正'});
  }catch(err){this.setData({error:err.message});}
 },
 remove(){
  const record=this.recordSnapshot;
  wx.showModal({title:'删除这次记录？',content:'将按余下训练记录重新计算成绩。',success:r=>{
   if(r.confirm)try{getApp().store.removeRecord(record);this.close();this.refresh();}catch(err){this.setData({error:err.message});}
  }});
 },
 train(){wx.switchTab({url:'/pages/today/today'});}
});
