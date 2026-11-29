const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../miniprogram/lib/planner'),Store=require('../miniprogram/lib/store');
const url=process.env.PREVIEW_URL||'http://127.0.0.1:4173',today=P.dateKey();
const fixture={...Store.empty(),version:3,
 profile:{age:30,weight:75,experience:'trained',goal:'strength',days:[1,3,5],increment:2.5,pb:{deadlift:{weight:150,reps:1,date:today}}},
 feedback:[{date:today,fatigue:1,pain:false,soreness:{}}]};

(async()=>{
 fs.mkdirSync('playwright-report',{recursive:true});
 const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
 try{
  for(const width of [390,1280]){
   const p=await browser.newPage({viewport:{width,height:900}}),errors=[];
   p.on('pageerror',error=>errors.push(error.message));
   p.on('dialog',d=>d.accept());
   const qa='library-'+width,key='three-lift-v1-qa-'+qa;
   const action=(name,filter='')=>p.locator(`[data-action="${name}"]${filter}`);
   const card=id=>p.locator(`[data-library-exercise="${id}"]`);
   const active=id=>p.locator(`[data-workout-exercise="${id}"]`);
   await p.goto(url+'/preview/index.html?qa='+qa+'#atlas');
   await p.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture});
   await p.reload();
   assert.equal(await p.evaluate(()=>data.version),4);
   assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).version,key),3);
   await p.locator('#search').fill('六角杠硬拉');
   await card('trap-bar-deadlift').waitFor();
   await card('trap-bar-deadlift').locator('img').evaluate(img=>img.decode());
   assert.match(await card('trap-bar-deadlift').locator('img').getAttribute('src'),/^\.\/thumbs\//);
   await action('detail','[data-id="trap-bar-deadlift"]').click();
   await p.locator('#teaching-image').evaluate(img=>img.decode());
   assert.match(await p.locator('#teaching-image').getAttribute('src'),/media-extra-a/);
   await action('figure-next').click();
   assert.match(await p.locator('#phase-label').textContent(),/^2 \/ 3/);
   await action('close').click();

   await p.locator('#nav a[href="#today"]').click();
   await action('lift','[data-lift="deadlift"]').click();
   await p.locator('#free-mode').selectOption('intensity');
   await action('replace','[data-id="row"]').click();
   assert.equal(await p.locator('#detail [data-library-exercise]').first().getAttribute('data-library-exercise'),'row');
   assert.ok(await p.locator('[data-action="picker-muscle"][data-id="back"].target-muscle').count());
   assert.ok((await p.locator('#picker-results [data-library-exercise]').count())<=3);
   await p.locator('#picker-search').fill('器械胸托划船');
   await card('machine-chest-supported-row').locator('[data-action="picker-detail"]').click();
   await p.locator('#teaching-image').evaluate(img=>img.decode());
   await action('back-picker').click();
   assert.equal(await p.locator('#picker-search').inputValue(),'器械胸托划船');
   assert.equal(await p.locator('#detail').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await p.screenshot({path:`playwright-report/library-picker-${width}.png`});
   await action('close').click();

   await action('pick-backup','[data-id="row"]').click();
   await p.locator('#picker-search').fill('器械胸托划船');
   await action('picker-select','[data-id="machine-chest-supported-row"]').click();
   await action('start').click();
   await p.reload();
   assert.equal(await p.evaluate(qa=>JSON.parse(localStorage.getItem('three-lift-v1-v3-backup-qa-'+qa)).version,qa),3);
   await active('row').locator('[data-action="direct-load"]').click();
   await p.locator('#direct-load-form [name="weight"]').fill('30');
   await p.locator('#direct-load-form [type="submit"]').click();
   await active('row').locator('[data-action="toggle-set"]').first().click();
   const finished=await p.evaluate(()=>data.session.sets.find(row=>row.exercise==='row'&&row.done));
   await active('row').locator('[data-action="active-backup"]').click();
   await active('machine-chest-supported-row').waitFor();
   assert.equal(await active('deadlift').locator('[data-action="active-replace"]').count(),0);
   const after=await p.evaluate(()=>data.session.sets);
   assert.deepEqual(after.filter(row=>row.exercise==='row'),[finished]);
   const fresh=after.find(row=>row.exercise==='machine-chest-supported-row');
   assert.equal(fresh.weight,'');
   assert.equal(fresh.replacesExerciseId,'row');
   assert.equal(fresh.calibrationRequired,true);
   await p.screenshot({path:`playwright-report/library-active-${width}.png`});
   await action('finish').click();
   assert.equal(await p.evaluate(()=>data.history[0].sets.length),1);

   await p.locator('a[href="#profile"]').click();
   await p.locator('[name="useEquipmentDetails"]').check();
   await p.locator('[name="equipmentDetails"][value="lying-curl"]').uncheck();
   await p.locator('#profile-form [type="submit"]').click();
   assert.equal(await p.evaluate(()=>data.profile.equipmentDetails.includes('lying-curl')),false);
   await p.locator('#nav a[href="#today"]').click();
   await action('manual').first().click();
   await p.locator('#retro-import-form [type="submit"]').click();
   await action('add-retro-exercise').click();
   await p.locator('#picker-search').fill('单腿倒蹬');
   await action('picker-select','[data-id="single-leg-press"]').click();
   const retro=p.locator('[data-retro-exercise="single-leg-press"]');
   assert.match(await retro.textContent(),/实际次数（次\/侧）/);
   assert.equal(await retro.locator('[data-field="weight"]').inputValue(),'');
   assert.equal(await retro.locator('[data-field="done"]').isChecked(),false);
   assert.equal(await p.evaluate(()=>data.history.length),1);
   assert.equal(await p.locator('#detail').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(errors,[]);
   await p.close();
   console.log(`PASS ${width}px: v3 import, aliases, thumbnails, retained picker filters, backup after reload, completed rows, equipment details, per-side backfill`);
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
