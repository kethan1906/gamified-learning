"""Take the picture for DropZone in the game itself. Needs `npm run dev` and Python Playwright."""
import io
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800})
    pg.add_init_script("localStorage.setItem('jeeverse-settings', JSON.stringify({quality:'high'}))")
    pg.goto('http://localhost:8080/play/dropzone?level=drop-4'); pg.wait_for_selector('.dz-ask', timeout=90000)
    pg.evaluate("""async () => { const { pilot } = await import('/shared/dropzone/pilot.ts'); const r = round; r.auto = pilot; r.loop = () => {}; cancelAnimationFrame(r.frame); r.paused = false; r.warm = true; r.tags.forEach((l) => { l.sprite.material.opacity = 0 }); r.mark.material.opacity = 0; r.pilot.pitch = -20
      while (r.state.t < 26) r.advance(1 / 30); r.auto = null; r.pilot.yaw = -62; r.pilot.pitch = -9; for (let k = 0; k < 50; k++) r.advance(1 / 40); for (const a of Object.values(r.arrows)) a.group.visible = false; r.stage.render(0) }""")
    pg.add_style_tag(content='.bar-top, .dz-card { display: none !important }'); pg.wait_for_timeout(400)
    pg.evaluate("round.stage.render(0)"); im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); im.save('src/topic/covers/dropzone.webp', quality=82); im.resize((800, 500)).save('/tmp/cov.jpg')
    b.close()
