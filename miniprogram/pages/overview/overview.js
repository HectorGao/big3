const Bento=require('../../lib/bento');
const K=require('../../lib/coach'),P=require('../../lib/planner'),C=require('../../lib/catalog');
Page({
 data:{navTop:44,navHeight:36,view:null,trendIndex:0,lifts:C.lifts,viewDate:P.dateKey(),today:P.dateKey(),report:null,detail:null,error:'',muscles:C.muscles,feedback:null,maxTesting:false},
 onLoad(){
  const menu=wx.getMenuButtonBoundingClientRect?.();
  if(menu?.top>0&&menu.height>0)this.setData({navTop:menu.top,navHeight:menu.height});
 },
 onShow(){
  const today=P.dateKey();
  if(this.data.viewDate===this.data.today&&this.data.today!==today)this.setData({viewDate:today});
  this.refresh();
 },
 refresh(){
  try{
   const app=getApp(),d=app.store.load(),date=this.data.viewDate,today=P.dateKey();
   const report=K.overview(d,date),view=Bento.dashboard(report,d.session,date,!!d.profile);
   const trendIndex=this.trendChosen?this.data.trendIndex:C.lifts.findIndex(l=>l.id===view.lift);
   report.recent=report.recent.map(K.recordSummary);
   report.achievements=report.achievements.map(a=>({...a,points:a.points.slice(-12)}));
   report.schedule=report.schedule.map(p=>({...p,today:p.date===today,selected:p.date===date,name:p.lift?C.lifts.find(l=>l.id===p.lift).name:p.label}));
   report.trends=report.trends.map(t=>({...Bento.chart(t),count:t.count}));
   const live=d.session?{name:P.recordName(d.session),date:d.session.date,done:d.session.sets.filter(s=>s.done).length,total:d.session.sets.length}:null;
   this.setData({report,view,trendIndex,chart:report.trends[trendIndex],week:null,live,hasProfile:!!d.profile,today,
    demo:!!app.demo,maxTesting:d.settings.maxTesting,error:''});
  }catch(e){this.setData({error:e.message});}
 },
 toggleExample(){const app=getApp();app.switchArchive(!app.demo);},
 resetExample(){if(!getApp().demo)return;wx.showModal({title:'重置示例档案？',content:'恢复到第 3 组，只替换示例中的试用记录。',success:r=>{
  if(!r.confirm||!getApp().demo)return;
  try{getApp().store.save(Bento.example());this.trendChosen=false;this.today();}catch(e){this.setData({error:e.message});}
 }});},
 today(){this.setData({viewDate:P.dateKey()});this.refresh();},
 singles(){wx.pageScrollTo({selector:'#singles',duration:240});},
 chooseTrend(e){const trendIndex=Number(e.detail.value);this.trendChosen=true;this.setData({trendIndex,chart:this.data.report.trends[trendIndex],week:null});},
 chooseWeek(e){this.setData({week:this.data.chart.weeks[e.currentTarget.dataset.index]});},
 lead(){
  const view=this.data.view;
  if(view.active){this.resume();return;}
  if(view.action==='profile'){this.profile();return;}
  this.setData({detail:this.data.report.next});
 },
 agenda(e){if(e.currentTarget.dataset.live){this.resume();return;}this.open(e);},
 resume(){
  const globals=getApp().globalData;
  globals.selectedDate=null;globals.selectedLift=null;globals.resumeWorkout=true;
  wx.switchTab({url:'/pages/today/today'});
 },
 profile(){wx.switchTab({url:'/pages/profile/profile'});},
 freeLog(){getApp().globalData.logDate=this.data.viewDate>P.dateKey()?P.dateKey():this.data.viewDate;wx.navigateTo({url:'/pages/free-log/free-log'});},
 open(e){this.setData({detail:this.data.report.schedule.find(p=>p.date===e.currentTarget.dataset.date)});},
 chooseDate(e){this.setData({viewDate:e.detail.value});this.refresh();},
 preview(){getApp().globalData.selectedDate=this.data.detail.date;getApp().globalData.selectedLift=this.data.detail.lift;this.close();wx.switchTab({url:'/pages/today/today'});},
 close(){this.setData({detail:null});},noop(){},
 train(){getApp().globalData.selectedDate=P.dateKey();getApp().globalData.selectedLift=this.data.detail?.lift||null;this.close();wx.switchTab({url:'/pages/today/today'});},
 skip(){this.adjust('skip');},
 defer(e){this.adjust('defer',e.detail.value);},
 adjust(kind,to){try{const p=this.data.detail;getApp().store.event({id:p.planId||p.date+':'+p.lift,date:p.date,lift:p.lift,kind,...to?{to}:{}});this.setData({detail:null});this.refresh();}catch(e){this.setData({error:e.message});}},
 feedback(){if(this.data.viewDate>P.dateKey()){this.setData({error:'未来状态尚未发生，请在实际训练当天填写'});return;}const d=getApp().store.load(),f=K.feedback(d,this.data.viewDate)||{date:this.data.viewDate,fatigue:2,pain:false,soreness:{}};this.setData({feedback:f,sorenessRows:C.muscles.map(m=>({...m,value:f.soreness[m.id]||0}))});},
 fatigue(e){this.setData({'feedback.fatigue':Number(e.detail.value)});},
 pain(e){this.setData({'feedback.pain':e.detail.value});},
 soreness(e){this.setData({['feedback.soreness.'+e.currentTarget.dataset.id]:Number(e.detail.value)});},
 saveFeedback(){try{getApp().store.feedback(this.data.feedback);this.setData({feedback:null});this.refresh();}catch(e){this.setData({error:e.message});}},
 testing(e){try{const d=getApp().store.load();d.settings.maxTesting=e.detail.value;getApp().store.save(d);this.refresh();}catch(e){this.setData({error:e.message});}}
});
