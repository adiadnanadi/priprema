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
  '–': '--', '—': '---', '…': '\\ldots{}', '•': '\\textbullet{}', '‰': '\\textperthousand{}',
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

  const listItems = (arr) =>
    arr && arr.length ? arr.map((x) => '    \\item ' + texText(x)).join('\n') : '    \\item —';
  const joinTex = (arr) => (arr && arr.length ? arr.map(texText).join(', ') : '—');

  const methodRows = [
    ['Metode', prep.metode],
    ['Oblici rada', prep.obliciRada],
    ['Nastavna sredstva', prep.sredstva]
  ]
    .concat(prep.korelacija && prep.korelacija.length ? [['Korelacija', prep.korelacija]] : [])
    .map((row) => '    \\textbf{' + row[0] + ':} & ' + joinTex(row[1]) + ' \\\\' + '\n' + '    \\hline')
    .join('\n');

  const scheduleRows = prep.artikulacija
    .map((a, i) => '    ' + (i + 1) + ' & ' + texText(a.faza) + ' & ' + a.trajanje + ' min \\\\')
    .join('\n');

  const artRows = prep.artikulacija
    .map((a) =>
      '    \\textbf{' + texText(a.faza) + '} & ' + a.trajanje + ' & ' +
      texText(a.nastavnik || '—') + ' & ' + texText(a.ucenik || '—') + ' \\\\' + '\n' + '    \\hline'
    )
    .join('\n');

  const planItems = prep.planPloce.cjeline
    .map((c) => {
      const items = c.stavke && c.stavke.length ? listItems(c.stavke) : '    \\item —';
      return '\\textbf{\\textcolor{primaryblue}{' + texText(c.podnaslov) + '}}\n' +
        '\\begin{itemize}[nosep,leftmargin=*]\n' + items + '\n\\end{itemize}';
    })
    .join('\n\\vspace{6pt}\n');

  const questionRows = prep.pitanja
    .map((q, i) =>
      '    ' + (i + 1) + ' & ' + texText(q.pitanje) + ' & ' + q.bodovi + ' \\\\' + '\n' + '    \\hline'
    )
    .join('\n');

  const answerItems = prep.pitanja
    .map((q, i) =>
      '    \\item ' + texText(q.odgovor || '—') + ' \\textit{(' + q.bodovi + ' ' + pointsWord(q.bodovi) + ')}'
    )
    .join('\n');

  const homeworkItems = listItems(prep.domacaZadaca);
  const planTitle = prep.planPloce.naslov ? ': ' + texText(prep.planPloce.naslov) : '';

  const preamble = String.raw`\documentclass[a4paper,11pt]{article}

% ===== PAKETI =====
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[croatian]{babel}
\usepackage{geometry}
\usepackage{graphicx}
\usepackage{xcolor}
\usepackage{tikz}
\usepackage{booktabs}
\usepackage{array}
\usepackage{multirow}
\usepackage{tabularx}
\usepackage{longtable}
\usepackage{colortbl}
\usepackage{fancyhdr}
\usepackage{enumitem}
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

\vspace{0.1cm}

\begin{tcolorbox}[colback=accentgreen!10, colframe=accentgreen, title={\faHeart\ ODGOJNI CILJEVI}, fonttitle=\bfseries\small, breakable]
\footnotesize
\begin{itemize}[nosep, leftmargin=*]
${listItems(prep.ciljevi.odgojni)}
\end{itemize}
\end{tcolorbox}

\vspace{0.1cm}

\begin{tcolorbox}[colback=accentorange!10, colframe=accentorange, title={\faCogs\ FUNKCIONALNI CILJEVI}, fonttitle=\bfseries\small, breakable]
\footnotesize
\begin{itemize}[nosep, leftmargin=*]
${listItems(prep.ciljevi.funkcionalni)}
\end{itemize}
\end{tcolorbox}

% ==================== ARTIKULACIJA ====================
\newpage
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

\vspace{0.35cm}

\renewcommand{\arraystretch}{1.4}
\small
\begin{longtable}{|>{\raggedright\arraybackslash}p{2.4cm}|>{\centering\arraybackslash}p{1.0cm}|>{\raggedright\arraybackslash}p{6.0cm}|>{\raggedright\arraybackslash}p{5.6cm}|}
    \hline
    \rowcolor{primaryblue}
    \textcolor{white}{\textbf{FAZA}} & \textcolor{white}{\textbf{MIN}} & \textcolor{white}{\textbf{AKTIVNOST NASTAVNIKA}} & \textcolor{white}{\textbf{AKTIVNOST UČENIKA}} \\
    \hline
    \endfirsthead
    \hline
    \rowcolor{primaryblue}
    \textcolor{white}{\textbf{FAZA}} & \textcolor{white}{\textbf{MIN}} & \textcolor{white}{\textbf{AKTIVNOST NASTAVNIKA}} & \textcolor{white}{\textbf{AKTIVNOST UČENIKA}} \\
    \hline
    \endhead
    \hline
    \endfoot
${artRows}
\end{longtable}
\normalsize

% ==================== PLAN PLOČE ====================
\newpage
\normalsize
\section{Plan ploče}

\begin{tcolorbox}[colback=primaryblue!5, colframe=primaryblue, title={\faStickyNote\ PLAN PLOČE${planTitle}}, fonttitle=\bfseries, breakable]
\small
${planItems}
\end{tcolorbox}
\normalsize

% ==================== RADNI LISTIĆ ====================
\section{Radni listić — provjera znanja}

\renewcommand{\arraystretch}{1.4}
\small
\begin{longtable}{|>{\centering\arraybackslash}p{0.8cm}|>{\raggedright\arraybackslash}p{12.0cm}|>{\centering\arraybackslash}p{1.4cm}|}
    \hline
    \rowcolor{primaryblue}
    \textcolor{white}{\textbf{R.B.}} & \textcolor{white}{\textbf{PITANJE}} & \textcolor{white}{\textbf{BODOVI}} \\
    \hline
    \endfirsthead
    \hline
    \rowcolor{primaryblue}
    \textcolor{white}{\textbf{R.B.}} & \textcolor{white}{\textbf{PITANJE}} & \textcolor{white}{\textbf{BODOVI}} \\
    \hline
    \endhead
    \hline
    \endfoot
${questionRows}
\end{longtable}
\normalsize
\textbf{Ukupno bodova:} ${prep.ukupnoBodova}

\vspace{0.35cm}

\begin{successbox}[\faCheckCircle\ RJEŠENJA ZA NASTAVNIKA]
\small
\begin{enumerate}[nosep, leftmargin=*]
${answerItems}
\end{enumerate}
\end{successbox}
\normalsize

% ==================== DOMAĆA ZADAĆA I NAPOMENE ====================
${prep.domacaZadaca && prep.domacaZadaca.length ? String.raw`
\section{Domaća zadaća}
\begin{itemize}[nosep,leftmargin=*]
${homeworkItems}
\end{itemize}
` : ''}
${prep.napomene ? String.raw`
\section{Napomene}
${texText(prep.napomene)}
` : ''}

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

  return preamble;
}

/* Za testiranje iz Node-a (nema efekta u pregledniku) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { texText, cleanInlineText, escapeHtml, buildLatex, makeFilename, getSchoolYear, casLabel, pointsWord };
}
