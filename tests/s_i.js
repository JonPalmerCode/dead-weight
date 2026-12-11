(()=>{const g=window.__game;g.skipRender=true;g.running=true;const out={};const P=g.player,inv=g.inv,st=g.input.state;
 g.zombies.list.forEach(z=>{z.pos.set(300,0,300)}); // park everything far away (they sleep)
 const aimAt=(x,z)=>{g.rig.aimPoint=(s,o)=>{o.set(x,0.9,z);return true}; for(let i=0;i<20;i++)g.step(1/30);};
 const act=(a,n=1)=>{st.pressed.add(a);for(let i=0;i<n;i++)g.step(1/30)};
 out.obj0=g.objectives&&g.objectives.main.map(t=>t.text+':'+t.done);
 // 1) key cabinet
 const cab=g.loot.items.find(o=>o.label==='Key cabinet'); out.cab=!!cab; P.pos.set(cab.x,0,cab.z+1.2); aimAt(cab.x,cab.z-3); out.p1=g.hud.lastPrompt; act('interact'); for(let i=0;i<70;i++)g.step(1/30); out.key=inv.count('tower_key');
 // 2) gate
 P.pos.set(30,0,-82.5); aimAt(30,-95); out.p2=g.hud.lastPrompt; act('interact'); for(let i=0;i<60;i++)g.step(1/30); out.gateOpen=g.level.state.gateOpen; out.gateRot=+g.level.gatePivot.rotation.y.toFixed(2);
 // walk through gate with collisions: place at gate and move inside
 P.pos.set(30,0,-83); st.move.x=0; aimAt(30,-100); g.kbm.keys.add('KeyW'); // camera forward = -z
 for(let i=0;i<90;i++)g.step(1/30); g.kbm.keys.delete('KeyW'); out.afterWalk=[+P.pos.x.toFixed(1),+P.pos.z.toFixed(1)];
 // 3) radio
 P.pos.set(30,0,-99.2); aimAt(30,-110); out.p3=g.hud.lastPrompt; act('interact'); out.overlay=g.overlays.open; g.overlays.el.click(); g.overlays.el.click(); g.overlays.el.click(); out.complete=g.level.state.complete; out.overlay2=g.overlays.open&&document.querySelector('#story h2')?.textContent;
 g.overlays.show(false);
 // 4) axe side mission: find an axe container
 const axeC=g.loot.items.find(o=>o.type==='container'&&o.loot.some(l=>l.w==='axe')); P.pos.set(axeC.x+(axeC.label==='Car'?2.4:1.4),0,axeC.z); aimAt(axeC.x,axeC.z); out.p4=g.hud.lastPrompt; act('interact'); for(let i=0;i<90;i++)g.step(1/30); out.hasAxe=g.level.hasAxe();
 P.pos.set(-26.8,0,-62); aimAt(-34,-62); for(let i=0;i<5;i++)g.step(1/30); out.p5=g.hud.lastPrompt; out.sideObj=g.objectives.side.map(t=>t.text+':'+t.done); const gr0=inv.count('grenade'); act('interact'); for(let i=0;i<130;i++)g.step(1/30); out.freed=g.level.state.freed; out.grenades=[gr0,inv.count('grenade')]; out.axeDur=inv.weapons.find(w=>w&&w.id==='axe')?.dur;
 for(let i=0;i<30;i++)g.step(1/30); out.npc=g.level.npcState;
 g.skipRender=false; g.step(1/30); return JSON.stringify(out);})()
