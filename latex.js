/* ==========================================================================
   latex.js — pomoćne funkcije za tekst, Unicode → LaTeX i izgradnju .tex dokumenta
   ========================================================================== */

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function getSchoolYear() {
  const d = new Date();
  const y = d.getFullYear();
  return d.getMonth() >= 8 ? y + '/' + (y + 1) : (y - 1) + '/' + y;
}

function casLabel(n) {
  if (n === 1) return '1 čas';
  if (n >= 2 && n <= 4) return n + ' časa';
  return n + ' časova';
}

function pointsWord(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'bod';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'boda';
  return 'bodova';
}

function makeFilename(predmet, tema) {
  const raw = 'priprema_' + String(predmet || '') + '_' + String(tema || '');
  const clean = raw
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
    .slice(0, 80)
    .replace(/_+$/g, '');
  return clean || 'priprema';
}

/* Uklanja reasoning blokove, markdown i najčešće LaTeX fragmente iz AI teksta. */
function cleanInlineText(input) {
  let s = String(input == null ? '' : input);
  s = s.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, ' ');
  s = s.replace(/^\s*```[a-zA-Z]*\s*/, '').replace(/\s*```\s*$/, ' ');

  // LaTeX fragmenti → čitljiv običan tekst / Unicode (ako ih model ipak vrati)
  s = s.replace(/\\(?:text|textbf|textit|textrm|mathrm|mathbf|textsc|textsuperscript|textsubscript)\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
  s = s
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\div\b/g, '÷')
    .replace(/\\rightarrow\b|\\to\b/g, '→')
    .replace(/\\leftarrow\b/g, '←')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\leq?\b/g, '≤')
    .replace(/\\geq?\b/g, '≥')
    .replace(/\\neq?\b/g, '≠')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\Delta\b/g, 'Δ');
  s = s.replace(/\\\(|\\\)|\\\[|\\\]/g, '');

  // Markdown
  s = s.replace(/\*\*([^*]+)\*\*/g, '$1');
  s = s.replace(/__([^_]+)__/g, '$1');
  s = s.replace(/`([^`]+)`/g, '$1');
  s = s.replace(/^\s*#{1,6}\s+/gm, '');

  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^\s*[-*•·]\s+/, '');
  return s;
}

/* Unicode simboli koje pdfLaTeX ne može direktno prikazati → LaTeX komande. */
const TEX_UNICODE = {
  '→': '$\\rightarrow$', '←': '$\\leftarrow$', '↔': '$\\leftrightarrow$',
  '⇒': '$\\Rightarrow$', '⇐': '$\\Leftarrow$', '⇔': '$\\Leftrightarrow$',
  '↑': '$\\uparrow$', '↓': '$\\downarrow$',
  '≈': '$\\approx$', '≠': '$\\neq$', '≤': '$\\leq$', '≥': '$\\geq$',
  '≪': '$\\ll$', '≫': '$\\gg$', '≡': '$\\equiv$', '∝': '$\\propto$',
  '∞': '$\\infty$', '∑': '$\\sum$', '∏': '$\\prod$', '∫': '$\\int$',
  '∂': '$\\partial$', '∆': '$\\Delta$', 'Δ': '$\\Delta$', '∇': '$\\nabla$', '√': '$\\surd$',
  '±': '$\\pm$', '∓': '$\\mp$', '×': '$\\times$', '÷': '$\\div$',
  '·': '$\\cdot$', '∙': '$\\cdot$', 'µ': '$\\mu$', '−': '$-$',
  '–': '--', '—': '---', '‐': '-', '‑': '-', '…': '\\ldots{}', '•': '\\textbullet{}', '‰': '\\textperthousand{}',
  '„': ',,', '“': "''", '”': "''", '‘': '`', '’': "'", '‚': ',',
  '°': '$^\\circ$',
  '²': '\\textsuperscript{2}', '³': '\\textsuperscript{3}', '¹': '\\textsuperscript{1}',
  '⁰': '\\textsuperscript{0}', '⁴': '\\textsuperscript{4}', '⁵': '\\textsuperscript{5}',
  '⁶': '\\textsuperscript{6}', '⁷': '\\textsuperscript{7}', '⁸': '\\textsuperscript{8}',
  '⁹': '\\textsuperscript{9}',
  '₀': '\\textsubscript{0}', '₁': '\\textsubscript{1}', '₂': '\\textsubscript{2}',
  '₃': '\\textsubscript{3}', '₄': '\\textsubscript{4}', '₅': '\\textsubscript{5}',
  '₆': '\\textsubscript{6}', '₇': '\\textsubscript{7}', '₈': '\\textsubscript{8}',
  '₉': '\\textsubscript{9}',
  'α': '$\\alpha$', 'β': '$\\beta$', 'γ': '$\\gamma$', 'δ': '$\\delta$',
  'ε': '$\\varepsilon$', 'ζ': '$\\zeta$', 'η': '$\\eta$', 'θ': '$\\theta$',
  'ι': '$\\iota$', 'κ': '$\\kappa$', 'λ': '$\\lambda$', 'μ': '$\\mu$',
  'ν': '$\\nu$', 'ξ': '$\\xi$', 'π': '$\\pi$', 'ρ': '$\\rho$',
  'σ': '$\\sigma$', 'ς': '$\\varsigma$', 'τ': '$\\tau$', 'υ': '$\\upsilon$',
  'φ': '$\\varphi$', 'χ': '$\\chi$', 'ψ': '$\\psi$', 'ω': '$\\omega$',
  'Γ': '$\\Gamma$', 'Θ': '$\\Theta$', 'Λ': '$\\Lambda$', 'Ξ': '$\\Xi$',
  'Π': '$\\Pi$', 'Σ': '$\\Sigma$', 'Υ': '$\\Upsilon$', 'Φ': '$\\Phi$',
  'Ψ': '$\\Psi$', 'Ω': '$\\Omega$',
  '✓': '$\\checkmark$', '✔': '$\\checkmark$', '✗': '$\\times$', '✘': '$\\times$',
  '★': '$\\star$', '☆': '$\\star$',
  '∈': '$\\in$', '∉': '$\\notin$', '⊂': '$\\subset$', '⊆': '$\\subseteq$',
  '∪': '$\\cup$', '∩': '$\\cap$', '∅': '$\\emptyset$', '∀': '$\\forall$',
  '∃': '$\\exists$', '∠': '$\\angle$', '⊥': '$\\perp$', '∥': '$\\parallel$',
  '∼': '$\\sim$', '≅': '$\\cong$', '≃': '$\\simeq$',
  'ℝ': '$\\mathbb{R}$', 'ℕ': '$\\mathbb{N}$', 'ℤ': '$\\mathbb{Z}$',
  '⟨': '$\\langle$', '⟩': '$\\rangle$', '℃': '$^\\circ$C', '℉': '$^\\circ$F',
  '№': 'No.', '™': 'TM', '©': '\\copyright{}', '®': '\\textregistered{}'
};

