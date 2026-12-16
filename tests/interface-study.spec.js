import {test, expect} from '@playwright/test';

test('Cut Paper interface choices carry through the guide, Bootcamp and a match', async ({page}, info) => {
  test.setTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const choose = async (section, style) => {
    const control = page.locator(section).getByRole('button', {name:style,exact:true});
    await control.tap();
    await expect(control).toHaveAttribute('aria-pressed','true');
  };
  const capture = name => page.screenshot({path:info.outputPath(name+'.png')});
  await page.setViewportSize({width:402,height:874});
  await page.goto('/?menu=kit');
  await expect(page.locator('#screen-start .kit-choices')).toHaveCSS('position','absolute');
  await expect(page.locator('#map-picker')).toHaveCSS('scrollbar-width','none');
  await choose('#screen-start','Stripe');
  await page.locator('#map-picker button').last().scrollIntoViewIfNeeded();
  await page.locator('#map-picker button').last().tap();
  await expect(page.locator('#map-picker button').last()).toHaveAttribute('aria-checked','true');
  await page.locator('#btn-start-settings').tap();
  await choose('#screen-settings','Collage');
  await page.locator('#theme-picker [data-theme="light"]').tap();
  await capture('settings-light');
  await page.locator('#btn-settings-guide').tap();
  await expect(page.locator('#screen-guide canvas.v-card-svg')).toHaveCount(3);
  await choose('#screen-guide','Comic');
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
  await choose('#screen-settings','Stripe');
  await page.locator('#theme-picker [data-theme="dark"]').tap();
  await expect(page.locator('#btn-resume')).toBeInViewport();
  await capture('pause-landscape');
  await page.locator('#btn-resume').tap();
  await expect(page.locator('#tutorial-hud')).toBeVisible();
  await capture('bootcamp-landscape');
  await page.locator('#btn-tut-skip').tap();
  await expect(page).toHaveURL(/ui=stripe/);
  await page.setViewportSize({width:412,height:915});
  await page.reload();
  await expect(page.locator('#screen-start [data-kit-choice="stripe"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#btn-play').tap();
  await page.locator('#btn-onboard-skip').tap();
  await expect(page.locator('#hud')).toBeVisible();
  await page.locator('#ratio-picker button').nth(1).tap();
  await expect(page.locator('#ratio-picker button').nth(1)).toHaveAttribute('aria-checked','true');
  await page.locator('#btn-pause').tap();
  await choose('#screen-settings','Collage');
  await page.locator('#btn-resume').tap();
  await expect(page.locator('#ratio-picker button').nth(1)).toHaveAttribute('aria-checked','true');
  await capture('match-dark');
  await page.setViewportSize({width:1280,height:800});
  await page.locator('#btn-hud-guide').tap();
  await capture('guide-desktop');
  await page.locator('#btn-guide-gotit').tap();
  await expect(page.locator('#hud')).toBeVisible();
  expect(errors).toEqual([]);
});

// Include several glyphs and partially covered pixels. Fine strokes often
// have no solid black center at 1x, especially after the lettering rotates.
function titleInk(page) {
  return page.locator('#screen-start .art-review canvas').evaluate(canvas => {
    const w = canvas.width, h = canvas.height;
    const data = canvas.getContext('2d').getImageData(w*.24,h*.36,w*.52,h*.28).data;
    let count = 0;
    for (let i=0; i<data.length; i+=4) {
      if (data[i+3] === 255 && data[i] < 110 && data[i+1] < 110 && data[i+2] < 130) count++;
    }
    return count;
  });
}

test('focused Collage keeps its title and panel choices with custom scrollbars', async ({page}, info) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width:402,height:874});
  await page.goto('/?menu=collage&logo=solid');
  const button = name => page.getByRole('button',{name,exact:true});
  const shot = label => page.screenshot({path:info.outputPath(label+'.png')});
  const pixels = () => titleInk(page);
  await expect(button('Solid')).toHaveAttribute('aria-pressed','true');
  await expect.poll(pixels).toBeGreaterThan(10);
  await shot('solid');
  const plain = await pixels();
  await button('Pattern').tap();
  await expect.poll(pixels).toBeGreaterThan(plain + 12);
  await shot('pattern');
  const muted = () => page.locator('#btn-title-mute').evaluate(el => el.classList.contains('muted'));
  const initial = await muted();
  await button('Toggle sound').tap();
  await expect.poll(muted).toBe(!initial);
  await button('Toggle sound').tap();
  await expect.poll(muted).toBe(initial);
  await button('Open Field Guide').tap();
  const guide = page.locator('#screen-guide .guide-scroll');
  await expect(guide).toHaveCSS('scrollbar-width','none');
  await shot('grid');
  await button('Dots').tap();
  await expect(page).toHaveURL(/cards=dots/);
  await shot('dots');
  await button('Close Field Guide').tap();
  await page.setViewportSize({width:874,height:402});
  await button('Settings').tap();
  const settings = page.locator('#screen-settings .settings-list');
  await expect(settings).toHaveCSS('scrollbar-width','none');
  await expect(page.locator('#btn-close-settings')).toHaveCSS('border-radius','50%');
  await page.locator('#theme-picker [data-theme="light"]').tap();
  await page.locator('#btn-settings-feedback').scrollIntoViewIfNeeded();
  await expect.poll(() => settings.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await expect(page.locator('#btn-settings-feedback')).toBeInViewport();
  await shot('settings-scrolled');
  await button('Close').tap();
  await page.reload();
  await expect(button('Pattern')).toHaveAttribute('aria-pressed','true');
  await button('Open Field Guide').tap();
  await expect(button('Dots')).toHaveAttribute('aria-pressed','true');
  await page.setViewportSize({width:1280,height:800});
  await shot('desktop-dots');
  expect(errors).toEqual([]);
});

test('Collage adapts letter texture and paper scrollbars to content and preferences', async ({page}, info) => {
  test.setTimeout(60000);
  const button = name => page.getByRole('button', {name, exact:true});
  const rail = name => page.getByRole('scrollbar', {name, exact:true});
  const photo = name => page.screenshot({path:info.outputPath(name+'.png')});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width:393,height:852});
  await page.goto('/?menu=collage');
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
  await expect(button('Twist')).toHaveAttribute('aria-pressed','true');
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
  await button('Tuck').tap();
  await photo('tuck');
  await button('Lift').tap();
  await expect(page).toHaveURL(/layout=lift/);
  await photo('lift');
  await button('Twist').tap();
  await expect(page).toHaveURL(/layout=twist/);
  await button('Open Field Guide').tap();
  await expect(button('Grid')).toHaveAttribute('aria-pressed','true');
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
  await expect(button('Twist')).toHaveAttribute('aria-pressed','true');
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
  expect(errors).toEqual([]);
});
