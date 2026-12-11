import sys, time, json
from playwright.sync_api import sync_playwright
out = sys.argv[1]; script = sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    logs=[]; pg.on('console', lambda m: logs.append(m.type+': '+m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.add_init_script("localStorage.setItem('deadweight-settings', JSON.stringify({quality:'medium',showStats:true}))")
    pg.goto('http://localhost:4173/'); pg.wait_for_function('window.__ready===true', timeout=120000)
    pg.click('#overlay'); pg.mouse.move(640,300)
    pg.evaluate("window.__game.manual=true")
    r = pg.evaluate(script)
    pg.screenshot(path=out)
    print(r)
    print('\n'.join([l for l in logs if 'GL Driver' not in l and 'deprecated' not in l][:15]))
    b.close()
