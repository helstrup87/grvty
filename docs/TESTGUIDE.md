# Testguide – kom ind og prøv Grvty på din egen computer

Denne guide kører hele platformen lokalt på din computer (Mac eller Windows). Intet sendes ud på internettet: alle e-mails – også login-links – fanges af en lokal testpostkasse.

Tidsforbrug: ca. 20 minutter første gang (mest ventetid), derefter 1 minut.

---

## Del 1 – Installér (kun første gang)

### Trin 1: Installér Docker Desktop
1. Gå til https://www.docker.com/products/docker-desktop/ og hent Docker Desktop til din computer.
2. Installér og start programmet. Vent til der står **"Engine running"** (grøn) nederst i Docker-vinduet.

### Trin 2: Installér en authenticator-app på din telefon
Admin og kunder med godkenderrolle skal bruge to-faktor-godkendelse. Brug fx **Google Authenticator**, **Microsoft Authenticator** eller **1Password**.

### Trin 3: Hent koden fra GitHub
1. Gå til https://github.com/helstrup87/grvty (log ind på GitHub).
2. Klik den grønne knap **Code** → **Download ZIP**.
3. Pak ZIP-filen ud, fx til skrivebordet. Du får en mappe, der hedder `grvty-main`.

### Trin 4: Åbn en terminal i mappen
- **Mac:** Åbn programmet *Terminal*. Skriv `cd ` (med mellemrum efter), træk mappen `grvty-main` ind i vinduet, og tryk Enter.
- **Windows:** Åbn mappen `grvty-main` i Stifinder, klik i adresselinjen øverst, skriv `powershell` og tryk Enter.

### Trin 5: Lav din konfigurationsfil
Kør denne kommando i terminalen:

- **Mac:**
  ```bash
  cp .env.example .env
  ```
- **Windows (PowerShell):**
  ```powershell
  copy .env.example .env
  ```

Åbn filen `.env` i en teksteditor (fx TextEdit/Notesblok) og ret linjen:

```
ADMIN_EMAILS="founder@example.com"
```

til din egen e-mail – fx `ADMIN_EMAILS="jon@grvty.dk"`. Den e-mail bliver automatisk admin.

