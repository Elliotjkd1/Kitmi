import csv,shutil,os
from pathlib import Path
from xml.etree import ElementTree as ET
from house import *
import catalog as cat
root=Path('out');out=root/'kit';out.mkdir(exist_ok=True,parents=True)
idsheet='''6189191 6024495 6055541 6057517 241223 243101 4211194 4211356 4181142 6206148 6299813 6206149 300101 6117418 4159739 4216668 300301 4211210 4539104 300401 4109995 4211149 4211388 4211088 300501 4113915 4211389 6033776 6037398 300801 4159774 4211392 300901 4112982 4247151 4211393 301001 4113916 4211394 4267874 4211395 4211065
302323 302328 302324 4177932 4211150 6013102 6097419 302423 302428 6055169 6185313 6114515 4114001 4211115 4509897 303921 4609925 4121934 4541526 306223 306228 306221 306224 306201 306823 306821 4507045 4211413 4211055 4539105 6060857 4539090 4141607 4114324 4216945 362201 4162465 4211428 362323 4107758 362321 4211152 6013975 6119107 9336
366601 4124067 6015424 4221590 4245566 4625036 371001 4113233 4211190 4550329 6327412 4211461 4211166 403226 4570111 4544139 6395744 6030980 4595889 6262949 6478177 6103769 614126 614123 4569058 614121 614124 614101 4157103 6514056 4157277 4507047 4579260 6408118 4609726 6359662 6396678 9339 4275815 6284575 6284574 6284577 6284572 6284071 6284596 6361793 6000066 6000311 6093908'''
pabids=set(idsheet.split())
cent={k:int(u) for k,u in (l.split('=') for l in '''11211=13 14716=14 2412b=6 2431=13 2456=31 24866=5 3001=21 3002=17 3003=13 3004=10 3005=7 3007=39 3008=26 3009=24 3010=15 3020=14 3023=8 3024=6 3028=181 3029=69 3032=40 3035=51 3039=11 3040b=10 3062b=6 3068b=9 3069b=8 33303=30 3460=18 3622=14 3623=8 3626cp01=30 3666=16 3710=11 3795=19 3811=799 3830=25 3831=14 3941=10 4032=7 41539=110 4162=16 4282=56 60594=25 60596=36 60607=14 60623=53 6141=5 6636=15 87087=11 90386=45 92438=240 93552p04=38 93552p06=38 970c00=75 973c01=93 98138=5 98283=13'''.split())}
def key(a):return (a['p'],a['c'])
lots=Counter(key(a) for a in parts);inst=defaultdict(list)
for a in parts:inst[key(a)].append(a['s'])
order=sorted(lots,key=lambda k:(inst[k][0],db[k[0]][3],colors[k[1]][0]))
cost=sum(cent[p]*n for (p,c),n in lots.items())/100
el={};link={};bricklink={}
for p,c in order:
 bc=colors[c][2];bi=db[p][5];rb=db[p][4]
 assert cat.inv[rb,c]>0,(p,c)
 poss=set(cat.ids(rb,c))
 if p=='3811':id='6097276'
 else:
  if len(poss&pabids)!=1:print('ERROR',p,c,poss,pabids&poss)
  id=next(iter(poss&pabids),'?')
 el[p,c]=id
 link[p,c]=('https://www.lego.com/en-us/product/green-baseplate-11023' if p=='3811' else 'https://www.lego.com/en-us/pick-and-build/pick-a-brick?query='+id)
 bricklink[p,c]=f'https://www.bricklink.com/v2/catalog/catalogitem.page?P={bi}&idColor={bc}'
def csvwrite(fn,header,rows):
 with open(fn,'w',newline='',encoding='utf-8') as f:
  writer=csv.writer(f);writer.writerow(header);writer.writerows(rows)
