import re, json, sys
src = open(sys.argv[1]).read()
blocks = re.findall(r'PARAM\(\s*\\\s*(\w+),\s*\\\s*(\w+),\s*\\(.*?)\)\s*\\', src, re.S)
types = {'U8':'uint8_t','U16':'uint16_t','U32':'uint32_t','I8':'int8_t','I16':'int16_t','I32':'int32_t','FLOAT':'float','BOOL':'bool'}
out = []
seen = set()
for t, field, body in blocks:
    def g(k):
        m = re.search(r'\.' + k + r'\s*=\s*([^,\\]+?)\s*,', body)
        return m.group(1).strip() if m else None
    name = (g('p_name') or '""').strip('"')
    if name in seen: continue
    seen.add(name)
    info = (g('p_info') or '""').strip('"')
    def num(s, d):
        if s is None: return d
        s = s.rstrip('f')
        try: return float(s)
        except: return d
    tmax = {'U8':255,'U16':65535,'U32':4294967295,'I8':127,'I16':32767,'I32':2147483647,'FLOAT':1e6,'BOOL':1}.get(t,255)
    v = num(g('value'), 0)
    out.append({'name':name,'value':v,'info':info,'type':types.get(t,t),'min':num(g('min'),0),'max':num(g('max'),tmax),'step':num(g('step_size'),1 if t!='FLOAT' else 0.01),'id':'%08x'%(abs(hash(name))%0xffffffff)})
# realistic tweaks for an installed unit
for p in out:
    if p['name']=='RPM Coefficient': p['value']=3000
    if p['name']=='Fuel tank capacity': p['value']=63
    if p['name']=='Brightness level': p['value']=25
print(json.dumps({'params':out}))
