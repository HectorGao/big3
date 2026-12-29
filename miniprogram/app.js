const Bento=require('./lib/bento');
const {wechatStorage}=require('./lib/wechat-storage');
const driver=wechatStorage(wx);
App({
 store:Bento.localStore(driver),globalData:{selectedLift:null},demo:false,
 title(name){wx.setNavigationBarTitle({title:name+(this.demo?' · 示例':' · Beta')});},
 switchArchive(demo){
  const previous={store:this.store,globalData:this.globalData,demo:this.demo};
  try{
   const store=Bento.localStore(driver,demo);
   store.load();
   this.store=store;this.demo=demo;this.globalData={selectedLift:null};
   // Start fresh page instances so a tab cannot submit an old form into the other archive.
   wx.reLaunch({url:'/pages/overview/overview',fail:()=>{
    Object.assign(this,previous);wx.showToast({title:'切换失败，原档案已保留',icon:'none'});
   }});
  }catch(error){wx.showModal({title:'无法打开档案',content:error.message,showCancel:false});}
 }
});
