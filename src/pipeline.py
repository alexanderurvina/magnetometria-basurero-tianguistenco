"""Pipeline reproducible: datos de magnetometria (tesis UAM Lerma) -> lecturas, estaciones y malla.
Uso: python src/pipeline.py data/raw/datos_magnetometria.xlsx data/raw/grids_tesis data/raw/grids_tesis/CMR2AOK.magpick data/processed"""
import sys, io, json, zipfile, numpy as np, pandas as pd, openpyxl
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
from scipy.io import netcdf_file
XL, GRD, MAGPICK, OUT = sys.argv[1:5]
IGRF = 39486.6  # valor de referencia usado en el Excel de la tesis (constante para toda el area)
INC, DEC = 46.5613, 4.16221  # IGRF 2025 en Magpick (inclinacion, declinacion)

def secs(t):
    if isinstance(t, str):
        h, m, s = [int(v) for v in t.strip().split(':')]; return h*3600+m*60+s
    return t.hour*3600+t.minute*60+t.second

def read_dsaa(p):
    with open(p) as f:
        f.readline(); nx, ny = map(int, f.readline().split()); f.readline(); f.readline(); f.readline()
        z = np.array(f.read().split(), float).reshape(ny, nx)
    z[z >= 1.7e38] = np.nan; return z

# 1. Lecturas crudas + columnas del Excel original
wb = openpyxl.load_workbook(XL, data_only=True)
raw = [r[1:7] for r in wb['Datos Campo'].iter_rows(min_row=3, values_only=True) if r[1] is not None]
d = pd.DataFrame(raw, columns=['punto', 'hora', 'x', 'y', 'campo_nT', 'z_gps'])
calc = [r[:17] for r in wb['Cálculos CMO-CMC-CMR'].iter_rows(min_row=2, values_only=True) if r[0] is not None]
d['minuto_excel'] = [r[6] for r in calc]
d['deriva_excel_nT'] = [round(float(r[11]), 1) for r in calc]
d['recorrido'] = np.where(d.index < 82, 'A (norte)', 'B (sur)')
d['hora'] = [h.strip() if isinstance(h, str) else h.strftime('%H:%M:%S') for h in d.hora]
t = d.hora.map(secs)
d['min_transcurridos'] = (t - t.groupby(d.recorrido).transform('first')) / 60
d['anomalia_nT'] = d.campo_nT - IGRF

# 2. Control de calidad: comparar cada lectura con la mediana de las 6 estaciones vecinas
stm = d.groupby(['x', 'y']).campo_nT.median()
xy = np.array(stm.index.tolist(), float); tree = cKDTree(xy)
def vecinos(x, y):
    dd, ii = tree.query([x, y], k=7)
    return np.median([stm.iloc[i] for i, di in zip(ii, dd) if di > 0.5][:6])
d['dif_vecinos_nT'] = [round(d.campo_nT[k] - vecinos(d.x[k], d.y[k]), 1) for k in d.index]
d['estado'] = 'válida'
d.loc[d.campo_nT.between(38020, 38080), 'estado'] = 'sospechosa'   # 7 lecturas casi idénticas en sitios distintos
d.loc[d.dif_vecinos_nT.abs() > 3000, 'estado'] = 'descartada'       # físicamente incompatibles con sus vecinas

# 3. Estaciones: mediana de las lecturas repetidas en el mismo punto
use = d[d.estado != 'descartada']
st = use.groupby(['x', 'y']).agg(recorrido=('recorrido', 'first'), lecturas=('campo_nT', 'size'),
                                 campo_nT=('campo_nT', 'median'), minimo=('campo_nT', 'min'), maximo=('campo_nT', 'max'),
                                 puntos=('punto', lambda s: ', '.join(map(str, s))),
                                 sospechosa=('estado', lambda s: bool((s == 'sospechosa').any()))).reset_index()
st['rango_repeticion_nT'] = st.maximo - st.minimo
st['anomalia_nT'] = st.campo_nT - IGRF
st['zona'] = np.where(st.y > 2117000, 'norte', 'sur')

