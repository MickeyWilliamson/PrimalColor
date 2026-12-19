// Limits apply to friendly orders. An attack that captures its target never
// loses surviving troops to a change of ownership.
export function policy(profile) {
  return profile?.limitTransfers ? 'strict' : profile?.reinforcements || 'open';
}
export function capacity(tower, rule, rally) {
  if (rule==='open' || (!rally && rule==='rallies')) return Infinity;
  if (!rally && rule==='reserve') return Math.ceil(tower.softCap*1.25);
  return tower.softCap;
}
export function freeSlots(sim, target, limit) {
  if (!Number.isFinite(limit)) return Infinity;
  let space=limit;
  for (const t of sim.troops) {
    if (!t.alive || t.owner!==target.owner) continue;
    if ((t.state==='transit' && t.targetTowerId===target.id) ||
        (t.state==='orbiting' && t.towerId===target.id)) space--;
  }
  return Math.max(0,space);
}
// Dead or redirected waves automatically release their slots.
export function reserveIncoming(sim) {
  for (const t of sim.towers) t.reserved=0;
  for (const t of sim.troops) {
    if (t.alive && t.state==='transit') {
      const dest=sim.towersById.get(t.targetTowerId);
      if (dest && dest.owner===t.owner) dest.reserved++;
    }
  }
}
