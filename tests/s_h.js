(()=>{const g=window.__game;g.skipRender=true;g.running=true;const inv=g.inv;
 inv.addPack(); inv.addWeapon('bat'); inv.addWeapon('axe'); inv.weapons[2].dur=9; inv.add('nails',5); inv.add('bandage',4); inv.add('grenade',2); inv.add('gp_frame');
 g.input.state.pressed.add('inventory'); g.step(1/30); g.skipRender=false; g.step(1/30); return 'ok'})()
