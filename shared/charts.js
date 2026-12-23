/* EasyMove mockup kit — small SVG charts. One y-axis, thin marks, 4px rounded data ends,
   hover tooltips by default, legend for 2+ series. Series colours follow EM.SERIES order. */
(function () {
  'use strict';
  const EM = window.EM;
  const { h, html, useState, useRef } = EM;
  EM.SERIES = ['#EB2127', '#1D5FD1', '#0A9488', '#8E5BD6', '#D97706'];
  const INK = '#212121', GRID = '#EEEEEE', AXIS = '#616161';

  function nice(max, ticks = 4) {
    if (!(max > 0)) return { max: 1, step: 0.25 };
    const raw = max / ticks; const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / mag; const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
    return { max: Math.ceil(max / step) * step, step };
  }
  const axisFmt = (v, maxV) => (maxV >= 10000 ? EM.fmt.compact(v) : EM.fmt.num(v, v % 1 ? 1 : 0));
  function barPath(x, y, w, hgt, r = 4) {
    if (hgt <= 0) return '';
    const rr = document.body.classList.contains('sharp') ? 0 : Math.min(r, w / 2, hgt);
    return `M${x},${y + hgt}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + hgt}Z`;
  }
  function Tip({ x, y, children }) { return html`<div class="chart-tip" style=${`left:${x}px;top:${y}px`}>${children}</div>`; }
  EM.Legend = ({ items }) => html`<div class="legend">${items.map((it) => html`<span key=${it.label}><i class=${it.dashed ? 'dash' : it.line ? 'line' : ''} style=${it.dashed || it.line ? 'border-color:' + it.color : 'background:' + it.color}></i>${it.label}</span>`)}</div>`;

  /* Column chart. data: [{label, value}] or stack: [{name, color, values}] with labels.
     compare: [values] drawn as a dashed reference line (e.g. "Last Tuesday"). */
  EM.BarChart = (p) => {
    const { data, labels: lab, stack, compare, compareLabel = 'Comparison', height = 220, format = (v) => EM.fmt.num(v), color = INK, highlight, valueLabel = 'max', ticks = 4, labelEvery } = p;
    const ref = useRef(); const { w } = EM.useSize(ref); const W = w || 600;
    const [hov, setHov] = useState(null);
    const labels = lab || (data || []).map((d) => d.label);
    const n = labels.length;
    const totals = stack ? labels.map((_, i) => EM.sum(stack, (s) => s.values[i] || 0)) : data.map((d) => d.value);
    const maxV = Math.max(...totals, ...(compare || [0]));
    const sc = nice(maxV, ticks);
    const L = 44, R = 8, T = 18, B = 26; const iw = W - L - R, ih = height - T - B;
    const slot = iw / Math.max(1, n); const bw = Math.min(24, slot * 0.62);
    const y = (v) => T + ih - (v / sc.max) * ih;
    const every = labelEvery || Math.ceil(n / Math.max(1, Math.floor(iw / 44)));
    const maxI = totals.indexOf(Math.max(...totals));
    return html`<div class="chart" ref=${ref} style=${'height:' + height + 'px'} onMouseLeave=${() => setHov(null)}>
      <svg width=${W} height=${height} role="img" aria-label=${p.ariaLabel || 'Bar chart'}>
        ${Array.from({ length: Math.round(sc.max / sc.step) + 1 }, (_, i) => { const v = i * sc.step; return html`<g key=${i}><line x1=${L} x2=${W - R} y1=${y(v)} y2=${y(v)} stroke=${i === 0 ? '#D6D6D6' : GRID} stroke-width="1"/><text class="ax" x=${L - 8} y=${y(v) + 4} text-anchor="end">${axisFmt(v, sc.max)}</text></g>`; })}
        ${labels.map((l, i) => {
          const cx = L + slot * i + slot / 2;
          let acc = 0;
          const bars = stack ? stack.map((s, si) => { const v = s.values[i] || 0; const yTop = y(acc + v), yBot = y(acc); acc += v; const top = si === stack.length - 1 || stack.slice(si + 1).every((x) => !(x.values[i] > 0)); return v > 0 ? html`<path key=${si} d=${top ? barPath(cx - bw / 2, yTop, bw, Math.max(0, yBot - yTop - (si ? 2 : 0))) : `M${cx - bw / 2},${yTop + (si ? 0 : 0)}h${bw}V${yBot - (si ? 2 : 0)}h${-bw}Z`} fill=${s.color}/>` : null; })
            : html`<path d=${barPath(cx - bw / 2, y(data[i].value), bw, ih + T - y(data[i].value))} fill=${data[i].color || (highlight != null && highlight !== i ? '#BDBDBD' : color)} opacity=${hov != null && hov !== i ? 0.55 : 1}/>`;
          const showVal = valueLabel === 'all' || (valueLabel === 'max' && i === maxI) || (valueLabel === 'last' && i === n - 1);
          return html`<g key=${i}>${bars}
            ${showVal && !stack && html`<text x=${cx} y=${y(totals[i]) - 6} text-anchor="middle" font-size="11" font-weight="600" fill=${INK}>${format(totals[i])}</text>`}
            ${i % every === 0 && html`<text class="ax" x=${cx} y=${height - 8} text-anchor="middle">${l}</text>`}
            <rect x=${L + slot * i} y=${T} width=${slot} height=${ih} fill="transparent" onMouseEnter=${() => setHov(i)} onClick=${() => setHov(i)}/>
          </g>`;
        })}
        ${compare && html`<path d=${'M' + compare.map((v, i) => `${L + slot * i + slot / 2},${y(v)}`).join('L')} fill="none" stroke=${AXIS} stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round" pointer-events="none"/>`}
      </svg>
      ${hov != null && html`<${Tip} x=${L + slot * hov + slot / 2} y=${y(totals[hov])}>
        <div class="tl">${labels[hov]}</div>
        ${stack ? stack.map((s) => html`<div class="row gap-6"><i style=${'width:8px;height:8px;border-radius:2px;background:' + s.color}></i>${s.name}: <b>${format(s.values[hov] || 0)}</b></div>`) : html`<b>${format(totals[hov])}</b>`}
        ${compare && html`<div class="tl">${compareLabel}: ${format(compare[hov])}</div>`}
      </${Tip}>`}
    </div>`;
  };

  /* Line chart. series: [{name, color, values, dashed, area}] over labels. */
  EM.LineChart = (p) => {
    const { labels, series, height = 220, format = (v) => EM.fmt.num(v), ticks = 4, yMin = 0, labelEvery, endLabels } = p;
    const ref = useRef(); const { w } = EM.useSize(ref); const W = w || 600;
    const [hov, setHov] = useState(null);
    const all = series.flatMap((s) => s.values.filter((v) => v != null));
    const sc = nice(Math.max(...all) - yMin, ticks); const top = yMin + sc.max;
    const L = 44, R = endLabels ? 56 : 12, T = 14, B = 26; const iw = W - L - R, ih = height - T - B; const n = labels.length;
    const x = (i) => L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
    const y = (v) => T + ih - ((v - yMin) / (top - yMin)) * ih;
    const every = labelEvery || Math.ceil(n / Math.max(1, Math.floor(iw / 52)));
    const path = (vals) => vals.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).reduce((d, pt, i) => d + (i ? 'L' : 'M') + pt, '');
    const onMove = (e) => { const r = ref.current.getBoundingClientRect(); const s = r.width / W; const mx = (e.clientX - r.left) / s; setHov(EM.clamp(Math.round(((mx - L) / iw) * (n - 1)), 0, n - 1)); };
    return html`<div class="chart" ref=${ref} style=${'height:' + height + 'px'} onMouseMove=${onMove} onMouseLeave=${() => setHov(null)}>
      <svg width=${W} height=${height} role="img" aria-label=${p.ariaLabel || 'Line chart'}>
        ${Array.from({ length: Math.round(sc.max / sc.step) + 1 }, (_, i) => { const v = yMin + i * sc.step; return html`<g key=${i}><line x1=${L} x2=${W - R} y1=${y(v)} y2=${y(v)} stroke=${i === 0 ? '#D6D6D6' : GRID}/><text class="ax" x=${L - 8} y=${y(v) + 4} text-anchor="end">${axisFmt(v, top)}</text></g>`; })}
        ${labels.map((l, i) => i % every === 0 && html`<text key=${i} class="ax" x=${x(i)} y=${height - 8} text-anchor="middle">${l}</text>`)}
        ${series.map((s, si) => s.area && html`<path key=${'a' + si} d=${path(s.values) + `L${x(n - 1)},${y(yMin)}L${x(0)},${y(yMin)}Z`} fill=${s.color || EM.SERIES[si]} opacity=".1"/>`)}
        ${series.map((s, si) => html`<path key=${'l' + si} d=${path(s.values)} fill="none" stroke=${s.color || (series.length === 1 ? INK : EM.SERIES[si])} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=${s.dashed ? '5 4' : null}/>`)}
        ${endLabels && series.map((s, si) => { const li = s.values.length - 1; return html`<text key=${'e' + si} x=${x(li) + 8} y=${y(s.values[li]) + 4} font-size="11" font-weight="600" fill=${INK}>${format(s.values[li])}</text>`; })}
        ${hov != null && html`<line x1=${x(hov)} x2=${x(hov)} y1=${T} y2=${T + ih} stroke="#BDBDBD" stroke-width="1"/>`}
        ${hov != null && series.map((s, si) => s.values[hov] != null && html`<circle key=${'c' + si} cx=${x(hov)} cy=${y(s.values[hov])} r="4.5" fill=${s.color || (series.length === 1 ? INK : EM.SERIES[si])} stroke="#fff" stroke-width="2"/>`)}
      </svg>
      ${hov != null && html`<${Tip} x=${x(hov)} y=${Math.min(...series.map((s) => (s.values[hov] != null ? y(s.values[hov]) : 999)))}>
        <div class="tl">${labels[hov]}</div>
        ${series.map((s, si) => s.values[hov] != null && html`<div class="row gap-6"><i style=${'width:10px;height:2px;background:' + (s.color || (series.length === 1 ? INK : EM.SERIES[si]))}></i>${series.length > 1 ? s.name + ': ' : ''}<b>${format(s.values[hov])}</b></div>`)}
      </${Tip}>`}
    </div>`;
  };

  EM.Sparkline = ({ values, color = INK, w = 96, h: H = 28, area = true }) => {
    const mx = Math.max(...values), mn = Math.min(...values); const rng = mx - mn || 1;
    const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, H - 3 - ((v - mn) / rng) * (H - 6)]);
    const d = 'M' + pts.map((p) => p.join(',')).join('L');
    const last = pts[pts.length - 1];
    return html`<svg width=${w} height=${H} aria-hidden="true" style="display:block;overflow:visible">
      ${area && html`<path d=${d + `L${last[0]},${H}L${pts[0][0]},${H}Z`} fill=${color} opacity=".1"/>`}
      <path d=${d} fill="none" stroke=${color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx=${last[0]} cy=${last[1]} r="3.5" fill=${color} stroke="#fff" stroke-width="2"/>
    </svg>`;
  };

  EM.Donut = ({ data, size = 150, thickness = 18, center, sub, format = (v) => EM.fmt.num(v) }) => {
    const [hov, setHov] = useState(null);
    const tot = EM.sum(data, (d) => d.value) || 1; const r = size / 2 - thickness / 2 - 2; const C = 2 * Math.PI * r;
    let acc = 0; const gap = data.length > 1 ? 2 : 0;
    return html`<div class="row gap-20 wrap" style="align-items:center">
      <div style=${`position:relative;width:${size}px;height:${size}px;flex:none`} onMouseLeave=${() => setHov(null)}>
        <svg width=${size} height=${size} style="transform:rotate(-90deg)" role="img" aria-label="Donut chart">
          <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke="#F2F2F2" stroke-width=${thickness}/>
          ${data.map((d, i) => { const len = (d.value / tot) * C; const el = html`<circle key=${i} cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${d.color || EM.SERIES[i]} stroke-width=${hov === i ? thickness + 4 : thickness} stroke-dasharray=${`${Math.max(0, len - gap)} ${C}`} stroke-dashoffset=${-acc} onMouseEnter=${() => setHov(i)} style="cursor:default;transition:stroke-width .15s"/>`; acc += len; return el; })}
        </svg>
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none">
          ${hov != null ? html`<b class="sora" style="font-size:18px">${format(data[hov].value)}</b><span class="tiny muted">${data[hov].label}</span>` : html`<b class="sora" style="font-size:20px">${center}</b>${sub && html`<span class="tiny muted">${sub}</span>`}`}
        </div>
      </div>
      <div class="col gap-8" style="min-width:140px;flex:1">
        ${data.map((d, i) => html`<div key=${i} class="row gap-8 small" onMouseEnter=${() => setHov(i)} onMouseLeave=${() => setHov(null)}><i style=${'width:10px;height:10px;border-radius:3px;flex:none;background:' + (d.color || EM.SERIES[i])}></i><span class="grow">${d.label}</span><b class="tnum">${format(d.value)}</b><span class="tiny muted tnum" style="min-width:42px;text-align:right">${((d.value / tot) * 100).toFixed(1)}%</span></div>`)}
      </div>
    </div>`;
  };

  EM.HBars = ({ data, format = (v) => EM.fmt.num(v), color = INK, max }) => {
    const mx = max || Math.max(...data.map((d) => d.value)) || 1;
    return html`<div class="hbar">${data.map((d, i) => html`<div class="hbar-row" key=${i} title=${d.label + ': ' + format(d.value)}>
      <span class="ellipsis">${d.label}${d.sub && html`<span class="tiny muted"> · ${d.sub}</span>`}</span>
      <span class="hbar-track"><span style=${`width:${(d.value / mx) * 100}%;background:${d.color || color}`}></span></span>
      <b class="tnum small" style="min-width:56px;text-align:right">${format(d.value)}</b></div>`)}</div>`;
  };
})();
