"""Plays missions in a headless browser with simple bots and takes pictures. Usage: play.py mission [tier] [times...]"""
import sys, json
from playwright.sync_api import sync_playwright
BOTS = {
 'vr1': '''(g,p)=>{const c=g.controls;const ahead=p.traffic.some(t=>t.v>0&&t.s-p.s>-7&&t.s-p.s<26);const lane=ahead?-5.25:-1.75;const t=p.road.at(p.s+12,lane);const want=Math.atan2(t.x-p.x,t.z-p.z);let e=want-p.heading;e=Math.atan2(Math.sin(e),Math.cos(e));c.touch.steer=Math.max(-1,Math.min(1,-e*3));const err=20-p.v;c.touch.throttle=Math.max(0.001,Math.min(1,err*.5+.02));c.touch.brake=err<-1.5?.3:0}''',
 'vr2': '''(g,p)=>{const c=g.controls;const t=p.road.at(p.s+16,-1.75);let e=Math.atan2(t.x-p.x,t.z-p.z)-p.heading;e=Math.atan2(Math.sin(e),Math.cos(e));c.touch.steer=-e*3;c.touch.throttle=1}''',
 'vr3': '''(g,p)=>{const c=g.controls;const L=[200,520][Math.min(p.leg,1)],d=[25,90][Math.min(p.leg,1)];const left=L-p.s-2.2;const b=left<=d+p.v*.02;c.touch.throttle=b?0:1;c.touch.brake=b?1:0;const t=p.road.at(p.s+16,-1.75);let e=Math.atan2(t.x-p.x,t.z-p.z)-p.heading;c.touch.steer=-Math.atan2(Math.sin(e),Math.cos(e))*3}''',
 'vr4': '''(g,p)=>{const c=g.controls;const r=p.layout.roads[ROUTE];const q=r.project(p.x,p.z);const t=r.at(q.s+7+p.v*.35,0);let e=Math.atan2(t.x-p.x,t.z-p.z)-p.heading;e=Math.atan2(Math.sin(e),Math.cos(e));c.touch.steer=Math.max(-1,Math.min(1,-e*3));const f=r.at(q.s+38),n=r.at(q.s+4);const turn=Math.abs(Math.atan2(Math.sin(Math.atan2(f.tx,f.tz)-Math.atan2(n.tx,n.tz)),Math.cos(Math.atan2(f.tx,f.tz)-Math.atan2(n.tx,n.tz))));const v=Math.min(27,24/(turn+.35));c.touch.throttle=p.v<v?1:0;c.touch.brake=p.v>v+3?.6:0}''',
}
BOTS['rr1']='''(g,p)=>{const c=g.controls;c.touch.throttle=1;let w;if(p.leg===0){const ty=p.x<128?(p.x>25?71.5:45):p.x<150?58:45;w=-Math.PI/2+Math.max(-.7,Math.min(.7,(ty-p.y)*.06));}else if(p.turning){w=Math.PI/2}else{const ty=p.x>15&&p.x<128?71.5:p.x<150?58:55;w=Math.PI/2-Math.max(-.7,Math.min(.7,(ty-p.y)*.06));}let e=w-p.phi;if(p.leg===0||!p.turning)e=Math.atan2(Math.sin(e),Math.cos(e));c.touch.steer=Math.max(-1,Math.min(1,-e*2))}'''
for k in ('rr2','rr3','rr4'): BOTS[k]='(g,p)=>{}'
SETUP = {'rr1':'48','rr2':'60','rr3':'0,30','rr4':'30','vr1':'30','vr2':'1.5,3.5','vr3':'25,90','vr4':'500'}
def bench(p, m, tier='medium', size=(960,540), setup=None, route=1):
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':size[0],'height':size[1]})
    pg.on('console', lambda x: x.type in ('error','warning') and 'GPU stall' not in x.text and print('  [page]', x.text[:300]))
    pg.on('pageerror', lambda e: print('  [error]', e))
    pg.goto(f"http://localhost:8080/dev/scene.html?m={m}&tier={tier}&setup={setup or SETUP.get(m,'')}")
    pg.wait_for_function('window.bench && (bench.game||bench.error)', timeout=120000)
    err = pg.evaluate('bench.error')
    if err: print(err); sys.exit(1)
    if m in BOTS: pg.evaluate('void(bench.bot=' + BOTS[m].replace('ROUTE', str(route)) + ')')
    return b, pg
def info(pg): return pg.evaluate("(()=>{const i=bench.game.stage.renderer.info;return {calls:i.render.calls,tris:i.render.triangles,tex:i.memory.textures}})()")
if __name__ == '__main__':
    m = sys.argv[1]; tier = sys.argv[2] if len(sys.argv)>2 else 'medium'; times=[float(x) for x in sys.argv[3:]]
    with sync_playwright() as p:
        b, pg = bench(p, m, tier); now = 0
        for t in times:
            pg.evaluate(f'bench.run({t-now})'); now = t; pg.evaluate('bench.draw()'); pg.screenshot(path=f'/tmp/{m}-{tier}-{int(t)}.jpg', type='jpeg', quality=85); print(t, info(pg), pg.evaluate("bench.game.hud().task"))
        done = pg.evaluate('bench.run(150)')
        r = pg.evaluate('bench.result')
        print('done', done, r and (r['score'], r['time'], [(x['label'], round(x['score']), x['detail']) for x in r['parts']], r['mistakes'], r['stats']))
        b.close()
