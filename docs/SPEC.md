# Grvty – kravspecifikation for pilot (v1)

> Status: godkendt og implementeret i pilot v1 · udarbejdet ud fra founder-præsentationen og afklaringsdialogen.
> Formål: en **rigtig pilot**, hvor founderen og de første kuraterede medlemmer gennemfører rigtige opgaver,
> så "Phase 01 – Prove the exchange" kan bevises med rigtige transaktioner.

## 1. Principper (gælder alle funktioner)

- **AI foreslår – mennesker godkender.** Intet AI-output bliver synligt, bindende eller faktureret uden en persons godkendelse.
- **Grvty er infrastruktur, ikke arbejdsgiver.** Grvty ansætter ingen; platformen understøtter uafhængige kommercielle relationer.
- **Gennemsigtig pris.** Kunden ser konsulentens sats + Grvtys gebyr. Ingen skjult avance.
- **Frihed frem for lock-in.** Ingen straffegebyrer for at forlade platformen.
- **Skalerbar datamodel.** Pilotens manuelle processer (fakturering, udbetaling, signatur) modelleres som selvstændige objekter med status, så integrationer kan kobles på uden omlægning.

## 2. Afgrænsning

| Emne | Beslutning |
|---|---|
| Formål | Rigtig pilot med rigtige brugere |
| Drift efter v1 | Overdrages til udvikler/bureau → standardteknologi + god dokumentation |
| Sprog / marked | Dansk + engelsk (brugervalg). DKK som standard, forberedt til flere valutaer |
| Adgang | Invitation (registreres som referral) + åben ansøgning. Admin godkender alle |
| Login | Magic link på e-mail + Google/Microsoft. 2FA krævet for admin-, godkender- og økonomiroller. MitID forberedt, ikke bygget. Ingen LinkedIn-import |
| Hosting | Docker-baseret (kan flyttes); pilot på EU-hostede administrerede tjenester |
| Design | Samme visuelle identitet som præsentationen (se §12) |
| Juridiske tekster | Udkast DA/EN skrevet af Claude, mærket "skal gennemgås af advokat", versioneret med accept-log |

## 3. Roller og organisationer

- **Person (bruger):** login, sprog, profil (for konsulenter), omdømme.
- **Organisation:** juridisk/økonomisk enhed (navn, CVR, moms, adresse, bank/betalingsoplysninger). Både **kundevirksomheder** og **konsulentselskaber** er organisationer.
- **Medlemskab med roller** (gælder begge typer organisationer):
  - `owner` – administrerer organisation og brugere
  - `manager` – opretter/scoper opgaver, deltager i matching (kunde) / byder ind og leverer (konsulent)
  - `approver` – godkender SoW, change requests, timer og fakturagrundlag
  - `finance` – ser og eksporterer fakturagrundlag og afregninger
- **Grvty-admin:** godkender medlemmer, verificerer certificeringer, administrerer gebyrsats, juridiske tekster, fakturagrundlag og udbetalinger.

## 4. Onboarding og profil (konsulent)

1. Upload CV (PDF/DOCX, max 10 MB) → **Claude udtrækker** en struktureret profil (erfaring, kompetencer, brancher, ansvar, uddannelse/certificeringer).
2. **AI-interview** (chat) om energi, ambitioner, foretrukne opgaver, tilgængelighed, pris og åbenhed for equity.
3. Konsulenten **redigerer og godkender** profilen. Intet er synligt før godkendelse – og før admin har godkendt medlemmet.
4. Hvert felt mærkes med kilde: **Verificeret** · **AI-genereret** · **Selvrapporteret**.
5. **Tilgængelighed og vilkår:** tilgængelige måneder, ugemønster (dage pr. uge pr. type: konsulent / fractional executive / startup-equity / fri), dags- og/eller timepris, kontraktlængde, lokation (remote/hybrid/on-site), kompensationsform (kun kontant / kontant + equity).
6. **Synlighed:** `public` (søgbar for godkendte kunder) · `matching_only` · `anonymous` (anonym profil, identitet afsløres trinvist).

## 5. Opgaver, scoping og matching (kunde)

