import {test, expect} from '@playwright/test';

test('tutorial keeps phone scale and clears the card after rotation', async ({page}) => {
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
  // Approximate the occupied UI edges in the 1206 x 2622 iPhone screenshot.
  // Desktop Playwright does not supply native iOS safe-area values.
  await page.addStyleTag({content: `
    @media (width:402px) and (height:874px) {
      #tutorial-hud { top:122px }
      .hud-bottom-dock { bottom:96px !important }
    }
    @media (width:874px) and (height:402px) {
      .hud-bottom-dock { bottom:21px !important }
    }`});
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  for (const [width,height] of [[402,874],[874,402],[411,918],[918,411],[360,740],[375,667],[667,375],[402,874]]) {
    await page.setViewportSize({width,height});
    await expect.poll(()=>page.evaluate(()=>{
      const f = window.frame;
      if (!f || f.sim.towers.length !== 6) return false;
      const r = f.renderer;
      const rect = r.canvas.getBoundingClientRect();
      const edge = document.querySelector('#tutorial-hud').getBoundingClientRect().bottom;
      const expected = (Math.min(rect.width,rect.height)-12)/960;
      return Math.abs(r.scale-expected)<0.001 && Math.abs(r.width-rect.width)<1 && Math.abs(r.height-rect.height)<1 &&
        f.sim.towers.every(t=>{
          const {x,y} = r.worldToScreen(t.x,t.y);
          const radius = 82*r.scale;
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
    await expect(page.locator('#btn-speed, #speed-picker, [data-speed]')).toHaveCount(0);
    // Show the launch cue after cancel, before the first capture.
    await page.evaluate(()=>{window.lesson.flags.canceledDrag=true;});
    await expect(page.locator('#tut-step-instruction')).toContainText('capture');
    for (const [width,height] of [[402,874],[874,402],[1440,1268]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await page.screenshot({path:test.info().outputPath(theme+'-'+width+'-launch.png')});
    }
    await page.evaluate(()=>{window.lesson.flags.canceledDrag=false;});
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

test('landscape settings scroll to Feedback and keep Close accessible', async ({page}) => {
  await page.setViewportSize({width:874,height:402});
  await page.goto('/');
  await page.locator('#btn-start-settings').tap();
  const list = page.locator('#screen-settings .settings-list');
  await expect(list).toBeVisible();
  await expect(list).toHaveCSS('overflow-y','auto');
  await list.evaluate(el=>{el.scrollTop=el.scrollHeight;});
  await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await expect(page.locator('#btn-close-settings')).toBeInViewport({ratio:1});
  const feedback = page.locator('#btn-settings-feedback');
  await expect(feedback).toBeInViewport({ratio:1});
  await page.screenshot({path:test.info().outputPath('landscape-settings.png')});
  await feedback.tap();
  await expect(page.locator('#screen-feedback')).toBeVisible();
});

test('Bootcamp keeps both bases and opens up each launch lane', async ({page})=>{
  await page.goto('/');
  const layouts=await page.evaluate(async()=>{
    const {createTrainingMap}=await import('/src/sim/tutorial.js');
    return [[402,874],[874,402],[1440,1268]].map(([w,h])=>createTrainingMap(w,h).towers.map(t=>t.x));
  });
  expect(layouts[0]).toEqual([320,600,600,1000,1000,1280]);
  expect(layouts[1]).toEqual(layouts[0]);
  expect(layouts[2]).toEqual([288,600,600,1000,1000,1312]);
});
