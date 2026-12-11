"""Independent hand arithmetic and model-boundary records for the design, not product QA."""
from fractions import Fraction as F
import json,math
checks=[]
def check(ok,label):
 assert ok,label
 checks.append(label)
# Textbook example: squared distances from (5/2,-3/2) to (-2,0),(2,0).
x,y,c=F(5,2),F(-3,2),F(2)
assert (x+c)**2+y*y==F(45,2) and (x-c)**2+y*y==F(5,2)
check(F(45,2)==9*F(5,2),'p107: distances are 3*sqrt(10)/2 and sqrt(10)/2')
check((x*x/F(10)+y*y/F(6))==1,'p107: exact given point satisfies x²/10+y²/6=1')
for a,c,b in [(5,3,4),(10,6,8),(5,4,3)]:
 check(a*a-c*c==b*b,f'independent integer triangle {a},{b},{c}')
 check(math.hypot(c,b)==a,f'minor-axis endpoint has equal focal distances {a},{c}')
check(F(3)**2/F(25)+F(16,5)**2/F(16)==1,'self-authored point (3,16/5) is on 5-3 ellipse')
check(F(34,5)+F(16,5)==10,'same point has exact focal distances 34/5 and 16/5')
for a,c in [(0,1),(1,1),(1,2),(5,0),(5,-1)]:check(not(a>c>0),f'non-ellipse domain rejected: a={a},c={c}')
print(json.dumps({'checks':len(checks),'passed':len(checks),'labels':checks,'biology':'qualitative six-step textbook process; no numerical loss rate, volume or threshold is inferred'},ensure_ascii=False,indent=2))
