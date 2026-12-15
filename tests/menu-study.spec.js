import { test, expect } from '@playwright/test';

for (const menu of ['b', 'c']) {
  test('menu ' + menu + ' skips the AI battle and yields to real play', async ({page}, info) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({width: 402, height: 874});
    await page.goto('/?menu=' + menu);
    await page.evaluate(async () => {
      const { CanvasRenderer } = await import('/src/render/canvasRenderer.js');
      const render = CanvasRenderer.prototype.render;
      CanvasRenderer.prototype.render = function(sim, ...args) {
        const result = render.call(this, sim, ...args);
        window.lastFrame = {mode: this.mode, live: Boolean(sim), elapsed: sim?.elapsed};
        return result;
      };
    });
    await page.waitForFunction(() => window.lastFrame?.mode === 'start');
    const checkMenu = async () => {
      await expect(page.locator('#btn-play')).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.lastFrame.live)).toBe(false);
    };
    await checkMenu();
    await page.locator('#color-picker button').last().tap();
    await page.locator('#mode-picker button').last().tap();
    await page.locator('#map-picker button').nth(1).tap();
    await checkMenu();
    for (const [width,height] of [[402,874], [874,402], [1440,900]]) {
      await page.setViewportSize({width,height});
      await page.screenshot({path: info.outputPath('menu-' + menu + '-' + width + '.png')});
    }
    await page.locator('#btn-play').click();
    await page.locator('#btn-onboard-skip').click();
    await page.waitForFunction(() => window.lastFrame.mode === 'playing' && window.lastFrame.elapsed > 0);
    expect(errors).toEqual([]);
  });
}
