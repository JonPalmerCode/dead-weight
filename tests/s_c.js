(()=>{const g=window.__game;g.skipRender=true;g.running=true;const out={};
 g.zombies.list.forEach(z=>{z.pos.set(100,0,100)});
 const P=g.player; P.pos.set(25,0,25); P.yaw=Math.PI; P.targetYaw=Math.PI;
 // aim cursor straight "up" screen = toward -z so player faces -z (yaw PI)
 g.rig.aimPoint=()=>false; P.targetYaw=Math.PI;
 const z=g.zombies.spawn(25,23.4,'walker'); z.state='idle'; z.t=0; 
 // 1) sneak attack crit: idle zombie in front
 for(let i=0;i<5;i++)g.step(1/30);
 const hp0=z.hp; out.facing=+(P.yaw).toFixed(2);
 const swing=()=>{g.input.state.pressed.add('primary'); for(let i=0;i<24;i++)g.step(1/30);};
 swing(); out.hpAfter1=Math.round(z.hp); out.state1=z.state;
 let n=1; while(z.alive && n<12){ swing(); n++; if(z.alive===false)break;} out.swings=n; out.alive=z.alive; out.kills=g.zombies.kills;
 // 2) zombie attacking player: spawn another adjacent, chase
 const z2=g.zombies.spawn(25,22,'walker'); P.hp=100; P.invuln=0; 
 for(let i=0;i<150;i++)g.step(1/30); out.z2state=z2.state; out.playerHp=P.hp;
 // 3) noise: far zombie notice thresholds
 const t={}; for(const [mode,sp] of [['walk',false],['sprint',true],['sneak',false]]){ const zz=g.zombies.spawn(25,10,'walker'); zz.yaw=0; zz.group.rotation.y=0; P.pos.set(25,0,25); const st=g.input.state; 
   P.noiseState=mode; let res=null; const mock={pos:P.pos,noiseState:mode,alive:true}; for(const d of [14,13,12,11,10,9,8,7,6,5,4,3]){ zz.pos.set(25,0,25-d*1); zz.yaw=0; mock.pos={x:25,z:25}; const s=zz.senses({pos:{x:25,z:25},noiseState:mode,alive:true},g.world); if(s){res=d;break;} } t[mode+(zz.yaw===0?'(zombie facing away)':'')]=res; zz.hp=0; zz.pos.set(100,0,100);} out.notice=t;
 g.skipRender=false; g.step(1/30); return JSON.stringify(out);})()
