from fractions import Fraction as F
import json
# Independent calculations, no import of the JavaScript implementation.
cases=[('2A 5ohm 60s',F(2)**2*5*60,1200),('1A 5ohm 60s',F(1)**2*5*60,300),('2A 5ohm 120s',F(2)**2*5*120,2400),('fixedI 5ohm',F(2)**2*5*10,200),('fixedI 10ohm',F(2)**2*10*10,400),('fixedU 5ohm',F(10)**2/5*10,200),('fixedU 10ohm',F(10)**2/10*10,100),('stove current',F(220,44),5),('stove time',F(10)*60,600),('stove heat',F(220)**2/44*600,660000),('p124 exercise1',F(2)**2*2*60,480),('external split',F(2)/2,1),('right container only',F(1)**2*5*10,50)]
for label,result,expected in cases:assert result==expected,(label,result,expected)
print(json.dumps({'checks':len(cases),'passed':len(cases),'cases':[{'case':name,'exact':str(value),'expected':expected}for name,value,expected in cases]},ensure_ascii=False,indent=2))