1. Kunden opretter et behov → **AI-scoping-interview** udfordrer antagelser (fx "hvorfor 6 måneder?") og producerer: forretningsproblem, forventet resultat, leverancer, kompetencer, afhængigheder, risici/antagelser, realistisk varighed, estimeret indsats og budgetinterval inkl. buffer.
2. Kunden redigerer og godkender scopingen → bliver til **SoW-udkast**.
3. Opgaven kan oprettes af **kunden** eller af **et hvilket som helst medlem** (originator), som så bliver registreret som opgavens originator.
4. **Synlighed for opgaver:** `open` (vises på opgaveoversigten) · `confidential` (kun matchede konsulenter ser den; anonymiseret).
5. **AI-matching** i begge retninger: konsulenter til opgave og opgaver til konsulent, med score og begrundelse. Matching er en anbefaling – aldrig bindende.
6. **Fri søgning:** kunder søger i `public`-profiler; konsulenter ser åbne opgaver og kan melde interesse.

## 6. Teams

- En opgave kan have **flere konsulenter** (et team), hver med rolle, sats, enhed og allokering.
- Et medlem kan være både originator og leverandør på samme opgave (fx konsulent, der også leder leverancen).

## 7. Fortrolige søgeagenter

- Kunde (eller konsulent) opretter en **fortrolig søgning**, der løbende matcher nye og eksisterende profiler.
- Flow: match → anonymiseret profil vises (fx "A-417 · M&A-rådgiver") → **begge parter udtrykker interesse** → NDA/fortrolighedsvilkår accepteres i platformen → identitet og information afsløres → dialog/møde.
- Søgeagenter anbefaler; de forpligter aldrig nogen. Al afsløring logges.

## 8. Statement of Work og change requests

- SoW-skabelon (DA/EN) med: parter, baggrund, leverancer, tidsplan/milepæle, team og satser, prismodel (**time/dag** eller **fast pris med milepæle**), afregningsrytme, budget og buffer, afhængigheder, ansvar, ændringsregler, fortrolighed, IP, referral-aftale, kompensationsform, Grvty-gebyr, juridisk forbehold.
- **Godkendelse:** hver part godkender digitalt i platformen (indlogget bruger med approver-rolle; 2FA). Godkendt version **låses** med hash, tidsstempel, bruger og IP. **PDF-eksport** for offline kopi til begge parter.
- **E-signatur** (fx Penneo/DocuSign) er forberedt som en udskiftelig "signeringsmetode" i datamodellen.
- **Change requests (CR-001, …):** beskrivelse, ændring i scope/timer/budget/tid → godkendes af begge parter → ny SoW-version. Arbejde på ændringen registreres først efter godkendelse.

## 9. Referral rewards

- Aftales **pr. opgave**: originator foreslår **procentsats og varighed** (fx 5 % i 12 mdr., evt. aftrappende trin).
- De leverende konsulenter **accepterer** rewarden som en del af SoW'et.
- Rewarden **betales af den leverende konsulent** (fratrækkes konsulentens honorar). Kundens pris påvirkes ikke.
- Beregnes kun af **kontantdelen** af godkendt fakturagrundlag. Ikke finansieret af Grvtys gebyr.
- Invitationer registrerer "hvem bragte hvem ind" for sporbarhed; selve rewarden knyttes til opgaver.
- Investorer/aktionærer behandles som alle andre contributors – ingen referral-indtægt alene pga. ejerskab.

## 10. Tid, godkendelse, fakturagrundlag og afregning

- **Enhed** følger SoW: timer, dage eller fast pris/milepæle.
- Konsulent registrerer løbende; kundens **approver godkender ugevis**.
- **Ingen automatisk godkendelse.** Automatiske påmindelser efter 3 og 7 dage; derefter besked til Grvty-admin.
- **Fakturagrundlag** genereres månedligt (eller pr. milepæl) ud fra godkendte timer → skal **godkendes af kunden** før det kan faktureres.
- **Gebyr:** fast **3 %** lagt oven i kundens pris; admin kan ændre satsen, og satsen gemmes pr. opgave/SoW (historik bevares).
- **Pilot = kun registrering:** platformen beregner kundebeløb, gebyr, referral-andele og nettobeløb pr. konsulent og eksporterer grundlaget (CSV/PDF). Fakturering og udbetaling sker manuelt i regnskabssystem; admin markerer status (faktureret → betalt → udbetalt).
- **Datamodel forberedt til:** regnskabsintegration (e-conomic/Dinero) og betalingsløsning (Stripe Connect) via `Invoice`, `Payment`, `Payout`, `LedgerEntry` med eksterne referencer.

