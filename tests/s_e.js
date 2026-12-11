(()=>{const g=window.__game,P=g.player;P.group.rotation.y=0;P.yaw=0;P.group.updateMatrixWorld(true);P.model.update(0.01);P.group.updateMatrixWorld(true);
 let v=null;P.model.skel.traverse(o=>{if(o.name.includes('visor'))v=o});const b=v.geometry;b.computeBoundingBox();
 const c=b.boundingBox.getCenter(new (P.group.position.constructor)());v.localToWorld(c);
 const head=P.model.fx.bones.Head.getWorldPosition(new (P.group.position.constructor)());
 const toe=P.model.fx.bones.LeftToeBase?P.model.fx.bones.LeftToeBase.getWorldPosition(new (P.group.position.constructor)()):null; const foot=P.model.fx.bones.LeftFoot.getWorldPosition(new (P.group.position.constructor)());
 return JSON.stringify({visorMinusHead:[c.x-head.x,c.z-head.z].map(n=>+n.toFixed(2)), toeMinusFoot:toe?[toe.x-foot.x,toe.z-foot.z].map(n=>+n.toFixed(2)):null});})()
