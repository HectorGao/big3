const C=require('../../lib/catalog'),P=require('../../lib/planner');
const placeholder={id:'',name:'选择已完成的动作'};
const options=[placeholder,...C.exercises.map(({id,name})=>({id,name}))];

Page({
 data:{options,index:0,exercise:null,date:'',today:'',query:'',weight:'',reps:'',machineId:'',
  more:[],recent:[],limit:P.freeSetLimit,source:'',error:'',saving:false},
 onLoad(){getApp().title?.('快速记录');
  const today=P.dateKey(),chosen=getApp().globalData.logDate;
  const date=P.validDate(chosen)&&chosen<=today?chosen:today;
  getApp().globalData.logDate=null;
  this.setData({date,today});
  this.recent();
 },
 recent(){
  try{
   this.setData({recent:P.recentExercises(getApp().store.load().history,this.data.date)});
  }catch(error){this.setData({error:error.message});}
 },
 search(e){
  const query=e.detail.value,matches=C.searchExercises({query}),selected=C.byId(this.data.exercise?.id);
  if(selected&&!matches.includes(selected))matches.unshift(selected);
  const choices=[{id:'',name:matches.length?placeholder.name:'没有匹配的动作'},...matches.map(({id,name})=>({id,name}))];
  this.setData({query,options:choices,index:selected?choices.findIndex(o=>o.id===selected.id):0});
 },
 togglePicker(){this.setData({choosing:!this.data.choosing});},
 pick(e){
  const choice=this.data.options[Number(e.detail.value)];
  if(choice.id!==(this.data.exercise?.id||''))this.select(choice.id);
  else this.setData({choosing:false});
 },
 useRecent(e){
  const item=this.data.recent[e.currentTarget.dataset.index];
  this.select(item.id,item);
 },
 changed(){
  return this.data.more.length>0||this.data.reps!==''||this.data.weight!==''&&this.data.weight!==0;
 },
 protect(){
  const enabled=this.changed();
  if(this.protected===enabled)return;
  this.protected=enabled;
  if(enabled)wx.enableAlertBeforeUnload?.({message:'还有未保存的组，确认离开并放弃填写内容？'});
  else wx.disableAlertBeforeUnload?.({});
 },
 select(id,previous){
  const exercise=C.byId(id)||null;
  const apply=()=>{this.setData({
    options,index:options.findIndex(o=>o.id===id),query:'',exercise,choosing:false,
    sourceWeight:previous?.machineId&&previous.reps?previous.weight:null,
    weight:exercise?.loadConvention==='bodyweight'?0:previous?.weight??'',
    reps:previous?.reps??'',machineId:previous?.machineId||'',more:[],error:'',
    source:previous?.reps?'上次实际 · '+previous.date+'，请核对本次完成量':''
  });this.protect();};
  if(this.changed()){
   wx.showModal({title:'替换当前填写内容？',content:'当前未保存的组将被替换。',success:r=>{if(r.confirm)apply();}});
  }else apply();
 },
 field(e){
  const {field,index}=e.currentTarget.dataset;
  this.setData({[index==null?field:'more['+index+'].'+field]:e.detail.value,error:''});
  if(field==='machineId'&&this.data.sourceWeight!=null){
   const clear=weight=>String(weight)===String(this.data.sourceWeight)?'':weight;
   this.setData({weight:clear(this.data.weight),more:this.data.more.map(row=>({...row,weight:clear(row.weight)})),
    sourceWeight:null,source:'设备已更改，请填写这台器械的实际重量。'});
  }
  if(field==='date'){if(this.data.source)this.setData({source:'日期已更改，请核对该次实际完成量。'});this.recent();}
  this.protect();
 },
 addSet(){
  const {weight,reps,more}=this.data;
  if(more.length+1>=P.freeSetLimit)return;
  const last=more[more.length-1]||{weight,reps};
  this.setData({more:[...more,{...last}]});this.protect();
 },
 removeSet(e){
  const index=Number(e.currentTarget.dataset.index);
  this.setData({more:this.data.more.filter((_,i)=>i!==index)});this.protect();
 },
 save(){
  if(this.data.saving)return;
  const {date,exercise,weight,reps,machineId,more}=this.data;
  this.setData({saving:true,error:''});
  try{
   getApp().store.logFreeSet({date,exercise:exercise?.id,machineId,sets:[{weight,reps},...more]});
   getApp().globalData.showFreeHistory=date;
   wx.disableAlertBeforeUnload?.({});
   wx.switchTab({url:'/pages/history/history',success:()=>wx.showToast({title:'已保存 '+(more.length+1)+' 组'}),fail:()=>this.setData({error:'已保存，可在训练记录中查看。'})});
  }catch(error){this.setData({saving:false,error:error.message});}
 }
});
