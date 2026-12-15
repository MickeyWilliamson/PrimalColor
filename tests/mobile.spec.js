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
  await expect(page.locator('#tut-step-badge')).toHaveAttribute('aria-label','Step 1 of 6');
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
          return y + rect.top - radius >= edge + 5 && y + rect.top + radius <= document.querySelector('#ratio-picker').getBoundingClientRect().top - 5 &&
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

// Render lesson states independently of gesture timing. These are layout checks.
for (const theme of ['light','dark']) {
  test(theme + ' coaching across six lessons', async ({page}) => {
    test.setTimeout(90000);
    await page.goto('/');
    await page.evaluate(async theme => {
      document.body.dataset.theme = theme;
      const {TutorialDirector} = await import('/src/sim/tutorial.js');
      const {CanvasRenderer} = await import('/src/render/canvasRenderer.js');
      const original = TutorialDirector.prototype.getState;
      const render = CanvasRenderer.prototype.render;
      CanvasRenderer.prototype.render = function(...args) {
        if (this.theme !== theme) this.setTheme(theme);
        return render.apply(this,args);
      };
      TutorialDirector.prototype.getState = function() {
        window.lesson = this;
        return original.call(this);
      };
    },theme);
    await page.locator('#btn-tutorial:visible, #btn-onboard-tutorial:visible').first().tap();
    await page.waitForFunction(()=>!!window.lesson);
    for (let step=0;step<6;step++) {
      await page.evaluate(i=>{
        const d = window.lesson;
        d.stepIndex = i;
        for (let id=1; id<=Math.min(i,3);id++) {
          d.sim.towersById.get(id).owner = d.sim.playerFaction;
        }
        d._onEnterStep(i);
      },step);
      await expect(page.locator('#tut-step-badge')).toHaveAttribute('aria-label','Step '+(step+1)+' of 6');
      for (const [width,height] of [[402,874],[874,402],[1440,1268]]) {
        await page.setViewportSize({width,height});
        const card = page.locator('#tutorial-hud');
        await expect(card).toBeVisible();
        await expect.poll(()=>card.evaluate(el=>el.offsetHeight)).toBeLessThan(width===874 ? 85 : 108);
        await page.screenshot({path:test.info().outputPath(theme+'-'+width+'-step-'+(step+1)+'.png')});
      }
    }
  });
}