## 11. Cash · hybrid · equity

- Opgaver kan angive kompensationsform: **kontant**, **hybrid** eller **equity**, og parterne kan registrere de aftalte vilkår (andel, værdiansættelsesantagelse, vesting, opsigelse, IP) som tekst/struktureret notat.
- **Vigtig note (vises i platform og dokumentation):**
  > Grvty formidler alene kontakten og registrerer parternes aftalte vilkår for equity- eller hybridaflønning. Grvty faciliterer ikke overdragelse af ejerandele, aktier eller optioner, holder ikke investeringer og yder ikke rådgivning herom. Equity kan ende med at være værdiløs og tælles aldrig som kontant indtægt. I en senere fase kan parterne henvises til M&A- eller juridiske rådgivere på platformen; en sådan opgave kan generere indtægt for Grvty via den almindelige gebyrmodel.
- Gebyr og referral beregnes kun af kontantdelen.

## 12. Omdømme

- Efter afsluttet opgave giver kunden **feedback** (1–5 + tekst) pr. konsulent; vises som "platform-verified".
- Antal gennemførte opgaver på Grvty vises på profilen.
- **Certificeringer:** konsulent uploader dokumentation → admin markerer som verificeret.

## 13. Kommunikation

- **Beskedtråd pr. opgave/match** mellem kunde, team og originator; e-mailnotifikation ved nye beskeder.
- Ved fortrolige søgninger er tråden **anonym**, indtil begge har valgt at afsløre identitet.
- Notifikationer: e-mail + in-app.

## 14. Admin (Grvty back office)

- Godkend/afvis ansøgninger og invitationer; verificér certificeringer.
- Overblik over opgaver, SoW'er, matches, fortrolige søgninger (metadata – ikke indhold uden grund).
- Gebyrsats, juridiske tekster (versioner), skabeloner.
- Fakturagrundlag: eksport og statusopdatering (faktureret/betalt/udbetalt).
- Nøgletal for piloten: medlemmer, opgaver, transaktionsvolumen, gebyr, referral-andele.
- Revisionslog over følsomme handlinger.

## 15. Juridisk og GDPR

- Udkast (DA/EN): brugervilkår, privatlivspolitik, databehandleraftale (kunder), SoW-skabelon, NDA-skabelon, cookie-tekst. Alle mærket **"Udkast – skal gennemgås af advokat"**.
- Versionering af tekster og log over hvem der har accepteret hvilken version.
- Data i EU; underdatabehandlere dokumenteres (hosting, database, fillagring, e-mail, Anthropic/Claude).
- Brugerrettigheder: dataeksport og sletning af konto.
- Fortrolige data (CV, fortrolige søgninger, økonomi) med adgangskontrol og revisionslog.

## 16. Visuel identitet (fra præsentationen)

- Mørk "space"-baggrund `#020207`, flader `#120C2B` / `#1A1340`
- Primær violet `#6E3BFF`, cyan `#4FE3FF`, lilla `#C9BDFF`, pink (advarsel) `#FF6FD8`
- Gradient `linear-gradient(100deg, #6E3BFF, #4FE3FF)`
- Tekst `#FFFFFF` / `#DADDF0`
- Typografi: Plus Jakarta Sans (overskrifter), Inter (brødtekst)
- Ordmærke: "grvty" med små bogstaver

## 17. Uden for pilot (forberedt i datamodel, ikke bygget)

E-signatur, MitID, regnskabsintegration, betalingsløsning/automatisk udbetaling, mødebooking, LinkedIn-import, trappe-gebyr, facilitering af equity-transaktioner, mobilapp.
