// ---------- Carga de archivos (JSON {rows, meta} generado por pipeline.py) ----------
['lecturas', 'estaciones', 'malla'].forEach((id) => {
  dash.loader(id, {
    description: 'Toma las filas y el código del JSON generado por pipeline.py, sin cambiar valores.',
    fn: ({answer}) => ({data: answer.rows, columns: Object.keys(answer.rows[0] || {}), meta: answer.meta}),
  });
});

// ---------- Cifras clave ----------
dash.calc('kpi', {
  title: 'Cifras clave del reanálisis',
  description: 'Conteos, medianas, áreas y distancias calculadas a partir de las lecturas, los puntos de medición y la malla.',
  inputs: ['lecturas', 'estaciones', 'malla'],
  fn: (lecturas, estaciones, malla) => {
    const med = (a) => { const s = [...a].sort((p, q) => p - q), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    const xs = [...new Set(malla.map((r) => r.x))].sort((a, b) => a - b);
    const ys = [...new Set(malla.map((r) => r.y))].sort((a, b) => a - b);
    const celda = (xs[1] - xs[0]) * (ys[1] - ys[0]);
    const cerca = malla.filter((r) => r.dist_m <= 50);
    const sw = cerca.filter((r) => r.x < 449170 && r.y < 2117000);
    const nn = estaciones.map((a) => Math.min(...estaciones.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    const tmin = malla.reduce((m, r) => (r.tesis < m.tesis ? r : m));
    const l38 = lecturas.find((r) => r.punto === 38);
    const A = estaciones.filter((r) => String(r.recorrido).startsWith('A'));
    const B = estaciones.filter((r) => String(r.recorrido).startsWith('B'));
    const dif = [];
    B.forEach((b) => A.forEach((a) => { if (Math.hypot(a.x - b.x, a.y - b.y) <= 10) dif.push(Math.abs(b.campo_nT - a.campo_nT)); }));
    const swc = mean(sw.map((r) => r.corregida));
    const sws = mean(sw.map((r) => r.sin_sospechosas));
    return [{
      lecturas: lecturas.length,
      estaciones: estaciones.length,
      descartadas: lecturas.filter((r) => r.estado === 'descartada').length,
      sospechosas: lecturas.filter((r) => r.estado === 'sospechosa').length,
      espaciado_m: Math.round(med(nn)),
      pct_lejos: Math.round(100 * malla.filter((r) => r.dist_m > 50).length / malla.length),
      mediana_norte: Math.round(med(estaciones.filter((r) => r.zona === 'norte').map((r) => r.anomalia_nT))),
      mediana_sur: Math.round(med(estaciones.filter((r) => r.zona === 'sur').map((r) => r.anomalia_nT))),
      sw_con: Math.round(swc),
      sw_sin: Math.round(sws),
      sw_perdida_pct: Math.round(100 * (1 - sws / swc)),
      area_con_ha: Math.round(cerca.filter((r) => r.corregida <= -1000).length * celda / 1000) / 10,
      area_sin_ha: Math.round(cerca.filter((r) => r.sin_sospechosas <= -1000).length * celda / 1000) / 10,
      tesis_min: Math.round(tmin.tesis),
      tesis_min_dist38: Math.round(Math.hypot(tmin.x - l38.x, tmin.y - l38.y)),
      campo38: Math.round(l38.campo_nT),
      dif38: Math.round(l38.dif_vecinos_nT),
      deriva_max: Math.round(Math.max(...lecturas.map((r) => r.deriva_excel_nT))),
      cruce_min: Math.round(Math.min(...dif)),
      cruce_max: Math.round(Math.max(...dif)),
    }];
  },
});

window.mgFmt = (v, f) => {
  if (v == null || Number.isNaN(v)) return '—';
  const n0 = new Intl.NumberFormat('es-MX', {maximumFractionDigits: 0});
  const n1 = new Intl.NumberFormat('es-MX', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  if (f === 'pct') return n0.format(v) + '%';
  if (f === 'ha') return n1.format(v);
  return n0.format(v);
};
window.mgTok = (el, name, fallback) => (getComputedStyle(el).getPropertyValue(name) || '').trim() || fallback;

dash.draw('k', (el) => {
  const r = dash.data('kpi');
  if (r.status !== 'ok' || !r.data || !r.data[0]) { el.textContent = '—'; return; }
  el.textContent = window.mgFmt(r.data[0][el.dataset.field], el.dataset.fmt);
});

// ---------- Controles del mapa ----------
window.mgMap = {capa: 'corregida', atenuar: true, puntos: true};
document.querySelectorAll('#sel-capa').forEach((s) => s.addEventListener('change', () => {
  window.mgMap.capa = s.value;
  document.querySelectorAll('[data-capa]').forEach((p) => { p.hidden = p.dataset.capa !== s.value; });
  dash.draw('mapa');
}));
document.querySelectorAll('#chk-atenuar').forEach((c) => c.addEventListener('change', () => { window.mgMap.atenuar = c.checked; dash.draw('mapa'); }));
document.querySelectorAll('#chk-puntos').forEach((c) => c.addEventListener('change', () => { window.mgMap.puntos = c.checked; dash.draw('mapa'); }));

const MG_CAPAS = {
  corregida: {nombre: 'Anomalía revisada', tipo: 'div', dom: 1500},
  tesis: {nombre: 'Anomalía de la tesis', tipo: 'div', dom: 1500},
  sin_sospechosas: {nombre: 'Revisada sin sospechosas', tipo: 'div', dom: 1500},
  diferencia: {nombre: 'Revisada − tesis', tipo: 'div', dom: 2000},
  rtp: {nombre: 'Reducción al polo', tipo: 'div', dom: 1500},
  ca50: {nombre: 'Continuación ascendente 50 m', tipo: 'div', dom: 1500},
  senal_analitica: {nombre: 'Señal analítica', tipo: 'seq'},
  tesis_senal_analitica: {nombre: 'Señal analítica (tesis)', tipo: 'seq'},
  confianza: {nombre: 'Distancia a la medición más cercana', tipo: 'conf'},
};

function mgTip(tip, lines, x, y, box) {
  tip.replaceChildren();
  lines.forEach(([b, t]) => {
    const d = document.createElement('div');
    if (b) { const s = document.createElement('b'); s.textContent = b; d.appendChild(s); d.appendChild(document.createTextNode(' ')); }
    d.appendChild(document.createTextNode(t));
    tip.appendChild(d);
  });
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(0, Math.min(x + 14, box - w)) + 'px';
  tip.style.top = Math.max(0, y - h - 10) + 'px';
}

// ---------- Mapa ----------
dash.draw('mapa', {
  mount(el) {
    el.replaceChildren();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.style.display = 'block';
    canvas.style.maxWidth = '100%';
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
    const leg = document.createElement('div'); leg.style.marginTop = '8px';
    const msg = document.createElement('p'); msg.className = 'cap'; msg.hidden = true;
    el.append(canvas, leg, msg, tip);
    const made = {canvas, tip, leg, msg, geo: null};
    canvas.addEventListener('mouseleave', () => { tip.hidden = true; });
    canvas.addEventListener('mousemove', (ev) => {
      const g = made.geo; if (!g) return;
      const rect = canvas.getBoundingClientRect();
      const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      const i = Math.floor(mx / g.cw), j = g.ny - 1 - Math.floor(my / g.ch);
      if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) { tip.hidden = true; return; }
      const cell = g.cells[j * g.nx + i]; if (!cell) return;
      const capa = window.mgMap.capa, c = MG_CAPAS[capa];
      const fmt = (v) => window.mgFmt(v, 'int');
      const lines = [];
      let best = null, bd = 12;
      if (window.mgMap.puntos) g.pts.forEach((p) => { const d = Math.hypot(p.px - mx, p.py - my); if (d < bd) { bd = d; best = p; } });
      if (best) {
        const s = best.s;
        lines.push(['Lecturas', s.puntos != null ? String(s.puntos) : String(s.punto)]);
        lines.push(['Campo', fmt(s.campo_nT) + ' nT']);
        if (s.rango_repeticion_nT != null && s.lecturas > 1) lines.push(['Repeticiones', s.lecturas + ' (dif. ' + fmt(s.rango_repeticion_nT) + ' nT)']);
        lines.push(['Estado', best.estado]);
      } else {
        const v = capa === 'confianza' ? cell.dist_m : cell[capa];
        lines.push([c.nombre + ':', capa === 'confianza' ? fmt(v) + ' m' : (c.tipo === 'seq' ? window.mgFmt(v, 'ha') + ' nT/m' : fmt(v) + ' nT')]);
        lines.push(['Medición más cercana:', fmt(cell.dist_m) + ' m (confianza ' + cell.confianza + ')']);
        lines.push(['', 'E ' + fmt(cell.x) + ' · N ' + fmt(cell.y) + ' (UTM 14N)']);
      }
      mgTip(tip, lines, mx, my, el.clientWidth);
    });
    return made;
  },
  update(el, made) {
    const M = dash.data('malla'), S = dash.data('estaciones'), L = dash.data('lecturas');
    if ([M, S, L].some((d) => d.status === 'error')) { made.msg.hidden = false; made.msg.textContent = 'No se pudo cargar la malla o los puntos de medición.'; made.geo = null; return; }
    if (M.status !== 'ok' || S.status !== 'ok' || L.status !== 'ok') return;
    made.msg.hidden = true;
    const rows = M.data;
    const xs = [...new Set(rows.map((r) => r.x))].sort((a, b) => a - b);
    const ys = [...new Set(rows.map((r) => r.y))].sort((a, b) => a - b);
    const nx = xs.length, ny = ys.length;
    const xi = new Map(xs.map((v, k) => [v, k])), yi = new Map(ys.map((v, k) => [v, k]));
    const cells = new Array(nx * ny);
    rows.forEach((r) => { cells[yi.get(r.y) * nx + xi.get(r.x)] = r; });
    const x0 = xs[0], x1 = xs[nx - 1], y0 = ys[0], y1 = ys[ny - 1];
    const aspect = (y1 - y0) / (x1 - x0);
    const W0 = Math.max(260, el.clientWidth);
    const H = Math.min(W0 * aspect, 720), W = H / aspect;
    const cw = W / nx, ch = H / ny;
    const dpr = window.devicePixelRatio || 1;
    const cv = made.canvas;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const capa = window.mgMap.capa, c = MG_CAPAS[capa];
    const tok = (n, f) => window.mgTok(el, n, f);
    const cOk = tok('--color-ok', '#2f9e44'), cWarn = tok('--color-warn', '#e8a317'), cBad = tok('--color-bad', '#d6336c');
    const cFg = tok('--color-fg', '#222'), cBg = tok('--color-bg', '#fff'), cMuted = tok('--color-fg-muted', '#888');
    let color, dom;
    if (c.tipo === 'div') { dom = c.dom; color = d3.scaleDiverging([-dom, 0, dom], (t) => d3.interpolateRdBu(1 - t)).clamp(true); }
    else if (c.tipo === 'seq') { const v = rows.map((r) => r[capa]).sort((a, b) => a - b); dom = v[Math.floor(v.length * 0.98)]; color = d3.scaleSequential([0, dom], d3.interpolateViridis).clamp(true); }
    else color = (d) => (d <= 25 ? cOk : d <= 50 ? cWarn : cMuted);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const r = cells[j * nx + i]; if (!r) continue;
      const v = capa === 'confianza' ? r.dist_m : r[capa];
      ctx.globalAlpha = (window.mgMap.atenuar && capa !== 'confianza') ? (r.dist_m <= 25 ? 1 : r.dist_m <= 50 ? 0.7 : 0.22) : 1;
      ctx.fillStyle = color(v);
      ctx.fillRect(i * cw, (ny - 1 - j) * ch, cw + 0.6, ch + 0.6);
    }
    ctx.globalAlpha = 1;
    const px = (x) => (x - x0) / (x1 - x0) * (W - cw) + cw / 2;
    const py = (y) => (ny - 1 - (y - y0) / (y1 - y0) * (ny - 1)) * ch + ch / 2;
    const pts = [];
    if (window.mgMap.puntos) {
      S.data.forEach((s) => {
        const p = {px: px(s.x), py: py(s.y), s, estado: s.sospechosa ? 'incluye lectura sospechosa' : 'válida'};
        ctx.beginPath(); ctx.arc(p.px, p.py, s.sospechosa ? 4.5 : 2.6, 0, 2 * Math.PI);
        ctx.fillStyle = s.sospechosa ? cWarn : cFg; ctx.strokeStyle = cBg; ctx.lineWidth = 1; ctx.fill(); ctx.stroke();
        pts.push(p);
      });
      L.data.filter((r) => r.estado === 'descartada').forEach((r) => {
        const p = {px: px(r.x), py: py(r.y), s: r, estado: 'descartada (' + window.mgFmt(r.dif_vecinos_nT, 'int') + ' nT vs. vecinas)'};
        ctx.strokeStyle = cBad; ctx.lineWidth = 2.5; ctx.beginPath();
        ctx.moveTo(p.px - 5, p.py - 5); ctx.lineTo(p.px + 5, p.py + 5); ctx.moveTo(p.px + 5, p.py - 5); ctx.lineTo(p.px - 5, p.py + 5); ctx.stroke();
        pts.push(p);
      });
    }
    // norte y escala
    ctx.fillStyle = cFg; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('N', W - 18, 18); ctx.beginPath(); ctx.moveTo(W - 18, 22); ctx.lineTo(W - 24, 36); ctx.lineTo(W - 12, 36); ctx.closePath(); ctx.fill();
    const m100 = 100 / (x1 - x0) * (W - cw);
    ctx.fillRect(10, H - 16, m100, 3); ctx.textAlign = 'left'; ctx.fillText('100 m', 10, H - 22);
    made.geo = {nx, ny, cw, ch, cells, pts};
    cv.setAttribute('aria-label', 'Mapa de ' + c.nombre + ' sobre una malla de ' + nx + ' por ' + ny + ' nodos, con los puntos de medición.');
    // leyenda de color
    const lw = Math.min(W, 420), svg = d3.create('svg').attr('width', lw).attr('height', 34).attr('role', 'img').attr('aria-label', 'Escala de color');
    if (c.tipo === 'conf') {
      [['≤ 25 m', cOk], ['25–50 m', cWarn], ['> 50 m', cMuted]].forEach(([t, col], k) => {
        svg.append('rect').attr('x', k * 110).attr('y', 4).attr('width', 14).attr('height', 14).style('fill', col);
        svg.append('text').attr('x', k * 110 + 20).attr('y', 15).text(t).style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
      });
    } else {
      const lo = c.tipo === 'div' ? -dom : 0, n = 60;
      for (let k = 0; k < n; k++) svg.append('rect').attr('x', k * lw / n).attr('y', 2).attr('width', lw / n + 0.5).attr('height', 10).style('fill', color(lo + (dom - lo) * k / (n - 1)));
      const ticks = c.tipo === 'div' ? [-dom, 0, dom] : [0, dom / 2, dom];
      ticks.forEach((t, k) => svg.append('text').attr('x', k * lw / 2).attr('y', 28).attr('text-anchor', ['start', 'middle', 'end'][k])
        .text((c.tipo === 'div' && k !== 1 ? (k === 0 ? '≤ ' : '≥ ') : '') + window.mgFmt(t, c.tipo === 'seq' ? 'ha' : 'int') + (c.tipo === 'seq' ? ' nT/m' : ' nT'))
        .style('font-size', '12px').style('fill', 'var(--cds-text-secondary)'));
    }
    made.leg.replaceChildren(svg.node());
  },
});

// ---------- Lecturas en orden ----------
function mgAxes(svg, x, y, W, H, m, xl, yl) {
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(W / 90))).tickFormat((v) => window.mgFmt(v, 'int')));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => window.mgFmt(v, 'int')));
  svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text(xl).style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
  svg.append('text').attr('x', 4).attr('y', 12).text(yl).style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
}

