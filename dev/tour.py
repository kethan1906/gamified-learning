"""Walks through the real interface with real clicks and takes pictures. Usage: tour.py desktop|phone|portrait"""
import sys
from playwright.sync_api import sync_playwright
kind=sys.argv[1]; size={'desktop':(1280,720),'phone':(800,360),'portrait':(390,844)}[kind]; url=sys.argv[2] if len(sys.argv)>2 else 'http://localhost:8080/'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':size[0],'height':size[1]},has_touch=kind!='desktop',is_mobile=kind!='desktop',device_scale_factor=1)
    pg=c.new_page(); pg.set_default_timeout(60000)
    pg.on('console',lambda x:x.type=='error' and print('  [page]',x.text[:300])); pg.on('pageerror',lambda e:print('  [error]',e))
    shot=lambda n:pg.screenshot(path=f'/tmp/ui-{kind}-{n}.jpg',type='jpeg',quality=85)
    tap=lambda name,role='button':(pg.get_by_role(role,name=name).first.tap() if kind!='desktop' else pg.get_by_role(role,name=name).first.click())
    pg.goto(url); pg.get_by_role('button',name='Play now').wait_for(); pg.wait_for_timeout(5000); shot('1lobby')
    print('overflow',pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
    tap('All missions'); pg.wait_for_timeout(500); shot('2missions'); tap('Hold the line'); pg.wait_for_timeout(600); shot('3learn')
    tap('Mission','tab'); pg.wait_for_timeout(300); pg.get_by_role('slider').first.fill('30'); shot('4mission'); tap('Start'); 
    pg.wait_for_function("window.jv",timeout=90000); pg.wait_for_timeout(4000); shot('5play'); print(pg.evaluate("jv.stage.tier"))
    b.close()
