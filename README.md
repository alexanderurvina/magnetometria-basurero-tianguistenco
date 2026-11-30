# ¿Qué hay bajo el basurero? Reanálisis magnetométrico

![Mapa de la anomalía magnética revisada y cifras clave del reanálisis](docs/portada.png)

Reanálisis reproducible de un levantamiento magnetométrico terrestre (magnetómetro de protones) en la zona de transferencia de residuos Santiago Tianguistenco – Almoloya del Río, Estado de México. Los datos provienen de mi tesis de licenciatura en Ingeniería en Ciencia y Tecnología del Agua (UAM Lerma, 2025).

## Pregunta

¿Qué tan confiable es la señal magnética que se asoció al acuífero bajo el basurero, y qué zonas justifican de verdad un estudio de seguimiento?

## Hallazgos principales

| Hallazgo | Cifra |
|---|---|
| Lecturas de campo / puntos de medición | 147 / 119 |
| Distancia típica entre puntos (mediana) | 25 m |
| Parte del mapa a más de 50 m de una medición | 38% |
| Lecturas descartadas / sospechosas | 2 / 7 |
| Mediana de la anomalía, norte vs. sur | +83 nT vs. −345 nT |
| Anomalía media del suroeste, con / sin lecturas sospechosas | −709 nT / −315 nT |
| Área por debajo de −1,000 nT, con / sin lecturas sospechosas | 3.2 ha / 0.6 ha |
| Distancia entre el mínimo de la malla original y la lectura 38 (34,654 nT) | 8 m |
| Corrección máxima que aplicaba la fórmula de deriva del Excel original | 4,181 nT |

1. **El contraste norte–sur es la señal más robusta.** Se repite en decenas de puntos y supera las diferencias entre recorridos (6–93 nT en sitios medidos dos veces a menos de 10 m).
2. **El extremo del mapa original es una sola lectura defectuosa** (lectura 38, unos 4,900 nT por debajo de sus vecinas).
3. **La anomalía del suroeste depende de 7 lecturas casi idénticas** (38,028–38,076 nT) tomadas en sitios distintos. Están pendientes de verificar con la libreta de campo.
4. **La corrección de deriva del Excel original usa `MINUTE()`**, que vuelve a cero cada hora, y el cierre no se hizo en el punto base. Por eso se omitió en este reanálisis.
5. **Límites:** solo con magnetometría no se puede afirmar que una anomalía sea agua o lixiviado. El agua es prácticamente no magnética.

## Estructura

```
src/pipeline.py          Todo el procesamiento (control de calidad, interpolación, filtros)
data/raw/                Datos de campo (Excel) y mallas originales de la tesis (Surfer/Magpick)
data/processed/          Salidas del pipeline: lecturas, puntos de medición y malla (JSON {rows, meta})
dashboard/               Código del tablero interactivo (HTML + JavaScript con d3)
```

## Cómo reproducirlo

```bash
pip install -r requirements.txt
python src/pipeline.py data/raw/datos_magnetometria.xlsx data/raw/grids_tesis data/raw/grids_tesis/CMR2AOK.magpick data/processed
```

## Método

1. **Anomalía:** campo medido − 39,486.6 nT. Es el valor IGRF de referencia y es constante en toda el área.
2. **Control de calidad:** cada lectura se compara con la mediana de sus 6 sitios vecinos. Una diferencia de más de 3,000 nT la descarta. Las lecturas entre 38,020 y 38,080 nT se marcan como sospechosas.
3. **Lecturas repetidas en un mismo punto:** se usa su mediana.
4. **Interpolación:** spline de placa delgada con suavizado, sobre la misma malla de 72 × 100 nodos de la tesis.
5. **Filtros por transformada de Fourier:** reducción al polo (I = 46.56°, D = 4.16°), continuación ascendente y señal analítica.

**Herramientas:** Python (pandas, NumPy, SciPy), Claude Data (tablero interactivo), d3.js.

## Próximos pasos

- Verificar en la libreta de campo las lecturas 38, 139 y las 7 sospechosas.
- Repetir líneas en el sur con regreso a la base cada hora.
- Obtener los datos del Observatorio Magnético de Teoloyucan (UNAM) para la corrección diurna.
- Complementar con tomografía eléctrica y muestreo de agua.

---
Autor: Hans Alexander Urvina Colín
