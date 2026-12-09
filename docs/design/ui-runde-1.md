# UI/UX-runde 1 – ændringsliste til godkendelse

Bygger på de godkendte mockups (overblik for konsulent, kunde og admin · Din tid, dine vilkår · Opgavens forløb) og designsystemet i `DESIGN.md`. Ingen ændringer i forretningslogik, data eller rettigheder. Det er udelukkende brugerflade.

## 1. Designsystemet i koden
1. `DESIGN.md` og `PRODUCT.md` i roden af repository'et.
2. Tokens (farver, typografi, afstande og runding) samlet i `globals.css`. Inter erstatter Plus Jakarta Sans.
3. Fælles komponentbibliotek i `src/components/ds/`: Button, Pill, Panel, Field, Segmented, Slider, Tabs (højst 5), NavRail, TopBar, NextStepRow, ApprovalList, LifecycleRing, LifecycleTimeline, DayTile/WeekCalendar, ScoreRing, BudgetBar, EmptyState, ConfirmDialog og Icon (Lucide).
4. `/styleguide`: en side i appen (kun for admin), der viser alle komponenter. Den er reference ved hver fremtidig ændring.
5. Browserens egne flader temes: markering, fokusring, scrollbar og datovælger på dansk.

## 2. Skal og navigation (F2)
6. Grupperet sidemenu pr. rolle (konsulent, kunde og admin) med højst ca. 10 punkter.
7. Topbjælke med global søgning (⌘K: opgaver, personer og fakturagrundlag), sprog, notifikationer og avatar-menu (konto og log ud).
8. "Bring en opgave ind" / "Ny opgave" altid synlig. "Opgaver" og "Mine opgaver" samles til én side.
9. Notifikationstallet tæller kun ting, der kræver handling.
10. Mobil: bundbjælke med 4 grupper.

## 3. Overblik (F3)
11. Konsulent: Næste skridt, Penge (netto, referral, ejerandel med forbehold), 4-ugers kalender med matches i ledige dage og aktive opgaver med forløbsring.
12. Kunde: Til godkendelse med flere godkendelser på én gang (dog ikke SoW), forbrug mod budget og opgavekort med budgetbar, forløbsring og score-ringe.
13. Admin: Kræver handling, økonomiflow, opgaver pr. trin i forløbet og fase 01-nøgletal.

## 4. Din tid, dine vilkår (F4)
14. Onboarding trin 4 og profilens vilkår: månedsknapper, dagsfelter i stedet for dropdowns, prisskyder med typisk prisniveau, segmentvælgere og synlighedskort.
15. Live-panel: illustreret indkomst, potentiel ejerandel med forbehold og opgaver, der passer til vilkårene.
16. Trinviser for onboarding.

## 5. Opgavens forløb (F5)
17. Tidslinje med de 7 trin, kort status pr. trin og markering af det trin, der kræver handling.
18. 9 faner bliver til 5: Overblik · Team · SoW og ændringer · Tid og afregning · Beskeder.
19. "Din næste handling" øverst, med beløb, fx "Godkend begge uger · 41.000 kr.".
20. Budget mod tid ("På sporet").
21. Farlige handlinger flyttes til ···-menuen. Alle `confirm()` erstattes af en bekræftelsesdialog med resumé.

## 6. Brand-øjeblikke (F1)
22. Forside og login i præsentationens rum: ring, stjernefelt og overskrift med lilla nøgleord. Gradient-teksten fjernes.
23. Tomme tilstande med lille ring. En kort fejring ved første match, godkendt SoW og første udbetaling.

## Ikke med i denne runde (tages i runde 2)
De 8 P2-fund og 2 P3-fund fra kritikken: forklaring af fagord, bedre fejlbeskeder, AI-advarsel samlet ét sted, datavisualisering i afregning, mobiloptimering af lange formularer.

## Sådan verificeres det
- Typecheck, lint, tests og build.
- Ende-til-ende-gennemgang i browseren af alle tre roller, som i de tidligere tests.
- Skærmbilleder af alle ændrede sider sammenlignet med de godkendte mockups. Du får dem, før der pushes.

## Status ved levering
Alle 23 punkter er bygget på branchen `ui-runde-1`. Afvigelser og præciseringer:
- Punkt 4: Designsystem-siden lå under admin som fanen **Designsystem** (`/admin/styleguide`). Den er fjernet 9. dec. 2026: designsystemet bor nu kun i designmodellen i Claude (se `CLAUDE.md`).
- Punkt 3: Komponenterne ligger i `src/components/ui.tsx` (basis) og `src/components/ds/` (signaturkomponenter). Segmented og Slider findes indtil videre kun i vilkårseditoren og flyttes ud, når de skal bruges et andet sted.
- Punkt 18: Underfanerne vises som en lille knapgruppe under fanerne: Team/Matches, SoW/Ændringer, Tid/Afregning. AI-scoping og Feedback hører under Overblik.
- Punkt 23: Fejring vises ved gensidig interesse (de første 3 dage), ved SoW godkendt af alle (7 dage), ved udbetaling (14 dage) og efter samlet godkendelse af tid.