function texEscapeChar(ch) {
  switch (ch) {
    case '\\': return '\\textbackslash{}';
    case '{': return '\\{';
    case '}': return '\\}';
    case '&': case '%': case '$': case '#': case '_': return '\\' + ch;
    case '~': return '\\textasciitilde{}';
    case '^': return '\\textasciicircum{}';
    case '<': return '\\textless{}';
    case '>': return '\\textgreater{}';
    case '|': return '\\textbar{}';
    case '"': return '\\textquotedbl{}';
    case '`': return '\\textasciigrave{}';
    default: return ch;
  }
}

/* Siguran tekst za LaTeX (čuva hrvatske/bosanske znakove, mapira simbole). */
function texText(input) {
  const s = cleanInlineText(input);
  let out = '';
  for (const ch of s) {
    if (Object.prototype.hasOwnProperty.call(TEX_UNICODE, ch)) {
      const mapped = TEX_UNICODE[ch];
      if (out.endsWith('$') && mapped.startsWith('$')) out += '{}';
      out += mapped;
      continue;
    }
    const cp = ch.codePointAt(0);
    if (cp === 0x00a0) { out += ' '; continue; }
    if (cp > 0x7f) {
      // Bosanski/hrvatski znakovi
      if ('čćžšđČĆŽŠĐ'.indexOf(ch) !== -1) { out += ch; continue; }
      // Latin-1 dopunjeni znakovi (é, ö, ñ, ü, ß...) — podržani uz inputenc + T1
      if (cp >= 0xa1 && cp <= 0xff && cp !== 0xad) { out += ch; continue; }
      // Ostalo (emoji, retki simboli) preskačemo da pdfLaTeX ne bi pucao
      continue;
    }
    out += texEscapeChar(ch);
  }
  return out;
}

const SKETCH_TEX_COLORS = {
  plava: 'sketchblue', svijetloplava: 'sketchlightblue', zelena: 'sketchgreen',
  narandzasta: 'sketchorange', zlatna: 'sketchgold', crvena: 'sketchred',
  tamna: 'sketchdark', siva: 'sketchgray', bijela: 'white'
};

function sketchTexNum(v, def) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : def;
}
function sketchTexColor(name) {
  return SKETCH_TEX_COLORS[name] || SKETCH_TEX_COLORS.plava;
}
/* Veličine natpisa su u jedinicama platna 100×60 (1 jedinica = 0,1 cm u
   nepovećanoj TikZ slici), pa se tekst skalira zajedno sa crtežom i nikad se
   ne razlijeva preko oblika kao fiksni \footnotesize. */
const SKETCH_TEX_TEXT_SIZES = { 1: 2.4, 2: 3.2, 3: 4.0, 4: 4.8 };
function sketchTexFontPt(units) {
  return (units * 2.83465).toFixed(1);
}
function sketchTexLineWidth(d) {
  const units = 0.18 + Math.max(0.5, Math.min(3, Number(d) || 1.5)) * 0.16;
  return (units * 2.83465).toFixed(2).replace(/0+$/, '').replace(/\.$/, '') + 'pt';
}

/* Siguran TikZ crtež iz normalizovanih vektorskih primitiva (kanva 100×60).
   Slika se crta u jedinicama 0,1 cm (10×6 cm), a u fazi se proporcionalno
   smanjuje kroz \resizebox na širinu ćelije — tako su oblici i natpisi u
   istom odnosu kao u SVG pregledu. */
