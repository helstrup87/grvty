# Drift og deployment

Applikationen er en container (`Dockerfile`, Next.js "standalone"). Ved opstart køres `prisma migrate deploy` og et idempotent seed (`docker-entrypoint.sh`).

## Anbefalet pilotopsætning (EU)

| Komponent | Forslag | Note |
|---|---|---|
| App | Container på fx Fly.io (`fra`/`arn`), Render (Frankfurt), Scaleway eller Azure Container Apps (West Europe) | Alternativt Vercel med EU-region for functions |
| Database | Managed PostgreSQL 16 i EU (Neon, Supabase, Scaleway, Azure) | Daglig backup + point-in-time recovery |
| Filer | S3-kompatibel EU-lagring (Scaleway Object Storage, Cloudflare R2 EU-jurisdiktion, AWS S3 eu-central-1) | Privat bucket, server-side kryptering |
| E-mail | EU-baseret SMTP (fx Brevo, Mailjet, Postmark EU) | SPF, DKIM og DMARC på afsenderdomænet |
| AI | Anthropic API | Databehandleraftale med Anthropic; se docs/GDPR.md |
| Cron | Udbyderens scheduler eller GitHub Actions | Dagligt kald af de to cron-endpoints |

## Miljøvariabler

Se `.env.example`. Påkrævet i produktion: `APP_URL`, `DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `ADMIN_EMAILS`, `EMAIL_SERVER`, `EMAIL_FROM`, `STORAGE_DRIVER=s3` + `S3_*`, `CRON_SECRET`. Valgfrit: `ANTHROPIC_API_KEY`, `AI_MODEL`, Google/Microsoft-nøgler.

OAuth callback-URL'er:
- Google: `https://<host>/api/auth/callback/google`
- Microsoft: `https://<host>/api/auth/callback/microsoft-entra-id`

## Første opstart

1. Deploy containeren med miljøvariablerne. Migreringer og seed kører automatisk.
2. Log ind med en e-mail fra `ADMIN_EMAILS`. Du bliver admin og skal opsætte tofaktorgodkendelse.
3. Gennemgå og offentliggør de juridiske tekster under **Admin → Juridiske tekster**, efter advokatgennemgang.
4. Opret dit eget konsulentselskab under **Organisation**, og invitér de første medlemmer.

## Planlagte jobs

```
0 7 * * *  curl -fsS -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/reminders
30 7 * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/search-agents
```

## Sikkerhed

- Alle sider og handlinger kontrollerer adgang på serveren (`requireUser`, rolle- og deltagerregler).
- Tofaktorgodkendelse (TOTP) kræves for admin, godkender og økonomi. TOTP-hemmeligheder krypteres med AES-256-GCM, afledt af `AUTH_SECRET`.
- Filer leveres kun til ejeren eller en admin, og admin-adgang logges.
- Følsomme handlinger skrives i revisionsloggen.
- **Før rigtige kundedata:** få en udvikler til at gennemgå koden, lav en penetrationstest, opsæt rate limiting på login-endpointet (fx i en reverse proxy) samt fejl- og oppetidsovervågning.
