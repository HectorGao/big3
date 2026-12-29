// Emit a clean developer-tools import root. Never zip a working directory or local credentials.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.release-artifacts');
const app=require('../miniprogram/app.json'),media=require('../miniprogram/lib/media-manifest');
const project=require('../project.config.json'),release=require('../miniprogram/lib/release');
assert.equal(release.version,require('../package.json').version);
assert.equal(project.miniprogramRoot,'miniprogram/');
const files=new Set(['app.js','app.json','app.wxss','sitemap.json','assets/equipment.jpg']);
for(const tab of app.tabBar.list){files.add(tab.iconPath);files.add(tab.selectedIconPath);}
for(const name of ['lead-squat','lead-bench','lead-deadlift','brand','arrow'])files.add('assets/'+name+'.png');
const pages=new Set([...app.pages,...app.subPackages.flatMap(pack=>pack.pages.map(page=>pack.root+'/'+page))]);
for(const name of pages){
 const json=JSON.parse(fs.readFileSync(path.join(root,'miniprogram',name+'.json'),'utf8'));
 for(const value of Object.values(json.usingComponents||{})){
  assert.match(value,/^\/components\/[a-z-]+\/[a-z-]+$/);pages.add(value.slice(1));
 }
 for(const ext of ['js','json','wxml','wxss'])files.add(name+'.'+ext);
}
for(const item of Object.values(media))files.add(item.path.slice(1));
for(const file of files){
 if(!file.endsWith('.js'))continue;
 const js=fs.readFileSync(path.join(root,'miniprogram',file),'utf8');
 for(const ref of js.matchAll(/require\(['"]([^'"]+)['"]\)/g)){
  assert.ok(ref[1].startsWith('.'),'Unexpected package: '+ref[1]);
  files.add(path.posix.normalize(path.posix.join(path.posix.dirname(file),ref[1]+'.js')));
 }
}
fs.mkdirSync(out,{recursive:true});
const stage=fs.mkdtempSync(path.join(out,'wechat-'));
const config={description:project.description,miniprogramRoot:'miniprogram/',compileType:'miniprogram',appid:'touristappid',
 projectname:release.version.includes('-beta')?project.projectname+'-bento-beta':project.projectname,setting:project.setting,packOptions:{ignore:[],include:[]}};
fs.writeFileSync(path.join(stage,'project.config.json'),JSON.stringify(config,null,2)+'\n');
fs.copyFileSync(path.join(root,'docs/licenses/lucide.txt'),path.join(stage,'LICENSE.lucide'));
const entries=['project.config.json','LICENSE.lucide'];
for(const file of [...files].sort()){
 assert.match(file,/^[a-z0-9_/-]+\.(js|json|wxml|wxss|jpg|png)$/);
 const relative='miniprogram/'+file,source=path.join(root,relative),target=path.join(stage,relative);
 assert.equal(fs.realpathSync(source),source);
 fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);
 entries.push(relative);
}
const archive=stage+'.zip';
execFileSync('zip',['-q','-X',archive,...entries],{cwd:stage});
execFileSync('unzip',['-tq',archive]);
assert.deepEqual(execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n'),entries);
const sha=crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
console.log('Verified WeChat import project: '+stage+'\nVerified WeChat ZIP: '+archive+'\n'+entries.length+' files, SHA-256 '+sha);
