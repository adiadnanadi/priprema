'use strict';

/* ==========================================================================
   Konfiguracija provajdera (besplatni nivoi / besplatni modeli)
   ========================================================================== */

const PROVIDERS = {
  gemini: {
    name: 'Google Gemini',
    tag: 'Besplatno',
    env: 'GEMINI_API_KEY',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'Zalijepi Gemini API ključ (AIza...)',
    keyNote: 'Besplatan ključ: aistudio.google.com',
    models: ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'],
    modelNote: 'Preporuka: gemini-4-hydrogen (besplatan na Free tieru).'
  },
  groq: {
    name: 'Groq',
    tag: 'Besplatno',
    env: 'GROQ_API_KEY',
    keyUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'Zalijepi Groq API ključ (gsk_...)',
    keyNote: 'Besplatan ključ: console.groq.com',
    models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'allam-2-7b'],
    modelNote: 'Preporuka: openai/gpt-oss-120b (besplatan na Groq Cloud).'
  },
  openrouter: {
    name: 'OpenRouter',
    tag: 'Free modeli',
    env: 'OPENROUTER_API_KEY',
    keyUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'Zalijepi OpenRouter ključ (sk-or-v1-...)',
    keyNote: 'Besplatni su modeli sa sufiksom „:free“',
    models: [
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
      'z-ai/glm-5.3:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'liquid/lfm-3-1.7b:free'
    ],
    modelNote: 'Koristi modele sa sufiksom „:free“ (besplatni).'
  },
  mistral: {
    name: 'Mistral',
    tag: 'Besplatan nivo',
    env: 'MISTRAL_API_KEY',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyPlaceholder: 'Zalijepi Mistral API ključ',
    keyNote: 'Besplatan ključ: console.mistral.ai',
    models: ['mistral-medium-latest', 'mistral-small-latest', 'mistral-large-latest', 'ministral-8b-latest'],
    modelNote: 'Preporuka: mistral-medium-latest.'
  },
  cerebras: {
    name: 'Cerebras',
    tag: 'Besplatno',
    env: 'CEREBRAS_API_KEY',
    keyUrl: 'https://cloud.cerebras.ai',
    keyPlaceholder: 'Zalijepi Cerebras API ključ (csk-...)',
    keyNote: 'Besplatan ključ: cloud.cerebras.ai → API Keys',
    models: ['gpt-oss-120b', 'qwen-3.8-27b', 'inkling-2-small'],
    modelNote: 'Preporuka: gpt-oss-120b (besplatan na Cerebras Cloud).'
  }
};

const PROVIDER_ORDER = ['gemini', 'groq', 'openrouter', 'mistral', 'cerebras'];
const DEFAULT_PROVIDER = 'gemini';
const KEY_PREFIX = 'priprema_key_';
const MODEL_PREFIX = 'priprema_model_';
const LS_PROVIDER = 'priprema_provider';
const LS_REMEMBER = 'priprema_remember';

/* ==========================================================================
   Stanje
   ========================================================================== */

let currentProvider = DEFAULT_PROVIDER;
let serverConfigured = {};
let availableModels = [];
let modelActiveIdx = -1;
let generatedLatex = '';
let generatedMeta = { filename: 'priprema', predmet: '', tema: '' };
let texObjectUrl = null;
let pdfObjectUrl = null;
let factTimer = null;
let factIdx = 0;

function $(id) { return document.getElementById(id); }
function val(id) { const el = $(id); return el ? String(el.value || '').trim() : ''; }
function safeGet(k) { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
function safeRemove(k) { try { localStorage.removeItem(k); } catch (_) {} }

const FACTS = [
  '💡 Svaka dobra priprema štedi nastavniku sat vremena planiranja.',
  '📚 Jasni ciljevi časa povećavaju uspjeh učenika za 30%.',
  '✏️ Artikulacija časa pomaže nastavniku da ostane u vremenskom okviru.',
  '🎯 Radni listić kao povratna informacija odmah pokazuje razumijevanje.',
  '🔬 Plan ploče vizualno strukturira ključne pojmove za učenike.',
  '⏱️ 45 minuta: 5 uvod + 32 obrada + 8 završni — zlatni omjer.',
  '🏫 Korelacija predmeta dublje učvršćuje naučeno gradivo.',
  '📝 Pisana priprema štiti nastavnika i poboljšava kvalitet nastave.'
];

/* ==========================================================================
   Čestice, loading, status
   ========================================================================== */

function initParticles() {
  const container = $('particles');
  if (!container) return;
  const colors = ['rgba(200,146,26,.4)', 'rgba(0,87,168,.3)', 'rgba(241,196,78,.3)', 'rgba(245,240,232,.15)'];
  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 6 + 3;
    p.style.width = size + 'px';
    p.style.height = size + 'px';
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDuration = (Math.random() * 15 + 8) + 's';
    p.style.animationDelay = (Math.random() * 10) + 's';
    container.appendChild(p);
  }
}

function rotateFact() {
  const el = $('factCard');
  if (!el) return;
  el.style.opacity = '0';
  setTimeout(() => {
    factIdx = (factIdx + 1) % FACTS.length;
    el.textContent = FACTS[factIdx];
    el.style.opacity = '1';
  }, 350);
}

function showLoading() {
  $('loadingOverlay').classList.add('active');
  $('loadingBar').style.width = '5%';
  $('loadingStep').textContent = 'Priprema podataka...';
  factIdx = 0;
  const fact = $('factCard');
  fact.textContent = FACTS[0];
  fact.style.opacity = '1';
  if (factTimer) clearInterval(factTimer);
  factTimer = setInterval(rotateFact, 4000);
}

function hideLoading() {
  if (factTimer) { clearInterval(factTimer); factTimer = null; }
  $('loadingBar').style.width = '100%';
  $('loadingStep').textContent = 'Gotovo!';
  setTimeout(() => $('loadingOverlay').classList.remove('active'), 500);
}

function setLoadingPct(pct, msg) {
  $('loadingBar').style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (msg) $('loadingStep').textContent = msg;
}

function setLoading(on) {
  const btn = $('generateBtn');
  btn.disabled = on;
  $('btnSpinner').style.display = on ? 'block' : 'none';
  $('btnText').textContent = on ? 'Generisanje...' : '✦ Generiši i Kompajliraj Pripremu';
}

function showStatus(type, msg) {
  const bar = $('statusBar');
  bar.className = 'status-bar ' + type;
  $('statusText').textContent = msg;
}

/* ==========================================================================
   Provajderi, ključevi, modeli
   ========================================================================== */

function renderProviderButtons() {
  const grid = $('providerGrid');
  grid.innerHTML = '';
  PROVIDER_ORDER.forEach((id) => {
    const p = PROVIDERS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'provider-btn';
    btn.dataset.provider = id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');
    btn.innerHTML = escapeHtml(p.name) + '<small>' + escapeHtml(p.tag) + '</small>';
    btn.addEventListener('click', () => selectProvider(id, true));
    grid.appendChild(btn);
  });
}

function getRemember() {
  const cb = $('rememberKey');
  return !cb || cb.checked;
}

