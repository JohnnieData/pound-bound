/* Classic Limit — Height → Max Weight
   Units toggle: Metric (cm/kg) <-> Imperial (ft/in, lb)
   Author: Johnnie | License: Apache-2.0
*/

const APP_NAME = 'Pound Bound';

// ----- Official anchors (cm → kg)
const CM = Object.freeze([162.6,165.1,167.6,170.2,172.7,175.3,177.8,180.3,182.9,185.4,188.0,190.5,193.0,195.6,198.1,200.7]);
const KG = Object.freeze([ 80.3, 82.6, 84.8, 87.1, 89.4, 92.5, 96.2, 99.3,103.0,106.1,109.8,112.9,116.1,119.3,122.5,125.6]);
const MIN_H_CM = CM[0], MAX_H_CM = CM[CM.length - 1];

const CM_PER_IN = 2.54;
const IN_PER_CM = 1 / CM_PER_IN;
const LB_PER_KG = 2.20462262185;

// Default (authoritative) CBum height
const CBUM_CM = 186.0;
const DEFAULT_METHOD = 'pchip'; // 'pchip' | 'linear'

// App state
let unit = 'metric'; // 'metric' | 'imperial'

// ---------- Interpolation (PCHIP-like) ----------
function bracket(x, xq){
  if (xq <= x[0]) return 0;
  if (xq >= x[x.length - 2]) return x.length - 2;
  let lo = 0, hi = x.length - 1;
  while (lo + 1 < hi){ const mid = (lo + hi) >> 1; if (xq < x[mid]) hi = mid; else lo = mid; }
  return lo;
}
function monotoneHermiteFactory(x, y){
  const n = x.length;
  const h = new Array(n - 1), s = new Array(n - 1);
  for (let i=0;i<n-1;i++){ h[i]=x[i+1]-x[i]; s[i]=(y[i+1]-y[i])/h[i]; }
  const m = new Array(n);
  m[0]=s[0]; m[n-1]=s[n-2];
  for (let i=1;i<n-1;i++){
    if (s[i-1]*s[i] <= 0) m[i]=0;
    else{
      const w1=2*h[i]+h[i-1], w2=h[i]+2*h[i-1], denom=w1*s[i]+w2*s[i-1];
      m[i]=denom===0?0:(w1+w2)*(s[i-1]*s[i])/denom;
    }
  }
  for (let i=0;i<n-1;i++){
    if (s[i]===0){ m[i]=0; m[i+1]=0; }
    else{
      const a=m[i]/s[i], b=m[i+1]/s[i], r=a*a+b*b;
      if (r>9){ const t=3/Math.sqrt(r); m[i]=t*a*s[i]; m[i+1]=t*b*s[i]; }
    }
  }
  return function f(xq){
    if (xq <= x[0]) return y[0];
    if (xq >= x[n-1]) return y[n-1];
    const i = bracket(x, xq);
    const hi = x[i+1]-x[i], t=(xq-x[i])/hi, t2=t*t, t3=t2*t;
    const h00=2*t3-3*t2+1, h10=t3-2*t2+t, h01=-2*t3+3*t2, h11=t3-t2;
    return h00*y[i] + h10*hi*m[i] + h01*y[i+1] + h11*hi*m[i+1];
  };
}
function linearFactory(x, y){
  return function f(xq){
    if (xq <= x[0]) return y[0];
    if (xq >= x[x.length - 1]) return y[y.length - 1];
    const i = bracket(x, xq);
    const t = (xq - x[i]) / (x[i+1] - x[i]);
    return y[i] + t * (y[i+1] - y[i]);
  };
}
const fPCHIP = monotoneHermiteFactory(CM, KG);
const fLinear = linearFactory(CM, KG);
const kgAtCm = (cm, method) => (method === 'linear' ? fLinear : fPCHIP)(cm);

// ---------- Units helpers ----------
const cmToIn = (cm) => cm * IN_PER_CM;
const inToCm = (inch) => inch * CM_PER_IN;
const kgToLb = (kg) => kg * LB_PER_KG;

function inchesToFtIn(inches){
  const ft = Math.floor(inches / 12);
  const inch = inches - ft * 12;
  return { ft, inch };
}
function fmtFtIn(inches, decimals = 0){
  const { ft, inch } = inchesToFtIn(inches);
  const s = inch.toFixed(decimals).replace(/\.0+$/,'');
  return `${ft}'${s}"`;
}
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

