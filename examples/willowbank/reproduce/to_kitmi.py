"""Emit an exact, plate-height sidecar. No network or provider required."""
from export import *
from test import edges, loose
from collections import Counter
import json
def uid(i): return f'wb-{i+1:04d}'

def feature(a):
    n=a['s']; p=a['p']
    if p in ('3830','3831'): return 'studio-hinge'
    if a['mov']: return 'studio-wall'
    if p in ('3039','3040b'): return 'roof-shingles'
    if n in (92,93): return 'ridge-tiles'
    if n in (43,44): return 'blue-shutters'
    if n in (17,94) or (a['x']>=27 and 16<=a['y']<=20 and (a['x']>=28 or a['w']>1)):return 'chimney'
    if p in ('60594','60607'): return 'leaded-window'
    if n==23 and p in ('60596','60623','98138'): return 'entry'
    groups=['garden-path','pond','fence','gateposts','palette-sign','flowers','oak-floor','sill','easels','river-canvas','river-canvas','abstract-canvas','workbench','brushes-and-paint','paint-jars','artist']
    if n<=len(groups):return groups[n-1]
    if n==37:return 'window-boxes'
    if 52<=n<=91:return 'roof-core'
    if n in (35,36,50,51):return 'floor-and-deck'
    if n==33 and p=='4282':return 'studio-bridge'
    return 'lower-storey' if n<35 else 'upper-storey'

def generate():
    records=[]
    for p,c in order:
        w,d,h,partname,rb,bl=db[p]
        records.append(dict(elementId=el[p,c],ldrawPart=p,color=c,kitmiPart='3040' if p=='3040b' else p,
           name=partname,colorName=colors[c][0],hex='#'+colors[c][1],bricklinkPart=bl,bricklinkColor=colors[c][2],rebrickablePart=rb,
           source='baseplate' if p=='3811' else 'pick-a-brick',unitCents=cent[p],qty=lots[p,c],url=link[p,c]))
    bins=[];rr=[];cc=[]
    for s in steps:
        n=s['id'];sec=int(s['sec'].split('/')[0]); cam=[s['az'],s['el']]
        group=[a for a in parts if a['s']==n]; code=letters(group)
        bins.append(dict(n=n,section=sec,chapter=s['sec'].split('/')[1].strip(),title=s['title'],note=s['note'],
              page=n+(3 if n<=32 else 4),camera=cam,uids=[uid(a['id']) for a in group]))
        for a in group:
            p,c=key(a);i=a['id'];g=None
            if a['kind']=='normal':
                g=dict(x=a['x']-1,z=33-a['y']-a['d'],basePlates=a['z'],w=a['w'],d=a['d'],hPlates=a['h'])
            rr.append(dict(uid=uid(i),piece=i+1,elementId=el[p,c],step=n,tray=code[p,c],feature=feature(a),
                      group='studio-wall' if a['mov'] else 'fixed',grid=g,connection=a['kind'],
                      host=None if a['on']<0 else uid(a['on']),t=a['t'],m=np.array(a['m']).flatten().tolist()))
    for (i,j),count in sorted(Counter(edges).items()):
        kind='hinge' if parts[i]['mov']!=parts[j]['mov'] else ('mount' if parts[i]['kind']!='normal' else 'stud')
        cc.append([uid(i),uid(j),kind,count])
    record=dict(format='kitmi.exact/1',id='willowbank-v1',title='Willowbank · The artist’s cottage',
        origin={'kind':'reference','author':'ChatGPT','lineage':'Scripted original design for a user brief. Imported reference, separate from Kitmi designer output.','seed':171},
        dimensions={'studs':[32,32],'studMm':8,'plateMm':3.2,'heightPlates':79,'lduMm':0.4},
        estimate={'asOf':'2026-12-21','country':'US','currency':'USD','cents':round(cost*100),'basis':'catalog-snapshot','stock':'unknown'},
        hinge={'group':'studio-wall','pivotLdu':[-140,0,180],'axisLdu':[0,-1,0],'pivotGltfMetres':[-.056,0,-.072],
               'axisGltf':[0,1,0],'limitsDeg':[0,90],'pairs':[[uid(210),uid(211)],[uid(326),uid(327)]],
               'temporaryRest':[uid(i) for i,*_ in loose],'testAfterSteps':[32,33]},
        checks={'physical':'untested','supplierStock':'unverified','sweepSamples':361,'stepCount':len(steps),'pieceCount':len(parts),'elementCount':len(order)},
        elements=records,steps=bins,pieces=rr,contacts=cc)
    return record
if __name__=='__main__':
    outpath=Path('out/Willowbank.kitmi.json')
    outpath.write_bytes((json.dumps(generate(),ensure_ascii=False,separators=(',',':'))+'\n').encode('utf8'))
    print(outpath,outpath.stat().st_size,'bytes')