function selectProvider(id, persist) {
  if (!PROVIDERS[id]) id = DEFAULT_PROVIDER;
  currentProvider = id;
  if (persist) safeSet(LS_PROVIDER, id);

  document.querySelectorAll('.provider-btn').forEach((b) => {
    const active = b.dataset.provider === id;
    b.classList.toggle('active', active);
    b.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  const p = PROVIDERS[id];
  const link = $('keyLink');
  link.href = p.keyUrl;
  link.textContent = 'Nabavi besplatan ključ ↗';
  $('keyNote').textContent = p.keyNote;

  const keyInput = $('apiKey');
  keyInput.placeholder = p.keyPlaceholder;
  keyInput.type = 'password';
  $('keyToggle').textContent = 'Prikaži';
  keyInput.value = getRemember() ? safeGet(KEY_PREFIX + id) : '';

  renderModelOptions(id, p.models);
  $('model').value = safeGet(MODEL_PREFIX + id) || p.models[0];

  $('testKeyBtn').disabled = false;
  setRefreshBusy(false);
  setTestResult('', '');
  updateKeyState();
}

function renderModelOptions(providerId, models) {
  availableModels = models.slice();
  modelActiveIdx = -1;
  closeModelList();
  const preferred = models[0] || (PROVIDERS[providerId] ? PROVIDERS[providerId].models[0] : '');
  $('modelHint').textContent = models.length
    ? 'Preporuka: ' + preferred + ' · ' + models.length + ' ' + (models.length === 1 ? 'model' : 'modela') + ' u listi (klikni na polje za sve).'
    : PROVIDERS[providerId].modelNote;
}

function modelOptionNodes() {
  return Array.from($('modelList').querySelectorAll('.model-option'));
}

/* Gradi stavke padajuće liste; filter je prazan kada se lista otvara klikom
   (tada se prikazuju svi modeli), a dok korisnik kuca lista se sužava. */
function buildModelList(filter) {
  const list = $('modelList');
  const q = String(filter || '').trim().toLowerCase();
  const items = q ? availableModels.filter((m) => m.toLowerCase().includes(q)) : availableModels;
  const current = val('model');
  modelActiveIdx = -1;
  $('model').removeAttribute('aria-activedescendant');
  if (!items.length) {
    list.innerHTML = '<div class="model-empty">Nema modela koji odgovara upitu. Možeš upisati naziv ručno ili osvježiti listu.</div>';
    return;
  }
  list.innerHTML = items.map((m, i) => {
    const selected = m === current;
    const badge = availableModels[0] === m ? '<span class="model-opt-badge">preporuka</span>' : '';
    return '<div class="model-option' + (selected ? ' selected' : '') + '" role="option" id="model-opt-' + i +
      '" data-value="' + escapeHtml(m) + '" aria-selected="' + (selected ? 'true' : 'false') + '">' +
      '<span class="model-opt-name">' + escapeHtml(m) + '</span>' + badge +
      '<span class="model-opt-check" aria-hidden="true">✓</span></div>';
  }).join('');
}

function openModelList(showAll) {
  const list = $('modelList');
  const input = $('model');
  buildModelList(showAll ? '' : input.value);
  list.hidden = false;
  list.scrollTop = 0;
  $('modelCombo').classList.add('open');
  input.setAttribute('aria-expanded', 'true');
  const opts = modelOptionNodes();
  if (!opts.length) return;
  const idx = opts.findIndex((o) => o.dataset.value === val('model'));
  if (idx >= 0) setModelActive(idx);
}

function closeModelList() {
  const list = $('modelList');
  if (!list) return;
  list.hidden = true;
  $('modelCombo').classList.remove('open');
  $('model').setAttribute('aria-expanded', 'false');
  $('model').removeAttribute('aria-activedescendant');
  const active = list.querySelector('.model-option.active');
  if (active) active.classList.remove('active');
  modelActiveIdx = -1;
}

function setModelActive(idx) {
  const opts = modelOptionNodes();
  if (!opts.length) return;
  const n = opts.length;
  const next = idx < 0 ? n - 1 : idx >= n ? 0 : idx;
  opts.forEach((o, i) => o.classList.toggle('active', i === next));
  modelActiveIdx = next;
  const input = $('model');
  input.setAttribute('aria-activedescendant', opts[next].id);
  const list = $('modelList');
  const opt = opts[next];
  if (opt.offsetTop < list.scrollTop) list.scrollTop = opt.offsetTop;
  else if (opt.offsetTop + opt.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = opt.offsetTop + opt.offsetHeight - list.clientHeight;
  }
}

function chooseModel(value) {
  const input = $('model');
  input.value = value;
  if (value) safeSet(MODEL_PREFIX + currentProvider, value);
  else safeRemove(MODEL_PREFIX + currentProvider);
  setTestResult('', '');
  closeModelList();
  try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
}

function setRefreshBusy(busy) {
  const btn = $('refreshModelsBtn');
  if (!btn) return;
  btn.disabled = busy;
  btn.textContent = busy ? 'Učitavam…' : '↻ Osvježi listu';
}

function updateKeyState() {
  const el = $('keyState');
  const p = PROVIDERS[currentProvider];
  const hasKey = !!val('apiKey');
  const hasServer = !!serverConfigured[currentProvider];
  let cls = 'warn';
  let html = '';

  if (hasServer) {
    cls = 'ok';
    html = hasKey
      ? '✓ Server ima ugrađen ključ za ' + escapeHtml(p.name) + ', ali koristi se tvoj ključ jer si ga unio. Ključ se ne čuva na serveru.'
      : '✓ Server ima ugrađen ključ za ' + escapeHtml(p.name) + '. Možeš generisati odmah, bez svog ključa. Ako želiš koristiti svoj, samo ga zalijepi iznad.';
  } else if (hasKey) {
    cls = 'info';
    html = '🔒 Ključ ostaje u tvom pregledniku i šalje se samo preko ovog sajta provajderu ' + escapeHtml(p.name) + '. Ne čuvamo ga na serveru.';
  } else {
    cls = 'warn';
    html = '⚠ Nema ključa. Zalijepi besplatan ' + escapeHtml(p.name) + ' API ključ iznad ili ga nabavi na ' +
      '<a href="' + escapeHtml(p.keyUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(p.keyUrl.replace(/^https?:\/\//, '')) + '</a>.';
  }

  el.className = 'key-state ' + cls;
  el.innerHTML = html;
}

function setTestResult(msg, cls) {
  const el = $('testKeyResult');
  el.textContent = msg || '';
  el.className = 'test-result' + (cls ? ' ' + cls : '');
}

async function loadServerStatus() {
  try {
    const r = await fetch('/api/generate', { method: 'GET', headers: { Accept: 'application/json' } });
    if (!r.ok) return;
    const d = await r.json();
    if (d && d.configured && typeof d.configured === 'object') {
      serverConfigured = d.configured;
      updateKeyState();
      if (serverConfigured[currentProvider]) refreshModels(currentProvider, val('apiKey'), true);
    }
  } catch (_) {
    /* npr. lokalni statički server bez API rute */
  }
}

async function callAI(payload) {
  let res;
  try {
    res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (_) {
    throw new Error('Ne mogu da se povežem sa serverom. Provjeri internet konekciju i pokušaj ponovo.');
  }

  let data = null;
  try { data = await res.json(); } catch (_) { data = null; }

  if (!res.ok) {
    if (data && data.error) throw new Error(data.error);
    if (res.status === 404) {
      throw new Error('API ruta nije pronađena. Ako testiraš lokalno, pokreni „vercel dev“ umjesto običnog statičkog servera.');
    }
    throw new Error('Greška servera (' + res.status + '). Pokušaj ponovo.');
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Server je vratio neočekivan odgovor.');
  }
  return data;
}

async function testKey() {
  const providerId = currentProvider;
  const p = PROVIDERS[providerId];
  const key = val('apiKey');
  const model = val('model') || p.models[0];

  if (!key && !serverConfigured[providerId]) {
    setTestResult('Prvo unesi API ključ.', 'err');
    $('apiKey').focus();
    return;
  }

  const btn = $('testKeyBtn');
  btn.disabled = true;
  setTestResult('Provjeravam ključ i model...', 'wait');

  try {
    const data = await callAI({
      provider: providerId,
      apiKey: key || undefined,
      model,
      system: 'Kratko odgovori, bez objašnjenja.',
      prompt: 'Odgovori sa OK.',
      maxTokens: 512,
      temperature: 0,
      json: false
    });
    if (typeof data.content !== 'string' || !data.content.trim()) {
      throw new Error('Model nije vratio nikakav odgovor. Provjeri naziv modela.');
    }
    if (currentProvider === providerId) {
      setTestResult('✓ Radi! Model „' + model + '“ je odgovorio.', 'ok');
      refreshModels(providerId, key, true);
    }
  } catch (err) {
    if (currentProvider === providerId) {
      setTestResult('✗ ' + (err && err.message ? err.message : String(err)), 'err');
    }
  } finally {
    btn.disabled = false;
  }
}

/* Učitava trenutno dostupne modele od provajdera (lista se često mijenja). */
async function refreshModels(providerId = currentProvider, key = val('apiKey'), silent = false) {
  const p = PROVIDERS[providerId];
  if (!p) return null;

  if (!key && !serverConfigured[providerId] && providerId !== 'openrouter') {
    if (!silent) setTestResult('Prvo unesi API ključ za ' + p.name + ' (ili ga nabavi preko linka iznad).', 'err');
    return null;
  }

  if (!silent) {
    setRefreshBusy(true);
    setTestResult('Učitavam dostupne modele od provajdera...', 'wait');
  }

  try {
    const data = await callAI({ action: 'listModels', provider: providerId, apiKey: key || undefined });
    const models = Array.isArray(data.models)
      ? data.models.filter((m) => typeof m === 'string' && m.trim())
      : [];
    if (!models.length) throw new Error('Provajder trenutno nije vratio nijedan model.');
    if (currentProvider !== providerId) return models;

    renderModelOptions(providerId, models);
    let current = val('model');
    if (!current || (!silent && !models.includes(current))) {
      current = models[0];
      $('model').value = current;
      safeSet(MODEL_PREFIX + providerId, current);
    }
    if (!silent) {
      setTestResult(
        '✓ Lista osvježena (' + models.length + ' ' + (models.length === 1 ? 'model' : 'modela') + '). Izabran model: ' + current,
        'ok'
      );
    }
    return models;
  } catch (err) {
    if (!silent && currentProvider === providerId) {
      setTestResult('✗ ' + (err && err.message ? err.message : String(err)), 'err');
    }
    return null;
  } finally {
    if (!silent) setRefreshBusy(false);
  }
}

/* ==========================================================================
   Upiti za AI
   ========================================================================== */

function buildSystemPrompt(totalMinutes) {
  return `Ti si iskusan nastavnik i stručnjak za didaktiku. Za zadati nastavni čas kreiraš kompletnu, iscrpnu i vrlo detaljnu pisanu pripremu u JSON formatu — gustu i sadržajnu kao profesionalna priprema od 9 do 11 stranica, bez praznih fraza i bez nepotrebnog širenja.

VAŽNO: Vrati ISKLJUČIVO jedan validan JSON objekat — bez markdowna, bez markdown ograda, bez teksta prije ili poslije JSON-a. Sav tekst piši na bosanskom jeziku (ijekavica). Koristi običan tekst i Unicode simbole za sve osim formula.

FORMULE (obavezno): Matematičke, fizičke, hemijske i logičke formule piši inline LaTeX notacijom između znakova $...$ — npr. "$v = \\\\frac{s}{t}$", "$A_v = -\\\\frac{R_f}{R_{in}}$", "$6\\\\text{CO}_2 + 6\\\\text{H}_2\\\\text{O} \\\\rightarrow \\\\text{C}_6\\\\text{H}_{12}\\\\text{O}_6 + 6\\\\text{O}_2$". Dozvoljene su samo osnovne komande: \\frac, \\sqrt, ^, _, \\times, \\cdot, \\div, \\pm, \\le, \\ge, \\neq, \\approx, \\equiv, \\propto, \\rightarrow, \\leftarrow, \\leftrightarrow, \\Rightarrow, \\xrightarrow{}, \\sum, \\prod, \\int, \\partial, \\Delta, grčka slova (\\alpha ... \\omega), \\sin, \\cos, \\tan, \\log, \\ln, \\lim, \\overline{}, \\vec{}, \\text{}, \\mathrm{}, \\mathbf{}, \\left( \\right). NE koristi \\begin, \\end, \\ce, \\usepackage, \\newcommand, \\label, \\ref, \\color, \\input niti druge komande. Ne stavljaj formule u zasebne kod blokove niti koristi $$...$$; formule su uvijek ugrađene u rečenice i stavke. U JSON stringu backslash u LaTeX komandama mora biti dvostruko zapisan (npr. "$v = \\\\frac{s}{t}$"). Ako tema nema matematičke formule, i dalje koristi najmanje 8 kratkih $...$ zapisa za precizne oznake, jedinice, redoslijed koraka ili logičke relacije.

JSON mora imati TAČNO ovu strukturu (ključevi istim imenom):
{
  "ciljevi": {
    "obrazovni": ["..."],
    "odgojni": ["..."],
    "funkcionalni": ["..."]
  },
  "kljucniPojmovi": [ { "pojam": "...", "objasnjenje": "..." } ],
  "metode": ["..."],
  "obliciRada": ["..."],
  "sredstva": ["..."],
  "korelacija": ["..."],
  "artikulacija": [
    {
      "faza": "...",
      "trajanje": 5,
      "nastavnik": ["..."],
      "ucenik": ["..."],
      "crtez": {
        "naslov": "...",
        "opis": "...",
        "elementi": [
          { "tip": "pravougaonik", "x": 8, "y": 8, "w": 26, "h": 12, "boja": "svijetloplava", "ispuna": true, "zaobljen": true },
          { "tip": "strelica", "x1": 34, "y1": 14, "x2": 46, "y2": 14, "boja": "siva" },
          { "tip": "tekst", "x": 21, "y": 14, "tekst": "...", "velicina": 2, "bold": true, "poravnanje": "centar" }
        ]
      }
    }
  ],
  "planPloce": {
    "naslov": "...",
    "cjeline": [ { "podnaslov": "...", "stavke": ["..."] } ],
    "kljucnaPoruka": "..."
  },
  "pitanja": [
    { "pitanje": "...", "bodovi": 3, "odgovor": "...", "tip": "kratki odgovor" },
    { "pitanje": "...", "bodovi": 4, "odgovor": "...", "tip": "tabela", "tabela": { "kolone": ["...", "...", "..."], "redovi": [["...", "", ""], ["...", "", ""], ["...", "", ""]] } }
  ],
  "domacaZadaca": ["..."],
  "evaluacija": {
    "kriteriji": ["..."],
    "poteskoce": [ { "problem": "...", "rjesenje": "..." } ],
    "napomene": ["..."],
    "literatura": ["..."]
  }
}
Polje "tabela" je OBAVEZNO samo kod pitanja sa "tip": "tabela"; kod ostalih tipova ga izostavi.

PRAVILA (SVA MORAJU BITI ISPUNJENA — priprema mora biti bogata, iscrpna i dobro popunjena, ali bez blaga i ponavljanja):
1. ciljevi.obrazovni: 7–9 ishoda učenja; svaki počinje glagolom u infinitivu (npr. „Definisati...“, „Objasniti...“) i ima 9–16 riječi. ciljevi.odgojni: 4–5 stavki. ciljevi.funkcionalni: 4–5 stavki. Svaka stavka mora biti specifična za temu.
2. kljucniPojmovi: 8–10 pojmova; svaki sa jasnim objašnjenjem od 12–22 riječi (definicija + uloga/značaj pojma). Najmanje 3 objašnjenja moraju sadržati formulu ili simboličku oznaku u $...$ gdje je stručno opravdano.
3. artikulacija: 7–9 faza (najmanje 7, nikako 6) koje pokrivaju cijeli čas (uvodna motivacija, najava cilja, više faza obrade, vježbanje/provjera, završni dio). „trajanje“ je cijeli broj minuta, a ZBIR svih trajanja MORA biti tačno ${totalMinutes}. Ako je čas duži od 45 minuta, jasno označi koji je čas (npr. „1. čas — Uvodni dio“).
   - „nastavnik“ je niz od 4–6 detaljnih stavki (svaka 1–2 rečenice, ukupno 70–110 riječi po fazi): konkretne aktivnosti, objašnjenja, primjeri, pitanja u navodnicima „...“, upute i očekivani odgovori.
   - „ucenik“ je niz od 3–5 stavki (ukupno 45–75 riječi po fazi): konkretne aktivnosti učenika, zapažanja, zapisi u bilježnicu, odgovori i rješenja.
   - Najmanje 4 faze, i svaka faza obrade novog gradiva, u aktivnosti nastavnika mora imati konkretnu formulu, jednačinu ili simboličku relaciju zapisanu u $...$; formula mora biti stručno tačna i smisleno uklopljena u objašnjenje.
   - Ako nastavnik u fazi objašnjava rad nečega, gradivo, postupak, konstrukciju, shemu ili strukturu, u tu fazu (polje „crtez“) stavi tematski crtež koji to prikazuje — crtež je dio aktivnosti nastavnika, a ne zasebna sekcija. Ukupno 1–2 crteža kroz pripremu (najmanje jedan), svaki u fazi u kojoj nastavnik objašnjava ili demonstrira upravo taj sadržaj. Detaljna pravila crteža su u pravilu 5.
   - Koristi bogat, precizan stručni jezik; navodi konkretne brojeve, formule, primjere i korake postupka — bez opštih fraza.
4. planPloce: 6–8 cjelina; svaka ima 4–6 kratkih stavki (ključni pojmovi, definicije, formule u $...$ zapisane čitko, koraci, poređenja). Najmanje 5 stavki kroz plan ploče mora sadržati formulu ili simboličku relaciju u $...$. kljucnaPoruka: 1–2 rečenice koje sažimaju suštinu teme.
5. crtez (unutar aktivnosti nastavnika): OBAVEZNO priloži 1–2 tematska crteža kroz cijelu pripremu (najmanje jedan), svaki kao polje „crtez“ faze u kojoj nastavnik objašnjava ili demonstrira upravo taj sadržaj (npr. kako uređaj radi, shema kola, geometrijska konstrukcija, koordinatni graf, presjek, dijagram toka, hemijska veza, biološki crtež, vremenska linija ili simbol teme) sa 10–20 elemenata na platnu 100×60 (x: 0–100 lijevo→desno, y: 0–60 odozgo→dolje). NE stavljaj crtež kao zasebnu sekciju niti u fazu u kojoj nastavnik ne objašnjava sadržaj koji crtež prikazuje. Tipovi elemenata: „linija“ i „strelica“ (x1,y1,x2,y2; opciono isprekidana), „putanja“ (tacke: [[x,y],...]; opciono strelica, isprekidana), „krug“ (x,y,r), „elipsa“ (x,y,rx,ry), „pravougaonik“ (x,y,w,h; opciono zaobljen), „poligon“ (tacke: [[x,y],...]), „tekst“ (x,y,tekst,velicina 1–4,bold,poravnanje „lijevo“/„centar“/„desno“). Za oblike možeš dodati „boja“ (plava, svijetloplava, zelena, narandzasta, zlatna, crvena, tamna, siva, bijela), „ispuna“ (true/false) i „debljina“ (0.5–3). Kratki natpisi (1–4 riječi), bez preklapanja, sve unutar platna. Pazi na raspored: svi elementi moraju biti unutar platna sa marginom (x 2–98, y 2–58), natpisi moraju u cijelosti stati u oblik u kojem su smješteni (sa 1–2 jedinice margine od ivice) i ne smiju se preklapati ni prelaziti linije; veličina 2 za većinu natpisa, 3 samo za kratke naslove, 1 samo za sitne oznake. Natpis tačke, broja ili veličine stavi pored (3–6 jedinica iznad, ispod ili desno od tačke/linije), nikada tačno na liniju, tačku ili presjek osa. Širina natpisa je približno broj znakova × veličina × 0,55 (npr. natpis veličine 2 u kutiji širokoj 30 jedinica može imati najviše ~14 znakova, pa ga skrati ili podijeli u dva reda). Popuni platno smisleno i koristi oznake koje pripadaju zadatoj temi. Provjeri tačnost crteža prije nego zapišeš koordinate. Nacrtaj pravi tematski crtež koji objašnjava suštinu — ne samo prazne kućice ili ukrasni okvir. „opis“ je jedna rečenica ispod crteža.
6. pitanja: tačno 9 pitanja za radni listić; „bodovi“ su cijeli brojevi veći od 0; ZBIR bodova MORA biti tačno 25. „tip“ je jedan od: „dopuna“, „kratki odgovor“, „tabela“, „račun“, „obrazloženje“ (koristi različite tipove, najmanje jedno pitanje tipa „tabela“ i najmanje jedno tipa „račun“ gdje tema to dopušta).
   - Za pitanje tipa „tabela“ OBAVEZNO dodaj polje „tabela“: { "kolone": ["...", "..."], "redovi": [["...", ""], ...] } sa 2–4 kolone i 3–4 reda; prva kolona može biti popunjena, ćelije za odgovore ostavi prazne (""); redovi moraju imati isti broj ćelija kao kolone; u „odgovor“ navedi tačan sadržaj tabele.
   - Najmanje 2 pitanja i njihovi odgovori treba da sadrže formulu, jednačinu ili postupak u $...$ gdje tema dozvoljava. „odgovor“ je potpuno i precizno rješenje (1–3 rečenice, sa postupkom gdje treba).
7. domacaZadaca: 3–4 stavke; svaka opisuje konkretan zadatak (šta uraditi, iz čega, kako provjeriti) u 1–2 rečenice.
8. evaluacija.kriteriji: 5–6 mjerljivih kriterija uspješnosti (npr. „Najmanje 80% učenika može...“). evaluacija.poteskoce: 4–5 parova problem/rješenje (konkretna poteškoća i konkretna nastavna strategija). evaluacija.napomene: 4–5 savjeta za nastavnika (diferencijacija, tempo, sredstva, sigurnost). evaluacija.literatura: 2–4 izvora (udžbenik, zbirka, relevantni online izvor) — bez izmišljenih citata.
9. Sadržaj mora biti stručno tačan, konkretan, prilagođen razredu, tipu časa i broju učenika. Uvaži napomene korisnika ako su date. Formule provjeri dimenzijski i logički; ne izmišljaj jednačine.
10. GUSTOĆA I OBIM: Cilj je 9–11 stranica guste, korisne pripreme — ne 13–15 stranica i ne 5–6. Zabranjeno je ponavljanje istih tvrdnji kroz sekcije i prazne fraze (npr. „Pripremaju se za dalji rad“, „Učenici razvijaju ljubav prema predmetu“ bez konkretnog ponašanja, „Upotreba savremenih sredstava doprinosi kvalitetu“). Svaka stavka nosi novu informaciju: konkretan primjer, formulu, korak, pitanje ili provjeru. Ne dodavaj uvode i zaključke bez sadržaja.`;
}

function buildUserPrompt(form, totalMinutes, attempt, lastError) {
  const lines = [
    'Napravi kompletnu, iscrpnu i gusto napisanu pripremu za nastavni čas na osnovu sljedećih podataka:',
    '- Škola: ' + (form.skola || '(nije navedeno)'),
    '- Nastavnik: ' + (form.nastavnik || '(nije navedeno)'),
    '- Predmet: ' + form.predmet,
    '- Nastavna jedinica (tema): ' + form.tema,
    '- Razred: ' + form.razred,
    '- Broj učenika: ' + form.brojUcenika,
    '- Tip časa: ' + form.tipCasa,
    '- Trajanje: ' + casLabel(form.trajanjeCasa) + ' (' + totalMinutes + ' minuta ukupno; 1 čas = 45 minuta)'
  ];
  if (form.napomene) lines.push('- Napomene / korelacija / resursi: ' + form.napomene);
  lines.push('');
  lines.push('Obavezni minimumi (poštuj sve):');
  lines.push('- ciljevi.obrazovni 7–9 stavki, odgojni 4–5, funkcionalni 4–5; kljucniPojmovi 8–10 pojmova sa objašnjenjima (najmanje 3 sa formulom/oznakom u $...$).');
  lines.push('- artikulacija: 7–9 faza (najmanje 7, nikako 6); zbir trajanja = ' + totalMinutes + ' min; nastavnik 4–6 stavki (70–110 riječi), učenik 3–5 stavki (45–75 riječi) po fazi.');
  lines.push('- formule: najmanje 8 inline formula $...$ kroz pripremu, uključujući ključne pojmove, najmanje 4 faze (i svaku fazu obrade), plan ploče (najmanje 5 stavki) i radni listić (najmanje 2 pitanja/odgovora); u JSON-u backslash piši dvostruko (npr. „\\\\frac{s}{t}“).');
  lines.push('- planPloce: 6–8 cjelina sa po 4–6 stavki + kljucnaPoruka.');
  lines.push('- pitanja: tačno 9 pitanja, zbir bodova = 25, različiti tipovi, potpuni odgovori; pitanje tipa „tabela“ obavezno ima polje „tabela“ (2–4 kolone, 3–4 reda, prazne ćelije za odgovore); domacaZadaca 3–4 stavke.');
  lines.push('- evaluacija: kriteriji 5–6, poteskoce 4–5, napomene 4–5, literatura 2–4.');
  lines.push('- crtez: 1–2 tematska crteža kroz pripremu (najmanje jedan), svaki kao polje „crtez“ u fazi artikulacije gdje nastavnik objašnjava ili demonstrira upravo taj sadržaj (npr. kako nešto radi); 10–20 elemenata, platno 100×60, kratki natpisi bez preklapanja; crtež je dio aktivnosti nastavnika, ne zasebna sekcija.');
  lines.push('- gusti sadržaj bez praznih fraza i ponavljanja; cilj 9–11 stranica, ne 13–15.');
  lines.push('');
  lines.push('Vrati isključivo validan JSON objekat po zadatoj strukturi, bez teksta prije ili poslije JSON-a.');
  if (attempt > 1) {
    lines.push('');
    lines.push('VAŽNO: Prethodni odgovor nije bio prihvaćen (' + (lastError || 'nevalidan JSON') + '). Sada vrati ISKLJUČIVO kompletan validan JSON objekat po zadatoj strukturi, bez ikakvog teksta prije ili poslije.');
  }
  return lines.join('\n');
}

/* ==========================================================================
   Parsiranje i normalizacija AI odgovora
   ========================================================================== */

function stripReasoning(text) {
  return String(text || '')
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, ' ')
    .trim();
}

function extractBalancedObject(s, start) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

/* AI modeli u JSON stringovima često napišu \frac, \neq, \text... sa jednim
   backslashom; JSON bi \f, \n, \t, \r, \b protumačio kao kontrolne znakove.
   Popravljamo samo poznate LaTeX komande (i nevalidne escape sekvence), dok
   prave JSON escape sekvence (\n za novi red, \uXXXX, \\, \") ostaju netaknute. */
const LATEX_JSON_CMDS = new Set((
  'frac dfrac tfrac binom sqrt overline underline vec hat widehat bar tilde widetilde dot ddot ' +
  'text textbf textit textrm textsf texttt textnormal mathrm mathbf mathit mathbb mathcal mathsf mathtt boldsymbol operatorname ' +
  'left right big Big bigl bigr Bigl Bigr bigg Bigg begin end color input include require usepackage newcommand renewcommand label ref eqref ' +
  'times cdot div pm mp le leq ge geq ne neq approx equiv sim simeq cong propto ll gg ' +
  'to rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow longrightarrow longleftarrow implies iff mapsto xrightarrow xleftarrow uparrow downarrow ' +
  'infty partial nabla sum prod int iint iiint oint lim sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg max min det dim ker deg gcd exp sup inf bmod pmod mod ' +
  'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa varkappa lambda mu nu xi omicron pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega ' +
  'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
  'in notin ni subset subseteq supset supseteq cup cap setminus emptyset varnothing forall exists nexists neg land lor wedge vee oplus otimes ' +
  'angle perp parallel triangle measuredangle circ degree prime ldots dots cdots vdots ddots therefore because ell hbar checkmark star bullet ' +
  'lvert rvert vert Vert mid nmid quad qquad enspace thinspace displaystyle textstyle scriptstyle scriptscriptstyle limits nolimits not ' +
  'textsuperscript textsubscript textsc notag nonumber '
).split(/\s+/).filter(Boolean));

function repairJsonLatexEscapes(raw) {
  const s = String(raw == null ? '' : raw);
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch !== '\\') { out += ch; i++; continue; }
    if (i + 1 >= s.length) { out += ch; i++; continue; }
    const nx = s[i + 1];
    if (nx === '\\' || nx === '"' || nx === '/') { out += ch + nx; i += 2; continue; }
    if (/[A-Za-z]/.test(nx)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      const word = s.slice(i + 1, j);
      if (nx === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) {
        out += s.slice(i, i + 6);
        i += 6;
        continue;
      }
      if (LATEX_JSON_CMDS.has(word)) {
        out += '\\\\' + word;
        i = j;
        continue;
      }
      if ('bfnrt'.indexOf(nx) !== -1) {
        /* Prava JSON escape sekvenca (npr. \n za novi red); ostatak riječi
           ostaje običan tekst i obradiće se u sljedećim iteracijama. */
        out += ch + nx;
        i += 2;
        continue;
      }
      /* Nevalidan JSON escape (najčešće nepoznata LaTeX komanda): sačuvaj je
         kao literalni backslash + slovo da JSON.parse ne pukne. */
      out += '\\\\' + word;
      i = j;
      continue;
    }
    out += '\\\\' + nx;
    i += 2;
  }
  return out;
}

function escapeLiteralJsonControlChars(raw) {
  const s = String(raw == null ? '' : raw);
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!inStr) {
      if (ch === '"') inStr = true;
      out += ch;
      continue;
    }
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') { out += ch; esc = true; continue; }
    if (ch === '"') { out += ch; inStr = false; continue; }
    if (ch === '\n') { out += '\\n'; continue; }
    if (ch === '\r') { out += '\\r'; continue; }
    if (ch === '\t') { out += '\\t'; continue; }
    if (ch < ' ') { out += ' '; continue; }
    out += ch;
  }
  return out;
}

function tryParseJson(candidate) {
  const repaired = escapeLiteralJsonControlChars(repairJsonLatexEscapes(candidate));
  try { return JSON.parse(repaired); } catch (_) {}
  try { return JSON.parse(repaired.replace(/,\s*([}\]])/g, '$1')); } catch (_) {}
  return null;
}

