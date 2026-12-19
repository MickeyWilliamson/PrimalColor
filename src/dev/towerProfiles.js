import { TOWER_ARCHETYPES } from '../config.js';

export const presets = ['Original','Tighter caps','Tower identity'];
const caps = {forge:[35,50,70],prism:[20,32,45],bastion:[50,70,95],mortar:[28,38,52]};

export function preset(name = presets[0]) {
  const tiers = {};
  for (const [key,limits] of Object.entries(caps)) {
    tiers[key] = TOWER_ARCHETYPES[key].tiers.map((base,index) => {
      const tier = {...base};
      if (name !== 'Original') tier.softCap = limits[index];
      if (name === 'Tower identity') {
        if (key === 'forge') tier.spawnInterval = [0.95,0.74,0.58][index];
        if (key === 'prism') tier.spawnInterval = [1.2,0.92,0.70][index];
      }
      return tier;
    });
  }
  return {name,tiers,beamMinimum:name==='Tower identity'?5:0,
    speed:TOWER_ARCHETYPES.prism.launchSpeedMult,attack:1,limitTransfers:false,reinforcements:name==='Tower identity'?'rallies':'open'};
}

// The selection lives only in this tab. Match snapshots never mutate the presets.
let selected = preset();
export function selection() { return structuredClone(selected); }
export function applyProfile(profile) { selected = structuredClone(profile); }

export function alternate(map) {
  const x = {memphis_labyrinth:720, solar_orbital:615}[map.id];
  if (!x) return map;
  return {...map, name:map.name+' · Shift', towers:map.towers.map(t=>
    t.archetype==='prism' && t.x<700 ? {...t,x} : {...t})};
}
