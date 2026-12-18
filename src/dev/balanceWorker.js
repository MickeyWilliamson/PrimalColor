import { createMatch, schedule } from './balanceEngine.js';

// One message per complete rotation, so a cancelled run never counts
// a partial group as evidence in favor of one starting position.
self.onmessage=({data})=>{
  try {
    const jobs=schedule(data);
    const n=data.bots.length*(data.profiles?.length||1);
    for(let i=0;i<jobs.length;i+=n) {
      const results=jobs.slice(i,i+n).map(job=>createMatch(job).advance(Infinity));
      self.postMessage({results});
    }
  } catch(error) {
    self.postMessage({error:error.message});
  }
};