**Valgfrit – AI:** Har du en API-nøgle fra Anthropic (https://console.anthropic.com), så indsæt den i linjen `ANTHROPIC_API_KEY=""`. Så virker CV-analyse, AI-interview, AI-scoping og AI-matching. Uden nøgle virker alt andet, og du udfylder blot felterne selv.

Gem filen.

### Trin 6: Start platformen
I terminalen:

```bash
docker compose up --build
```

Første gang tager det 5–10 minutter. Platformen er klar, når du ser en linje med **`Ready`** eller **`✓ Starting...`** fra `app-1`. Lad terminalvinduet stå åbent.

---

## Del 2 – De to adresser du skal bruge

| Adresse | Hvad |
|---|---|
| http://localhost:3000 | **Grvty** |
| http://localhost:8025 | **Testpostkassen (Mailpit)** – her lander alle e-mails, også login-links, uanset hvilken e-mailadresse du bruger |

Fordi alle e-mails lander i testpostkassen, kan du bruge **opdigtede e-mails** til test-brugere, fx `anna@test.dk` og `bo@test.dk`.

**Tip – flere brugere på én gang:** En browser kan kun være logget ind som én bruger ad gangen. Brug derfor:
- dit normale browservindue til **admin** (dig),
- et **privat/inkognito-vindue** til **konsulenten**,
- en **anden browser** (fx Safari/Edge/Firefox) til **kunden**.

---

## Del 3 – Log ind som admin

1. Gå til http://localhost:3000 → **Log ind eller ansøg**.
2. Skriv din admin-e-mail (den fra trin 5) → **Send login-link**.
3. Gå til http://localhost:8025, åbn mailen "Log ind på Grvty" og klik **Log ind**.
4. Du bliver bedt om at slå to-faktor-godkendelse til: scan QR-koden med din authenticator-app, skriv den 6-cifrede kode → **Aktivér**.
5. Du er nu på **Overblik** som admin. Gå til **Organisation** og opret dit eget konsulentselskab (navn og CVR) → **Opret organisation**.

---

## Del 4 – Det fulde forløb (ca. 15 minutter)

### A. En konsulent søger om optagelse *(inkognito-vindue)*
1. Gå til http://localhost:3000/login, skriv `anna@test.dk` → **Send login-link** → klik linket i testpostkassen.
2. Vælg **Jeg er uafhængig specialist**, skriv navn og en kort tekst, sæt flueben ved vilkårene → **Send ansøgning**.
3. Onboarding:
   - **Upload**: Med AI-nøgle: upload et CV (PDF/DOCX). Uden: klik **Spring over – udfyld selv**.
   - **Forstå**: Udfyld overskrift og kompetencer, fx `PMO, Change management, Procesredesign` → **Gem**.
   - **Interview**: Med AI-nøgle: svar på spørgsmålene og klik **Lav profiludkast fra interview**. Uden: klik **Spring over**.
   - **Vilkår**: Vælg fx Man–Ons = *Konsulent*, skriv en **dagspris** (fx 8200) → **Gem**.
   - **Godkend**: Se profilen → **Godkend profil**.
4. Bliv i Annas vindue og gå til **Organisation** → opret hendes selskab (fx "Holm Advisory ApS") → **Opret organisation**. *(Kan først gøres, når hun er godkendt – vend tilbage hertil efter trin B.)*

### B. Admin godkender konsulenten *(dit normale vindue)*
1. **Admin** → **Medlemmer** → find Anna → **Godkend**.
2. I Annas vindue: genindlæs siden. Hun har nu fuld adgang. Udfør trin A.4.

### C. En kunde søger om optagelse *(anden browser)*
1. Log ind som `bo@test.dk` (login-link i testpostkassen).
2. Vælg **Jeg repræsenterer en virksomhed**, skriv navn, virksomhedsnavn (fx "Nordlog A/S") og CVR → **Send ansøgning**.
3. Kunden får godkenderrolle og skal derfor slå to-faktor til (scan QR-koden med din app – du kan have flere konti i appen).
4. Admin (dit vindue): **Admin** → **Medlemmer** → **Godkend** Bo.

### D. Kunden opretter en opgave *(Bo)*
1. **Mine opgaver** → **Ny opgave**. Titel fx "Ordre-til-kontant efter ERP-migrering", beskrivelse "Vi har brug for en ledelseskonsulent i seks måneder" → **Opret og start AI-scoping**.
2. Med AI-nøgle: svar på scoping-assistentens spørgsmål og klik **Lav scope-udkast**. Uden: gå til fanen **Overblik**.
3. Udfyld/ret scope-felterne. **Vigtigt uden AI:** skriv kompetencer der matcher Annas, fx `PMO, Change management`. Sæt flueben ved **Jeg har gennemgået og godkender dette scope** → **Gem**.
4. Klik **Udgiv til matching** → **Find matches**. Anna bør dukke op med en score.
5. Klik **Vis interesse** ved Anna.

### E. Konsulenten svarer *(Anna)*
1. **Matches** → **Jeg er interesseret**. Nu er der gensidig interesse, og de kan skrive sammen under **Beskeder**.

### F. Kunden sætter teamet *(Bo)*
1. På opgaven → fanen **Matches** → **Foreslå til team**.
2. Udfyld rolle (fx "Transformation lead") og allokering (fx "3 dage/uge"); satsen hentes fra Annas profil → **Foreslå til team**.

### G. Statement of Work – begge parter godkender
1. *(Bo)* Fanen **SoW** → **Lav SoW-udkast**. Ret evt. tekster → **Gem** → **Send til godkendelse** → **Godkend som kunde**.
2. *(Anna)* Åbn opgaven under **Mine opgaver** → **SoW** → **Godkend som konsulent**.
3. Opgaven er nu **Aktiv**. Klik **PDF** for at se det låste SoW med godkendelser og SHA-256.
4. *(Valgfrit)* Fanen **Ændringer**: Anna opretter en ændringsanmodning → begge godkender den nye SoW-version.

### H. Tid og godkendelse
1. *(Anna)* **Tidsregistrering** → registrér fx 1 dag i dag → **Registrér**. Klik **Se alle uger** → **Indsend uge**.
2. *(Bo)* **Godkendelser** → **Gennemgå** → **Godkend**.

### I. Fakturagrundlag
1. *(Bo)* Opgaven → fanen **Afregning** → **Lav grundlag**. Du ser konsulenthonorar + Grvty-gebyr (3 %) = kundens pris.
2. **Godkend fakturagrundlag**.

### J. Admin registrerer faktura, betaling og udbetaling *(dig)*
1. **Admin** → **Afregning** → skriv et fakturanummer → **Markér faktureret** → **Markér betalt** → **Markér udbetalt**.
2. *(Anna)* **Afregning**: udbetalingen står som **Udbetalt**.

### K. Afslut og giv feedback
1. *(Bo)* Opgaven → **Overblik** → **Markér som afsluttet** → fanen **Feedback** → giv stjerner og kommentar.
2. *(Anna)* **Min profil** viser nu gennemført opgave og kundefeedback.

---

## Del 5 – Andre ting du kan prøve

- **Referral:** Lad Anna oprette en opgave for "En anden virksomhed (jeg bringer opgaven ind)" med Bos e-mail. Anna står som den, der har bragt opgaven ind, og kan sætte referral-% og varighed i SoW'et. Lav en tredje konsulent (fx `carl@test.dk`), som leverer – så ser du referral fratrukket hans honorar og udbetalt til Anna.
- **Fortrolig søgning:** *(Bo)* **Fortrolige søgninger** → **Ny fortrolig søgning**. Konsulenter ser kun det anonyme resumé; identitet deles først efter gensidig interesse og accept af fortrolighedsvilkår.
- **Anonym profil:** *(Anna)* **Min profil** → **Redigér tilgængelighed & vilkår** → synlighed **Anonym**.
- **Invitationer:** **Invitér** → send en invitation; den lander i testpostkassen.
- **Kolleger og roller:** *(Bo)* **Organisation** → invitér en kollega som *Godkender* eller *Økonomi*.
- **Engelsk:** Skift **DA/EN** nederst i menuen.
- **GDPR:** **Konto** → **Download mine data** eller **Slet min konto**.
- **Admin:** Nøgletal, juridiske tekster (versioner og accepter), gebyrsats og revisionslog under **Admin**.

---

## Del 6 – Stop, start igen og nulstil

| Hvad | Sådan |
|---|---|
| Stop | Tryk `Ctrl + C` i terminalen (eller kør `docker compose down`) |
| Start igen | `docker compose up` (dine data er gemt) |
| Hent nyeste version | Download ZIP igen fra GitHub, kopiér din `.env` over, og kør `docker compose up --build` |
| **Nulstil alt** (slet alle test-data) | `docker compose down -v` |

---

## Fejlfinding

| Problem | Løsning |
|---|---|
| `docker: command not found` | Docker Desktop er ikke installeret eller ikke startet. |
| `port is already allocated` | Et andet program bruger port 3000, 5432, 8025 eller 9000. Luk det, eller genstart computeren. |
| Login-linket kommer ikke | Kig i testpostkassen http://localhost:8025 – mails sendes aldrig til din rigtige indbakke. |
| "Linket er udløbet" | Login-links virker i 30 minutter og kun én gang. Bestil et nyt. |
| Mistet to-faktor-koden | Nulstil med `docker compose down -v` (sletter alle testdata). |
| Ingen matches uden AI | Sørg for at opgavens kompetencer indeholder samme ord som konsulentens (fx `PMO`), og at konsulentens profil er godkendt. |
| AI-fejl | Tjek at `ANTHROPIC_API_KEY` er korrekt i `.env`, og genstart med `docker compose up`. |
| Noget andet | Kopiér de sidste linjer fra terminalen og send dem til udvikleren (eller til Claude). |

> Husk: Dette er en testinstallation. Brug ikke rigtige kundedata, før platformen er sat op på EU-hosting med databehandleraftaler, og de juridiske tekster er gennemgået af en advokat (se `docs/DEPLOYMENT.md` og `docs/GDPR.md`).
