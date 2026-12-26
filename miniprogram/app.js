const {createStore}=require('./lib/store');
const {wechatStorage}=require('./lib/wechat-storage');
App({store:createStore(wechatStorage(wx)),globalData:{selectedLift:null}});
