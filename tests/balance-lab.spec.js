import { test,expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createMatch,schedule,summarize } from '../src/dev/balanceEngine.js';
import { MAPS } from '../src/sim/maps.js';

test('paired starts, controlled roster, reproducible results',()=>{
  const games=schedule({maps:MAPS,bots:['normal','hard','easy'],mixed:true,seed:'seat',seeds:2});
  expect(games.length).toBe(108);
  for(let i=0;i<games.length;i+=3) {
    const group=games.slice(i,i+3);
    for(let pos=0;pos<3;pos++) {
      expect(group.map(g=>g.seats[pos].id).sort()).toEqual(['A','B','C']);
    }
    const starts=group.map(g=>createMatch(g).sim.towers.map(t=>[t.owner,t.garrison]));
    expect(starts[0]).toEqual(starts[1]);
    expect(starts[0]).toEqual(starts[2]);
  }
  const one=createMatch(games[0]),two=createMatch(games[0]);
  one.advance(600);two.advance(200);two.advance(400);
  expect(one.sim.getFactionSummary()).toEqual(two.sim.getFactionSummary());
  expect(summarize([{seat:-1,winner:'timeout',seconds:240},{seat:1,winner:'A',seconds:72}]))
    .toEqual({wins:{A:1,B:0,C:0,timeout:1,draw:0},slots:[0,1,0],mean:72});
});

test('open, watch, run, export and replay without recording a victory',async({page},info)=>{
  test.setTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.locator('#btn-start-settings').tap();
  await expect(page.locator('#btn-lab')).toBeHidden();
  for(let i=0;i<5;i++) await page.locator('#settings-title').tap();
  const progress=()=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>/progress/i.test(k)));
  const before=await progress();
  const lab=page.locator('.balance-lab');
  const click=name=>lab.getByRole('button',{name,exact:true}).tap();
  for(const [width,height,theme] of [[390,844,'light'],[852,411,'dark'],[1280,800,'light']]) {
    await page.setViewportSize({width,height});
    await page.locator('#theme-picker [data-theme="'+theme+'"]').tap();
    await page.locator('#btn-lab').tap();
    await expect(lab).toBeVisible();
    await click('1v1v1');
    await click('Rotate');
    await expect(lab.locator('.lab-plan')).toContainText('9 matches');
    await page.screenshot({path:info.outputPath('lab-'+width+'.png')});
    await click('Watch first');
    await click('Pause');
    await expect(lab.locator('canvas')).toBeVisible();
    await click('1×');
    await click('Resume');
    await click('Back');
    await click('Duel');
    if(width!==1280) await click('Close Balance Lab');
  }
  await lab.getByLabel('Seeds per arena').fill('1');
  await click('Run batch');
  await expect(lab.getByRole('status')).toContainText('Complete',{timeout:45000});
  const [dl]=await Promise.all([page.waitForEvent('download'),click('Export JSON')]);
  const data=JSON.parse(await readFile(await dl.path(),'utf8'));
  expect(data.results.map(r=>r.seats[0].id)).toEqual(['A','B']);
  expect(data.results[0].seed).toBe(data.results[1].seed);
  await lab.getByText('Replay a match').tap();
  await lab.locator('.lab-log button').first().tap();
  await click('Back');
  await click('New setup');
  await lab.locator('summary').first().tap();
  await click('All 18 arenas');
  await click('Run batch');
  await click('Stop');
  await expect(lab.getByRole('status')).toContainText('Stopped');
  await click('Close Balance Lab');
  expect(await progress()).toEqual(before);
  expect(errors).toEqual([]);
});
