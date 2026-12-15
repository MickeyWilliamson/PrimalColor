import {test,expect} from '@playwright/test';

test('first capture advances without clearing the battlefield', async ({page})=>{
  await page.setViewportSize({width:1100,height:740});
  await page.goto('/');
  await page.evaluate(async()=>{
    const {CanvasRenderer}=await import('/src/render/canvasRenderer.js');
    const render=CanvasRenderer.prototype.render;
    CanvasRenderer.prototype.render=function(sim,...args){
      const result=render.call(this,sim,...args);
      if(sim?.towers.length===6) window.bootcamp={r:this,sim};
      return result;
    };
  });
  await page.locator('#btn-tutorial:visible, #btn-onboard-tutorial:visible').first().click();
  await page.waitForFunction(()=>!!window.bootcamp);
  const points=()=>page.evaluate(()=>[0,1].map(id=>{
    const {sim,r}=window.bootcamp;
    const t=sim.towersById.get(id);
    return r.worldToScreen(t.x,t.y);
  }));
  const [home]=await points();
  await page.mouse.move(home.x,home.y);
  await page.mouse.down();
  await page.mouse.move(home.x+100,home.y,{steps:5});
  await page.mouse.move(home.x,home.y,{steps:5});
  await page.mouse.up();
  await expect(page.locator('#tut-step-instruction')).toContainText('capture');
  await page.locator('[data-ratio="1"]').click();
  await page.evaluate(()=>{
    const {r,sim}=window.bootcamp;
    window.originalSim=sim;
    window.resets=[];
    new MutationObserver(records=>window.resets.push(...records.map(x=>x.attributeName)))
      .observe(r.canvas,{attributes:true,attributeFilter:['width','height']});
  });
  const [from,to]=await points();
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:8});
  await page.mouse.up();
  await expect(page.locator('#tut-step-badge')).toHaveAttribute('aria-label','Step 2 of 6',{timeout:15000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect(await points()).toEqual([from,to]);
  expect(await page.evaluate(()=>window.bootcamp.r.shakeTrauma)).toBe(0);
  // Force reflow even if the font and viewport happen to fit both cues on one line.
  await page.evaluate(async()=>{
    const {r}=window.bootcamp;
    document.querySelector('#tutorial-hud').style.paddingBottom='24px';
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    r.resize();
  });
  expect(await page.evaluate(()=>window.bootcamp.sim===window.originalSim)).toBe(true);
  expect(await page.evaluate(()=>window.resets)).toEqual([]);
});