// ---------- DOM ----------
const elMetricWrap = document.getElementById('metric-wrap');
const elImperialWrap = document.getElementById('imperial-wrap');

const elHeightCm = /** @type {HTMLInputElement} */(document.getElementById('height-cm'));
const elHeightFt = /** @type {HTMLInputElement} */(document.getElementById('height-ft'));
const elHeightIn = /** @type {HTMLInputElement} */(document.getElementById('height-in'));

const elMethod  = /** @type {HTMLSelectElement} */(document.getElementById('method'));
const elRange   = document.getElementById('range');
const elRangeImp= document.getElementById('range-imp');

// RESULT elements (bind exactly once)
const elResult     = document.getElementById('result');
const elResHeight  = document.getElementById('result-height');
const elResWeight  = document.getElementById('result-weight');
const elResUnit    = document.getElementById('result-unit');
const elResMeta    = document.getElementById('result-meta');

const btnCompute= document.getElementById('compute');
const btnCBum   = document.getElementById('cbum');
const btnCopy   = document.getElementById('copy');
const btnDL     = document.getElementById('download');
const btnShare  = document.getElementById('share');
const unitsSwitch   = document.getElementById('units-switch');
const unitsCurrent  = document.getElementById('units-current');


const canvas    = /** @type {HTMLCanvasElement} */(document.getElementById('chart'));

// robust parses
const parseNum = (s) => parseFloat(String(s ?? '').trim().replace(',', '.'));
function readHeightCmDisplay(){ return parseNum(elHeightCm.value); }
function readHeightInDisplay(){
  const ft = parseNum(elHeightFt.value);
  const inch = parseNum(elHeightIn.value);
  if (Number.isNaN(ft) || Number.isNaN(inch)) return NaN;
  return ft * 12 + inch;
}

// ---------- Chart ----------
let chart = null;
function renderChart(h_cm, method){
  const steps = 1000;
  const xs = new Array(steps+1), ys = new Array(steps+1);
  const step = (MAX_H_CM - MIN_H_CM) / steps;

  if (unit === 'metric'){
    for (let i=0;i<=steps;i++){
      const cm = MIN_H_CM + i*step;
      xs[i] = cm;
      ys[i] = kgAtCm(cm, method);
    }
  } else {
    for (let i=0;i<=steps;i++){
      const cm = MIN_H_CM + i*step;
      xs[i] = cmToIn(cm);
      ys[i] = kgToLb(kgAtCm(cm, method));
    }
  }

  const wy = unit === 'metric'
    ? kgAtCm(h_cm, method)
    : kgToLb(kgAtCm(h_cm, method));
  const hx = unit === 'metric' ? h_cm : cmToIn(h_cm);

  const xTitle = unit === 'metric' ? 'Height (cm)' : 'Height (ft\'in")';
  const yTitle = unit === 'metric' ? 'Max Weight (kg)' : 'Max Weight (lb)';

  const data = {
    datasets: [
      { label: method === 'linear' ? 'Continuous limit (Linear)' : 'Continuous limit (Smooth)',
        data: xs.map((x,i)=>({x, y: ys[i]})),
        borderWidth: 2, pointRadius: 0, tension: 0 },
      { label: 'Official anchors',
        type: 'scatter',
        data: CM.map((cm,i)=>({
          x: unit==='metric' ? cm : cmToIn(cm),
          y: unit==='metric' ? KG[i] : kgToLb(KG[i])
        })),
        pointRadius: 4 },
      { label: unit==='metric'
          ? `Height = ${h_cm.toFixed(1)} cm`
          : `Height = ${fmtFtIn(hx,0)}`,
        type: 'scatter',
        data: [{ x: hx, y: wy }],
        pointRadius: 6, borderWidth: 2 }
    ]
  };

  const options = {
    responsive: true, maintainAspectRatio: false,
    scales: {
      x: {
        type: 'linear',
        min: unit==='metric' ? MIN_H_CM : cmToIn(MIN_H_CM),
        max: unit==='metric' ? MAX_H_CM : cmToIn(MAX_H_CM),
        title: { display: true, text: xTitle },
        ticks: unit==='imperial'
          ? { callback: (v)=>fmtFtIn(v,0) }
          : {}
      },
      y: {
        type: 'linear',
        title: { display: true, text: yTitle }
      }
    },
    plugins: { legend: { labels: { boxWidth: 12 } } }
  };

  if (chart) chart.destroy();
  chart = new window.Chart(canvas.getContext('2d'), { type: 'line', data, options });
}

