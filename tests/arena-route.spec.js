import {test,expect} from '@playwright/test';

test('continuous rail, locks and repeatable chapter previews',async({page},info)=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:411,height:918});
  await page.goto('/?map=open_field');
  await expect(page.locator('#chapter-picker')).toHaveCount(0);
  await expect(page.locator('#map-picker button')).toHaveCount(21);
  await expect(page.locator('#map-picker button.is-locked')).toHaveCount(19);
  await page.locator('#map-picker [data-map-id="prism_nexus"]').tap();
  await expect(page.locator('#event-toast')).toContainText('Beat Classic Triad');
  await expect(page.locator('#map-picker .active')).toHaveAttribute('data-map-id','classic_triad');
  await page.locator('#btn-start-settings').tap();
  for(let i=0;i<5;i++) await page.locator('#settings-title').tap();
  const before=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>/briefing|progress/.test(k)));
  for (const [width,height,theme] of [[411,918,'light'],[852,393,'dark'],[1280,800,'light']]){
    await page.setViewportSize({width,height});
    await page.locator('#theme-picker [data-theme="'+theme+'"]').tap();
    await page.getByRole('button',{name:'Preview Tactician'}).tap();
    await expect(page.locator('#chapter-entry')).toContainText('Split Ridge');
    await expect(page.locator('#btn-chapter-briefing-ok')).toBeInViewport({ratio:.98});
    await page.screenshot({path:info.outputPath('preview-'+width+'.png')});
    await page.locator('#btn-chapter-briefing-ok').tap();
    await expect(page.locator('#screen-settings')).toBeVisible();
  }
  await page.getByRole('button',{name:'Preview Crucible'}).tap();
  await expect(page.locator('#chapter-entry')).toContainText('Open Field');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>/briefing|progress/.test(k)))).toEqual(before);
});

test('a chapter victory opens the real briefing and keeps result actions in reach',async({page},info)=>{
  test.setTimeout(75000);
  await page.goto('/');
  await page.evaluate(async()=>{
    const {recordMatchResult}=await import('/src/sim/progress.js');
    const {MAPS}=await import('/src/sim/maps.js');
    for(const m of MAPS.slice(0,5)) recordMatchResult({mapId:m.id,victory:true});
  });
  await page.goto('/?map=primal_chaos');
  await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    GameSim.prototype.step=function(){
      if(this.status!=='playing') return;
      this.elapsed=93;
      this.status='victory';
      this.winnerFaction=this.playerFaction;
      this.emit({type:'game_over',winner:this.playerFaction,status:'victory'});
    };
  });
  await page.locator('#btn-play').tap();
  await expect(page.locator('#chapter-entry')).toContainText('Split Ridge',{timeout:20000});
  await page.locator('#btn-chapter-briefing-ok').tap();
  for(const [width,height] of [[918,411],[667,320],[852,393],[568,320]]){
    await page.setViewportSize({width,height});
    for(const id of ['btn-next-arena','btn-rematch','btn-gameover-setup','btn-share-result'])
      await expect(page.locator('#'+id)).toBeInViewport({ratio:.99});
    await expect.poll(()=>page.locator('#screen-gameover .gameover-modal').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThan(2);
    await page.screenshot({path:info.outputPath('results-'+width+'.png')});
  }
  await page.locator('#btn-gameover-setup').tap();
  await page.locator('#map-picker [data-map-id="split_ridge"]').tap();
  await expect(page.locator('#screen-chapter-briefing')).toBeHidden();
  await expect(page.locator('#map-picker .active')).toHaveAttribute('data-map-id','split_ridge');
  await expect(page.locator('[data-map-id="amber_crossroads"]').first()).toHaveClass(/is-locked/);
});
