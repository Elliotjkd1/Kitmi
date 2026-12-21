"""Six revised step illustrations plus one reconciliation sheet for the optional edit."""
import os
from pathlib import Path
import guide as g
import ill
from collections import Counter

selected=[56,63,70,76,81,86]
old=Counter(g.key(a) for a in g.parts)
for a in g.parts:
    if a['s'] in selected and a['p'] in ('3040b','3039') and a['c']==320:
        a['c']=4
new=Counter(g.key(a) for a in g.parts)
assert sum((new-old).values())==54
assert sum(new[k]*g.cent[k[0]] for k in new)==19584
target=Path('out/Red-Gable.pdf').resolve()
# Keep the original work/steps intact. Import modules before switching working directories.
Path('work/red/work/steps').mkdir(parents=True,exist_ok=True)
Path('work/red/work/icons').mkdir(exist_ok=True)
ill.scene()
os.chdir('work/red')
for p in ('3040b','3039'): ill.icon(p,4)
for n in selected: ill.stepimg(n)
g.pdf=g.canv.Canvas(str(target),pagesize=(g.W,g.H),pageCompression=1)
g.pdf.setTitle('Willowbank | Red front gable • Replacement steps')
g.pdf.setAuthor('ChatGPT')
g.head('Red front gable','Willowbank    /    Optional revision')
g.img('work/steps/81.jpg',30,125,455,285)
g.text(520,152,'Six pages to swap',25,'serif')
g.para(520,185,'Use this supplement with the original guide. Keep the front peak red and leave the main roof, ridge tiles and chimney unchanged. Replace the following build pages with the six sheets that follow.',426,14.5,21)
g.text(520,303,'Step',12,'bold',g.pine)
g.text(520,341,'Old page',12,'bold',g.pine)
g.text(520,379,'New sheet',12,'bold',g.pine)
for i,n in enumerate(selected):
    for j,v in enumerate([n,n+4,i+2]):g.text(637+57*i,304+j*38,v,14,'num',g.ink,'c')
g.ln(30,422,969,422)
g.text(30,463,'Revised parts totals',23,'serif')
for j,label in enumerate(['SHAPE','COLOR','ELEMENT','ORIGINAL','CHANGE','REVISED']):
    g.text([33,222,350,535,706,871][j],494,label,11,'num',g.pine)
for i,k in enumerate([('3040b',320),('3040b',4),('3039',320),('3039',4)]):
    y=520+i*29
    if i%2==0:g.box(30,y-18,940,27,g.foam)
    for j,val in enumerate([g.db[k[0]][3],g.colors[k[1]][0],g.el[k],old[k],f'{new[k]-old[k]:+d}',new[k]]):
        g.text([33,222,350,535,706,871][j],y,val,13.5,'bold' if j in (0,5) else 'reg')
g.para(30,647,'The four quantities above replace the original part index for these elements. Use the updated shopping export for this finish. The build still uses 1,084 pieces. Both shades cost the same per shape in the December 2026 US snapshot. Verify current availability.',932,13.7,19)
g.foot('WILLOWBANK    /    RED FRONT GABLE    •    USE WITH THE ORIGINAL GUIDE');g.end()
for n in selected:
    g.steps[n-1]['title']='Red front gable   /   Course '+str(selected.index(n)+1)
    g.steps[n-1]['note']='Use red slopes on both sides of the front gable. Face their low edges left and right. The white dots mark the high studs.'
    g.stepPage(n)
g.pdf.save()
print('Wrote',target)
