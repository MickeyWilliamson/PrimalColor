import { CanvasRenderer } from '../render/canvasRenderer.js';
import { ParticleSystem } from '../render/particles.js';
import { createMatch, DT } from './balanceEngine.js';

export function watchMatch(panel,job,back) {
  const match=createMatch(job);
  panel.innerHTML=`<div class="lab-actions"><button>Back</button><button>Pause</button><button>1×</button></div>
    <p></p><canvas aria-label="Live AI match"></canvas><div class="lab-scores"></div>`;
  const [exit,pause,rate]=panel.querySelectorAll('button');
  const score=panel.querySelector('.lab-scores');
  const cards=job.seats.map((bot,i)=>{
    const card=document.createElement('div');
    card.className='seat-'+i;
    card.innerHTML='<strong></strong><span></span><small></small>';
    card.firstChild.textContent=bot.id+' · '+bot.level;
    card.lastChild.textContent=bot.style;
    score.append(card);
    return card;
  });
  const canvas=panel.querySelector('canvas');
  const renderer=new CanvasRenderer(canvas,new ParticleSystem());
  renderer.setTheme(document.body.dataset.theme);
  renderer.setMode('playing');
  renderer.resize(true);
  const resize=new ResizeObserver(()=>{renderer.resize();draw();});
  const speeds=[1,2,4,8];
  let speed=0,paused=false,last=performance.now(),debt=0,frame,outcome=null;
  function draw() {
    const counts=match.sim.getFactionSummary();
    cards.forEach((card,i)=>{
      const n=counts[match.sim.activeFactions[i]];
      card.children[1].textContent=n.towers+' towers · '+n.troops+' units';
    });
    panel.querySelector('p').textContent=job.map.name+' · '+job.seed+' · '+
      Math.floor(match.sim.elapsed)+'s'+(outcome?' · '+(outcome.seat>=0?outcome.winner+' wins':outcome.winner):'');
    renderer.render(match.sim,null,DT);
  }
  function tick(now) {
    if(!paused) {
      debt+=Math.min(.1,(now-last)/1000)*speeds[speed];
      const steps=Math.max(0,Math.floor(debt/DT));
      debt-=steps*DT;
      if(steps) {outcome=match.advance(steps);draw();}
    }
    last=now;
    if(!outcome) frame=requestAnimationFrame(tick);
    else pause.disabled=rate.disabled=true;
  }
  exit.onclick=back;
  pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Resume':'Pause';};
  rate.onclick=()=>{speed=(speed+1)%speeds.length;rate.textContent=speeds[speed]+'×';};
  draw();
  resize.observe(canvas);
  frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);resize.disconnect();renderer.destroy();panel.replaceChildren();};
}
