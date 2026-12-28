"""Takes the picture of every game for its tile. Needs `npm run dev`, Python Playwright and Pillow. Usage: covers.py [game...]"""
import io, sys, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
OUT = pathlib.Path(__file__).parent.parent / 'src/topic/covers'
# game: level to show, frames of its solution to play, and camera: yaw, pitch, distance (as a share of the usual)
SHOTS = {'arc': (3, 30, -.3, .2, .8), 'orbit': (3, 95, .4, .7, .72), 'field': (3, 46, -.45, .2, .8), 'circuit': (3, 40, .25, .75, .72), 'lens': (2, 44, -.6, .22, .82), 'molecule': (5, 12, .6, .15, .8), 'leap': (2, 24, .1, .62, .62), 'slope': (3, 40, .3, .16, .72), 'drone': (5, 34, .5, .35, .62), 'cell': (1, 0, .15, .2, .68), 'heart': (1, 40, 0, .05, .72), 'gene': (4, 60, .35, .42, .72),
  'loop': (1, 62, .3, .16, .8), 'bank': (3, 26, .45, .42, .75), 'pendulum': (1, 12, .3, .1, .82), 'beam': (1, 46, -.4, .16, .78), 'photo': (2, 40, -.3, .16, .74), 'vault': (3, 34, .18, .12, .8), 'battery': (1, 30, .2, .16, .76), 'dose': (1, 34, .2, .16, .78), 'conic': (3, 50, .6, .3, .74), 'area': (2, 46, -.42, .3, .76), 'reader': (3, 22, .2, .14, .74), 'kidney': (1, 30, .1, .08, .78)}
# On these the labels would give an answer away.
QUIET = {'arc', 'field', 'circuit', 'lens', 'slope', 'gene', 'loop', 'bank', 'beam', 'photo', 'area', 'reader'}
DRIVEN = {'velocity': ('vr1', 14), 'acceleration': ('vr2', 9), 'river': ('rr3', 9), 'lab': ('lab2', 0)}
def save(name, png):
    im = Image.open(io.BytesIO(png)).convert('RGB'); w, h = im.size; tall = int(w * 10 / 16)
    if tall < h: im = im.crop((0, (h - tall) // 2, w, (h + tall) // 2))
    im.resize((800, 500), Image.LANCZOS).save(OUT / f'{name}.webp', quality=80, method=6); print(name)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800}); want = sys.argv[1:]
    for g, (level, frames, yaw, pitch, near) in SHOTS.items():
        if want and g not in want: continue
        pg.goto(f'http://localhost:8080/play/{g}?level={g}-{level}'); pg.wait_for_function('window.diorama && window.actor', timeout=60000)
        pg.add_style_tag(content='.work,.bar-top{display:none!important}')
        pg.evaluate(f"""async () => {{ const {{ gameById }} = await import('/shared/games/index.ts'), g = gameById.get('{g}'), l = g.levels.find((x) => x.id === '{g}-{level}'), d = diorama
          cancelAnimationFrame(d.frame); d.loop = () => {{}}; d.cover = () => {{}}; d.inset = {{ right: 0, bottom: 0 }}; const draw = d.stage.render.bind(d.stage); d.stage.render = () => {{}}
          const run = async (n) => {{ for (let i = 0; i < n; i++) {{ d.step(.05); await new Promise((r) => setTimeout(r, 0)) }} }}
          if ({frames}) actor.preview(l.solution); await run(30); if ({frames}) {{ void actor.run(l.solution, g.judge(l.data, l.solution)); await run({frames}) }}
          d.yaw = {yaw}; d.pitch = {pitch}; d.dist = d.wantDist = d.wantDist * {near}; d.step(.001); if ({str(g in QUIET).lower()}) d.root.traverse((o) => {{ if (o.isSprite) o.visible = false }}); draw(0) }}""")
        save(g, pg.screenshot())
    b.close()
    if not want or set(want) & set(DRIVEN):
        from play import bench
        for g, (m, t) in DRIVEN.items():
            if want and g not in want: continue
            b, pg = bench(p, m, size=(1280, 800)); pg.evaluate(f'bench.run({t})'); pg.evaluate('bench.draw()'); save(g, pg.screenshot()); b.close()
