import { counters, transferCounters, towerKeys, verbs, eventLimit, historyLimit } from '../src/dev/matchStats.js';
import { MAPS, CHAPTERS } from '../src/sim/maps.js';

// No feedback text, arbitrary map names, seeds, account IDs or client headers.
const maps=['builder',...MAPS.map(m=>m.id),...CHAPTERS.map(c=>c.randomMapId)];
const fields=['id','at','source','map','outcome','stars','seconds','attempt','personalBest','mode','difficulty','color',
  'layout','profile','rule','build','stats','towers','history','timeline','omitted','tuning'];
const exact=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));
const number=n=>Number.isFinite(n) && n>=-1 && n<1e9;
const vector=(a,len)=>Array.isArray(a)&&a.length===len&&a.every(number);
const series=(a,n,valid)=>Array.isArray(a)&&a.length<=n&&a.every(valid);
export function validReport(r){
  return !!(exact(r,fields) && typeof r.id==='string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(r.id)
    && Number.isSafeInteger(r.at) && r.at>0 && r.at<=8640000000000000 && maps.includes(r.map)
    && ['workshop','builder','sandbox','developer','daily','solo'].includes(r.source)
    && ['victory','defeat','restart','left'].includes(r.outcome)
    && ['red','yellow','blue'].includes(r.color) && ['1v1','3way'].includes(r.mode)
    && ['landscape','portrait'].includes(r.layout) && ['easy','normal','hard'].includes(r.difficulty)
    && ['Original','Tower identity','Tighter caps','Custom'].includes(r.profile)
    && ['strict','reserve','rallies','open'].includes(r.rule)
    && typeof r.build==='string' && /^\d{1,3}\.\d{1,4}$/.test(r.build)
    && number(r.seconds) && r.seconds>=0 && [0,1,2,3].includes(r.stars)
    && number(r.omitted) && number(r.attempt) && typeof r.personalBest==='boolean'
    && (exact(r.stats,counters) || exact(r.stats,[...counters,...transferCounters])) && Object.values(r.stats).every(number)
    && series(r.towers,80,t=>exact(t,towerKeys)&&Object.values(t).every(number))
    && series(r.timeline,eventLimit,t=>Array.isArray(t)&&t.length===5&&verbs.includes(t[1])&&vector([t[0],...t.slice(2)],4))
    && series(r.history,historyLimit,t=>vector(t,5)) && series(r.tuning,150,number));
}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=status=>json({ok:false},status);
const ttl=90*86400;
async function authorized(request,secret){
  const bytes=new TextEncoder();
  const actual=request.headers.get('authorization')||'';
  if(actual.length>140 || !actual.startsWith('Bearer '))return false;
  // Fixed-size digests and the Workers constant-time comparison.
  const hash=s=>crypto.subtle.digest('SHA-256',bytes.encode(s));
  const [a,b]=await Promise.all([hash(actual.slice(7)),hash(secret)]);
  return crypto.subtle.timingSafeEqual(a,b);
}
export async function playtests(request,env){
  const url=new URL(request.url);
  const db=env.PLAYTEST_DB, write=env.PLAYTEST_WRITE, read=env.PLAYTEST_READ;
  if(!db || !write || !read || write.length<32 || read.length<32 || write===read ||
    url.hostname!==env.PLAYTEST_HOST || url.protocol!=='https:')return fail(503);
  if(!['POST','GET'].includes(request.method))return fail(405);
  const origin=request.headers.get('Origin');
  if(origin && origin!==url.origin)return fail(403);
  const check=request.method==='GET' && url.searchParams.get('check')==='1';
  try {
    if(!await authorized(request,check||request.method==='POST'?write:read))return fail(401);
    if(check){
      await db.prepare('SELECT id FROM playtests LIMIT 1').first();
      return json({ok:true});
    }
    const cutoff=Math.floor(Date.now()/1000)-ttl;
    if(request.method==='GET'){
      const {results}=await db.prepare('SELECT payload FROM playtests WHERE received > ? ORDER BY received DESC, id LIMIT 500').bind(cutoff).all();
      return json({ok:true,reports:results.map(r=>JSON.parse(r.payload))});
    }
    if(!request.headers.get('content-type')?.startsWith('application/json'))return fail(415);
    const length=Number(request.headers.get('content-length'));
    if(!Number.isInteger(length)||length<1||length>32768)return fail(413);
    const payload=await request.text();
    if(payload.length>32768)return fail(413);
    let report;
    try {report=JSON.parse(payload);} catch {return fail(400);}
    if(!validReport(report))return fail(422);
    await db.batch([
      db.prepare('DELETE FROM playtests WHERE received <= ?').bind(cutoff),
      db.prepare('INSERT OR IGNORE INTO playtests(id,received,payload) VALUES (?,unixepoch(),?)')
        .bind(report.id,JSON.stringify(report))
    ]);
    return json({ok:true});
  } catch {return fail(503);}
}