# 4. Malla: misma geometria que la malla de la tesis (CMR2A, 72 x 100 nodos)
zf = zipfile.ZipFile(MAGPICK)  # el .magpick es un zip; la malla de la tesis va dentro como .nc
nc = netcdf_file(io.BytesIO(zf.read([n for n in zf.namelist() if n.endswith('.nc')][0])), 'r', mmap=False)
gx = np.array(nc.variables['x'].data, float); gy = np.array(nc.variables['y'].data, float)
tesis = np.array(nc.variables['z'].data, float); tesis[tesis > 1e37] = np.nan
GX, GY = np.meshgrid(gx, gy); P = np.c_[GX.ravel(), GY.ravel()]
def interpola(s):
    return RBFInterpolator(s[['x', 'y']].values.astype(float), s.anomalia_nT.values,
                           kernel='thin_plate_spline', smoothing=50.0)(P).reshape(GX.shape)
corr = interpola(st)
sin = interpola(use[use.estado == 'válida'].groupby(['x', 'y']).anomalia_nT.median().reset_index())
dist = cKDTree(st[['x', 'y']].values.astype(float)).query(P)[0].reshape(GX.shape)
dx, dy = gx[1]-gx[0], gy[1]-gy[0]
def fft(z, kind, h=0.0):
    pad = 32; zz = np.pad(z - z.mean(), pad, mode='reflect'); Ny, Nx = zz.shape
    KX, KY = np.meshgrid(2*np.pi*np.fft.fftfreq(Nx, dx), 2*np.pi*np.fft.fftfreq(Ny, dy)); K = np.hypot(KX, KY)
    F = np.fft.fft2(zz)
    if kind == 'ca': F = F*np.exp(-K*h)
    if kind == 'dz': F = F*K
    if kind == 'rtp':
        I, D = np.radians(INC), np.radians(DEC)
        th = 1j*(np.cos(I)*np.sin(D)*KX + np.cos(I)*np.cos(D)*KY) + np.sin(I)*K; th[0, 0] = 1
        F = F*K**2/th**2; F[0, 0] = 0
    return np.real(np.fft.ifft2(F))[pad:-pad, pad:-pad]
gyy, gxx = np.gradient(corr, dy, dx)
sa = np.sqrt(gxx**2 + gyy**2 + fft(corr, 'dz')**2)
capas = dict(tesis=tesis, corregida=corr, sin_sospechosas=sin, diferencia=corr-tesis,
             rtp=fft(corr, 'rtp')+corr.mean(), ca50=fft(corr, 'ca', 50)+corr.mean(), senal_analitica=sa,
             tesis_senal_analitica=read_dsaa(f'{GRD}/SA_5m.grd'), tesis_rtp=read_dsaa(f'{GRD}/RTP-0m.grd'))
malla = pd.DataFrame({'x': GX.ravel().round(1), 'y': GY.ravel().round(1), 'dist_m': dist.ravel().round(1)})
malla['confianza'] = np.where(malla.dist_m <= 25, 'alta', np.where(malla.dist_m <= 50, 'media', 'baja'))
for k, v in capas.items(): malla[k] = v.ravel().round(1)

code = open(__file__, encoding='utf-8').read()
meta = [{'label': 'pipeline.py', 'value': code, 'type': 'code', 'lang': 'python'},
        {'label': 'Entrada', 'value': 'datos_magnetometria.xlsx (hojas Datos Campo y Cálculos), CMR2AOK.magpick, SA_5m.grd, RTP-0m.grd'}]
def dump(name, df):
    rows = json.loads(df.to_json(orient='records', force_ascii=False))
    json.dump({'rows': rows, 'meta': meta}, open(f'{OUT}/{name}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
dump('lecturas', d[['punto', 'recorrido', 'hora', 'min_transcurridos', 'x', 'y', 'z_gps', 'campo_nT', 'anomalia_nT',
                    'dif_vecinos_nT', 'estado', 'minuto_excel', 'deriva_excel_nT']].round(2))
dump('estaciones', st.round(1))
dump('malla', malla)
print(len(d), len(st), len(malla), d.estado.value_counts().to_dict())