function buildSketchTikz(sketch) {
  const elements = sketch && Array.isArray(sketch.elementi) ? sketch.elementi : [];
  if (!elements.length) return '';
  const lines = ['\\begin{tikzpicture}[x=0.1cm,y=-0.1cm,line cap=round,line join=round]'];
  lines.push('  \\useasboundingbox (0,0) rectangle (100,60);');
  const arrowTip = '-{Latex[length=2.4mm,width=1.8mm]}';
  const fillOf = (el, color) => {
    if (!el.ispuna) return '';
    return el.boja === 'bijela' ? 'fill=white' : 'fill=' + color + '!18';
  };
  const drawOpts = (el, color, extra) => {
    const opts = ['draw=' + color, 'line width=' + sketchTexLineWidth(el.debljina)];
    const fill = fillOf(el, color);
    if (fill) opts.push(fill);
    if (el.isprekidana) opts.push('dashed');
    if (el.zaobljen) opts.push('rounded corners=1.6mm');
    if (extra) opts.push(extra);
    return opts.join(', ');
  };

  for (const el of elements) {
    if (!el || !el.tip) continue;
    const color = sketchTexColor(el.boja);
    if (el.tip === 'linija' || el.tip === 'strelica') {
      const extra = el.tip === 'strelica' ? arrowTip : '';
      lines.push('  \\draw[' + drawOpts(el, color, extra) + '] (' +
        sketchTexNum(el.x1, 20) + ',' + sketchTexNum(el.y1, 30) + ') -- (' +
        sketchTexNum(el.x2, 80) + ',' + sketchTexNum(el.y2, 30) + ');');
      continue;
    }
    if (el.tip === 'putanja') {
      const pts = Array.isArray(el.tacke) ? el.tacke : [];
      if (pts.length < 2) continue;
      const extra = el.strelica ? arrowTip : '';
      const coords = pts.map((p) => '(' + sketchTexNum(p[0], 0) + ',' + sketchTexNum(p[1], 0) + ')').join(' -- ');
      lines.push('  \\draw[' + drawOpts(el, color, extra) + '] ' + coords + ';');
      continue;
    }
    if (el.tip === 'krug') {
      lines.push('  \\draw[' + drawOpts(el, color) + '] (' + sketchTexNum(el.x, 50) + ',' + sketchTexNum(el.y, 30) +
        ') circle[radius=' + sketchTexNum(el.r, 8) + '];');
      continue;
    }
    if (el.tip === 'elipsa') {
      lines.push('  \\draw[' + drawOpts(el, color) + '] (' + sketchTexNum(el.x, 50) + ',' + sketchTexNum(el.y, 30) +
        ') ellipse[x radius=' + sketchTexNum(el.rx, 14) + ', y radius=' + sketchTexNum(el.ry, 8) + '];');
      continue;
    }
    if (el.tip === 'pravougaonik') {
      const x = sketchTexNum(el.x, 30);
      const y = sketchTexNum(el.y, 20);
      const w = sketchTexNum(el.w, 24);
      const h = sketchTexNum(el.h, 14);
      lines.push('  \\draw[' + drawOpts(el, color) + '] (' + x + ',' + y + ') rectangle (' + (x + w) + ',' + (y + h) + ');');
      continue;
    }
    if (el.tip === 'poligon') {
      const pts = Array.isArray(el.tacke) ? el.tacke : [];
      if (pts.length < 3) continue;
      const coords = pts.map((p) => '(' + sketchTexNum(p[0], 0) + ',' + sketchTexNum(p[1], 0) + ')').join(' -- ');
      lines.push('  \\draw[' + drawOpts(el, color) + '] ' + coords + ' -- cycle;');
      continue;
    }
    if (el.tip === 'tekst') {
      const label = texText(el.tekst || '');
      if (!label) continue;
      const anchor = el.poravnanje === 'lijevo' ? 'west' : el.poravnanje === 'desno' ? 'east' : 'center';
      const sizeIdx = Math.max(1, Math.min(4, Math.round(Number(el.velicina) || 2)));
      const units = SKETCH_TEX_TEXT_SIZES[sizeIdx];
      const fpt = sketchTexFontPt(units);
      const lpt = sketchTexFontPt(units * 1.2);
      lines.push('  \\node[anchor=' + anchor + ', inner sep=0.4pt] at (' + sketchTexNum(el.x, 50) + ',' + sketchTexNum(el.y, 30) +
        ') {\\color{' + color + '}\\fontsize{' + fpt + 'pt}{' + lpt + 'pt}\\selectfont' + (el.bold ? '\\bfseries' : '') + ' ' + label + '};');
    }
  }
  lines.push('\\end{tikzpicture}');
  return lines.join('\n');
}

