---
name: Grvty
description: Udvekslingen for uafhængige specialister – præsentationens rum, gjort til et arbejdsredskab.
colors:
  space: "#020207"
  surface: "#0E0A22"
  surface-2: "#15103A"
  surface-3: "#1C1548"
  deep: "#2B1880"
  violet: "#6E3BFF"
  violet-tile: "#5A2EE8"
  cyan: "#4FE3FF"
  cyan-ink: "#4FE3FF"
  ice: "#A8F1FF"
  lilac: "#C9BDFF"
  pink: "#FF6FD8"
  ink: "#FFFFFF"
  ink-2: "#DADDF0"
  ink-3: "rgba(218,221,240,0.72)"
  ink-4: "rgba(218,221,240,0.5)"
  line: "rgba(255,255,255,0.08)"
  line-2: "rgba(255,255,255,0.16)"
  success: "#5BE3B0"
  warning: "#FFC86B"
  danger: "#FF6B8B"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-strong:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  meta:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
  figure:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
rounded:
  xs: "6px"
  sm: "9px"
  md: "12px"
  lg: "16px"
  xl: "18px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
components:
  button-primary:
    backgroundColor: "{colors.violet}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-3}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "36px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "22px" # 16px under 640 px
  card-inset:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.lg}"
    padding: "18px" # 14px under 640 px
  nav-item:
    textColor: "{colors.ink-3}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "36px"
    padding: "0 12px"
  nav-item-active:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "36px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "38px"
    padding: "0 12px"
  pill:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "22px"
    padding: "0 9px"
  day-tile-consulting:
    backgroundColor: "{colors.violet-tile}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  segmented-option-active:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "28px"
---

# Grvty – designsystem

