# Grvty – arbejdsregler for Claude

Projektet er dansk: UI-tekster, commits og dokumentation skrives på dansk.
Design følger `DESIGN.md`. Teknisk overblik findes i `docs/ARCHITECTURE.md`.

## Rytme: arkitekturtegningen holdes ajour

`docs/arkitektur/index.html` er den levende arkitekturtegning og statusside
(moduler, mangler, tredjeparter og abonnementer). Den er publiceret som
artifact med slug `3aa0b173-b2a9-4df7-b1b8-08389614567c`
(https://claude.ai/artifact/8Eu1hQqBWP7UKtuB7eXvN7).

Ved hver commit, der ændrer noget af følgende, opdateres tegningen **i samme commit**:

- et modul bliver bygget, ændrer status (planlagt → delvist → bygget) eller fjernes
- en tredjepart, integration eller et abonnement tilføjes, aktiveres, skifter plan eller pris
- et punkt under "Det der mangler" bliver løst eller kommer til
- hosting, domæne, database eller anden infrastruktur ændres

Sådan opdateres den:

1. Ret data i `<script>`-blokken (`mods`, `subs`, planlagte integrationer) og
   tabellerne under "Det der mangler". Tegningens fliser genereres fra `mods`.
2. Ret KPI-tallene og datoen "Status pr. …" i headeren.
3. Tilføj en række øverst i ændringsloggen (`<!-- LOG: … -->`) med dato og en
   kort beskrivelse.
4. Tjek siden med et screenshot (ingen JS-fejl, intet overløb).
5. Efter commit: republicér artifactet fra filen med `publish_files`
   (slug ovenfor, `as: index.html`), så linket altid viser seneste version.

Rene rettelser (fejlrettelser, tekst, styling uden ny funktion) kræver ikke opdatering.

## Rytme: designmodellen holdes ajour

Designsystemet vises **ikke** i platformen. Det bor to steder:

- `DESIGN.md` i repoet: regler og tokens. Læses før alt UI-arbejde.
- **Grvty designmodel** i Claude: det visuelle opslagsværk og lærredet for nye
  skærme. Design-canvas med slug `25a2f41d-727b-4423-a1e1-a50b490d5554`
  (https://claude.ai/artifact/5eZFwXLMez4PRyirchbues). Artboards ligger under
  `project/` (`Main.dc.html` = grundlag, `Komponenter.dc.html`, `Signaturer.dc.html`,
  `Logo.dc.html`).

Byg aldrig en designsystem- eller styleguide-side ind i appen igen.

Logoet bygges altid efter `Logo.dc.html` (opbygning, størrelsestrin, baggrunde),
uanset flade: app, e-mail, PDF, favicon, slides. Tabellen "Hvor det bruges" på
artboardet opdateres, når en flade rettes eller kommer til.

Ved hver commit, der ændrer et token i `globals.css`/`DESIGN.md`, eller tilføjer,
ændrer eller fjerner en komponent i `src/components/ui.tsx` eller
`src/components/ds/`, opdateres designmodellen i samme omgang:

1. Læs det berørte artboard fra canvasset (`read_file`), ret det, så det matcher koden.
2. Publicér ændringen med `publish_files` (mode `patch`) til slug ovenfor.
3. Nye skærme skitseres som nye artboards i designmodellen, før de bygges.

## Git

- Commit aldrig `.env` eller andre filer med hemmeligheder.
- Push til `main` udløser deploy på Render: push kun, når brugeren har sagt god for det.
