// FX Live — currency exchange rates
// USD-anchored feeds, tried in order. All three return {rates:{...}} against USD.
// Feeds tried in order. Each must return {rates:{...}} quoted against USD.
const ENDPOINTS = [
  'https://open.er-api.com/v6/latest/USD',   // includes KHR (Cambodian Riel)
  'https://api.frankfurter.app/latest?from=USD',
  'https://api.frankfurter.dev/v1/latest?base=USD'
];
const MAJORS = ['USD','KHR','EUR','GBP','JPY','CHF','CAD','AUD','NZD','CNY','INR','BRL','ZAR','MXN','KRW','SGD','SEK','NOK','DKK','PLN','AED'];
const DEFAULT_FROM = 'USD';
const DEFAULT_TO = 'KHR';
const NAMES = {USD:'US Dollar',KHR:'Cambodian Riel',EUR:'Euro',GBP:'British Pound',JPY:'Japanese Yen',CHF:'Swiss Franc',CAD:'Canadian Dollar',AUD:'Australian Dollar',NZD:'New Zealand Dollar',CNY:'Chinese Yuan',INR:'Indian Rupee',BRL:'Brazilian Real',ZAR:'South African Rand',MXN:'Mexican Peso',KRW:'South Korean Won',SGD:'Singapore Dollar',SEK:'Swedish Krona',NOK:'Norwegian Krone',DKK:'Danish Krone',PLN:'Polish Zloty',AED:'UAE Dirham',TRY:'Turkish Lira',HKD:'Hong Kong Dollar',THB:'Thai Baht',IDR:'Indonesian Rupiah',PHP:'Philippine Peso',ILS:'Israeli Shekel',RON:'Romanian Leu',CZK:'Czech Koruna',HUF:'Hungarian Forint',ARS:'Argentine Peso',CLP:'Chilean Peso',PKR:'Pakistani Rupee',BDT:'Bangladeshi Taka',VND:'Vietnamese Dong',MYR:'Malaysian Ringgit'};

const DEFAULT_BASE = 'KHR';
const state = { base:DEFAULT_BASE, rates:{}, prev:{}, names:{}, watch:[], sort:'code', dir:1, q:'' };

const $ = id => document.getElementById(id);
const fmt = (n, d = 4) => !isFinite(n) ? '—' : n.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:n<1?6:d});

function flag(code){
  const s = code.toUpperCase().replace(/[A-Z]/g, c => String.fromCodePoint(127397 + c.charCodeAt()));
  return /^[A-Z]{2}$/.test(code) ? s : '🏳️';
}
function label(code){ return `${flag(code)} ${code} · ${state.names[code] || NAMES[code] || code}`; }

function setStatus(kind, text){
  $('status-dot').className = 'dot ' + kind;
  $('status-text').textContent = text;
}
let toastTimer;
function toast(msg){
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>t.classList.remove('show'), 2600);
}

async function fetchJSON(url){
  const r = await fetch(url, { headers:{ accept:'application/json' } });
  if(!r.ok) throw new Error(r.status);
  return r.json();
}

async function loadRates(){
  setStatus('loading','Loading rates…');
  let data = null, source = '';
  for (const url of ENDPOINTS){
    try {
      const j = await fetchJSON(url);
      if (j && j.rates && Object.keys(j.rates).length > 5){ data = j.rates; source = j.date || j.result || 'latest'; break; }
    } catch(e){ /* try next */ }
  }
  if (!data){
    // Offline fallback: static reference snapshot so the page still works.
    data = FALLBACK; source = 'offline snapshot';
    setStatus('warn','Offline sample rates');
  } else {
    setStatus('ok','Live');
  }
  state.prev = state.rates;
  state.rates = data;
  state.names = Object.assign({}, NAMES);
  $('updated-at').textContent = source;
  renderAll();
  toast(data === FALLBACK ? 'Showing built-in reference rates.' : 'Rates refreshed.');
}

