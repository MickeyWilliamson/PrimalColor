import {readFile} from 'node:fs/promises';
import {timingSafeEqual} from 'node:crypto';
import worker from '../worker/index.js';
import {test,expect} from '@playwright/test';
import {GameSim} from '../src/sim/gameSim.js';
import {preset} from '../src/dev/towerProfiles.js';
import {observeMatch} from '../src/dev/matchStats.js';
import {validReport,playtests} from '../worker/playtests.js';
import {reserveIncoming} from '../src/sim/reinforcement.js';

test('reserve inbound slots, leave troops home, resume rallies and allow attacks',()=>{
  for(const rule of ['open','strict','reserve','rallies']){
    const tuning={...preset('Tower identity'),reinforcements:rule};
    const sim=new GameSim({tuning,seed:'slots',disableAi:true});
    const [home,enemy,ally]=sim.towers;
    ally.owner=home.owner;
    sim.grantTroops(ally.id,ally.softCap-2);
    const launch=rally=>sim.dispatchWave(home.owner,[home.id],ally.id,1,{isRally:rally});
    sim.grantTroops(home.id,30);
    const start=home.garrison;
    const sent=launch(true);
    expect(sent).toBe(rule==='open'?start:2);
    if(rule==='open')continue;
    expect(home.garrison).toBe(start-2);
    expect(launch(true)).toBe(0);
    reserveIncoming(sim);
    sim._stepTowerSpawning(2);
    expect(ally.garrison).toBe(ally.softCap-2);
    sim.troops.find(t=>t.state==='transit').alive=false;
    expect(launch(true)).toBe(1);
    if(rule==='strict'){
      expect(launch(false)).toBe(0);
      sim.grantTroops(enemy.id,100);
      expect(sim.dispatchWave(home.owner,[home.id],enemy.id,1)).toBeGreaterThan(0);
    } else if(rule==='reserve')expect(launch(false)).toBe(Math.ceil(ally.softCap*.25));
    else expect(launch(false)).toBeGreaterThan(10);
  }
});

