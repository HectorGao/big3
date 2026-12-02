const C=require('../../lib/catalog'),P=require('../../lib/planner');
Page({
 data:{options:[{id:'',name:'选择已完成的动作'},...C.exercises.map(({id,name})=>({id,name}))],index:0,exercise:null,date:'',today:'',weight:'',reps:'',machineId:'',error:'',saving:false},
 onLoad(){const today=P.dateKey();this.setData({date:today,today});},
 search(e){
  const matches=C.searchExercises({query:e.detail.value}),selected=C.byId(this.data.exercise?.id);
  if(selected&&!matches.includes(selected))matches.unshift(selected);
  const options=[{id:'',name:matches.length?'选择已完成的动作':'没有匹配的动作'},...matches.map(({id,name})=>({id,name}))];
  this.setData({options,index:selected?options.findIndex(o=>o.id===selected.id):0});
 },
 pick(e){
  const index=Number(e.detail.value),exercise=C.byId(this.data.options[index]?.id)||null;
  if(exercise?.id===this.data.exercise?.id)return;
  this.setData({index,exercise,weight:exercise?.loadConvention==='bodyweight'?0:'',reps:'',machineId:'',error:''});
 },
 field(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
 save(){
  if(this.data.saving)return;
  const {date,exercise,weight,reps,machineId}=this.data;
  this.setData({saving:true,error:''});
  try{
   getApp().store.logFreeSet({date,exercise:exercise?.id,weight,reps,machineId});
   getApp().globalData.showFreeHistory=true;
   wx.switchTab({url:'/pages/history/history',success:()=>wx.showToast({title:'实际组已保存'}),fail:()=>this.setData({error:'实际组已保存。返回后可在训练记录中查看。'})});
  }catch(error){this.setData({saving:false,error:error.message});}
 }
});
