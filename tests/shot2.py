import sys, time
from playwright.sync_api import sync_playwright
url, out, q = sys.argv[1], sys.argv[2], sys.argv[3]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    logs=[]; pg.on('console', lambda m: logs.append(m.type+': '+m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.add_init_script("localStorage.setItem('deadweight-settings', JSON.stringify({quality:'%s',showStats:true}))"%q)
    pg.add_init_script('window.__tp=%s' % (sys.argv[4] if len(sys.argv)>4 else 'null'))
    pg.goto(url); pg.wait_for_function('window.__ready===true', timeout=120000)
    pg.click('#overlay'); pg.mouse.move(900,300)
    pg.evaluate("window.__game.manual=true")
    # step simulation manually for deterministic motion
    pg.evaluate("(()=>{const g=window.__game;g.skipRender=true;g.running=true;g.kbm.keys.add('KeyW');for(let i=0;i<60;i++){g.step(1/30)}g.kbm.keys.delete('KeyW');if(window.__tp){g.player.pos.set(window.__tp[0],0,window.__tp[1]);g.rig.target.set(window.__tp[0],1.2,window.__tp[1]);}for(let i=0;i<20;i++)g.step(1/30);g.skipRender=false;g.step(1/30)})()")
    pg.screenshot(path=out)
    print(pg.evaluate('JSON.stringify({pos:window.__game.player.pos})'))
    print('\n'.join([l for l in logs if 'GL Driver' not in l][:15]))
    b.close()