test('report events, closed schema and separate upload/read permissions',async()=>{
  const sim=new GameSim({seed:'test',disableAi:true});
  const log=observeMatch(sim,{id:crypto.randomUUID(),source:'solo',at:Date.now(),map:'classic_triad'});
  const [home,enemy]=sim.towers;
  sim.dispatchWave(home.owner,[home.id],enemy.id,.5);
  log.sample(sim.drainEvents());
  sim.elapsed=4;
  log.sample([{type:'capture',newOwner:home.owner,oldOwner:enemy.owner,towerId:enemy.id}]);
  const report={...log.finish('victory',3),attempt:1,personalBest:true};
  expect(report.stats.converted).toBe(1);
  expect(report.stats.firstAttack).toBe(0);
  expect(validReport(report)).toBeTruthy();
  expect(validReport({...report,room:'private'})).toBeFalsy();
  expect(validReport({...report,map:'private'})).toBeFalsy();
  const write='w'.repeat(40),read='r'.repeat(40);
  // Run production SQL against real SQLite in CI. Only adapt D1's method names
  // and the Workers-specific Web Crypto extension.
  const {DatabaseSync}=await import('node:sqlite');
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(await readFile(new URL('../migrations/0001_playtests.sql',import.meta.url),'utf8'));
  const db={
    prepare(sql){
      const query=sqlite.prepare(sql);
      return {bind(...v){return {run:()=>query.run(...v),all:()=>({results:query.all(...v)})};},
        first:()=>query.get(),run:()=>query.run()};
    },
    batch:async statements=>statements.map(q=>q.run())
  };
  const env={PLAYTEST_DB:db,PLAYTEST_HOST:'play.test',PLAYTEST_WRITE:write,PLAYTEST_READ:read};
  const call=(key,payload,config=env)=>{
    const body=JSON.stringify(payload);
    const req=new Request('https://play.test/api/playtests',{method:body?'POST':'GET',body,
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Content-Length':String(body?.length||0)}});
    return playtests(req,config);
  };
  const orig=crypto.subtle.timingSafeEqual;
  crypto.subtle.timingSafeEqual=timingSafeEqual;
  try {
    expect((await call(read,undefined,{})).status).toBe(503);
    expect((await call(write)).status).toBe(401);
    expect((await call(read,report)).status).toBe(401);
    expect((await call(write,{...report,player:'x'})).status).toBe(422);
    expect((await call(write,report)).status).toBe(200);
    expect((await call(write,report)).status).toBe(200);
    expect((await (await call(read)).json()).reports).toEqual([report]);
    sqlite.exec('UPDATE playtests SET received=0');
    expect((await (await call(read)).json()).reports).toEqual([]);
    await worker.scheduled({},env);
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM playtests').get().n).toBe(0);
  } finally {
    if(orig)crypto.subtle.timingSafeEqual=orig;
    else delete crypto.subtle.timingSafeEqual;
    sqlite.close();
  }
});

async function settings(page){
  await page.locator('#btn-start-settings').tap();
  if(!await page.locator('#btn-workshop').isVisible())
    for(let i=0;i<5;i++)await page.locator('#settings-title').tap();
}
test('opt in, play the selected Workshop rules, inspect results without unlocking, opt out',async({page},info)=>{
  test.setTimeout(75000);
  const uploads=[];
  page.on('request',r=>{if(r.url().includes('/api/playtests'))uploads.push(r.url());});
  await page.setViewportSize({width:402,height:874});
  await page.goto('/');
  await settings(page);
  await page.locator('#btn-log').tap();
  const log=page.locator('.play-log');
  await expect(log.locator('.record')).toHaveAttribute('aria-pressed','false');
  await log.locator('.record').tap();
  await log.getByLabel('Close log').tap();
  await page.locator('#btn-workshop').tap();
  await page.getByRole('button',{name:'Tower identity'}).tap();
  await page.getByRole('button',{name:'Cap both'}).tap();
  await page.getByRole('button',{name:'Apply to tests'}).tap();
  await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    GameSim.prototype.step=function(){
      if(this.status!=='playing')return;
      this.elapsed=45;
      this.status='victory';
      this.winnerFaction=this.playerFaction;
      this.emit({type:'game_over',status:'victory',winner:this.playerFaction});
    };
  });
  const saved=()=>page.evaluate(()=>localStorage.getItem('primal_color_progress_v2'));
  const before=await saved();
  await page.locator('#btn-trial').tap();
  await expect(page.locator('#screen-gameover')).toBeVisible({timeout:15000});
  expect(await saved()).toBe(before);
  await page.locator('#btn-gameover-setup').tap();
  await settings(page);
  await page.locator('#btn-log').tap();
  await log.locator('.matches summary').first().tap();
  await expect(log).toContainText('Custom / Cap both');
  await expect(log.locator('.scores')).toContainText('100%');
  await expect(log.locator('.territory')).toBeVisible();
  const [download]=await Promise.all([page.waitForEvent('download'),log.locator('.download').tap()]);
  const file=JSON.parse(await readFile(await download.path(),'utf8'));
  expect(file.reports).toHaveLength(1);
  expect(file.reports[0].match.rule).toBe('strict');
  expect(validReport(file.reports[0].match)).toBeTruthy();
  await page.screenshot({path:info.outputPath('local-report.png')});
  await log.locator('.record').tap();
  await expect(log.locator('.record')).toHaveAttribute('aria-pressed','false');
  expect(uploads).toEqual([]);
});

test('only consented games queue, retry without seeds, stop on opt-out',async({page})=>{
  const posts=[];
  let canSend=false;
  await page.route('**/api/playtests*',async route=>{
    if(route.request().method()==='POST'){
      posts.push(route.request().postDataJSON());
      if(!canSend)return route.abort();
    }
    await route.fulfill({json:{ok:true}});
  });
  await page.goto('/');
  const save=()=>page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    const log=await import('/src/dev/playLog.js');
    const sim=new GameSim({seed:'LOCAL',disableAi:true});
    log.beginLog(sim,'solo','classic_triad','LOCAL');
    for(let n=0;n<20;n++){sim.step(1/60);log.sampleLog(sim.drainEvents());}
    log.finishLog('restart');
    log.finishLog('left');
    return log.records().length;
  });
  expect(await save()).toBe(0);
  await page.evaluate(async()=>{(await import('/src/dev/playLog.js')).setRecording(true);});
  expect(await save()).toBe(1);
  await page.evaluate(async()=>{await (await import('/src/dev/playLog.js')).share('test-invite');});
  expect(await save()).toBe(2);
  await expect.poll(()=>posts.length).toBe(1);
  expect(validReport(posts[0])).toBeTruthy();
  expect(JSON.stringify(posts[0])).not.toContain('LOCAL');
  await page.reload();
  const pending=()=>page.evaluate(async()=>(await import('/src/dev/playLog.js')).records().filter(r=>r.pending).length);
  expect(await pending()).toBe(1);
  canSend=true;
  await page.evaluate(async()=>{await (await import('/src/dev/playLog.js')).share('test-invite');});
  expect(await pending()).toBe(0);
  expect(posts[0].id).toBe(posts[1].id);
  await page.evaluate(async()=>{(await import('/src/dev/playLog.js')).setRecording(false);});
  expect(await save()).toBe(2);
  expect(posts.length).toBe(2);
});

