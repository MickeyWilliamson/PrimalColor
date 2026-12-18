import { test, expect } from '@playwright/test';

test('dragging from the upgrade badge never spends troops', async ({page}) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const {PointerController, getUpgradePillPos} = await import('/src/input/pointerController.js');
    const home = {id:1,canUpgrade:true,owner:'red',x:110,y:240}, enemy = {id:2,owner:'blue',x:390,y:240};
    const towers = [home,enemy], actions = [];
    const sim = {towers, towersById:new Map(towers.map(t=>[t.id,t])), status:'playing',playerFaction:'red',
      canUpgradeTower:(_,id)=>id===1, upgradeTower(){actions.push('upgrade');return true;},
      dispatchWave(){actions.push('send');return 5;}};
    const p = new PointerController(document.createElement('canvas'),()=>sim,(x,y)=>({x,y}));
    const ev = t => ({clientX:t.x,clientY:t.y,pointerType:'touch',pointerId:1,preventDefault(){}});
    const press = ev(getUpgradePillPos(home));
    p._onPointerDown(press);
    p._onPointerCancel(press);
    p._onPointerDown(press);
    p._onPointerUp(ev(enemy));
    p._onPointerDown(press);
    p._onPointerUp(press);
    return actions;
  });
  expect(result).toEqual(['send','upgrade']);
});

test('temporary progress and daily victories never replace the saved profile', async ({page}) => {
  await page.goto('/');
  await page.locator('#btn-start-settings').tap();
  for(let i=0;i<5;i++) await page.locator('#settings-title').tap();
  await page.evaluate(async()=>{
    const p=await import('/src/sim/progress.js');
    p.recordMatchResult({mapId:'classic_triad',victory:true});
    p.recordDailyVictory({dateKey:'2026-01-01'});
  });
  await page.locator('#test-progress').tap();
  expect(await page.evaluate(async()=>{
    const p=await import('/src/sim/progress.js');
    const fresh=p.loadProgress();
    p.recordDailyVictory({dateKey:'2026-01-02'});
    return [Object.keys(fresh.maps).length,fresh.daily.streak,p.loadProgress().daily.streak];
  })).toEqual([0,1,2]);
  await page.locator('#test-progress').tap();
  expect(await page.evaluate(async()=>{
    const p=(await import('/src/sim/progress.js')).loadProgress();
    return [Object.keys(p.maps).length,p.daily.streak];
  })).toEqual([1,1]);
});
