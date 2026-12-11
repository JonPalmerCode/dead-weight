(()=>{const g=window.__game;g.skipRender=true;g.running=true;const out={};const P=g.player,inv=g.inv,st=g.input.state;
 g.zombies.list.forEach(z=>{z.pos.set(100,0,100)}); P.pos.set(25,0,25);
 g.rig.aimPoint=(s,o)=>{o.set(P.pos.x+9,0.9,P.pos.z);return true};
 inv.add('grenade',1); st.pressed.add('grenade'); g.step(1/30); out.n=g.throwables.list.length; out.g=inv.count('grenade'); out.paused=!!g.paused; out.running=g.running;
 for(let i=0;i<20;i++)g.step(1/30); const o=g.throwables.list[0]; out.o=o&&[o.mesh.position.x.toFixed(1),o.mesh.position.y.toFixed(2),o.landed,o.fuse.toFixed(2)];
 return JSON.stringify(out);})()
