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
