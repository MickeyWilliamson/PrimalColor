import {test,expect} from '@playwright/test';

async function openBuilder(page,theme='dark') {
  await page.goto('/');
  await page.locator('#btn-start-settings').tap();
  await page.locator('#theme-picker [data-theme="'+theme+'"]').tap();
  for(let i=0;i<5;i++) await page.locator('#settings-title').tap();
  await page.locator('#btn-dev-open-builder').tap();
  await expect(page.locator('#builder-canvas')).toBeVisible();
}

test('Ink menu and Pocket workspace work from the standard game entry', async ({page},info) => {
  test.setTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const id=name=>page.locator('#'+name);
  const status=id('builder-status-pill');
  const snap=name=>page.screenshot({path:info.outputPath(name+'.png')});
  await page.goto('/?studio=a&view=builder');
  await expect(page.locator('.study-strip,.sample-install')).toHaveCount(0);
  await expect(id('screen-builder')).toBeHidden();
  await id('btn-title-mute').tap();
  await expect(id('btn-title-mute')).toHaveAttribute('aria-pressed','true');
  await id('btn-title-mute').tap();
  for(const theme of ['dark','light']){
    await page.setViewportSize({width:390,height:844});
    await openBuilder(page,theme);
    await expect(status).toContainText(/7 towers/i);
    for(const [width,height] of [[360,740],[411,852],[852,411],[1280,800]]) {
      await page.setViewportSize({width,height});
      for(const piece of ['select','mortar','erase']) {
        await expect(page.locator('[data-piece="'+piece+'"]')).toBeInViewport({ratio:.98});
      }
      await expect(id('btn-builder-close')).toBeInViewport({ratio:.98});
      await expect(id('btn-builder-playtest')).toBeInViewport({ratio:.98});
      await snap('builder-'+width+'-'+theme);
    }
    await id('btn-builder-close').tap();
    await expect(id('screen-start')).toBeVisible();
    await snap('menu-'+theme);
  }
  await openBuilder(page);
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
  await openBuilder(page);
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


test('all official remixes fit the grid, keep starts and remain playable',async({page})=>{
  await openBuilder(page);
  const results=await page.evaluate(async()=>{
    const {MAPS}=await import('/src/sim/maps.js');
    const {alignRemixToGrid}=await import('/src/sim/remix.js');
    const {validateCustomMap,BUILDER_LIMITS}=await import('/src/sim/customMaps.js');
    const before=JSON.stringify(MAPS);
    const problems=[];
    for(const original of MAPS) {
      const copy=alignRemixToGrid(original);
      const {errors}=validateCustomMap(copy);
      const check=(pieces,old,axes)=>{
        if(pieces.length!==old.length) problems.push(original.id+' count');
        pieces.forEach((p,i)=>{
          const expected={...old[i]};
          for(const axis of axes) {
            if(p[axis]%BUILDER_LIMITS.gridStep || Math.abs(p[axis]-expected[axis])>BUILDER_LIMITS.gridStep/2)
              problems.push(original.id+' grid '+i+' '+axis);
            expected[axis]=p[axis];
          }
          if(p===old[i]||JSON.stringify(expected)!==JSON.stringify(p)) problems.push(original.id+' piece '+i);
        });
      };
      check(copy.towers,original.towers,['x','y']);
      check(copy.obstacles,original.obstacles,['ax','ay','bx','by']);
      if(copy.spawnMode!==original.spawnMode||errors.length)problems.push([original.id,errors]);
    }
    return {count:MAPS.length,unchanged:before===JSON.stringify(MAPS),problems};
  });
  expect(results).toEqual({count:18,unchanged:true,problems:[]});
});

test('Pocket rules and one-end wall stretching survive rotation, undo and JSON export',async({page})=>{
  await page.setViewportSize({width:411,height:852});
  await openBuilder(page);
  const btn=name=>page.getByRole('button',{name,exact:true});
  const field=name=>page.getByRole('button',{name:new RegExp('^'+name,'i')});
  const pick=async(name,option)=>{
    await field(name).tap();
    await page.getByRole('menuitemradio',{name:option,exact:true}).tap();
    await expect(field(name)).toHaveAttribute('aria-expanded','false');
  };
  for(const [width,height] of [[411,852],[1280,800],[852,411]]){
    await page.setViewportSize({width,height});
    for(const name of ['Starts','Symmetry','Mode','Difficulty']) await expect(field(name)).toBeInViewport({ratio:.98});
  }
  await pick('Starts','Tagged');
  await pick('Symmetry','Mirror H');
  await pick('Mode','Duel');
  await pick('Difficulty','Hard');
  await btn('Rules').tap();
  for(const command of ['bspawn=pool','bsym=horizontal','bmode="1v1"','bdiff=hard'])
    await expect(page.locator('[data-'+command+']')).toHaveAttribute('aria-pressed','true');
  await btn('Close panel').tap();
  await btn('Remix').tap();
  await page.getByRole('button',{name:/Citadel Crossfire/}).tap();
  await expect(field('Starts')).toHaveAttribute('data-value','fixed');
  await btn('Move').tap();
  const canvas=page.locator('#builder-canvas');
  const [from,to]=await canvas.evaluate(async el=>{
    const {BuilderRenderer}=await import('/src/render/builderRenderer.js');
    const r=new BuilderRenderer(el);
    r.resize();
    const rect=el.getBoundingClientRect();
    return [420,360].map(y=>{
      const p=r.worldToScreen(616,y);
      return [rect.left+p.x,rect.top+p.y];
    });
  });
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to,{steps:5});
  await page.mouse.up();
  await expect(btn('Delete Wall')).toBeVisible();
  await page.setViewportSize({width:411,height:852});
  const readWall=async()=>{
    await btn('Files').tap();
    const [download]=await Promise.all([page.waitForEvent('download'),btn('Download JSON').click()]);
    const {readFile}=await import('node:fs/promises');
    const data=JSON.parse(await readFile(await download.path(),'utf8'));
    await btn('Close panel').tap();
    return data.obstacles[0];
  };
  await expect(await readWall()).toMatchObject({ax:600,ay:360,bx:600,by:540});
  await btn('Undo').tap();
  await expect(await readWall()).toMatchObject({ax:600,ay:420,bx:600,by:540});
  await btn('Undo').tap();
  await expect(field('Starts')).toHaveAttribute('data-value','pool');
});


test('paper menus fit, dismiss safely, and support keyboard navigation',async({page})=>{
  await openBuilder(page);
  const bar=page.getByRole('region',{name:'Quick rules'});
  const field=name=>bar.getByRole('button',{name:new RegExp('^'+name,'i')});
  const menu=bar.getByRole('menu');
  for(const [width,height] of [[360,740],[852,411],[1280,800]]) {
    await page.setViewportSize({width,height});
    for(const name of ['Starts','Symmetry','Mode','Difficulty']) {
      await field(name).tap();
      await expect(menu).toBeInViewport({ratio:.99});
      await expect(menu.getByRole('menuitemradio',{checked:true})).toHaveCount(1);
      await expect(menu.getByRole('menuitemradio').last()).toBeInViewport({ratio:.99});
    }
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(field('Difficulty')).toBeFocused();
  }
  await field('Starts').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(field('Starts')).toHaveAttribute('data-value','random');
  await field('Symmetry').tap();
  const board=await page.locator('#builder-canvas').boundingBox();
  await page.touchscreen.tap(board.x+board.width/2,board.y+board.height/4);
  await expect(menu).toBeHidden();
  await expect(page.locator('#builder-status-pill')).toContainText(/7 towers/i);
});


test('Pocket keeps the landscape board large with a single command row',async({page})=>{
  await openBuilder(page);
  const board=page.locator('#builder-canvas');
  const bar=page.locator('#btn-builder-close');
  const name=page.locator('#builder-name-input');
  for(const [width,height] of [[852,411],[740,360],[667,375],[568,320]]) {
    await page.setViewportSize({width,height});
    await expect(board).toBeInViewport({ratio:.99});
    await expect(page.locator('#btn-builder-playtest')).toBeInViewport({ratio:.99});
    await expect(page.locator('#builder-status-pill')).toBeInViewport({ratio:.99});
    await expect(page.getByRole('button',{name:'Erase'})).toBeInViewport({ratio:.99});
    const strip=await bar.boundingBox(),field=await name.boundingBox();
    expect(field.x).toBeGreaterThanOrEqual(strip.x+strip.width);
    const size=await board.evaluate(async el=>{
      const {BuilderRenderer}=await import('/src/render/builderRenderer.js');
      const view=new BuilderRenderer(el);
      view.resize();
      return [view.scale*1600,view.scale*960];
    });
    expect(size[0]).toBeGreaterThanOrEqual(Math.min(width-235,(height-62)*5/3));
    if(width===852) expect(size[1]).toBeGreaterThanOrEqual(345);
  }
});