function extractJson(text) {
  let s = stripReasoning(text).trim();
  s = s.replace(/^```(?:json|JSON)?\s*/, '').replace(/\s*```$/, '').trim();
  const start = s.indexOf('{');
  if (start === -1) throw new Error('AI odgovor ne sadrži JSON.');

  const candidates = [];
  const balanced = extractBalancedObject(s, start);
  if (balanced) candidates.push(balanced);
  const end = s.lastIndexOf('}');
  if (end > start) candidates.push(s.slice(start, end + 1));

  for (const c of candidates) {
    const parsed = tryParseJson(c);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  }
  throw new Error('AI je vratio nevalidan JSON.');
}

function asString(v) {
  const s = typeof v === 'string' ? v.trim() : (v == null ? '' : String(v).trim());
  if (!s) return '';
  return (typeof normalizeMathDelimiters === 'function' ? normalizeMathDelimiters(s) : s).trim();
}

function asStringArray(v) {
  if (Array.isArray(v)) return v.map(asString).filter(Boolean);
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

function asInt(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v);
  const m = String(v == null ? '' : v).replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  return m ? Math.round(parseFloat(m[0])) : 0;
}

/* Raspodjela cijelih brojeva (minute faza, bodovi pitanja) na tačan zbir.
   Ako se AI prekratko ili predugo sabere, proporcionalno rasporedimo razliku
   uz najveće ostatke, uz minimum po stavci. */
function scaleIntListToTotal(values, target, minEach) {
  const min = Math.max(1, minEach || 1);
  const arr = values.map((v) => Math.max(min, Math.round(Number(v) || 0)));
  if (!arr.length) return arr;
  const goal = Math.max(min * arr.length, Math.round(Number(target) || 0));
  const total = arr.reduce((s, v) => s + v, 0);
  if (total === goal) return arr;
  if (total <= 0) {
    const base = arr.map(() => min);
    let diff = goal - base.reduce((s, v) => s + v, 0);
    for (let i = 0; diff > 0; i = (i + 1) % base.length, diff--) base[i]++;
    return base;
  }
  const raw = arr.map((v) => (v * goal) / total);
  const base = raw.map((v) => Math.max(min, Math.floor(v + 1e-9)));
  let diff = goal - base.reduce((s, v) => s + v, 0);
  if (diff > 0) {
    const order = raw
      .map((v, i) => ({ i, frac: v - Math.floor(v + 1e-9) }))
      .sort((a, b) => b.frac - a.frac || raw[b.i] - raw[a.i] || a.i - b.i);
    for (let k = 0; k < diff; k++) base[order[k % order.length].i]++;
  } else {
    while (diff < 0) {
      let idx = -1;
      let excess = -Infinity;
      for (let i = 0; i < base.length; i++) {
        if (base[i] <= min) continue;
        const ex = base[i] - raw[i];
        if (ex > excess) { excess = ex; idx = i; }
      }
      if (idx < 0) break;
      base[idx]--;
      diff++;
    }
  }
  return base;
}

function normalizeQuestionTable(raw) {
  if (!raw) return null;
  let kolone = [];
  let rowsRaw = [];
  if (Array.isArray(raw)) {
    if (!raw.length) return null;
    const first = raw[0];
    if (Array.isArray(first)) {
      kolone = first.map(asString);
      rowsRaw = raw.slice(1);
    } else if (raw.every((r) => Array.isArray(r))) {
      rowsRaw = raw;
    } else {
      return null;
    }
  } else if (typeof raw === 'object') {
    const rawKolone = raw.kolone || raw.columns || raw.headers || raw.zaglavlje || raw.kolonomne;
    if (Array.isArray(rawKolone)) kolone = rawKolone.map(asString);
    rowsRaw = Array.isArray(raw.redovi) ? raw.redovi
      : (Array.isArray(raw.rows) ? raw.rows
        : (Array.isArray(raw.data) ? raw.data : []));
    if (!kolone.length && rowsRaw.length && Array.isArray(rowsRaw[0])) {
      kolone = rowsRaw[0].map(asString);
      rowsRaw = rowsRaw.slice(1);
    }
  }
  if (!kolone.length) return null;
  if (kolone.length > 4) kolone = kolone.slice(0, 4);
  if (kolone.length < 2) return null;
  const koloneClean = kolone.map((k, i) => k || ('Kolona ' + (i + 1)));
  const redovi = [];
  for (const r of rowsRaw) {
    if (!Array.isArray(r) || redovi.length >= 4) continue;
    const cells = [];
    for (let i = 0; i < koloneClean.length; i++) cells.push(asString(r[i]));
    redovi.push(cells);
  }
  if (redovi.length < 2) return null;
  return { kolone: koloneClean, redovi };
}

