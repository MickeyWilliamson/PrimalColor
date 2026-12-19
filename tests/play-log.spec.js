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
  let saved;
  const db={
    prepare(sql){return {bind(...v){return {sql,v,all:async()=>({results:[{payload:saved}]})};},first:async()=>null};},
    batch:async a=>{saved=a[1].v[1];}
  };
  const env={PLAYTEST_DB:db,PLAYTEST_HOST:'play.test',PLAYTEST_WRITE:write,PLAYTEST_READ:read};
  const call=(key,payload,config=env)=>{
    const body=JSON.stringify(payload);
    const req=new Request('https://play.test/api/playtests',{method:body?'POST':'GET',body,
      headers:{'Content-Type':'application/json','Content-Length':String(body?.length||0)}});
    return playtests(req,config,(_,secret)=>key===secret);
  };
  expect((await call(read,undefined,{})).status).toBe(503);
  expect((await call(write)).status).toBe(401);
  expect((await call(read,report)).status).toBe(401);
  expect((await call(write,{...report,player:'x'})).status).toBe(422);
  expect((await call(write,report)).status).toBe(200);
  expect((await (await call(read)).json()).reports).toEqual([report]);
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
  await expect(log).toContainText('Custom / strict');
  await expect(log.locator('.scores')).toContainText('100%');
  await expect(log.locator('.download')).toBeEnabled();
  await page.screenshot({path:info.outputPath('local-report.png')});
  await log.locator('.record').tap();
  await expect(log.locator('.record')).toHaveAttribute('aria-pressed','false');
  expect(uploads).toEqual([]);
});
