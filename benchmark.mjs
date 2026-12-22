import {readFileSync} from 'node:fs';
import {runMatch,RULES_S3,RULES_S2,verifyReplay} from './arena-sim.mjs';
const candidate=readFileSync(new URL('./rutanorte.js',import.meta.url),'utf8');
const reference=readFileSync(new URL('./controller.js',import.meta.url),'utf8');
function load(s){return new Function('globalThis',s+'\nreturn globalThis.controller;')({});}
const games=Number(process.argv[2]||8), first=Number(process.argv[3]||1);
let errors=0, failed=0;
for(const rules of [RULES_S3,RULES_S2]){
 let wins=0,loss=0,draw=0,match=0,sw=0,sl=0,sd=0;
 for(let i=first;i<first+games;i++){
  let delta=0;
  for(let p=0;p<2;p++){
   const a=load(candidate), b=load(reference), f=a.tick;
   a.tick=o=>{try{return f(o)}catch(e){if(!errors++)console.error(e);return {units:[]}}};
   const t=runMatch((i*2654435761)>>>0,p?b:a,p?a:b,{rules});
   if(!verifyReplay(t.replay,{rules}).ok)failed++;
   const winner=t.final.winner;match++;
   if(winner===p){wins++;delta++}else if(winner===1-p){loss++;delta--}else draw++;
  }
  if(delta>0)sw++;else if(delta<0)sl++;else sd++;
 }
 console.log(JSON.stringify({rules:rules.version,first,match,wins,loss,draw,sets:games,sw,sl,sd,errors,failed}));
}
if(failed||errors)process.exitCode=1;
