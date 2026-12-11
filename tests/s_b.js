(()=>{const g=window.__game;g.skipRender=true;
 g.zombies.list.forEach(z=>{z.pos.set(100,0,100)});
 const P=g.player.pos; const specs=[['walker',-2.4],['walker',-0.8],['bruiser',1.0],['walker',2.8]];
 const zs=specs.map(([t,dx])=>{const z=g.zombies.spawn(P.x+dx,P.z-4,t);z.update=function(dt,p,w,time){this.stateSpeed=this.state==='x'?0:0; this.animate(dt,time)};return z;});
 zs[0].state='chase'; zs[1].state='idle'; zs[2].state='attack'; zs[2].t=0.5; zs[3].state='stagger'; zs[3].t=.25;
 zs.forEach(z=>{z.yaw=Math.PI; z.group.rotation.y=Math.PI;});
 g.rig.dist=7; g.rig.pitch=.5; g.player.pos.z+=4; 
 for(let i=0;i<20;i++){ g.step(1/30); zs[2].t=0.5; zs[3].t=.25; }
 g.skipRender=false; g.step(1/30);
 return zs.map(z=>z.limbs.join(',')).join('|');})()
