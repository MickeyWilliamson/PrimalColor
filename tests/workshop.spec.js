import { test, expect } from '@playwright/test';
import { MAPS } from '../src/sim/maps.js';
import { GameSim } from '../src/sim/gameSim.js';
import { preset, alternate } from '../src/dev/towerProfiles.js';
import { schedule, createMatch } from '../src/dev/balanceEngine.js';
import { alignRemixToGrid } from '../src/sim/remix.js';
import { validateCustomMap } from '../src/sim/customMaps.js';

test('shift copies validate and Original is deterministic',()=>{
  for(const m of [MAPS[2],MAPS[4]]) {
    const old=JSON.stringify(m);
    const shift=alternate(m);
    expect(shift.towers).not.toEqual(m.towers);
    expect(validateCustomMap(alignRemixToGrid(shift)).ok).toBe(true);
    expect(JSON.stringify(m)).toBe(old);
  }
  const jobs=schedule({maps:[MAPS[0]],seed:'match',seeds:1,bots:['hard','normal'],
    profiles:[null,preset()]});
  expect(jobs.length).toBe(4);
  expect(createMatch(jobs[0]).advance(Infinity)).toEqual(createMatch(jobs[2]).advance(Infinity));
});

test('minimum garrison, offensive credit and incoming transfers are isolated',()=>{
  const tuning=preset('Tower identity');
  tuning.attack=2;
  tuning.limitTransfers=true;
  const sim=new GameSim({tuning,seed:'test',disableAi:true});
  const [home,enemy,ally]=sim.towers;
  const live=new GameSim({seed:'test'});
  expect(home.softCap).toBe(35);
  expect(live.towers[0].softCap).toBe(45);
  const tr=sim.troops.find(t=>t.owner===home.owner);
  Object.assign(tr,{state:'transit',towerId:null,targetTowerId:enemy.id,x:enemy.x,y:enemy.y});
  sim._resolveTowerArrivalsAndCaptures(1/60);
  expect(sim.momentum[home.owner].value).toBe(1);
  expect(sim.momentum[enemy.owner].value).toBe(0.5);
  const prism=sim.towers.find(t=>t.archetype==='prism');
  expect(prism.softCap).toBe(20);
  Object.assign(prism,{owner:home.owner,garrison:4});
  const victim=sim.troops.find(t=>t.alive && t.owner===enemy.owner);
  Object.assign(victim,{state:'transit',towerId:null,x:prism.x,y:prism.y});
  sim._stepPrismBeams(1/60);
  expect(victim.alive).toBe(true);
  prism.garrison=5;
  sim._stepPrismBeams(1/60);
  expect(victim.alive).toBe(false);
  ally.owner=home.owner;
  sim.grantTroops(ally.id,ally.softCap-2);
  expect(sim.dispatchWave(home.owner,[home.id],ally.id,1)).toBe(2);
  expect(sim.dispatchWave(home.owner,[home.id],ally.id,1)).toBe(0);
});

test('tune, compare and export two groups',async({page},info)=>{
  test.setTimeout(110000);
  await page.goto('/');
  await page.locator('#btn-start-settings').tap();
  for(let i=0;i<5;i++) await page.locator('#settings-title').tap();
  for(const theme of ['light','dark']) {
    await page.locator('#theme-picker [data-theme="'+theme+'"]').tap();
    await page.locator('#btn-workshop').tap();
    const dlg=page.locator('.workshop');
    await dlg.getByText('Tower identity',{exact:true}).tap();
    await dlg.locator('summary').filter({hasText:'Prism'}).tap();
    await expect(dlg.getByLabel('Prism Troops to fire')).toHaveValue('5');
    for(const [width,height] of [[390,844],[852,411],[1280,800]]) {
      await page.setViewportSize({width,height});
      await expect(dlg).toBeInViewport();
      expect(await dlg.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
      await page.screenshot({path:info.outputPath(theme+width+'.png')});
    }
    await dlg.getByText('Momentum & reinforcements').tap();
    await dlg.getByLabel('Combat Offensive Momentum ×').fill('2');
    await dlg.getByRole('button',{name:'Apply to tests'}).tap();
    await expect(page.locator('#btn-workshop')).toHaveText('Custom');
  }
  await page.locator('#btn-lab').tap();
  const lab=page.locator('.balance-lab');
  await lab.getByLabel('Compare against Original').check();
  await lab.getByLabel('Seeds per arena').fill('1');
  await lab.getByText('Run batch').tap();
  await expect(lab.getByRole('status')).toContainText('4 / 4',{timeout:60000});
  await expect(lab.locator('.lab-comparison')).toContainText('Laser kills');
  const [dl]=await Promise.all([page.waitForEvent('download'),lab.getByText('Export JSON').tap()]);
  const {readFile}=await import('node:fs/promises');
  const data=JSON.parse(await readFile(await dl.path(),'utf8'));
  expect(data.results.map(r=>r.arm)).toEqual([0,0,1,1]);
  expect(data.config.profiles.map(p=>p.attack)).toEqual([1,2]);
});
