# Arkitektur

> Visuel arkitekturtegning med status på moduler, mangler, tredjeparter og abonnementer: [`docs/arkitektur/index.html`](arkitektur/index.html). Den holdes ajour efter rytmen i `CLAUDE.md`.

## Overblik

En enkelt Next.js-applikation (App Router) med server-rendering og **server actions** til alle mutationer. Der er intet separat API-lag. Server actions validerer adgang ved hvert kald, og de få REST-endpoints under `src/app/api` bruges til filer, PDF, CSV, GDPR-eksport, Auth.js og cron.

```
Browser ──► Next.js (React Server Components + server actions)
              │   ├─ Auth.js v5 (database sessions, magic link / Google / Microsoft, TOTP-gate) + valgfri adgangskode (lib/password.ts: scrypt, egen session i samme tabel)
              │   ├─ next-intl (da/en, cookie-baseret)
              │   ├─ Claude via @anthropic-ai/sdk   (src/lib/ai.ts)
              │   ├─ S3-kompatibel lagring           (src/lib/storage.ts)
              │   └─ SMTP e-mail                     (src/lib/email.ts)
              ▼
           PostgreSQL (Prisma)
```

## Mappestruktur

```
prisma/
  schema.prisma        Datamodel (kommenteret)
  migrations/          SQL-migreringer
  legal/*.md           Udkast til juridiske tekster (DA/EN) – seedes som v1
  seed.mjs             Idempotent seed
src/
  app/
    (app)/             Indloggede sider (fælles layout med navigation)
      onboarding/      CV → AI-interview → vilkår → godkend
      assignments/     Opgaver + actions (scoping, team, SoW, CR, matching, feedback)
      searches/        Fortrolige søgeagenter
      time/ billing/   Tid, fakturagrundlag, udbetalinger
      admin/           Back office
    api/               Auth, filer, PDF, CSV, GDPR-eksport, cron
    invite/[token]/    Accept af invitation (offentlig)
    legal/[kind]/      Juridiske tekster (offentlig)
  components/          UI-komponenter (server components hvor muligt)
  i18n/                next-intl config + beskeder (da.ts er kilden, en.ts er typetjekket mod den)
  lib/                 Domænelogik
    billing.ts         Ren beregning af gebyr, referral, hybrid (enhedstestet)
    invoicing.ts       Fakturagrundlag → bogføringsposter og udbetalinger
    sow.ts             SoW-skabelon, hash og PDF
    matching.ts        AI-/nøgleordsmatching og regler for trinvis afsløring
    assignments.ts     Adgangsregler for opgaver
    session.ts         requireUser / roller / 2FA-gate
```

## Vigtige domæneregler (og hvor de bor)

| Regel | Implementering |
|---|---|
| AI foreslår, mennesker godkender | `lib/ai.ts`. Resultater gemmes som udkast med kildemarkering, og brugeren godkender eksplicit |
| 2FA for admin, godkender og økonomi | `requiresTwoFactor()` + `requireUser()` i `lib/session.ts`; sessionen markeres `twoFactorVerified` |
| Gebyr oven i kundens pris, sats gemt pr. opgave | `Assignment.feeRate`, `SowVersion.feeRate`, `lib/billing.ts` |
| Referral betales af konsulenten, kun af kontantdelen, kun inden for varigheden, ikke til sig selv | `calculateBilling()` i `lib/billing.ts` (tests i `billing.test.ts`) |
| Equity tælles aldrig som kontanter | `cashShare()`; `InvoiceBasis.equityNote` |
| SoW-godkendelse er låst til indholdet | `sowHash()` (SHA-256 over indhold og kommercielle vilkår); godkendelse afvises, hvis hashen ikke matcher |
| Ændringer = ny SoW-version | `createChangeRequest()` i `assignments/sow-actions.ts` |
| Ingen automatisk godkendelse af tid eller grundlag | `api/cron/reminders` sender kun påmindelser |
| Trinvis afsløring | `requiresStagedDisclosure()` + `maybeReveal()`; tråde oprettes først efter afsløring |
| Revisionsspor | `lib/audit.ts` → `AuditLog` |

## Datamodel (kort)

- **User** (person) ↔ **Membership** (roller) ↔ **Organization** (CLIENT eller SUPPLIER, CVR).
- **ConsultantProfile** + **Certification**; `fieldSources` gemmer kilden pr. felt.
- **Assignment** → **Match** (også for **ConfidentialSearch**) → **TeamMember**.
- **StatementOfWork** → **SowVersion** (indhold som JSON) → **SowApproval**; **ChangeRequest** peger på sin version.
- **TimeEntry** → **InvoiceBasis** (+ **InvoiceBasisLine**) → **Invoice** → **Payment**; **Payout** og **LedgerEntry** pr. grundlag.
- **Thread/Message**, **Notification**, **Feedback**, **LegalDocument/LegalAcceptance**, **PlatformSetting**, **AuditLog**.

`ExternalSystem` (MANUAL, ECONOMIC, DINERO, STRIPE) og `SignatureMethod` (IN_APP, E_SIGNATURE, MITID) er forberedt til integrationer.

## Tests

- `npm test`: enhedstests af beregningslogikken.
- End-to-end-flows (login, onboarding, opgave → SoW → tid → fakturagrundlag → udbetaling) er verificeret manuelt med Playwright under udviklingen. Et oplagt næste skridt er at gøre dem til en fast Playwright-suite i CI.
