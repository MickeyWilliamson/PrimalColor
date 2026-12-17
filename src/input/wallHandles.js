import { BUILDER_LIMITS } from '../sim/customMaps.js';

// Track endpoint drags in world coordinates and record one undo per gesture.
export function attachWallHandles(b) {
  const canvas=b.canvasEl;
  let handle;
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || b.tool!=='select') return;
    const {x,y}=b.renderer.screenToWorld(e.clientX,e.clientY);
    let best=Math.min(63,Math.max(32,16/b.renderer.scale)),hit=null;
    b.map.obstacles.forEach((wall,i)=>{
      for (const end of ['a','b']) {
        const dist=Math.hypot(wall[end+'x']-x,wall[end+'y']-y);
        if(dist<best) {best=dist;hit={i,end};}
      }
    });
    if(!hit) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
    b._handleSelect('wall',hit.i);
    handle={...hit,id:e.pointerId,x:e.clientX,y:e.clientY,changed:false,
      grab:{x,y},before:{...b.map.obstacles[hit.i]}};
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(handle?.id!==e.pointerId)return;
    e.stopImmediatePropagation();
    if(!handle.changed && Math.hypot(handle.x-e.clientX,handle.y-e.clientY)<4)return;
    const point=b.renderer.screenToWorld(e.clientX,e.clientY);
    const wall=b.map.obstacles[handle.i];
    handle.changed=true;
    const step=b.snapGrid?BUILDER_LIMITS.gridStep:1;
    const margin=BUILDER_LIMITS.wallMargin;
    for(const axis of ['x','y']) {
      const size=axis==='x'?BUILDER_LIMITS.arenaWidth:BUILDER_LIMITS.arenaHeight;
      // Keep the original grab offset, particularly for large touch targets.
      const key=handle.end+axis;
      const target=handle.before[key]+point[axis]-handle.grab[axis];
      wall[key]=Math.max(margin,Math.min(size-margin,Math.round(target/step)*step));
    }
    b._revalidate();
    b._syncStatusOnly();
    b.render();
  },true);
  function finish(e) {
    if(handle?.id!==e.pointerId)return;
    e.stopImmediatePropagation();
    const {i,changed,before}=handle;
    handle=null;
    if(!changed)return;
    const after=b.map.obstacles[i];
    b.map.obstacles[i]=before;
    if(e.type==='pointerup') {
      b._pushUndo();
      b.map.obstacles[i]=after;
    }
    b._revalidate(); b._syncUI(); b.render();
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,finish,true);
}
