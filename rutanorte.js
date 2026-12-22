// RutaNorte | autonomous player for the battle.training Armor simulation.
// No libraries, network calls or persistent state outside a round.
globalThis.controller = (() => {
  const F = 65536, A = Math.PI / 2048, abs = Math.abs, hypot = Math.hypot;
  const angle = (x,y) => Math.round(Math.atan2(y,x)/A);
  const wrap = d => ((d+2048)&4095)-2048;
  const clip = x => Math.round(Math.max(-1, Math.min(1,x))*F);
  let R, W, H, fields, speed, teams, rally, state, maps;
  const cell=(x,y)=> Math.floor(y)*W+Math.floor(x);
  const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)/F;
  // Reverse shortest paths with integer travel-time buckets. Treat a corner
  // as blocked if either of the two adjoining squares is impassable.
  function field(goal){
    const n=W*H, D=new Int32Array(n).fill(1e8), parent=new Int32Array(n).fill(-1);
    const Q=[[]], steps=[1,-1,W,-W,W+1,W-1,1-W,-W-1];
    for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++){
      const p=x+y*W;
      if(speed[p] && (x+.5-goal.x/F)**2+(y+.5-goal.y/F)**2<3){
        Q[0].push(p);D[p]=0;
      }
    }
    for(let cost=0;cost<Q.length;cost++){
      const buckets=Q[cost]; if(!buckets)continue;
      for(const p of buckets){
        if(D[p]!==cost)continue;
        for(let i=0;i<8;i++){
          const q=p+steps[i];if(!speed[q])continue;
          if(i>3 && !(speed[p+(i%2?-1:1)] && speed[p+(i<6?W:-W)]))continue;
          let d=cost+Math.max(1,Math.round((i<4?7:10)*(speed[q]+speed[p])))+
            Math.min(15,Math.max(0,maps.heights[p]-maps.heights[q]-1));
          if(d>=D[q])continue;
          D[q]=d; parent[q]=p; (Q[d]||(Q[d]=[])).push(q);
        }
      }
    }
    return {D,parent};
  }
  function clear(x,y,dx,dy){
    let n=Math.ceil(hypot(dx,dy)*3);
    for(let i=1;i<=n;i++)if(!speed[cell(x+dx*i/n,y+dy*i/n)])return false;
    return true;
  }
  function hello(h){
    R=h.rules; maps=h.map;W=maps.width;H=maps.height;state={};teams={};
    speed=maps.terrain.map((t,i)=>i%W===0||i%W===W-1||i<W||i>=W*(H-1)||!R.terrainSpeed[t]?0:F/R.terrainSpeed[t]);
    fields=h.objectives.map(field);
    const sp=h.map.spawns[h.side], start=cell(sp[0],sp[1]);
    const ids=h.objectives.map((_,i)=>i).sort((a,b)=>h.objectives[b].weight-h.objectives[a].weight||fields[a].D[start]-fields[b].D[start]);
    rally=ids[0];
    let n=0;
    for(const u of h.units){
      teams[u.id]=u.kind==='mbt'?rally:u.kind==='scout'?(ids[2]??ids[1]??rally):ids[n++%ids.length];
      state[u.id]={jam:0,turn:0};
    }
  }
  function drive(u,obs,ord,tgt){
    const st=state[u.id],spec=R.units[u.kind], g=obs.objectives[tgt],f=fields[tgt];
    const x=u.x/F, y=u.y/F, p=cell(x,y);
    st.jam=u.blocked?st.jam+1:Math.max(0,st.jam-1);
    const inZone=dist(u,g)<g.radius/F-1.25;
    let dx=g.x/F-x,dy=g.y/F-y;
    const danger=obs.incoming.find(b=>b.ticks<28&&dist(b,u)<3.7);
    if(danger){
      dx=x-danger.x/F;dy=y-danger.y/F;
      if(abs(wrap(angle(dx,dy)-u.heading))>1100){ord.throttle=-F;return;}
    }else if(inZone){
      const face=ord.aimAt||[maps.spawns[1-obs.side][0]*F,maps.spawns[1-obs.side][1]*F];
      ord.steer=clip(wrap(angle(face[0]-u.x,face[1]-u.y)-u.heading)/spec.turnRate);
      return;
    }else{
      let q=p;
      for(let k=0;k<5;k++){
        q=f.parent[q]; if(q<0)break;
        const a=q%W+.5-x,b=Math.floor(q/W)+.5-y;
        if(k && !clear(x,y,a,b))break;
        dx=a;dy=b;
      }
      for(const v of obs.units){
        if(v.id===u.id||!v.alive)continue;
        let a=x-v.x/F,b=y-v.y/F, d=hypot(a,b);
        if(d<2.2&&d>.01 && a*dx+b*dy<0){
          const z=(2.2-d)/d;
          const ox=dx+z*(a-b),oy=dy+z*(a+b);
          if(clear(x,y,ox*.45,oy*.45)){dx=ox;dy=oy;}
        }
      }
    }
    if(st.jam>5&&!st.turn){st.turn=11;st.jam=0;}
    if(st.turn>0){st.turn--;ord.throttle=-F;ord.steer=u.id%2?F:-F;return;}
    const d=wrap(angle(dx,dy)-u.heading);
    ord.steer=clip(d/spec.turnRate);
    ord.throttle=clip(abs(d)<290?1:abs(d)<640?.45:0);
  }
  function tick(o){
    const orders=[];
    for(const u of o.units){
      if(!u.alive)continue;
      const cmd={id:u.id},spec=R.units[u.kind],gun=spec.gun;
      let best=null,points=-Infinity;
      for(const c of o.contacts){
        if(c.kind==='drone'&&gun.antiAir===false)continue;
        const d=dist(u,c);
        const value=(d<gun.maxRange/F?120:0)+(c.seenBy.includes(u.id)?20:0)+
          (c.kind==='mbt'?12:c.kind==='apc'?8:0)-d-13*c.hpFrac/F;
        if(value>points){points=value;best=c;}
      }
      if(best){
        const t=dist(u,best)*F/gun.shellSpeed;
        const px=Math.round(best.x+Math.cos(A*best.heading)*best.speed*t);
        const py=Math.round(best.y+Math.sin(A*best.heading)*best.speed*t);
        cmd.aimAt=[px,py];
        const dx=px-u.x,dy=py-u.y,len=hypot(dx,dy);
        if(!u.reload&&u.ammo!==0&&len<gun.maxRange&&abs(wrap(angle(dx,dy)-u.turret))<spec.turretRate+4){
          const friend=R.friendlyFire && o.units.some(v=>{
            if(v.id===u.id||!v.alive)return false;
            const a=v.x-u.x,b=v.y-u.y,fraction=(a*dx+b*dy)/(len*len);
            return fraction>0&&fraction<1&&abs(a*dy-b*dx)<.7*F*len;
          });
          if(!friend)cmd.fire=true;
        }
      }
      if(o.canMove){
        let goal=teams[u.id];
        if(goal!==rally&&o.objectives[rally].owner!==o.side&&
           !o.units.some(v=>v.alive&&teams[v.id]===rally)&&u.kind!=='apc') goal=rally;
        drive(u,o,cmd,goal);
      }
      orders.push(cmd);
    }
    return {units:orders};
  }
  return {draft:()=>['apc','apc','scout','mbt'],hello,tick};
})();
