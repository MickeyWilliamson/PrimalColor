import {test,expect} from '@playwright/test';

test('issue 64 · Overdrive leaves troop meter and controls in place',async({page},info)=>{
  test.setTimeout(80000);
  // Load a challenge so first-run tutorial choices don't cover Play.
  await page.goto('/?map=classic_triad');
  await page.evaluate(async()=>{
    const {GameSim}=await import('/src/sim/gameSim.js');
    // Exercise the normal syncHud path with static counts and a toggled timer.
    const original=GameSim.prototype.getFactionSummary;
    GameSim.prototype.getFactionSummary=function(){
      const result=original.call(this);
      if(this.momentum?.[this.playerFaction]){
        this.momentum[this.playerFaction].overdriveLeft=window.boost?6.5:0;
        for(const key of ['red','blue','yellow'])result[key].troops=888;
      }
      return result;
    };
    GameSim.prototype.step=()=>{};
  });
  await page.locator('#btn-play').tap();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  const measure=async boost=>{
    await page.evaluate(active=>{window.boost=active;},boost);
    await expect(page.locator('#momentum-label')).toHaveText(boost?/6\.5s/:/%/);
    return page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect();
      const bar=box('#balance-bar'), count=box('.balance-counts'), controls=box('.hud-top-right');
      const meter=box('#momentum-wrap'), label=box('#momentum-label');
      return {x:bar.x,width:bar.width,right:controls.right,
        space:Math.min(bar.left,count.left)-meter.right,
        gap:controls.left-Math.max(bar.right,count.right),
        fits:label.left>=meter.left-1&&label.right<=meter.right+1};
    });
  };
  for(const [width,height] of [[411,918],[393,852],[320,568],[667,320],[918,411],[1280,800]]){
    await page.setViewportSize({width,height});
    for(const theme of ['light','dark']){
      await page.evaluate(t=>{
        document.body.dataset.theme=t;
        document.body.classList.toggle('colorblind-mode',t==='dark');
      },theme);
      const idle=await measure(false), active=await measure(true);
      expect(active.width).toBeCloseTo(idle.width,1);
      expect(active.x).toBeCloseTo(idle.x,1);
      expect(active.width).toBeGreaterThan(width>=390?125:80);
      if(width>=800)expect(Math.abs(active.x+active.width/2-width/2)).toBeLessThan(1);
      expect(active.right).toBeLessThanOrEqual(width);
      expect(active.space).toBeGreaterThan(0);
      expect(active.gap).toBeGreaterThan(0);
      expect(active.fits&&idle.fits).toBe(true);
      await page.screenshot({path:info.outputPath('boost-'+width+'-'+theme+'.png'),
        clip:{x:0,y:0,width,height:100}});
    }
  }
});
