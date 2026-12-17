import {test,expect} from '@playwright/test';

test('review stays opt-in and keeps an editable map between treatments', async ({page},info) => {
  test.setTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.study-strip')).toHaveCount(0);
  await page.setViewportSize({width:411,height:852});
  await page.goto('/?studio=a');
  const id=name=>page.locator('#'+name);
  const look=key=>page.locator('[data-look="'+key+'"]').tap();
  const status=id('builder-status-pill');
  const snap=name=>page.screenshot({path:info.outputPath(name+'.png')});
  for (const [width,height,key] of [[411,852,'a'],[852,411,'b'],[1280,800,'c']]) {
    await page.setViewportSize({width,height});
    await look(key);
    await expect(page.locator('.sample-install')).toBeInViewport();
    await id('btn-title-mute').tap();
    await expect(id('btn-title-mute')).toHaveAttribute('aria-pressed','true');
    await snap('menu-'+key);
    await id('btn-title-mute').tap();
    await id('light-switch').tap();
  }
  await id('switch-screen').tap();
  await expect(status).toContainText(/7 towers/i);
  for(const [width,height] of [[411,852],[852,411],[1280,800]]) {
    await page.setViewportSize({width,height});
    for(const key of ['a','b','c']) {
      await look(key);
      for(const piece of ['select','mortar','erase']) {
        await expect(page.locator('[data-piece="'+piece+'"]')).toBeInViewport({ratio:.98});
      }
      await expect(id('btn-builder-playtest')).toBeInViewport({ratio:.98});
      await snap('desk-'+width+key);
      await id('light-switch').tap();
    }
  }
  await id('draft-remix').tap();
  await expect(page.locator('.draft-sheet .drawer:visible > button')).toHaveCount(18);
  await page.getByRole('button',{name:/Split Ridge/i}).tap();
  await expect(id('builder-name-input')).toHaveValue('Split Ridge remix');
  await id('btn-builder-undo').tap();
  await expect(status).toContainText(/7 towers/i);
  await id('draft-redo').tap();
  await expect(id('builder-name-input')).toHaveValue('Split Ridge remix');
  await id('btn-builder-undo').tap();
  await id('draft-files').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByText('Download JSON',{exact:true}).click()]);
  await page.locator('input[type=file]').setInputFiles(await download.path());
  await expect(page.locator('dialog')).not.toBeVisible();
  await expect(status).toContainText(/7 towers/i);
  await id('btn-builder-playtest').tap();
  await expect(id('btn-pause')).toBeVisible();
  await id('btn-pause').tap();
  await page.getByRole('button',{name:/Back to Builder/i}).first().tap();
  await expect(status).toBeVisible();
  expect(errors).toEqual([]);
});

test('drag and tap place pieces, rotate, and reshape a wall',async({page})=>{
  await page.setViewportSize({width:411,height:852});
  await page.goto('/?studio=a&view=builder');
  const btn=name=>page.getByRole('button',{name,exact:true});
  const status=page.locator('#builder-status-pill');
  await expect(btn('Delete Wall')).toBeHidden();
  await expect(btn('Mortar')).toBeVisible();
  const canvas=page.locator('#builder-canvas');
  const from=async(locator)=>{
    const box=await locator.boundingBox();
    return [box.x+box.width/2,box.y+box.height/2];
  };
  // Use the actual renderer projection on the live canvas at both sizes.
  const at=async (x,y)=>canvas.evaluate(async (el,coords)=>{
    const {BuilderRenderer}=await import('/src/render/builderRenderer.js');
    const r=new BuilderRenderer(el);
    r.draft='a';
    r.resize();
    const p=r.worldToScreen(...coords),rect=el.getBoundingClientRect();
    return [p.x+rect.left,p.y+rect.top];
  },[x,y]);
  const drag=async(a,b)=>{
    await page.mouse.move(...a);
    await page.mouse.down();
    await page.mouse.move(...b,{steps:8});
    await page.mouse.up();
  };
  await drag(await from(btn('Mortar')),await at(300,200));
  await expect(status).toContainText(/8 towers/i);
  await expect(btn('Edit tower')).toBeVisible();
  await btn('Prism').tap();
  await page.touchscreen.tap(...await at(300,760));
  await expect(status).toContainText(/9 towers/i);
  await page.setViewportSize({width:852,height:411});
  await btn('Move').tap();
  await expect(canvas).toHaveJSProperty('tagName','CANVAS');
  await page.touchscreen.tap(...await at(300,200));
  await expect(page.locator('.bench-note')).toContainText('mortar');
  await drag(await at(700,180),await at(925,250));
  await expect(btn('Delete Wall')).toBeVisible();
  await expect(status).toContainText(/too short/i);
  await btn('Undo').tap();
  await expect(status).toContainText(/ready/i);
  await expect(btn('Delete Wall')).toBeHidden();
});
