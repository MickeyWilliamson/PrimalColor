import {GameSim} from '../src/sim/gameSim.js';
import {MAPS} from '../src/sim/maps.js';
import {SIM_CONFIG} from '../src/config.js';

const count = Number(process.argv[2] ?? 6);
if (!Number.isInteger(count) || count < 1) throw Error('Expected positive match count');
for (const map of MAPS.slice(0, 3)) {
  const wins = [0, 0], times = [];
  let draws = 0, capped = 0;
  for (let i = 0; i < count; i++) {
    const sim = new GameSim({mapId:map.id, seed:'balance-'+i, mode:'1v1', difficulty:'normal', aiControlsPlayer:true});
    const dt = SIM_CONFIG.fixedDt;
    let ticks = 0;
    while (sim.status === 'playing' && ticks * dt < 240) {
      sim.step(dt);
      sim.drainEvents();
      ticks++;
    }
    if (sim.status === 'playing') capped++;
    else if (!sim.winnerFaction) draws++;
    else {
      wins[sim.activeFactions.indexOf(sim.winnerFaction)]++;
      times.push(ticks * dt);
    }
  }
  console.log(JSON.stringify({map:map.name, count, wins, draws, capped,
    meanWinSeconds:times.length ? Math.round(times.reduce((a,b)=>a+b,0)/times.length) : null}));
}
