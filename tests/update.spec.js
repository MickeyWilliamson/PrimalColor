import {test, expect} from '@playwright/test';
test.use({serviceWorkers:'allow'});

test('a waiting update prompts at launch and reloads on request', async ({page,context}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/styles.css');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js?previous');
    await navigator.serviceWorker.ready;
  });
  await page.goto('/');
  const banner = page.locator('#pwa-update-banner');
  await expect(banner).toBeVisible({timeout:15000});
  for (const theme of ['dark','light']) {
    await page.evaluate(t=>document.body.dataset.theme=t,theme);
    const ratios = await banner.evaluate(el=>{
      const rgb = c=>c.match(/[\d.]+/g).slice(0,3).map(Number);
      const lum=c=>rgb(c).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
        .reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
      return [...el.querySelectorAll('.pwa-update-text,button')].map(node=>{
        const style=getComputedStyle(node);
        const bg=node.id==='btn-pwa-update'?style.backgroundColor:getComputedStyle(el).backgroundColor;
        const a=lum(style.color)+.05,b=lum(bg)+.05;
        return Math.max(a/b,b/a);
      });
    });
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
    await banner.screenshot({path:test.info().outputPath(theme+'-update.png')});
  }
  await Promise.all([page.waitForEvent('load'),page.locator('#btn-pwa-update').tap()]);
  await expect(banner).toBeHidden();
  expect(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL)).toMatch(/sw\.js$/);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#btn-start-settings')).toBeVisible();
});
