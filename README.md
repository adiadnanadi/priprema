# Priprema — Generator nastavnih priprema

**Živo:** [priprema.vercel.app](https://priprema.vercel.app)

Web aplikacija u kojoj nastavnik unese podatke o nastavnom času, izabere **besplatni AI provajder**, zalijepi **svoj besplatan API ključ** i dobije kompletnu pisanu pripremu:

- pripremu u čistom **LaTeX-u** (`.tex` za preuzimanje),
- **PDF** koji se automatski kompajlira (A4, naslovna strana, tabele, plan ploče, radni listić),
- **detaljnu, gusto napisanu pripremu (cilj 9–11 stranica, bez praznih fraza i nepotrebnog širenja)** — artikulacija časa sa iscrpnim aktivnostima nastavnika i učenika, ključni pojmovi, plan ploče u više cjelina sa ključnom porukom, radni listić sa prostorom za odgovore (uključujući prave tabele za popunjavanje), rješenja sa skalom ocjenjivanja, evaluacija (kriteriji uspješnosti, moguće poteškoće sa rješenjima, napomene za nastavnika), domaća zadaća i literatura,
- **formule kao pravi matematički izrazi** — model ih piše inline LaTeX notacijom `$...$` (npr. `$A_v = -\frac{R_f}{R_{in}}$`, `$v = \frac{s}{t}$`, `$6\text{CO}_2 + 6\text{H}_2\text{O} \rightarrow \dots$`), a aplikacija ih prikazuje kao formule u HTML pregledu (bez vanjskih biblioteka) i u PDF-u (kroz sigurnosno očišćen LaTeX). Formule su obavezne kroz ključne pojmove, faze obrade, plan ploče i radni listić; ako model u JSON-u pogrešno zapiše backslash, aplikacija to sama popravi prije parsiranja,
- **ilustraciju unutar aktivnosti nastavnika** — vektorski crtež (šema, dijagram, graf, geometrijska konstrukcija ili simbol) ubačen u ćeliju „Aktivnost nastavnika“ one faze u kojoj nastavnik objašnjava ili demonstrira prikazani sadržaj (npr. kako uređaj radi), u HTML pregledu i u PDF-u; ako ga model ne vrati, aplikacija sama napravi konceptualnu mapu iz plana ploče i smjesti je u odgovarajuću fazu,
- **HTML pregled** odmah na stranici,
- rezervnu opciju **Overleaf** ako online kompajler trenutno ne radi.

Aplikacija je rađena u vizualnom i funkcionalnom obliku projekta [mojapriprema](https://github.com/adiadnanadi/mojapriprema), prilagođena za više besplatnih AI provajdera.

![Pregled aplikacije](screenshot.png)

## Podržani besplatni provajderi

| Provajder | Besplatan ključ | Env varijabla (opciono) | Preporučeni modeli |
| --- | --- | --- | --- |
| **Google Gemini** | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | `GEMINI_API_KEY` | `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash-lite` |
| **Groq** | [console.groq.com/keys](https://console.groq.com/keys) | `GROQ_API_KEY` | `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, `allam-2-7b` |
| **OpenRouter** | [openrouter.ai/keys](https://openrouter.ai/keys) | `OPENROUTER_API_KEY` | besplatni modeli sa sufiksom `:free`, npr. `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `z-ai/glm-5.3:free`, `nvidia/nemotron-3.5-super-vl:free` |
| **Mistral** | [console.mistral.ai/api-keys](https://console.mistral.ai/api-keys) | `MISTRAL_API_KEY` | `mistral-medium-latest`, `mistral-small-latest`, `mistral-large-latest`, `ministral-8b-latest` |
| **Cerebras** | [cloud.cerebras.ai](https://cloud.cerebras.ai) → API Keys | `CEREBRAS_API_KEY` | `gpt-oss-120b`, `qwen-3.8-27b`, `inkling-2-small` |

> **Važno:** besplatni modeli se često mijenjaju (neki se ukinu ili preimenuju). Zato je naziv modela moguće ručno urediti, a dugme **„↻ Osvježi listu“** učitava trenutno dostupne modele direktno od provajdera koristeći tvoj ključ. Klik na polje **Model** otvara padajuću listu svih dostupnih modela (strelicama gore/dolje biraš, kucanjem sužavaš listu, Enter potvrđuje, Esc zatvara), a odabrani model se pamti po provajderu. Ako generisanje javi da model nije dostupan, klikni „↻ Osvježi listu“ i pokušaj ponovo.

## Kako se koristi

1. Otvori [priprema.vercel.app](https://priprema.vercel.app).
2. Izaberi provajdera (Gemini, Groq, OpenRouter, Mistral ili Cerebras).
3. Nabavi besplatan API ključ preko linka iznad polja i zalijepi ga u polje **API ključ**.
4. Klikni **Provjeri ključ** da potvrdiš da ključ i model rade (opciono, ali preporučeno).
5. Popuni školu, nastavnika, predmet, nastavnu jedinicu, razred, broj učenika, tip časa, trajanje i napomene.
6. Klikni **✦ Generiši i Kompajliraj Pripremu** — sačeka se nekoliko desetina sekundi.
7. Preuzmi PDF i/ili `.tex`, ili pregledaj pripremu na stranici.

Podržana su trajanja od 1 do 4 časa (1 čas = 45 minuta). AI dobija tačan zadatak: **7–9 faza artikulacije čiji se zbir minuta uvijek svede na tačno 45 × broj časova**, tačno 9 pitanja u radnom listiću sa **tačno 25 bodova** (ako model pogriješi u zbiru, bodovi i minute se proporcionalno koriguju), strukturisana tabela (`tabela`) za svako pitanje tipa „tabela“, te najmanje 8 formula kroz pripremu (ključni pojmovi, faze obrade, plan ploče i radni listić), a odgovori su priloženi za nastavnika. Ako model vrati neispravan JSON, prekine odgovor ili napiše primjetno prekratku pripremu (npr. manje od 7 faza artikulacije, manje od 9 pitanja ili premalo formula), aplikacija automatski ponavlja upit još jednom sa spiskom onoga što treba dopuniti. Ako je i drugi pokušaj slabiji, zadržava se detaljniji od dva odgovora.

Priprema je namjerno gusta i sadržajna, u stilu projekta [mojapriprema](https://github.com/adiadnanadi/mojapriprema), ali bez nabubrenosti: cilj je **9–11 stranica** (ne 13–15) tako što se traže konkretni primjeri, formule, brojevi i koraci, a zabranjuju prazne fraze i ponavljanje. Od AI-ja se traži 7–9 obrazovnih, 4–5 odgojnih i 4–5 funkcionalnih ciljeva, 8–10 ključnih pojmova, 7–9 faza artikulacije (4–6 stavki nastavnika i 3–5 stavki učenika po fazi), plan ploče sa 6–8 cjelina i po 4–6 stavki, evaluacija sa 5–6 kriterija, 4–5 poteškoća, 4–5 napomena i 2–4 izvora literature, te **1–2 crteža unutar aktivnosti nastavnika** (polje `crtez` u onoj fazi gdje nastavnik objašnjava ili demonstrira prikazani sadržaj), svaki sa 10–20 vektorskih elemenata na platnu 100×60. Crtež se zadaje kao strukturirani skup sigurnih primitiva (linije, strelice, putanje, krugovi, elipse, pravougaonici, poligoni i tekst), a aplikacija iz njega sama gradi SVG za pregled i TikZ za PDF — bez sirovog LaTeX/SVG koda iz AI odgovora. Prije prikaza aplikacija automatski pomjera natpise koji izlaze iz platna, preklapaju se ili prelaze linije na najbližu slobodnu poziciju (unutar istog oblika), pa tematski crtež ostaje čitljiv i kada model pogriješi koordinate. Ako crtež nedostaje ili nije ispravan, automatski se pravi konceptualna mapa iz cjelina plana ploče i ubacuje u ćeliju aktivnosti nastavnika faze u kojoj se obrađuje gradivo, pa svaka priprema uvijek sadrži ilustraciju na pravom mjestu. Za sve to se od modela traži do 16.000 izlaznih tokena (modeli sa manjim limitom dobijaju manji broj; ako provajder odbije limit, server ga automatski snizi na 8.192 ili 4.096, a kod Groqovog limita tokena po minuti preračuna vrijednost koja stane u limit).

## Privatnost i sigurnost ključa

- **Ključ se ne čuva na serveru.** Ako je uključena opcija „Zapamti ključ u ovom pregledniku“, ključ se čuva u `localStorage` tvog preglednika; ako nije, ostaje samo u memoriji stranice do zatvaranja.
- Ključ se šalje isključivo kroz serverless rutu `/api/generate` ka izabranom AI provajderu, za taj jedan zahtjev. Server ga ne upisuje u bazu, ne loguje i ne vraća ga u odgovorima (uklanja ga i iz poruka o greškama).
- **Server može imati svoje ključeve** ako se postave kao env varijable (npr. `GROQ_API_KEY` na Vercelu). Tada posjetioci mogu generisati i bez svog ključa; ako posjetilac ipak unese svoj ključ, koristi se njegov.
- **PDF kompajliranje** koristi javne servise [latex.ytotech.com](https://latex.ytotech.com) i, kao rezervu, [texlive.net](https://texlive.net). Tamo se šalje samo generisani `.tex` sadržaj (bez API ključa). Ako to ne želiš, možeš skinuti `.tex` i kompajlirati ga lokalno ili u Overleafu.
- Preuzimanje/otvaranje PDF-a radi lokalno u pregledniku preko `blob:` URL-ova, pa PDF ne prolazi kroz naš server.

## Lokalno pokretanje

Potreban je [Node.js](https://nodejs.org/) 18+ i [Vercel CLI](https://vercel.com/docs/cli) (može i preko `npx`).

```bash
git clone https://github.com/adiadnanadi/priprema.git
cd priprema
npx vercel dev
```

Otvori `http://localhost:3000`. Prvi put `vercel dev` traži prijavu na Vercel (besplatan nalog je dovoljan).

> Običan statički server (npr. `python3 -m http.server`) nije dovoljan za generisanje jer ne izvršava `/api/generate` — stranica će se učitati, ali će generisanje javiti da API ruta nije pronađena.

### Opcioni serverski ključevi za lokalni rad

Kopiraj `.env.example` u `.env.local` i popuni željene ključeve (`.env.local` je u `.gitignore` i ne ide na GitHub):

```bash
cp .env.example .env.local
```

Ako nemaš nijedan serverski ključ, jednostavno unesi svoj ključ u aplikaciji — sve radi i tako.

## Automatsko objavljivanje (GitHub → Vercel)

Projekat je povezan sa GitHub repozitorijem preko Vercel GitHub integracije, pa važi:

- **Svaki push na granu `main` automatski se objavljuje** na https://priprema.vercel.app — uključujući izmjene napravljene direktno kroz GitHub web editor.
- U repozitoriju je hook [`.githooks/post-commit`](.githooks/post-commit) (uključen komandom `git config core.hooksPath .githooks`), pa se **svaki lokalni `git commit` na grani `main` sam pusha na GitHub**, a Vercel zatim za nekoliko desetina sekundi objavi novu verziju.
- Ako automatski push ne uspije (npr. nema interneta), commit ostaje sačuvan lokalno, ispiše se upozorenje, a detalji se upisuju u `.git/auto-push.log`. Ponovni push možeš uraditi ručno sa `git push origin main`.
- Nakon novog kloniranja repozitorija, hook uključi sa:

```bash
git config core.hooksPath .githooks
```

Ručna objava (ako ikad zatreba) i dalje radi:

```bash
npx vercel --prod
```

- Ime projekta je **`priprema`**, pa je produkcijska adresa `https://priprema.vercel.app`.
- U **Project → Settings → Environment Variables** možeš (opciono) dodati `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY` i/ili `CEREBRAS_API_KEY`.
- `vercel.json` produžava maksimalno trajanje funkcije `api/generate.js` na **300 sekundi** (5 minuta, uz Fluid Compute koji je uključen na projektu), a aplikacija čeka do 285 sekundi prije nego što javi grešku o isteku vremena. Takođe isključuje keširanje API odgovora.

## Struktura projekta

```
priprema/
├── .githooks/
│   └── post-commit     # automatski git push na GitHub nakon svakog commita na main
├── index.html          # stranica aplikacije (forma, provajderi, rezultat)
├── styles.css          # dizajn: tamna pozadina, papirna kartica, zlatno-plava paleta
├── app.js              # logika: provajderi, ključevi, AI upiti, popravka JSON-a, formula i tabela u pregledu (SVG crtež), PDF
├── latex.js            # Unicode → LaTeX, sigurnosni filter formula, HTML prikaz formula, TikZ crtež u aktivnosti nastavnika i sastavljanje .tex dokumenta
├── api/
│   └── generate.js     # serverless proxy: sigurno prosljeđuje zahtjeve provajderima
├── vercel.json         # podešavanja Vercel funkcije i headera
├── package.json        # naziv projekta i skripta za lokalni razvoj
├── .env.example        # primjer opcionih serverskih ključeva
└── screenshot.png      # slika za README
```

### Kako radi AI sloj

1. Aplikacija pošalje `/api/generate` zahtjev sa izabranim provajderom, modelom i tvojim ključem (ili se koristi serverski ključ ako tvoj nije unesen).
2. Serverless funkcija poziva odgovarajući API:
   - Gemini: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
   - Groq: `https://api.groq.com/openai/v1/chat/completions`
   - OpenRouter: `https://openrouter.ai/api/v1/chat/completions`
   - Mistral: `https://api.mistral.ai/v1/chat/completions`
   - Cerebras: `https://api.cerebras.ai/v1/chat/completions`
   
   Za Gemini 3/4 modele server automatski šalje najniži nivo razmišljanja (`thinkingLevel: "low"` ili `"minimal"` gdje model podržava), jer podrazumijevano „razmišljanje“ na nivou `high`/`medium` zna potrajati duže od minute i potrošiti limit izlaznih tokena. Za Gemini 2.5 Flash modele šalje `thinkingBudget: 0`. Za Groqove `gpt-oss` modele šalje `reasoning_effort: "low"`, jer inače veliki dio budžeta tokena ode na interno razmišljanje pa JSON ostane prekinut.
   Ako Groq odbije zahtjev zbog limita tokena po minuti (TPM, greške 413/429), server iz poruke preračuna koliko `max_tokens` staje u limit i odmah ponovi zahtjev sa tom manjom vrijednošću.
3. Model vraća strogi JSON koji aplikacija validira i normalizuje, popravi eventualno pogrešno zapisane LaTeX backslashove u JSON stringovima i provjeri minimalne količine sadržaja i formula, a zatim iz njega **sama** gradi LaTeX (bez sirovog LaTeX koda iz AI odgovora, da se izbjegnu greške pri kompajliranju). Dozvoljene su samo bezbjedne inline matematičke komande unutar `$...$`, koje se prije PDF-a prolaze kroz striktni filter (nepodržane komande se odbacuju). Dokument ima naslovnu stranu, osnovne podatke, ciljeve, ključne pojmove, artikulaciju sa dvokolonskim tabelama po fazi (crtež se pojavljuje unutar ćelije „Aktivnost nastavnika“ one faze u kojoj nastavnik objašnjava prikazani sadržaj), plan ploče u dvije kolone sa ključnom porukom, radni listić sa prostorom za odgovore i tabelama, rješenja sa skalom ocjenjivanja, evaluaciju, domaću zadaću, literaturu, bilješke nakon časa i potpis nastavnika — obično 9–11 stranica, uz radni listić sa zbirnim brojem bodova koji staje na jednu stranicu.
4. PDF se kompajlira preko `latex.ytotech.com` (`pdflatex`, pa `xelatex`/`lualatex` kao rezerva), a ako to ne uspije, preko `texlive.net`. Ako i to ne uspije, priprema ostaje dostupna kao HTML pregled i `.tex` fajl, uz dugme za Overleaf.
5. Greške provajdera se prevode na razumljive poruke na bosanskom (npr. neispravan ključ, prekoračen limit/kvota, nedostupan model, isteklo vrijeme).

### API ruta

`GET /api/generate` vraća koji provajderi imaju serverski ključ:

```json
{ "ok": true, "configured": { "gemini": false, "groq": true, "openrouter": false, "mistral": false, "cerebras": false } }
```

`POST /api/generate` prima:

```json
{
  "provider": "groq",
  "apiKey": "opciono — ako nije poslat koristi se serverski ključ",
  "model": "openai/gpt-oss-120b",
  "system": "opciono sistemsko uputstvo",
  "prompt": "tekst upita",
  "maxTokens": 16000,
  "temperature": 0.2,
  "json": true
}
```

Za osvježavanje liste modela:

```json
{ "action": "listModels", "provider": "groq", "apiKey": "opciono" }
```

## Ograničenja i savjeti

- Besplatni planovi imaju stroge limite (broj zahtjeva po minuti/danu). Ako dobiješ poruku o limitu ili kvoti, sačekaj malo ili pređi na drugi provajder/model.
- Kvalitet i brzina zavise od modela. Ako je odgovor prekinut ili nije validan JSON, pokušaj ponovo ili izaberi drugi model.
- Ako provajder vrati grešku **503** („high demand“ — model je trenutno preopterećen), server automatski pokuša još **2 puta** (nakon ~1 i ~3 sekunde). Ako i tada ne uspije, sačekaj minutu ili izaberi drugi model (npr. `gemini-3.5-flash-lite` umjesto `gemini-4-hydrogen`) ili drugi provajder.
- Ako se pojavi poruka o **TPM limitu** (tokena po minuti), sačekaj oko minutu pa pokušaj ponovo ili izaberi drugi model/provajder. Kod Groqa server prvo sam pokuša smanjiti `max_tokens` da stane u limit; ako ni to ne pomaže, limit je trenutno potrošen pa pomaže samo pauza ili drugi model.
- Generisanje kod sporijih besplatnih modela može potrajati i po nekoliko minuta; aplikacija čeka do **285 sekundi** (funkcija na Vercelu ima limit 300 s). Ako i tada istekne vrijeme, probaj ponovo ili izaberi brži model (npr. `gemini-3.5-flash-lite` umjesto `gemini-4-hydrogen`).
- Provajderi povremeno ukinu ili preimenuju modele. Lista u padajućem meniju je samo predlog — mjerodavna je lista koju učitaš dugmetom **„↻ Osvježi listu“**.
- Generisani sadržaj uvijek pregledaj prije upotrebe u nastavi; AI može pogriješiti u stručnim detaljima.
- Slobodno mijenjaj podrazumijevane vrijednosti (škola, nastavnik, broj učenika) u `index.html` ili ih jednostavno prepiši u formi.

## Autor

Adnan Sahanić — [github.com/adiadnanadi](https://github.com/adiadnanadi)
