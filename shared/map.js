/* EasyMove mockup kit — stylised Singapore map (inline SVG, no tiles).
   EM.geo: places, projection, distances, routes.  EM.Map: the component. */
(function () {
  'use strict';
  const EM = window.EM;
  const { h, html, useState, useRef, useMemo, useEffect } = EM;

  /* ---------- projection: lat/lon → map units (1 unit ≈ 55 m) ---------- */
  const LON0 = 103.59, LAT0 = 1.48, S = 2000;
  const proj = (p) => [(p[1] - LON0) * S, (LAT0 - p[0]) * S];

  const PLACES = {
    'Tai Seng': [1.3355, 103.888], 'Central Kitchen': [1.3355, 103.888], 'Raffles Place': [1.284, 103.8515], 'Tanjong Pagar': [1.2765, 103.8455],
    'Jurong Port': [1.305, 103.718], 'Changi Airport': [1.3644, 103.9915], 'Woodlands': [1.4382, 103.789], 'Ang Mo Kio': [1.3691, 103.8454],
    'Tuas': [1.32, 103.64], 'Ubi': [1.3299, 103.899], 'Paya Lebar': [1.318, 103.893], 'Ayer Rajah': [1.299, 103.787], 'Orchard': [1.3048, 103.8318],
    'Bedok': [1.3236, 103.9273], 'Tampines': [1.354, 103.944], 'Jurong East': [1.3329, 103.7436], 'Punggol': [1.4043, 103.902], 'Sengkang': [1.3911, 103.895],
    'Bishan': [1.3508, 103.8485], 'Toa Payoh': [1.3343, 103.8563], 'Pasir Panjang': [1.276, 103.791], 'Marina Bay': [1.282, 103.859], 'Kallang': [1.31, 103.871],
    'Yishun': [1.4304, 103.8354], 'Bukit Timah': [1.3294, 103.8021], 'Clementi': [1.3162, 103.7649], 'Boon Lay': [1.3404, 103.709], 'Changi Business Park': [1.334, 103.964],
    'Kaki Bukit': [1.335, 103.907], 'Loyang': [1.37, 103.97], 'Pioneer': [1.3376, 103.6973], 'Keppel': [1.265, 103.84], 'Bugis': [1.3006, 103.8559], 'Novena': [1.3204, 103.8438],
    'Serangoon': [1.3554, 103.8679], 'Hougang': [1.3712, 103.8863], 'Pasir Ris': [1.3721, 103.9474], 'Bukit Batok': [1.359, 103.7637], 'Choa Chu Kang': [1.384, 103.747],
    'Sembawang': [1.4491, 103.8185], 'Admiralty': [1.4406, 103.8009], 'Queenstown': [1.2946, 103.806], 'Alexandra': [1.287, 103.805], 'HarbourFront': [1.2653, 103.822],
    'Geylang': [1.3125, 103.881], 'Kranji': [1.425, 103.762], 'Senoko': [1.46, 103.8], 'Defu': [1.354, 103.893], 'Toh Guan': [1.336, 103.748], 'Bukit Merah': [1.28, 103.823],
    'MacPherson': [1.3263, 103.8897], 'Eunos': [1.3197, 103.903], 'Lavender': [1.3073, 103.863], 'Chinatown': [1.2838, 103.8441], 'Tiong Bahru': [1.2865, 103.827],
    'Seletar': [1.404, 103.869], 'Mandai': [1.41, 103.79], 'Jurong West': [1.34, 103.705], 'Bukit Panjang': [1.378, 103.762], 'Marine Parade': [1.302, 103.906],
  };
  const COAST = [[1.301, 103.605], [1.332, 103.611], [1.353, 103.63], [1.37, 103.66], [1.398, 103.68], [1.425, 103.701], [1.44, 103.73], [1.448, 103.756], [1.453, 103.78], [1.448, 103.798], [1.46, 103.815], [1.468, 103.835], [1.45, 103.86], [1.425, 103.878], [1.418, 103.9], [1.406, 103.925], [1.395, 103.95], [1.392, 103.98], [1.388, 104.005], [1.365, 104.03], [1.335, 104.01], [1.315, 103.975], [1.302, 103.94], [1.296, 103.91], [1.288, 103.885], [1.274, 103.87], [1.266, 103.852], [1.262, 103.835], [1.27, 103.81], [1.282, 103.78], [1.295, 103.755], [1.3, 103.725], [1.295, 103.7], [1.288, 103.67], [1.29, 103.63]];
  const JOHOR = [[1.43, 103.5], [1.455, 103.68], [1.47, 103.74], [1.466, 103.78], [1.462, 103.8], [1.478, 103.83], [1.477, 103.86], [1.458, 103.9], [1.442, 103.95], [1.432, 104.0], [1.425, 104.1], [1.7, 104.1], [1.7, 103.5]];
  const ISLANDS = [
    [[1.285, 103.67], [1.28, 103.705], [1.265, 103.72], [1.252, 103.7], [1.248, 103.67], [1.26, 103.655], [1.278, 103.655]],
    [[1.258, 103.805], [1.256, 103.835], [1.247, 103.842], [1.24, 103.83], [1.244, 103.81]],
    [[1.418, 103.93], [1.42, 103.97], [1.405, 103.99], [1.398, 103.96], [1.405, 103.935]],
  ];
  const PARKS = [
    [[1.345, 103.79], [1.365, 103.78], [1.39, 103.785], [1.4, 103.81], [1.385, 103.83], [1.36, 103.83], [1.345, 103.815]],
    [[1.36, 103.665], [1.39, 103.67], [1.41, 103.7], [1.395, 103.725], [1.37, 103.715]],
    [[1.312, 103.812], [1.318, 103.818], [1.311, 103.82], [1.306, 103.815]],
    [[1.303, 103.93], [1.309, 103.955], [1.305, 103.958], [1.299, 103.932]],
    [[1.282, 103.862], [1.286, 103.868], [1.281, 103.871], [1.278, 103.865]],
    [[1.375, 103.94], [1.382, 103.955], [1.376, 103.96], [1.37, 103.945]],
    [[1.33, 103.735], [1.338, 103.742], [1.332, 103.748], [1.326, 103.74]],
  ];
  const WATER = [
    [[1.343, 103.822], [1.35, 103.826], [1.346, 103.833], [1.34, 103.828]],
    [[1.392, 103.8], [1.402, 103.81], [1.397, 103.82], [1.388, 103.81]],
    [[1.425, 103.725], [1.435, 103.735], [1.428, 103.745], [1.42, 103.735]],
    [[1.29, 103.856], [1.292, 103.864], [1.286, 103.87], [1.279, 103.866], [1.281, 103.858]],
  ];
  const XWAYS = {
    PIE: [[1.333, 103.65], [1.34, 103.7], [1.338, 103.74], [1.34, 103.77], [1.336, 103.795], [1.332, 103.82], [1.332, 103.845], [1.334, 103.865], [1.336, 103.885], [1.338, 103.91], [1.346, 103.94], [1.352, 103.96], [1.36, 103.985]],
    AYE: [[1.315, 103.64], [1.313, 103.68], [1.308, 103.72], [1.307, 103.75], [1.301, 103.775], [1.293, 103.795], [1.282, 103.815], [1.274, 103.833], [1.275, 103.85], [1.278, 103.862]],
    CTE: [[1.418, 103.83], [1.395, 103.845], [1.37, 103.853], [1.35, 103.856], [1.333, 103.86], [1.315, 103.85], [1.3, 103.846], [1.29, 103.843]],
    ECP: [[1.29, 103.862], [1.295, 103.88], [1.3, 103.905], [1.308, 103.93], [1.32, 103.96], [1.34, 103.985], [1.355, 103.99]],
    BKE: [[1.438, 103.79], [1.41, 103.78], [1.38, 103.775], [1.35, 103.775], [1.338, 103.772]],
    SLE: [[1.43, 103.795], [1.425, 103.815], [1.418, 103.83], [1.408, 103.855], [1.4, 103.87]],
    TPE: [[1.4, 103.87], [1.395, 103.9], [1.385, 103.93], [1.37, 103.955], [1.36, 103.965]],
    KPE: [[1.32, 103.89], [1.34, 103.89], [1.36, 103.895], [1.385, 103.895], [1.4, 103.892]],
    KJE: [[1.38, 103.775], [1.37, 103.75], [1.35, 103.72], [1.34, 103.705]],
    MCE: [[1.278, 103.862], [1.272, 103.85], [1.27, 103.838]],
  };
  const AREA_LABELS = [
    ['WOODLANDS', 'Woodlands'], ['YISHUN', 'Yishun'], ['ANG MO KIO', 'Ang Mo Kio'], ['SENGKANG', 'Sengkang'], ['PUNGGOL', 'Punggol'], ['TAMPINES', 'Tampines'], ['CHANGI', 'Changi Airport'],
    ['BEDOK', 'Bedok'], ['PAYA LEBAR', 'Paya Lebar'], ['TAI SENG', 'Tai Seng'], ['TOA PAYOH', 'Toa Payoh'], ['BISHAN', 'Bishan'], ['ORCHARD', 'Orchard'], ['CBD', 'Raffles Place'],
    ['TANJONG PAGAR', 'Tanjong Pagar'], ['BUKIT TIMAH', 'Bukit Timah'], ['CLEMENTI', 'Clementi'], ['JURONG EAST', 'Jurong East'], ['JURONG WEST', 'Jurong West'], ['TUAS', 'Tuas'],
    ['PASIR PANJANG', 'Pasir Panjang'], ['UBI', 'Ubi'], ['KALLANG', 'Kallang'], ['GEYLANG', 'Geylang'], ['CHOA CHU KANG', 'Choa Chu Kang'], ['SEMBAWANG', 'Sembawang'], ['BUGIS', 'Bugis'],
    ['HOUGANG', 'Hougang'], ['SERANGOON', 'Serangoon'], ['QUEENSTOWN', 'Queenstown'], ['NOVENA', 'Novena'], ['PASIR RIS', 'Pasir Ris'], ['MARINE PARADE', 'Marine Parade'], ['BUKIT BATOK', 'Bukit Batok'],
  ];
  const MAJOR = ['WOODLANDS', 'ANG MO KIO', 'TAMPINES', 'CHANGI', 'JURONG EAST', 'TUAS', 'CBD', 'PUNGGOL', 'BEDOK', 'BUKIT TIMAH', 'YISHUN', 'TAI SENG'];

  const hav = (a, b) => { const R = 6371, dLat = ((b[0] - a[0]) * Math.PI) / 180, dLon = ((b[1] - a[1]) * Math.PI) / 180; const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const pt = (name) => { if (Array.isArray(name)) return name; const p = PLACES[name]; if (!p) { console.warn('[EM] unknown place', name); return PLACES['Tai Seng']; } return p; };
  const elbow = (a, b) => { const m = (a[1] + b[1]) / 2; return [a, [a[0] + (b[0] - a[0]) * 0.15, m], [b[0] - (b[0] - a[0]) * 0.15, m], b]; };
  EM.geo = {
    places: PLACES, proj, pt,
    AREAS: null, ZONES: null, zoneOf: null, address: null,
    dist: (a, b) => hav(pt(a), pt(b)),
    /* road distance along stops (×1.75 road factor tuned so the golden route reads 14.2 km) */
    roadKm: (stops) => { let d = 0; for (let i = 1; i < stops.length; i++) d += hav(pt(stops[i - 1]), pt(stops[i])) * 1.75; return Math.round(d * 10) / 10; },
    route: (stops) => { const P = stops.map(pt); let out = [P[0]]; for (let i = 1; i < P.length; i++) out = out.concat(elbow(P[i - 1], P[i]).slice(1)); return out; },
    isCBD: (p) => { const q = pt(p); return q[0] > 1.268 && q[0] < 1.302 && q[1] > 103.838 && q[1] < 103.866; },
    near: (p, kmRadius, r) => { const q = pt(p); const a = r.next() * Math.PI * 2, d = (kmRadius * r.next()) / 111; return [q[0] + Math.sin(a) * d, q[1] + Math.cos(a) * d]; },
    lerp: (pts, t) => { const P = pts.map(pt); const seg = []; let tot = 0; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); tot += d; } let x = EM.clamp(t, 0, 1) * tot; for (let i = 1; i < P.length; i++) { if (x <= seg[i - 1] || i === P.length - 1) { const f = seg[i - 1] ? Math.min(1, x / seg[i - 1]) : 0; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]; } x -= seg[i - 1]; } return P[P.length - 1]; },
    /* The golden route EM-482913: Central Kitchen → Raffles Place → Tanjong Pagar, following PIE/CTE */
    GOLDEN: [[1.3355, 103.888], [1.3352, 103.8835], [1.3345, 103.875], [1.334, 103.865], [1.333, 103.86], [1.322, 103.8555], [1.31, 103.849], [1.3, 103.846], [1.292, 103.8505], [1.2875, 103.8525], [1.284, 103.8515], [1.2815, 103.8495], [1.279, 103.8478], [1.2765, 103.8455]],
    GOLDEN_STOP1: 10,
  };

  /* ---------- Singapore addresses & zones for sample data ---------- */
  const STREETS = {
    'Tai Seng': [['Tai Seng Street', '5397'], ['Tai Seng Avenue', '5349']], 'Ubi': [['Ubi Avenue 1', '4089'], ['Ubi Crescent', '4085']], 'Paya Lebar': [['Paya Lebar Road', '4091']],
    'Raffles Place': [['Battery Road', '0499'], ['Raffles Place', '0486']], 'Tanjong Pagar': [['Wallich Street', '0788'], ['Tanjong Pagar Road', '0886']], 'Jurong Port': [['Jurong Port Road', '6191']],
    'Jurong East': [['Jurong Gateway Road', '6081']], 'Tuas': [['Tuas Avenue 2', '6394'], ['Tuas South Link', '6370']], 'Changi Business Park': [['Changi Business Park Central 1', '4869']],
    'Loyang': [['Loyang Way', '5086']], 'Woodlands': [['Woodlands Loop', '7387']], 'Ang Mo Kio': [['Ang Mo Kio Industrial Park 2', '5695']], 'Tampines': [['Tampines Street 92', '5288']],
    'Bedok': [['Bedok North Avenue 4', '4895']], 'Orchard': [['Orchard Road', '2388']], 'Bukit Merah': [['Bukit Merah Central', '1500']], 'Toa Payoh': [['Lorong 8 Toa Payoh', '3192']],
    'Kallang': [['Kallang Way', '3491']], 'Sengkang': [['Sengkang Square', '5455']], 'Punggol': [['Punggol Field', '8285']], 'Clementi': [['Clementi Avenue 3', '1291']],
    'Pioneer': [['Pioneer Road North', '6283']], 'Kaki Bukit': [['Kaki Bukit Avenue 1', '4170']], 'Defu': [['Defu Lane 10', '5392']], 'Senoko': [['Senoko Drive', '7584']],
    'Alexandra': [['Alexandra Road', '1199']], 'Bugis': [['Victoria Street', '1880']], 'Novena': [['Thomson Road', '3075']], 'Serangoon': [['Serangoon Central', '5565']],
    'Hougang': [['Hougang Street 21', '5307']], 'Pasir Panjang': [['Pasir Panjang Road', '1180']], 'Marina Bay': [['Marina Boulevard', '0189']], 'Admiralty': [['Admiralty Street', '7578']],
    'Toh Guan': [['Toh Guan Road East', '6088']], 'Bishan': [['Bishan Street 22', '5702']], 'Eunos': [['Eunos Avenue 7', '4096']], 'Chinatown': [['South Bridge Road', '0587']],
  };
  const ZONES = {
    North: ['Woodlands', 'Admiralty', 'Senoko', 'Sembawang', 'Yishun', 'Kranji', 'Mandai'],
    'North-East': ['Ang Mo Kio', 'Sengkang', 'Punggol', 'Serangoon', 'Hougang', 'Seletar', 'Defu'],
    East: ['Tai Seng', 'Ubi', 'Paya Lebar', 'Tampines', 'Bedok', 'Changi Business Park', 'Changi Airport', 'Loyang', 'Kaki Bukit', 'Pasir Ris', 'Eunos', 'MacPherson', 'Geylang', 'Marine Parade'],
    Central: ['Raffles Place', 'Tanjong Pagar', 'Orchard', 'Bugis', 'Novena', 'Toa Payoh', 'Kallang', 'Marina Bay', 'Chinatown', 'Lavender', 'Bukit Merah', 'Tiong Bahru', 'Bishan', 'Keppel', 'HarbourFront'],
    West: ['Jurong Port', 'Jurong East', 'Tuas', 'Clementi', 'Pioneer', 'Toh Guan', 'Alexandra', 'Pasir Panjang', 'Ayer Rajah', 'Queenstown', 'Bukit Batok', 'Choa Chu Kang', 'Boon Lay', 'Jurong West', 'Bukit Timah', 'Bukit Panjang'],
  };
  const AREAS = Object.keys(STREETS);
  const zoneOf = (area) => Object.keys(ZONES).find((z) => ZONES[z].includes(area)) || 'Central';
  const address = (area, r) => { const s = (STREETS[area] || STREETS['Ubi'])[r.int(0, (STREETS[area] || STREETS['Ubi']).length - 1)]; return `${r.int(1, 88)} ${s[0]}, #${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 48)).padStart(2, '0')}, Singapore ${s[1]}${String(r.int(10, 99))}`; };
  Object.assign(EM.geo, { AREAS, ZONES, zoneOf, address });

  /* ---------- path helpers ---------- */
  function smooth(P, closed) {
    const n = P.length; if (n < 3) return 'M' + P.map((p) => p.join(',')).join('L');
    const g = (i) => P[closed ? (i + n) % n : EM.clamp(i, 0, n - 1)];
    let d = 'M' + P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), t = 0.5 / 3;
      const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
      const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
      d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + (closed ? 'Z' : '');
  }
  const poly = (P) => 'M' + P.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
  function rounded(P, r = 6) {
    if (P.length < 3) return poly(P);
    let d = 'M' + P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1);
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const rr = Math.min(r, d1 / 2, d2 / 2);
      const p1 = [b[0] - ((b[0] - a[0]) / (d1 || 1)) * rr, b[1] - ((b[1] - a[1]) / (d1 || 1)) * rr];
      const p2 = [b[0] + ((c[0] - b[0]) / (d2 || 1)) * rr, b[1] + ((c[1] - b[1]) / (d2 || 1)) * rr];
      d += `L${p1[0].toFixed(1)},${p1[1].toFixed(1)}Q${b[0].toFixed(1)},${b[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    const z = P[P.length - 1]; return d + 'L' + z[0].toFixed(1) + ',' + z[1].toFixed(1);
  }
  function splitAt(P, t) {
    const seg = []; let tot = 0;
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); tot += d; }
    let x = EM.clamp(t, 0, 1) * tot; const done = [P[0]];
    for (let i = 1; i < P.length; i++) {
      if (x <= seg[i - 1]) { const f = seg[i - 1] ? x / seg[i - 1] : 0; const m = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]; done.push(m); return { done, rest: [m].concat(P.slice(i)), at: m, ang: Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) }; }
      x -= seg[i - 1]; done.push(P[i]);
    }
    const n = P.length; return { done: P, rest: [P[n - 1]], at: P[n - 1], ang: n > 1 ? Math.atan2(P[n - 1][1] - P[n - 2][1], P[n - 1][0] - P[n - 2][0]) : 0 };
  }

  /* ---------- static base layers (computed once) ---------- */
  const BASE = (() => {
    const land = smooth(COAST.map(proj), true);
    const johor = smooth(JOHOR.map(proj), true);
    const islands = ISLANDS.map((I) => smooth(I.map(proj), true));
    const parks = PARKS.map((I) => smooth(I.map(proj), true));
    const water = WATER.map((I) => smooth(I.map(proj), true));
    const xw = Object.entries(XWAYS).map(([k, P]) => { const Q = P.map(proj); return { k, d: smooth(Q, false), mid: Q[Math.floor(Q.length / 2)] }; });
    const r = EM.rng(42); const minor = [], arterial = [];
    const step = 11;
    for (let y = 40, i = 0; y < 400; y += step + r.int(-2, 3), i++) {
      let d = '', x = 0, yy = y; d = `M-10,${yy}`; while (x < 960) { x += r.int(18, 34); yy += r.float(-2.2, 2.2); d += `L${x},${yy.toFixed(1)}`; }
      (i % 4 === 0 ? arterial : minor).push(d);
    }
    for (let x = 10, i = 0; x < 950; x += step + r.int(-2, 3), i++) {
      let d = '', y = 0, xx = x; d = `M${xx},-10`; while (y < 420) { y += r.int(18, 34); xx += r.float(-2.2, 2.2); d += `L${xx.toFixed(1)},${y}`; }
      (i % 4 === 0 ? arterial : minor).push(d);
    }
    for (let i = 0; i < 26; i++) { const a = [r.int(40, 900), r.int(60, 380)]; const ang = r.next() * Math.PI; const L = r.int(30, 90); minor.push(`M${a[0]},${a[1]}L${(a[0] + Math.cos(ang) * L).toFixed(1)},${(a[1] + Math.sin(ang) * L).toFixed(1)}`); }
    return { land, johor, islands, parks, water, xw, minor: minor.join(' '), arterial: arterial.join(' '), labels: AREA_LABELS.map(([t, p]) => ({ t, at: proj(PLACES[p]), major: MAJOR.includes(t) })) };
  })();
  const TRUCK = (window.lucide && window.lucide.icons && window.lucide.icons.Truck && window.lucide.icons.Truck[2]) || [];
  const BIKE = (window.lucide && window.lucide.icons && window.lucide.icons.Bike && window.lucide.icons.Bike[2]) || TRUCK;
  const iconKids = (kids) => kids.map(([t, a], i) => h(t, Object.assign({ key: i }, a)));

  /* ---------- the component ---------- */
  EM.Map = function Map(props) {
    const { height = '100%', fit = 'island', pad = 40, routes = [], pins = [], zones = [], interactive, labels = true, style, class: cls, onMapClick, legend, children, minSpanKm = 1.2 } = props;
    const ref = useRef();
    const size = EM.useSize(ref);
    const W = size.w || 390, H = size.h || 420;
    const uid = useMemo(() => EM.uid('mp'), []);
    const [view, setView] = useState(null);
    const drag = useRef(null);
    const fitKey = JSON.stringify(fit) + '|' + W + 'x' + H + '|' + JSON.stringify(pad);
    useEffect(() => { setView(null); }, [fitKey]);

    const padObj = typeof pad === 'number' ? { t: pad, r: pad, b: pad, l: pad } : Object.assign({ t: 40, r: 40, b: 40, l: 40 }, pad);
    let pts;
    if (fit === 'island') pts = [[1.45, 103.62], [1.25, 104.01]];
    else if (fit && fit.center) { const c = EM.geo.pt(fit.center); const d = (fit.km || 3) / 111 / 2; pts = [[c[0] - d, c[1] - d], [c[0] + d, c[1] + d]]; }
    else pts = (fit || []).map(EM.geo.pt);
    if (!pts.length) pts = [[1.45, 103.62], [1.25, 104.01]];
    const PP = pts.map(proj);
    let x0 = Math.min(...PP.map((p) => p[0])), x1 = Math.max(...PP.map((p) => p[0])), y0 = Math.min(...PP.map((p) => p[1])), y1 = Math.max(...PP.map((p) => p[1]));
    const minSpan = (minSpanKm / 111) * S;
    if (x1 - x0 < minSpan) { const c = (x0 + x1) / 2; x0 = c - minSpan / 2; x1 = c + minSpan / 2; }
    if (y1 - y0 < minSpan) { const c = (y0 + y1) / 2; y0 = c - minSpan / 2; y1 = c + minSpan / 2; }
    const iw = Math.max(40, W - padObj.l - padObj.r), ih = Math.max(40, H - padObj.t - padObj.b);
    const k0 = Math.max((x1 - x0) / iw, (y1 - y0) / ih);
    const cx0 = (x0 + x1) / 2 - ((padObj.l - padObj.r) / 2) * k0, cy0 = (y0 + y1) / 2 - ((padObj.t - padObj.b) / 2) * k0;
    const v = view || { cx: cx0, cy: cy0, k: k0 };
    const k = v.k;
    const vb = [v.cx - (W * k) / 2, v.cy - (H * k) / 2, W * k, H * k];

    const zoom = (f) => setView({ cx: v.cx, cy: v.cy, k: EM.clamp(k * f, 0.05, 3) });
    const onDown = (e) => { if (!interactive || e.target.closest('.pin-hit')) return; drag.current = { x: e.clientX, y: e.clientY, cx: v.cx, cy: v.cy, moved: false }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
    const onMove = (e) => {
      const d = drag.current; if (!d) return;
      const rect = ref.current.getBoundingClientRect(); const sc = rect.width / W;
      const dx = (e.clientX - d.x) / sc, dy = (e.clientY - d.y) / sc;
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
      setView({ cx: d.cx - dx * k, cy: d.cy - dy * k, k });
    };
    const onUp = () => { drag.current = null; };
    const onWheel = (e) => { if (!interactive) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15); };
    useEffect(() => { const el = ref.current; if (!el || !interactive) return; el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); });

    const showMinor = k < 0.55, showArterial = k < 1.1, fs = 11 * k;
    const ns = { 'vector-effect': 'non-scaling-stroke' };
    const sc = (x) => x * k;

    const zoneEls = zones.map((z, i) => {
      const lvl = z.level || 'busy'; const col = z.color || '#EB2127';
      const fo = z.fillOpacity != null ? z.fillOpacity : lvl === 'high' ? 0.22 : lvl === 'busy' ? 0.12 : 0.06;
      let shape;
      if (z.pts) shape = h('path', Object.assign({ d: smooth(z.pts.map(EM.geo.pt).map(proj), true), fill: col, 'fill-opacity': fo, stroke: col, 'stroke-opacity': 0.55, 'stroke-width': 2, 'stroke-dasharray': z.dashed || lvl !== 'high' ? '6 5' : null }, ns));
      else { const c = proj(EM.geo.pt(z.center)); shape = h('circle', Object.assign({ cx: c[0], cy: c[1], r: ((z.km || 1.5) / 111) * S, fill: col, 'fill-opacity': fo, stroke: col, 'stroke-opacity': 0.5, 'stroke-width': 2, 'stroke-dasharray': z.dashed || lvl !== 'high' ? '6 5' : null }, ns)); }
      const lc = z.pts ? (() => { const Q = z.pts.map(EM.geo.pt).map(proj); return [EM.sum(Q, (q) => q[0]) / Q.length, EM.sum(Q, (q) => q[1]) / Q.length]; })() : proj(EM.geo.pt(z.center));
      return html`<g key=${'z' + i} class=${z.onClick ? 'pin-hit' : ''} onClick=${z.onClick} style=${z.onClick ? 'cursor:pointer' : ''}>${shape}
        ${z.label && html`<text x=${lc[0]} y=${lc[1] - (z.sub ? fs * 0.3 : -fs * 0.35)} text-anchor="middle" font-size=${fs * 1.05} font-weight="700" fill=${lvl === 'high' ? '#C4181E' : '#212121'} paint-order="stroke" stroke="#fff" stroke-width=${3 * k} stroke-linejoin="round">${z.label}</text>`}
        ${z.sub && html`<text x=${lc[0]} y=${lc[1] + fs * 1.1} text-anchor="middle" font-size=${fs * 0.95} font-weight="600" fill="#616161" paint-order="stroke" stroke="#fff" stroke-width=${3 * k} stroke-linejoin="round">${z.sub}</text>`}
      </g>`;
    });

    const routeEls = routes.map((r, i) => {
      const P = (r.pts || EM.geo.route(r.stops || [])).map(EM.geo.pt).map(proj);
      const col = r.color || '#EB2127'; const w = r.width || 4;
      if (r.progress != null) {
        const sp = splitAt(P, r.progress);
        return html`<g key=${'r' + i}>
          <path d=${rounded(sp.rest, 8 * k)} fill="none" stroke="#fff" stroke-width=${w + 4} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".9"/>
          <path d=${rounded(sp.rest, 8 * k)} fill="none" stroke=${col} stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray=${r.dashed ? '1 8' : null}/>
          <path d=${rounded(sp.done, 8 * k)} fill="none" stroke="#212121" stroke-opacity=".4" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        </g>`;
      }
      return html`<g key=${'r' + i} opacity=${r.opacity || 1}>
        <path d=${rounded(P, 8 * k)} fill="none" stroke="#fff" stroke-width=${w + 4} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".9"/>
        <path d=${rounded(P, 8 * k)} fill="none" stroke=${col} stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray=${r.dashed ? '2 9' : null}/>
      </g>`;
    });

    const pinEls = pins.map((p, i) => {
      let at = p.at;
      if (p.on) { const r = routes[p.on.route || 0]; const P = (r.pts || EM.geo.route(r.stops || [])).map(EM.geo.pt); at = EM.geo.lerp(P, p.on.t != null ? p.on.t : r.progress || 0); }
      const c = proj(EM.geo.pt(at));
      const t = p.type || 'dot';
      let g;
      if (t === 'pickup') g = html`<circle r="10" fill="#212121" stroke="#fff" stroke-width="2.5"/><circle r="3.6" fill="#fff"/>`;
      else if (t === 'drop') g = html`<path d="M0,0 C-4,-8 -12,-12 -12,-21 a12,12 0 1 1 24,0 C12,-12 4,-8 0,0Z" fill=${p.done ? '#212121' : p.color || '#EB2127'} stroke="#fff" stroke-width="2"/><text y="-17" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="Inter,sans-serif">${p.n != null ? p.n : ''}</text>`;
      else if (t === 'rider') {
        const kids = p.icon === 'bike' ? BIKE : TRUCK;
        g = html`${p.pulse !== false && html`<circle r="18" fill="#EB2127" opacity=".18"><animate attributeName="r" values="18;34;18" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values=".25;0;.25" dur="2.4s" repeatCount="indefinite"/></circle>`}
          <circle r="18" fill="#fff" stroke=${p.color || '#EB2127'} stroke-width="3" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.3))"/>
          <g transform="translate(-9,-9) scale(.75)" fill="none" stroke="#212121" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${iconKids(kids)}</g>`;
      } else if (t === 'alert') g = html`<circle r="9" fill="#C4181E" opacity=".25"><animate attributeName="r" values="9;22;9" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values=".35;0;.35" dur="1.6s" repeatCount="indefinite"/></circle><circle r="8" fill="#C4181E" stroke="#fff" stroke-width="2.5"/><text y="3.5" text-anchor="middle" font-size="10" font-weight="800" fill="#fff" font-family="Inter,sans-serif">!</text>`;
      else if (t === 'home') g = html`<circle r="12" fill="#fff" stroke="#212121" stroke-width="2.5"/><circle r="5" fill="#212121"/>`;
      else g = html`<circle r=${p.r || 5.5} fill=${p.color || '#1D5FD1'} stroke="#fff" stroke-width="2"/>`;
      const sel = p.selected ? html`<circle r=${t === 'rider' ? 26 : 16} fill="none" stroke="#212121" stroke-width="2.5" stroke-dasharray="4 3"/>` : null;
      const lw = p.label ? Math.max(String(p.label).length, String(p.sub || '').length * 0.86) * 6.6 + 18 : 0;
      const ly = t === 'drop' ? -46 : t === 'rider' ? -32 : -22;
      const lab = p.label ? html`<g transform=${`translate(0,${ly})`}>
          <rect x=${-lw / 2} y=${p.sub ? -30 : -20} width=${lw} height=${p.sub ? 36 : 24} rx="8" fill=${p.dark ? '#212121' : '#fff'} style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.22))"/>
          <text y=${p.sub ? -14 : -4} text-anchor="middle" font-size="12" font-weight="700" fill=${p.dark ? '#fff' : '#212121'} font-family="Inter,sans-serif">${p.label}</text>
          ${p.sub && html`<text y="0" text-anchor="middle" font-size="10.5" font-weight="500" fill=${p.dark ? 'rgba(255,255,255,.75)' : '#616161'} font-family="Inter,sans-serif">${p.sub}</text>`}
        </g>` : null;
      const anim = p.animate !== false && t === 'rider';
      return html`<g key=${p.id || 'p' + i} class=${p.onClick ? 'pin-hit' : ''} style=${`transform:translate(${c[0]}px,${c[1]}px);${anim ? 'transition:transform 1.1s linear;' : ''}${p.onClick ? 'cursor:pointer' : ''}`}
          onClick=${p.onClick ? (e) => { e.stopPropagation(); p.onClick(p); } : null} role=${p.onClick ? 'button' : null} aria-label=${p.onClick ? p.aria || p.label || 'Map marker' : null} tabindex=${p.onClick ? 0 : null}>
        <g transform=${`scale(${k})`}>${sel}${g}${lab}</g></g>`;
    });

    return html`<div ref=${ref} class=${EM.cx('map', interactive && 'grab', cls)} style=${`height:${typeof height === 'number' ? height + 'px' : height};${style || ''}`}
        onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp} onClick=${(e) => { if (onMapClick && !(drag.current && drag.current.moved)) onMapClick(e); }}>
      <svg viewBox=${vb.map((n) => n.toFixed(2)).join(' ')} preserveAspectRatio="xMidYMid meet" role="img" aria-label=${props.ariaLabel || 'Map'}>
        <defs><clipPath id=${uid + 'c'}><path d=${BASE.land}/>${BASE.islands.map((d) => html`<path d=${d}/>`)}</clipPath></defs>
        <rect x="-600" y="-600" width="2200" height="1800" fill="#D6E6F5"/>
        <path d=${BASE.johor} fill="#E6E8EA"/>
        <text x="420" y="${(LAT0 - 1.505) * S}" text-anchor="middle" font-size=${fs * 1.1} font-weight="700" fill="#A0A7B0" letter-spacing="2" font-family="Inter,sans-serif">JOHOR BAHRU · MALAYSIA</text>
        <path d=${BASE.land} fill="#EEF0F2"/>
        ${BASE.islands.map((d, i) => html`<path key=${'i' + i} d=${d} fill="#EEF0F2"/>`)}
        ${BASE.parks.map((d, i) => html`<path key=${'pk' + i} d=${d} fill="#DCEEDB"/>`)}
        ${BASE.water.map((d, i) => html`<path key=${'w' + i} d=${d} fill="#D6E6F5"/>`)}
        <g clip-path=${`url(#${uid}c)`} fill="none" stroke-linecap="round">
          ${showMinor && html`<path d=${BASE.minor} stroke="#DADDE1" stroke-width="4" vector-effect="non-scaling-stroke"/><path d=${BASE.minor} stroke="#fff" stroke-width="2.4" vector-effect="non-scaling-stroke"/>`}
          ${showArterial && html`<path d=${BASE.arterial} stroke="#DADDE1" stroke-width=${showMinor ? 6 : 3} vector-effect="non-scaling-stroke"/><path d=${BASE.arterial} stroke="#fff" stroke-width=${showMinor ? 4 : 1.8} vector-effect="non-scaling-stroke"/>`}
        </g>
        <g fill="none" stroke-linecap="round" stroke-linejoin="round">
          ${BASE.xw.map((x) => html`<path key=${'xc' + x.k} d=${x.d} stroke="#CFD3D8" stroke-width=${k < 1.1 ? 9 : 5} vector-effect="non-scaling-stroke"/>`)}
          ${BASE.xw.map((x) => html`<path key=${'xw' + x.k} d=${x.d} stroke="#fff" stroke-width=${k < 1.1 ? 6 : 3} vector-effect="non-scaling-stroke"/>`)}
        </g>
        ${labels && k < 0.9 && BASE.xw.map((x) => html`<g key=${'xl' + x.k} transform=${`translate(${x.mid[0]},${x.mid[1]}) scale(${k})`}><rect x="-14" y="-8" width="28" height="16" rx="4" fill="#fff" stroke="#CFD3D8"/><text y="4" text-anchor="middle" font-size="9.5" font-weight="700" fill="#616161" font-family="Inter,sans-serif">${x.k}</text></g>`)}
        ${labels && BASE.labels.filter((l) => k < 0.7 || l.major).map((l) => html`<text key=${l.t} x=${l.at[0]} y=${l.at[1]} text-anchor="middle" font-size=${fs * (k < 0.7 ? 0.95 : 1)} font-weight="700" letter-spacing=${0.6 * k} fill="#9AA1AA" paint-order="stroke" stroke="#EEF0F2" stroke-width=${3 * k} font-family="Inter,sans-serif">${l.t}</text>`)}
        ${zoneEls}
        ${routeEls}
        ${pinEls}
      </svg>
      ${interactive && html`<div class="map-ctrls"><button type="button" aria-label="Zoom in" onClick=${(e) => { e.stopPropagation(); zoom(1 / 1.4); }}>${EM.icon('plus', 18)}</button><button type="button" aria-label="Zoom out" onClick=${(e) => { e.stopPropagation(); zoom(1.4); }}>${EM.icon('minus', 18)}</button><button type="button" aria-label="Reset view" onClick=${(e) => { e.stopPropagation(); setView(null); }}>${EM.icon('locate-fixed', 18)}</button></div>`}
      ${legend && html`<div class="map-legend">${legend}</div>`}
      ${children}
    </div>`;
  };
})();