function asItems(v) {
  if (Array.isArray(v)) {
    return v
      .flatMap((x) => asItems(x))
      .filter(Boolean);
  }
  const s = asString(v);
  if (!s) return [];
  return s
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*(?:[-–—*•·]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
}

/* ==========================================================================
   Crtež u aktivnosti nastavnika (crtez) — normalizacija vektorskih primitiva
   ========================================================================== */

const SKETCH_COLORS = ['plava', 'svijetloplava', 'zelena', 'narandzasta', 'zlatna', 'crvena', 'tamna', 'siva', 'bijela'];
const SKETCH_TIPS = ['linija', 'strelica', 'putanja', 'krug', 'elipsa', 'pravougaonik', 'poligon', 'tekst'];
const SKETCH_COLOR_ALIASES = {
  plava: 'plava', plav: 'plava', blue: 'plava',
  svijetloplava: 'svijetloplava', svijetloplav: 'svijetloplava', lightblue: 'svijetloplava', svijetloplava2: 'svijetloplava',
  zelena: 'zelena', zelen: 'zelena', green: 'zelena',
  narandzasta: 'narandzasta', narandzast: 'narandzasta', orange: 'narandzasta',
  zlatna: 'zlatna', zlatn: 'zlatna', yellow: 'zlatna', gold: 'zlatna', zuta: 'zlatna', zut: 'zlatna',
  crvena: 'crvena', crven: 'crvena', red: 'crvena',
  tamna: 'tamna', tamno: 'tamna', dark: 'tamna', crna: 'tamna', black: 'tamna',
  siva: 'siva', sivo: 'siva', gray: 'siva', grey: 'siva',
  bijela: 'bijela', bijelo: 'bijela', white: 'bijela'
};
const SKETCH_TIP_ALIASES = {
  linija: 'linija', line: 'linija', crta: 'linija',
  strelica: 'strelica', arrow: 'strelica', vektor: 'strelica',
  putanja: 'putanja', path: 'putanja', kriva: 'putanja', graf: 'putanja', graph: 'putanja',
  krug: 'krug', circle: 'krug',
  elipsa: 'elipsa', ellipse: 'elipsa', oval: 'elipsa',
  pravougaonik: 'pravougaonik', pravougaonik2: 'pravougaonik', rectangle: 'pravougaonik', kvadrat: 'pravougaonik', box: 'pravougaonik', okvir: 'pravougaonik',
  poligon: 'poligon', polygon: 'poligon', trougao: 'poligon', trokut: 'poligon', triangle: 'poligon',
  tekst: 'tekst', text: 'tekst', label: 'tekst', oznaka: 'tekst', napomena: 'tekst'
};

function sketchNorm(v) {
  return asString(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}
function sketchTruthy(v) {
  return v === true || v === 1 || sketchNorm(v) === 'true' || sketchNorm(v) === 'da';
}
function sketchNum(v, def, min, max) {
  if (v == null) return def;
  if (typeof v === 'string' && !v.trim()) return def;
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n)) return def;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped * 10) / 10;
}
function sketchColor(v, fallback) {
  const key = sketchNorm(v).replace(/[\s_-]+/g, '');
  return SKETCH_COLOR_ALIASES[key] || fallback;
}
function sketchPoints(v, minPts, maxPts) {
  if (!Array.isArray(v)) return null;
  const pts = [];
  for (const p of v) {
    if (pts.length >= maxPts) break;
    let x;
    let y;
    if (Array.isArray(p) && p.length >= 2) { x = p[0]; y = p[1]; }
    else if (p && typeof p === 'object') { x = p.x; y = p.y; }
    else continue;
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) continue;
    pts.push([sketchNum(nx, 0, 0, 100), sketchNum(ny, 0, 0, 60)]);
  }
  return pts.length >= minPts ? pts : null;
}

/* Natpisi na crtežu su kratki obični tekstovi. Ako model ipak upiše LaTeX
   (npr. „$m = \frac{8}{3}$“), pretvaramo ga u čitljiv zapis za SVG i TikZ. */
const SKETCH_LABEL_SYMBOLS = {
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥',
  ne: '≠', neq: '≠', approx: '≈', equiv: '≡', propto: '∝',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν',
  pi: 'π', rho: 'ρ', sigma: 'σ', phi: 'φ', varphi: 'φ', omega: 'ω', Omega: 'Ω',
  degree: '°', infty: '∞', partial: '∂', sum: '∑', prod: '∏', int: '∫', in: '∈', notin: '∉'
};
function cleanSketchLabel(input) {
  let s = typeof input === 'string' ? input : (input == null ? '' : String(input));
  if (!s) return '';
  s = s.replace(/\$([^$]+)\$/g, '$1');
  s = s.replace(/\\(?:d|t)?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1/$2');
  s = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, '√($1)');
  s = s.replace(/\\([A-Za-z]+)/g, (m, cmd) =>
    Object.prototype.hasOwnProperty.call(SKETCH_LABEL_SYMBOLS, cmd) ? SKETCH_LABEL_SYMBOLS[cmd] : '');
  s = s.replace(/\^\{?([0-9])\}?/g, (m, d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
  s = s.replace(/_\{?([0-9])\}?/g, (m, d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);
  return s.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 46);
}

function normalizeSketchElement(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rawTip = sketchNorm(raw.tip || raw.vrsta || raw.type);
  const tip = SKETCH_TIP_ALIASES[rawTip] || rawTip;
  if (!SKETCH_TIPS.includes(tip)) return null;
  const boja = sketchColor(raw.boja || raw.color || raw.colorName, tip === 'tekst' ? 'tamna' : 'plava');
  const rawDebljina = raw.debljina != null ? raw.debljina
    : (raw.strokeWidth != null ? raw.strokeWidth
      : (raw.lineWidth != null ? raw.lineWidth
        : (typeof raw.stroke === 'number' ? raw.stroke : undefined)));
  const debljina = sketchNum(rawDebljina, 1.5, 0.5, 3);

  if (tip === 'tekst') {
    const tekst = cleanSketchLabel(raw.tekst || raw.text || raw.label || raw.oznaka);
    if (!tekst) return null;
    const por = sketchNorm(raw.poravnanje || raw.align || raw.anchor);
    const poravnanje = /lijev|left|start/.test(por) ? 'lijevo' : /desn|right|end/.test(por) ? 'desno' : 'centar';
    return {
      tip,
      x: sketchNum(raw.x, 50, 0, 100),
      y: sketchNum(raw.y, 30, 0, 60),
      tekst,
      velicina: Math.round(sketchNum(raw.velicina || raw.size || raw.fontSize, 2, 1, 4)),
      bold: sketchTruthy(raw.bold || raw.podebljano),
      poravnanje,
      boja: boja === 'plava' ? 'tamna' : boja,
      debljina
    };
  }

  const rawFill = raw.ispuna != null ? raw.ispuna : (raw.fill != null ? raw.fill : raw.popunjeno);
  const ispuna = sketchTruthy(rawFill);

  if (tip === 'krug') {
    return {
      tip,
      x: sketchNum(raw.x, 50, 0, 100),
      y: sketchNum(raw.y, 30, 0, 60),
      r: sketchNum(raw.r || raw.radius || raw.poluprecnik, 8, 1, 40),
      ispuna,
      boja,
      debljina
    };
  }
  if (tip === 'elipsa') {
    return {
      tip,
      x: sketchNum(raw.x, 50, 0, 100),
      y: sketchNum(raw.y, 30, 0, 60),
      rx: sketchNum(raw.rx || raw.radiusX, 14, 1, 45),
      ry: sketchNum(raw.ry || raw.radiusY, 8, 1, 30),
      ispuna,
      boja,
      debljina
    };
  }
  if (tip === 'pravougaonik') {
    const x = sketchNum(raw.x, 30, 0, 99);
    const y = sketchNum(raw.y, 20, 0, 59);
    return {
      tip,
      x,
      y,
      w: sketchNum(raw.w != null ? raw.w : (raw.width != null ? raw.width : raw.sirina), 24, 1, 100 - x),
      h: sketchNum(raw.h != null ? raw.h : (raw.height != null ? raw.height : raw.visina), 14, 1, 60 - y),
      ispuna,
      zaobljen: sketchTruthy(raw.zaobljen || raw.rounded || raw.zaobljeno),
      boja,
      debljina
    };
  }
  if (tip === 'poligon') {
    const tacke = sketchPoints(raw.tacke || raw.points || raw.vertices || raw.tackePoligona, 3, 12);
    if (!tacke) return null;
    return { tip, tacke, ispuna, boja, debljina };
  }
  if (tip === 'putanja') {
    const tacke = sketchPoints(raw.tacke || raw.points || raw.koordinate, 2, 30);
    if (!tacke) return null;
    return {
      tip,
      tacke,
      strelica: sketchTruthy(raw.strelica || raw.arrow),
      isprekidana: sketchTruthy(raw.isprekidana || raw.dashed),
      boja,
      debljina
    };
  }
  return {
    tip,
    x1: sketchNum(raw.x1, 20, 0, 100),
    y1: sketchNum(raw.y1, 30, 0, 60),
    x2: sketchNum(raw.x2, 80, 0, 100),
    y2: sketchNum(raw.y2, 30, 0, 60),
    isprekidana: sketchTruthy(raw.isprekidana || raw.dashed),
    boja,
    debljina
  };
}

function sketchWrap(text, width, maxLines) {
  const words = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= width) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    out[maxLines - 1] = out[maxLines - 1].slice(0, Math.max(1, width - 1)) + '…';
  }
  return out.map((line) => line.slice(0, width + 1));
}

function buildFallbackCrtez(planPloce, form) {
  const cjeline = planPloce && Array.isArray(planPloce.cjeline) ? planPloce.cjeline : [];
  const labels = [];
  for (const c of cjeline) {
    const s = asString(c && c.podnaslov);
    if (s && !labels.includes(s)) labels.push(s);
    if (labels.length === 4) break;
  }
  const defaults = ['Definicija', 'Princip rada', 'Primjena', 'Ključni pojmovi'];
  while (labels.length < 4) labels.push(defaults[labels.length]);
  const title = asString((planPloce && planPloce.naslov) || (form && form.tema)) || 'Tema časa';
  const titleLines = sketchWrap(title, 14, 4);
  const elementi = [];

  const boxes = [
    { x: 4, y: 38, w: 25, h: 14, color: 'svijetloplava', label: labels[0], ax: 29, ay: 45, bx: 36, by: 34 },
    { x: 4, y: 8, w: 25, h: 14, color: 'zelena', label: labels[1], ax: 29, ay: 15, bx: 36, by: 26 },
    { x: 71, y: 38, w: 25, h: 14, color: 'narandzasta', label: labels[2], ax: 71, ay: 45, bx: 64, by: 34 },
    { x: 71, y: 8, w: 25, h: 14, color: 'zlatna', label: labels[3], ax: 71, ay: 15, bx: 64, by: 26 }
  ];
  for (const b of boxes) {
    elementi.push({
      tip: 'pravougaonik', x: b.x, y: b.y, w: b.w, h: b.h,
      boja: b.color, ispuna: true, debljina: 1.8, zaobljen: true
    });
    const lines = sketchWrap(b.label, 13, 3);
    lines.forEach((line, i) => {
      elementi.push({
        tip: 'tekst',
        x: b.x + b.w / 2,
        y: b.y + b.h / 2 - ((lines.length - 1) / 2 - i) * 4.0,
        tekst: line, velicina: 2, bold: true, boja: 'tamna', poravnanje: 'centar', debljina: 1
      });
    });
    elementi.push({
      tip: 'strelica', x1: b.ax, y1: b.ay, x2: b.bx, y2: b.by,
      boja: 'siva', debljina: 1.8
    });
  }

  elementi.push({
    tip: 'pravougaonik', x: 36, y: 21, w: 28, h: 18,
    boja: 'plava', ispuna: true, debljina: 2.4, zaobljen: true
  });
  titleLines.forEach((line, i) => {
    elementi.push({
      tip: 'tekst',
      x: 50,
      y: 30 - ((titleLines.length - 1) / 2 - i) * 4.2,
      tekst: line, velicina: 2, bold: true, boja: 'tamna', poravnanje: 'centar', debljina: 1
    });
  });

  return {
    naslov: 'Konceptualna mapa: ' + title.slice(0, 70),
    opis: 'Pregled najvažnijih cjelina nastavne jedinice i njihove međusobne veze.',
    elementi,
    auto: true
  };
}

/* Normalizuje jedan crtež bez pravljenja rezervnog crteža. */
function parseCrtez(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const naslov = asString(r.naslov || r.title).replace(/\s+/g, ' ').slice(0, 90);
  const opis = asString(r.opis || r.description).replace(/\s+/g, ' ').slice(0, 220);
  const rawList = r.elementi != null ? r.elementi : (r.elements != null ? r.elements : r.items);
  const list = Array.isArray(rawList) ? rawList : [];
  const elementi = [];
  let shapes = 0;
  for (const item of list) {
    if (elementi.length >= 28) break;
    const el = normalizeSketchElement(item);
    if (el) {
      elementi.push(el);
      if (el.tip !== 'tekst') shapes++;
    }
  }
  const repaired = repairSketchLabels(elementi);
  const layoutIssues = repaired.length ? crtezLayoutIssues(repaired) : [];
  if (repaired.length >= 4 && shapes >= 2 && !layoutIssues.length) {
    return {
      crtez: { naslov: naslov || 'Crtež uz aktivnost nastavnika', opis, elementi: repaired, auto: false },
      issues: []
    };
  }
  return {
    crtez: null,
    issues: elementi.length
      ? (layoutIssues.length ? layoutIssues : ['crtež nema dovoljno elemenata'])
      : ['crtež nije vratio nijedan ispravan element']
  };
}

/* Crtež (ili više njih) može biti priložen unutar faze kao „crtez“ ili „crtezi“. */
function normalizePhaseCrtezi(rawItem) {
  const fields = rawItem ? [rawItem.crtez, rawItem.crtezi, rawItem.ilustracija, rawItem.illustration, rawItem.slika] : [];
  const list = [];
  for (const f of fields) {
    if (Array.isArray(f)) list.push(...f);
    else if (f && typeof f === 'object') list.push(f);
  }
  const crtezi = [];
  const issues = [];
  for (const raw of list) {
    if (crtezi.length >= 1) break;
    const parsed = parseCrtez(raw);
    if (parsed.crtez) crtezi.push(parsed.crtez);
    else issues.push(...parsed.issues);
  }
  return { crtezi, issues };
}

/* Biramo fazu u kojoj nastavnik najvjerovatnije objašnjava ili demonstrira gradivo
   (za rezervni crtež i za crteže koji nisu vezani za konkretnu fazu). */
