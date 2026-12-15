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
