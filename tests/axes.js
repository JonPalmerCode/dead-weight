(()=>{const g=window.__game, THREE_Q=g.player.model.fx.bones.Hips.quaternion.constructor, m=g.player.model, fx=m.fx, out={};
 g.player.group.rotation.y=0; 
 const test=(arm,hand)=>{const res={};const b=fx.bones[arm],h=fx.bones[hand];
  m.update(0.016); g.player.group.updateMatrixWorld(true);
  const base=h.getWorldPosition(h.position.clone()); res.base=[base.x,base.y,base.z].map(v=>+v.toFixed(2));
  for(const ax of [0,1,2]) for(const sg of [1,-1]){ const q0=b.quaternion.clone(); const e=[0,0,0]; e[ax]=sg*1.2; fx.clear(); fx.add(arm,...e); fx.apply(); g.player.group.updateMatrixWorld(true); const p=h.getWorldPosition(h.position.clone()); res['xyz'[ax]+(sg>0?'+':'-')]=[p.x-base.x,p.y-base.y,p.z-base.z].map(v=>+v.toFixed(2)); b.quaternion.copy(q0); }
  return res;};
 out.L=test('LeftArm','LeftHand'); out.R=test('RightArm','RightHand'); out.LF=test('LeftForeArm','LeftHand'); out.Spine=test('Spine','Head'); return JSON.stringify(out);})()
