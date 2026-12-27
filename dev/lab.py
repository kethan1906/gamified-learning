"""Runs each experiment the way a careful student would, and takes pictures."""
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0,'dev'); import play
P=lambda f,t,a: f"bench.pour({f!r},{t!r},{a});"
D=lambda t,v: f"bench.lab.attach(bench.lab.item({t!r}),bench.lab.item({v!r}));"
STEPS={
'lab1':('25',[P('Sulfuric acid','Conical flask',40)+D('pH probe','Conical flask')+D('Thermometer','Conical flask')+"bench.lab.startPour(bench.lab.item('Universal indicator'),bench.lab.item('Conical flask'));bench.lab.drop();bench.lab.putDown();",
   P('Sodium hydroxide','Conical flask',18)+"bench.lab.startPour(bench.lab.item('Sodium hydroxide'),bench.lab.item('Conical flask'));bench.lab.setTilt(.5)",
   "bench.lab.putDown();"+P('Sodium hydroxide','Conical flask',"25-bench.lab.item('Conical flask').mix.added.NaOH")]),
'lab2':('40',[P('Lead(II) nitrate','Beaker 1',20)+P('Potassium iodide','Beaker 1',40)+P('Copper(II) sulfate','Beaker 2',30)+P('Sodium hydroxide','Beaker 2',30)+P('Silver nitrate','Boiling tube 1',15)+P('Sodium chloride','Boiling tube 1',15)+P('Potassium nitrate','Boiling tube 2',15)+P('Sodium chloride','Boiling tube 2',15)]),
'lab3':('20',[P('Copper(II) sulfate','Measuring cylinder',20)+P('Copper(II) sulfate','Beaker',80),P('Distilled water','Measuring cylinder',80)]),
'lab4':('15,12.9',[P('Distilled water','Beaker 1',100)+P('Ammonium nitrate','Beaker 1',15)+D('Thermometer','Beaker 1')+D('Glass stirring rod','Beaker 1')+P('Distilled water','Beaker 2',100)+P('Calcium chloride, anhydrous','Beaker 2',12.9)+P('Hydrochloric acid','Conical flask',80)+P('Sodium hydrogencarbonate','Conical flask',5),"bench.run(60)"]),
}
with sync_playwright() as p:
    for m in (sys.argv[1:] or STEPS):
        setup,steps=STEPS[m]; b,pg=play.bench(p,m,'medium',(1280,720),setup)
        pg.evaluate('bench.draw(20)'); pg.screenshot(path=f'/tmp/{m}-0.jpg',type='jpeg',quality=85)
        for i,s in enumerate(steps,1):
            pg.evaluate('()=>{'+s+'}'); pg.evaluate('bench.draw(50)'); pg.screenshot(path=f'/tmp/{m}-{i}.jpg',type='jpeg',quality=85); print(m,i,play.info(pg),pg.evaluate('bench.game.hud().task'))
        print(pg.evaluate("JSON.stringify(bench.lab.view().entries.map(e=>[e.title,e.chemicals,e.equation,e.observations,e.result]))"))
        pg.evaluate('bench.lab.finish()'); r=pg.evaluate('bench.result'); print(r['score'],[(x['label'],round(x['score']),x['detail']) for x in r['parts']],r['mistakes']); b.close()
