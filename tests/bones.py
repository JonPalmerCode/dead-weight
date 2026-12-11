from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg = b.new_page(); pg.goto('http://localhost:4173/'); pg.wait_for_function('window.__ready===true', timeout=120000)
    print(pg.evaluate('''(()=>{const r=window.__game.player.model.root;const out=[];r.traverse(o=>{if(o.isBone)out.push(o.name)});
      const m=[];r.traverse(o=>{if(o.isSkinnedMesh)m.push([o.name,o.material.type,o.material.map?[o.material.map.image.width,o.material.map.image.height]:null,o.material.color.getHexString()])});return JSON.stringify({bones:out,m})})()'''))
    b.close()
