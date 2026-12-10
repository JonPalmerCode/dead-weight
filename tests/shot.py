import sys, time
from playwright.sync_api import sync_playwright
url = sys.argv[1]; out = sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text))
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto(url); pg.wait_for_function('window.__ready===true', timeout=120000)
    pg.click('#overlay'); pg.mouse.move(900,300)
    pg.keyboard.down('KeyW'); time.sleep(2.5); pg.keyboard.up('KeyW')
    time.sleep(1)
    pg.screenshot(path=out)
    print(pg.evaluate('JSON.stringify({pos:window.__game.player.pos, fps:window.__game.fps, q:window.__game.renderer.q, model:!!window.__game.player.model, fb:window.__game.player.model&&window.__game.player.model.fallback})'))
    print('\n'.join(logs[:20]))
    b.close()
