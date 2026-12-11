# Drift och felsökning

## API-loggar

Alla definierade API-routes går genom den gemensamma request-wrappern i
`src/lib/server/api.ts`. Varje anrop får ett nytt servergenererat request-ID.
ID:t returneras i svarets `x-request-id`-header och även i JSON-felet när ett
anrop misslyckas.

En avslutad request skrivs som en JSON-rad:

```json
{
  "timestamp": "2026-11-05T12:00:00.000Z",
  "level": "warn",
  "event": "api.request.completed",
  "requestId": "18aa5429-245b-4df0-a38d-090b6b41f9c1",
  "method": "POST",
  "route": "/api/inventory/sessions/:id/complete",
  "status": 409,
  "durationMs": 34.2,
  "userId": "...",
  "organizationId": "...",
  "errorCode": "STALE_VERSION",
  "errorName": "AppError"
}
```

Loggnivån bestäms av statuskoden:

- `info`: lyckade svar
- `warn`: 4xx-svar
- `error`: 5xx-svar

Vid oväntade 500-fel loggas upp till fem stack frames. Felmeddelandets första
rad tas bort för att databasadresser eller andra värden från ett underliggande
fel inte ska följa med.

## Dataskydd i loggar

Loggern tar bara emot ett fast antal tekniska fält. Följande ska aldrig läggas
till i en loggrad:

- request- eller response-body
- cookies, sessionstoken eller authorization-headers
- lösenord eller återställningstoken
- inbjudningstoken
- e-postadress eller telefonnummer
- signaturbild eller produktbild
- query-parametrar

Dynamiska databas-ID:n och inbjudningstoken ersätts med platshållare i
route-fältet. `userId` och `organizationId` är interna ID:n som används för att
avgränsa felsökning. De ska omfattas av samma åtkomst- och lagringspolicy som
övriga produktionsloggar.

## Felsökning med request-ID

1. Läs request-ID från JSON-felets `error.requestId` eller nätverkssvarets
   `x-request-id`.
2. Sök efter exakt samma ID i serverloggarna.
3. Kontrollera route, status, errorCode och durationMs.
4. Använd userId och organizationId för att avgränsa berörd data utan att
   efterfråga lösenord, token eller formulärinnehåll från användaren.

Extern uptime-kontroll, liveness/readiness och backupkontroll införs i senare
driftleveranser.

## Central felrapportering

Applikationen använder Sentry för oväntade server-, route-, React- och
webbläsarfel. Integrationen är avstängd när DSN saknas. Följande variabler ska
sättas i staging och produktion:

```text
SENTRY_DSN=https://...@...ingest.sentry.io/...
NEXT_PUBLIC_SENTRY_DSN=https://...@...ingest.sentry.io/...
SENTRY_ENVIRONMENT=production
NEXT_PUBLIC_SENTRY_ENVIRONMENT=production
SENTRY_ORG=organisationens-slug
SENTRY_PROJECT=projektets-slug
SENTRY_AUTH_TOKEN=hemlig-byggtoken
SENTRY_RELEASE=git-commit-eller-release-id
```

`SENTRY_AUTH_TOKEN` används endast när source maps laddas upp under bygget och
får aldrig ges prefixet `NEXT_PUBLIC_`. Om auth-token saknas fungerar
felrapporteringen fortfarande, men stack traces från minifierad klientkod blir
svårare att läsa.

Klienttrafiken skickas via `/monitoring` utan cookies eller andra credentials.
Det gör att nuvarande `connect-src 'self'` kan behållas. Tracing och session
replay är avstängda; leveransen samlar bara in fel.

Sentry-filtreringen tar bort request-body, response-body, headers, cookies,
query-parametrar, fria extra-fält och Sentrys user-objekt. E-postadresser,
anslutningssträngar och tokenliknande värden maskeras i felmeddelanden.
Interna user- och organization-ID:n läggs endast till för oväntade API-fel så
att en incident kan avgränsas till rätt tenant.

Rekommenderade första larm i Sentry:

- nytt fel i produktionsmiljön
- samma fel minst fem gånger på fem minuter
- oväntade fel i inventeringsslutförande eller rapportgenerering
- fler än tio unika berörda användare för samma fel under en timme

Larmen skapas i Sentry efter att projekt, DSN och mottagare har konfigurerats.

## Pilotförfrågningar utan e-postavisering