// ---------- UI sync ----------
function updateUnitsUI(){
  if (unit === 'metric'){
    elMetricWrap.classList.remove('hidden');
    elImperialWrap.classList.add('hidden');

    elHeightCm.min = String(MIN_H_CM);
    elHeightCm.max = String(MAX_H_CM);
    elHeightCm.step = '0.01';

    elRange.textContent = `Valid ${MIN_H_CM.toFixed(2)}–${MAX_H_CM.toFixed(2)} cm`;
    btnCBum.textContent = `CBum (${CBUM_CM.toFixed(1)} cm)`;

    // switch state
    unitsSwitch.setAttribute('aria-checked', 'false');
    unitsCurrent.textContent = 'Metric';
  } else {
    elMetricWrap.classList.add('hidden');
    elImperialWrap.classList.remove('hidden');

    const minIn = cmToIn(MIN_H_CM), maxIn = cmToIn(MAX_H_CM);
    elRangeImp.textContent = `Valid ${fmtFtIn(minIn,0)}–${fmtFtIn(maxIn,0)}`;

    const minFt = Math.floor(minIn/12), maxFt = Math.floor(maxIn/12);
    elHeightFt.min = String(minFt); elHeightFt.max = String(maxFt);
    elHeightIn.min = '0'; elHeightIn.max = '11.99'; elHeightIn.step = '0.01';

    const cbumIn = cmToIn(CBUM_CM);
    btnCBum.textContent = `CBum (${fmtFtIn(cbumIn,0)})`;

    // switch state
    unitsSwitch.setAttribute('aria-checked', 'true');
    unitsCurrent.textContent = 'Imperial';
  }
}

function syncQuery(h_cm, method){
  const p = new URLSearchParams();
  p.set('method', method);
  p.set('units', unit);
  if (unit === 'metric'){
    p.set('cm', h_cm.toFixed(2));
  } else {
    const inches = cmToIn(h_cm);
    const { ft, inch } = inchesToFtIn(inches);
    p.set('ft', String(ft));
    p.set('in', inch.toFixed(2));
  }
  history.replaceState(null, '', `${location.pathname}?${p.toString()}`);
}

function initFromQuery(){
  const p = new URLSearchParams(location.search);
  const qUnits = (p.get('units') || 'metric').toLowerCase();
  unit = (qUnits === 'imperial') ? 'imperial' : 'metric';
  updateUnitsUI();

  const method = (p.get('method') || DEFAULT_METHOD).toLowerCase();
  elMethod.value = (method === 'linear' || method === 'pchip') ? method : DEFAULT_METHOD;

  if (unit === 'metric'){
    const cmStr = p.get('cm');
    if (cmStr){
      const v = parseNum(cmStr);
      elHeightCm.value = Number.isNaN(v) ? CBUM_CM.toFixed(2) : v.toFixed(2);
    } else elHeightCm.value = CBUM_CM.toFixed(2);
  } else {
    const ftStr = p.get('ft'), inStr = p.get('in');
    if (ftStr && inStr){
      const ft = parseNum(ftStr), inch = parseNum(inStr);
      if (!Number.isNaN(ft)) elHeightFt.value = String(ft);
      if (!Number.isNaN(inch)) elHeightIn.value = inch.toFixed(2);
    } else {
      const c = inchesToFtIn(cmToIn(CBUM_CM));
      elHeightFt.value = String(c.ft);
      elHeightIn.value = c.inch.toFixed(2);
    }
  }
}

let lastCopyText = '—';

