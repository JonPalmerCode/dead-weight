import sys, time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    pg.goto('http://localhost:4173/'); pg.wait_for_function('window.__ready===true', timeout=120000)
    print(pg.evaluate('''(()=>{const g=window.__game,p=g.player;const root=p.model.root;
      let bb=null;root.updateMatrixWorld(true);
      const info=[];root.traverse(o=>{if(o.isSkinnedMesh||o.isMesh){o.geometry.computeBoundingBox();info.push([o.name,o.type,o.scale.x,JSON.stringify(o.geometry.boundingBox.max),o.visible])}});
      return JSON.stringify({rootScale:root.children[0].scale,rootPos:root.children[0].position,gpos:p.group.position,info, cam:g.rig.camera.position, tgt:g.rig.target})})()'''))
    b.close()
