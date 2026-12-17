import {test,expect} from '@playwright/test';

test('arena records and completion badges follow the selected difficulty', async ({ page }, info) => {
  await page.setViewportSize({width:411,height:852});
  await page.goto('/');
  const flags = await page.evaluate(async () => {
    const {recordMatchResult,loadProgress,getChapterProgress} = await import('/src/sim/progress.js');
    const {MAPS} = await import('/src/sim/maps.js');
    const mapId = MAPS[0].id;
    const win = (difficulty,elapsedSec,stars) =>
      recordMatchResult({mapId,difficulty,elapsedSec,stars,victory:true});
    win('easy',40,3);
    const hard = win('hard',90,1);
    const slower = win('hard',105,1);
    const faster = win('hard',85,1);
    return [hard.isNewBest,hard.bestTime,slower.isNewBest,slower.bestTime,
      faster.isNewBest,faster.bestTime,getChapterProgress(loadProgress(),MAPS[0].chapter).clearedCount];
  });
  expect(flags).toEqual([true,90,false,90,true,85,1]);
  await page.reload();
  const first=page.locator('.arena-card').first();
  const diff=id=>page.locator('[data-difficulty="'+id+'"]');
  for(const [id,count] of [['normal',0],['hard',1],['easy',3]]){
    await diff(id).tap();
    await expect(first.locator('.arena-star.lit')).toHaveCount(count);
    if (!count) await expect(first.locator('.arena-tag')).toHaveText('');
    else await expect(first.locator('.arena-tag')).not.toBeEmpty();
  }
  await expect(page.locator('.diff-chip.cleared')).toHaveCount(2);
  await expect(diff('normal')).not.toHaveClass(/cleared/);
  await page.screenshot({path:info.outputPath('records-dark.png')});
  await page.locator('#btn-start-settings').tap();
  await page.locator('#theme-picker [data-theme="light"]').tap();
  await page.getByRole('button',{name:'Close',exact:true}).tap();
  for (const [width,height] of [[852,411],[1280,800]]) {
    await page.setViewportSize({width,height});
    await expect(diff('hard')).toBeInViewport();
    await page.screenshot({path:info.outputPath('records-'+width+'.png')});
  }
  await page.locator('.arena-card').nth(1).tap();
  await expect(page.locator('.diff-chip.cleared')).toHaveCount(0);
});
