import {test, expect} from '@playwright/test';

for (const theme of ['light','dark']) {
  test(theme+' yellow paths have visible strokes at phone and desktop scale', async ({page})=>{
    await page.goto('/');
    const results = await page.evaluate(async theme=>{
      const {CanvasRenderer} = await import('/src/render/canvasRenderer.js');
      const r = Object.create(CanvasRenderer.prototype);
      Object.assign(r,{theme,time:0.25,cameraRot:0});
      const src={id:0,x:60,y:120,owner:'yellow',radius:38};
      const dst={...src,id:1,x:460};
      const sim={playerFaction:'yellow',towersById:new Map([[0,src],[1,dst]])};
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const results=[];
      for (const scale of [0.38,0.42,1]) {
        r.scale=scale;
        canvas.width=540*scale;
        canvas.height=260*scale;
        ctx.scale(scale,scale);
        for (const path of ['supply','aim','cancel']) {
          ctx.fillStyle=theme==='light'?'#F1F3F6':'#0C1020';
          ctx.fillRect(0,0,540,260);
          if(path==='supply') r._drawRallyTether(ctx,src,dst,true);
          if(path==='aim') r._drawDragVectors(ctx,sim,{cursor:dst,selectedTowerIds:[0],isRallyAction:true});
          if(path==='cancel') r._drawTutorialGuideArrow(ctx,sim,{guideArrow:{fromId:0,toId:0,style:'cancel'}});
          const w=Math.floor((path==='cancel'?76:260)*scale);
          const pixels=ctx.getImageData(Math.floor((path==='cancel'?90:120)*scale),0,w,canvas.height).data;
          let count=0;
          for(let i=0;i<pixels.length;i+=4){
            const luma=.213*pixels[i]+.715*pixels[i+1]+.072*pixels[i+2];
            if(theme==='light'?luma<125:luma>115) count++;
          }
          results.push({path,scale,count});
        }
      }
      return results;
    },theme);
    for(const result of results) expect(result.count,JSON.stringify(result)).toBeGreaterThan(8);
  });
}
