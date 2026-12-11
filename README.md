# grvty

**Arbejdet kredser om dig.** (Work that orbits you.)

Grvty er en AI-understøttet børs, der forbinder uafhængige specialister, virksomheder, startups og de medlemmer, der bringer muligheder ind. Dette repository indeholder **pilotversionen (v1)**, der skal bevise "Phase 01 – Prove the exchange" med rigtige opgaver og transaktioner.

> Status: Pilot. Juridiske tekster er udkast og skal gennemgås af advokat. Fakturering og udbetaling sker manuelt (registrering i platformen). Se [docs/SPEC.md](docs/SPEC.md).

## Hvad kan pilotversionen?

| Område | Funktioner |
|---|---|
| Adgang | Login med link på e-mail, Google og Microsoft · TOTP-tofaktorgodkendelse for admin, godkender og økonomi · invitation (sporbar referral) og ansøgning · admin godkender alle medlemmer |
| Organisationer | Kunder og konsulentselskaber med CVR og roller (ejer, ansvarlig, godkender, økonomi) |
| Onboarding | CV-upload (PDF/DOCX) → Claude laver profiludkast · AI-interview om ambitioner, tilgængelighed og pris · felter mærket verificeret, AI-genereret eller selvrapporteret · profilen godkendes af konsulenten |
| Tilgængelighed | Ugemønster (konsulent, fractional, startup/equity, fri), dags- og timepris, utilgængelige måneder, kontraktlængde, arbejdssted, kontant eller equity · synlighed: synlig, kun matching eller anonym |
| Opgaver | Alle kan oprette opgaver (originator) · AI-scoping-interview, der udfordrer antagelser → scope med leverancer, varighed, indsats og budgetinterval · åben eller fortrolig |
| Matching | AI-rangering af anonymiserede profiler (nøgleords-fallback uden AI) · opgavetavle · gensidig interesse · trinvis afsløring af identitet efter NDA |
| Fortrolige søgeagenter | Private kriterier og et anonymt resumé · daglig kørsel · anonyme matches → interesse → NDA → identitet afsløres → beskeder |
| Teams | Flere konsulenter pr. opgave med rolle, sats, enhed og allokering |
| SoW | Genereres fra scope og team (DA/EN) · redigeres · sendes til godkendelse · digital accept fra kunde og alle konsulenter med tidspunkt, IP og SHA-256 · låste versioner · PDF · e-signatur forberedt |
| Ændringer | Ændringsanmodninger bliver nye SoW-versioner, som begge parter godkender |
| Referral | Aftales pr. opgave (procent og varighed) i SoW'et · betales af de leverende konsulenter · påvirker ikke kundens pris · referrer betaler ikke til sig selv |
| Cash, hybrid, equity | Kontantandel registreres · gebyr og referral kun af kontantdelen · Grvty faciliterer ikke equity-transaktioner (noten står overalt) |
| Tid og afregning | Tidsregistrering → ugentlig godkendelse hos kunden (aldrig automatisk, påmindelser efter 3 og 7 dage) · fakturagrundlag pr. måned eller milepæl → kundegodkendelse → bogføringsposter og udbetalinger · admin registrerer faktura, betaling og udbetaling · CSV/PDF |
| Gebyr | Fast 3 % oven i kundens pris (kan ændres af admin, gemmes pr. opgave og SoW-version) |
| Beskeder | Tråd pr. opgave og pr. afsløret match · e-mail og notifikationer i platformen |
| Omdømme | Kundefeedback efter afsluttet opgave · antal gennemførte opgaver · verificerede certificeringer |
| Admin | Nøgletal, medlemmer, opgaver, afregning, juridiske tekster med versionering og accept-log, gebyr, revisionslog |
| GDPR | Dataeksport (JSON) · sletning og anonymisering af konto · revisionslog · data i EU |
| Sprog | Dansk og engelsk (brugervalg) · DKK |

## Teknologi

Next.js 15 (App Router, server actions) · TypeScript · PostgreSQL + Prisma · Auth.js v5 · Tailwind CSS v4 · next-intl · Anthropic Claude (`@anthropic-ai/sdk`) · S3-kompatibel lagring · Nodemailer (SMTP) · pdf-lib · Vitest · Docker.

Se [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Kom i gang lokalt

> **Ikke-teknisk?** Følg [docs/TESTGUIDE.md](docs/TESTGUIDE.md) – en trin-for-trin guide til at installere og teste hele forløbet.

### Med Docker (hele stakken)

```bash
cp .env.example .env
docker compose up --build
```

- App: http://localhost:3000
- E-mails (også login-links): http://localhost:8025 (Mailpit)

Log ind med den e-mail, der står i `ADMIN_EMAILS` (standard `founder@example.com`). Den bliver automatisk admin.

### Uden Docker (udvikling)

Kræver Node 22 og PostgreSQL 16.

```bash
npm install
cp .env.example .env   # ret DATABASE_URL; sæt EMAIL_SERVER="console" for at få login-links i terminalen
npx prisma migrate dev
npm run db:seed
npm run dev
```

### AI

Sæt `ANTHROPIC_API_KEY` i `.env` for at aktivere CV-analyse, interviews, scoping og AI-matching (model: `AI_MODEL`, standard `claude-opus-5-5`). Uden nøgle virker platformen stadig: felterne udfyldes manuelt, og matching bruger nøgleord.

### Planlagte jobs

To endpoints skal kaldes dagligt med `Authorization: Bearer $CRON_SECRET`:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/reminders
```

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/search-agents
```

## Scripts

| Kommando | Beskrivelse |
|---|---|
| `npm run dev` | Udviklingsserver |
| `npm run build` / `npm start` | Produktionsbuild og -server |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Enhedstests (bl.a. gebyr, referral, hybrid og afrunding) |
| `npm run db:migrate` | Ny migrering (dev) |
| `npm run db:deploy` | Kør migreringer (prod) |
| `npm run db:seed` | Juridiske udkast og standardindstillinger (idempotent) |

## Dokumentation

- [docs/TESTGUIDE.md](docs/TESTGUIDE.md) – trin-for-trin guide til at teste platformen lokalt
- [docs/HOSTING.md](docs/HOSTING.md) – læg Grvty på nettet (app.grvty.dk på Render + Brevo)
- [docs/SPEC.md](docs/SPEC.md) – kravspecifikation for piloten
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) – arkitektur, datamodel og vigtige regler
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) – drift på EU-hostede tjenester
- [docs/GDPR.md](docs/GDPR.md) – persondata, databehandlere og rettigheder
- [docs/ROADMAP.md](docs/ROADMAP.md) – hvad der er forberedt, og hvad der mangler

## Vigtige forbehold

- **Juridisk:** Alle tekster (vilkår, privatlivspolitik, databehandleraftale, SoW og NDA) er udkast og skal gennemgås af advokat. Fakturering på vegne af medlemmer skal afklares med juridiske og skattemæssige rådgivere.
- **Equity:** Grvty formidler kun kontakten og registrerer vilkår. Grvty faciliterer ikke overdragelse af ejerandele.
- **AI:** AI foreslår, mennesker godkender. Estimater og matches skal altid vurderes af kvalificerede personer.
