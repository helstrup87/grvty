# GDPR og persondata

> Arbejdsdokument – skal gennemgås af juridisk rådgiver.

## Roller
- Grvty er **dataansvarlig** for medlemmers konto-, profil- og aktivitetsdata.
- Grvty er **databehandler** for personoplysninger, som kunder lægger ind i opgaver (se `prisma/legal/DPA.*.md`).

## Kategorier af data
Kontodata, profil- og CV-data, AI-samtaler, aftaler og godkendelser (med IP), tid, beskeder, økonomidata og revisionslog. Der behandles ikke følsomme data (art. 9); brugerne opfordres til ikke at angive dem, og AI-interviewet er instrueret i ikke at spørge om dem.

## Underdatabehandlere (skal udfyldes ved valg af udbydere)
| Formål | Udbyder | Region | Overførselsgrundlag |
|---|---|---|---|
| Hosting | [vælges] | EU | – |
| Database | [vælges] | EU | – |
| Fillagring | [vælges] | EU | – |
| E-mail | [vælges] | EU | – |
| AI (CV, interviews, scoping, matching) | Anthropic | [tjek aktuelle muligheder for databehandling og -lagring] | DPA + SCC |

## Dataminimering i AI-kald
- **Matching** sender kun anonymiserede profilbeskrivelser til AI'en (kompetencer, erfaring, tilgængelighed, vilkår), ikke navn eller e-mail (`anonymisedProfileText`).
- **CV-analyse** sender CV'et, fordi det er selve formålet. Det står i onboarding-teksten og i privatlivspolitikken.
- **Fortrolige kriterier** i søgeagenter sendes kun til AI'en og vises aldrig for konsulenter eller admins.

## Rettigheder i platformen
- **Indsigt og portabilitet:** Konto → "Download mine data" (`/api/account/export`).
- **Sletning:** Konto → "Slet min konto". Profil, CV-filer, AI-samtaler, notifikationer og medlemskaber slettes, og brugeren anonymiseres. Regnskabsdata (fakturagrundlag, udbetalinger, SoW-godkendelser) bevares anonymiseret i 5 år efter bogføringsloven.
- **Berigtigelse:** Brugeren redigerer selv sin profil og konto.

## Sikkerhed
TLS, krypteret lagring hos udbyderne, rollebaseret adgang, tofaktorgodkendelse for følsomme roller, krypterede TOTP-hemmeligheder, revisionslog og private filer.

## Åbne punkter før produktion
1. Vælg udbydere, og indgå databehandleraftaler.
2. Advokatgennemgang af vilkår, privatlivspolitik, DPA, SoW og NDA.
3. Fortegnelse over behandlingsaktiviteter (art. 30).
4. Vurdering af, om der er behov for en konsekvensanalyse (DPIA) for AI-matching.
5. Procedure for håndtering af sikkerhedsbrud (72 timer).
