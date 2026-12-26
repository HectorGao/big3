// The APK loads this adapter in place of the website's account, server and message clients.
globalThis.MuscleSync={
 offline:true,
 driver:()=>({
   getStorageSync(key){
     const raw=IronStorage.read(key);
     if(raw==='')throw Error('无法读取手机中的训练档案，请检查存储空间，暂勿卸载应用。');
     return raw==null?localStorage.getItem(key):raw;
   },
   setStorageSync(key,raw){
     if(!IronStorage.write(key,raw))throw Error('未能确认保存。请保留当前页面，检查剩余空间和 5 MB 的档案上限后重试。');
   }
 })
};
window.loadIronBackup=()=>{
 const raw=IronBackup.take(),box=document.querySelector('#backup');
 if(!box)return;
 try{
   const info=MuscleStore.backupInfo(raw);
   box.value=raw;
   document.querySelector('#backup-area').hidden=false;
   document.querySelector('#paste-backup').open=false;
   document.querySelector('#backup-summary').textContent='备份中有 '+info.records+' 条记录'+
     (info.latest?' · 最近训练 '+info.latest:'')+(info.draft?' · 含训练草稿':'');
   document.querySelector('[data-action="import"]').scrollIntoView({block:'center'});
   toast('已读取 '+info.records+' 条记录，确认恢复后才会替换本机数据。');
 }catch(e){box.value='';document.querySelector('#backup-summary').textContent=e.message;}
};
window.addEventListener('error',()=>{
 const el=document.getElementById('app');
 if(el&&!el.children.length)el.textContent='无法打开训练页面，请更新系统 WebView 后重试。请勿清除应用数据。';
});
document.addEventListener('input',event=>{
 if(event.target.id==='backup')document.querySelector('#backup-summary').textContent='恢复前将验证内容，请先备份当前档案。';
});
document.addEventListener('DOMContentLoaded',()=>{
 const release=MuscleRelease;
 document.querySelector('.version-chip').textContent='v'+release.version;
 document.querySelector('.version-footer').textContent=release.name+' v'+release.version+' · 安卓离线版';
 document.addEventListener('click',event=>{
   const action=event.target.closest('[data-action]')?.dataset.action;
   if(action==='version')showDialog('<div class="dialog-heading"><h2>举个铁子 · v'+release.version+'</h2>'+
     button('关闭','close','outline')+'</div><p>安卓离线版 · '+release.date+'</p><ul>'+
     release.changes.map(text=>'<li>'+esc(text)+'</li>').join('')+'</ul>');
   if(action==='open-backup')IronBackup.open();
 });
});