const FALLBACK = {KHR:4105.0,EUR:0.9231,GBP:0.7864,JPY:156.42,CHF:0.8965,CAD:1.3689,AUD:1.5124,NZD:1.6437,CNY:7.2481,INR:83.512,BRL:5.4276,ZAR:18.0342,MXN:16.918,KRW:1360.55,SGD:1.3452,SEK:10.4872,NOK:11.2035,DKK:6.8842,PLN:4.0187,AED:3.6725,TRY:32.845,HKD:7.8124,THB:36.128,IDR:15784.5,PHP:56.312,ILS:3.7124,RON:4.5712,CZK:23.148,HUF:356.42,ARS:870.5,CLP:945.8,PKR:278.94,BDT:110.2,VND:25280,MYR:4.7128};

function rateOf(base, quote){
  if (base === quote) return 1;
  const rb = state.rates[base], rq = state.rates[quote];
  if (!rb || !rq) return null;
  return rq / rb;
}
function changeOf(pair){
  const [b,q] = pair.split('_');
  const now = rateOf(b,q), was = state.prev[b] && state.prev[q] ? state.prev[q]/state.prev[b] : null;
  if (now == null || was == null || was === 0) return null;
  return ((now - was) / was) * 100;
}

function renderSelects(){
  const codes = ['USD', ...Object.keys(state.rates)].filter((v,i,a)=>a.indexOf(v)===i)
    .sort((a,b)=>a.localeCompare(b));
  const opts = codes.map(c => `<option value="${c}">${label(c)}</option>`).join('');
  ['from-cur','to-cur','base-select'].forEach(id => { $(id).innerHTML = opts; });
  if (!$('from-cur').dataset.touched) $('from-cur').value = DEFAULT_FROM;
  if (!$('to-cur').dataset.touched) $('to-cur').value = state.rates[DEFAULT_TO] ? DEFAULT_TO : 'EUR';
  $('base-select').value = state.rates[state.base] ? state.base : (state.rates[DEFAULT_BASE] ? DEFAULT_BASE : 'USD');
  state.base = $('base-select').value;
}

function convert(){
  const amount = parseFloat($('amount').value) || 0;
  const from = $('from-cur').value, to = $('to-cur').value;
  const r = rateOf(from, to);
  $('result').textContent = r == null ? '—' : `${fmt(amount * r, 2)} ${to}`;
  $('result-rate').textContent = r == null ? 'Rate unavailable' : `1 ${from} = ${fmt(r)} ${to}`;
  $('rate-badge').textContent = r == null ? '—' : `${from}/${to} ${fmt(r)}`;
}

function renderPairs(){
  const pairs = ['EUR_USD','GBP_USD','USD_JPY','USD_CHF','AUD_USD','USD_CAD','USD_CNY','USD_MXN']
    .filter(p => rateOf(...p.split('_')) != null);
  $('pairs-strip').innerHTML = pairs.map(p => {
    const [b,q] = p.split('_');
    const ch = changeOf(p);
    const cls = ch == null ? '' : ch >= 0 ? 'up' : 'down';
    return `<div class="chip">
      <span class="chip-name">${flag(b)}${flag(q)} ${b}/${q}</span>
      <strong class="chip-rate">${fmt(rateOf(b,q))}</strong>
      <span class="chip-chg ${cls}">${ch == null ? '·' : (ch>=0?'▲ ':'▼ ') + Math.abs(ch).toFixed(2) + '%'}</span>
    </div>`;
  }).join('');
}

function rowHTML(code, base){
  const r = rateOf(base, code);
  if (r == null) return '';
  const inv = rateOf(code, base);
  const key = `${base}_${code}`;
  const ch = changeOf(key);
  const cls = ch == null ? '' : ch >= 0 ? 'up' : 'down';
  const watched = state.watch.includes(key);
  return `<tr>
    <td><span class="flag">${flag(code)}</span><span class="code">${code}</span> <span class="cur-name">${state.names[code] || NAMES[code] || code}</span></td>
    <td class="num">${fmt(r)}</td>
    <td class="num ${cls}">${ch == null ? '—' : (ch>=0?'+':'') + ch.toFixed(2) + '%'}</td>
    <td class="num rev">${fmt(inv)}</td>
    <td class="star-col"><button class="star ${watched?'on':''}" data-key="${key}" type="button" aria-label="Toggle watchlist">${watched?'★':'☆'}</button></td>
  </tr>`;
}

