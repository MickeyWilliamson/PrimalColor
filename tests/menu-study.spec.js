import { test, expect } from '@playwright/test';

for (const menu of ['b', 'c']) {
  test('menu ' + menu + ' skips the AI battle and yields to real play', async ({page}, info) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({width: 402, height: 874});
    await page.goto('/?menu=' + menu);
    await page.evaluate(async () => {
      const { CanvasRenderer } = await import('/src/render/canvasRenderer.js');
      const render = CanvasRenderer.prototype.render;
      CanvasRenderer.prototype.render = function(sim, ...args) {
        const result = render.call(this, sim, ...args);
        window.lastFrame = {mode: this.mode, live: Boolean(sim), elapsed: sim?.elapsed,
          width: window.innerWidth, height: window.innerHeight};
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
      await expect.poll(() => page.evaluate(() => window.lastFrame))
        .toMatchObject({width, height, mode: 'start', live: false});
      await page.screenshot({path: info.outputPath('menu-' + menu + '-' + width + '.png')});
    }
    // Exercise the match transition back at phone size after desktop capture.
    await page.setViewportSize({width: 402, height: 874});
    const lastFrame = () => page.evaluate(() => window.lastFrame);
    await expect.poll(lastFrame).toMatchObject({width:402, height:874, mode:'start', live:false});
    await page.locator('#btn-play').tap();
    await page.locator('#btn-onboard-skip').tap();
    await expect(page.getByRole('button', {name:'Pause', exact:true})).toBeVisible();
    await expect.poll(lastFrame).toMatchObject({mode:'playing', live:true});
    await expect.poll(async () => (await lastFrame()).elapsed, {timeout:20000}).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}

test('art studies switch in place and hand off to a playable match', async ({page}, info) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width: 402, height: 874});
  await page.goto('/?menu=studio');
  const hero = page.locator('.art-review');
  const current = hero.locator('canvas');
  await expect(current).toBeVisible();
  for (const name of ['Outline', 'Brush', 'Cut paper']) {
    const button = hero.getByRole('button', {name, exact: true});
    await button.tap();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    // The orbit is transparent. Lettering must retain a solid ink layer.
    await expect.poll(() => current.evaluate(canvas => {
      const {width, height} = canvas;
      const data = canvas.getContext('2d').getImageData(
        width * .3, height * .4, width * .4, height * .2
      ).data;
      let solid = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] === 255) solid++;
      return solid / (data.length / 4);
    })).toBeGreaterThan(.2);
    await page.screenshot({path: info.outputPath(name + '.png')});
  }
  await hero.getByRole('button', {name: 'Pieces'}).tap();
  for (const value of ['original', 'offset', 'tilt', 'print']) {
    await hero.getByLabel('Tower style').selectOption(value);
    await expect(page).toHaveURL(new RegExp('tower=' + value));
  }
  for (const value of ['mixed', 'dots', 'team']) {
    await hero.getByLabel('Troop shapes').selectOption(value);
    await expect(page).toHaveURL(new RegExp('troops=' + value));
  }
  for (const [width, height] of [[375,667], [412,915], [874,402], [1280,800]]) {
    await page.setViewportSize({width,height});
    await expect.poll(async () => (await current.boundingBox())?.height).toBeGreaterThan(45);
    await expect(page.locator('#btn-play')).toBeInViewport();
    await page.screenshot({path: info.outputPath('pieces-' + width + '.png')});
  }
  await page.locator('#btn-play').click();
  await page.locator('#btn-onboard-skip').click();
  await expect(hero).toBeHidden();
  await page.getByRole('button', {name:'Pause', exact:true}).click();
  await page.locator('#btn-back-setup').click();
  await expect(current).toBeVisible();
  expect(errors).toEqual([]);
});

