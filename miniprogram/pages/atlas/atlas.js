const C=require('../../lib/catalog');
Page({
 data:{side:'front',selected:['quads'],muscle:'quads',muscleName:'股四头肌',muscles:C.muscles,equipment:C.equipment,equipmentIndex:0,query:'',exercises:[],detail:null},
 onLoad(){this.filter();},
 onShow(){getApp().title?.('肌肉图谱');const id=getApp().globalData.selectedMuscle;if(id){getApp().globalData.selectedMuscle=null;this.pick({detail:{id}});}},
 filter(){const {equipmentIndex,query,muscle}=this.data;this.setData({exercises:C.searchExercises({equipment:C.equipment[equipmentIndex],query,muscle:query.trim()?'':muscle})});},
 pick(e){const id=e.detail.id||e.currentTarget.dataset.id;const muscle=C.muscles.find(m=>m.id===id);if(!muscle)return;this.setData({muscle:id,muscleName:muscle.name,selected:[id],side:muscle.side});this.filter();},
 side(e){const side=e.currentTarget.dataset.side;const selected=C.muscles.find(m=>m.id===this.data.muscle);if(selected.side!==side)this.pick({detail:{id:side==='back'?'upperback':'chest'}});else this.setData({side});},
 equipment(e){this.setData({equipmentIndex:Number(e.detail.value)});this.filter();},
 search(e){this.setData({query:e.detail.value});this.filter();},
 showDetail(e){const ex=C.byId(e.currentTarget.dataset.id);if(ex)wx.navigateTo({url:'/'+ex.media.pack+'/detail?id='+ex.id});},closeDetail(){this.setData({detail:null});},noop(){},
 train(){const muscle=C.muscles.find(m=>m.id===this.data.muscle);getApp().globalData.selectedLift=muscle.lift;wx.switchTab({url:'/pages/today/today'});}
});
