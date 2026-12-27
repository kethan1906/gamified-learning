"""Does the dilution experiment with real pointer drags through the shipped interface, then reads the result screen."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1000,'height':560}); pg.set_default_timeout(60000)
    pg.on('console',lambda x:x.type=='error' and print('  [page]',x.text[:300])); pg.on('pageerror',lambda e:print('  [error]',e))
    pg.add_init_script("""localStorage.setItem('jeeverse-settings',JSON.stringify({quality:'low'}));const r=(m)=>({id:'seed-'+m,mission:m,score:60,time:9,day:'2026-01-01',at:'2026-01-01T00:00:00.000Z'});localStorage.getItem('jeeverse-save')||localStorage.setItem('jeeverse-save',JSON.stringify({runs:[r('lab1'),r('lab2')],solved:[],owner:null,name:'Guest'}))""")
    click=lambda n,r='button':pg.get_by_role(r,name=n).first.click()
    pg.goto('http://localhost:8080/'); click('Reaction Lab'); pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/ui-lab0.jpg',type='jpeg'); click('All missions'); click('Paler blue'); click('Mission','tab'); pg.get_by_role('slider').first.fill('20'); click('Start')
    pg.wait_for_function('!!(window.jv&&window.jv.locate)',timeout=90000); pg.wait_for_timeout(1500); pg.get_by_label('Close help').click()
    def drag(a,b_):
        q=pg.evaluate("([a,b])=>[jv.locate(a),jv.locate(b)]",[a,b_]); pg.mouse.move(q[0]['x']*1000,q[0]['y']*560); pg.mouse.down()
        for i in range(1,13): pg.mouse.move((q[0]['x']+(q[1]['x']-q[0]['x'])*i/12)*1000,(q[0]['y']+(q[1]['y']+.06-q[0]['y'])*i/12)*560); pg.wait_for_timeout(20)
        pg.screenshot(path='/tmp/ui-lab1.jpg',type='jpeg'); pg.mouse.up(); pg.wait_for_timeout(300); print('pour',pg.evaluate('jv.view().pour'))
    def fill(target):
        for _ in range(900):
            g=pg.evaluate('jv.view().pour.given')
            left=target-g
            if left<0.06: break
            if left>4: pg.get_by_label('Tilt').fill(str(round(min(.7,.42+left*.005),2))); pg.wait_for_timeout(80); 
            else: pg.evaluate('jv.setTilt(0)'); pg.get_by_role('button',name='+0.1 mL').dispatch_event('pointerdown'); pg.get_by_role('button',name='+0.1 mL').dispatch_event('pointerup')
        pg.screenshot(path='/tmp/ui-lab2.jpg',type='jpeg'); click('Put down'); pg.wait_for_timeout(400)
    drag('Copper(II) sulfate','Measuring cylinder'); fill(20); drag('Distilled water','Measuring cylinder'); fill(80)
    print(pg.evaluate('jv.view().goals'),pg.evaluate('jv.view().tags')); pg.get_by_label('Notebook').click(); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/ui-lab3.jpg',type='jpeg'); click('Close notebook'); click('Finish'); pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/ui-lab4.jpg',type='jpeg')
    click('Graphs','tab'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/ui-lab5.jpg',type='jpeg'); click('JEE questions','tab'); click('0.50 M'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/ui-lab6.jpg',type='jpeg')
    pg.reload(); pg.get_by_role('button',name='Play now').wait_for(); print(pg.get_by_label('Open history').inner_text())
    b.close()
