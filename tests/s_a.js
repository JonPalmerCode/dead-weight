(()=>{const g=window.__game;g.skipRender=true;
 const P=g.player.pos; 
 // clear existing zombies far away, place 4 in front of the player
 const zs=[ [3,12,'walker'],[-1.2,13.5,'walker'],[1.5,9.5,'bruiser'],[-4,8,'walker'] ];
 g.zombies.list.forEach(z=>{z.pos.set(100,0,100)});
 const made=zs.map(([dx,dz,t])=>g.zombies.spawn(P.x+dx*0.0+dx, P.z-dz*0.6, t));
 for(let i=0;i<90;i++) g.step(1/30);
 g.skipRender=false; g.step(1/30);
 return JSON.stringify(g.zombies.list.filter(z=>z.alive&&z.pos.x<50).map(z=>[z.typeName,z.state,+z.pos.x.toFixed(1),+z.pos.z.toFixed(1),z.limbs.join(',')]));})()