dash.draw('recorrido', (el) => {
  const L = dash.data('lecturas');
  if (L.status === 'error') { el.textContent = 'No se pudieron cargar las lecturas.'; return; }
  if (L.status !== 'ok') { el.textContent = '—'; return; }
  el.replaceChildren();
  const W = Math.max(280, el.clientWidth), H = 320, m = {l: 58, r: 12, t: 22, b: 40};
  const d = L.data, lo = 37000, hi = 41200;
  const x = d3.scaleLinear([1, d.length], [m.l, W - m.r]), y = d3.scaleLinear([lo, hi], [H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'Campo magnético de cada una de las lecturas en el orden en que se tomaron, con las lecturas sospechosas y descartadas resaltadas.');
  mgAxes(svg, x, y, W, H, m, 'Número de lectura', 'Campo (nT)');
  const sep = x(82.5);
  svg.append('line').attr('x1', sep).attr('x2', sep).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '3 3');
  svg.append('text').attr('x', sep - 6).attr('y', m.t - 6).attr('text-anchor', 'end').text('Recorrido A (norte)').style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
  svg.append('text').attr('x', sep + 6).attr('y', m.t - 6).text('B (sur)').style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
  const clamp = (v) => Math.max(lo, Math.min(hi, v));
  ['A', 'B'].forEach((k) => {
    const s = d.filter((r) => String(r.recorrido).startsWith(k) && r.estado !== 'descartada');
    svg.append('path').datum(s).attr('d', d3.line().x((r) => x(r.punto)).y((r) => y(r.campo_nT))).style('fill', 'none').style('stroke', 'var(--cds-chart-muted)').style('stroke-width', 1);
  });
  const col = (r) => (r.estado === 'descartada' ? 'var(--color-bad)' : r.estado === 'sospechosa' ? 'var(--color-warn)' : dash.colors[0]);
  svg.append('g').selectAll('path').data(d).join('path')
    .attr('d', (r) => d3.symbol(r.estado === 'descartada' ? d3.symbolTriangle : d3.symbolCircle, r.estado === 'válida' ? 22 : 70)())
    .attr('transform', (r) => `translate(${x(r.punto)},${y(clamp(r.campo_nT))})${r.estado === 'descartada' ? ' rotate(180)' : ''}`)
    .style('fill', col);
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
  svg.on('mousemove', (ev) => {
    const [mx, my] = d3.pointer(ev);
    const r = d.reduce((b, q) => (Math.abs(x(q.punto) - mx) < Math.abs(x(b.punto) - mx) ? q : b));
    mgTip(tip, [['Lectura ' + r.punto, '· ' + r.hora + ' · recorrido ' + r.recorrido], ['Campo:', window.mgFmt(r.campo_nT, 'int') + ' nT'],
      ['Frente a sus vecinas:', window.mgFmt(r.dif_vecinos_nT, 'int') + ' nT'], ['Estado:', r.estado]], mx, my, W);
  }).on('mouseleave', () => { tip.hidden = true; });
});

