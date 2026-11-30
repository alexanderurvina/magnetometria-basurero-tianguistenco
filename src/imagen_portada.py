import json, sys, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import TwoSlopeNorm
OUT=sys.argv[1]
M=json.load(open('data/processed/malla.json'))['rows']; S=json.load(open('data/processed/estaciones.json'))['rows']; L=json.load(open('data/processed/lecturas.json'))['rows']
xs=sorted({r['x'] for r in M}); ys=sorted({r['y'] for r in M})
Z=np.full((len(ys),len(xs)),np.nan); D=np.zeros_like(Z)
xi={v:i for i,v in enumerate(xs)}; yi={v:i for i,v in enumerate(ys)}
for r in M: Z[yi[r['y']],xi[r['x']]]=r['corregida']; D[yi[r['y']],xi[r['x']]]=r['dist_m']
BG='#0f1720'; FG='#f2f4f5'; MUT='#9aa7b1'; ACC='#f4a62a'; BAD='#ef4f5f'
fig=plt.figure(figsize=(12,6.27),dpi=100,facecolor=BG)
ax=fig.add_axes([0.035,0.07,0.36,0.86]); ax.set_facecolor(BG)
ext=[xs[0],xs[-1],ys[0],ys[-1]]
cmap=plt.get_cmap('RdBu_r'); norm=TwoSlopeNorm(vmin=-1500,vcenter=0,vmax=1500)
rgba=cmap(norm(np.clip(Z,-1500,1500)))
alpha=np.where(D<=25,1.0,np.where(D<=50,0.75,0.25)); rgba[...,3]=alpha
ax.imshow(rgba,origin='lower',extent=ext,interpolation='bilinear')
ok=[s for s in S if not s['sospechosa']]; sp=[s for s in S if s['sospechosa']]
ax.scatter([s['x'] for s in ok],[s['y'] for s in ok],s=9,c=FG,edgecolors=BG,linewidths=0.5,zorder=3)
ax.scatter([s['x'] for s in sp],[s['y'] for s in sp],s=42,c=ACC,edgecolors=BG,linewidths=0.8,zorder=4)
dd=[r for r in L if r['estado']=='descartada']
ax.scatter([r['x'] for r in dd],[r['y'] for r in dd],s=70,marker='x',c=BAD,linewidths=2.2,zorder=5)
ax.set_xticks([]); ax.set_yticks([]); [s.set_visible(False) for s in ax.spines.values()]
ax.set_aspect('equal')
x0=xs[0]+15; ax.plot([x0,x0+100],[ys[0]+18]*2,color=FG,lw=2.5); ax.text(x0+50,ys[0]+28,'100 m',color=FG,ha='center',fontsize=9)
ax.annotate('N',xy=(xs[-1]-25,ys[-1]-20),xytext=(xs[-1]-25,ys[-1]-75),color=FG,ha='center',fontsize=11,fontweight='bold',arrowprops=dict(arrowstyle='-|>',color=FG,lw=1.5))
# right side text
T=fig.text
T(0.44,0.86,'¿Qué hay bajo el basurero?',color=FG,fontsize=30,fontweight='bold',va='top')
T(0.44,0.765,'Reanálisis magnetométrico de mi tesis · Tianguistenco–Almoloya del Río, Edo. Méx.',color=MUT,fontsize=11.5,va='top')
kp=[('147','lecturas de campo\nrevisadas una por una'),('38%','del mapa estaba a más\nde 50 m de un dato real'),('55%','de la anomalía principal\ndependía de 7 lecturas')]
for k,(n,t) in enumerate(kp):
    x=0.44+k*0.18
    T(x,0.62,n,color=ACC if k else FG,fontsize=40,fontweight='bold',va='top')
    T(x,0.47,t,color=FG,fontsize=10.5,va='top',linespacing=1.35)
T(0.44,0.30,'De un mapa estático de Surfer a un tablero interactivo que separa\nlo que es dato de lo que es relleno.',color=FG,fontsize=13,va='top',linespacing=1.4)
T(0.44,0.13,'Python · pandas · NumPy · SciPy · Claude Data',color=MUT,fontsize=11,va='top')
T(0.44,0.085,'github.com/alexanderurvina/magnetometria-basurero-tianguistenco',color=MUT,fontsize=10.5,va='top')
# legend under map
fig.text(0.035,0.035,'●',color=ACC,fontsize=10); fig.text(0.05,0.035,'lectura sospechosa',color=MUT,fontsize=9)
fig.text(0.17,0.035,'✕',color=BAD,fontsize=10); fig.text(0.185,0.035,'descartada',color=MUT,fontsize=9)
fig.text(0.265,0.035,'rojo/azul = anomalía ±1,500 nT',color=MUT,fontsize=9)
fig.savefig(OUT,facecolor=BG)
# overlap check of right-side texts
r=fig.canvas.get_renderer(); bbs=[(t.get_text()[:20],t.get_window_extent(r)) for t in fig.texts]
W,H=fig.canvas.get_width_height()
for i,(a,b) in enumerate(bbs):
    if b.x1>W or b.y0<0: print('OUT OF BOUNDS',a,b)
    for c,d in bbs[i+1:]:
        if b.overlaps(d): print('OVERLAP',repr(a),repr(c))
print('map bbox',ax.get_window_extent(r))
print('done',W,H)