function pickTeacherActivityPhase(artikulacija) {
  const list = Array.isArray(artikulacija) ? artikulacija : [];
  if (!list.length) return 0;
  const goodFaza = /(obrad|izlag|demonstr|objasnj|upoznav|analiz|konstruk|rjesav|izvodjen|izvod|primjen|vjezb|utvrdj|sadrzaj|nova gradiva)/;
  const badFaza = /(uvod|motivac|aktualiz|najav|cilj|evalua|provjer|zakljuc|zavrs|domac|odmor|organizac)/;
  const explainWords = /(objasnj|demonstr|prikaz|pokaz|crta|konstrui|analizir|izvodi|racun|rjesav|opisuj|definira|formulira|zapisuj|shem|nacrt|slik|uporedi|povezuje|tumac)/g;
  let best = 0;
  let bestScore = -Infinity;
  list.forEach((a, i) => {
    const faza = sketchNorm(a && a.faza);
    const items = Array.isArray(a && a.nastavnik) ? a.nastavnik : [];
    const text = sketchNorm(items.join(' '));
    let score = Math.min(40, text.length / 10);
    if (goodFaza.test(faza)) score += 30;
    if (badFaza.test(faza)) score -= 25;
    const hits = text.match(explainWords);
    if (hits) score += Math.min(24, hits.length * 4);
    if (i === 0 || i === list.length - 1) score -= 15;
    if (i > 0 && i < list.length - 1) score += 4;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

/* Pronalazi fazu iz opcionog indeksa (1-based) ili naziva. */
function phaseIndexFromHint(artikulacija, hint) {
  const h = sketchNorm(hint);
  if (!h || !Array.isArray(artikulacija)) return -1;
  const m = h.match(/\d+/);
  if (m) {
    const n = parseInt(m[0], 10);
    if (n >= 1 && n <= artikulacija.length) return n - 1;
  }
  for (let i = 0; i < artikulacija.length; i++) {
    const f = sketchNorm(artikulacija[i].faza);
    if (f && (f === h || f.includes(h) || h.includes(f))) return i;
  }
  return -1;
}

/* Svi crteži u pripremi, sa nazivom faze u kojoj se prikazuju. */
function prepSketches(prep) {
  const out = [];
  const faze = prep && Array.isArray(prep.artikulacija) ? prep.artikulacija : [];
  for (const a of faze) {
    const crtezi = a && Array.isArray(a.crtezi) ? a.crtezi : [];
    for (const crtez of crtezi) out.push({ faza: a.faza, crtez });
  }
  return out;
}

/* Vektorski prikaz crteža za HTML pregled (bez eksternih biblioteka). */
const SKETCH_CSS_COLORS = {
  plava: '#004987', svijetloplava: '#2f8fd0', zelena: '#23883f', narandzasta: '#d97706',
  zlatna: '#c8921a', crvena: '#b03030', tamna: '#1f2933', siva: '#6b7280', bijela: '#ffffff'
};
const SKETCH_TEXT_SIZES = { 1: 2.4, 2: 3.2, 3: 4.0, 4: 4.8 };

/* Granica za natpise u obliku (u jedinicama platna 100×60). */
function sketchTextWidth(text, size) {
  return Array.from(String(text || '')).length * size * 0.55;
}

/* Granice natpisa, presjek duži s pravougaonikom natpisa i sudari natpisa
   s oblicima. Zajedničko za provjeru rasporeda i automatsko podešavanje. */
function sketchTextBox(el) {
  const size = SKETCH_TEXT_SIZES[el.velicina] || SKETCH_TEXT_SIZES[2];
  const w = sketchTextWidth(el.tekst, size);
  const h = size * 1.25;
  let x0 = el.x - w / 2;
  if (el.poravnanje === 'lijevo') x0 = el.x;
  else if (el.poravnanje === 'desno') x0 = el.x - w;
  return { el, x0, x1: x0 + w, y0: el.y - h / 2, y1: el.y + h / 2, size };
}

function sketchSegHitsBox(x1, y1, x2, y2, b, pad) {
  const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
  // Brzo odbacivanje
  if (maxX < b.x0 - pad || minX > b.x1 + pad || maxY < b.y0 - pad || minY > b.y1 + pad) return false;
  const rx0 = b.x0 - pad, rx1 = b.x1 + pad, ry0 = b.y0 - pad, ry1 = b.y1 + pad;
  const dx = x2 - x1, dy = y2 - y1;
  // Liang–Barsky clipping
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - rx0, rx1 - x1, y1 - ry0, ry1 - y1];
  for (let k = 0; k < 4; k++) {
    if (p[k] === 0) { if (q[k] < 0) return false; continue; }
    const r = q[k] / p[k];
    if (p[k] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t0 <= t1;
}

function sketchTextShapeIssues(box, shapes, pad) {
  const issues = [];
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  for (const el of shapes) {
    if (!el) continue;
    if (el.tip === 'pravougaonik') {
      const rx0 = el.x, ry0 = el.y, rx1 = el.x + el.w, ry1 = el.y + el.h;
      const inside = box.x0 >= rx0 + 0.6 && box.x1 <= rx1 - 0.6 && box.y0 >= ry0 + 0.6 && box.y1 <= ry1 - 0.6;
      const hits = box.x0 < rx1 && box.x1 > rx0 && box.y0 < ry1 && box.y1 > ry0;
      if (hits && !inside && cx > rx0 - 1 && cx < rx1 + 1 && cy > ry0 - 1 && cy < ry1 + 1) {
        issues.push('natpis ne staje u oblik');
      }
    } else if (el.tip === 'krug' || el.tip === 'elipsa') {
      const rx = el.tip === 'krug' ? el.r : el.rx;
      const ry = el.tip === 'krug' ? el.r : el.ry;
      const dx = (cx - el.x) / (rx || 1), dy = (cy - el.y) / (ry || 1);
      if (dx * dx + dy * dy <= 1) {
        const corners = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]];
        const fits = corners.every(([px, py]) => {
          const ux = (px - el.x) / (rx || 1), uy = (py - el.y) / (ry || 1);
          return ux * ux + uy * uy <= 0.94;
        });
        if (!fits) issues.push('natpis ne staje u oblik');
      }
    } else if (el.tip === 'linija' || el.tip === 'strelica') {
      if (sketchSegHitsBox(el.x1, el.y1, el.x2, el.y2, box, pad)) issues.push('natpis prelazi liniju');
    } else if (el.tip === 'putanja' || el.tip === 'poligon') {
      const pts = Array.isArray(el.tacke) ? el.tacke : [];
      const n = pts.length;
      const edges = el.tip === 'poligon' ? n : n - 1;
      for (let k = 0; k < edges; k++) {
        const a = pts[k], b = pts[(k + 1) % n];
        if (a && b && sketchSegHitsBox(a[0], a[1], b[0], b[1], box, pad)) { issues.push('natpis prelazi liniju'); break; }
      }
    }
  }
  return issues;
}

/* Provjera rasporeda natpisa: izlaze li iz platna, preklapaju li se, staju li
   u oblik u kojem su smješteni i prelaze li linije/ivice. */
function crtezLayoutIssues(elementi) {
  const issues = [];
  const texts = [];
  for (const el of elementi) {
    if (!el || el.tip !== 'tekst') continue;
    const box = sketchTextBox(el);
    if (box.x0 < 0.5 || box.x1 > 99.5 || box.y0 < 0.5 || box.y1 > 59.5) {
      issues.push('natpisi izlaze iz platna');
    }
    texts.push(box);
  }

  const overlap = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 &&
    Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.4;
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (overlap(texts[i], texts[j])) { issues.push('natpisi se preklapaju'); i = texts.length; break; }
    }
  }

  const shapes = elementi.filter((el) => el && el.tip !== 'tekst');
  for (const t of texts) {
    issues.push(...sketchTextShapeIssues(t, shapes, 0.5));
  }
  return Array.from(new Set(issues));
}

/* Automatsko podešavanje natpisa: model često tačno nacrta oblik, ali natpis
   stavi tačno na liniju/tačku ili uz samu ivicu platna. Za svaki takav natpis
   tražimo najbližu slobodnu poziciju (unutar istog oblika ako je u njemu bio)
   koja ne izlazi iz platna, ne preklapa druge natpise i ne prelazi linije. */
function repairSketchLabels(elementi) {
  const out = elementi.map((el) => (el && el.tip === 'tekst' ? Object.assign({}, el) : el));
  const textIdxs = [];
  out.forEach((el, i) => { if (el && el.tip === 'tekst') textIdxs.push(i); });
  if (!textIdxs.length) return out;
  const shapes = out.filter((el) => el && el.tip !== 'tekst');
  const boxes = new Array(out.length).fill(null);
  const original = {};

  const insideRect = (box, el) =>
    box.x0 >= el.x + 0.6 && box.x1 <= el.x + el.w - 0.6 &&
    box.y0 >= el.y + 0.6 && box.y1 <= el.y + el.h - 0.6;
  const insideEllipse = (box, el) => {
    const rx = el.tip === 'krug' ? el.r : el.rx;
    const ry = el.tip === 'krug' ? el.r : el.ry;
    return [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].every(([px, py]) => {
      const ux = (px - el.x) / (rx || 1), uy = (py - el.y) / (ry || 1);
      return ux * ux + uy * uy <= 0.94;
    });
  };
  const containers = {};
  for (const i of textIdxs) {
    boxes[i] = sketchTextBox(out[i]);
    original[i] = boxes[i];
    containers[i] = shapes.filter((el) => {
      if (el.tip === 'pravougaonik') return insideRect(original[i], el);
      if (el.tip === 'krug' || el.tip === 'elipsa') return insideEllipse(original[i], el);
      return false;
    });
  }

  const shifts = [[0, 0]];
  for (const r of [1.5, 3, 4.5, 6, 8, 10, 12.5, 15, 18, 21]) {
    for (let k = 0; k < 24; k++) {
      const a = (Math.PI * 2 * k) / 24;
      shifts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  const boxOverlap = (a, b) =>
    Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 &&
    Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.4;

  const evaluate = (idx, dx, dy) => {
    const base = out[idx];
    const cand = Object.assign({}, base, {
      x: Math.round((base.x + dx) * 100) / 100,
      y: Math.round((base.y + dy) * 100) / 100
    });
    const box = sketchTextBox(cand);
    if (box.x0 < 0.5 || box.x1 > 99.5 || box.y0 < 0.5 || box.y1 > 59.5) return null;
    for (const c of containers[idx]) {
      if (!(c.tip === 'pravougaonik' ? insideRect(box, c) : insideEllipse(box, c))) return null;
    }
    let pen = Math.hypot(dx, dy);
    for (const j of textIdxs) {
      if (j !== idx && boxOverlap(box, boxes[j])) pen += 1200;
    }
    const conflicts = sketchTextShapeIssues(box, shapes, 0.5);
    for (const s of conflicts) pen += s === 'natpis prelazi liniju' ? 320 : 800;
    // Blagi bonus za dodatnu marginu od linija i ivica oblika.
    if (!conflicts.length && sketchTextShapeIssues(box, shapes, 1.1).length) pen += 8;
    return { cand, box, pen };
  };

  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const idx of textIdxs) {
      // Ispravne natpise ne diramo — pomjeramo samo one koji krše raspored.
      const cur = boxes[idx];
      const curBad = cur.x0 < 0.5 || cur.x1 > 99.5 || cur.y0 < 0.5 || cur.y1 > 59.5 ||
        textIdxs.some((j) => j !== idx && boxOverlap(cur, boxes[j])) ||
        sketchTextShapeIssues(cur, shapes, 0.5).length > 0;
      if (!curBad) continue;
      let best = null;
      for (const [dx, dy] of shifts) {
        const res = evaluate(idx, dx, dy);
        if (res && (!best || res.pen < best.pen - 1e-9)) best = res;
      }
      if (best) {
        if (best.cand.x !== out[idx].x || best.cand.y !== out[idx].y) changed = true;
        out[idx] = best.cand;
        boxes[idx] = best.box;
      }
    }
    if (!changed) break;
  }
  return out;
}

/* Vidljivi okvir crteža: stvarni sadržaj sa marginom, proširen na najmanje
   64×32 jedinice da se sitni crteži ne uvećavaju pretjerano, a da veliki
   prazni dijelovi platna ne ostavljaju prazninu u prikazu i PDF-u. */
function sketchContentBBox(elementi) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (ax, ay, bx, by) => {
    if (ax < x0) x0 = ax;
    if (ay < y0) y0 = ay;
    if (bx > x1) x1 = bx;
    if (by > y1) y1 = by;
  };
  for (const el of (elementi || [])) {
    if (!el || !el.tip) continue;
    if (el.tip === 'linija' || el.tip === 'strelica') {
      add(Math.min(el.x1, el.x2), Math.min(el.y1, el.y2), Math.max(el.x1, el.x2), Math.max(el.y1, el.y2));
    } else if (el.tip === 'putanja' || el.tip === 'poligon') {
      for (const p of (el.tacke || [])) add(p[0], p[1], p[0], p[1]);
    } else if (el.tip === 'krug') {
      add(el.x - el.r, el.y - el.r, el.x + el.r, el.y + el.r);
    } else if (el.tip === 'elipsa') {
      add(el.x - el.rx, el.y - el.ry, el.x + el.rx, el.y + el.ry);
    } else if (el.tip === 'pravougaonik') {
      add(el.x, el.y, el.x + el.w, el.y + el.h);
    } else if (el.tip === 'tekst') {
      const b = sketchTextBox(el);
      add(b.x0, b.y0, b.x1, b.y1);
    }
  }
  if (!isFinite(x0) || !isFinite(y0) || !isFinite(x1) || !isFinite(y1)) {
    return { x0: 0, y0: 0, x1: 100, y1: 60 };
  }
  const pad = 2.5;
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const w = Math.min(100, Math.max(x1 - x0, 64));
  const h = Math.min(60, Math.max(y1 - y0, 32));
  const vx = Math.min(Math.max(cx - w / 2, 0), 100 - w);
  const vy = Math.min(Math.max(cy - h / 2, 0), 60 - h);
  const r1 = (v) => Math.round(v * 10) / 10;
  return { x0: r1(vx), y0: r1(vy), x1: r1(vx + w), y1: r1(vy + h) };
}

function sketchCssColor(name) {
  return SKETCH_CSS_COLORS[name] || SKETCH_CSS_COLORS.plava;
}
function sketchFillAttrs(el) {
  if (!el.ispuna) return 'fill="none"';
  if (el.boja === 'bijela') return 'fill="#ffffff" fill-opacity="0.95"';
  return 'fill="' + sketchCssColor(el.boja) + '" fill-opacity="0.16"';
}
function sketchSvgStroke(el) {
  return 'stroke="' + sketchCssColor(el.boja) + '" stroke-width="' +
    (Math.round((0.18 + (Number(el.debljina) || 1.5) * 0.16) * 1000) / 1000) +
    '" stroke-linecap="round" stroke-linejoin="round"' +
    (el.isprekidana ? ' stroke-dasharray="2.4 1.8"' : '');
}
function sketchArrowSvg(x1, y1, x2, y2, boja) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.6) return '';
  const ux = dx / len;
  const uy = dy / len;
  const size = 2.5;
  const half = 1.25;
  const bx = x2 - ux * size;
  const by = y2 - uy * size;
  const pts = [
    x2.toFixed(1) + ',' + y2.toFixed(1),
    (bx - uy * half).toFixed(1) + ',' + (by + ux * half).toFixed(1),
    (bx + uy * half).toFixed(1) + ',' + (by - ux * half).toFixed(1)
  ].join(' ');
  return '<polygon points="' + pts + '" fill="' + sketchCssColor(boja) + '"/>';
}

