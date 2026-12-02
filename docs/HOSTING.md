# Læg Grvty på nettet: app.grvty.dk

Denne guide sætter en testinstallation op, som andre kan logge ind på fra deres egen computer. Den bruger:

| Del | Tjeneste | Formål |
|---|---|---|
| App og database | **Render** (render.com), region **Frankfurt (EU)** | Kører Grvty og PostgreSQL |
| E-mail | **Brevo** (brevo.com, fransk/EU) | Sender login-links og notifikationer |
| Domæne | **grvty.dk** hos din domæneudbyder | `app.grvty.dk` peger på Render |
| Daglige jobs | **GitHub Actions** (allerede i repository'et) | Påmindelser og søgeagenter |
| AI (valgfrit) | **Anthropic** (console.anthropic.com) | CV-analyse, interviews, scoping og matching |

Hostingen koster omkring 100–120 kr. om måneden: en lille betalt app-instans og en lille database hos Render. Tjek de aktuelle priser på render.com/pricing. Brevo er gratis op til 300 mails om dagen. Renders gratis-niveau egner sig ikke: appen går i dvale, og gratisdatabasen slettes efter en periode.

Tid: ca. 45 minutter. Ændringer i DNS kan tage op til et par timer om at slå igennem.

> Uploadede filer (CV'er og certificeringer) gemmes i databasen (`STORAGE_DRIVER=db`), så der ikke skal bruges en separat fillagringstjeneste.

---

## Trin 1: Opret konto hos Render og forbind GitHub
1. Gå til https://render.com → **Get Started**, og vælg **Sign up with GitHub**.
2. Giv Render adgang til repository'et `helstrup87/grvty`. Det er nok at vælge "Only select repositories".
3. Tilføj et betalingskort under **Account → Billing**.

## Trin 2: Opret databasen
1. I Render: **New + → Postgres**.
2. Udfyld:
   - **Name:** `grvty-db`
   - **Database:** `grvty`
   - **User:** `grvty`
   - **Region:** **Frankfurt (EU Central)**
   - **PostgreSQL Version:** 16
   - **Plan:** den mindste betalte (ikke Free)
3. Klik **Create Database**, og vent til status er **Available**.
4. Find **Internal Database URL** på databasens side, og kopiér den. Den bruges i trin 4.

## Trin 3: Opret mail hos Brevo
1. Opret en konto på https://www.brevo.com.
2. Gå til **Senders, Domains & Dedicated IPs → Domains → Add a domain**, og skriv `grvty.dk`.
3. Brevo viser nogle **DNS-poster** (DKIM, Brevo-kode og DMARC). Log ind hos din domæneudbyder, fx Simply, One.com eller DanDomain, og opret posterne præcis som vist. Klik derefter **Verify** i Brevo. Det kan tage lidt tid, før de slår igennem.
4. Opret afsenderen `no-reply@grvty.dk` under **Senders**.
5. Gå til **SMTP & API → SMTP**. Notér **SMTP server** (`smtp-relay.brevo.com`), **Port** (`587`) og **Login** (en adresse, der ender på `@smtp-brevo.com`). Klik **Generate a new SMTP key**, og kopiér nøglen.

## Trin 4: Opret appen (web service)
1. I Render: **New + → Web Service**, og vælg repository'et `helstrup87/grvty`.
2. Udfyld:
   - **Name:** `grvty`
   - **Region:** **Frankfurt (EU Central)**, samme som databasen
   - **Branch:** `main`
   - **Language/Runtime:** **Docker**. Render finder selv `Dockerfile`.
   - **Instance Type:** den mindste betalte (ikke Free)
3. Under **Environment Variables** tilføjer du:

| Key | Value |
|---|---|
| `DATABASE_URL` | Internal Database URL fra trin 2 |
| `APP_URL` | `https://app.grvty.dk` |
| `AUTH_SECRET` | En lang tilfældig tekst, fx fra https://generate-secret.vercel.app/32 eller 40+ tilfældige tegn |
| `AUTH_TRUST_HOST` | `true` |
| `ADMIN_EMAILS` | Din egen e-mail, fx `jon@grvty.dk` |
| `EMAIL_FROM` | `Grvty <no-reply@grvty.dk>` |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | Login fra Brevo (…@smtp-brevo.com) |
| `SMTP_PASSWORD` | SMTP-nøglen fra Brevo |
| `STORAGE_DRIVER` | `db` |
| `CRON_SECRET` | En anden lang tilfældig tekst. Gem den, den skal bruges i trin 6 |
| `ANTHROPIC_API_KEY` | *(valgfri)* din nøgle fra console.anthropic.com |

4. Under **Advanced** sætter du **Health Check Path** til `/login`.
5. Klik **Create Web Service**. Det første build tager 5–10 minutter. I loggen skal der stå `All migrations have been successfully applied` og til sidst `Ready`.
6. Test på den midlertidige adresse, som Render viser øverst, fx `https://grvty-xxxx.onrender.com/login`. Selve login skal dog først testes efter trin 5, fordi login-links peger på `APP_URL`.

## Trin 5: Forbind app.grvty.dk
1. I Render, på web servicen: **Settings → Custom Domains → Add Custom Domain**, og skriv `app.grvty.dk`.
2. Render viser en **CNAME**-post, fx `app` → `grvty-xxxx.onrender.com`.
3. Opret CNAME-posten hos din domæneudbyder:
   - **Navn/Host:** `app`
   - **Type:** `CNAME`
   - **Værdi:** adressen, som Render viser
4. Klik **Verify** i Render, når posten er oprettet. Render laver selv et HTTPS-certifikat.
5. Åbn https://app.grvty.dk, og log ind med din admin-e-mail. Login-linket kommer nu i din rigtige indbakke. Opsæt tofaktorgodkendelse.

> `grvty.dk` uden "app." er stadig fri, fx til en præsentationsside eller senere en landingsside.

## Trin 6: Slå de daglige jobs til
De daglige påmindelser og søgeagenter køres af GitHub.
1. På GitHub: repository'et → **Settings → Secrets and variables → Actions → New repository secret**.
2. Opret to secrets:
   - `APP_URL` = `https://app.grvty.dk`
   - `CRON_SECRET` = samme værdi som i trin 4
3. Test under **Actions → Scheduled jobs → Run workflow**. Den skal blive grøn.

## Trin 7: Klar til at invitere
- Gennemgå de juridiske tekster under **Admin → Juridiske tekster**. De er mærket som udkast, så længe de ikke er gennemgået af advokat.
- Opret dit konsulentselskab under **Organisation**.
- Invitér de første under **Invitér**. De får en mail med et link.

---

## Opdateringer
Hver gang der pushes til `main` på GitHub, bygger og udruller Render automatisk den nye version. Databasen og dens data bevares, og nye databaseændringer køres automatisk ved opstart.

## Fejlfinding
| Problem | Løsning |
|---|---|
| Build fejler | Se **Logs** i Render, og send de sidste linjer til udvikleren eller Claude. |
| `Can't reach database server` | Tjek, at `DATABASE_URL` er den **Internal** URL, og at app og database ligger i samme region. |
| Login-mail kommer ikke | Tjek spamfilteret. I Brevo: er domænet verificeret, og står der fejl under **Transactional → Logs**? Tjek `SMTP_*`-variablerne i Render. |
| Login-link peger forkert | `APP_URL` skal være præcis `https://app.grvty.dk` (uden `/` til sidst). |
| `app.grvty.dk` virker ikke | DNS kan tage op til et par timer. Tjek CNAME-posten hos domæneudbyderen. |

## Før rigtige kundedata
Se `docs/DEPLOYMENT.md` og `docs/GDPR.md`: databehandleraftaler med Render, Brevo og Anthropic, advokatgennemgang af tekster og en sikkerhedsgennemgang af koden.
