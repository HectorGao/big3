const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../miniprogram/lib/planner'),K=require('../miniprogram/lib/coach'),S=require('../miniprogram/lib/store');
const source=process.env.PREVIEW_URL||'http://127.0.0.1:4196';
const first=source+'/preview/index.html?beta=1#overview';
const key='bento-sample-'+S.KEY,betaKey='bento-beta-'+S.KEY;
const shots=path.resolve(__dirname,'../playwright-report');
fs.mkdirSync(shots,{recursive:true});
const shot=(p,name)=>p.screenshot({path:path.join(shots,'bento-'+name+'.png'),animations:'disabled'});
const action=(p,name)=>p.locator('[data-action="'+name+'"]');
const state=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function layout(p){
 const box=await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);
 assert.ok(box[0]<=box[1]+1,'Horizontal scroll at '+box);
}
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
 try{
  for(const [width,height] of [[1280,720],[390,844],[320,690],[768,1024],[1024,768],[1440,900]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:width<800});
   const errors=[],api=[],dialogs=[];
   p.setDefaultTimeout(4500);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(r.url().includes('/api/'))api.push(r.url());});
   p.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
   await p.goto(first);
   assert.equal(await p.locator('.agenda-day').count(),0);
   assert.equal(await p.locator('.bento-pb strong').count(),3);
   await layout(p);await shot(p,'empty-'+width);
   await p.evaluate(k=>localStorage.setItem(k,'protected original'),S.KEY);
   await action(p,'free-log').click();
   await p.locator('#free-log-form [name="exercise"]').selectOption('plank');
   await p.locator('#free-log-form [name="reps"]').fill('45');
   await p.locator('#free-log-form button[type="submit"]').click();
   await p.locator('.saved-training').waitFor();
   const original=await p.evaluate(k=>localStorage.getItem(k),betaKey);
   assert.equal(JSON.parse(original).history.length,1);
   await p.getByRole('link',{name:'试用示例'}).click();
   await p.locator('.agenda-day').first().waitFor();await layout(p);
   if(width<=700)assert.ok((await p.locator('header.topbar').boundingBox()).height<70);
   assert.equal(await p.locator('.agenda-day').count(),3);
   const image=p.locator('.lead-tile img');
   await image.evaluate(img=>img.decode());
   const art=await image.boundingBox(),cta=await action(p,'resume').boundingBox();
   assert.ok(cta.x+cta.width<=art.x+6,'Button overlaps art at '+width);
   assert.ok(cta.y+cta.height<height-60);
   const n=await p.locator('.volume-column').count();assert.equal(n,8);
   if(width>=1000)assert.ok((await p.locator('.chart-tile').boundingBox()).y+(await p.locator('.chart-tile').boundingBox()).height<=height+1);
   await shot(p,'overview-'+width);
   await p.locator('#chart-lift').selectOption('bench');
   assert.equal(await p.locator('#chart-lift').inputValue(),'bench');
   await p.locator('.volume-column').last().click();
   assert.match(await p.locator('.week-detail').textContent(),/1650 kg·次/);
   await action(p,'week-detail').last().click();assert.equal(await p.locator('.week-detail').count(),0);
   await action(p,'browse-plan').click();
   await p.locator('#nav a[href="#overview"]').click();
   await p.locator('.agenda-day').nth(1).click();await action(p,'view-selected').click();
   assert.equal(await p.locator('#today-date').inputValue(),K.add(P.dateKey(),2));
   assert.equal(await p.locator('.lift-tile.active').getAttribute('data-lift'),'bench');
   assert.ok(await p.locator('[data-plan="bench"]').count()>0);
   const initial=(await state(p)).session;
   await p.locator('#nav a[href="#overview"]').click();
   await p.locator('#overview-date').fill(K.add(P.dateKey(),4));
   assert.equal((await state(p)).session.date,initial.date);
   await action(p,'resume').click();
   await p.locator('.focus-pane').waitFor();await layout(p);
   assert.equal(await p.locator('.focus-index').textContent(),'第 3 组');
   assert.equal((await state(p)).session.id,initial.id);
   assert.match(await p.locator('.focus-target').innerText(),/80 kg/);
   await shot(p,'workout-'+width);
   await p.locator('[data-current="weight"]').fill('77.5');
   await p.locator('[data-current="reps"]').fill('4');
   assert.equal(await p.locator('[data-set="2"][data-field="weight"]').inputValue(),'77.5');
   await p.reload();
   assert.equal(await p.locator('[data-current="reps"]').inputValue(),'4');
   await action(p,'complete-current').click();
   const edited=(await state(p)).session;
   assert.equal(edited.sets.filter(s=>s.done).length,3);assert.equal(edited.sets[2].targetWeight,80);
   assert.equal(edited.sets[2].targetReps,5);assert.equal(Number(edited.sets[2].weight),77.5);
   assert.equal(await p.locator('.focus-index').textContent(),'第 4 组');
   if(width===1280||width===390){
    const flag=p.locator('[data-row-flag="2"][data-flag="quality"]');
    await flag.uncheck();assert.match(await p.locator('.focus-done li').last().innerText(),/已标记/);
    await flag.check();assert.doesNotMatch(await p.locator('.focus-done li').last().innerText(),/已标记/);
   }
   await p.locator('[data-action="adjust-rest"][data-seconds="15"]').click();
   assert.equal((await state(p)).session.deadline,edited.deadline+15000);
   await action(p,'skip').click();assert.equal(await p.locator('#timer').isVisible(),false);
   await action(p,'complete-current').click();
   if(width===390){
    // Existing beta.1 draft, before the introduction of starter metadata.
    await p.evaluate(key=>{
     const d=JSON.parse(localStorage.getItem(key));
     d.session.sets=d.session.sets.map(({starter,...r})=>r);
     localStorage.setItem(key,JSON.stringify(d));
    },key);
    await p.reload();
   }
   const weight=p.locator('[data-current="weight"]'),reps=p.locator('[data-current="reps"]');
   const detail=p.locator('[data-set="4"][data-field="weight"]');
   assert.match(await p.locator('.focus-target').innerText(),/起始参考[\s\S]*3 kg\/只/);
   assert.doesNotMatch(await p.locator('#app').innerText(),/先试重|待试重|重量待定|先示重/);
   assert.equal(await weight.inputValue(),'3');assert.equal(await reps.inputValue(),'10');
   assert.equal(await detail.inputValue(),'3');assert.equal((await state(p)).session.sets[4].weight,'');
   await p.evaluate(()=>window.scrollTo(0,0));
   await layout(p);await shot(p,'starter-'+width);
   if(width<=390){
    const done=await action(p,'complete-current').boundingBox(),nav=await p.locator('#nav').boundingBox();
    assert.ok(done.height>=44&&done.y+done.height<=nav.y,'Complete remains above navigation at '+width);
   }
   await action(p,'focus-trial').click();
   const trial=p.locator('#calibration-form');
   assert.equal(await trial.locator('[name="weight"]').inputValue(),'3');
   if(width===768){
    await trial.locator('[name="weight"]').fill('2.5');await trial.locator('[name="quality"]').check();
    await trial.locator('button[type="submit"]').click();
    assert.equal((await state(p)).calibrations.length,1);assert.equal(await weight.inputValue(),'2.5');
    assert.equal((await state(p)).session.sets.filter(s=>s.done).length,4);
   }else{
    const beforeCancel=await state(p);
    await p.locator('#detail [data-action="close"]').click();
    assert.deepEqual(await state(p),beforeCancel,'Cancelling an optional trial preserves the entire draft');
   }
   const recordWorkingSet=width===390||width===1280;
   if(recordWorkingSet){
    await weight.fill('');await p.reload();assert.equal(await weight.inputValue(),'');
    await action(p,'complete-current').click();
    assert.equal((await state(p)).session.sets.filter(s=>s.done).length,4);
    await weight.fill('2.5');assert.equal(await detail.inputValue(),'2.5');
    assert.equal(await reps.inputValue(),'10');
    await reps.fill('11');await p.reload();assert.equal(await weight.inputValue(),'2.5');
    await action(p,'complete-current').click();
    assert.equal(await weight.inputValue(),'2.5');assert.match(await p.locator('.focus-target').innerText(),/上组实际/);
    const stored=await state(p),set=stored.session.sets[4];
    assert.equal(stored.calibrations.length,0);assert.equal(Number(set.weight),2.5);
    const quality=p.locator('[data-row-flag="4"][data-flag="quality"]');
    const next=p.locator('[data-set="5"][data-field="weight"]');
    await quality.uncheck();
    assert.equal(await weight.inputValue(),'');assert.equal(await next.inputValue(),'');
    await quality.check();
    assert.equal(await weight.inputValue(),'2.5');assert.equal(await next.inputValue(),'2.5');
    assert.equal(Number(set.reps),11);assert.equal(set.targetWeight,null);
    const setSummary=p.locator('.set-row').filter({has:detail}).locator('.set-target strong');
    assert.match(await setSummary.innerText(),/实际完成 · 2.5 kg\/只 × 11 次\/侧/);
    assert.equal(stored.session.sets[5].weight,'');assert.equal(stored.session.sets[5].done,false);
    // Reopening a completed row invalidates the value copied from it.
    await detail.fill('2');
    assert.equal(await weight.inputValue(),'2');
    assert.equal(await next.inputValue(),'3');
    assert.match(await setSummary.innerText(),/起始参考/);
    assert.match(await p.locator('.set-row').filter({has:next}).locator('.set-target strong').innerText(),/起始参考 · 3 kg/);
    await action(p,'complete-current').click();
    assert.equal(await weight.inputValue(),'2');assert.equal(await next.inputValue(),'2');
   }
   await p.locator('[data-action="direct-load"][data-id="split"]').click();
   await p.locator('#direct-load-form').waitFor();await p.locator('#detail [data-action="close"]').click();
   await action(p,'focus-finish').click();await p.locator('.saved-training').waitFor();
   await layout(p);await shot(p,'saved-'+width);
   const saved=await state(p);assert.equal(saved.session,null);assert.equal(saved.history[0].sets.length,recordWorkingSet?5:4);
   assert.equal(Number(saved.history[0].sets[2].reps),4);
   assert.match(dialogs[0],/实际日期/);
   await action(p,'reset-sample').click();
   await p.locator('.lead-tile [data-action="resume"]').waitFor();
   assert.equal((await state(p)).session.sets.filter(s=>s.done).length,2);
   if(width===390){
    const yesterday=K.add(P.dateKey(),-1);
    await p.evaluate(({key,yesterday})=>{
     const d=JSON.parse(localStorage.getItem(key));
     d.session.date=yesterday;
     localStorage.setItem(key,JSON.stringify(d));
    },{key,yesterday});
    await p.reload();await p.getByRole('button',{name:'查看草稿',exact:true}).click();
    assert.equal(await action(p,'complete-current').count(),0);
    assert.equal(await p.locator('#actual-date').inputValue(),yesterday);
    await action(p,'focus-finish').click();await p.locator('.saved-training').waitFor();
    assert.equal((await state(p)).history[0].date,yesterday);
    await action(p,'reset-sample').click();await p.locator('.lead-tile [data-action="resume"]').waitFor();
   }
   if([320,390,768,1280].includes(width)){
    for(const page of ['history','profile','atlas']){
     await p.locator('#nav a[href="#'+page+'"]').click();
     await p.locator('body[data-screen="'+page+'"]').waitFor();
     await layout(p);await shot(p,page+'-'+width);
    }
   }
   await p.getByRole('link',{name:/退出示例/}).click();
   await action(p,'free-log').waitFor();
   assert.equal(await p.locator('.agenda-day').count(),0);
   assert.equal(await p.evaluate(k=>localStorage.getItem(k),S.KEY),'protected original');
   assert.equal(await p.evaluate(k=>localStorage.getItem(k),betaKey),original);
   assert.deepEqual(api,[]);assert.deepEqual(errors,[]);
   console.log('PASS Bento '+width+': agenda, preview, isolated demo, draft, targets, countdown, direct entry and partial save');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