// ---------- Norte vs sur ----------
dash.draw('zonas', (el) => {
  const S = dash.data('estaciones'), K = dash.data('kpi');
  if (S.status === 'error') { el.textContent = 'No se pudieron cargar los puntos de medición.'; return; }
  if (S.status !== 'ok' || K.status !== 'ok' || !K.data) { el.textContent = '—'; return; }
  el.replaceChildren();
  const W = Math.max(280, el.clientWidth), H = 210, m = {l: 58, r: 16, t: 14, b: 40};
  const d = S.data;
  const x = d3.scaleLinear(d3.extent(d, (r) => r.anomalia_nT), [m.l, W - m.r]).nice();
  const y = d3.scaleBand(['norte', 'sur'], [m.t, H - m.b]).padding(0.25);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'Anomalía de cada punto de medición separada en mitad norte y mitad sur, con la mediana de cada mitad.');
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(W / 100))).tickFormat((v) => window.mgFmt(v, 'int')));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickFormat((v) => (v === 'norte' ? 'Norte' : 'Sur')));
  svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text('Anomalía (nT)').style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)');
  const jit = (k) => ((k * 37) % 17) / 17 - 0.5;
  svg.append('g').selectAll('circle').data(d).join('circle')
    .attr('cx', (r) => x(r.anomalia_nT)).attr('cy', (r, k) => y(r.zona) + y.bandwidth() / 2 + jit(k) * y.bandwidth() * 0.8)
    .attr('r', 3.5).style('fill', (r) => (r.zona === 'norte' ? dash.colors[0] : dash.colors[1])).style('opacity', 0.75);
  const k0 = K.data[0];
  [['norte', k0.mediana_norte], ['sur', k0.mediana_sur]].forEach(([z, v]) => {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', y(z) - 4).attr('y2', y(z) + y.bandwidth() + 4).style('stroke', 'var(--color-fg)').style('stroke-width', 2.5);
    svg.append('text').attr('x', x(v) + 6).attr('y', y(z) - 2).text('mediana ' + window.mgFmt(v, 'int')).style('font-size', '12px').style('fill', 'var(--color-fg)');
  });
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
  svg.on('mousemove', (ev) => {
    const [mx, my] = d3.pointer(ev);
    const z = my < (y('norte') + y.bandwidth() + y('sur')) / 2 ? 'norte' : 'sur';
    const s = d.filter((r) => r.zona === z); if (!s.length) return;
    const r = s.reduce((b, q) => (Math.abs(x(q.anomalia_nT) - mx) < Math.abs(x(b.anomalia_nT) - mx) ? q : b));
    mgTip(tip, [['Lecturas', String(r.puntos)], ['Anomalía:', window.mgFmt(r.anomalia_nT, 'int') + ' nT'], ['Zona:', z]], mx, my, W);
  }).on('mouseleave', () => { tip.hidden = true; });
});

