// wx.setStorageSync is limited to 1 MB per key. Keep existing small archives readable.
// For large ones, commit a pointer only after the new local copy can be read back.
const fileKind='jugetiezi-local-v1';
function localFile(wx,key,slot){
 if(!/^[a-z0-9-]+$/.test(key)||![0,1].includes(slot)||!wx.env?.USER_DATA_PATH)throw Error('无法访问本机档案目录');
 return wx.env.USER_DATA_PATH+'/'+key+'-'+slot+'.json';
}
function wechatStorage(wx){
 return {
  getStorageSync(key){
   const stored=wx.getStorageSync(key);
   if(stored?.kind!==fileKind)return stored;
   try{
    const raw=wx.getFileSystemManager().readFileSync(localFile(wx,key,stored.slot),'utf8');
    if(typeof raw==='string'&&raw.length===stored.length)return raw;
   }catch{/* Do not fall back to an empty archive on read failure. */}
   throw Error('本地档案读取失败，原文件未覆盖。请检查存储空间并重新打开小程序。');
  },
  setStorageSync(key,raw){
   if(typeof raw!=='string'||raw.length<220000)return wx.setStorageSync(key,raw);
   const prior=wx.getStorageSync(key);
   const slot=prior?.kind===fileKind&&prior.slot===0?1:0;
   try{
    const fs=wx.getFileSystemManager(),path=localFile(wx,key,slot);
    fs.writeFileSync(path,raw,'utf8');
    if(fs.readFileSync(path,'utf8')!==raw)throw Error('档案写入不完整');
    wx.setStorageSync(key,{kind:fileKind,slot,length:raw.length});
   }catch{throw Error('档案写入失败，原数据已保留。请检查手机存储空间后重试。');}
  }
 };
}
module.exports={wechatStorage};
