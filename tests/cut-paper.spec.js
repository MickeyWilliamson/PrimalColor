import {createServer, get} from 'node:http';
import {test, expect} from '@playwright/test';

test('Cut Paper menu, the guide, Bootcamp and a match', async ({page}, info) => {
  test.setTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const capture = name => page.screenshot({path:info.outputPath(name+'.png')});
  await page.setViewportSize({width:402,height:874});
  await page.goto('/');
  await expect(page.locator('.orbit-ready canvas')).toBeVisible();
  await expect(page.locator('.kit-choices, .orbit-playback, .review-tabs')).toHaveCount(0);
  await expect(page.locator('#map-picker')).toHaveCSS('scrollbar-width','none');
  await page.locator('#map-picker button').last().scrollIntoViewIfNeeded();
  await page.locator('#map-picker button').last().tap();
  await expect(page.locator('#map-picker button').last()).toHaveAttribute('aria-checked','false');
  await page.locator('#map-picker [data-map-id="random"]').tap();
  await expect(page.locator('#map-picker [data-map-id="random"]')).toHaveAttribute('aria-checked','true');
  await page.locator('#btn-start-settings').tap();
  await page.locator('#theme-picker [data-theme="light"]').tap();
  await capture('settings-light');
  await page.locator('#btn-settings-guide').tap();
  await expect(page.locator('#screen-guide canvas.v-card-svg')).toHaveCount(3);
  await capture('guide-light');
  await page.locator('.z-green').scrollIntoViewIfNeeded();
  await expect(page.locator('.z-green')).toBeInViewport();
  await capture('guide-zones');
  await page.locator('#btn-guide-tutorial').tap();
  await expect(page.locator('#tutorial-hud')).toBeVisible();
  await expect(page.locator('#tut-step-badge i')).toHaveCount(6);
  await capture('bootcamp-light');
  await page.setViewportSize({width:874,height:402});
  await page.locator('#btn-pause').tap();
  await page.locator('#theme-picker [data-theme="dark"]').tap();
  await expect(page.locator('#btn-resume')).toBeInViewport();
  await capture('pause-landscape');
  await page.locator('#btn-resume').tap();
  await expect(page.locator('#tutorial-hud')).toBeVisible();
  await capture('bootcamp-landscape');
  await page.locator('#btn-tut-skip').tap();
  await expect(page.locator('.orbit-ready canvas')).toBeVisible();
  await page.setViewportSize({width:412,height:915});
  await page.reload();
  await expect(page.locator('.orbit-ready canvas')).toBeVisible();
  await page.locator('#btn-play').tap();
  await page.locator('#btn-onboard-skip').tap();
  await expect(page.locator('#hud')).toBeVisible();
  await page.locator('#ratio-picker button').nth(1).tap();
  await expect(page.locator('#ratio-picker button').nth(1)).toHaveAttribute('aria-checked','true');
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-resume').tap();
  await expect(page.locator('#ratio-picker button').nth(1)).toHaveAttribute('aria-checked','true');
  await capture('match-dark');
  await page.setViewportSize({width:1280,height:800});
  await page.locator('#btn-hud-guide').tap();
  await capture('guide-desktop');
  await page.locator('#btn-guide-gotit').tap();
  await expect(page.locator('#hud')).toBeVisible();
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-back-setup').tap();
  await expect(page.locator('.orbit-ready canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

// Include several glyphs and partially covered pixels. Fine strokes often
// have no solid black center at 1x, especially after the lettering rotates.
function titleInk(page) {
  return page.locator('#screen-start .orbit-ready canvas').evaluate(canvas => {
    const w = canvas.width, h = canvas.height;
    const data = canvas.getContext('2d').getImageData(w*.24,h*.36,w*.52,h*.28).data;
    let count = 0;
    for (let i=0; i<data.length; i+=4) {
      if (data[i+3] === 255 && data[i] < 110 && data[i+1] < 110 && data[i+2] < 130) count++;
    }
    return count;
  });
}

test('The menu adapts letter texture and paper scrollbars to content and preferences', async ({page}, info) => {
  test.setTimeout(60000);
  const button = name => page.getByRole('button', {name, exact:true});
  const rail = name => page.getByRole('scrollbar', {name, exact:true});
  const photo = name => page.screenshot({path:info.outputPath(name+'.png')});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width:393,height:852});
  await page.goto('/');
  // The track must terminate inside each slanted end of the solid handle.
  async function checkHandle(control) {
    const style = await control.evaluate(el => {
      const horizontal = el.getAttribute('aria-orientation') === 'horizontal';
      const track = getComputedStyle(el, '::before');
      const handle = el.querySelector('span');
      return {
        start:parseFloat(horizontal ? track.left : track.top),
        end:parseFloat(horizontal ? track.right : track.bottom),
        background:getComputedStyle(handle).backgroundImage,
        decoration:getComputedStyle(handle, '::after').content
      };
    });
    expect(Math.min(style.start, style.end)).toBeGreaterThanOrEqual(3);
    expect(style.background).toBe('none');
    expect(['none','normal']).toContain(style.decoration);
  }
  const arenas = rail('Arenas');
  await expect(arenas).toBeVisible();
  await checkHandle(arenas);
  await expect.poll(() => titleInk(page)).toBeGreaterThan(10);
  await photo('twist');
  const thumb = await arenas.locator('span').boundingBox();
  const box = await arenas.boundingBox();
  await page.mouse.move(thumb.x + thumb.width/2, thumb.y + thumb.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width-1, box.y+box.height/2, {steps:5});
  await page.mouse.up();
  await expect(page.locator('#map-picker button').last()).toBeInViewport();
  await arenas.press('Home');
  await expect(page.locator('#map-picker button').first()).toBeInViewport();
  const muted = () => page.locator('#btn-title-mute').evaluate(el => el.classList.contains('muted'));
  const initial = await muted();
  await button('Toggle sound').tap();
  await expect.poll(muted).toBe(!initial);
  await button('Toggle sound').tap();
  await expect.poll(muted).toBe(initial);
  await button('Open Field Guide').tap();
  await expect(page.locator('#btn-close-guide')).toHaveCSS('border-radius','50%');
  const guide = rail('Field Guide');
  await expect(guide).toBeVisible();
  await checkHandle(guide);
  await photo('guide-start');
  await guide.press('End');
  await expect.poll(() => guide.getAttribute('aria-valuenow')).toEqual(await guide.getAttribute('aria-valuemax'));
  await photo('guide-end');
  await button('Close Field Guide').tap();
  await button('Settings').tap();
  await expect(rail('Settings')).toBeHidden();
  await page.setViewportSize({width:852,height:393});
  await expect(rail('Settings')).toBeVisible();
  await checkHandle(rail('Settings'));
  await photo('settings-start');
  await rail('Settings').press('End');
  await expect(page.locator('#btn-settings-feedback')).toBeInViewport();
  await photo('settings-end');
  await page.getByRole('radio',{name:'Minimal',exact:true}).tap();
  await button('Close').tap();
  await page.reload();
  const ink = () => titleInk(page);
  await expect.poll(ink).toBeGreaterThan(10);
  const plain = await ink();
  await photo('minimal-twist');
  await button('Settings').tap();
  await page.getByRole('radio',{name:'Vibrant',exact:true}).tap();
  await button('Close').tap();
  await expect.poll(ink).toBeGreaterThan(plain+12);
  await page.setViewportSize({width:1280,height:800});
  const overflow = await page.locator('#map-picker').evaluate(el => el.scrollWidth > el.clientWidth + 1);
  await expect(rail('Arenas')).toBeVisible({visible:overflow});
  await photo('desktop-twist');
  await button('Settings').tap();
  await page.getByRole('radio',{name:'Blank',exact:true}).tap();
  await button('Close').tap();
  await expect.poll(ink).toBeGreaterThan(10);
  await photo('desktop-blank');
  expect(errors).toEqual([]);
});

test('the default menu skips the AI battle and yields to real play', async ({page}, info) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width: 402, height: 874});
  await page.goto('/');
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
    await expect(page.locator('#btn-play')).toBeInViewport({ratio:.98});
    await expect(page.locator('#btn-online')).toBeInViewport({ratio:.98});
    await expect(page.locator('.orbit-ready canvas')).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.lastFrame))
      .toMatchObject({width, height, mode: 'start', live: false});
    await page.screenshot({path: info.outputPath('menu-' + width + '.png')});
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
  for (const width of [852,667]) {
    await page.setViewportSize({width,height:width === 852 ? 393 : 320});
    const hint = page.locator('#control-hint');
    const controls = page.locator('.command-bar');
    await expect(hint).toBeInViewport({ratio:.98});
    await expect(controls).toBeInViewport({ratio:.98});
    await expect.poll(async () => {
      const [a,b] = await Promise.all([hint.boundingBox(), controls.boundingBox()]);
      return a && b && a.x + a.width < b.x && Math.abs(b.x+b.width/2-width/2) < 2;
    }).toBe(true);
    await page.screenshot({path:info.outputPath('first-wave-'+width+'.png')});
  }

  expect(errors).toEqual([]);
});

