import {test, expect} from '@playwright/test';

test('tutorial keeps match scale and clears the card after rotation', async ({page}) => {
  await page.setViewportSize({width:402,height:874});
  await page.goto('/');
  await page.evaluate(async () => {
    const {CanvasRenderer} = await import('/src/render/canvasRenderer.js');
    const original = CanvasRenderer.prototype.render;
    CanvasRenderer.prototype.render = function(sim,...rest) {
      const result = original.call(this,sim,...rest);
      if (sim?.towers) window.frame = {renderer:this, sim};
      return result;
    };
  });
  await page.locator('#btn-onboard-tutorial:visible, #btn-tutorial:visible').first().tap();
  await expect(page.locator('#tut-step-badge')).toContainText('1 / 6');
  for (const [width,height] of [[402,874],[874,402],[411,918],[360,740],[375,667],[667,375],[402,874]]) {
    await page.setViewportSize({width,height});
    await expect.poll(()=>page.evaluate(()=>{
      const f = window.frame;
      if (!f || f.sim.towers.length !== 6) return false;
      const r = f.renderer;
      const rect = r.canvas.getBoundingClientRect();
      const edge = document.querySelector('#tutorial-hud').getBoundingClientRect().bottom;
      const match = Object.create(r);
      match.tutorialCard = null;
      match._updateCamera();
      return r.scale === match.scale && Math.abs(r.width-rect.width)<1 && Math.abs(r.height-rect.height)<1 &&
        f.sim.towers.every(t=>{
          const {x,y} = r.worldToScreen(t.x,t.y);
          const radius = (t.radius || 40)*r.scale;
          return y + rect.top - radius >= edge && y + radius <= rect.height &&
            x >= radius && x + radius <= rect.width;
        });
    })).toBe(true);
    await page.screenshot({path:test.info().outputPath(width+'x'+height+'.png')});
  }
  await page.touchscreen.tap(180,400);
  await page.touchscreen.tap(180,400);
  await page.locator('#btn-tut-skip').tap();
  await expect(page.locator('#tutorial-hud')).toBeHidden();
});
