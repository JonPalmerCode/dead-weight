(()=>{const g=window.__game;g.skipRender=true;g.running=true;
 g.zombies.list.forEach(z=>{z.pos.set(100,0,100)}); const P=g.player; P.pos.set(25,0,25);
 // aim straight toward +x: player should face +x with weapon side leading
 g.rig.aimPoint=(st,out)=>{out.set(35,0.9,25);return true;};
 for(let i=0;i<40;i++)g.step(1/30);
 g.rig.update=()=>{}; g.rig.camera.position.set(25,3.5,19); g.rig.camera.lookAt(25,1,25); g.rig.camera.updateMatrixWorld();
 g.skipRender=false; g.step(1/30);
 return JSON.stringify({yaw:+P.yaw.toFixed(2)});})()