test('a chained send shares capacity and emits one accurate receipt',()=>{
  const tuning={...preset(),reinforcements:'strict'};
  const sim=new GameSim({tuning,seed:'trio',disableAi:true});
  const [a,b,target]=sim.towers;
  b.owner=target.owner=a.owner;
  sim.grantTroops(b.id,20);
  sim.grantTroops(target.id,target.softCap-3);
  const count=a.garrison+b.garrison;
  expect(sim.dispatchWave(a.owner,[a.id,b.id],target.id,1)).toBe(3);
  const receipts=sim.drainEvents().filter(e=>e.type==='capacity');
  expect(receipts).toHaveLength(1);
  expect(receipts[0]).toMatchObject({sent:3,held:count-3});
  expect(a.garrison+b.garrison).toBe(count-3);
});

test('long local log keeps the ending, credits manual and rally limits separately and accepts older reports',()=>{
  const sim=new GameSim({seed:'long',disableAi:true});
  const log=observeMatch(sim,{id:crypto.randomUUID(),source:'solo',at:Date.now(),map:'classic_triad'});
  const receipt={type:'capacity',faction:sim.playerFaction,sourceId:0,targetId:3,held:4,sent:1};
  for(let n=1;n<=180;n++){
    sim.elapsed=n;
    log.sample([{...receipt,isRally:n%2===0,sent:n%3===0?0:1}]);
  }
  const report={...log.finish('defeat'),attempt:1,personalBest:false};
  expect(report.stats).toMatchObject({manualLimited:90,manualBlocked:30,manualHeld:360,rallyStops:90,rallyBlocked:30,rallyHeld:360,heldBack:720});
  expect(report.timeline).toHaveLength(180);
  expect(report.timeline.at(-1)).toEqual([180,'auto-limit',0,3,4]);
  expect(report.omitted).toBe(0);
  expect(validReport(report)).toBe(true);
  const legacy=structuredClone(report);
  legacy.build='3.48';
  legacy.timeline=legacy.timeline.filter(t=>t[1]==='limit');
  for(const key of ['manualLimited','manualBlocked','manualHeld','rallyBlocked','rallyHeld'])delete legacy.stats[key];
  expect(validReport(legacy)).toBe(true);
  expect(validReport({...legacy,stats:{...legacy.stats,unknown:1}})).toBe(false);
});

test('extra long matches bound memory and keep the final events and territory in order',()=>{
  const sim=new GameSim({seed:'extra-long',disableAi:true});
  const log=observeMatch(sim,{id:crypto.randomUUID(),source:'solo',at:Date.now(),map:'classic_triad'});
  for(let i=1;i<=8400;i++){
    sim.elapsed=i;
    log.sample([{type:'overdrive_start',faction:sim.playerFaction}]);
  }
  sim.elapsed=8400.2;
  const m={...log.finish('left'),attempt:1,personalBest:false};
  expect(m.timeline.length).toBe(4096);
  expect(m.omitted).toBe(4304);
  expect(m.stats.overdrives).toBe(8400);
  expect(m.timeline.slice(0,2048).every((t,i)=>t[0]===i+1)).toBe(true);
  expect(m.timeline.slice(2048).every((t,i)=>t[0]===6353+i)).toBe(true);
  expect(m.history.length).toBeLessThanOrEqual(720);
  expect(m.history[0][0]).toBe(0);
  expect(m.history.at(-1)[0]).toBe(8400.2);
  expect(validReport(m)).toBe(true);
  expect(validReport({...m,timeline:[...m.timeline,m.timeline[0]]})).toBe(false);
});

