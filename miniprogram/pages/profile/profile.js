const Store=require('../../lib/store');
const C=require('../../lib/catalog');
const K=require('../../lib/coach');
const Release=require('../../lib/release');
const P=require('../../lib/planner');
const S=require('../../lib/science');
const blankProfile=()=>({age:'',weight:'',experience:'beginner',goal:'strength',days:[1,3,5],increment:2.5,pb:{}});
const weekdays=['日','一','二','三','四','五','六'];
Page({
 data:{release:Release,equipmentTypes:C.equipment.slice(1),equipmentRows:[],restrictKit:false,kitRows:[],profile:blankProfile(),pbRows:[],days:[],increments:[0.5,1,1.25,2.5,5],incrementIndex:3,error:'',backup:'',showBackup:false,today:P.dateKey(),saved:false},
 onShow(){getApp().title?.('我的训练档案');try{const d=getApp().store.load();const profile=d.profile||this.data.profile,manual=K.manualPB(d);this.setData({profile,pbRows:K.achievements(d).map(l=>({id:l.id,name:l.name,en:l.en,automatic:l.measured?.recordId?l.measured:null,weight:manual[l.id]?.weight||'',reps:manual[l.id]?.reps||1,date:manual[l.id]?.date||P.dateKey()})),incrementIndex:this.data.increments.indexOf(Number(profile.increment)),error:''});this.setData({equipmentRows:C.equipment.slice(1).map(name=>({name,selected:!profile.equipment||profile.equipment.includes(name)}))});this.setData({restrictKit:Array.isArray(profile.equipmentDetails),kitRows:Object.entries(C.kit).map(([id,name])=>({id,name,checked:!profile.equipmentDetails||profile.equipmentDetails.includes(id)}))});this.days();}catch(e){this.setData({error:e.message});}},
 restrictEquipment(e){this.setData({restrictKit:e.detail.value,saved:false});},
 equipmentKit(e){this.setData({kitRows:this.data.kitRows.map(item=>({...item,checked:e.detail.value.includes(item.id)})),saved:false});},
 equipment(e){this.setData({'profile.equipment':e.detail.value,saved:false});},
 days(){this.setData({days:weekdays.map((name,id)=>({id,name,selected:this.data.profile.days.includes(id)}))});this.estimates();},
 estimates(){this.setData({pbRows:this.data.pbRows.map(r=>{const estimate=S.estimatePB(r.weight,r.reps,this.data.profile.weight),best=this.data.profile.estimatedPB?.[r.id];return {...r,estimate,trainingMax:S.trainingMax(this.data.profile,estimate),best,autoEstimate:best?S.estimatePB(best.weight,best.reps):null};})});},
 science(){wx.showModal({title:'计算依据',content:'1RM：Epley 与 Brzycki，适用 1–10 次接近极限记录。两公式差异不是置信区间。训练基准取低值的 90%，新手或 65 岁以上取 85%，是保守默认值，不是年龄回归模型。体重不对 PB 加成。优先用同动作、同器械实绩。新动作按器械、体重和经验给出轻负荷参考，具体公斤数是可调整的产品默认值。参考 ACSM 2009/2026、Schoenfeld 2017、Zourdos 2016。',showCancel:false});},
 input(e){this.setData({['profile.'+e.currentTarget.dataset.field]:e.detail.value,saved:false});this.estimates();},
 choice(e){this.setData({['profile.'+e.currentTarget.dataset.field]:e.currentTarget.dataset.value,saved:false});this.estimates();},
 day(e){const id=Number(e.currentTarget.dataset.id);const current=this.data.profile.days;this.setData({'profile.days':current.includes(id)?current.filter(d=>d!==id):[...current,id],saved:false});this.days();},
 increment(e){const index=Number(e.detail.value);this.setData({incrementIndex:index,'profile.increment':this.data.increments[index],saved:false});},
 pb(e){const {index,field}=e.currentTarget.dataset;this.setData({['pbRows['+index+'].'+field]:e.detail.value,saved:false});this.estimates();},
 save(){try{const pb={};for(const row of this.data.pbRows)if(String(row.weight).trim()!=='')pb[row.id]={weight:Number(row.weight),reps:Number(row.reps),date:row.date};const profile={...this.data.profile,age:Number(this.data.profile.age),weight:Number(this.data.profile.weight),pb};if(this.data.restrictKit)profile.equipmentDetails=this.data.kitRows.filter(item=>item.checked).map(item=>item.id);else delete profile.equipmentDetails;const error=P.validateProfile(profile);if(error)throw Error(error);getApp().store.saveProfile(profile,pb);this.onShow();this.setData({error:'',saved:true});wx.showToast({title:'资料已保存'});}catch(e){this.setData({error:e.message,saved:false});}},
 setBackup(raw,mode){
  this.backupRaw=raw;
  const info=raw?Store.backupInfo(raw):null;
  const large=raw.length>80000;
  this.setData({backup:large?'':raw,backupInfo:info,large,showBackup:true,backupMode:mode,backupError:''});
 },
 export(){
  this.backupRaw='';
  try{this.setBackup(getApp().store.exportRaw(),'export');}
  catch(error){
   // Even malformed old data should be recoverable as a raw file.
   if(this.backupRaw){
    this.setData({backup:'',backupInfo:null,showBackup:true,large:true,backupMode:'export',backupError:'无法校验原始档案，可先导出保存。'});
   }else this.setData({error:error.message});
  }
 },
 backupPanel(){
  this.backupRaw='';
  if(this.data.showBackup&&this.data.backupMode==='import')this.setData({backup:'',showBackup:false});
  else this.setBackup('','import');
 },
 backupInput(e){this.backupRaw=e.detail.value;this.setData({backupInfo:null,backupError:''});},
 copy(){
  if(!this.backupRaw)return;
  wx.setClipboardData({data:this.backupRaw,fail:()=>this.setData({backupError:'复制失败，请改用 JSON 文件。'})});
 },
 shareBackup(){
  if(!wx.shareFileMessage)return this.setData({backupError:'当前微信不支持转发文件，请升级微信或使用复制功能。'});
  try{
   const filePath=wx.env.USER_DATA_PATH+'/jugetiezi-export.json';
   wx.getFileSystemManager().writeFileSync(filePath,this.backupRaw,'utf8');
   wx.shareFileMessage({filePath,fileName:'jugetiezi-'+P.dateKey()+'.json',fail:err=>{
    if(!/cancel/.test(err.errMsg))this.setData({backupError:'转发失败，请重试或复制内容。'});
   }});
  }catch{this.setData({backupError:'无法生成备份文件，请检查手机存储空间。'});}
 },
 chooseBackup(){
  if(!wx.chooseMessageFile)return this.setData({backupError:'当前微信不支持选择文件，请粘贴备份内容。'});
  wx.chooseMessageFile({count:1,type:'file',extension:['json'],success:res=>{
   try{
    const file=res.tempFiles[0];
    if(!file||file.size>5000000)throw Error('请选择不超过 5 MB 的 JSON 备份。');
    const raw=wx.getFileSystemManager().readFileSync(file.path,'utf8');
    this.setBackup(raw,'import');
   }catch(err){this.setBackup('','import');this.setData({backupError:err.message||'读取失败，请检查备份文件。'});}
  },fail:err=>{if(!/cancel/.test(err.errMsg))this.setData({backupError:'选择失败，请重试或粘贴备份内容。'});}});
 },
 import(){
  const raw=this.backupRaw;
  try{
   const info=Store.backupInfo(raw);
   const content='备份中有 '+info.records+' 条训练记录'+(info.latest?'，最近一次在 '+info.latest:'')+(info.draft?'，含训练草稿':'')+'。将替换本机档案、历史和草稿，不会合并。请先备份当前数据。';
   wx.showModal({title:'确认恢复备份？',content,confirmText:'替换恢复',success:r=>{
    if(!r.confirm)return;
    try{
     getApp().store.importRaw(raw);this.backupRaw='';
     this.setData({profile:blankProfile(),showBackup:false,backup:'',backupInfo:null,backupError:'',saved:false});this.onShow();
     wx.showToast({title:'已恢复'});
    }catch(err){this.setData({backupError:'恢复失败：'+err.message});}
   }});
  }catch(err){this.setData({backupError:err.message});}
 }
});
