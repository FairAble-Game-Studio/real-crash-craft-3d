from playwright.sync_api import sync_playwright
import json, sys
URL = sys.argv[1] if len(sys.argv) > 1 else 'file:///workspace/real-crash-craft-3d/index.html'
TAG = sys.argv[2] if len(sys.argv) > 2 else 'local'
R = {}
errs = []
def hook(pg):
    pg.on('pageerror', lambda e: errs.append(('pageerror', str(e)[:300])))
    pg.on('console', lambda m: errs.append(('console', m.type, m.text[:300])) if m.type == 'error' else None)
def wait_until(pg, expr, timeout=60):
    t = 0
    while t < timeout * 1000:
        if pg.evaluate(expr): return True
        pg.wait_for_timeout(250); t += 250
    return False
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/opt/google/chrome/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    # menus
    for vp, mob, name in [((1280, 800), False, 'desktop'), ((390, 844), True, 'mobile')]:
        pg = b.new_page(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=mob, has_touch=mob)
        hook(pg); pg.goto(URL); pg.wait_for_timeout(2000)
        res = {}
        for sel in ['#bMake', '#bJoin']:
            bb = pg.locator(sel).bounding_box()
            res[sel] = bool(bb and bb['y'] >= 0 and bb['y'] + bb['height'] <= vp[1] and pg.is_visible(sel))
        res['scrollY'] = pg.evaluate('window.scrollY + document.getElementById("mScroll").scrollTop')
        R['menu_' + name] = res
        pg.screenshot(path=f'test/{TAG}_menu_{name}.png')
        pg.close()
    pg = b.new_page(viewport={'width': 1280, 'height': 800})
    hook(pg); pg.goto(URL); pg.wait_for_timeout(1500)
    # no auto drive
    pg.click('#b1p'); pg.wait_for_timeout(500)
    s0 = pg.evaluate('__RC.state()')[0]
    pg.wait_for_timeout(2500)
    s1 = pg.evaluate('__RC.state()')[0]
    R['no_autodrive'] = {'speed_after_2.5s': round(s1['speed'], 3), 'moved_m': round(((s1['x']-s0['x'])**2 + (s1['z']-s0['z'])**2) ** 0.5, 3)}
    # throttle then release -> coasts (momentum), eventually stops on ground
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(1500); pg.keyboard.up('ArrowUp')
    sc = pg.evaluate('__RC.state()')[0]
    pg.wait_for_timeout(700)
    sc2 = pg.evaluate('__RC.state()')[0]
    R['momentum'] = {'speed_at_release_kmh': round(sc['speed']*3.6, 1), 'speed_0.7s_after_release_kmh': round(sc2['speed']*3.6, 1)}
    # lift
    pg.keyboard.down('Space'); pg.wait_for_timeout(300); pg.keyboard.up('Space'); pg.wait_for_timeout(2500)
    sl = pg.evaluate('__RC.state()')[0]
    R['takeoff'] = {'alt_m': round(sl['y'], 1), 'onGround': sl['onGround']}
    pg.screenshot(path='preview.png' if TAG == 'local' else f'test/{TAG}_preview.png')
    # wall crash: full throttle straight into the north wall
    pg.evaluate('()=>{const p=__RC.players[0]; p.pos.set(-18, 0, -300); p.vel.set(0,0,0); p.yaw = 0; p.onGround = true;}')
    pg.keyboard.down('ArrowUp')
    ok = wait_until(pg, '!__RC.players[0].alive', 90)
    pg.keyboard.up('ArrowUp')
    pg.wait_for_timeout(900)
    s = pg.evaluate('__RC.state()')[0]
    R['wall_crash'] = {'crashed': ok, 'impact': s['lastImpact'], 'hull': s['hull'], 'debris': pg.evaluate('__RC.G.debris.length'), 'respawn_btn_visible': pg.is_visible('#pane0 [data-k=respawn]')}
    pg.screenshot(path='crash.png' if TAG == 'local' else f'test/{TAG}_crash.png')
    pg.click('#pane0 [data-k=respawn]'); pg.wait_for_timeout(500)
    s = pg.evaluate('__RC.state()')[0]
    R['respawn'] = {'alive': s['alive'], 'hull_pct': round(s['hull']/s['hullMax']*100), 'report_hidden': not pg.is_visible('#pane0 [data-k=respawn]')}
    # medium crash check: moderate speed into wall
    pg.evaluate('()=>{const p=__RC.players[0]; p.pos.set(-18, 0, -560); p.vel.set(0,0,-18); p.yaw = 0;}')
    pg.evaluate('()=>{const p=__RC.players[0]; p.pos.z = -590;}')
    wait_until(pg, '__RC.players[0].lastImpact && __RC.players[0].lastImpact.level !== "hard"', 20)
    pg.wait_for_timeout(300)
    s = pg.evaluate('__RC.state()')[0]
    R['medium_crash'] = {'impact': s['lastImpact'], 'hull_pct': round(s['hull']/s['hullMax']*100), 'alive': s['alive'], 'parts': s['parts']}
    pg.evaluate('__RC.toMenu()'); pg.wait_for_timeout(400)
    # passenger mode
    pg.click('#modeGrid .card[data-m=pax]'); pg.click('#b1p'); pg.wait_for_timeout(800)
    m0 = pg.evaluate('__RC.state()')[0]['mission']
    pg.evaluate('()=>{const p=__RC.players[0]; const pad=__RC.PADS.find(q=>q.id===p.mission.src); p.pos.set(pad.x,0,pad.z); p.vel.set(0,0,0);}')
    wait_until(pg, '__RC.players[0].mission.state === "deliver"', 20)
    m1 = pg.evaluate('__RC.state()')[0]
    # fly to destination and land gently (descend with stabilizer)
    pg.evaluate('()=>{const p=__RC.players[0]; const pad=__RC.PADS.find(q=>q.id===p.mission.dst); p.pos.set(pad.x,14,pad.z); p.vel.set(0,0,0); p.onGround=false; p.wasAir=true;}')
    pg.keyboard.down('ShiftLeft')
    wait_until(pg, '__RC.players[0].onGround', 30)
    pg.keyboard.up('ShiftLeft')
    wait_until(pg, '__RC.players[0].delivered > 0', 20)
    m2 = pg.evaluate('__RC.state()')[0]
    R['passenger'] = {'weapons_hidden': not pg.is_visible('#pane0 [data-key=fire]') and not pg.is_visible('#pane0 [data-key=missile]'), 'mission_start': m0, 'after_pickup': m1['mission'], 'pax_onboard': m1['pax'], 'delivered': m2['delivered'], 'lastLand': pg.evaluate('JSON.stringify(__RC.players[0].lastLand)'), 'next_mission': m2['mission']}
    pg.screenshot(path=f'test/{TAG}_pax.png')
    pg.evaluate('__RC.toMenu()'); pg.wait_for_timeout(400)
    # combat
    pg.click('#modeGrid .card[data-m=combat]'); pg.click('#b1p'); pg.wait_for_timeout(1000)
    pg.keyboard.down('f'); pg.wait_for_timeout(700); pg.keyboard.up('f')
    shots = pg.evaluate('__RC.G.shots.filter(s=>!s.enemy).length')
    pg.keyboard.press('e'); pg.wait_for_timeout(300)
    msl = pg.evaluate('__RC.G.missiles.length')
    en = pg.evaluate('__RC.G.enemies.length')
    pg.screenshot(path=f'test/{TAG}_combat.png')
    d0 = pg.evaluate('__RC.G.debris.length')
    pg.evaluate('()=>{const p=__RC.players[0]; const e=__RC.G.enemies[0]; e.pos.set(p.pos.x + 150, 0.2, p.pos.z - 150); e.vel.set(20, -5, 0); e.falling=true; e.hp=0;}')
    wait_until(pg, '!__RC.G.enemies[0].alive', 30)
    R['combat'] = {'cannon_visible': pg.is_visible('#pane0 [data-key=fire]'), 'missile_visible': pg.is_visible('#pane0 [data-key=missile]'), 'shots_fired': shots, 'missiles_fired': msl, 'enemies': en, 'enemy_crash_debris': pg.evaluate('__RC.G.debris.length') - d0}
    pg.evaluate('__RC.toMenu()'); pg.wait_for_timeout(400)
    # 2p split
    pg.click('#b2p'); pg.wait_for_timeout(1500)
    pg.keyboard.down('w'); pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(1500); pg.keyboard.up('w'); pg.keyboard.up('ArrowUp')
    R['split2p'] = {'split': pg.evaluate('__RC.G.split'), 'players': pg.evaluate('__RC.players.length'), 'pane1_visible': pg.is_visible('#pane1'), 'speeds_kmh': pg.evaluate('__RC.state().map(s=>Math.round(s.speed*3.6))')}
    pg.screenshot(path=f'test/{TAG}_split.png')
    R['errors'] = errs
    b.close()
print(json.dumps(R, ensure_ascii=False, indent=1))