test('review and reuse finished tests, compare only matched settings, page through events and export all',async({page},info)=>{
  test.setTimeout(80000);
  await page.goto('/');
  const sizes=await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    const {preset}=await import('/src/dev/towerProfiles.js');
    const log=await import('/src/dev/playLog.js');
    log.setRecording(true);
    const result=[];
    for(const [rule,cap,outcome] of [['strict',19,'victory'],['strict',20,'victory'],['reserve',20,'defeat'],['open',22,'restart']]){
      const tuning={...preset('Tower identity'),name:'Custom',reinforcements:rule};
      tuning.tiers.prism[0].softCap=cap;
      const sim=new GameSim({tuning,seed:'test',disableAi:true});
      log.beginLog(sim,'workshop','classic_triad','test');
      for(let i=1;i<=1800;i++){
        sim.elapsed=i/10;
        log.sampleLog([{type:'capacity',isRally:i%2===0,faction:sim.playerFaction,sourceId:0,targetId:3,held:2,sent:1}]);
      }
      log.finishLog(outcome);
      const original=log.records()[0].match;
      const sent=log.uploadCopy(original);
      result.push([original.timeline.length,JSON.stringify(sent).length,sent.timeline.at(-1)[0],sent.timeline.length+sent.omitted]);
    }
    return result;
  });
  for(const size of sizes)expect(size).toEqual([1800,expect.any(Number),180,1800]);
  expect(sizes.every(s=>s[1]<=32768)).toBe(true);
  await page.reload();
  await page.evaluate(async()=>{(await import('/src/dev/playDashboard.js')).openDashboard();});
  const log=page.locator('.play-log');
  await log.locator('.transfer-comparison summary').click();
  await expect(log.locator('.rule-card')).toHaveCount(2);
  await expect(log.locator('.rule-rows')).toContainText('Prism 20');
  await expect(log.locator('.rule-rows')).toContainText('Reserve');
  await expect(log.locator('.rule-rows')).toContainText('Cap both');
  await expect(log.locator('.transfer-comparison option')).toHaveCount(2);
  for(const [width,height] of [[411,918],[918,411],[1280,800]])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height});
    await page.evaluate(t=>document.body.dataset.theme=t,theme);
    await log.locator('.rule-rows').scrollIntoViewIfNeeded();
    expect(await log.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
    await page.screenshot({path:info.outputPath('comparison-'+width+'-'+theme+'.png')});
  }
  await log.getByLabel('Filter rules').selectOption('reserve');
  await log.locator('.matches summary').first().click();
  await log.locator('.event-trail summary').click();
  await expect(log.locator('.event-lines div')).toHaveCount(40);
  await expect(log.locator('.event-lines div').last()).toContainText('3∶00');
  await log.getByRole('button',{name:'Earlier'}).click();
  await expect(log.locator('.event-controls')).toContainText('44 / 45');
  const [download]=await Promise.all([page.waitForEvent('download'),log.locator('.download').click()]);
  const file=JSON.parse(await readFile(await download.path(),'utf8'));
  expect(file.reports).toHaveLength(1);
  expect(file.reports[0].match.timeline).toHaveLength(1800);
  expect(validReport(file.reports[0].match)).toBe(true);
  await log.getByLabel('Close log').click();
  await page.evaluate(async()=>{(await import('/src/dev/workshop.js')).openWorkshop();});
  await page.getByRole('button',{name:'Restore last test'}).click();
  await expect(page.getByRole('button',{name:'Reserve',exact:true})).toHaveAttribute('aria-pressed','true');
  const current=()=>page.evaluate(async()=>(await import('/src/dev/towerProfiles.js')).selection());
  expect((await current()).name).toBe('Original');
  await page.getByRole('button',{name:'Cap rallies'}).click();
  await page.getByRole('button',{name:'Apply to tests'}).click();
  expect((await current()).reinforcements).toBe('rallies');
  expect((await current()).tiers.prism[0].softCap).toBe(20);
});

test('quota pressure preserves previous rows and warns about shorter timelines',async({page})=>{
  await page.goto('/');
  const results=await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    const log=await import('/src/dev/playLog.js');
    log.setRecording(true);
    const write=Storage.prototype.setItem;
    let ceiling=200;
    Storage.prototype.setItem=function(key,value){
      if(key.startsWith('pc.log.row.')&&JSON.parse(value).match.timeline.length>ceiling)
        throw new DOMException('Insufficient space','QuotaExceededError');
      return write.call(this,key,value);
    };
    try{
      const run=()=>{
        const sim=new GameSim({disableAi:true});
        log.beginLog(sim,'solo','classic_triad','test');
        for(let i=1;i<=180;i++){
          sim.elapsed=i;
          log.sampleLog([{type:'overdrive_start',faction:sim.playerFaction}]);
        }
        log.finishLog('victory');
        return log.status().error;
      };
      run();
      ceiling=100;
      const warning=run();
      ceiling=0;
      const failure=run();
      const saved=log.records().map(({match:m})=>[m.timeline.length,m.timeline[0][0],m.timeline.at(-1)[0],m.omitted,m.stats.overdrives]);
      return {warning,failure,saved};
    } finally {Storage.prototype.setItem=write;}
  });
  expect(results.warning).toContain('Shortened');
  expect(results.failure).toContain('not saved');
  expect(results.saved).toHaveLength(2);
  expect(results.saved).toContainEqual([180,1,180,0,180]);
  expect(results.saved).toContainEqual([90,1,180,90,180]);
});
