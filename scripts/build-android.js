// Use the SDK toolchain directly. No build plugins, account service or external runtime assets.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),android=path.join(root,'android'),dist=path.join(root,'dist');
const release=require('../dist/release.json'),version=require('../package.json').version;
const env=process.env,home=os.homedir(),sdk=env.ANDROID_HOME||env.ANDROID_SDK_ROOT||
 [path.join(home,'Library/Android/sdk'),path.join(home,'Android/Sdk'),path.join(home,'Library/Caches/jugetiezi-android/sdk')]
  .find(dir=>fs.existsSync(path.join(dir,'platforms/android-36/android.jar')));
if(!sdk)throw Error('Set ANDROID_HOME to an SDK with platform android-36 and build-tools 36.0.0');
const jar=path.join(sdk,'platforms/android-36/android.jar');
const tool=name=>path.join(sdk,'build-tools',env.BIG3_BUILD_TOOLS||'36.0.0',name);
const run=(file,args,options={})=>execFileSync(file,args,{cwd:root,stdio:'inherit',...options});
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const output=path.join(root,'.release-artifacts');
fs.mkdirSync(output,{recursive:true});
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'jugetiezi-android-'));
const temp=name=>path.join(stage,name);
const [major,minor,patch]=version.split('-')[0].split('.').map(Number);
const code=String(major*1000000+minor*1000+patch);
assert.equal(version,release.app.version);
assert.equal(release.dataStorage,'local-device-only');
assert.equal(release.app.build,require('../miniprogram/lib/release').build);
run(process.execPath,['scripts/check-web.js']);
const includes=new Set(['preview/index.html','preview/style.css','preview/workbench.css','preview/routines.css',
 'preview/motion.css','preview/bento.css','preview/bento-ui.js','miniprogram/lib/bento.js',
 'miniprogram/assets/lead-squat.png','miniprogram/assets/lead-bench.png','miniprogram/assets/lead-deadlift.png',
 'preview/app.js','preview/coach-ui.js','preview/workbench.js','preview/routines.js',
 'preview/drag-sort.js','vendor/lucide.js','vendor/LICENSE.lucide']);
function write(file,bytes){
 const to=temp('assets/www/'+file);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,bytes);
}
function offlineIndex(html){
 const page=html
  .replace(/<script>[^<]+<\/script>/g,'')
  .replace(/<script src="[^"]*\/(?:echo-settings|account-ui|board|site-settings)\.js[^"]*"><\/script>/g,'')
  .replace(/<script src="\.\/sync\.js[^"]*"><\/script>/,'<script src="./offline.js"></script>')
  .replace(/<link rel="stylesheet" href="\.\/(?:board|echo-admin)\.css[^"]*">/g,'')
  .replace(/<button class="(?:outline community-trigger|account-trigger)"[^>]*>.*?<\/button>/g,'')
  .replace('<head>',`<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'">`)
  .replace('</head>','<link rel="stylesheet" href="./offline.css"></head>');
 assert.ok(!page.includes('<script>')&&page.includes('src="./offline.js"')&&!page.includes('account-trigger')&&!page.includes('community-trigger'));
 return page;
}
for(const file of Object.keys(release.files)){
 if(!includes.has(file)&&!/^miniprogram\/lib\/(anatomy|catalog|media-manifest|planner|release|routines|science|coach|store)\.js$/.test(file)
   &&!/^(?:miniprogram\/(?:media-[a-z-]+\/)?assets|preview\/thumbs)\/[a-zA-Z0-9_-]+\.jpg$/.test(file))continue;
 const bytes=fs.readFileSync(path.join(dist,file));
 write(file,file==='preview/index.html'?offlineIndex(bytes.toString()):bytes);
}
for(const file of ['offline.js','offline.css'])write('preview/'+file,fs.readFileSync(path.join(android,file)));
const index=fs.readFileSync(temp('assets/www/preview/index.html'),'utf8');
for(const m of index.matchAll(/(?:href|src)="([^"]+)"/g)){
 if(m[1].startsWith('#'))continue;
 const target=path.resolve(temp('assets/www/preview'),m[1].split('?')[0]);
 assert.ok(target.startsWith(temp('assets/www/'))&&fs.existsSync(target),m[1]);
}
for(const [id,media] of Object.entries(require('../miniprogram/lib/media-manifest'))){
 assert.ok(fs.existsSync(temp('assets/www/miniprogram/'+media.path)),id);
 assert.ok(fs.existsSync(temp('assets/www/preview/thumbs/'+id+'.jpg')),id+' thumbnail');
}
run(tool('aapt2'),['compile','--dir',path.join(android,'res'),'-o',temp('res.zip')]);
run(tool('aapt2'),['link','-I',jar,'--manifest',path.join(android,'AndroidManifest.xml'),'--min-sdk-version','26',
 '--target-sdk-version','36','--version-name',version,'--version-code',code,'-A',temp('assets'),'-o',temp('unsigned.apk'),temp('res.zip')]);
