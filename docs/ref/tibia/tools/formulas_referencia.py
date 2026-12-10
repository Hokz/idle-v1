import math,json
def xp_total(L): return (50*(L-1)**3-150*(L-1)**2+400*(L-1))//3
def xp_next(L): return 50*L*L-150*L+200
SK_A={'magic':1600,'melee':50,'distance':30,'shielding':100,'fishing':20}
SK_B={'none':{'magic':3.0,'melee':2.0,'fist':1.5,'distance':2.0,'shielding':1.5,'fishing':1.1},
 'knight':{'magic':3.0,'melee':1.1,'fist':1.1,'distance':1.4,'shielding':1.1,'fishing':1.1},
 'paladin':{'magic':1.4,'melee':1.2,'fist':1.2,'distance':1.1,'shielding':1.1,'fishing':1.1},
 'sorcerer':{'magic':1.1,'melee':2.0,'fist':1.5,'distance':2.0,'shielding':1.5,'fishing':1.1},
 'druid':{'magic':1.1,'melee':1.8,'fist':1.5,'distance':1.8,'shielding':1.5,'fishing':1.1},
 'monk':{'magic':1.25,'melee':1.4,'fist':1.1,'distance':1.5,'shielding':1.15,'fishing':1.1}}
def skill_next(voc,skill,lvl):
    A=SK_A['melee' if skill=='fist' else skill]; c=0 if skill=='magic' else 10
    return A*SK_B[voc][skill]**(lvl-c)
def base_dmg(L):
    S=int((math.sqrt(2*L+2025)+5)//10); return (L+1000)//S+50*S-450
HMC={'knight':(lambda L:5*(3*L+13),lambda L:5*(L+10),lambda L:5*(5*L+54)),
 'paladin':(lambda L:5*(2*L+21),lambda L:5*(3*L-6),lambda L:10*(2*L+31)),
 'sorcerer':(lambda L:5*(L+29),lambda L:5*(6*L-30),lambda L:10*(L+39)),
 'druid':(lambda L:5*(L+29),lambda L:5*(6*L-30),lambda L:10*(L+39)),
 'monk':(lambda L:5*(2*L+21),lambda L:5*(2*L-9),lambda L:5*(5*L+54)),
 'none':(lambda L:5*(L+29),lambda L:5*(L+10),lambda L:10*(L+39))}
def hp_mana_cap(voc,L): f=HMC[voc]; return [f[0](L),f[1](L),f[2](L)]
def speed(L): return 109+L
def haste(L,mult): return int(mult*(speed(L)-40)+40)
def death_max_loss(L): return (L+50)/100*50*(L*L-5*L+8)
def death_loss(L,promoted,bless): return death_max_loss(L)*(1-0.08*bless-(0.30 if promoted else 0))
def magic_shield(L,M,enh=False): return math.ceil((8 if enh else 7)*M+(8.6 if enh else 7.6)*L+max(300,0.4*L))
def prey(kind,v): return {'dmg':5+2*v,'red':10+2*v,'xp':10+3*v,'loot':10+3*v}[kind]
def mana_leech_aoe(dmg,leech,N): return math.ceil(dmg*leech*(0.1*N+0.9)/N)
def bosstiary_bonus(P):
    if P<250: return math.floor(25+P/10)
    if P<1250: return math.floor(37.5+P/20)
    return math.floor(100+0.5*(math.sqrt(8*(P-1250)/5+81)-9))
def dist_avg(atk,skill,L,d=1.2,extra=0): return math.floor(d*atk*(skill+4)/28)+base_dmg(L)+extra
def stamina_mult(minutes,premium=True):
    if minutes<=0: return 0
    if minutes<=14*60: return 0.5
    if minutes>39*60 and premium: return 1.5
    return 1.0
def stamina_regen(offline_min,cur_min):
    # +1 min / 3 min offline apos 10 min; acima de 39h metade (1/6)
    t=max(0,offline_min-10); s=cur_min
    while t>0 and s<42*60:
        step=6 if s>=39*60 else 3
        if t<step: break
        t-=step; s+=1
    return s
def shared_xp(base,vocs,n,stam=1.0):
    b={1:0.0,2:0.35,3:0.70,4:1.0}[vocs]; return base*(1+b)/n*stam
def xp_kill(base,level,forge=1.0,miniboss=1,stam=1.0,boosted=False,prey_xp=0,animus=0):
    low=0.5 if level<=50 else 0
    return round(base*(1+animus)*forge*miniboss*(2 if boosted else 1)*(1+low+prey_xp)*stam)
def canary_melee_max(attack,skill,level,factor=1.0,mult=1.0): return round((0.085*factor*attack*skill+level/5)*mult)
def canary_monster_melee_max(skill,attack): return math.ceil(skill*attack*0.05+attack*0.5)
def regen_per_min(voc_attr,kind):
    ticks=int(voc_attr['gain%sticks'%kind]); amt=int(voc_attr['gain%samount'%kind]); return 60000/ticks*amt