Denne fil er regelsættet. Det visuelle opslagsværk er **Grvty designmodel** i Claude (https://claude.ai/artifact/5eZFwXLMez4PRyirchbues). Designsystemet vises ikke i platformen.

## Overview

Grvty arver sin verden fra investorpræsentationen: dybt rum (`space`), violet og cyan som energi, den åbne bane som symbol og hvide, tætte Inter-overskrifter, hvor nøgleordet står i lilla ("Din tid. **Dine vilkår.**").

Platformen er et **arbejdsredskab** (Operate). Verden bidrager med præcis fire ting: **typografi, farver, tæthed og signaturtrækkene** (forløbsringen, de taktile dage og score-ringen). Layout, navigation og kontroller er velkendte web-mønstre. Det fulde rum (stjernefelt, logoets bane i stor skala, forsidens atom, animation) bruges kun i **brand-øjeblikke**: forside, login, tomme tilstande, første match, godkendt SoW og første udbetaling.

Scene: senior-konsulenter og kundegodkendere, der arbejder i korte, fokuserede ryk på en bærbar, ofte om morgenen eller mellem møder. Mørkt tema som standard, fordi brandet er mørkt og øjeblikkene er korte. Efter login kan brugeren vælge lyst tema (se **Tema**). Kontrasten holdes høj nok til dagslys.

## Colors

- **Grund:** `space` er sidens bund. `surface` → `surface-2` → `surface-3` er tre lag op. Højere lag er lysere. Kort i kort bruger `surface-2`.
- **Violet** er handling og fremdrift: primærknap, aktive tilstande, konsulentdage og forløb.
- **Cyan/ice** er "nu" og "nyt": det aktuelle trin, i dag, matches og referral-indtægt. Det bruges sparsomt.
- **Lilla** er fremhævning: nøgleord i overskrifter og AI-genereret indhold.
- **Pink** er "ikke tilgængelig": ferie og utilgængelige måneder. Ikke fejl.
- **Statusfarver:** `success` (aktiv, godkendt, passer), `warning` (afventer, kræver handling, over budget), `danger` (fejl, destruktive handlinger). De bruges kun, hvor de betyder noget.
- **Gradient** `linear-gradient(100deg, #6E3BFF, #4FE3FF)` må kun bruges på: den ene primærknap pr. område, fremdrifts- og budgetbarer, forløbslinjen og ringen. **Aldrig på tekst.**
- Sekundær tekst er `ink-3`. Metadata er `ink-4`. Brug aldrig grå på farvede flader. Tag farven fra fladen.
- **Cyan som tekst eller ikon** bruger `cyan-ink`. `cyan` er til fyld, prikker og fokusringe.
- Hårdkod aldrig mørke farver (`#fff`, `rgb(14 10 34)`, `rgba(255,255,255,…)`) i arbejdsskærme. Brug tokens, så begge temaer virker. Undtagelser: hvid tekst på violet/gradient og mørk tekst på cyan-badges.

## Tema

- **Valg:** Mørk (standard), Lys og Følg system. Gemmes på brugeren (`User.theme`) og vælges under Konto › Udseende og i Mere-arket på mobil.
- **Kun efter login.** (app)-layoutet sætter `data-theme` på sin rod. Forside, login, e-mails og brand-øjeblikke med stjernefelt (`.space-stage`) er altid mørke.
- **Lyse værdier** (samme tokennavne, overskrevet under `[data-theme=light]`): space `#F4F3FA`, surface `#FFFFFF`, surface-2 `#EFECFA`, surface-3 `#E5E0F7`, ink `#110D2B`, ink-2 `#2C2847`, ink-3 `#5A5675`, ink-4 `#6F6B88`, line `rgba(17,13,43,.09)`, line-2 `rgba(17,13,43,.18)`, lilac `#5A2EE8`, ice `#0A6F86`, cyan-ink `#0A7F9C`, pink `#B5268F`, success `#0D7D57`, warning `#8F5A00`, danger `#C42149`. Violet, cyan og gradienten er uændrede.
- **Lyst tema i øvrigt:** svagere violet glød i toppen, hvid sidemenu, ordmærket i `#07080C` (`--wordmark`), banen uændret.
- `data-theme="dark"` inde i en lys flade genopretter de mørke værdier (fx forhåndsvisningen i temavalget).

## Typography

- **Inter** til al tekst i brugerfladen. Overskrifter i 700–800 med stram afstand. Brødtekst 14 px.
- **Sora 500** bruges kun i ordmærket, og kun som vektor (aldrig som skrift i UI).
- **Overskriftsmønstret:** en hvid sætning efterfulgt af et lilla nøgleord. Fx "Godmorgen, Anna. **Tre ting venter.**" Ét nøgleord pr. overskrift.
- **Ingen små versal-mærkater over overskrifter.** Overskriften bærer sig selv.
- **Tal:** `font-variant-numeric: tabular-nums` i tabeller, beløb og scorer. Store beløb vises i hele kroner med punktum som tusindtalsseparator ("49.200 kr."). Øre vises kun på fakturagrundlag og PDF.
- **Datoer på dansk:** "2. dec.", "uge 49". Aldrig `mm/dd/yyyy`.
- Brødtekst højst ca. 70 tegn bred.

## Layout

- **Skal:** fast sidemenu på 248 px (grupperet: fx *Arbejde, Muligheder, Penge, Dig*), topbjælke på 64 px med global søgning (⌘K), sprog, notifikationer og avatar. Én primær "skab"-knap nederst i menuen ("Bring en opgave ind" / "Ny opgave").
- **Indhold:** 32 px sidemargen. Grid med 20 px mellemrum. Overblik er 2 kolonner (ca. 1,5 : 1) og fuld bredde til kalender og lister.
- **Hver side starter med "hvad nu":** overskrift med status og derefter Næste skridt / Din næste handling.
- **Højst 5 faner** pr. objekt. Fanerne viser antal ting, der venter.
- **Mobil (under 1024 px):** sidemenuen bliver en bundbjælke med de 4 første punkter og *Mere*. Kort stables. Kalenderen viser 1 uge ad gangen. Skitse: designmodellen › Mobil.
  - **Topbjælke:** 56 px med logo (18 px), klokke og avatar. Sprogvalget ligger i *Mere* og under Konto. Ingen sløring bag logoet (gradienten forsvinder i et `backdrop-filter`-lag).
  - **Bundbjælke:** fanebladene er mindst 56 px høje, ikon 22 px, etiket 11 px på én linje med korte navne ("Opgaver", ikke "Mine opgaver"). Bjælken lægger `env(safe-area-inset-bottom)` til, og indholdet holder fri af den.
  - **Mere:** et ark nedefra over en dæmpet baggrund, med punkterne som fliser i 3 kolonner, sprogvalg og den primære knap. Lukker ved Escape, tryk udenfor og sideskift.
  - **Overblik (under 640 px):** rækkefølgen er status, ugestriben (`WeekStrip`: de fire uger side om side, man stryger, næste uge titter frem), Næste skridt, Penge og opgaver. I Næste skridt er hele rækken trykfladen med en pil. Penge foldes til én linje, når alt er 0. Tomme tilstande vises som én linje (`Empty compact`).
  - **Mobilmønstre:** lister i stedet for tabeller (det vigtige tal til højre), den primære handling fast lige over bundbjælken, ark nedefra i stedet for dialoger. Tid er bygget sådan: ugeskift, 7 dagknapper (prik = poster), dagens poster som rækker med statusstreg, registrering for den valgte dag og "Indsend uge" fast nederst. Opgavens tid følger samme mønster: uger som grupper af rækker med én samlet statusbadge (det, der kræver handling, vinder), handlinger i fuld bredde på mobil, og "Afvis" folder et begrundelsesfelt ud i stedet for et smalt felt ved knappen. Godkendelser er én indbakke: "Læs og godkend enkeltvis" (SoW, ændringer, milepæle) som rækker, man trykker sig ind på, og "Kan godkendes samlet" (uger, fakturagrundlag) som afkrydsningsrækker med beløbet til højre og "Godkend valgte" fast nederst. Afregning bruger pengerækker: titel og reference til venstre, beløb med farvet status under til højre, hele rækken er et link. Fakturagrundlagets linjer er rækker på mobil ("29 timer × 1.200 kr.") og tabel fra sm.
  - **Ord for parterne:** *køber* er virksomheden, der udbyder en opgave eller køber timer, *sælger* er den eller de, der leverer. Brug dem, hvor det handler om parten i aftalen (SoW, godkendelser, afregning, roller). *Konsulent* bruges om personen, man finder, matcher og sætter på et team. Kontraktteksterne (SoW-skabelon, vilkår, NDA, DPA) beholder deres definerede ord, til advokaten har gennemgået dem.
  - **Begge roller:** rollen følger adgang (sælger via godkendt profil, køber via medlemskab af en køberorganisation). Har en konto begge roller, får den ét samlet overblik: én kø med Næste skridt, hvor hver række bærer et rollemærke (`RoleTag`: "Køb" i cyan, "Salg" i lilla), Penge i to halvdele (afventer udbetaling / faktureret i år), "Dine roller" og opgaver med filteret Alle / Det jeg køber / Det jeg sælger. Menuen viser mærket ved punkter, der kun hører til én side (Tid = Salg, Konsulenter og køberorganisationen = Køb). Bundbjælken er Overblik, Opgaver, Tid, Godkend, Mere. Rollemærket vises kun for konti med begge roller. Skitse: designmodellen › Begge roller.
  - **Tæthed (under 640 px):** kortpolstring 16 px (`card`) og 14 px (`card-inset`). Sidetitel 22/28. Tal i kort 24 px.
- **Afstand:** mere luft over en overskrift end under. Tætte grupper, tydelig adskillelse.

## Elevation & Depth

Dybde skabes med **tonale lag** (`surface` til `surface-3`) og 1 px kanter (`line`, `line-2`), ikke skygger. Kun primærknappen har en blød, farvet skygge (`0 6px 20px -8px rgba(110,59,255,.9)`). Et nyt eller aktuelt element markeres med en 2 px cyan ring, ikke en glød.

## Shapes

Afrundede, bløde former som ringen. Knapper, piller og segmenter er helt runde (`pill`). Felter og dage bruger `md`. Kort bruger `lg`, paneler `xl`. Ingen skarpe hjørner og ingen kant i kun én side af et kort.

## Components

- **Næste skridt-række:** ikon i 36 px-boks, titel (body-strong), metalinje (meta) og én knap. Den vigtigste række har primærknappen, resten sekundær eller ghost.
- **Forløbsring (signatur):** de 7 trin *Scope → Match → Team → SoW → Aktiv → Tid → Betalt* tegnet som en bue med prikker. Gradienten følger fremdriften, og det aktuelle trin har en cyan ring. Bruges på opgavekort. På opgavens side vises den som en vandret tidslinje med ikon, trinnavn og kort status pr. trin.
- **Dagsfelter (signatur):** konsulent = fyldt violet, fractional = cyan tone, startup/equity = skraveret violet, fri = stiplet kant, ledig med match = stiplet cyan, ferie = pink tone. Bruges i ugevælger og 4-ugers kalender. Felterne trykkes på direkte.
- **Ret dagen, hvor du ser den (`CalendarEditor`):** på Overblik er hver dag i de fire uger en knap. Et tryk folder et panel ud lige under ugen (på mobil under striben) med de fem dagtyper som felter: Konsulent, Fractional, Startup, Fri og Ikke tilgængelig. Valget gemmes ved tryk og kan fortrydes. Panelet viser den faste uges værdi, "Nulstil til fast uge", "Gør det fast hver {ugedag}" og ved Ikke tilgængelig "Flere dage? Til og med". En ændret dag har en lille cyan prik. Den faste uge er skabelonen; pris, kontrakt og synlighed ændres kun under Profil › Vilkår ("Din faste uge"). Ingen ark eller dialog for én dag.
- **Kalender-abonnement (`CalendarSubscribe`):** under kalenderen står "Abonnér i din kalender". Panelet folder sig ud under kalenderen med et hemmeligt link (`/api/calendar/<token>.ics`), Kopiér og knapper til Google Kalender, Apple Kalender og Outlook. Feedet viser konsulentdage, fractional, startup og ikke tilgængelig som heldagsbegivenheder 26 uger frem (fri og ledig udelades, ens dage i træk bliver én begivenhed). Panelet siger, at alle med linket kan se dage og kundenavne, og har "Lav nyt link" og "Stop abonnementet". Kun envejs: man retter stadig dagene i Grvty.
- **Ugens tjek (`WeekCheck`):** fredag til søndag står "Ser næste uge rigtig ud?" øverst på Overblik med næste uges fem felter, "Ret" (åbner ugen i kalenderen) og "Ja, bekræft". Kortet har cyan kant, tæller ikke med i Næste skridt og kan slås fra ("Spørg ikke hver uge"; slås til igen under kalenderen). Under kalenderen og på profilen står, hvornår kalenderen sidst er bekræftet.
- **CV-byggeren (`src/components/cv/`):** onboarding har fire trin: Start, Dit CV, Vilkår, Godkend.
  - **Start (`CvStart`):** tre veje side om side. Upload er den stiplede drop-zone (hele feltet er filinput, valget sender med det samme) med LinkedIn-guiden under: Ressourcer › Gem som PDF og dataeksport som zip. Indsæt tekst og Start fra bunden er sekundære. Mens CV'et læses, dækker et ventelag siden med hvad der sker og antal sekunder; ingen opdigtede tællere.
  - **Dit CV:** redigering til venstre, køberens forhåndsvisning (`CvPreview`) til højre, sticky fra `lg`. På mobil er de faner (Redigér, Forhåndsvis). Øverst styrkemåleren: seks streger i violet→cyan og ét næste skridt.
  - **AI-forslag** er stiplede i lilac (`border-dashed border-lilac`, mærket "AI-forslag" med gnist) og bliver først rigtige data, når sælgeren bekræfter. Bekræftet indhold har grøn "Bekræftet". Forhåndsvisningen viser aldrig ubekræftet indhold.
  - **Erfaring (`RoleTimeline`):** tidslinje med violet prik for bekræftet og stiplet ring for AI-forslag. Ret folder formularen ud på stedet (`details`). Cases har cyan mærke. Ét AI-spørgsmål ad gangen ("Gør rollen stærkere") under den nyeste rolle uden resultat.
  - **Kompetencer (`SkillEditor`):** chips; stjerne = top 5 (udfyldt violet-gradient), kryds fjerner. Forslag står stiplede; tryk bekræfter, kryds afviser, "Bekræft alle". Gemmer med det samme.
  - **Godkend:** tjekliste med grønne flueben og gule ringe med "Ret". Knappen er deaktiveret med en forklaring, til alt er på plads.
- **Matchkortet (`ClientMatchCard`, `src/components/match/`):** køberens kandidat og sælgerens mulighed bygger på de samme dele.
  - **Pasform (`FitGrid`):** fire felter: Kompetencer, Tid, Pris, Start. Hvert felt har ikon og farve (success = passer, warning = delvist, danger = passer ikke) og en kort tekst med tallene. Beregnes ud fra data (`lib/match-fit.ts`), ikke af AI. Opgavens dagsbudget er budget delt med anslåede dage; behovet pr. uge er dage delt med uger.
  - **Ugen (`WeekFit`):** konsulentens fem dagsfelter i opgavens startuge, med kalenderens undtagelser, og noten "opgaven kræver N dage".
  - **Køber:** score-ring (stiplet "Ingen" uden score), pasform, ugen, bedste resultat (en case først) og én statuslinje. Kandidaterne grupperes efter næste skridt: Vil gerne (cyan kant, primærknap "Sig ja · gensidig interesse"), Foreslået, Venter på konsulenten, Gensidig. "Hvorfor" folder AI's begrundelse ud.
  - **Sælger:** faner Nye, Venter på køberen, Gensidige, Sagt nej tak. Fakta i fem felter (Tid, Varighed, Start, Sted, Budget farvet mod egen pris), din uge, "Hvorfor du er matchet", "Jeg er interesseret" og "Ikke nu". Sidepanel med næste skridt for CV'et og kalenderen.
  - **Sig nej tak:** folder ud på stedet med grunde som chips (radioknapper). Grunden vises aldrig for den anden part. Et nej kan fortrydes af den, der sagde det, under "Sagt nej tak".
- **Score-ring:** cirkel med cyan bue efter score (0–100) og tallet i midten.
- **Budgetbar:** 6–8 px gradientbar med tekst under: "30 % af budget · 29 % af tiden gået · På sporet".
- **Piller:** neutral, violet (info/AI), cyan (match/nyt), success, warning. Tekst i almindelige bogstaver.
- **Kildemærker på profil:** Verificeret (success), AI-genereret (violet), Selvrapporteret (neutral).
- **Segmentvælger** erstatter dropdowns med få valg. **Skyder** til priser med et felt for typisk prisniveau.
- **Godkendelsesliste:** afkrydsning, titel, beløb og "Se"-knap, plus "Godkend N valgte". Elementer, der skal læses (SoW, ændringer), kan ikke vælges i en samlet godkendelse.
- **Bekræftelser** sker i en dialog i designsystemet med et resumé af hvad og hvor meget. Aldrig browserens `confirm()`.
- **Tomme tilstande:** mærket (lille), én sætning og én handling.

## Logo

- **Mærket** er en åben, vippet bane: én tynd streg i gradienten violet → cyan, med en åbning nederst til højre. Samme form som forløbsringen.
- **Ordmærket** er "grvty" i Sora 500, −0,03 em, altid små bogstaver. Det findes kun som vektor (`src/components/brand-paths.ts`).
- **Former:** vandret logo (`<Logo />`, standard), mærket alene (`<Mark />`: favicon, app-ikon, tomme tilstande, fejringer).
- **Størrelser:** 32 (login, e-mail), 21 (sidemenu, forside), 18 (mobil), 14 (minimum). Favicon og ikoner har kraftigere streg.
- **Baggrunde:** mørk som standard; lys version (ordmærke `#07080C`) til print og PDF. Banen skifter aldrig farve.
- **Kilde:** alle logofiler genereres med `scripts/brand/generate.py` og `scripts/brand/png.js`. Tegn eller sæt aldrig logoet i hånden.

## Tagline

Grvty er en kurateret markedsplads for vidensarbejde og taler til begge sider: køberen og sælgeren. Dansk er primær; engelsk er en oversættelse.

- **Signatur:** **Arbejdet kredser om dig.** (*Work that orbits you.*) Står ved logoet: footer, e-mails, deling på sociale medier og præsentationer.
- **Hero:** **Vidensarbejde. Handlet direkte.** (*Knowledge work. Traded directly.*) Forsidens overskrift og afslutning. Én fælles knap: *Ansøg om adgang*.
- **Sælgerens fortælling:** **Én karriere. Mange kredsløb.** (*One career. Many orbits.*) Overskrift for afsnittet "For sælgere". Her bruges ordet *porteføljekarriere*, ikke "konsulenttimer".
- **Forsidens atom (`PlatformAtom`):** to baner af stjernelys (mærkets ellipse, drejet ±24°) kredser om Grvty, platformen i midten, som er en lille kerne med en blød glorie. Banerne er kun en svag glød; stjernerne tegner dem, som i `BrandOrbit`. Etiketterne Køber, Sælger og Grvty vises kun fra 1024 px. Kun på forsiden.
- Billedsproget er tyngdekraft, baner og kredsløb.

## Do's and Don'ts

**Gør**
- Start hver skærm med det, brugeren skal gøre nu.
- Vis beløb, før man godkender, og gebyret ved siden af ("+ 3 % Grvty-gebyr").
- Vis altid equity-forbeholdet ved ejerandele: "Ikke indkomst. Værdien er usikker og kan være 0."
- Mærk AI-indhold, og lad mennesket godkende.
- Tem browserens egne flader: markering, fokusring (2 px cyan), scrollbar og datovælger.

**Undgå**
- Versal-mærkater over overskrifter, gradient-tekst og glas/blur som pynt.
- Stjernefelt og stor ring i arbejdsskærme. De hører kun til brand-øjeblikke.
- Mere end 5 faner. Destruktive handlinger ved siden af hovedhandlingen (læg dem i ···-menuen).
- Emojis som ikoner. Brug ét ikonsæt med samme stregtykkelse (1,7 px, runde ender).
- Notifikationstal for ting, der ikke kræver handling.