function renderRates(){
  const base = state.base;
  $('base-label').textContent = base;
  let codes = Object.keys(state.rates).concat([base]).filter((v,i,a)=>a.indexOf(v)===i);
  if (state.q){
    const q = state.q.toLowerCase();
    codes = codes.filter(c => c.toLowerCase().includes(q) || (state.names[c]||NAMES[c]||'').toLowerCase().includes(q));
  }
  codes.sort((a,b)=>{
    if (state.sort === 'rate') return (rateOf(base,a)-rateOf(base,b)) * state.dir;
    if (state.sort === 'change') return ((changeOf(`${base}_${a}`)||0)-(changeOf(`${base}_${b}`)||0)) * state.dir;
    return a.localeCompare(b) * state.dir;
  });
  const html = codes.map(c => rowHTML(c, base)).join('');
  $('rates-body').innerHTML = html;
  $('rates-empty').hidden = html.length > 0;
}

function renderWatch(){
  const rows = state.watch.filter(k => rateOf(...k.split('_')) != null).map(k => {
    const [b,q] = k.split('_');
    const ch = changeOf(k);
    return `<tr>
      <td><span class="flag">${flag(b)}${flag(q)}</span><span class="code">${b}/${q}</span></td>
      <td class="num">${fmt(rateOf(b,q))}</td>
      <td class="num ${ch==null?'':ch>=0?'up':'down'}">${ch==null?'—':(ch>=0?'+':'')+ch.toFixed(2)+'%'}</td>
      <td class="num rev">1 ${b} = ${fmt(rateOf(b,q))} ${q}</td>
    </tr>`;
  }).join('');
  $('watch-body').innerHTML = rows;
  $('watch-empty').hidden = rows.length > 0;
}

function renderQuick(){
  const r = rateOf(DEFAULT_FROM, DEFAULT_TO);
  $('quick-ref').innerHTML = [1,5,10,50,100,500].map(a =>
    `<div class="qc"><span>${DEFAULT_FROM} ${a.toLocaleString()}</span><strong>${r == null ? '—' : fmt(a * r, 2)} ${DEFAULT_TO}</strong></div>`
  ).join('');
}

function renderAll(){
  renderSelects(); convert(); renderPairs(); renderRates(); renderWatch(); renderQuick();
}

function wire(){
  $('refresh-btn').addEventListener('click', loadRates);
  ['amount','from-cur','to-cur'].forEach(id => $(id).addEventListener('input', convert));
  $('swap-btn').addEventListener('click', () => {
    const f = $('from-cur'); const t = $('to-cur');
    [f.value, t.value] = [t.value, f.value];
    convert(); toast('Currencies swapped.');
  });
  $('base-select').addEventListener('change', e => { state.base = e.target.value; renderRates(); });
  $('search').addEventListener('input', e => { state.q = e.target.value.trim(); renderRates(); });
  document.querySelectorAll('.sortable').forEach(th => th.addEventListener('click', () => {
    const key = th.dataset.sort;
    state.dir = state.sort === key ? -state.dir : 1;
    state.sort = key;
    document.querySelectorAll('.arrow').forEach(a => a.textContent = '');
    th.querySelector('.arrow').textContent = state.dir === 1 ? '▾' : '▴';
    renderRates();
  }));
  $('rates-body').addEventListener('click', e => {
    const btn = e.target.closest('.star'); if (!btn) return;
    const key = btn.dataset.key;
    state.watch = state.watch.includes(key) ? state.watch.filter(k=>k!==key) : [...state.watch, key];
    localStorage.setItem('fx-watch', JSON.stringify(state.watch));
    renderWatch(); renderRates();
    toast(state.watch.includes(key) ? `${key.replace('_','/')} added to watchlist.` : 'Removed from watchlist.');
  });
  setInterval(loadRates, 60 * 60 * 1000); // hourly refresh
}

try { state.watch = JSON.parse(localStorage.getItem('fx-watch') || '[]'); } catch(e){ state.watch = []; }
wire();
loadRates();