fs.mkdirSync(temp('classes'));fs.mkdirSync(temp('dex'));
run('javac',['-encoding','UTF-8','-source','8','-target','8','-bootclasspath',tool('core-lambda-stubs.jar')+path.delimiter+jar,'-d',temp('classes'),
 path.join(android,'src/com/hectorgao/jugetiezi/MainActivity.java')]);
run('jar',['cf',temp('classes.jar'),'-C',temp('classes'),'.']);
run(tool('d8'),['--release','--min-api','26','--lib',jar,'--output',temp('dex'),temp('classes.jar')]);
run('zip',['-q','-j',temp('unsigned.apk'),temp('dex/classes.dex')]);
run(tool('zipalign'),['-p','4',temp('unsigned.apk'),temp('aligned.apk')]);

// Keep a durable, private install key between local builds. Never regenerate only half of it.
const keyDir=path.join(home,'.android','jugetiezi-local');
const external=!!(env.BIG3_KEYSTORE||env.BIG3_KEYSTORE_PASSWORD_FILE||env.BIG3_KEY_ALIAS);
if(external&&!(env.BIG3_KEYSTORE&&env.BIG3_KEYSTORE_PASSWORD_FILE&&env.BIG3_KEY_ALIAS))throw Error('Set all three signing variables');
const key=external?path.resolve(env.BIG3_KEYSTORE):path.join(keyDir,'signing.p12');
const pass=external?path.resolve(env.BIG3_KEYSTORE_PASSWORD_FILE):path.join(keyDir,'store-password');
const alias=external?env.BIG3_KEY_ALIAS:'jugetiezi';
if(!external&&!fs.existsSync(key)&&!fs.existsSync(pass)){
 fs.mkdirSync(keyDir,{recursive:true,mode:0o700});
 fs.writeFileSync(pass,crypto.randomBytes(36).toString('base64')+'\n',{flag:'wx',mode:0o600});
 run('keytool',['-genkeypair','-storetype','PKCS12','-keystore',key,'-storepass:file',pass,
  '-keyalg','RSA','-keysize','3072','-alias',alias,'-validity','10000','-dname','CN=Jugetiezi Local']);
 fs.chmodSync(key,0o600);
}
if(!fs.existsSync(key)||!fs.existsSync(pass))throw Error('Incomplete signing material. Restore the original key and password file.');
const signed=temp('signed.apk');
run(tool('apksigner'),['sign','--ks',key,'--ks-key-alias',alias,'--ks-pass','file:'+pass,
 '--v4-signing-enabled','false','--out',signed,temp('aligned.apk')]);
run(tool('apksigner'),['verify','--verbose',signed]);
run(tool('zipalign'),['-c','-p','4',signed]);
const manifest=run(tool('aapt2'),['dump','badging',signed],{stdio:'pipe',encoding:'utf8'});
assert.ok(manifest.includes("name='com.hectorgao.jugetiezi'")&&manifest.includes("versionName='"+version+"'"));
assert.ok(!manifest.includes('uses-permission:'));
const hash=sha(fs.readFileSync(signed)),target=path.join(output,'jugetiezi-'+version+'-'+hash.slice(0,10)+'.apk');
fs.copyFileSync(signed,target);
console.log('Verified offline Android APK: '+target+'\nSHA-256 '+hash);