function buildLatex(prep, form) {
  const rawSchool = form.skola || 'Škola';
  const shortSchool = rawSchool.length > 36 ? rawSchool.slice(0, 35).trim() + '…' : rawSchool;
  const schoolHeader = texText(shortSchool);
  const teacher = texText(form.nastavnik || 'Nastavnik');
  const subject = texText(form.predmet);
  const topic = texText(form.tema);
  const classYear = texText(form.razred);
  const lessonType = texText(form.tipCasa);
  const studentCount = String(form.brojUcenika);
  const schoolYear = getSchoolYear();
  const durationShort = casLabel(form.trajanjeCasa) + ' (' + prep.ukupnoTrajanje + ' min)';

  const arr = (v) => (Array.isArray(v) ? v.filter((x) => String(x == null ? '' : x).trim()) : (v ? [v] : []));
  const texEndRow = (cells) => '    ' + cells.join(' & ') + ' \\\\';

  const listItems = (items, indent = '    ') => {
    const a = arr(items);
    return a.length ? a.map((x) => indent + '\\item ' + texText(x)).join('\n') : indent + '\\item ---';
  };
  const joinTex = (items) => {
    const a = arr(items);
    return a.length ? a.map(texText).join(', ') : '---';
  };
  const cellList = (items) => {
    const a = arr(items);
    if (!a.length) return '---';
    return String.raw`\begin{itemize}[nosep,leftmargin=1.0em,topsep=1pt,itemsep=1.5pt,parsep=0pt,partopsep=0pt,font=\footnotesize]
` + a.map((x) => String.raw`\item ` + texText(x)).join('\n') + '\n' + String.raw`\end{itemize}`;
  };
  const boxList = (items) => {
    const a = arr(items);
    if (!a.length) return '---';
    return String.raw`\begin{itemize}[nosep,leftmargin=1.0em,topsep=1pt,itemsep=1pt,parsep=0pt,partopsep=0pt,font=\scriptsize]
` + a.map((x) => String.raw`\item ` + texText(x)).join('\n') + '\n' + String.raw`\end{itemize}`;
  };

  const methodRows = [
    ['Metode', prep.metode],
    ['Oblici rada', prep.obliciRada],
    ['Nastavna sredstva', prep.sredstva]
  ]
    .concat(prep.korelacija && prep.korelacija.length ? [['Korelacija', prep.korelacija]] : [])
    .map((row) => texEndRow(['\\textbf{' + row[0] + ':}', joinTex(row[1])]) + '\n    \\hline')
    .join('\n');

  const termRows = arr(prep.kljucniPojmovi)
    .map((k) => texEndRow(['\\textbf{' + texText(k.pojam) + '}', texText(k.objasnjenje || '---')]) + '\n    \\hline')
    .join('\n');

  const termSection = arr(prep.kljucniPojmovi).length
    ? String.raw`

% ==================== KLJUČNI POJMOVI ====================
\section{Ključni pojmovi}

\begin{tcolorbox}[colback=white, colframe=secondaryblue, title={\faStickyNote\ KLJUČNI POJMOVI}, fonttitle=\bfseries\small, breakable]
\renewcommand{\arraystretch}{1.3}
\small
\begin{tabularx}{\linewidth}{|>{\raggedright\arraybackslash}p{3.5cm}|>{\raggedright\arraybackslash}X|}
    \hline
    \rowcolor{secondaryblue!15}
    \textbf{Pojam} & \textbf{Objašnjenje} \\
    \hline
${termRows}
\end{tabularx}
\end{tcolorbox}
\normalsize`
    : '';

  /* Crtež se crta unutar ćelije „AKTIVNOST NASTAVNIKA“ u fazi u kojoj nastavnik
     objašnjava ili demonstrira prikazani sadržaj (nikako kao zasebna sekcija). */
  const phaseIllustration = (sketch) => {
    if (!sketch || !Array.isArray(sketch.elementi) || !sketch.elementi.length) return '';
    const sketchTikz = buildSketchTikz(sketch);
    if (!sketchTikz) return '';
    /* Bez minipage/fcolorbox unutar ćelije tabele: obični paragrafi i rule
       obezbjeđuju da tabela tačno izračuna visinu reda i ne siječe natpis. */
    return String.raw`
\par\vspace{5pt}
\noindent{\color{primaryblue!45}\rule{\linewidth}{0.6pt}}\par
\vspace{2pt}
{\centering\scriptsize\bfseries\color{primaryblue}\faLightbulb\ ILUSTRACIJA U AKTIVNOSTI NASTAVNIKA\par}
{\centering\scriptsize\bfseries ${texText(sketch.naslov || 'Crtež')}\par}
\vspace{2pt}
\noindent\makebox[\linewidth][c]{\resizebox{0.90\linewidth}{!}{${sketchTikz}}}\par
${sketch.opis ? '\\vspace{1pt}{\\scriptsize\\itshape ' + texText(sketch.opis) + '\\par}\n' : ''}\vspace{1pt}
\noindent{\color{primaryblue!45}\rule{\linewidth}{0.6pt}}\par
\vspace{2pt}`;
  };

  const scheduleRows = prep.artikulacija
    .map((a, i) => texEndRow([String(i + 1), texText(a.faza), a.trajanje + ' min']) + '\n    \\hline')
    .join('\n');

  /* Cijela faza (naslov + tabela + eventualna ilustracija) je jedan neprelomljiv
     blok, pa naslov faze nikad ne ostane sam na dnu stranice, a red tabele se
     uvijek ispravno izmjeri i uokviri oko ilustracije. */
  const artSections = prep.artikulacija
    .map((a) => String.raw`
\noindent\begin{minipage}{\linewidth}
\subsection{${texText(a.faza)} (${a.trajanje} min)}
\renewcommand{\arraystretch}{1.3}
\small
\noindent\begin{tabularx}{\linewidth}{|>{\raggedright\arraybackslash}X|>{\raggedright\arraybackslash}X|}
    \hline
    \rowcolor{primaryblue}
    \textcolor{white}{\textbf{AKTIVNOST NASTAVNIKA}} & \textcolor{white}{\textbf{AKTIVNOST UČENIKA}} \\
    \hline
    ${cellList(a.nastavnik)}${(a.crtezi || []).map(phaseIllustration).join('')} & ${cellList(a.ucenik)} \\
    \hline
\end{tabularx}
\normalsize
\end{minipage}\par
\vspace{4pt}
`)
    .join('\n');

  const planBox = (c) => String.raw`\begin{tcolorbox}[colback=white,colframe=primaryblue!60,boxrule=0.8pt,arc=2pt,left=4pt,right=4pt,top=3pt,bottom=3pt,title={${texText(c.podnaslov)}},fonttitle=\bfseries\small\color{primaryblue},colbacktitle=primaryblue!10]
${boxList(c.stavke)}
\end{tcolorbox}`;

  const planRows = [];
  const planCjeline = (prep.planPloce && prep.planPloce.cjeline) || [];
  for (let i = 0; i < planCjeline.length; i += 2) {
    const left = planBox(planCjeline[i]);
    const right = planCjeline[i + 1] ? planBox(planCjeline[i + 1]) : '';
    planRows.push(String.raw`\noindent\begin{tabularx}{\linewidth}{>{\raggedright\arraybackslash}X>{\raggedright\arraybackslash}X}
${left}
&
${right}
\end{tabularx}\par\vspace{2pt}`);
  }
  const planGrid = planRows.join('\n');
  const planTitle = prep.planPloce && prep.planPloce.naslov
    ? ' — ' + texText(String(prep.planPloce.naslov).toLocaleUpperCase('bs'))
    : '';
  const keyMessageBox = prep.planPloce && prep.planPloce.kljucnaPoruka
    ? String.raw`\vspace{4pt}
\begin{tcolorbox}[colback=goldcolor!20,colframe=goldcolor,boxrule=1pt,arc=3pt,left=6pt,right=6pt,top=5pt,bottom=5pt]
\centering\small
\textbf{KLJUČNO:} ${texText(prep.planPloce.kljucnaPoruka)}
\end{tcolorbox}`
    : '';

  const answerLines = (n) =>
    Array.from({ length: n }, () => String.raw`\noindent\dotfill\par\vspace{0.24cm}`).join('\n');
  const answerSpace = (q) => {
    const tip = String(q.tip || '').toLowerCase();
    if (/tabela|tablica/.test(tip)) {
      return String.raw`\noindent\begin{tabularx}{\linewidth}{|>{\raggedright\arraybackslash}X|>{\raggedright\arraybackslash}X|>{\raggedright\arraybackslash}X|}
\hline
\rule{0pt}{0.58cm} & & \\ \hline
\rule{0pt}{0.58cm} & & \\ \hline
\rule{0pt}{0.58cm} & & \\ \hline
\end{tabularx}\par`;
    }
    if (/račun|racun|zadatak|izračun/.test(tip)) {
      return String.raw`\textit{Postupak:}\par\vspace{0.15cm}` + '\n' + answerLines(3);
    }
    if (/obrazloženje|obrazlozenje|esej|opis/.test(tip)) return answerLines(3);
    if (/dopuna|dopunjavanje/.test(tip)) return answerLines(1) + '\n' + String.raw`\vspace{0.12cm}`;
    return answerLines(q.bodovi >= 4 ? 3 : q.bodovi === 3 ? 3 : 2);
  };

  const questionBlocks = prep.pitanja
    .map((q, i) => String.raw`\noindent\textbf{${i + 1}.} ${texText(q.pitanje)} \hfill \textbf{(${q.bodovi} ${pointsWord(q.bodovi)})}

${answerSpace(q)}

\vspace{0.08cm}`)
    .join('\n');

  const answerBlocks = prep.pitanja
    .map((q, i) =>
      String.raw`\textbf{${i + 1}.} ${texText(q.odgovor || '---')} \textit{(${q.bodovi} ${pointsWord(q.bodovi)})}\par\vspace{0.14cm}`
    )
    .join('\n');

  const ev = prep.evaluacija || {};
  const evKriteriji = arr(ev.kriteriji);
  const evPoteskoce = Array.isArray(ev.poteskoce) ? ev.poteskoce : [];
  const evNapomene = arr(ev.napomene).length ? arr(ev.napomene) : arr(prep.napomene);
  const evLiteratura = arr(ev.literatura);

  const poteskoceRows = evPoteskoce
    .map((p) => texEndRow([texText(p.problem || '---'), texText(p.rjesenje || '---')]) + '\n\\hline')
    .join('\n');

  const kriterijiBox = evKriteriji.length
    ? String.raw`\begin{infobox}[\faChartLine\ KRITERIJI USPJEŠNOSTI]
\footnotesize
Čas je uspješan ako:
\begin{itemize}[nosep, leftmargin=*]
${listItems(evKriteriji)}
\end{itemize}
\end{infobox}`
    : '';
  const poteskoceBox = evPoteskoce.length
    ? String.raw`\begin{alertbox}[\faExclamationTriangle\ MOGUĆE POTEŠKOĆE]
\footnotesize
\renewcommand{\arraystretch}{1.25}
\begin{tabularx}{\linewidth}{|>{\raggedright\arraybackslash}X|>{\raggedright\arraybackslash}X|}
\hline
\textbf{Poteškoća} & \textbf{Rješenje} \\
\hline
${poteskoceRows}
\end{tabularx}
\end{alertbox}`
    : '';
  const evalRow = (kriterijiBox && poteskoceBox)
    ? String.raw`\noindent
\begin{minipage}[t]{0.48\textwidth}
\vspace{0pt}
${kriterijiBox}
\end{minipage}\hfill
\begin{minipage}[t]{0.48\textwidth}
\vspace{0pt}
${poteskoceBox}
\end{minipage}`
    : (kriterijiBox || poteskoceBox);
  const notesBox = evNapomene.length
    ? String.raw`\begin{infobox}[\faStickyNote\ NAPOMENE ZA NASTAVNIKA]
\footnotesize
\begin{itemize}[nosep, leftmargin=*]
${listItems(evNapomene)}
\end{itemize}
\end{infobox}`
    : '';
  const evaluationSection = (evalRow || notesBox)
    ? [
        String.raw`\section{Evaluacija i procjena uspješnosti}`,
        evalRow,
        evalRow && notesBox ? String.raw`\vspace{0.35cm}` : '',
        notesBox
      ].filter(Boolean).join('\n\n')
    : '';

  const homework = arr(prep.domacaZadaca);
  const homeworkSection = homework.length
    ? String.raw`\section{Domaća zadaća}
\begin{tcolorbox}[colback=accentgreen!5, colframe=accentgreen, title={\faCheckCircle\ ZADACI ZA SAMOSTALAN RAD}, fonttitle=\bfseries\small, breakable]
\small
\begin{enumerate}[nosep, leftmargin=*, itemsep=3pt]
${homework.map((x) => '    \\item ' + texText(x)).join('\n')}
\end{enumerate}
\end{tcolorbox}`
    : '';

  const literatureSection = evLiteratura.length
    ? String.raw`\section{Literatura}
\begin{itemize}[nosep,leftmargin=*]
${evLiteratura.map((x) => '    \\item ' + texText(x)).join('\n')}
\end{itemize}`
    : '';

  const document = String.raw`\documentclass[a4paper,11pt]{article}

% ===== PAKETI =====
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[croatian]{babel}
\usepackage{geometry}
\usepackage{graphicx}
\usepackage{xcolor}
\usepackage{tikz}
\usetikzlibrary{arrows.meta}
\usepackage{booktabs}
\usepackage{array}
\usepackage{multirow}
\usepackage{tabularx}
\usepackage{longtable}
\usepackage{colortbl}
\usepackage{fancyhdr}
\usepackage{enumitem}
\usepackage{needspace}
\usepackage{tcolorbox}
\usepackage{titlesec}
\usepackage{hyperref}
\usepackage{amsmath,amssymb}
\usepackage{textcomp}
\usepackage{adjustbox}
\usepackage{fontawesome5}
\tcbuselibrary{skins, breakable}
\geometry{left=1.8cm,right=1.8cm,top=2cm,bottom=2cm}

% ===== BOJE =====
\definecolor{primaryblue}{RGB}{0, 73, 135}
\definecolor{secondaryblue}{RGB}{0, 112, 192}
\definecolor{accentorange}{RGB}{255, 153, 0}
\definecolor{accentgreen}{RGB}{40, 167, 69}
\definecolor{darkgray}{RGB}{45, 45, 45}
\definecolor{lightgray}{RGB}{240, 240, 240}
\definecolor{goldcolor}{RGB}{241, 196, 15}
\definecolor{sketchblue}{RGB}{0, 73, 135}
\definecolor{sketchlightblue}{RGB}{47, 143, 208}
\definecolor{sketchgreen}{RGB}{35, 136, 63}
\definecolor{sketchorange}{RGB}{217, 119, 6}
\definecolor{sketchgold}{RGB}{200, 146, 26}
\definecolor{sketchred}{RGB}{176, 48, 48}
\definecolor{sketchdark}{RGB}{31, 41, 51}
\definecolor{sketchgray}{RGB}{107, 114, 128}

% ===== ZAGLAVLJE / PODNOŽJE =====
\setlength{\headheight}{14pt}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{\textcolor{primaryblue}{\small ${schoolHeader}}}
\fancyhead[R]{\textcolor{primaryblue}{\small ${subject}}}
\fancyfoot[C]{\textcolor{primaryblue}{\thepage}}
\renewcommand{\headrulewidth}{1.5pt}
\renewcommand{\headrule}{\hbox to\headwidth{\color{primaryblue}\leaders\hrule height \headrulewidth\hfill}}

% ===== NASLOVI =====
\titleformat{\section}
    {\large\bfseries\color{primaryblue}}
    {\thesection.}{0.5em}{}[\titlerule]
\titleformat{\subsection}
    {\normalsize\bfseries\color{secondaryblue}}
    {\thesubsection}{0.5em}{}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}

% ===== TCOLORBOX =====
\newtcolorbox{infobox}[1][]{
    colback=primaryblue!5, colframe=primaryblue,
    fonttitle=\bfseries\small, title=#1,
    rounded corners, boxrule=1pt,
    left=4pt, right=4pt, top=3pt, bottom=3pt
}
\newtcolorbox{alertbox}[1][]{
    colback=accentorange!10, colframe=accentorange,
    fonttitle=\bfseries\small, title=#1,
    rounded corners, boxrule=1pt,
    left=4pt, right=4pt, top=3pt, bottom=3pt
}
\newtcolorbox{successbox}[1][]{
    colback=accentgreen!10, colframe=accentgreen,
    fonttitle=\bfseries\small, title=#1,
    rounded corners, boxrule=1pt,
    left=4pt, right=4pt, top=3pt, bottom=3pt
}
\newcolumntype{L}[1]{>{\raggedright\arraybackslash}p{#1}}
\newcolumntype{C}[1]{>{\centering\arraybackslash}p{#1}}

\begin{document}

% ==================== NASLOVNA STRANA ====================
\begin{titlepage}
\begin{tikzpicture}[remember picture, overlay]
    \fill[primaryblue] (current page.north west) rectangle ([yshift=-4cm]current page.north east);
    \fill[secondaryblue, opacity=0.4] ([yshift=-3cm]current page.north west) -- ([yshift=-4cm]current page.north west) -- ([xshift=8cm, yshift=-4cm]current page.north west) -- cycle;
    \fill[accentorange, opacity=0.6] ([yshift=-4cm]current page.north east) -- ([yshift=-4cm, xshift=-8cm]current page.north east) -- ([xshift=0cm, yshift=-3cm]current page.north east) -- cycle;
    \fill[primaryblue] (current page.south west) rectangle ([yshift=2cm]current page.south east);
    \fill[secondaryblue, opacity=0.4] (current page.south west) rectangle ([yshift=2cm, xshift=8cm]current page.south west);
    \node[circle, fill=goldcolor, minimum size=3cm, draw=white, line width=2pt] at ([yshift=-2cm]current page.north) {};
    \node[primaryblue, font=\fontsize{22}{26}\selectfont] at ([yshift=-2cm]current page.north) {\faGraduationCap};
    \node[white, font=\small\bfseries\scshape, anchor=west] at ([yshift=-0.9cm, xshift=1.5cm]current page.north west) {${schoolHeader}};
    \node[white!80, font=\footnotesize, anchor=east] at ([yshift=-0.9cm, xshift=-1.5cm]current page.north east) {Školska godina ${schoolYear}.};
    \draw[goldcolor, line width=2pt] ([yshift=-4.1cm]current page.north west) -- ([yshift=-4.1cm]current page.north east);
\end{tikzpicture}

\vspace{4.6cm}

\begin{center}
    {\color{primaryblue!30}\rule{10cm}{0.4pt}}\\[0.5cm]
    {\fontsize{11}{13}\selectfont\textcolor{primaryblue!60}{\textsc{priprema za nastavni čas}}}\\[0.4cm]
    {\fontsize{26}{30}\selectfont\textcolor{primaryblue}{\textbf{Nastavna priprema}}}\\[0.6cm]
    \begin{tcolorbox}[colback=primaryblue, colframe=primaryblue, width=\linewidth, center, boxrule=0pt, arc=0pt, left=12pt, right=12pt, top=14pt, bottom=14pt]
        \centering
        {\small\textcolor{goldcolor}{\textsc{Nastavna jedinica}}}\\[0.4cm]
        {\Large\textcolor{white}{\textbf{${topic}}}}\\[0.2cm]
        {\normalsize\textcolor{white!70}{${subject}}}
    \end{tcolorbox}
    \vspace{0.6cm}
    {\color{primaryblue!30}\rule{10cm}{0.4pt}}\\[1.2cm]
    \begin{tabularx}{10cm}{>{\bfseries\color{primaryblue}}l >{\raggedright\arraybackslash}X}
        Nastavnik: & ${teacher} \\[0.25cm]
        Predmet: & ${subject} \\[0.25cm]
        Razred: & ${classYear} \\[0.25cm]
        Školska godina: & ${schoolYear}.
    \end{tabularx}
\end{center}

\vfill

\begin{tikzpicture}[remember picture, overlay]
    \node[white, anchor=south, font=\small] at ([yshift=0.8cm]current page.south) {\today};
    \node[white!60, anchor=south, font=\footnotesize] at ([yshift=0.35cm]current page.south) {\textsc{${schoolHeader}}};
\end{tikzpicture}
\end{titlepage}

% ==================== OSNOVNI PODACI ====================
\section{Osnovni podaci o nastavnom času}

\renewcommand{\arraystretch}{1.4}
\small
\begin{tabularx}{\linewidth}{|>{\columncolor{primaryblue!10}\raggedright\arraybackslash}p{3.4cm}|>{\raggedright\arraybackslash}X|>{\columncolor{primaryblue!10}\raggedright\arraybackslash}p{2.7cm}|>{\raggedright\arraybackslash}p{2.7cm}|}
    \hline
    \rowcolor{primaryblue}
    \multicolumn{4}{|c|}{\textcolor{white}{\textbf{IDENTIFIKACIJSKI PODACI}}} \\
    \hline
    \textbf{Predmet:} & ${subject} & \textbf{Datum:} & \today \\
    \hline
    \textbf{Nastavna jedinica:} & \multicolumn{3}{l|}{${topic}} \\
    \hline
    \textbf{Razred:} & ${classYear} & \textbf{Trajanje:} & ${durationShort} \\
    \hline
    \textbf{Tip časa:} & ${lessonType} & \textbf{Broj učenika:} & ${studentCount} \\
    \hline
\end{tabularx}

\vspace{0.35cm}

\noindent\renewcommand{\arraystretch}{1.35}
\small
\begin{tabularx}{\linewidth}{|>{\columncolor{secondaryblue!10}\raggedright\arraybackslash}p{3.4cm}|>{\raggedright\arraybackslash}X|}
    \hline
    \rowcolor{secondaryblue}
    \multicolumn{2}{|c|}{\textcolor{white}{\textbf{METODE, OBLICI RADA I SREDSTVA}}} \\
    \hline
${methodRows}
\end{tabularx}
\normalsize

% ==================== CILJEVI ====================
\section{Ciljevi nastavnog časa}

\begin{tcolorbox}[colback=primaryblue!5, colframe=primaryblue, title={\faGraduationCap\ OBRAZOVNI CILJEVI}, fonttitle=\bfseries, breakable]
\small
Učenici će biti u stanju:
\begin{itemize}[nosep, leftmargin=*]
${listItems(prep.ciljevi.obrazovni)}
\end{itemize}
\end{tcolorbox}

\vspace{0.15cm}

\begin{tcolorbox}[colback=accentgreen!10, colframe=accentgreen, title={\faHeart\ ODGOJNI CILJEVI}, fonttitle=\bfseries\small, breakable]
\footnotesize
\begin{itemize}[nosep, leftmargin=*]
${listItems(prep.ciljevi.odgojni)}
\end{itemize}
\end{tcolorbox}

\vspace{0.15cm}

\begin{tcolorbox}[colback=accentorange!10, colframe=accentorange, title={\faCogs\ FUNKCIONALNI CILJEVI}, fonttitle=\bfseries\small, breakable]
\footnotesize
\begin{itemize}[nosep, leftmargin=*]
${listItems(prep.ciljevi.funkcionalni)}
\end{itemize}
\end{tcolorbox}
${termSection}

% ==================== ARTIKULACIJA ====================
\Needspace{14\baselineskip}
\normalsize
\section{Artikulacija nastavnog časa (${prep.ukupnoTrajanje} minuta)}

\begin{alertbox}[\faClock\ VREMENSKI RASPORED]
\centering\small
\noindent\adjustbox{max width=\linewidth}{%
\begin{tabular}{|c|l|c|}
    \hline
    \rowcolor{accentorange!30}
    \textbf{Faza} & \textbf{Naziv} & \textbf{Trajanje} \\
    \hline
${scheduleRows}
    \hline
\end{tabular}}
\end{alertbox}

\vspace{0.2cm}
${artSections}

% ==================== PLAN PLOČE ====================
\newpage
\normalsize
\section{Plan ploče}

\begin{tcolorbox}[colback=primaryblue!4, colframe=primaryblue, boxrule=1.5pt, arc=3pt, left=6pt, right=6pt, top=8pt, bottom=8pt, title={\centering\bfseries PLAN PLOČE${planTitle}}, fonttitle=\bfseries\normalsize\color{white}, colbacktitle=primaryblue, breakable]
\small
${planGrid}
${keyMessageBox}
\end{tcolorbox}
\normalsize

% ==================== RADNI LISTIĆ ====================
\newpage
\section{Radni listić za učenike}

\begin{tcolorbox}[colback=white, colframe=primaryblue, title={\faMicrochip\ RADNI LISTIĆ — ${topic}}, fonttitle=\bfseries, breakable]
\small
\textbf{Ime i prezime:} \underline{\hspace{5cm}} \hfill \textbf{Razred:} \underline{\hspace{1.5cm}} \hfill \textbf{Datum:} \underline{\hspace{2cm}}

\vspace{0.25cm}
\textit{Uputstvo: Pažljivo pročitaj svako pitanje i odgovori čitko i potpuno. Kod računskih zadataka napiši cijeli postupak, a kod tabele popuni sva polja.}

\vspace{0.3cm}

${questionBlocks}

\begin{flushright}
\textbf{Ukupno bodova:} \underline{\hspace{1.5cm}} / ${prep.ukupnoBodova} \qquad \textbf{Ocjena:} \underline{\hspace{1.5cm}}
\end{flushright}
\end{tcolorbox}
\normalsize

% ==================== RJEŠENJA I EVALUACIJA ====================
\newpage
\section{Rješenja radnog listića}

\begin{successbox}[\faCheckCircle\ RJEŠENJA]
\small
${answerBlocks}

\vspace{0.25cm}
\textbf{Skala ocjenjivanja:} 0--12 = nedovoljan (1), 13--15 = dovoljan (2), 16--18 = dobar (3), 19--22 = vrlo dobar (4), 23--25 = odličan (5)
\end{successbox}
\normalsize

${evaluationSection}

${homeworkSection}

${literatureSection}

\vspace{0.35cm}

\begin{tcolorbox}[colback=primaryblue!10, colframe=primaryblue!50, boxrule=0.8pt, arc=4pt, left=6pt, right=6pt, top=8pt, bottom=8pt]
\textbf{BILJEŠKE NAKON ČASA}\\[0.45cm]
\dotfill\\[0.4cm]\dotfill\\[0.4cm]\dotfill
\end{tcolorbox}

\vspace{0.3cm}

\begin{flushright}
\textbf{Potpis nastavnika:} \underline{\hspace{4.5cm}}
\end{flushright}

\end{document}
`;

  return document;
}

/* Za testiranje iz Node-a (nema efekta u pregledniku) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { texText, cleanInlineText, escapeHtml, buildLatex, buildSketchTikz, makeFilename, getSchoolYear, casLabel, pointsWord };
}