Pilotförfrågningar sparas i `pilotRequests`. Tobias Lindblom ansvarar för att
kontrollera kön minst en gång per arbetsdag tills en separat aviseringstjänst
har beslutats. Listkommandot visar inga kontaktuppgifter, men markerar nya
förfrågningar som har väntat längre än 24 timmar:

```powershell
npm run pilot:requests -- list
```

Visa kontaktuppgifterna först när en enskild förfrågan ska hanteras:

```powershell
npm run pilot:requests -- show <id>
```

Efter faktisk kontakt förlängs lagringstiden till 90 dagar från den angivna
kontakttiden. Kommandot är en förhandsvisning tills `--apply` läggs till:

```powershell
npm run pilot:requests -- contacted <id> 2026-11-06T09:00:00Z
npm run pilot:requests -- contacted <id> 2026-11-06T09:00:00Z --apply
```

En begäran om omedelbar radering hanteras på samma sätt:

```powershell
npm run pilot:requests -- delete <id>
npm run pilot:requests -- delete <id> --apply
```

Nya poster får `lastContactAt` och `expiresAt` vid inskick. MongoDB:s TTL-index
raderar posten efter `expiresAt`; kör `npm run db:indexes` vid driftsättning av
modellen. Äldre poster saknar dessa fält och raderas inte automatiskt. Granska
först eventuell extern korrespondens och kör därefter:

```powershell
npm run pilot:requests -- backfill
npm run pilot:requests -- backfill --apply
```

Förhandsvisningen visar särskilt vilka äldre poster som redan passerat sin
beräknade lagringstid. Statusändringar i databasen räknas inte som kontakt och
förlänger därför inte lagringstiden.

## Riktad prestandamätning, 2026-12-10

Se [Performance & Native App Experience](performance-native-experience.md).
PERFORMANCE_LOGGING=1 aktiverar fas-/MongoDB-mätning för allmän scan,
inventeringsscan, platsräkning och inventerings-GET. Starta om före ny
databasanslutning. NEXT_PUBLIC_PERFORMANCE_LOGGING=1 kräver ny build/omstart
och skriver tekniska klientmått till console. Båda är normalt 0.
Server-Timing och x-performance-response-bytes finns bara i mätta svar;
byte avser lyckad JSON före komprimering. Nya mått får inte innehålla
request-ID, tokens, URL:er, bodies eller affärsdata. Använd befintligt
x-request-id separat i Network/driftlogg. Sentry tracing/replay är avstängt.

npm run performance:baseline skapar egen tillfällig MongoDB med syntetiska
tenants, 40–2000 produkter och högst 200 platser. Ingen .env laddas, ingen
angiven produktions-URI används. PERFORMANCE_SAMPLES kan vara 5–200 (standard 20).
Se sprintfilen för metodens begränsningar och återstående fysisk verifiering.

## Index och driftsättning efter etapp 3A

Scan-verifiering använder inventoryCounts-indexet organizationId +
inventorySessionId + locationId. Kör npm run db:indexes med Node 22 mot
avsedd miljö före release; skriptet skapar index och släpper inga befintliga.
Testerna använder egen tillfällig databas och kör inte detta mot driftdata.
Scan-svaret byter från inventory till inventoryId/inventoryRevision/place.
Efter 3B används förhandling via X-Inventory-Response: place-v1. Backend
behåller legacy scan-/PUT-svar för äldre öppna klienter. Tvinga inte omladdning
med osparade antal. Full GET, signering och PDF behåller sina serverkontrakt.

3B kräver dessutom det unika indexet inventoryCountOperations(organizationId,
inventorySessionId,operationId). Det nya spar-/återhämtningsflödet stoppar före
mutation om indexet saknas. Kör indexsteget före samordnad klient/backend-
release och behåll index/kvitton vid rollback. Inga TTL-raderingar av aktiva
operationsspärrar får införas. E2E-riggen skapar samma index enbart i egen
tillfällig databas. Se den gemensamma 3A/3B-releaseplanen i
[Performance & Native App Experience](performance-native-experience.md).
Ingen produktionsrelease eller databasändring utförs av sprintens mätningar.

V1 skickar även operationId i kroppen. Äldre strikta servrar ska avvisa
den före mutation; först då används legacy-kroppen. Ett förlorat svar från
legacy-vägen får aldrig tolkas som not_saved från en senare ny servers
saknade kvitto. Se härdningsavsnittet i sprintfilen inför blandade versioner.
