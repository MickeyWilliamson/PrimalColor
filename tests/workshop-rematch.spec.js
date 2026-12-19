import {test,expect} from '@playwright/test';

test('feedback stays private until reviewed and diagnostics are optional',async({page})=>{
  const posts=[];
  await page.route('**/api/feedback',async route=>{
    posts.push(route.request().postDataJSON());
    await route.fulfill({status:503,json:{ok:false}});
  });
  await page.goto('/');
  await page.locator('#btn-start-settings').click();
  await page.locator('#btn-settings-feedback').click();
  await expect(page.locator('#feedback-author')).toHaveValue('');
  await page.locator('#feedback-message').fill('Example bug report');
  await page.locator('#btn-feedback-submit').click();
  const review=page.locator('.feedback-review');
  await expect(review).toContainText('No optional diagnostics');
  await review.getByText('Edit').click();
  expect(posts).toHaveLength(0);
  await page.locator('#btn-feedback-submit').click();
  await review.getByText('Post publicly').click();
  await expect(page.locator('#feedback-fallback')).toBeVisible();
  expect(posts).toEqual([{category:'bug',author:'',message:'Example bug report'}]);
  await expect(page.locator('#btn-feedback-github')).toHaveAttribute('href',/issues\/new$/);
  await page.locator('#feedback-diagnostics').check();
  await page.locator('#btn-feedback-submit').click();
  await expect(review).toContainText('Classic Triad');
  await expect(review).not.toContainText('127.0.0.1');
  await review.getByText('Post publicly').click();
  await expect.poll(()=>posts.length).toBe(2);
  expect(posts[1].meta.mode).toContain('Classic Triad');
});

test('preset names stay local, multiple presets persist independently, applying is explicit',async({page})=>{
  const open=()=>page.evaluate(async()=>{(await import('/src/dev/workshop.js')).openWorkshop();});
  await page.goto('/');
  await open();
  const dlg=page.locator('.workshop');
  await dlg.getByText('Tower identity',{exact:true}).first().click();
  await dlg.getByText('My presets').click();
  const name=dlg.getByLabel('Preset name');
  await name.fill('Private trial');
  await dlg.getByText('Save preset').click();
  await dlg.getByText('Cap both',{exact:true}).click();
  await name.fill('Strict version');
  await dlg.getByText('Save preset').click();
  await page.reload();
  await open();
  await dlg.getByText('My presets').click();
  await dlg.getByText('Load Strict version').click();
  await expect(dlg.getByRole('button',{name:'Cap both'})).toHaveAttribute('aria-pressed','true');
  await dlg.getByText('Load Private trial').click();
  await expect(dlg.getByRole('button',{name:'Cap rallies'})).toHaveAttribute('aria-pressed','true');
  page.once('dialog',d=>d.accept());
  await dlg.getByLabel('Delete Strict version').click();
  await expect(dlg.locator('.saved-rows .shelf-line')).toHaveCount(1);
  const selected=()=>page.evaluate(async()=>(await import('/src/dev/towerProfiles.js')).selection());
  expect((await selected()).name).toBe('Original');
  await dlg.getByRole('button',{name:'Apply to tests',exact:true}).click();
  expect((await selected()).name).toBe('Tower identity');
  expect(JSON.stringify(await selected())).not.toContain('Private trial');
});

test('same-seed Workshop trial preserves the opening, replaces only transfers and restores menu',async({page})=>{
  test.setTimeout(60000);
  await page.goto('/');
  const original=await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    const log=await import('/src/dev/playLog.js');
    const {preset}=await import('/src/dev/towerProfiles.js');
    log.setRecording(true);
    const sim=new GameSim({seed:'EXAMPLE',mapId:'prism_nexus',mode:'1v1',difficulty:'hard',playerFaction:'blue',tuning:preset('Tower identity')});
    log.beginLog(sim,'workshop','prism_nexus',sim.seed);
    sim.elapsed=77;
    log.finishLog('defeat');
    return log.records()[0];
  });
  const saved=()=>page.evaluate(()=>localStorage.getItem('primal_color_progress_v2'));
  const before=await saved();
  await page.reload();
  await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    GameSim.prototype.step=function(){
      if(this.status!=='playing')return;
      this.elapsed=66;this.status='victory';this.winnerFaction=this.playerFaction;
      this.emit({type:'game_over',status:'victory',winner:this.playerFaction});
    };
  });
  await page.locator('#btn-start-settings').click();
  await page.locator('#btn-log').click();
  await page.locator('.matches summary').first().click();
  await page.getByLabel('Replay transfer rule').selectOption('reserve');
  await page.getByRole('button',{name:'Play same seed'}).click();
  await expect(page.locator('#screen-gameover')).toBeVisible({timeout:15000});
  const row=await page.evaluate(async()=>(await import('/src/dev/playLog.js')).records()[0]);
  expect(row.seed).toBe(original.seed);
  expect(row.match).toMatchObject({map:'prism_nexus',mode:'1v1',color:'blue',difficulty:'hard',rule:'reserve',source:'workshop',outcome:'victory'});
  expect(row.match.tuning).toEqual(original.match.tuning);
  expect(row.match.towers.map(t=>t.start)).toEqual(original.match.towers.map(t=>t.start));
  expect(await saved()).toBe(before);
  await page.locator('#btn-gameover-setup').click();
  await expect(page.locator('#map-picker .active')).toHaveAttribute('data-map-id','classic_triad');
});

test('standalone result studies in both themes across phone and desktop sizes',async({page},info)=>{
  test.setTimeout(60000);
  await page.goto('/post-match.html');
  for(const [width,height] of [[360,780],[918,411],[1280,800]]){
    await page.setViewportSize({width,height});
    for(const theme of ['dark','light']){
      for(const id of ['a','b']){
        await page.locator('#'+id).click();
        await expect(page.locator(id==='a'?'#chart':'#story')).toBeVisible();
        expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
        await page.screenshot({path:info.outputPath('recap-'+width+'-'+theme+'-'+id+'.png'),fullPage:true});
      }
      await page.locator('#story button').first().click();
      await expect(page.locator('output')).toHaveText('0:50 / 2:10');
      await page.locator('#theme').click();
    }
  }
  await page.locator('#outcome').click();
  await expect(page.locator('h1')).toHaveText('Defeat');
  await page.locator('#motion').click();
  await expect(page.locator('output')).toHaveText('0:00 / 2:10');
});