function update(){
  const method = elMethod.value;

  // 1) Read height -> cm (auto-fallback to CBum if empty)
  let h_cm;
  if (unit === 'metric'){
    const v = readHeightCmDisplay();
    if (Number.isNaN(v)){
      // blank/invalid -> tell user and stop
      elResult.classList.add('error');
      elResHeight.textContent = '—';
      elResWeight.textContent = '—';
      elResUnit.textContent   = 'kg';
      elResMeta.textContent   = '❌ Please enter a number.';
      lastCopyText = elResMeta.textContent;
      return;
    }
    h_cm = v;
  } else {
    const inches = readHeightInDisplay();
    if (Number.isNaN(inches)){
      elResult.classList.add('error');
      elResHeight.textContent = '—';
      elResWeight.textContent = '—';
      elResUnit.textContent   = 'lb';
      elResMeta.textContent   = '❌ Please enter feet and inches.';
      lastCopyText = elResMeta.textContent;
      return;
    }
    h_cm = inToCm(inches);
  }

  // 2) Range check
  if (h_cm < MIN_H_CM || h_cm > MAX_H_CM){
    const minTxt = unit==='metric' ? `${MIN_H_CM.toFixed(2)} cm` : fmtFtIn(cmToIn(MIN_H_CM),0);
    const maxTxt = unit==='metric' ? `${MAX_H_CM.toFixed(2)} cm` : fmtFtIn(cmToIn(MAX_H_CM),0);
    elResult.classList.add('error');
    elResHeight.textContent = '—';
    elResWeight.textContent = '—';
    elResUnit.textContent   = unit==='metric' ? 'kg' : 'lb';
    elResMeta.textContent   = `❌ Height must be between ${minTxt} and ${maxTxt}.`;
    lastCopyText = elResMeta.textContent;
    return;
  }

  // 3) Compute + fill vertical sentence
  const w_kg   = kgAtCm(h_cm, method);
  const w_disp = unit==='metric' ? w_kg : kgToLb(w_kg);
  const w_unit = unit==='metric' ? 'kg' : 'lb';
  const h_txt  = unit==='metric' ? `${h_cm.toFixed(2)} cm` : fmtFtIn(cmToIn(h_cm), 0);
  const tag    = method === 'linear' ? 'LINEAR' : 'SMOOTH';

  elResult.classList.remove('error');
  // “At X … the athlete can weigh Y unit”
  elResHeight.textContent = h_txt;
  elResWeight.textContent = w_disp.toFixed(2);     // change to .toFixed(1) for lb if you prefer
  elResUnit.textContent   = w_unit;
  elResMeta.textContent   = `Model: ${tag}`;

  // 4) Accessibility + side effects
  elResult.setAttribute(
    'aria-label',
    `At ${h_txt}, the athlete can weigh ${w_disp.toFixed(2)} ${w_unit}. Model ${tag}.`
  );
  renderChart(h_cm, method);
  syncQuery(h_cm, method);

  // text used by “Copy result”
  lastCopyText = `At ${h_txt}, the athlete can weigh ${w_disp.toFixed(2)} ${w_unit} [${tag}]`;
}

// ---------- Events ----------
btnCompute.addEventListener('click', update);
elMethod.addEventListener('change', update);
elHeightCm.addEventListener('change', update);
elHeightFt.addEventListener('change', update);
elHeightIn.addEventListener('change', update);

btnCBum.addEventListener('click', () => {
  if (unit === 'metric'){
    elHeightCm.value = CBUM_CM.toFixed(2);
  } else {
    const c = inchesToFtIn(cmToIn(CBUM_CM));
    elHeightFt.value = String(c.ft);
    elHeightIn.value = c.inch.toFixed(2);
  }
  update();
});

btnCopy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(lastCopyText); alert('Result copied to clipboard.'); }
  catch { alert('Could not copy to clipboard.'); }
});

btnDL.addEventListener('click', () => {
  const url = canvas.toDataURL('image/png', 1.0);
  const a = document.createElement('a'); a.href = url; a.download = 'classic_limit.png'; a.click();
});

btnShare.addEventListener('click', async () => {
  const txt = location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: APP_NAME, url: txt });
    } else {
      await navigator.clipboard.writeText(txt);
      alert(`${APP_NAME} link copied.`);
    }
  } catch {}
});

// Toggle units: preserve physical height while switching
unitsSwitch.addEventListener('click', () => {
  // capture current height as cm (regardless of visible inputs)
  let h_cm;
  if (unit === 'metric'){
    const v = readHeightCmDisplay();
    h_cm = Number.isNaN(v) ? CBUM_CM : v;
    unit = 'imperial';
  } else {
    const inches = readHeightInDisplay();
    h_cm = Number.isNaN(inches) ? CBUM_CM : inToCm(inches);
    unit = 'metric';
  }

  updateUnitsUI();

  // put same physical height back into the new inputs
  if (unit === 'metric'){
    elHeightCm.value = clamp(h_cm, MIN_H_CM, MAX_H_CM).toFixed(2);
  } else {
    const c = inchesToFtIn(cmToIn(clamp(h_cm, MIN_H_CM, MAX_H_CM)));
    elHeightFt.value = String(c.ft);
    elHeightIn.value = c.inch.toFixed(2);
  }
  update();
});

// ---------- Boot ----------
(function bootstrap(){
  elMethod.value = DEFAULT_METHOD;
  updateUnitsUI();
  initFromQuery();
  update();
})();