function renderCrtezSvg(crtez) {
  if (!crtez || !Array.isArray(crtez.elementi)) return '';
  const e = escapeHtml;
  const label = e((crtez.naslov || 'Crtež uz aktivnost nastavnika') + (crtez.opis ? ' — ' + crtez.opis : ''));
  const parts = [];
  for (const el of crtez.elementi) {
    if (!el || !el.tip) continue;
    const stroke = sketchSvgStroke(el);
    switch (el.tip) {
      case 'linija':
        parts.push('<line x1="' + el.x1 + '" y1="' + el.y1 + '" x2="' + el.x2 + '" y2="' + el.y2 + '" ' + stroke + '/>');
        break;
      case 'strelica':
        parts.push('<line x1="' + el.x1 + '" y1="' + el.y1 + '" x2="' + el.x2 + '" y2="' + el.y2 + '" ' + stroke + '/>');
        parts.push(sketchArrowSvg(el.x1, el.y1, el.x2, el.y2, el.boja));
        break;
      case 'putanja': {
        if (!el.tacke || el.tacke.length < 2) break;
        const pts = el.tacke.map((p) => p[0] + ',' + p[1]).join(' ');
        parts.push('<polyline points="' + pts + '" fill="none" ' + stroke + '/>');
        if (el.strelica) {
          const n = el.tacke.length;
          parts.push(sketchArrowSvg(el.tacke[n - 2][0], el.tacke[n - 2][1], el.tacke[n - 1][0], el.tacke[n - 1][1], el.boja));
        }
        break;
      }
      case 'krug':
        parts.push('<circle cx="' + el.x + '" cy="' + el.y + '" r="' + el.r + '" ' + sketchFillAttrs(el) + ' ' + stroke + '/>');
        break;
      case 'elipsa':
        parts.push('<ellipse cx="' + el.x + '" cy="' + el.y + '" rx="' + el.rx + '" ry="' + el.ry + '" ' + sketchFillAttrs(el) + ' ' + stroke + '/>');
        break;
      case 'pravougaonik':
        parts.push('<rect x="' + el.x + '" y="' + el.y + '" width="' + el.w + '" height="' + el.h + '"' +
          (el.zaobljen ? ' rx="1.6"' : '') + ' ' + sketchFillAttrs(el) + ' ' + stroke + '/>');
        break;
      case 'poligon': {
        if (!el.tacke || el.tacke.length < 3) break;
        const pts = el.tacke.map((p) => p[0] + ',' + p[1]).join(' ');
        parts.push('<polygon points="' + pts + '" ' + sketchFillAttrs(el) + ' ' + stroke + '/>');
        break;
      }
      case 'tekst': {
        const size = SKETCH_TEXT_SIZES[el.velicina] || SKETCH_TEXT_SIZES[2];
        const anchor = el.poravnanje === 'lijevo' ? 'start' : el.poravnanje === 'desno' ? 'end' : 'middle';
        parts.push('<text x="' + el.x + '" y="' + el.y + '" text-anchor="' + anchor +
          '" dominant-baseline="central" font-family="Lora, Georgia, serif" font-size="' + size +
          '"' + (el.bold ? ' font-weight="700"' : '') + ' fill="' + sketchCssColor(el.boja) + '">' +
          e(el.tekst) + '</text>');
        break;
      }
      default:
        break;
    }
  }
  const bbox = sketchContentBBox(crtez.elementi);
  const vbW = Math.round((bbox.x1 - bbox.x0) * 10) / 10;
  const vbH = Math.round((bbox.y1 - bbox.y0) * 10) / 10;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + bbox.x0 + ' ' + bbox.y0 + ' ' + vbW + ' ' + vbH +
    '" preserveAspectRatio="xMidYMid meet" class="prep-figure-svg" role="img" aria-label="' + label + '">' +
    parts.join('') + '</svg>';
}

function normalizePrep(data, form) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Struktura pripreme nije ispravna.');
  }

  const c = data.ciljevi && typeof data.ciljevi === 'object' ? data.ciljevi : {};
  const ciljevi = {
    obrazovni: asItems(c.obrazovni),
    odgojni: asItems(c.odgojni),
    funkcionalni: asItems(c.funkcionalni)
  };
  if (!ciljevi.obrazovni.length) throw new Error('Nedostaju obrazovni ciljevi.');
  if (!ciljevi.odgojni.length) ciljevi.odgojni = ['Razvijati pozitivan odnos prema predmetu i učenju.'];
  if (!ciljevi.funkcionalni.length) ciljevi.funkcionalni = ['Primijeniti stečena znanja u novim situacijama.'];

  const kljucniPojmovi = (Array.isArray(data.kljucniPojmovi) ? data.kljucniPojmovi : [])
    .map((item) => {
      if (!item) return null;
      if (typeof item === 'string') {
        const s = asString(item);
        const m = s.match(/^([^:–—-]{2,60})\s*[:–—-]\s*(.+)$/);
        if (!m) return null;
        return { pojam: m[1].trim(), objasnjenje: m[2].trim() };
      }
      if (typeof item !== 'object') return null;
      const pojam = asString(item.pojam || item.naziv || item.termin);
      const objasnjenje = asString(item.objasnjenje || item.opis || item.definicija);
      if (!pojam && !objasnjenje) return null;
      return { pojam: pojam || 'Pojam', objasnjenje };
    })
    .filter(Boolean);

  const phaseRecords = [];
  for (const item of (Array.isArray(data.artikulacija) ? data.artikulacija : [])) {
    if (!item || typeof item !== 'object') continue;
    const faza = asString(item.faza);
    const trajanje = asInt(item.trajanje);
    const nastavnik = asItems(item.nastavnik);
    const ucenik = asItems(item.ucenik);
    if ((!nastavnik.length && !ucenik.length) || trajanje <= 0) continue;
    phaseRecords.push({
      phase: { faza: faza || 'Faza', trajanje, nastavnik, ucenik, crtezi: [] },
      raw: item
    });
  }
  const artikulacija = phaseRecords.map((rec) => rec.phase);
  if (artikulacija.length < 3) throw new Error('Artikulacija časa nije potpuna.');
  /* Zbir minuta faza uvijek svedi na stvarno trajanje časa (45 min po času). */
  const targetMinutes = Math.max(1, Math.min(4, parseInt(form && form.trajanjeCasa, 10) || 1)) * 45;
  const scaledDurations = scaleIntListToTotal(artikulacija.map((a) => a.trajanje), targetMinutes, 1);
  artikulacija.forEach((a, i) => { a.trajanje = scaledDurations[i]; });
  const ukupnoTrajanje = artikulacija.reduce((s, a) => s + a.trajanje, 0);

  const rawPlan = data.planPloce;
  const pp = rawPlan && typeof rawPlan === 'object' && !Array.isArray(rawPlan) ? rawPlan : {};
  const rawCjeline = Array.isArray(pp.cjeline) ? pp.cjeline : (Array.isArray(rawPlan) ? rawPlan : []);
  const cjeline = rawCjeline
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const podnaslov = asString(item.podnaslov || item.naslov);
      const stavke = asItems(item.stavke);
      if (!podnaslov && !stavke.length) return null;
      return { podnaslov: podnaslov || 'Cjelina', stavke };
    })
    .filter(Boolean);
  if (!cjeline.length) throw new Error('Nedostaje plan ploče.');
  const planPloce = {
    naslov: asString(pp.naslov) || form.tema,
    cjeline,
    kljucnaPoruka: asString(pp.kljucnaPoruka || pp.poruka || pp.zakljucak || '')
  };

  /* Ilustracije pripadaju aktivnosti nastavnika: svaka je vezana za fazu u kojoj
     nastavnik objašnjava ili demonstrira sadržaj koji crtež prikazuje. */
  const MAX_SKETCHES = 2;
  let totalSketches = 0;
  const sketchIssues = [];
  /* Ako je model crtež priložio u fazi u kojoj nastavnik objašnjava gradivo,
     ali crtež nije prošao provjeru rasporeda, rezervna konceptualna mapa ide
     u tu istu fazu (a ne u neku drugu). */
  let failedSketchPhaseIdx = -1;
  for (let pi = 0; pi < phaseRecords.length; pi++) {
    const rec = phaseRecords[pi];
    const parsed = normalizePhaseCrtezi(rec.raw);
    rec.phase.crtezi = parsed.crtezi.slice(0, Math.max(0, MAX_SKETCHES - totalSketches));
    totalSketches += rec.phase.crtezi.length;
    sketchIssues.push(...parsed.issues);
    if (!parsed.crtezi.length && parsed.issues.length && failedSketchPhaseIdx < 0) failedSketchPhaseIdx = pi;
  }
  /* Kompatibilnost sa starijim oblikom gdje je crtež bio na vrhu JSON-a:
     pridružujemo ga naznačenoj fazi ili fazi u kojoj nastavnik objašnjava gradivo. */
  const legacySketches = [];
  for (const key of ['crtez', 'crtezi', 'ilustracija', 'ilustracije', 'illustration']) {
    const v = data[key];
    if (Array.isArray(v)) legacySketches.push(...v);
    else if (v && typeof v === 'object') legacySketches.push(v);
  }
  for (const raw of legacySketches) {
    if (totalSketches >= MAX_SKETCHES) break;
    const parsed = parseCrtez(raw);
    if (!parsed.crtez) { sketchIssues.push(...parsed.issues); continue; }
    const hint = raw && (raw.faza || raw.fazaIndeks || raw.indeks || raw.phase || raw.phaseIndex);
    let idx = phaseIndexFromHint(artikulacija, hint);
    if (idx < 0) idx = pickTeacherActivityPhase(artikulacija);
    if (artikulacija[idx].crtezi.length >= 1) {
      idx = artikulacija.findIndex((a) => a.crtezi.length < 1);
      if (idx < 0) break;
    }
    artikulacija[idx].crtezi.push(parsed.crtez);
    totalSketches++;
  }
  if (totalSketches === 0) {
    const idx = (failedSketchPhaseIdx >= 0 && failedSketchPhaseIdx < artikulacija.length)
      ? failedSketchPhaseIdx
      : pickTeacherActivityPhase(artikulacija);
    const fallback = buildFallbackCrtez(planPloce, form);
    fallback.razlog = sketchIssues.length
      ? Array.from(new Set(sketchIssues)).join(', ')
      : 'crtež nije priložen ni u jednoj aktivnosti nastavnika';
    artikulacija[idx].crtezi.push(fallback);
  }

  const pitanja = (Array.isArray(data.pitanja) ? data.pitanja : [])
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const pitanje = asString(item.pitanje);
      if (!pitanje) return null;
      const bodovi = Math.max(1, asInt(item.bodovi) || 1);
      const tabela = normalizeQuestionTable(item.tabela || item.table || item.tablica);
      const tip = asString(item.tip).toLowerCase() || (tabela ? 'tabela' : 'kratki odgovor');
      const q = {
        pitanje,
        bodovi,
        odgovor: asString(item.odgovor),
        tip
      };
      if (tabela) q.tabela = tabela;
      return q;
    })
    .filter(Boolean);
  if (pitanja.length < 3) throw new Error('Nedostaju pitanja za radni listić.');
  /* Radni listić uvijek nosi tačno 25 bodova: ako je AI pogriješio u zbiru,
     bodovi se proporcionalno koriguju uz minimum 1 bod po pitanju. */
  const targetPoints = 25;
  const scaledPoints = scaleIntListToTotal(pitanja.map((q) => q.bodovi), targetPoints, 1);
  pitanja.forEach((q, i) => { q.bodovi = scaledPoints[i]; });
  const ukupnoBodova = pitanja.reduce((s, q) => s + q.bodovi, 0);

  const ev = data.evaluacija && typeof data.evaluacija === 'object' ? data.evaluacija : {};
  const kriteriji = asItems(ev.kriteriji);
  const poteskoce = (Array.isArray(ev.poteskoce) ? ev.poteskoce : [])
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const problem = asString(item.problem || item.poteskoca || item.izazov);
      const rjesenje = asString(item.rjesenje || item.resenje || item.strategija || item.pristup);
      if (!problem && !rjesenje) return null;
      return { problem, rjesenje };
    })
    .filter(Boolean);
  const napomene = asItems(ev.napomene);
  const legacyNapomene = asString(data.napomene);
  if (!napomene.length && legacyNapomene) napomene.push(legacyNapomene);
  const literatura = asItems(ev.literatura);

  return {
    ciljevi,
    kljucniPojmovi,
    metode: asItems(data.metode),
    obliciRada: asItems(data.obliciRada),
    sredstva: asItems(data.sredstva),
    korelacija: asItems(data.korelacija),
    artikulacija,
    planPloce,
    pitanja,
    domacaZadaca: asItems(data.domacaZadaca),
    evaluacija: { kriteriji, poteskoce, napomene, literatura },
    napomene: legacyNapomene,
    ukupnoTrajanje,
    ukupnoBodova
  };
}

function countMathInValue(value, key) {
  if (key === 'crtezi' || key === 'crtez' || key === 'razlog' || key === 'auto') return 0;
  if (typeof value === 'string') {
    let n = 0;
    for (const part of splitInlineMath(value)) {
      if (part.type === 'math' && sanitizeMathForLatex(part.value)) n++;
    }
    return n;
  }
  if (Array.isArray(value)) {
    let n = 0;
    for (const item of value) n += countMathInValue(item, '');
    return n;
  }
  if (value && typeof value === 'object') {
    let n = 0;
    for (const k of Object.keys(value)) n += countMathInValue(value[k], k);
    return n;
  }
  return 0;
}

function prepMathCount(prep) {
  return countMathInValue(prep, '');
}

function prepDetailScore(prep) {
  let score = 0;
  score += prep.ciljevi.obrazovni.length + prep.ciljevi.odgojni.length + prep.ciljevi.funkcionalni.length;
  score += prep.kljucniPojmovi.length * 2;
  prep.artikulacija.forEach((a) => { score += a.nastavnik.length + a.ucenik.length; });
  prep.planPloce.cjeline.forEach((c) => { score += c.stavke.length; });
  score += prep.pitanja.length * 2 + prep.domacaZadaca.length;
  score += Math.min(12, prepMathCount(prep));
  const ev = prep.evaluacija || {};
  score += (ev.kriteriji || []).length + (ev.poteskoce || []).length;
  score += (ev.napomene || []).length + (ev.literatura || []).length;
  prepSketches(prep).forEach(({ crtez }) => {
    if (crtez && !crtez.auto) score += 10 + Math.min(14, crtez.elementi.length);
  });
  return score;
}

/* Provjera minimalne popunjenosti i formula. Ako nešto nedostaje, upit se
   ponavlja još jednom sa spiskom onoga što treba dopuniti. */