test('paper menu and foreground spawn tickers survive resize, play and return', async ({page}, info) => {
  test.setTimeout(65000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width:412,height:915});
  await page.goto('/?menu=paper');
  const dock = page.locator('#screen-start');
  const picker = dock.locator('.art-review');
  const choose = async name => {
    const button = picker.getByRole('button',{name,exact:true});
    await button.tap();
    await expect(button).toHaveAttribute('aria-pressed','true');
  };
  for (const name of ['Geometric','Maximal','Cut paper']) {
    await choose(name);
    await page.screenshot({path:info.outputPath(name+'.png')});
  }
  const thirdMap = dock.locator('#map-picker button').nth(2);
  await expect(thirdMap).toBeInViewport({ratio:.99});
  await thirdMap.tap();
  await expect(thirdMap).toHaveAttribute('aria-checked', 'true');
  await dock.locator('[data-color="blue"]').tap();
  await dock.locator('[data-mode="1v1"]').tap();
  await dock.locator('[data-difficulty="easy"]').tap();
  await choose('Ticker');
  for (const option of ['Original','Dashes','Sweep','Tape']) {
    await choose(option);
    await page.screenshot({path: info.outputPath('timer-'+option+'.png')});
  }
  await expect(page).toHaveURL(/ticker=tape/);
  await page.reload();
  await expect(picker.getByRole('button',{name:'Tape',exact:true})).toHaveAttribute('aria-pressed','true');
  for (const [width,height] of [[375,667],[402,874],[667,375],[874,402],[1280,800]]) {
    await page.setViewportSize({width,height});
    await expect(dock.locator('#btn-play')).toBeInViewport({ratio:.98});
    await expect(dock.locator('#btn-online')).toBeInViewport({ratio:.98});
    await expect.poll(async () => (await picker.locator('canvas').boundingBox())?.height).toBeGreaterThan(75);
  }
  await page.setViewportSize({width:412,height:915});
  await dock.locator('#btn-play').tap();
  await page.locator('#btn-onboard-skip').click();
  await page.getByRole('button',{name:'Pause',exact:true}).tap();
  await page.locator('#btn-back-setup').click();
  await choose('Menu');
  await expect(picker.getByRole('button',{name:'Cut paper',exact:true})).toHaveAttribute('aria-pressed','true');
  expect(errors).toEqual([]);
});

test('title orbit stays continuous at both edges for all three shapes', async ({page}, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({width:393,height:852});
  await page.goto('/?menu=collage&layout=twist&orbit=review');
  const dial = page.getByRole('slider',{name:'Orbit position'});
  const slow = page.getByRole('button',{name:'Quarter speed'});
  await slow.tap();
  await expect(slow).toHaveAttribute('aria-pressed','true');
  await dial.press('Home');
  await expect(slow).toHaveAttribute('aria-pressed','false');
  await expect(dial).toHaveValue('0');
  await dial.press('ArrowRight');
  await expect(dial).toHaveValue('0.5');
  await page.screenshot({path:info.outputPath('orbit-review.png')});

  // A solid rectangle is intentionally stricter than the irregular SVG.
  // Sample the two sides of the seam and the exact boundary itself. At
  // this time scale a layer jump would change hundreds of pixels at once.
  const samples = await page.evaluate(async () => {
    const {drawOrbit, orbitRate} = await import('/src/render/menuStudy.js');
    const results = [];
    for (const [w,h,vivid] of [[356,274,false],[364,168,true],[940,338,false]]) {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d',{willReadFrequently:true});
      ctx.translate(w/2,h/2);
      ctx.lineCap = ctx.lineJoin = 'round';
      let width;
      function frame(t) {
        ctx.clearRect(-w/2,-h/2,w,h);
        drawOrbit(ctx,w,h,Math.min(w*.033,h*.066,27),['#ff3347','#ffd91a','#1a8cff'],
          t,vivid,false,span => {
            width = span;
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#101126';
            ctx.fillRect(-span/2,-span*.234375,span,span*.46875);
          },Math.min(w*.841,h*1.49));
        return ctx.getImageData(Math.ceil((w-width)/2)+1,Math.ceil(h/2-width*.234375)+1,
          Math.floor(width)-3,Math.floor(width*.46875)-3).data;
      }
      for (let i=1;i<=6;i++) {
        const t = (i*Math.PI/3-.6)/orbitRate(vivid);
        const before = frame(t-.0001), middle = frame(t), after = frame(t+.0001);
        let changed = 0;
        for (let k=0;k<before.length;k+=4) {
          for (let channel=k;channel<k+3;channel++) {
            if (Math.abs(before[channel]-middle[channel])>48 || Math.abs(middle[channel]-after[channel])>48) {
              changed++;
              break;
            }
          }
        }
        results.push({w,i,changed});
      }
    }
    return results;
  });
  expect(samples.filter(s => s.changed > 12)).toEqual([]);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await expect(page.getByRole('button',{name:'Normal speed'})).toHaveAttribute('aria-pressed','false');
  await expect(dial).toHaveValue('72');
});
