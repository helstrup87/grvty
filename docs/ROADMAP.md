# Roadmap og forberedte udvidelser

## Forberedt i datamodellen (ikke bygget)
| Udvidelse | Forberedelse | Næste skridt |
|---|---|---|
| Regnskabsintegration (e-conomic/Dinero) | `Invoice.system`, `externalRef`, `Payment`, `LedgerEntry` | Opret faktura via API, når et grundlag er godkendt; synkroniser betalinger |
| Betalingsløsning (Stripe Connect) | `Payout.system`, `externalRef`, `ExternalSystem.STRIPE` | Connected accounts for konsulentselskaber og automatiske udbetalinger |
| Faktureringsagent | `InvoiceBasis`, `InvoiceLine`, `Payout`, `LedgerEntry`, auditlog | Agent kontrollerer grundlaget mod godkendt tid, SoW og satser, afstemmer konti mod regnskab og bank og forbereder udbetalinger. Et menneske godkender, før penge flyttes. Kræver regnskab og Stripe Connect først |
| E-signatur (Penneo/DocuSign) | `SowApproval.method`, `externalRef`, `SignatureMethod.E_SIGNATURE` | Send den låste SoW-PDF til signering og gem resultatet som godkendelse |
| MitID | `SignatureMethod.MITID` | Login eller signering via en MitID-broker |
| Trappe-gebyr (fx 2 % over 1,5 mio.) | Gebyrsats gemmes pr. opgave og SoW-version | Beregn satsen pr. kunde eller konsulent ud fra årsvolumen |
| Mødebooking | – | Kalenderlink i beskedtråde |
| LinkedIn-import | – | Kun med tilladelse og hvor dataadgang tillader det |

## Fase 2 – Strengthen the network
- Rigere omdømme: feedback fra begge parter, referencer og "repeat client"-markering.
- Teamdannelse på tværs af opgaver med AI-forslag til teamsammensætning.
- Bedre søgeagenter: e-mail-digest og tærskler pr. søgning.
- Playwright-testsuite i CI.

## Fase 3 – Expand the exchange
- Equity- og hybridarbejde med partnere (fx henvisning til M&A- eller juridiske rådgivere på platformen; indtægt via den almindelige gebyrmodel). Grvty faciliterer fortsat ikke selv transaktioner med ejerandele.
- Startup- og investor-økosystem.
- Flere valutaer og lande (datamodellen har `currency` på alle beløb).
