(()=>{const g=window.__game;g.skipRender=true;g.running=true;const out={};const P=g.player,inv=g.inv,st=g.input.state;
 g.zombies.list.forEach(z=>{z.pos.set(100,0,100)});
 const aimAt=(x,z)=>{g.rig.aimPoint=(s,o)=>{o.set(x,0.9,z);return true}; for(let i=0;i<30;i++)g.step(1/30);};
 const act=(a,n=1)=>{st.pressed.add(a);for(let i=0;i<n;i++)g.step(1/30)};
 let nails=g.loot.items.find(o=>o.type==='pickup'&&o.item.id==='nails'); P.pos.set(nails.x,0,nails.z+0.6); aimAt(nails.x,nails.z-5); out.nailsPrompt=g.hud.lastPrompt; act('interact'); out.nails=inv.count('nails');
 let bat=g.loot.items.find(o=>o.type==='pickup'&&o.item.w==='bat'); P.pos.set(bat.x,0,bat.z+0.6); aimAt(bat.x,bat.z-5); act('interact'); out.slots1=inv.weapons.map(w=>w&&w.id);
 inv.add('nails',3); out.canCraft=inv.canCraft({needs:{weapon:'bat',nails:4}}); out.crafted=inv.craft('nailbat'); out.slots2=inv.weapons.map(w=>w&&[w.id,w.dur]);
 const c=g.loot.items.find(o=>o.type==='container'&&o.loot.some(l=>l.id==='backpack')); P.pos.set(c.x+1.2,0,c.z); aimAt(c.x-3,c.z); out.prompt=g.hud.lastPrompt; act('interact'); for(let i=0;i<80;i++)g.step(1/30); out.hasPack=inv.hasPack; out.searched=c.searched; out.items=JSON.stringify(inv.items);
 inv.select(1); P.pos.set(25,0,25); const z=g.zombies.spawn(26.7,25,'walker'); z.state='idle'; aimAt(40,25); z.pos.set(26.7,0,25); z.state='idle'; z.t=0; const d0=inv.equipped.dur; act('primary'); for(let i=0;i<25;i++)g.step(1/30); out.dur=[d0,inv.equipped.dur,inv.equipped.id]; out.zhp=Math.round(z.hp);
 const z2=g.zombies.spawn(34,25.1,'walker'); aimAt(34,25); inv.add('grenade',1); const hp=z2.hp; act('grenade'); for(let i=0;i<90;i++)g.step(1/30); out.grenadeZ=[hp,Math.round(z2.hp),z2.alive,Math.round(P.hp)];
 P.hp=100; const z3=g.zombies.spawn(5,25,'walker'); z3.state='idle'; z3.t=0; z3.yaw=0; aimAt(13,25); z3.state='idle'; act('throwRock'); for(let i=0;i<120;i++)g.step(1/30); out.rockLure=[z3.state,+z3.pos.x.toFixed(1)];
 inv.add('gp_frame');inv.add('gp_barrel');inv.add('gp_grip'); out.pistol=inv.weapons.map(w=>w&&w.id); out.ammo=inv.count('ammo');
 inv.select(inv.weapons.findIndex(w=>w&&w.id==='pistol')); const z4=g.zombies.spawn(40,25,'walker'); z4.state='idle'; aimAt(60,25); z4.pos.set(40,0,25); z4.state='idle'; const h4=z4.hp; act('primary'); for(let i=0;i<12;i++)g.step(1/30); out.shot=[h4,Math.round(z4.hp),inv.count('ammo')];
 g.skipRender=false; g.step(1/30); return JSON.stringify(out);})()