test('title orbit stays continuous at both edges for all three shapes', async ({page}, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const canvas = page.locator('.orbit-ready canvas');
  await expect(canvas).toBeVisible();
  const snapshot = () => canvas.evaluate(el => el.toDataURL());
  const before = await snapshot();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect((await snapshot()) === before).toBe(true);
  // A solid rectangle is intentionally stricter than the irregular SVG.
  // Sample the two sides of the seam and the exact boundary itself. At
  // this time scale a layer jump would change hundreds of pixels at once.
  const samples = await page.evaluate(async () => {
    const {drawOrbit} = await import('/src/render/titleOrbit.js');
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
        const t = (i*Math.PI/3-.6)/(vivid ? .24 : .165);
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
});

test('local room invite opens the same lobby from the new title screen', async ({page,context},info) => {
  test.setTimeout(45000);
  await page.setViewportSize({width:402,height:874});
  await page.goto('/?mp=local');
  await expect(page.locator('.orbit-ready canvas')).toBeVisible();
  await page.locator('#btn-online').tap();
  await expect(page.locator('#mp-entry-view')).toBeVisible();
  await page.locator('#btn-mp-host').tap();
  const room = page.locator('#mp-room-code');
  await expect(room).toHaveText(/^[A-Z0-9]{4}$/);
  const code = await room.innerText();
  const guest = await context.newPage();
  await guest.setViewportSize({width:402,height:874});
  await guest.goto('/?mp=local&join='+code);
  await expect(guest.locator('#mp-room-code')).toHaveText(code, {timeout:12000});
  await expect(guest.locator('#btn-mp-ready')).toBeVisible();
  await guest.screenshot({path:info.outputPath('invite.png')});
  await guest.locator('#btn-mp-leave').tap();
  await guest.close();
});

test.describe('offline shell', () => {
  test.use({serviceWorkers:'allow'});
  test('a previously loaded solo game opens offline with its title art', async ({page,baseURL}) => {
    test.setTimeout(45000);
    // Serve an isolated copy of the test origin, then shut it down. WebKit's
    // emulated offline mode can stop navigation before it reaches the worker.
    const origin = createServer((req, res) => {
      const upstream = get(baseURL + req.url, response => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      });
      upstream.on('error', () => res.destroy());
    });
    await new Promise((resolve, reject) =>
      origin.once('error', reject).listen(0, '127.0.0.1', resolve));
    const url = 'http://127.0.0.1:' + origin.address().port + '/';
    try {
      await page.setViewportSize({width:402,height:874});
      await page.goto(url);
      await expect(page.locator('.orbit-ready canvas')).toBeVisible();
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {timeout:15000});
      const missing = await page.evaluate(async () => {
        const assets = ['paper.css','src/render/titleOrbit.js','src/render/towerArt.js','src/render/paperUI.js',
          'assets/brand/twist-pattern.svg','assets/brand/twist-solid.svg'];
        return (await Promise.all(assets.map(async path => (await caches.match(path)) ? null : path))).filter(Boolean);
      });
      expect(missing).toEqual([]);
    } finally {
      await new Promise(resolve => origin.close(resolve));
    }
    await page.goto(url+'?offline=1', {waitUntil:'domcontentloaded'});
    await expect(page.locator('.orbit-ready canvas')).toBeVisible();
    await page.locator('#btn-play').tap();
    await page.locator('#btn-onboard-skip').tap();
    await expect(page.locator('#btn-pause')).toBeVisible();
  });
});
