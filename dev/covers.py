"""Takes the picture of every game for its tile. Needs `npm run dev`, Python Playwright and Pillow. Usage: covers.py [game...]"""
import io, sys, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
OUT = pathlib.Path(__file__).parent.parent / 'src/topic/covers'
# game: level to show, frames of its solution to play, and camera: yaw, pitch, distance (as a share of the usual)
SHOTS = {'arc': (3, 30, -.3, .2, .8), 'orbit': (3, 95, .4, .7, .72), 'field': (3, 46, -.45, .2, .8), 'circuit': (3, 40, .25, .75, .72), 'lens': (2, 44, -.6, .22, .82), 'molecule': (5, 12, .6, .15, .8), 'leap': (2, 24, .1, .62, .62), 'slope': (3, 40, .3, .16, .72), 'drone': (5, 34, .5, .35, .62), 'cell': (1, 0, .15, .2, .68), 'heart': (1, 40, 0, .05, .72), 'gene': (4, 60, .35, .42, .72),
  'loop': (1, 62, .3, .16, .8), 'bank': (3, 26, .45, .42, .75), 'pendulum': (1, 12, .3, .1, .82), 'beam': (1, 46, -.4, .16, .78), 'photo': (2, 40, -.3, .16, .74), 'vault': (3, 34, .18, .12, .8), 'battery': (1, 30, .2, .16, .76), 'dose': (1, 34, .2, .16, .78), 'conic': (3, 50, .6, .3, .74), 'area': (2, 46, -.42, .3, .76), 'reader': (3, 22, .2, .14, .74), 'kidney': (1, 30, .1, .08, .78),
  'scales': (3, 24, 0.2, 0.16, 0.7), 'shop': (3, 60, 0.3, 0.2, 0.72), 'ring': (1, 30, 0.4, 0.6, 0.72), 'dock': (1, 70, 0.25, 0.16, 0.62), 'ramp': (3, 30, 0.25, 0.18, 0.7), 'buffer': (3, 46, 0.35, 0.2, 0.62), 'yard': (3, 44, 0.3, 0.22, 0.55), 'crane': (5, 30, 0.25, 0.1, 0.7), 'span': (3, 40, 0.4, 0.2, 0.68), 'race': (4, 40, 0.45, 0.26, 0.68), 'skate': (3, 60, 0.25, 0.16, 0.68), 'weigh': (3, 40, 0.3, 0.15, 0.6), 'kepler': (4, 60, 0.2, 0.75, 0.7), 'wire': (3, 30, 0.35, 0.12, 0.72), 'venturi': (3, 40, 0.3, 0.16, 0.66), 'bead': (3, 50, 0.25, 0.12, 0.72), 'bath': (2, 46, 0.25, 0.32, 0.68), 'wall': (3, 50, 0.55, 0.28, 0.68)}
# The newer games look right with the same shot. Change one here if it needs its own.
MORE = '''piston squeeze engine swarm blend bounce strings beats balance flux volts capbank puller loads jockey coil meter magsort induce radio grid rescue
mirror fibre scope slits polar ewave foil bind rect zener gauge tube grams react formula orbital hotel ladder mos boiling hess gibbs vapour icy
pushpull steady trade ions rates hill titre trends pblock dion rare seats split cleaner ash salts isomers shelter twist depot traffic flip auction
route dye life venn machine spin roots warp crossing podium pascal stairs match bridge biggest unwind flow laser hoop skybridge evened factory'''.split()
OWN = {'venn': (3, 34, .1, .72, .62), 'orbital': (4, 52, .5, .1, .62), 'hess': (3, 72, .25, .2, .7)}
SHOTS.update({g: OWN.get(g, (3, 34, .22, .16, .72)) for g in MORE})
# On these the labels would give an answer away.
QUIET = {'arc', 'field', 'circuit', 'lens', 'slope', 'gene', 'loop', 'bank', 'beam', 'photo', 'area', 'reader', 'shop', 'ring', 'dock', 'ramp', 'buffer', 'yard', 'crane', 'span', 'skate', 'weigh', 'kepler', 'wire', 'venturi', 'bead', 'bath', 'wall'} | set(MORE)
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
