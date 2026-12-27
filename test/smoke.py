import sys, time, json
from playwright.sync_api import sync_playwright
url = sys.argv[1] if len(sys.argv) > 1 else 'file:///workspace/real-crash-craft-3d/index.html'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/opt/google/chrome/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':800})
    errs=[]
    pg.on('console', lambda m: errs.append(('console', m.type, m.text)) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
    pg.goto(url); pg.wait_for_timeout(2500)
    pg.screenshot(path='test/menu_desktop.png')
    print('menu visible', pg.is_visible('#menu'), 'bMake', pg.is_visible('#bMake'))
    pg.click('#b1p'); pg.wait_for_timeout(1500)
    print(json.dumps(pg.evaluate('__RC.state()')))
    pg.screenshot(path='test/game1.png')
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(2500); pg.keyboard.up('ArrowUp')
    print(json.dumps(pg.evaluate('__RC.state()')))
    pg.screenshot(path='test/game2.png')
    print('fps-ish', pg.evaluate('__RC.G.time'))
    print(errs)
    b.close()