function prepDetailIssues(prep) {
  const issues = [];
  const need = (label, n, min) => { if (n < min) issues.push(label + ' (' + n + '/' + min + ')'); };
  need('obrazovni ciljevi', prep.ciljevi.obrazovni.length, 7);
  need('odgojni ciljevi', prep.ciljevi.odgojni.length, 4);
  need('funkcionalni ciljevi', prep.ciljevi.funkcionalni.length, 4);
  need('ključni pojmovi', prep.kljucniPojmovi.length, 8);
  need('faze artikulacije', prep.artikulacija.length, 7);
  let nItems = 0;
  let uItems = 0;
  prep.artikulacija.forEach((a) => { nItems += a.nastavnik.length; uItems += a.ucenik.length; });
  need('stavke aktivnosti nastavnika', nItems, 26);
  need('stavke aktivnosti učenika', uItems, 18);
  need('cjeline plana ploče', prep.planPloce.cjeline.length, 6);
  let planItems = 0;
  prep.planPloce.cjeline.forEach((c) => { planItems += c.stavke.length; });
  need('stavke plana ploče', planItems, 22);
  if (!prep.planPloce.kljucnaPoruka) issues.push('ključna poruka plana ploče');
  need('formule u pripremi', prepMathCount(prep), 8);
  need('formule u planu ploče', countMathInValue(prep.planPloce, ''), 3);
  need('formule u radnom listiću', countMathInValue(prep.pitanja, ''), 1);
  need('pitanja', prep.pitanja.length, 9);
  if (prep.pitanja.some((q) => !q.odgovor)) issues.push('odgovori za sva pitanja');
  if (prep.pitanja.some((q) => /tabela|tablica/.test(q.tip) && !q.tabela)) {
    issues.push('tabela (kolone i redovi) za pitanje tipa „tabela“');
  }
  need('domaća zadaća', prep.domacaZadaca.length, 3);
  const ev = prep.evaluacija || {};
  need('kriteriji uspješnosti', (ev.kriteriji || []).length, 5);
  need('moguće poteškoće', (ev.poteskoce || []).length, 4);
  need('napomene za nastavnika', (ev.napomene || []).length, 4);
  need('literatura', (ev.literatura || []).length, 2);
  const sketches = prepSketches(prep);
  const hasCustomSketch = sketches.some(({ crtez }) => crtez && !crtez.auto && crtez.elementi.length >= 8);
  if (!hasCustomSketch) {
    const auto = sketches.find(({ crtez }) => crtez && crtez.auto);
    issues.push('crtež unutar aktivnosti nastavnika' + (auto && auto.crtez.razlog ? ' — ' + auto.crtez.razlog : ''));
  }
  return issues;
}

/* ==========================================================================
   HTML pregled pripreme
   ========================================================================== */

function renderPreview(prep, form) {
  const e = escapeHtml;

  /* Sav sadržaj u pregledu ide kroz rich(): običan tekst se escape-uje, a
     inline formule $...$ se prikazuju kao pravi matematički izrazi. */
  const rich = (value) => {
    const raw = typeof value === 'string' ? value : (value == null ? '' : String(value));
    if (!raw) return '';
    const cleaned = cleanInlineText(raw);
    let out = '';
    for (const part of splitInlineMath(cleaned)) {
      if (part.type === 'math') out += renderMathHtml(part.value);
      else out += e(part.value);
    }
    return out;
  };

  let sectionNo = 0;
  const h3 = (title) => '<h3>' + (++sectionNo) + '. ' + e(title) + '</h3>';
  const list = (arr) => '<ul>' +
    (arr && arr.length ? arr.map((x) => '<li>' + rich(x) + '</li>').join('') : '<li>—</li>') +
    '</ul>';
  const cellList = (arr) => {
    if (!arr || !arr.length) return '—';
    return '<ul class="cell-list">' + arr.map((x) => '<li>' + rich(x) + '</li>').join('') + '</ul>';
  };
  const inlineRow = (label, arr) =>
    '<div class="prep-inline"><b>' + e(label) + '</b> ' +
    (arr && arr.length ? arr.map(rich).join(', ') : '—') + '</div>';

  const questionTableHtml = (tabela) => {
    if (!tabela || !Array.isArray(tabela.kolone) || !tabela.kolone.length) return '';
    const cols = tabela.kolone;
    const rows = Array.isArray(tabela.redovi) ? tabela.redovi : [];
    return '<table class="prep-table prep-q-table"><thead><tr>' +
      cols.map((k) => '<th>' + rich(k) + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows.map((r) => '<tr>' +
        cols.map((_, ci) => {
          const cell = Array.isArray(r) ? (r[ci] || '') : '';
          if (!cell) return '<td class="q-blank">&nbsp;</td>';
          return '<td' + (ci === 0 ? ' class="q-row-label"' : '') + '>' + rich(cell) + '</td>';
        }).join('') +
        '</tr>').join('') +
      '</tbody></table>';
  };

  const figureHtml = (crtez) => {
    if (!crtez || !Array.isArray(crtez.elementi) || !crtez.elementi.length) return '';
    return '<figure class="prep-figure prep-figure-inline" data-auto="' + (crtez.auto ? '1' : '0') + '">' +
      '<div class="prep-figure-head">Ilustracija u aktivnosti nastavnika</div>' +
      '<div class="prep-figure-canvas">' + renderCrtezSvg(crtez) + '</div>' +
      '<figcaption><b>' + rich(crtez.naslov || 'Crtež') + '</b>' +
      (crtez.opis ? ' <span>' + rich(crtez.opis) + '</span>' : '') + '</figcaption>' +
      '</figure>';
  };

  const now = new Date();
  const dateStr =
    String(now.getDate()).padStart(2, '0') + '. ' +
    String(now.getMonth() + 1).padStart(2, '0') + '. ' +
    now.getFullYear() + '.';
  const metaPairs = [
    ['Škola', form.skola || '—'],
    ['Nastavnik', form.nastavnik || '—'],
    ['Predmet', form.predmet],
    ['Razred', form.razred],
    ['Tip časa', form.tipCasa],
    ['Trajanje', casLabel(form.trajanjeCasa) + ' · ' + prep.ukupnoTrajanje + ' min'],
    ['Broj učenika', String(form.brojUcenika)],
    ['Datum', dateStr]
  ];
  const metaHtml = metaPairs
    .map(([k, v]) => '<div><span class="k">' + e(k) + '</span><span>' + e(v) + '</span></div>')
    .join('');

  let html = '';
  html += '<div class="prep-kicker">Priprema za nastavni čas</div>';
  html += '<div class="prep-school">' + e(form.skola || '') + ' · Školska godina ' + e(getSchoolYear()) + '.</div>';
  html += '<div class="prep-title">Nastavna priprema</div>';
  html += '<div class="prep-subtitle">' + rich(form.tema) + ' — ' + e(form.predmet) + '</div>';
  html += '<div class="prep-meta">' + metaHtml + '</div>';

  html += h3('Metode, oblici rada i sredstva');
  html += '<div class="prep-box">' +
    inlineRow('Metode', prep.metode) +
    inlineRow('Oblici rada', prep.obliciRada) +
    inlineRow('Nastavna sredstva', prep.sredstva) +
    inlineRow('Korelacija', prep.korelacija) +
    '</div>';

  html += h3('Ciljevi nastavnog časa');
  html += '<div class="prep-box"><h5>Obrazovni ciljevi</h5>' + list(prep.ciljevi.obrazovni) + '</div>';
  html += '<div class="prep-box green"><h5>Odgojni ciljevi</h5>' + list(prep.ciljevi.odgojni) + '</div>';
  html += '<div class="prep-box gold"><h5>Funkcionalni ciljevi</h5>' + list(prep.ciljevi.funkcionalni) + '</div>';

  if (prep.kljucniPojmovi && prep.kljucniPojmovi.length) {
    html += h3('Ključni pojmovi');
    html += '<table class="prep-table"><colgroup><col style="width:24%"><col style="width:76%"></colgroup>' +
      '<thead><tr><th>Pojam</th><th>Objašnjenje</th></tr></thead><tbody>' +
      prep.kljucniPojmovi.map((k) =>
        '<tr><td class="faza">' + rich(k.pojam) + '</td><td>' + rich(k.objasnjenje || '—') + '</td></tr>'
      ).join('') +
      '</tbody></table>';
  }

  html += h3('Artikulacija nastavnog časa (' + prep.ukupnoTrajanje + ' minuta)');
  html += '<table class="prep-table prep-table-art"><colgroup><col style="width:16%"><col style="width:7%"><col style="width:38.5%"><col style="width:38.5%"></colgroup>' +
    '<thead><tr><th>Faza</th><th>Min</th><th>Aktivnost nastavnika</th><th>Aktivnost učenika</th></tr></thead><tbody>' +
    prep.artikulacija.map((a) =>
      '<tr><td class="faza">' + rich(a.faza) + '</td><td class="min">' + a.trajanje + '</td><td>' +
      cellList(a.nastavnik) + (a.crtezi || []).map(figureHtml).join('') + '</td><td>' + cellList(a.ucenik) + '</td></tr>'
    ).join('') +
    '</tbody></table>';

  html += h3('Plan ploče');
  html += '<div class="prep-box prep-plan-title"><h5>' + rich(prep.planPloce.naslov) + '</h5></div>';
  html += '<div class="prep-plan-grid">' + prep.planPloce.cjeline.map((c) =>
    '<div class="prep-box prep-plan-cell"><h5>' + rich(c.podnaslov) + '</h5>' + list(c.stavke) + '</div>'
  ).join('') + '</div>';
  if (prep.planPloce.kljucnaPoruka) {
    html += '<div class="prep-box gold"><h5>Ključno</h5><p class="prep-key-text">' + rich(prep.planPloce.kljucnaPoruka) + '</p></div>';
  }

  html += h3('Radni listić — provjera znanja');
  html += '<table class="prep-table prep-table-worksheet"><colgroup><col style="width:9%"><col style="width:79%"><col style="width:12%"></colgroup>' +
    '<thead><tr><th>R.B.</th><th>Pitanje</th><th>Bodovi</th></tr></thead><tbody>' +
    prep.pitanja.map((q, i) =>
      '<tr><td class="c">' + (i + 1) + '.</td><td>' + rich(q.pitanje) + questionTableHtml(q.tabela) + '</td><td class="c">' + q.bodovi + '</td></tr>'
    ).join('') +
    '</tbody></table>';
  html += '<div class="prep-inline prep-points-total"><b>Ukupno bodova</b> ' + prep.ukupnoBodova + '</div>';
  html += '<div class="prep-answer"><h5 style="font-family:\'DM Mono\',monospace;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--green);margin-bottom:6px">Rješenja za nastavnika</h5><ol>' +
    prep.pitanja.map((q) =>
      '<li>' + rich(q.odgovor || '—') + ' <em>(' + q.bodovi + ' ' + pointsWord(q.bodovi) + ')</em></li>'
    ).join('') +
    '</ol></div>';

  if (prep.domacaZadaca.length) {
    html += h3('Domaća zadaća');
    html += list(prep.domacaZadaca);
  }

  const ev = prep.evaluacija || {};
  const evKriteriji = ev.kriteriji || [];
  const evPoteskoce = ev.poteskoce || [];
  const evNapomene = ev.napomene || [];
  const evLiteratura = ev.literatura || [];
  if (evKriteriji.length || evPoteskoce.length || evNapomene.length || evLiteratura.length) {
    html += h3('Evaluacija i procjena uspješnosti');
    if (evKriteriji.length) {
      html += '<div class="prep-box green"><h5>Kriteriji uspješnosti</h5><p class="prep-lead">Čas je uspješan ako:</p>' + list(evKriteriji) + '</div>';
    }
    if (evPoteskoce.length) {
      html += '<table class="prep-table"><colgroup><col style="width:42%"><col style="width:58%"></colgroup>' +
        '<thead><tr><th>Moguća poteškoća</th><th>Rješenje / strategija</th></tr></thead><tbody>' +
        evPoteskoce.map((p) => '<tr><td>' + rich(p.problem || '—') + '</td><td>' + rich(p.rjesenje || '—') + '</td></tr>').join('') +
        '</tbody></table>';
    }
    if (evNapomene.length) {
      html += '<div class="prep-box gold"><h5>Napomene za nastavnika</h5>' + list(evNapomene) + '</div>';
    }
    if (evLiteratura.length) {
      html += '<div class="prep-box"><h5>Literatura</h5>' + list(evLiteratura) + '</div>';
    }
  } else if (prep.napomene) {
    html += h3('Napomene');
    html += '<p style="font-size:13.5px">' + rich(prep.napomene) + '</p>';
  }

  html += '<div class="prep-foot"><span>Generisano pomoću priprema.vercel.app</span><span>' + e(generatedMeta.filename || 'priprema') + '</span></div>';

  $('prepPreview').innerHTML = html;
}

/* ==========================================================================
   Generisanje
   ========================================================================== */

function readForm() {
  return {
    skola: val('skola'),
    nastavnik: val('nastavnik'),
    predmet: val('predmet'),
    tema: val('tema'),
    razred: val('razred'),
    brojUcenika: Math.max(1, Math.min(60, parseInt(val('brojUcenika'), 10) || 19)),
    tipCasa: val('tipCasa') || 'Obrada novog gradiva',
    trajanjeCasa: Math.max(1, Math.min(4, parseInt(val('trajanjeCasa'), 10) || 1)),
    napomene: val('napomene')
  };
}

function maxTokensForModel(providerId, model) {
  /* Detaljna priprema (9+ stranica) traži mnogo izlaznih tokena. */
  const m = String(model || '').toLowerCase();
  if (m === 'allam-2-7b') return 4096;
  if (m === 'liquid/lfm-3-1.7b:free') return 8000;
  if (m === 'ministral-8b-latest') return 8000;
  return 16000;
}

async function requestPreparedPrep(form, providerId, key, model) {
  const totalMinutes = form.trajanjeCasa * 45;
  const maxTokens = maxTokensForModel(providerId, model);
  let lastErr = null;
  let firstShort = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) setLoadingPct(40, 'Odgovor nije bio potpun — ponavljam upit...');
    else setLoadingPct(18, 'Slanje upita modelu ' + model + '...');

    const slowHint = setTimeout(() => {
      try {
        if ($('loadingOverlay').classList.contains('active')) {
          setLoadingPct(35, 'Model još generiše odgovor... sporiji besplatni modeli mogu potrajati i do nekoliko minuta.');
        }
      } catch (_) {}
    }, 30000);

    let data;
    try {
      data = await callAI({
        provider: providerId,
        apiKey: key || undefined,
        model,
        system: buildSystemPrompt(totalMinutes),
        prompt: buildUserPrompt(form, totalMinutes, attempt, lastErr ? lastErr.message : ''),
        maxTokens,
        temperature: 0.2,
        json: true
      });
    } catch (err) {
      /* Ako ponovni poziv ne uspije (npr. TPM limit), zadrži prvi odgovor
         ako je bio upotrebljiv, umjesto da cijelo generisanje propadne. */
      if (firstShort) return firstShort;
      throw err;
    } finally {
      clearTimeout(slowHint);
    }

    try {
      if (typeof data.content !== 'string' || !data.content.trim()) {
        throw new Error('AI nije vratio tekstualni odgovor.');
      }
      let prep;
      if (data.finishReason === 'length') {
        try {
          prep = normalizePrep(extractJson(data.content), form);
        } catch (_) {
          throw new Error('AI je skratio odgovor zbog ograničenja dužine. Pokušaj ponovo ili izaberi drugi model (npr. gemini-4-hydrogen).');
        }
      } else {
        prep = normalizePrep(extractJson(data.content), form);
      }

      const cutOff = data.finishReason === 'length';
      const issues = cutOff ? ['odgovor je prekinut zbog limita dužine'] : prepDetailIssues(prep);
      if (!issues.length) return prep;
      if (firstShort) {
        return prepDetailScore(prep) >= prepDetailScore(firstShort) ? prep : firstShort;
      }
      if (maxTokens <= 8000) {
        // Model sa malim izlaznim limitom — ne troši još jedan poziv uzalud.
        if (cutOff) {
          throw new Error('AI je skratio odgovor zbog ograničenja dužine. Pokušaj ponovo ili izaberi drugi model (npr. gemini-4-hydrogen).');
        }
        return prep;
      }
      firstShort = prep;
      if (attempt >= 2) return prep;
      throw new Error('Priprema je prekratka — potrebno je više detalja: ' + issues.join(', '));
    } catch (err) {
      lastErr = err;
      if (attempt >= 2) {
        if (firstShort) return firstShort;
        throw err;
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  throw lastErr || new Error('Generisanje nije uspjelo.');
}

function hideResults() {
  const sec = $('prepSection');
  if (sec) sec.classList.remove('visible');
  $('fallbackBox').style.display = 'none';
  $('pdfWrap').style.display = 'none';
  $('prepPreview').innerHTML = '';
  ['downloadPdfBtn', 'openPdfBtn', 'downloadTex'].forEach((id) => {
    const el = $(id);
    el.style.display = 'none';
    el.href = '#';
  });
  $('pdfFrame').src = 'about:blank';
  if (pdfObjectUrl) { URL.revokeObjectURL(pdfObjectUrl); pdfObjectUrl = null; }
  if (texObjectUrl) { URL.revokeObjectURL(texObjectUrl); texObjectUrl = null; }
  generatedLatex = '';
}

async function generatePriprema() {
  if ($('generateBtn').disabled) return;

  const form = readForm();
  const providerId = currentProvider;
  const key = val('apiKey');
  const model = val('model') || PROVIDERS[providerId].models[0];

  if (!form.predmet) {
    showStatus('error', 'Unesi naziv predmeta.');
    $('predmet').focus();
    return;
  }
  if (!form.tema) {
    showStatus('error', 'Unesi nastavnu jedinicu (temu).');
    $('tema').focus();
    return;
  }
  if (!form.razred) {
    showStatus('error', 'Unesi razred.');
    $('razred').focus();
    return;
  }
  if (!key && !serverConfigured[providerId]) {
    showStatus('error', 'Nema API ključa za ' + PROVIDERS[providerId].name + '. Zalijepi besplatan ključ u sekciji „AI provajder i API ključ“ iznad.');
    $('apiKey').focus();
    const apiSec = document.querySelector('.api-section');
    if (apiSec) apiSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  setLoading(true);
  showStatus('info', 'Generisanje je u toku...');
  showLoading();
  hideResults();

  try {
    setLoadingPct(10, 'Priprema podataka...');
    const prep = await requestPreparedPrep(form, providerId, key, model);

    setLoadingPct(62, 'Sastavljam LaTeX dokument...');
    await new Promise((r) => setTimeout(r, 30));

    const latex = buildLatex(prep, form);
    generatedLatex = latex;
    const filename = makeFilename(form.predmet, form.tema);
    generatedMeta = { filename, predmet: form.predmet, tema: form.tema };

    renderPreview(prep, form);

    const texBlob = new Blob([latex], { type: 'text/plain;charset=utf-8' });
    texObjectUrl = URL.createObjectURL(texBlob);
    const dlTex = $('downloadTex');
    dlTex.href = texObjectUrl;
    dlTex.download = filename + '.tex';
    dlTex.style.display = 'inline-flex';

    $('pdfWrap').style.display = 'none';
    $('fallbackBox').style.display = 'none';
    $('downloadPdfBtn').style.display = 'none';
    $('openPdfBtn').style.display = 'none';
    $('prepSection').classList.add('visible');
    $('prepSection').scrollIntoView({ behavior: 'smooth', block: 'start' });

    await compileAndShow(latex, form.predmet, form.tema, filename);
  } catch (err) {
    console.error(err);
    hideLoading();
    setLoading(false);
    showStatus('error', 'Greška: ' + (err && err.message ? err.message : String(err)));
    setTimeout(() => {
      try { $('statusBar').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
    }, 50);
  }
}

/* ==========================================================================
   PDF kompajliranje (ytotech + TeXLive fallback)
   ========================================================================== */

function timeoutSignal(ms) {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

async function isPDF(blob) {
  if (!blob || blob.size < 5) return false;
  const signature = await blob.slice(0, 5).text();
  return signature === '%PDF-';
}

function extractCompileError(text) {
  try {
    const data = JSON.parse(text);
    const detail = data.error || data.message || data.logs || data.description || text;
    return String(typeof detail === 'object' ? JSON.stringify(detail) : detail).slice(0, 700);
  } catch (_) {
    return String(text || '').replace(/\s+/g, ' ').slice(0, 700) || 'kompajler nije vratio detalje';
  }
}

async function compileAndShow(latex, predmet, tema, filename) {
  const errors = [];

  for (const compiler of ['pdflatex', 'xelatex', 'lualatex']) {
    const attempts = compiler === 'pdflatex' ? 2 : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        setLoadingPct(72, 'Kompajliranje PDF-a (' + compiler + (attempt > 1 ? ' — pokušaj ' + attempt : '') + ')...');
        const resp = await fetch('https://latex.ytotech.com/builds/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            compiler,
            resources: [{ main: true, content: latex }]
          }),
          signal: timeoutSignal(90000)
        });
        const contentType = resp.headers.get('content-type') || '';
        const resultBlob = await resp.blob();
        if (resp.ok && contentType.toLowerCase().includes('pdf') && await isPDF(resultBlob)) {
          showPDF(resultBlob, filename, predmet, tema);
          return;
        }
        const responseText = await resultBlob.text();
        const detail = responseText ? extractCompileError(responseText) : 'HTTP ' + resp.status;
        errors.push(compiler + ': ' + detail);
        if (attempt < attempts && resp.status !== 400 && resp.status !== 422) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        break;
      } catch (err) {
        errors.push(compiler + ': ' + (err && err.message ? err.message : String(err)));
        if (attempt < attempts) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        break;
      }
    }
  }

  // Rezervni kompajler: TeXLive.net
  try {
    setLoadingPct(84, 'Kompajliranje — TeXLive.net...');
    const fd = new FormData();
    fd.append('filecontents[]', latex);
    fd.append('filename[]', 'document.tex');
    fd.append('engine', 'pdflatex');
    fd.append('return', 'pdf');
    const resp2 = await fetch('https://texlive.net/cgi-bin/latexcgi', {
      method: 'POST',
      body: fd,
      signal: timeoutSignal(90000)
    });
    const blob2 = await resp2.blob();
    const ct2 = resp2.headers.get('content-type') || '';
    if (resp2.ok && ct2.toLowerCase().includes('pdf') && await isPDF(blob2)) {
      showPDF(blob2, filename, predmet, tema);
      return;
    }
    const txt = await blob2.text();
    errors.push('TeXLive: ' + (extractCompileError(txt) || 'HTTP ' + resp2.status));
  } catch (e2) {
    errors.push('TeXLive: ' + (e2 && e2.message ? e2.message : String(e2)));
  }

  setLoadingPct(100, 'Priprema je spremna, ali PDF nije napravljen.');
  setTimeout(() => {
    hideLoading();
    setLoading(false);
    showFallbackUI(filename, predmet, tema, errors);
    showStatus('error', 'PDF kompajliranje nije uspjelo, ali pregled i .tex fajl su spremni ispod.');
  }, 400);
}

