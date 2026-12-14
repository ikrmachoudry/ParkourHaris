// v856: aims the crosshair at the centre of every upper-floor window of 24 Gojra buildings from 8 / 12 / 17 m and records where the thrown grenade lands (MODE=base switches the assist off, OUT=file.json). Needs a running server on :3199 and playwright.
const { chromium } = require('playwright'); const OUT=process.env.OUT||'nd1.json';
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const ctx=await b.newContext({viewport:{width:900,height:500},serviceWorkers:'block'}); await ctx.addInitScript(()=>{localStorage.setItem('ph_name','T');localStorage.setItem('ph_guide_done','1');});
const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(String(e).slice(0,300)));
await pg.goto('http://localhost:3199/?map=gojra&nopack=1&lite=1&v='+Date.now()); await pg.waitForFunction(()=>window.__ph,null,{timeout:120000});
await pg.evaluate(()=>window.__runMode('solo'));
await pg.waitForFunction(()=>{const r=window.__ph.race;const cs=r&&r.mission&&r.mission.cs;return cs&&cs.on&&cs.dropping&&cs.drop&&cs.drop.ph==='plane';},null,{timeout:600000,polling:3000});
await pg.waitForFunction(()=>!window.__ph.loadScreen.visible,null,{timeout:600000,polling:3000});
await pg.evaluate(()=>{const R=window.__ph.race,cs=R.mission.cs; cs.endDrop(true); window.__PR={R,cs}; });

const picks=await pg.evaluate(()=>{const {cs}=window.__PR; const bl=cs.sim.L.buildings, per={}; const out=[]; bl.forEach((B,i)=>{const k=B.kind; if(!['pubf','pubf3','pub2','pubh','mall2','clinic','apart','office2'].includes(k))return; per[k]=(per[k]||0)+1; if(per[k]<=3) out.push(i);}); return out;});
const all=[];
for(const bi of picks){
 const res=await pg.evaluate(([bi,MODE])=>{
  const {R,cs}=window.__PR, B=cs.sim.L.buildings[bi], SL=0.3, b=R.me.body, bx=1500+B.x, bz=1500+B.z; R.__noAssist=(MODE==='base'); R.__noGlassPass=(MODE==='base');
  const out={kind:B.kind,i:bi,fl:B.fl,roof:B.roof,wins:[]}; let boom=null; R.grenadeBoom=(x,y,z)=>{boom={x,y,z};};
  const Fk=(k)=>B.fy+k*(B.fh+SL);
  for(const o of (B.openings||[])){ if(o.k!=='win') continue; let k=0; for(let f=1;f<(B.fl||1);f++){ if(o.y0>=f*(B.fh+SL)-0.3) k=f; } if(k<1) continue;
    const alongX=(o.s==='N'||o.s==='S'), sg=(o.s==='N'||o.s==='W')?-1:1; const wx=alongX?bx+o.c:bx+sg*B.w/2, wz=alongX?bz+sg*B.d/2:bz+o.c, wy=B.fy+(o.y0+o.y1)/2;
    for(const Dp of [8,12,17]){ const nx=alongX?0:sg, nz=alongX?sg:0; const px=wx+nx*Dp, pz=wz+nz*Dp, gy=R.world.terrain(px,pz); const g=R.world.findGround({x:px,y:gy+2,z:pz},gy+2,false); if(g&&Math.abs(g.top-gy)>0.4) continue; if(cs.sim.L.buildings.some(q=>q!==B&&Math.abs(px-1500-q.x)<q.w/2+1.2&&Math.abs(pz-1500-q.z)<q.d/2+1.2)) continue;
      b.x=px;b.z=pz;b.y=g?g.top:gy;b.vx=b.vz=0;b.vy=0;b.grounded=true;R.prone=false;R.crouch=false; const yawC=Math.atan2(-(wx-px),-(wz-pz)); R.camYaw=yawC; b.yaw=yawC+Math.PI; R.camInit=false;
      let best=null; for(let p=-0.8;p<=0.3;p+=0.01){ R.camPitch=p; R.updateCamera(1.0); R.updateCamera(1.0); R.camera.updateMatrixWorld(true); const cam=R.camera.position, dv=R.camera.getWorldDirection(new cam.constructor()); const hz=Math.hypot(dv.x,dv.z); const hd=Math.hypot(wx-cam.x,wz-cam.z); const yr=cam.y+dv.y*(hd/hz); const e=Math.abs(yr-wy); if(!best||e<best.e) best={e,p}; }
      if(best.e>0.7){ out.wins.push({k,Dp,s:o.s,c:o.c,skip:'noaim',e:+best.e.toFixed(2)}); continue; }
      const rows=[]; for(const dp of [-0.06,-0.03,0,0.03,0.06]){ R.camPitch=best.p+dp; for(let q=0;q<3;q++)R.updateCamera(1.0); R.camera.updateMatrixWorld(true);
        const t=R.nadeTarget(); const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw); const x0=b.x+fx*0.55,y0=b.y+1.55,z0=b.z+fz*0.55; const f=R.nadeFlight(x0,y0,z0,t);
        const r=R.nadeSim(x0,y0,z0,f.vx,f.vy,f.vz); const inF=r&&Math.abs(r.x-bx)<B.w/2&&Math.abs(r.z-bz)<B.d/2; const ok=!!(inF&&Math.abs(r.y-Fk(k))<0.5);
        rows.push([+dp.toFixed(2),t.win?1:0,ok?1:0,r?+r.y.toFixed(1):null]); }
      out.wins.push({k,Dp,s:o.s,c:o.c,rows}); }
  } return out; }, [bi,process.env.MODE||'new']);
 all.push(res); console.log(res.kind,res.i,'wins',res.wins.length);
}
require('fs').writeFileSync(process.env.OUT,JSON.stringify(all)); await b.close(); process.exit(0)})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
