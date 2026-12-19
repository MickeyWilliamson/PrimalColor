import {mountPresets} from './presetShelf.js';
import {records} from './playLog.js';
import {presets,preset,selection,applyProfile} from './towerProfiles.js';

export function loadLabStyle() {
  if (document.getElementById('lab-css')) return;
  const link=document.createElement('link');
  link.id='lab-css';
  link.rel='stylesheet';
  link.href=new URL('./balanceLab.css',import.meta.url).href;
  document.head.append(link);
}

const fields = {
  softCap:['Production cap',10,160,1],
  spawnInterval:['Seconds per troop',0.4,3,0.01],
  shieldInterval:['Block every N hits',2,12,1],
  upgradeCost:['Upgrade cost',2,65,1],
  beamRange:['Laser range',60,380,5],
  beamCooldown:['Laser delay (s)',0.4,5,0.05],
  mortarRange:['Shell range',150,1100,10],
  mortarCooldown:['Shell delay (s)',1,12,0.1],
  mortarDamage:['Shell damage',1,6,1],
  beamMinimum:['Troops to fire',0,20,1],
  speed:['Launch speed ×',0.8,1.6,0.01],
  attack:['Offensive Momentum ×',1,3,0.25]
};
const tips = {
  Original:'Live tower rules. Use this as your baseline.',
  'Tighter caps':'Lower production caps only. Prism starts at 20.',
  'Tower identity':'Lower caps. Forge grows fastest. Prism needs five defenders to fire and keeps its speed. Friendly rallies pause at capacity.',
  Custom:'Your adjustments apply to every faction in this tab.'
};

export function openWorkshop(onApply=()=>{}) {
  loadLabStyle();
  let draft=selection();
  const original=preset();
  const dlg=document.createElement('dialog');
  dlg.className='balance-lab workshop';
  dlg.setAttribute('aria-label','Tower Workshop');
  dlg.innerHTML=`
    <header><h2>Tower Workshop</h2><button type="button" aria-label="Cancel">×</button></header>
    <p>Use Test arena in Settings for solo play. Also applies to Lab and Builder. Regular Play stays unchanged.</p>
    <nav class="wk-presets"></nav><p class="wk-tip"></p>
    <details class="wk-shelf"></details>
    <form><div class="wk-fields"></div>
      <footer><span role="status"></span><button type="submit" class="lab-go">Apply to tests</button></footer>
    </form>`;
  const $=s=>dlg.querySelector(s);
  const form=$('form');
  $('header button').onclick=()=>dlg.close();
  dlg.onkeydown=e=>e.stopPropagation();
  dlg.onclose=()=>dlg.remove();
  const element=(tag,text)=>{
    const node=document.createElement(tag);
    node.textContent=text;
    return node;
  };
  for(const name of presets) {
    const button=element('button',name);
    button.onclick=()=>{draft=preset(name);draw();};
    $('nav').append(button);
  }
  const last=records().find(r=>r.match.source==='workshop' && r.settings?.tiers &&
    ['victory','defeat'].includes(r.match.outcome));
  if(last){
    const recall=element('button','Restore last test');
    recall.type='button';
    recall.className='wk-recall';
    recall.onclick=()=>{
      draft=structuredClone(last.settings);
      draw();
      $('.wk-tip').textContent='Restored the last finished Workshop match. Choose a transfer rule, then apply.';
    };
    $('nav').after(recall);
  }
  mountPresets($('.wk-shelf'),()=>{
    status();
    return $('footer button').disabled?null:structuredClone(draft);
  },profile=>{draft=profile;draw();});
  function status() {
    for(const btn of $('nav').children) btn.setAttribute('aria-pressed',String(btn.textContent===draft.name));
    $('.wk-tip').textContent=tips[draft.name];
    let error='';
    for(const [key,tiers] of Object.entries(draft.tiers)) {
      tiers.forEach((t,i)=>{
        if (i && t.softCap<tiers[i-1].softCap) error=key+' · Keep caps level or increasing.';
        if (t.upgradeCost && t.upgradeCost+2>t.softCap) error=key+' · Leave two troops after upgrading.';
        if (key==='prism' && draft.beamMinimum>t.softCap) error='Prism · Firing minimum exceeds cap.';
      });
    }
    if (!form.checkValidity()) error='Check highlighted values and limits.';
    $('footer span').textContent=error||draft.name;
    $('footer button').disabled=!!error;
  }
  function field(box,obj,base,key,caption) {
    const [title,min,max,step]=fields[key];
    const label=element('label',title);
    label.append(element('small','Original '+base[key]+' · '+min+'–'+max));
    const input=document.createElement('input');
    Object.assign(input,{type:'number',required:true,min,max,step,value:obj[key]});
    input.setAttribute('aria-label',caption+' '+title);
    input.oninput=()=>{
      draft.name='Custom';
      obj[key]=input.valueAsNumber;
      status();
    };
    label.append(input);
    box.append(label);
  }
  function draw() {
    const root=$('.wk-fields');
    root.replaceChildren();
    for(const [key,tiers] of Object.entries(draft.tiers)) {
      const name=key[0].toUpperCase()+key.slice(1);
      const panel=document.createElement('details');
      const title=element('summary','');
      const refresh=()=>title.textContent=name+'   ·   '+tiers.map(t=>t.softCap||'–').join(' / ');
      refresh();
      panel.oninput=refresh;
      panel.append(title);
      root.append(panel);
      if(key==='prism') {
        field(panel,draft,original,'beamMinimum',name);
        field(panel,draft,original,'speed',name);
      }
      tiers.forEach((tier,i)=>{
        const part=document.createElement('details');
        part.append(element('summary','Tier '+(i+1)));
        for(const k of Object.keys(fields)) if(tier[k]!=null)
          field(part,tier,original.tiers[key][i],k,name+' '+(i+1));
        panel.append(part);
      });
    }
    const extras=document.createElement('details');
    extras.append(element('summary','Momentum & reinforcements'));
    field(extras,draft,original,'attack','Combat');
    extras.append(element('p','2× awards 1 instead of 0.5 for defeating an enemy tower defender. Overdrive stays the same.'));
    root.append(extras);
    const rules=element('fieldset','');
    rules.className='wk-rules';
    rules.append(element('legend','Friendly reinforcements'));
    const explainer=element('p','');
    for(const [id,name,help] of [
      ['open','Unlimited','Friendly sends and rallies may exceed the production cap.'],
      ['rallies','Cap rallies','Rallies pause at the cap. You can still mass troops by hand.'],
      ['strict','Cap both','Manual sends and rallies reserve only free slots. Extra troops stay home.'],
      ['reserve','Reserve','Rallies pause at the cap. Manual sends may fill a 25% reserve.']
    ]) {
      const btn=element('button',name);
      btn.type='button';
      const active=(draft.limitTransfers?'strict':draft.reinforcements)===id;
      btn.setAttribute('aria-pressed',String(active));
      if(active) explainer.textContent=help;
      btn.onclick=()=>{
        draft.name='Custom';
        draft.limitTransfers=id==='strict';
        draft.reinforcements=id;
        for(const b of rules.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b===btn));
        explainer.textContent=help;
        status();
      };
      rules.append(btn);
    }
    rules.append(explainer);
    root.prepend(rules);
    status();
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if($('footer button').disabled) return;
    applyProfile(draft);
    onApply(selection());
    dlg.close();
  };
  document.body.append(dlg);
  draw();
  dlg.showModal();
}