function showPDF(blob, filename, predmet, tema) {
  if (pdfObjectUrl) URL.revokeObjectURL(pdfObjectUrl);
  pdfObjectUrl = URL.createObjectURL(blob);

  $('pdfFrame').src = pdfObjectUrl;
  $('pdfFilename').textContent = filename + '.pdf';

  const dlPdf = $('downloadPdfBtn');
  dlPdf.href = pdfObjectUrl;
  dlPdf.download = filename + '.pdf';
  dlPdf.style.display = 'inline-flex';

  const openBtn = $('openPdfBtn');
  openBtn.href = pdfObjectUrl;
  openBtn.style.display = 'inline-flex';

  $('fallbackBox').style.display = 'none';
  $('pdfWrap').style.display = 'block';
  $('prepSection').classList.add('visible');

  setLoadingPct(100, 'Gotovo!');
  setTimeout(() => {
    hideLoading();
    setLoading(false);
    showStatus('success', '✓ Priprema je generisana! Predmet: ' + predmet + ' — Tema: ' + tema + '. PDF je spreman za preuzimanje.');
    try { $('pdfWrap').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
  }, 500);
}

function showFallbackUI(filename, predmet, tema, errors) {
  $('pdfWrap').style.display = 'none';
  $('downloadPdfBtn').style.display = 'none';
  $('openPdfBtn').style.display = 'none';
  $('compileErrorText').textContent = errors && errors.length
    ? errors.join(' | ').slice(0, 1500)
    : 'Online kompajler nije vratio PDF. Pokušaj ponovo za nekoliko trenutaka.';
  $('fallbackBox').style.display = 'block';
  $('prepSection').classList.add('visible');
  try { $('prepSection').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
}

function openOverleaf() {
  if (!generatedLatex) return;
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = 'https://www.overleaf.com/docs';
  form.target = '_blank';
  const snip = document.createElement('input');
  snip.type = 'hidden';
  snip.name = 'snip';
  snip.value = generatedLatex;
  form.appendChild(snip);
  const name = document.createElement('input');
  name.type = 'hidden';
  name.name = 'snip_name';
  name.value = (generatedMeta.filename || 'priprema') + '.tex';
  form.appendChild(name);
  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
}

/* ==========================================================================
   Inicijalizacija
   ========================================================================== */

function bindEvents() {
  $('apiKey').addEventListener('input', () => {
    const key = val('apiKey');
    if (getRemember()) {
      if (key) safeSet(KEY_PREFIX + currentProvider, key);
      else safeRemove(KEY_PREFIX + currentProvider);
    }
    setTestResult('', '');
    updateKeyState();
  });

  $('rememberKey').addEventListener('change', () => {
    if (getRemember()) {
      safeSet(LS_REMEMBER, '1');
      const key = val('apiKey');
      if (key) safeSet(KEY_PREFIX + currentProvider, key);
    } else {
      safeSet(LS_REMEMBER, '0');
      PROVIDER_ORDER.forEach((id) => safeRemove(KEY_PREFIX + id));
    }
    updateKeyState();
  });

  $('clearKeyBtn').addEventListener('click', () => {
    safeRemove(KEY_PREFIX + currentProvider);
    $('apiKey').value = '';
    updateKeyState();
    setTestResult('Ključ je obrisan iz ovog preglednika.', 'ok');
  });

  $('keyToggle').addEventListener('click', () => {
    const input = $('apiKey');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('keyToggle').textContent = show ? 'Sakrij' : 'Prikaži';
  });

  const modelInput = $('model');
  modelInput.addEventListener('click', () => {
    const wasOpen = !$('modelList').hidden;
    openModelList(true);
    // Prvi klik otvara sve modele i označava trenutni naziv, pa kucanje
    // odmah pretražuje umjesto da dopisuje na postojeći model.
    if (!wasOpen) {
      try { modelInput.select(); } catch (_) {}
    }
  });
  modelInput.addEventListener('input', () => {
    const m = val('model');
    if (m) safeSet(MODEL_PREFIX + currentProvider, m);
    else safeRemove(MODEL_PREFIX + currentProvider);
    setTestResult('', '');
    openModelList(false);
  });
  modelInput.addEventListener('keydown', (e) => {
    const isOpen = !$('modelList').hidden;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        openModelList(true);
        if (modelActiveIdx < 0) setModelActive(0);
      } else {
        setModelActive(modelActiveIdx + 1);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openModelList(true);
        if (modelActiveIdx < 0) setModelActive(modelOptionNodes().length - 1);
      } else {
        setModelActive(modelActiveIdx < 0 ? modelOptionNodes().length - 1 : modelActiveIdx - 1);
      }
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setModelActive(0);
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setModelActive(modelOptionNodes().length - 1);
    } else if (e.key === 'Enter' && isOpen) {
      const opts = modelOptionNodes();
      if (modelActiveIdx >= 0 && opts[modelActiveIdx]) {
        e.preventDefault();
        chooseModel(opts[modelActiveIdx].dataset.value);
      } else {
        closeModelList();
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      closeModelList();
    } else if (e.key === 'Tab') {
      closeModelList();
    }
  });
  $('modelToggle').addEventListener('click', () => {
    const isOpen = !$('modelList').hidden;
    if (isOpen) closeModelList();
    else {
      try { modelInput.focus({ preventScroll: true }); } catch (_) { modelInput.focus(); }
      openModelList(true);
    }
  });
  $('modelList').addEventListener('mousedown', (e) => {
    if (e.target.closest('.model-option')) e.preventDefault();
  });
  $('modelList').addEventListener('click', (e) => {
    const opt = e.target.closest('.model-option');
    if (opt) chooseModel(opt.dataset.value);
  });
  document.addEventListener('click', (e) => {
    const combo = $('modelCombo');
    if (combo && !combo.contains(e.target)) closeModelList();
  });

  $('testKeyBtn').addEventListener('click', testKey);
  $('refreshModelsBtn').addEventListener('click', () => refreshModels());
  $('generateBtn').addEventListener('click', generatePriprema);
  $('overleafBtn').addEventListener('click', openOverleaf);
}

function initApp() {
  initParticles();
  renderProviderButtons();
  $('rememberKey').checked = safeGet(LS_REMEMBER) !== '0';
  const savedProvider = safeGet(LS_PROVIDER);
  currentProvider = PROVIDERS[savedProvider] ? savedProvider : DEFAULT_PROVIDER;
  selectProvider(currentProvider, false);
  bindEvents();
  loadServerStatus();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