def snum(n):return ('%.4f'%n).rstrip('0').rstrip('.') or '0'
def ldraw(dest,openwall=False):
 txt=['0 Willowbank - The Artist\'s Cottage' + (' - Open studio' if openwall else ''),'0 Name: '+dest.name,'0 Author: ChatGPT','0 !LDRAW_ORG Unofficial_Model','0 // Independent model. Positive Z points toward the rear garden.','0 // Aligned step numbers match the Willowbank building guide.']
 for a in parts:
  s=steps[a['s']-1]
  if s['start']==a['id']:
   if a['id']:txt+=['0 STEP']
   txt+=['0 // %02d  %s'%(a['s'],s['title'].replace('•','-').replace('’',"'"))]
  t=np.array(a['t']);m=np.array(a['m'])
  if openwall and a['mov']:
   pivot=pos(9.5,25.5,0);t=R[1]@(t-pivot)+pivot;m=R[1]@m
  txt.append('1 '+str(a['c'])+' '+' '.join(snum(n) for n in [*t,*m.flatten()])+' '+a['p']+'.dat')
 dest.write_bytes(('\r\n'.join(txt)+'\r\n').encode('utf8'))
def letters(ps):
 return {k:chr(j+65) for j,k in enumerate(dict.fromkeys(key(a) for a in ps))}
def results():
 print('lots',len(el),'PAB',len(pabids),'total',cost,'parts',len(parts),'missing',pabids-set(el.values()))
 assert len(el)==137 and len(set(el.values()))==137 and set(el.values())==pabids|{'6097276'}
 ldraw(out/'Willowbank.ldr');ldraw(out/'Willowbank-Open.ldr',True)
 csvwrite(out/'Pick-a-Brick-US.csv',['elementId','quantity'],[(el[k],lots[k])for k in order if k[0]!='3811'])
 doc=ET.Element('INVENTORY')
 for k in order:
  p,c=k;item=ET.SubElement(doc,'ITEM')
  for field,val in [('ITEMTYPE','P'),('ITEMID',db[p][5]),('COLOR',colors[c][2]),('MINQTY',lots[k])]:
   ET.SubElement(item,field).text=str(val)
 ET.indent(doc);ET.ElementTree(doc).write(out/'BrickLink-Wanted.xml',encoding='utf-8',xml_declaration=False)
 rows=[]
 for p,c in order:
  n=lots[p,c]
  steps_used=inst[p,c]
  groups=Counter(int(steps[a-1]['sec'][:2])for a in steps_used)
  rows.append([n,colors[c][0],db[p][3],'Classic 11023' if p=='3811' else 'US Pick a Brick',el[p,c],f'{cent[p]/100:.2f}',f'{n*cent[p]/100:.2f}',min(steps_used),*[groups[i] for i in range(1,7)],db[p][5],colors[c][2],p,c,db[p][4],link[p,c],bricklink[p,c]])
 csvwrite(out/'Willowbank-Inventory.csv',['Quantity','Color','Part','LEGO source','LEGO element ID','Each USD 2026-12-21','Line USD','First step','01 Grounds','02 Studio','03 Lower walls','04 Upper storey','05 Roof','06 Finish','BrickLink part','BrickLink color ID','LDraw part','LDraw color ID','Rebrickable part','LEGO link','BrickLink link'],rows)
 lines=[]
 for s in steps:
  ps=[a for a in parts if a['s']==s['id']];code=letters(ps)
  for a in ps:
   p,c=key(a)
   lines.append([a['s'],s['title'],code[p,c],a['id']+1,el[p,c],db[p][3],colors[c][0],a['x'],a['y'],a['z'],a['w'] if a['kind']=='normal' else '',a['d'] if a['kind']=='normal' else '',a['h'] if a['kind']=='normal' else '',a['kind'],a['on']+1 if a['on']>=0 else '','Moving' if a['mov'] else 'Fixed',p,c,*a['t'],*np.array(a['m']).flatten()])
 csvwrite(out/'Placement-Register.csv',['Step','Title','Tray label','Piece no.','LEGO element ID','Part','Color','Left column','Front row','Base in plates','Width','Depth','Height in plates','Connection','Mount on piece no.','Wall group','LDraw part','LDraw color','X','Y','Z','a','b','c','d','e','f','g','h','i'],lines)
if __name__=='__main__':results()
