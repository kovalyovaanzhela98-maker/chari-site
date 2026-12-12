"""Build the CHARI Belarus-only place suggestions from GeoNames BY dumps (CC BY 4.0).
Usage: python scripts/build-by-places.py BY.zip BY-alternatenames.zip
Sources: https://download.geonames.org/export/dump/BY.zip
         https://download.geonames.org/export/dump/alternatenames/BY.zip
"""
import collections,json,re,sys,zipfile
def rows(path):
    with zipfile.ZipFile(path) as z, z.open('BY.txt') as f:
        for line in f:
            yield line.decode('utf-8').rstrip('\r\n').split('\t')
def key(s): return s.casefold().replace('ё','е').replace('’',"'").replace('ʼ',"'")
def good(s): return bool(re.search('[А-Яа-яЁёІіЎў]',s)) and not re.search('[a-zA-Z]',s) and not any(c.isdigit() for c in s)
alts=collections.defaultdict(list)
for row in rows(sys.argv[2]):
    if len(row)>6 and row[2] in ('ru','be') and not (len(row)>7 and row[7]=='1') and good(row[3]):
        alts[row[1]].append((row[2]!='ru',row[4]!='1',row[3]))
result={}
for g in rows(sys.argv[1]):
    if len(g)<19 or g[8]!='BY' or g[6]!='P' or g[7] not in {'PPL','PPLA','PPLA2','PPLA3','PPLA4','PPLC','PPLL','PPLF','PPLS'}:
        continue
    choices=[i[2] for i in sorted(alts[g[0]])]
    if not choices: choices=[x for x in [g[1],*g[3].split(',')] if good(x)]
    if not choices: continue
    name=choices[0]
    score={'PPLC':6,'PPLA':5,'PPLA2':4,'PPLA3':3,'PPLA4':2}.get(g[7],1)*(10**7)+int(g[14] or 0)
    k=key(name)
    if k not in result:result[k]=[score,name,{}]
    elif score>result[k][0]:result[k][:2]=[score,name]
    for alias in choices[1:]:
        if key(alias)!=k:result[k][2][key(alias)]=alias
with open('by-places.json','w',encoding='utf-8') as f:
    json.dump([[x[1],*sorted(x[2].values())] for x in sorted(result.values(),key=lambda x:(-x[0],x[1]))],f,ensure_ascii=False,separators=(',',':'))