// ---------- Corrección de deriva del Excel ----------
dash.draw('deriva', (el) => {
  const L = dash.data('lecturas');
  if (L.status === 'error') { el.textContent = 'No se pudieron cargar las lecturas.'; return; }
  if (L.status !== 'ok') { el.textContent = '—'; return; }
  el.replaceChildren();
  const W = Math.max(280, el.clientWidth), H = 260, m = {l: 58, r: 16, t: 26, b: 40};
  const d = L.data;
  const x = d3.scaleLinear([0, d3.max(d, (r) => r.min_transcurridos)], [m.l, W - m.r]);
  const y = d3.scaleLinear([0, d3.max(d, (r) => r.deriva_excel_nT)], [H - m.b, m.t]).nice();
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'Corrección de deriva aplicada en el Excel según los minutos transcurridos de cada recorrido: crece y vuelve a cero cada hora.');
  mgAxes(svg, x, y, W, H, m, 'Minutos de recorrido', 'Corrección aplicada (nT)');
  [['A', dash.colors[0], 'Recorrido A'], ['B', dash.colors[1], 'Recorrido B']].forEach(([k, c, lab], n) => {
    const s = d.filter((r) => String(r.recorrido).startsWith(k));
    svg.append('path').datum(s).attr('d', d3.line().x((r) => x(r.min_transcurridos)).y((r) => y(r.deriva_excel_nT))).style('fill', 'none').style('stroke', c).style('stroke-width', 2);
    svg.append('g').selectAll('circle').data(s).join('circle').attr('cx', (r) => x(r.min_transcurridos)).attr('cy', (r) => y(r.deriva_excel_nT)).attr('r', 2.5).style('fill', c);
    const lx = 4 + n * 100;
    svg.append('rect').attr('x', lx).attr('y', H - 9).attr('width', 12).attr('height', 3).style('fill', c);
    svg.append('text').attr('x', lx + 16).attr('y', H - 4).text(lab).style('font-size', '12px').style('fill', 'var(--cds-text-secondary)');
  });
  [60, 120].forEach((t) => svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '3 3'));
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
  svg.on('mousemove', (ev) => {
    const [mx, my] = d3.pointer(ev);
    const r = d.reduce((b, q) => (Math.hypot(x(q.min_transcurridos) - mx, y(q.deriva_excel_nT) - my) < Math.hypot(x(b.min_transcurridos) - mx, y(b.deriva_excel_nT) - my) ? q : b));
    mgTip(tip, [['Lectura ' + r.punto, '· recorrido ' + r.recorrido], ['Minutos reales:', window.mgFmt(r.min_transcurridos, 'int')],
      ['Minutos según MINUTE():', String(r.minuto_excel)], ['Corrección aplicada:', window.mgFmt(r.deriva_excel_nT, 'int') + ' nT']], mx, my, W);
  }).on('mouseleave', () => { tip.hidden = true; });
});

// ---------- Tabla de repeticiones ----------
dash.draw('tabla-rep', (tb) => {
  const S = dash.data('estaciones');
  tb.replaceChildren();
  if (S.status !== 'ok') {
    const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 5;
    td.textContent = S.status === 'error' ? 'No se pudieron cargar los puntos de medición.' : '—';
    tr.appendChild(td); tb.appendChild(tr); return;
  }
  S.data.filter((r) => r.lecturas > 1).sort((a, b) => b.rango_repeticion_nT - a.rango_repeticion_nT).forEach((r) => {
    const tr = document.createElement('tr');
    [String(r.puntos), String(r.recorrido), window.mgFmt(r.lecturas, 'int'), window.mgFmt(r.campo_nT, 'ha'), window.mgFmt(r.rango_repeticion_nT, 'ha')].forEach((t, k) => {
      const td = document.createElement('td'); td.textContent = t;
      if (k === 4) td.className = r.rango_repeticion_nT > 150 ? 'warn' : '';
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
});
