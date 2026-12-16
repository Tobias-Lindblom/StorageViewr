# Performance & Native App Experience

Uppdaterad 2026-12-15. Etapp 0–1 är godkänd, etapp 2 är genomförd och
etapp 3A är genomförd och automatiskt slutverifierad. Etapp 3B är godkänd. Etapp 4 är implementerad och funktionellt automatiskt verifierad enligt slutrapporten nedan. Fysisk acceptans och stabil prestandabedömning återstår.
Utgångspunkt: main, 0f57609364c05fa6684cdb993f9466fca1daf490. Arbetskatalogen var ren.
Större produktfunktioner och redesign är frysta under sprinten.

## Status och avgränsning

Produktkärnan är transaktionsskyddad och väl testad. Den ursprungliga granskningen nedan avser etapp 0–1.
Aktuella förändringar och mätresultat för godkända etapp 2, 3A och 3B redovisas
längst ned. Etapp 3B godkändes med kompletteringar 2026-12-11. Etapp 4 och dess avgränsade fokusarbete godkändes 2026-12-14. Etapp 3C och större PWA-ändringar kräver
fortsatt nytt godkännande enligt sprintunderlaget. PDF-utseende, innehåll, beräkningar och historiska underlag
är skyddade. Ingen produktionsdatabas används av tester eller mätkommandot.

Granskningen omfattar README, package, architecture, requirements,
performance-audit, mobile-workspace, mobile-verification, glassmorphism-review,
ui-style, operations, CI samt scanner-, inventerings-, API-, databas-, fokus-,
viewport-, signerings- och service worker-koden.

## Teknisk baslinje och Quality #25

App Router, React, TypeScript, Mongoose/MongoDB-transaktioner, Zod, Playwright,
Sentry och en begränsad PWA-service worker används. Node-kravet är >=22.13 <23;
CI använder 22.20.0. Datorns ordinarie Node var 24.22.3, vilket gav EBADENGINE
vid installation. Slutverifieringen körs med Node 22.20.0 i processens PATH,
utan ändrad systeminstallation eller engines-regel.

Quality #25, run 48314833092, avser fortfarande HEAD. GitHub rapporterar failure
för verify (jobb 148341346589). Ingen senare commit finns som rättar det.
Jobbloggen ger 404 BlobNotFound och steglistan är tom. Den historiska felraden
kan därför inte bevisas. Den lokalt reproducerade aktuella CI-blockeringen är
npm audit; CI kör audit före lint/test/build. Detta bevisar inte exakt vilket
steg som stoppade den historiska körningen. Ny fjärrkörning krävs efter push;
ingen sådan körning har beställts här.

| Kontroll | Före ändringar | Efter etapp 0–1 |
| --- | --- | --- |
| Lint | Godkänd | Godkänd |
| Typecheck | Godkänd | Godkänd, inklusive slutlig build |
| Integration | 116/116, 0 fel | 122/122, 0 fel, inklusive sex nya mättester |
| Build | Godkänd efter omkörning | Godkänd, Next 16.4.5, mätning avstängd |
| E2E och Axe | 26 godkända, 4 avsiktligt hoppade, 0 fel; 6,3 min | 27 godkända + 1 URL-timeout i full körning; sista fallet godkänt vid riktad omkörning. 4 avsiktligt hoppade; se körhistorik |
| Dependency audit | Underkänd | 0 sårbarheter |
| Fysisk iOS/Android | Ofullständig tidigare verifiering | Väntar på fysiska enheter |

Next 16.4.3 avbröt först build och E2E-start med en säkerhetsvarning; samma
kommandon gick vidare vid omkörning. Detta inträffade före kodändringar.
Baslinjens fyra E2E-hopp gäller mobiltester som avsiktligt inte körs i
desktopprofilen. Pixel 7-profilen är Chromium-emulering, inte fysisk Android.
Befintliga utvecklingsvarningar: NO_COLOR/FORCE_COLOR, LCP-rekommendation för
Report-image.png och långt workspace-design-test. Dessa är inga nya testfel.

### Webbläsarkörning med mätningen på

Den första utökade körningen gav 26 godkända, 4 avsiktligt hoppade och två
navigationstimeouter. Båda nya performance-flow-fallen passerade, inklusive
aktiva klientmått, Server-Timing och kontroll av att UI inväntar serversvar.
Desktopens produktnavigation hade HTTP 200 efter 15 648 ms mot testets 15 s.
Skannerns verifiering svarade 200 (3 244 ms över HTTP; 237 ms inne i wrappern)
och destinationen svarade också 200 efter 13 657 ms, men den sammanlagda kedjan
överskred URL-väntans 20 s. Spåren pekar på kalla navigationer i next dev;
kompilering/transport/rendering är inte separat profilerade här.

Funktionstesterna får nu 60 s för dessa kalla navigationer och skannertestet
120 s totalt. Befintliga kontroller av omedelbar panelvisning och UI-status
behåller sina tidsgränser. Detta är ingen ändring av prestandamålen och inget
bevis på godkänd produktionslatens. Hela sviten körs även med mätningen av.

### Webbläsarkörning med mätningen av

Full körning: 27 godkända, 4 avsiktligt hoppade och en timeout i mobilens
arbetsvytest (7,2 min). De två tidigare felen passerade. Det återstående felet
var en URL-kontroll av Tillbaka till lager med Playwrights standardgräns 5 s.
Servern hade svarat 200; den exakta orsaken till klientens fördröjda navigation
är inte isolerad. Alla URL-navigationer i arbetsvytestet använder nu samma
separata 60 s som övriga navigationer, utan ändrade UI-statuskrav.
Det kvarvarande mobilfallet passerade därefter vid riktad omkörning med en
worker (3,5 min totalt, 3,3 min test). Det innebär att samtliga 28 körbara fall
har passerat över full körning och omkörning; det är inte en enda helt grön
fullkörning efter den sista justeringen. Båda nya performance-flow-fallen
har passerat både med och utan mätningen. Ny Quality-körning i CI återstår.

### Rättade beroendeblockeringar

En upprepad audit före rättningen rapporterade 18 berörda beroendeposter
(5 critical, 7 high, 6 moderate); första rapportomgången rapporterade 12.
Antalen inkluderar transitiva kedjor och är inte antal oberoende fel.

- Next och eslint-config-next: 16.4.3 → 16.4.5.
- Mongoose: 9.11.4 → 9.12.2, med MongoDB-driver 7.8.0.
- Befintliga overrides: glob 14.0.2 → 14.0.9, minimatch 11.0.1 → 11.0.12.
- Kompatibla transitiva uppdateringar av bland annat cross-spawn och terser.
- mongodb-memory-server: 10.4.3 → 12.0.0. Testverktygets driver 6 saknar rättning
  för SRV-valideringsfelet. Testernas MongoDB-server är explicit låst till
  7.0.24 för reproducerbarhet. Första körningen behövde ladda ner cirka 600 MB;
  dess totala 402,6 s är därför inte ett mått på appens prestanda.

Ingen force-fix eller uppgradering till nästa huvudversion av appens ramverk.
Kontrollera audit igen vid release. Underlag:
[Next-rättning](https://github.com/advisories/GHSA-mfr8-8qww-v76h),
[MongoDB SRV](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c),
[testverktyg 12](https://github.com/typegoose/mongodb-memory-server/releases/tag/v12.0.0).

## Bekräftade grundorsaker i aktuell kod

| Fynd | Kod och konsekvens |
| --- | --- |
| Seriell kamerastart | qr-scanner.tsx väntar på import(jsqr) före getUserMedia. Hur mycket detta kostar beror på cache, nät och enhet. |
| Avkodningsslinga | Huvudtråd, hela bilden, högst 960 px, canvasmått tilldelas varje varv och 180 ms paus efter bearbetningen. Loopperiod = bearbetning + 180 ms. |
| Full inventering vid QR | scanner/service.ts → getInventory läser alla scope-, count-, level- och produktdokument i en konsekvent snapshot. Svaret innehåller hela inventeringen. |
| Sparande blockerar på full GET | CountPlace väntar på onSaved → InventoryWorkspace.reload innan sheet stängs och sparmeddelandet visas. |
| Sparfel och synkfel blandas | PUT och efterföljande GET ligger i samma try/catch. Ett GET-fel efter lyckad commit kan presenteras som misslyckat sparande. |
| Upprepade datasökningar | loadInventory använder filter över alla counts/levels per plats och find per rad. CPU-andelen behöver profileras separat. |

Kodstrukturerna är bekräftade; alla är inte kvantifierade på fysisk mobil.
Ingen uppskattad tidsvinst redovisas som uppmätt förbättring.

Cyan outline finns i globals.css/workspace-theme.css och programmatisk
återfokusering i scanner-button, inventory-workspace, menyer och bottom-sheet.
Detta kan förklara ramen, men iOS-PWA:ns inmatningsmodalitet och det exakta
utlösande förloppet är ännu inte reproducerade här. Kontrollerna har delvis
hover-gating; vissa kortrader har fortfarande generell :hover.
Ingen global blur, outline:none eller fokusändring har införts.

## Etapp 1: införd mätning

Befintliga server-performance-operationer och API-loggar återanvänds.
Sentry förblir felrapportering med tracing/replay avstängt. Ingen ny
telemetritjänst eller nytt runtimeberoende har tillkommit.

### Aktivering

Sätt PERFORMANCE_LOGGING=1 och NEXT_PUBLIC_PERFORMANCE_LOGGING=1 i en separat
mätmiljö. Båda är normalt 0 i .env.example. Klientflaggan bakas in vid build;
serverflaggan ska finnas före databasanslutningen för MongoDB-monitoreringen.
Starta om/bygg om vid byte. Avstängt läge gör inga User Timing-mätningar och
aktiverar inga MongoDB-lyssnare. Stäng av och bygg om efter mätningen.

| Område | Mätpunkter och gränser |
| --- | --- |
| Panel | scanner.open: Skanna-tryck till nästa paint efter mount. Hela inanimationen ingår inte. |
| Kamera | scanner.decoder-load, scanner.camera.first/repeat (getUserMedia inklusive eventuell behörighetsdialog), scanner.first-frame (start till första läsbara bild). first/repeat gäller denna sidladdning, inte enhetens behörighet. |
| QR | scanner.first-frame-to-code; scanner.decode-total med antal avkodningar (endast jsQR, inte canvasöverföringen); scanner.code-to-request från avkodning till dispatch. Manuellt flöde har separat dispatchprov från resolve. |
| Verifiering | scanner.request / inventory.scan-request: fetch och JSON-parsning. inventory.scan-to-count: callback/state till nästa paint. scanner.resolve: resolve-kedjan till paint. |
| Spara | inventory.save-feedback: tryck till nästa paint med busy-state. inventory.save-request: PUT och JSON-parsning. inventory.after-save: efter PUT till onSaved/helomladdning/stängning och paint. inventory.save-workflow: hela väntkedjan. |
| Omladdning | inventory.reload-request och inventory.state-to-paint separerar GET/JSON från state/paint. |
| Server | request-performance för scanner.resolve, inventory.scan, inventory.count, inventory.reload. auth_tenant, rate_limit, validation, verify, inventory_read, transaction, serialize vid befintliga gränser. verify inkluderar inventory_read: faser får inte summeras rakt av. |
| Databas | databaseCommands och databaseCommandMs avser verkliga MongoDB-kommandon i request-kontexten, inklusive getMore/commit. Tiden inkluderar driver/nätverk/server, inte bara query-exekveringsplan. Samtidiga kommandotider kan överlappa. |
| Transaktion | transactionAttempts/retries räknar skrivtransaktionens callbackförsök i saveLocationCount. Inte antal commit-retries eller snapshotläsningens försök. |
| Payload | x-performance-response-bytes: lyckat JSON-svars UTF-8-storlek före HTTP-komprimering; endast när servermätningen är på. Felbytes lämnas okända. |

Server-Timing exponeras bara för dessa fyra avgränsade API-operationer vid
aktiverad mätning. Befintligt x-request-id finns kvar för separat driftfelsökning.
Nya prestandaloggar innehåller inga request-/tenant-/användar-/produkt-ID:n,
URL:er, QR-värden, bodies, signaturer eller affärsvärden. MongoDB-lyssnarna läser
aldrig command/reply-dokument. Klientoperationer har fast allowlist.
Console är lokal insamling; inga mått skickas av denna kod till Sentry.
Befintliga API-loggars tidigare interna ID:n och åtkomstpolicy kvarstår.

Klienten använder Performance API. User Timing-poster rensas efter avslut för
att undvika växande historik; JSON-rader används för insamling. Decode-tider
summeras per kameraförsök i stället för en loggrad per bildruta. Nästa paint är
en proxy, inte bevis på användbarhet på en fysisk telefon. Behörighetsdialog
och bakgrundstid får inte blandas med varm normalanvändning.

## Uppmätt serverbaslinje före flödesoptimeringar

[Råa aggregat och första anrop](performance-native-baseline.json).
Kör npm run performance:baseline med Node 22. Sätt PERFORMANCE_SAMPLES=100 för
samma provantal (standard 20, tillåtet 5–200).

Kommandot skapar alltid en egen MongoMemoryReplSet, ersätter MONGODB_URI före
anslutning och laddar ingen .env. Fixtures har egna tenants, riktiga modellindex,
en placering per produkt och jämn fördelning mellan platserna. En plats räknas
upprepat med ordinarie revisions-/versionskontroller. Det mäter verkliga
services + snapshot/skrivtransaktion + API-serialisering i samma Node-process.
HTTP, autentisering, rate limiting, kamera och browser ingår inte. Databasen
går över lokal loopback; ingen Atlas/Vercel-latens simuleras.
100 varma prover per operation och datamängd. Första anropet sparas separat;
det är inte en ny serverprocess eller kall databas.

Miljö: Windows, Node 22.20.0, Next 16.4.5, Mongoose 9.12.2, MongoDB 7.0.24.
Mätningens overhead ingår. Ingen annan build/E2E kördes samtidigt.

| Produkter / platser | Scan P50 / P95 ms | Spara P50 / P95 ms | GET P50 / P95 ms | Scan / GET byte, sista varma provet |
| --- | ---: | ---: | ---: | ---: |
| 40 / 10 | 22,2 / 27,1 | 32,4 / 39,9 | 16,9 / 20,0 | 13 025 / 12 971 |
| 100 / 40 | 29,1 / 37,8 | 36,1 / 54,3 | 22,9 / 32,8 | 33 913 / 33 859 |
| 500 / 100 | 52,2 / 78,1 | 34,7 / 63,0 | 46,8 / 69,1 | 152 897 / 152 843 |
| 2000 / 200 | 130,9 / 200,6 | 35,3 / 44,1 | 125,2 / 149,9 | 581 407 / 581 353 |

Inga skrivtransaktionsomförsök observerades i dessa seriella prover. Det är
inte ett samtidighetstest. Maxvärdena, inklusive lokala utstickare, finns kvar
i JSON. P50/P95 är beskrivande för denna körning, inga produktions-SLO:er.

Mönstret stöder att prioritera avgränsad platsläsning och ta bort blockerande
GET. Skrivtransaktionen är relativt stabil i provet, medan scan/GET och payload
växer med inventeringen. Enskilda frågors CPU-/nätverksandel är inte isolerad.

| Jämförelse | Före | Efter | Uppmätt vinst |
| --- | --- | --- | --- |
| Flödesoptimering | Ovanstående baslinje | Inte implementerad | Saknas; inga procenttal anges |
| Beroendeaudit | Underkänd | 0 kända sårbarheter | Kvalitetsrättning, inte latensmått |
| Fysisk kamera/QR/tryck→fortsätt | Saknas | Saknas | Kräver enhetsprotokoll |

## PWA, säkerhet och integritet

- Kamera: cleanup stoppar tracks vid avmontering, stängning, dold sida och sen
  getUserMedia-resolution. Verifiering avbryts med AbortController. Återstart
  efter bakgrundsläge kräver användarens handling. Livscykeln bevaras.
- AppViewport återställer visualViewport/CSS-variabler vid pageshow, focus och
  visibilitychange. Endast redigerbara fält blur:as vid suspend. Befintligt
  skydd för scrollgränser, safe areas och pinch zoom finns kvar.
- Signering använder ResizeObserver, skalar vektorstrokes och undviker
  unsupported Fullscreen-flöde i iOS-PWA. Fysisk rotationskontroll återstår.
- SW v4 precachar offlinesida/ikoner, gör nätverksförsök för navigation och
  cachelagrar inga API-svar/saldomutationer. Manifest: standalone, orientation
  any. Ingen offline-skrivkö har införts.
- Tenant/roll, QR-origin/scope, stale versions/revision, rollback, samtidighet,
  exakta pengar, immutable snapshots, signering och PDF passerar i den
  befintliga integrationssviten. Mättester kontrollerar kontextisolering,
  dataskydd, UTF-8-byte och att diagnostikfel inte ersätter resultat eller fel.

Fysisk status från 2026-10-30 gäller: iPhone-baseline delvis godkänd; PWA-rotation
och träffytor efter appväxling väntar på omtest; Android inte testad. Tidigare
fel antas inte kvarstå bara för att fysisk återtest saknas.
Se [mobil verifiering](mobile-verification.md).

## Föreslagen implementation per återstående etapp

| Etapp | Konkreta ändringar efter godkännande | Filer och beroenden |
| --- | --- | --- |
| 2 Scanner | Parallell decoder/kamerainitiering, återanvänd import och ändra canvasmått endast vid behov. Mät CPU/loop före intervall/ROI/upplösning. Behåll stop/abort/visibility och manuell väg. Separera kod läst från serververifierad. | scanner/qr-scanner, scanner-button, scanner-sheet, inventory-scanner och scanner-transition/performance-flow-tester |
| 3a Platsläsning | Tenant-scopad service för aktiv session + warehouse + rätt scope + platsens levels/products/counts. Samma kontroller för QR/manuell kod. Auktoritativ platssnapshot med revision/version. Full läsväg kvar för granskning/historik. | scanner/service, inventory/session-queries, scan-route, count-place-state, count-place, alla call sites och tenant/QR-tester |
| 3b Spara/fortsätt | Bevara lås/versioner. Returnera bekräftad platssnapshot och serverberäknad progress/revision efter commit. UI visar bara bekräftade resultat. Separera PUT-fel från GET/synkfel. Ingen automatisk ommutation vid okänt nätutfall. Skydda dubblettsubmit och sena svar. Slutgranskning läser auktoritativt fullständigt underlag. | inventory/sessions, count-route, count-place, inventory-workspace, client-api, counting/performance-flow-tester |
| 3c Full läsning | Gruppera counts/levels per location och använd Map. Behåll snapshottransaktion, historiska namn, decimaler och output. Profilera före projektion/indexändring. | session-queries, modeller och fixture-mätning |
| 4 Fokus/pek | Reproducera iOS-modalitet; gemensam strategi för keyboard/touch/mus/hybrid. Bevara synligt keyboardfokus, semantik, Tab/Shift+Tab/Enter/Space/Escape och fokusåtergång med preventScroll där lämpligt. Granska hover och reduced motion. Ingen global outline:none eller klick→blur. | globals.css, workspace-theme/controls, bottom-sheet, scanner-button, menyer, inventory-workspace, viewport och kort |
| 5 PWA | Fysisk reproduktion av appbyte, keyboard, safe area, scroll och rotation. Ändra bara kvarstående fel. Ingen cache av tenantdata eller offline-mutation. | app-viewport, bottom-sheet, inventory-signature, pwa-registration, sw.js, manifest, mobilprotokoll |
| 6 Backend/infrastruktur | Mät riktig HTTP kall/varm, Atlas-frågor/explain och index; kontrollera Vercel/Atlas-region manuellt. Ingen ny cache, pool-/regionändring eller materialisering utan mätdata och korrekt invalidation. | server/db, inventoryfrågor, create-indexes.ts, driftkonfiguration |
| 7 Regression | Wrong tenant/warehouse/scope, roller, stale version/revision, samtidiga writes, inaktivering, tomma platser, nätfel efter commit, abort, dubbeltryck och PDF/historiska rapporter/fysisk mobil. | counting, foundation, inventory, report, e2e och mobile-verification |
| 8 Acceptans | Samma data/enhet/build/nätprofil före/efter. Absoluta ms och procent endast där jämförbart. Inga löften från emulator/loopback. | sprintfil, baslinje-JSON och fysiskt protokoll |

Worker/BarcodeDetector är P2 och prövas bara vid uppmätt behov. De får inte
bli ett nytt krav för att skanna på iOS.

### Mät- och testprotokoll för nästa etapp

1. Separat testorganisation på HTTPS, samma origin som APP_URL, utskrivna
   etiketter och syntetiska 40/100/500/2000 produkter. Respektera högst 200
   platser/session och 500 rader/plats. Lägg till snedfördelat stort platsprov,
   tom plats och delvis/genomförd inventering.
2. Notera commit, produktionsbuild, Node/browser/OS/modell, bildstorlek,
   nätprofil/RTT, regioner, cold/warm, första/upprepad kamera och om
   behörighetsdialog ingår. Separata kohorter, inga råa affärsdata.
3. Minst 100 varma prov per operation/kohort för beskrivande P50/P95. Kall
   process/chunk och första behörighet redovisas separat med antal. Rapportera
   även fel/abort. Blanda inte bakgrundsläge med aktiv användning.
4. Bra nät, dokumenterad långsam profil, paketförlust/avbrott och okänt svar
   efter commit. Kameratest kräver riktig kamera.
5. Lint, typecheck, alla integration/PDF, build, E2E/Axe, audit. Touch, mus,
   keyboard, 200 % zoom, reduced motion/transparency.
6. iPhone Safari + PWA och Android Chrome + PWA. Appbyte med/utan fältfokus,
   rotation med strokes, upprepad öppna/stäng kamera och kontroll av stoppade
   tracks. Markera väntande fysisk kontroll; Chromium är inte iOS/WebKit.

Preliminära mål: feedback <100 ms, upprepad kamera <700 ms, tydlig QR <300 ms,
serververifiering <500 ms, spara <800 ms och uppdatering efter svar <100 ms.
Inte verifierade i produktion. Mätgränser, maskin och nätprofil måste definieras
innan acceptans bedöms.

## Risker, kvarvarande arbete och rekommenderad ordning

**P0:** Audit rättad lokalt. Kvarvarande E2E-fall passerar vid riktad omkörning,
men dev-navigationerna är tidskänsliga. Ny Quality-körning och fysisk releasekontroll
återstår; historiska CI-loggen saknas. Nästa större flödesändringar kräver
godkänd första omgång.

**P1:** Platsverifiering, blockerande GET, sparad/synkfel, seriell kamerastart,
iOS-fokusreproduktion och fysisk PWA. Största datarisken är kontrakt/state efter
commit och revisioner: gammal GET får aldrig skriva över nyare state.

**P2:** Main-thread/ROI/worker efter CPU-profiler; fullinventeringens Map-gruppering;
explain/index/regionoptimering; cache/materialisering först med bevisat behov.

Rekommenderat: godkänn baslinjen → fysisk scanner/HTTP-baslinje → isolerad
kamerainitieringsändring → riktad platsläsning → bekräftat sparresultat/separat
synkfel → fokus/hover → kvarstående PWA-fel → profilerad backend → full regression
och jämförbar slutmätning. Små commits efter faktisk omfattning.

## Filer i första omgången

- Beroenden/testserver: package.json, package-lock.json.
- Infrastruktur: lib/client-performance, server/request-performance,
  server/performance, server/api, server/db, client-api och .env.example.
- Kopplingar: scanner/qr-scanner, scanner-button, location-scanner,
  inventory-scanner; inventory/count-place, inventory-workspace, session-queries,
  sessions; scan-, count- och inventeringsdetail-routes.
- Verifiering: tests/performance.test.ts, e2e/performance-flow.spec.ts,
  scripts/performance-baseline.ts. Navigationstidsgränser i befintliga
  e2e/workspace-design.spec.ts och scanner-transition.spec.ts har separerats från
  UI-assertionernas väntetider.
- Dokumentation: denna fil, performance-native-baseline.json, performance-audit,
  operations, mobile-verification och README.

Inga CSS-, signerings-, rapport- eller PDF-filer ändras i första omgången.

## Godkänd fortsättning: etapp 2 och 3A

Etapp 0–1 godkändes av användaren tillsammans med arbetsordningen. Etapp 2 och
3A får implementeras; 3B, global fokusstrategi och större PWA-ändringar är ännu
inte godkända. Den ursprungliga baslinje-JSON-filen är oförändrad och hela
referenskoden finns i commit c1151af684323c7a70c65030781d3dc9e09365bc.

Fysisk iPhone syns som Windows-anslutning, men inget styrbart Safari/PWA-
gränssnitt finns i verktygsmiljön. Fysisk före/efter-verifiering är väntande.
Referenscommitten och den nya produktionsriggen möjliggör omtest senare.

Före implementation har HTTP med produktionsbuild mätts i
[performance-http-before.json](performance-http-before.json): 100 varma prover
per operation för 40/10, 100/40, 500/100, 2000/200 samt 500-raders och tom plats.
HTTP omfattar verkliga sessions-, tenant- och rate-limit-kontroller.
Syntetisk kamera mäts separat i
[performance-scanner-before.json](performance-scanner-before.json), med riktig
jsQR och 1280x720 canvas-videoström, 30 fps och QR efter 60 ms. Det är inte en
fysisk kameramätning. Produktionsbuildens riktade referenstest passerar.

Reproducera med Node 22: bygg appen, sätt PERFORMANCE_HTTP=1,
PERFORMANCE_EXTRA_FIXTURES=1 och PERFORMANCE_SAMPLES=100 och kör
npm run performance:baseline. För skannerprovet: E2E_PRODUCTION=1,
SCANNER_BENCHMARK=1 och båda prestandaflaggorna 1; kör
npm run test:e2e -- tests/e2e/scanner-benchmark.spec.ts --project=mobile-chromium --workers=1.
Ordinarie E2E kan också använda E2E_PRODUCTION=1. Produktionsläget bygger och
startar mot egen temporär MongoDB; befintlig serverstartgräns på 180 s behålls.
Skannerexperimentets nya 180 s-budget avser 101 cykler, inte tillåten interaktionslatens.

Kompletterande skannerreferens: performance-scanner-loop-before.json använder
kontinuerliga tomma bildrutor vid 30 fps och QR efter 120 ms (SCANNER_REVEAL_MS=120).
Den tidigare 60 ms-strömmen skickade inga nya tomma bildrutor efter captureStream,
så den mätte i praktiken bara en avkodning. Den bevaras som ursprunglig referens,
men endast det kontinuerliga 120 ms-provet jämförs för avläsningsslingan.
Före ändring: 100 varma prover, identifiering P50/P95 289,8/339,6 ms;
avkodning CPU 83,1/118,1 ms, normalt två försök. Väntan på 180 ms efter
bearbetning motiverar ett begränsat 100 ms startintervall med minst 50 ms vila.

## Etapp 2 – genomförd implementation

Kamera och cachad decoderimport startas parallellt. Även en sent beviljad
kameraström stängs efter stängning, bakgrundsläge eller decoderfel. Canvas
återanvänds inom skannerinstansen och omdimensioneras bara vid ändrade mått.
Full bild, högst 960 px och jsQR dontInvert behålls. Slingan har 100 ms
startintervall med minst 50 ms vila efter bearbetning. Ingen Worker,
BarcodeDetector, ROI eller ändrad upplösning införs. QR identifierad visas
medan servern verifierar; först ett godkänt svar öppnar räkningen.

Jämförbara 100 varma prover i performance-scanner-loop-before.json och
performance-scanner-loop-after.json, Chromium 156, Pixel 7-profil, syntetisk
30 fps-video, QR efter 120 ms, produktionsbuild och samma HTTP-fixture:

| Mått | Före P50/P95 ms | Efter P50/P95 ms |
| --- | --- | --- |
| Första bildruta | 47,7 / 62,6 | 46,4 / 56,2 |
| Första bildruta till QR | 289,8 / 339,6 | 162,8 / 256,6 |
| Samlad decoder-CPU per skanning | 83,1 / 118,1 | 79,3 / 118,5 |

Canvas-resizes: 404 till 202, 101 starter/stopp i båda fallen. Varje lyckad
verifiering avmonterar skannern; återanvändning delas inte mellan instanser.
Kamera startar under spärrad decoderhämtning: nej till ja. Kall första
bildruta 482,7 till 401,6 ms (ett prov, ingen percentilslutsats).
CPU P95 minskar inte; huvudsaklig vinst är kortare väntan mellan försöken.
Fysisk iPhone/Android, termisk påverkan och batterikostnad är kvar att mäta.

Validering: lint, typecheck och 122/122 integrations-/PDF-tester godkända.
Produktionsbenchmark och sen kamerastart/stängning/bakgrund/omstart passerar.
Decoderfel stoppar kameran; nätverksstubben har korrigerats för laddarens
återförsök och alert-lokatorn avgränsats från Nexts route-announcer. Dessa
nya feltester ingår även i den slutliga sammanhängande E2E-körningen.
Befintliga UI-assertions och timeoutgränser ändras inte.

## Etapp 3A – platsbaserad verifiering

### Arkitektur och skydd

Scan-tjänsten läser inventeringens status/revision och lager, löser QR/manuell
kod och hämtar en exakt scope-post, räkningsrader, saldon och refererade
produkter för vald plats. Alla läsningar sker sekventiellt i samma MongoDB-
transaktion med readConcern snapshot. Inga andra platsers rader, totalsummor,
avvikelser eller rapportunderlag hämtas eller beräknas vid verifiering.
Produkt- och räkningsuppslag använder Map; sortering omfattar enbart platsen.

Tenantvillkor finns på varje databasläsning, även lager och produkter.
Aktiv inventering, aktiv plats/aktivt lager, lageridentitet, scope och vald
plats kontrolleras. Origin, session, roll/tenant, Zod och rate limit i
API-routen behålls. Fullständig inventeringsläsning och alla skriv-,
lås-, revision-, signerings-, värde- och rapporttjänster är oförändrade.

Historiskt platsnamn/platskod och sparade produktnamn/SKU behålls från scope
och räkning. Sparad expectedVersion blandas aldrig ihop med currentVersion.
Stale-markering och tomma platsers status är samma som i fullvyn.
Klienten använder result.place och den befintliga mergeRefreshedCountRows:
nya saldon/versioner uppdateras, tidigare inmatningar (även tom sträng och
0) består och bekräftelser återställs. En annan skrivares nya platsrevision
eller en ändrad saldoversion avvisas fortfarande vid sparning.

Nytt additivt index: inventoryCounts { organizationId: 1,
inventorySessionId: 1, locationId: 1 }. Det tidigare unika indexet har
productId före locationId och kan inte avgränsa platsen lika direkt.
Befintliga scope- och saldoindex räcker. Mätningen verifierar executionStats
utanför tidtagna prov. Indexet måste skapas via npm run db:indexes före
driftsättning; ingen verklig databas har ändrats under sprinten.

### API-kontrakt före och efter

POST /api/inventory/sessions/:id/scan behåller request och status 200:
{ qr: string, locationId?: ObjectId } eller { code: string, locationId?: ObjectId }.

Före: { data: { inventory: InventoryDetail, locationId: string } }.
Efter: { data: { inventoryId: string, inventoryRevision: number,
locationId: string, place: InventoryPlace } }.

InventoryPlace behåller id, code, status, revision, completedByName,
completedAt, stale och rows. Radernas fält och semantik är oförändrade.
Inget inventory-fält eller helinventeringssummor returneras längre.
inventoryRevision och place.revision hör till samma snapshot; sparning
använder alltjämt place.revision och varje rads currentVersion.

Ogiltig QR förblir 400 INVALID_QR, okänd/annan tenant/lager/scope/inaktiv
plats avvisas med 404, fel vald plats med 409 WRONG_LOCATION och genomförd
inventering med 409 INVENTORY_COMPLETED. API-felomslaget behålls.
PUT .../count/:locationId behåller request/validering och { data: { saved: true } }.
GET .../sessions/:id behåller InventoryDetail och alla historiska fält.

Detta är en ändring av scan-svarets kontrakt. Klient och API ska levereras
samtidigt; gamla öppna klienter behöver laddas om. Ingen bred PWA/cache-
ändring eller kompatibilitetsväg som återinför hela inventeringen införs.

### Regression och avgränsning

Fyra nya integrationstester jämför riktad/full plats för väntande, räknad,
stale, inaktiv legacy-produkt och tom plats; verifierar fryst platskod och
nekade referenser; låter en annan räkning committa mellan läsningar; samt
kontrollerar bevarade utkast och avvisade gamla versioner/revisioner.
Webbläsartestet verifierar 0, tom sträng och annat antal efter ny skanning
med ändrat saldo samt återställd bekräftelse. Skannerns nya feltester och
QR-återkoppling ingår i hela produktionssviten. Inga äldre UI-assertions
eller timeoutgränser höjs eller tas bort.

Den första fulla produktionskörningen identifierade att testriggen saknade
preview-markering och därför producerade index/follow i publika metadata.
Riggen sätter nu VERCEL_ENV=preview i både build och start, så att den
befintliga noindex-kontrollen gäller även produktionstester. Produktens
SEO-logik och assertionen ändras inte.

### Kvarvarande kontrollpunkter och etapp 3B

Fysisk iPhone Safari och installerad PWA samt Android Chrome/PWA återstår:
före/efter från sparade referenscommits, första/upprepad behörighet, tydlig
och svår QR, långsamt nät, manuell reservväg, upprepad öppna/stäng, sena
behörighetssvar, rotation/appbyte samt kontroll av kameratracks, CPU/termik
och batteri. Chromium-emulering är inte iOS. HTTP-loopback är inte mobilnät.

3B är inte påbörjad. Rekommenderad nästa godkännandepunkt är ett separat
förslag för bekräftat sparresultat och efterföljande synkronisering: en
misslyckad omläsning får inte visas som misslyckad sparning efter commit,
och äldre svar får inte ersätta nyare revisioner. Bevara revisions-/
versionskontroller, idempotens och rapportgarantier. Nuvarande blockerande
fullständiga GET efter sparning kvarstår tills 3B godkänns. Worker och
BarcodeDetector förblir P2; nuvarande mätning motiverar inte införande.

Den första hela produktionskörningen slutade 30 godkända, 4 underkända och
6 avsiktligt hoppade tester. Utöver två noindex-fall kontrollerade två
skannerövergångsfall startvyn med omedelbart nekad kamera men spärrad decoder.
Med parallell start presenteras kamerafelet redan före decoderhämtningen.
Fixturen håller nu både behörighet och decoder vid startvy-/layoutkontrollen
och nekar sedan kameran. Samma startvy-, dockmåtts-, fokus-, URL- och
reservvägsassertions behålls; tidsgränser ändras inte. Nya livscykeltester
kontrollerar parallellitet och fel oberoende av övergångsfixturen.

### Uppmätt före/efter: produktion via HTTP

[Före](performance-http-before.json) och [efter](performance-http-after.json):
100 varma prover per operation och fixture, första anrop separat, samma
syntetiska datamängder och ordning, Node 22.20.0, Next 16.4.5 och temporär
MongoDB-replikuppsättning 7.0.24 med index. Efterproven kördes sekventiellt
utan samtidiga egna byggen eller E2E-jobb. Inga fysiska nät-/kameramått.
HTTP-tid omfattar loopback, session/tenant, rate limit, tjänst, serialisering
och JSON-läsning; serverkvantiler finns separat i JSON.

Mongoose/driver är 9.12.2/7.8.0 före och 9.13.4/7.9.1 efter, efter en ny
auditträff. [Säkerhetsuppföljningen](performance-audit.md) redovisar skälet.
Det är separata körningar på Windows, utan kontroll av all systemlast,
CPU-frekvens eller nät till driftmiljön. Siffrorna är beskrivande, inte
kausala produktionslöften eller statistiska konfidensintervall.

Verifiering (ms P50 / P95; byte och kommandon från varma prov 100):

| Produkter/platser | Före ms | Efter ms | MongoDB-kommandon före → efter | JSON-byte före → efter |
| --- | --- | --- | --- | --- |
| 40/10 | 40,9 / 58,3 | 39,5 / 47,9 | 15 → 13 | 13025 → 1487 |
| 100/40 | 44,7 / 55,7 | 35,2 / 40,9 | 15 → 13 | 33913 → 1191 |
| 500/100 | 58,9 / 77 | 34,2 / 43,5 | 17 → 13 | 152897 → 1787 |
| 2000/200 | 131,2 / 171,7 | 35 / 42 | 18 → 13 | 581407 → 3277 |
| 2000/200 (500 rader) | 249 / 481,7 | 77,9 / 99,3 | 19 → 16 | 592188 → 148694 |
| 2000/200 (tom) | 189,9 / 331,7 | 31,6 / 43,5 | 18 → 12 | 581188 → 305 |

Kontrolloperationer: samma spar-/GET-kod och kontrakt före och efter.

| Produkter/platser | Spara före ms | Spara efter ms | Full GET före ms | Full GET efter ms | Kommandon spara / GET (oförändrade) | GET-byte (oförändrade) |
| --- | --- | --- | --- | --- | --- | --- |
| 40/10 | 50,5 / 74,7 | 56,9 / 71,9 | 29,2 / 39,3 | 33 / 41 | 20 / 11 | 12971 |
| 100/40 | 50,1 / 66,9 | 51 / 58,9 | 33,7 / 42,6 | 36,2 / 44,3 | 20 / 11 | 33859 |
| 500/100 | 41,7 / 52,5 | 50 / 54,4 | 51,7 / 66,3 | 61,5 / 69,4 | 20 / 13 | 152843 |
| 2000/200 | 43,9 / 64,8 | 52,7 / 59,7 | 119,2 / 145,3 | 143,2 / 164 | 20 / 14 | 581353 |
| 2000/200 (500 rader) | 216,1 / 513,1 | 273,3 / 317,3 | 243,5 / 501,5 | 299,9 / 378,9 | 23 / 15 | 592134 |
| 2000/200 (tom) | 41,5 / 97 | 44,1 / 53,4 | 181,9 / 289,7 | 205,6 / 255,6 | 19 / 14 | 581134 |

Sparsvar är 23 byte i samtliga fall före/efter. Inga write-retries
registrerades i de varma proverna. Vid 2000/200 minskar verifieringens
P50 från 131,2 till 35,0 ms och P95 från 171,7 till 42,0 ms. JSON minskar
från 581407 till 3277 byte (99,4 %). Vid 500 rader är svaret 148694 byte;
tom plats är 305 byte. Det är platsens storlek som dominerar svaret.

ExecutionStats för count- respektive saldoquery efter mätningen:

| Fixture | Rader på vald plats | Undersökta count-dokument / nycklar | Undersökta saldodokument / nycklar |
| --- | --- | --- | --- |
| 40/10 | 4 | 4 / 4 | 4 / 4 |
| 100/40 | 3 | 3 / 3 | 3 / 3 |
| 500/100 | 5 | 5 / 5 | 5 / 5 |
| 2000/200 | 10 | 10 / 10 | 10 / 10 |
| 2000/200 (500 rader) | 500 | 500 / 500 | 500 / 500 |
| 2000/200 (tom) | 0 | 0 / 0 | 0 / 0 |

### Ursprunglig tjänstebaslinje: samma metod utan HTTP

[Ursprunglig baslinje](performance-native-baseline.json) är oförändrad.
[Ny tjänstemätning](performance-native-after.json) kör samma fyra fixtures
och 100 varma prover, med tjänst + JSON-serialisering utan HTTP/auth/rate
limit/webbläsare. Blanda inte dessa tider med HTTP-tabellerna.

| Fixture | Verifiering före ms | Verifiering efter ms | Spara före → efter ms | Full GET före → efter ms | Kommandon scan före → efter | JSON scan före → efter byte |
| --- | --- | --- | --- | --- | --- | --- |
| 40/10 | 22,2 / 27,1 | 19,5 / 27,6 | 32,4 / 39,9 → 37,6 / 48,3 | 16,9 / 20 → 18,8 / 25,7 | 10 → 8 | 13025 → 1487 |
| 100/40 | 29,1 / 37,8 | 19,7 / 27,6 | 36,1 / 54,3 → 37,2 / 54,5 | 22,9 / 32,8 → 26,7 / 37,7 | 10 → 8 | 33913 → 1191 |
| 500/100 | 52,2 / 78,1 | 18,8 / 30,9 | 34,7 / 63 → 36,2 / 52,4 | 46,8 / 69,1 → 51,8 / 87,2 | 12 → 8 | 152897 → 1787 |
| 2000/200 | 130,9 / 200,6 | 17,9 / 22,6 | 35,3 / 44,1 → 33,6 / 41,5 | 125,2 / 149,9 → 129,5 / 179,9 | 13 → 8 | 581407 → 3277 |

Tjänstemätningens spar- och GET-kommandon/bytes är oförändrade; samtliga
detaljer finns i JSON. firstInvocation är första provet per fixture, inte
en ny kall server per fixture. Endast första datasetets HTTP-anrop startar
med kall process/route. Kalla utvecklingskompileringar ingår inte.

### Observerade försämringar och kvarvarande mätosäkerhet

Ingen funktionell regression har hittats i integrationssviten. Latens har
däremot inte förbättrats överallt: minsta tjänsteprovets scan-P95 är
27,1 → 27,6 ms. HTTP full-GET P95 för 2000/200 är 145,3 → 164,0 ms;
tjänste-GET P95 är 149,9 → 179,9 ms. HTTP spara P50 för 500 rader är
216,1 → 273,3 ms, medan dess P95 förbättras från 513,1 till 317,3 ms.
Kontrolloperationernas kod, kommandon och bytes är oförändrade. Orsaken
(systemvariation, beroendeändring, extra indexunderhåll eller annat) är inte isolerad; resultatet
ska inte beskrivas som en förbättring av spar-/GET-flödet. Bekräfta dessa
tider i en kontrollerad stagingmiljö före bred driftsättning. Den blockerande
full-GET:en är fortfarande nästa godkännandekrävande 3B-fråga.

### Berörda filer i etapp 2 och 3A

- Skanner/läsning: src/features/scanner/qr-scanner.tsx, service.ts och
  inventory-scanner.tsx; src/features/inventory/count-place.tsx.
- Index: src/models/inventory-count.ts.
- Tester: tests/counting.test.ts; tests/e2e/performance-flow.spec.ts,
  scanner-benchmark.spec.ts, scanner-lifecycle.spec.ts och scanner-transition.spec.ts.
- Mät-/produktionsrigg: scripts/performance-baseline.ts, scripts/e2e-app.ts
  och playwright.config.ts.
- Säkerhetsberoenden: package.json och package-lock.json (se separat uppföljning).
- Dokumentation: denna fil, performance-audit.md, architecture.md,
  operations.md, mobile-verification.md och README.md.
- Referenser/resultat: performance-http-before/after.json,
  performance-native-baseline.json och performance-native-after.json,
  performance-scanner-before.json och performance-scanner-loop-before/after.json.

Den fullständiga inventeringsläsaren hålls separat eftersom den också
används för granskning och historiska underlag. Platsprojektionens identiska
format och semantik binds av jämförelsetester mot den befintliga fullvyn.
Detta undviker en samtidig ändring av skyddade beräkningar och rapporter;
framtida fältändringar behöver beaktas i båda läsarna.

### Slutlig validering 2026-12-11

| Kontroll | Resultat |
| --- | --- |
| Ren installation med Node 22.20.0 och npm-cli.js | Godkänd, oförändrad låsfil efter npm ci |
| npm audit --audit-level=moderate | 0 sårbarheter |
| Lint och typkontroll | Godkända |
| Hela integrationssviten inklusive PDF, historik och signering | 126/126 godkända i en körning efter säkerhetsuppdateringen |
| Produktionsbuild | Godkänd efter slutliga kod-/beroendeändringar |
| Full E2E, production, desktop + mobile Chromium, 2 workers | 34 godkända, 0 underkända, 6 avsiktligt hoppade, 6,0 min |
| Skannerexperiment, syntetisk kamera, 100 varma prover | Godkänt separat före/efter etapp 2 |
| HTTP-produktion, 6 fixtures, 100 varma prov/operation | Godkända; kommandon, bytes och kvantiler sparade |
| Tjänsteprov, 4 ursprungliga fixtures, 100 varma prov/operation | Godkända; jämförelse mot oförändrad baslinje |
| Referens-JSON och git diff --check | Oförändrade föredata, godkänd diff-kontroll |
| Fysisk iPhone/Android och mobilnät | Väntande enligt protokoll ovan |

Den slutliga E2E-körningen är en sammanhängande grön körning, inte en
sammanställning av riktade omkörningar. De 6 hoppen är fyra mobilfall i
desktopprojektet och de två opt-in-benchmarkfallen. Inga befintliga
UI-/prestandaassertions eller timeoutgränser höjdes eller togs bort.

Reproducera med Node 22 först på PATH och kontrollera node --version.
På Windows kan npm.cmd använda systemets node.exe; kör därför systemets
node_modules/npm/bin/npm-cli.js med Node 22 direkt om launchern pekar på
en annan Node-version. Playwright startar nu riggen direkt med node.
HTTP: bygg .next, sätt PERFORMANCE_HTTP=1, PERFORMANCE_EXTRA_FIXTURES=1 och
PERFORMANCE_SAMPLES=100; kör node --conditions=react-server --import tsx
scripts/performance-baseline.ts. Tjänstereferens: samma kommando med HTTP=0
och EXTRA_FIXTURES=0. Spara stdout som UTF-8-JSON utan npm-bannerrader.
Skannerloop: E2E_PRODUCTION=1, SCANNER_BENCHMARK=1, SCANNER_REVEAL_MS=120
och båda prestandaflaggorna 1; kör endast scanner-benchmark.spec.ts med
mobile-chromium och 1 worker. Full E2E: E2E_PRODUCTION=1, båda
prestandaflaggorna 1 och test:e2e -- --workers=2, utan SCANNER_BENCHMARK.

Vid leveransen av 3A var 3B ännu inte påbörjad. Följande avsnitt redovisar det därefter godkända arbetet.


## Etapp 3B – del 1: transaktionsbundet platskvitto

Godkännandets komplettering 2026-12-11 styr denna etapp. Omedelbar referens
är performance-http-after.json och performance-native-after.json efter 3A;
äldre baslinjer bevaras oförändrade. Nya kontrollmätningar och en mätning
av hela sparflödet före 3B finns separat, utan att ersätta referenserna.

Servern har ett opt-in-kontrakt via X-Inventory-Response: place-v1 och
X-Inventory-Operation: UUID. Legacy-kroppen är oförändrad. V1 lägger även operationId i kroppen som strikt diskriminator.
Legacy PUT ger fortfarande {saved:true}. Nya PUT ger aktuell plats från
samma rena projektion som verifieringen, inventeringsrevision, platsrevisioner
som kompakta tupler och counted/total. Inga andra platsers produktrader läses.
Platsprojektion, progress och operationskvitto skapas i skrivtransaktionen;
svaret lämnas först när transaktionsomslaget har bekräftat commit.

Det unika indexet i inventoryCountOperations är ett releasekrav. Utökat
spara/återhämta vägrar köras om indexet saknas; gamla klienters PUT påverkas
inte. Kvittot innehåller högst 500 produktrader och 200 platstämplar.
Ingen generell idempotensinfrastruktur eller automatisk ommutation införs.

POST på samma count-resurs återhämtar resultatet för ett operations-ID.
Ett sparat kvitto bevisar den egna operationen även efter senare omräkning.
Om kvitto saknas skapas atomiskt en not_saved-spärr: en försenad PUT med
samma ID måste då rulla tillbaka hela sin transaktion. Matchande antal eller
senare revision används aldrig som bevis. Återhämtning är POST eftersom den
kan spärra en pågående mutation. Tenant, inventering, plats och aktör kontrolleras.

Verifiering för nya klienter förblir platsbaserad i en snapshot. Utan den
nya svarshuvudförhandlingen ges även det äldre fulla inventory-fältet för
öppna klienter före 3A. Det är en uttrycklig kompatibilitetsväg med högre
läs-/svarskostnad; dess platsrader och revisioner hämtas ur samma fulla
snapshot efter QR-behörighetskontrollen. Normal förhandlad verifiering
betalar inte denna kostnad. Ny klient tolererar även tidigare scan-format
vid rollback.

Integrationerna efter första implementationen: 134/134 godkända inklusive
transaktionsrace, förlorat svar, dubbel anrop, samtidiga aktörer, omräkning,
tom plats, gamla GET och saldoändring utan ändrad inventeringsrevision.
Lint och typkontroll är godkända för denna del. Ett ytterligare test av
saknat releaseindex är tillagt inför slutkontrollen.

Första produktions-E2E-körningen identifierade att den befintliga riggen
inte skapade några explicita index. Det nya skyddet stoppade sparning med
COUNT_INDEX_REQUIRED utan mutation. Riggen kompletteras med samma
indexkommando som krävs vid release, endast mot dess egen tillfälliga
MongoDB. Full slutkörning, slutmätningar, klientdel och releaseplan återstår.


## Etapp 3B – del 2: klientflöde och gemensam releaseplan

Den blockerande fulla GET-operationen efter en normal platsräkning är
borttagen. Ett bekräftat v1-kvitto uppdaterar aktuell plats, scope-metadata
och progress och stänger ursprunglig räkningsvy. Ingen full GET startas
som normal bakgrundssynk. Andra platsers produktrader behandlas uttryckligen
som osäkra om deras scope-revision har ändrats; en ny global revision gör
inte hela den lokala inventeringen aktuell.

Klienten håller separat senaste observerade revision, senaste fulla revision,
lässekvens och osäkra platser. Gamla GET-svar och gamla kvitton får inte
återställa nyare data, även vid lika inventeringsrevision men ändrat saldo.
En generationsmarkör knyter dialogåtgärder till ursprunglig öppning: ett sent
svar för A kan uppdatera progress men inte stänga eller fylla den nya vyn B.
Räkningsformuläret remonteras inte av vanlig synk eller scope-revision.
Utkast bevaras i arbetsytans minne vid stängning/återöppning och konflikter;
ny verifiering behåller 0, tomma värden och övriga inmatade antal och kräver
nya bekräftelser. Inmatning renderar inte om hela inventeringslistan.

Fyra utfall skiljs åt:

| Utfall | Beteende |
| --- | --- |
| Mutation misslyckad, t.ex. verifierad 409 | Utkast kvar, ingen sparnotis; verifiera platsen igen vid konflikt |
| Mutation bekräftad med v1-kvitto | Aktuell plats och progress appliceras, dialogen stängs utan full GET |
| Mutation bekräftad av äldre server, synk misslyckad | Sparnotis behålls; separat meddelande och knapp som endast läser om vyn |
| Mutation okänd, nätfel/5xx/ogiltigt svar | Ingen automatisk ny PUT; operationskontroll med POST, annars fortsatt okänt och utkast kvar |

Ogiltigt eller främmande operationskvitto godtas inte. Ett ogiltigt
återhämtningssvar får inte tolkas som not_saved. Vid verifierad not_saved
kan användaren kontrollera utkastet och uttryckligen spara med ett nytt ID.
Dubbeltryck spärras synkront och identiska operations-ID:n dedupliceras på
servern. UUID skapas med getRandomValues så att manuell HTTP-fallback inte
förutsätter randomUUID från en säker webbläsarkontext.

En ny full auktoritativ GET krävs både före granskning och omedelbart före
slutförandets POST. Signaturen är knuten till den fulla granskade snapshoten;
ändrade data kräver ny granskning, avvikelsebeslut och signatur. Även
saldoändringar utan ny inventeringsrevision upptäcks av jämförelsen och
serverns tidigare versionskontroller. Okända/pågående sparningar blockerar
slutförande. Inkommande värdeutkast bevaras. Slutförande, signering, PDF,
finansiella snapshots, historiska underlag och Lagerhälsa behåller sina
serverkontrakt och beräkningar.

### API före och efter 3B

Alla svar ligger fortsatt i det befintliga data-kuvertet och har no-store.

| Resurs | Före 3B | Efter 3B |
| --- | --- | --- |
| POST sessions/:id/scan | Efter 3A: inventoryId, inventoryRevision, locationId, place | Samma kompakta svar när X-Inventory-Response=place-v1; annars även äldre inventory-fältet |
| PUT sessions/:id/count/:locationId | Oförändrad strikt kropp; data={saved:true}; därefter blockerande full GET | Utan nya huvuden exakt samma legacy-svar; med v1 och UUID ett transaktionsbundet CountSaved |
| POST sessions/:id/count/:locationId | Saknas | Operationskontroll/fence, kräver origin, tenant och samma v1-/UUID-huvuden; ingen ny räkning skickas |
| GET sessions/:id | Full InventoryDetail | Oförändrad; obligatorisk före granskning och avslut, samt uttrycklig synk/legacy-fallback |
| POST sessions/:id/complete och rapporter | Befintlig revision/signatur/snapshots | Oförändrade serverkontrakt |

Oförändrad legacy-kropp (v1 lägger dessutom till operationId:UUID):

    {expectedRevision, confirmReplace, confirmComplete:true,
     rows:[{productId, expectedVersion, countedQuantity}]}

Förhandlat lyckat svar:

    {saved:true, contract:"place-v1", operationId, inventoryId,
     inventoryRevision, place:InventoryPlace,
     progress:{counted,total}, scopes:[[locationId,revision,counted],...]}

Återhämtning:

    {outcome:"saved", result:CountSaved}
    eller {outcome:"not_saved"}

Platsrader, scope-stämplar och progress läses/byggs inuti samma
skrivtransaktion som räkningarna. Det är ingen efterföljande separat läsning
som kan råka kombinera en senare revision med äldre rader. Kvittot skrivs
atomiskt med räkning och scope. Svar lämnas först efter commit. Återspelning
returnerar det frysta kvittot, inte ett påstående om att det fortfarande är
senaste räkningen; klientens revisions-/sekvensskydd gäller även då.

Ny PUT lägger till ett kvittouppslag, en begränsad scope-headerläsning
(högst 200 platser) och en kvittoskrivning. Antal och produktuppslag är
fortsatt platsbaserade. Vid många scope-rader kan MongoDB även göra getMore.
Svaret skalar med aktuell plats plus högst 200 kompakta revisionstupler;
andra platsers produkter, counts och totalsummor laddas inte i PUT.

### Gemensam release av 3A och 3B – endast plan, inte utförd

1. Använd Node 22 enligt engines/CI och behåll Mongoose 9.13.4/MongoDB-driver
   7.9.1 även vid eventuell kodrollback. Testa först i separat staging.
2. Skapa de additiva indexen med det befintliga db:indexes-kommandot i
   uttryckligen vald miljö: inventoryCounts(organizationId,inventorySessionId,
   locationId) och inventoryCountOperations(organizationId,inventorySessionId,
   operationId) unique. Kontrollera att indexen finns innan utökade klienter
   släpps fram. Inga gamla index eller snapshots tas bort. Indexkontrollen
   sker före utökad mutation och cachelagras per serverprocess; släpp inte
   indexet bakom en körande instans.
3. Leverera först backend med kompatibilitetsvägarna. Äldre öppna klienter
   får fortfarande full inventory vid scan och {saved:true} vid PUT. Ny
   klient tolererar både gamla och nya scan-svar. Behåll tidigare hashade
   JavaScript-filer på hosting/CDN så att öppna klienter kan ladda sina
   befintliga lazy chunks. Samordna därefter klientversionen med backend.
4. Pågående inventeringar behöver ingen datakonvertering. Scope, count-
   snapshots och revisioner ligger kvar. Inga osparade räkningar migreras
   eller skrivs automatiskt. Låt öppna flikar/PWA:n avsluta eller uttryckligen
   lämna sina utkast innan användaren själv laddar om. Inför ingen tvingad
   reload, controllerchange-reload eller ny service-worker-policy.
5. Nuvarande service worker cachelagrar inte API-svar och tvingar inte
   dokumentreload. Den är oförändrad. Verifiera ändå uppgraderingen med en
   verkligt installerad äldre PWA och en öppen osparad räkningsvy.
6. Rollback: backa i första hand klienten medan den kompatibla backend- och
   återhämtningsvägen finns kvar. Avgör/fence:a alla pågående eller okända
   operationer innan backend som saknar kvitton ersätter den. Behåll annars
   återhämtningsvägen tillgänglig under avvecklingen. Ny klient mot gammal
   server använder bekräftat legacy-svar och separat, icke blockerande GET;
   ett förlorat svar hos en gammal server kan däremot inte bevisas med detta
   nya kontrakt och måste förbli okänt, aldrig automatiskt skickas igen.
7. Behåll kvittosamlingen och dess index vid rollback. Det finns avsiktligt
   ingen TTL som kan ta bort en aktiv spärr och åter tillåta en sen PUT.
   Framtida gallring behöver hantera bevis och utgångna operationer explicit;
   frånvaro efter gallring får aldrig felaktigt betyda not_saved. Ingen
   sådan gallring eller annan produktionsändring görs i denna etapp.

Utkasten är minnesbaserade inom aktuell arbetsyta. Manuell full navigation,
stängd flik eller att operativsystemet dödar PWA-processen kan fortfarande
förlora lokala utkast/korrelations-ID:n. Ingen automatisk omladdning införs.
Beständig offlinekö och generell PWA-lagring ingår inte i 3B; fysisk
avbrotts-/återupptagningskontroll och denna begränsning måste ingå i
produktionsgranskningen.


### Kontroll inför slutmätning

Efter de sista kontrakts-/klientskydden är 136/136 integrationstester,
lint, typecheck och audit (0 sårbarheter) godkända på Node 22.20.0.
Produktions-E2E med explicita index passerar de nya flödena för normal
sparning utan full GET, förlorat svar, dubbeltryck, konflikt, utkast,
okänt/ogiltigt svar och byte av plats under pågående sparning. Två nya
assertions träffade även Next.js tomma globala route-announcer som har
role=alert; de är nu avgränsade till inventeringsartikeln. Förväntad
feltext och kravet att inventeringsfelet försvinner är oförändrade.
Ingen timeout har höjts. En sammanhängande full slutkörning återstår;
riktade framgångar räknas inte som slutgodkännande.

Kompatibilitetsvägens separata GET visar nu uttryckligen Synkroniserar, utan att hålla räkningspanelen öppen. En ersatt äldre läsning ger inte ett falskt synkfel. Det nya nätbarriärtestet verifierar statusen innan ett avsiktligt synkfel släpps fram.


## Etapp 3B – mätmetod, kontroller och samtidighet

De godkända referenserna efter 3A (performance-http-after.json och
performance-native-after.json) ligger kvar oförändrade, liksom sprintens
ursprungliga baslinjer. En separat före-3B-körning i
[performance-3b-http-before.json](performance-3b-http-before.json) använder
den bevarade produktionsbuilden av 7802985. Referensens commit och BUILD_ID
är angivna i resultatfilen. Eftermätningen använder den produktionsbuild
som verifieras av den sista fulla E2E-körningen. Båda kör Node 22.20.0,
MongoDB 7.0.24, Mongoose 9.13.4 och drivrutin 7.9.1.

Metod: samma sex fixtures, 100 varma serverprov per operation efter en
utesluten första invocation. De varma proven är uttryckligen omräkningar
av samma valda plats, precis som den tidigare baslinjen; första räkningen
redovisas separat som firstInvocation (n=1, ingen P50/P95).
Hel GET mäts fortfarande som en separat kontrolloperation efter PUT i
serverriggen, även efter 3B; den ingår inte i den nya klientens normala
sparflöde. Den får inte adderas till den nya fortsättningstiden.

Varje fixture mäts även med 10 varma syntetiska Chromium-flöden på mobil
viewport efter en första invocation. Webbläsaren använder en separat
syntetisk aktör/rate-limit-bucket och äkta sessionautentisering via injicerad
Cookie-header i isolerad context. Historiska fixtures har hyllkod 000 som
inte godtas manuellt; verifieringens manuella trigger ersätts därför i
mätverktyget med fixturens riktiga QR-payload. Sparflödet, React-vyn, API,
autentisering och databas körs i övrigt på riktigt. Varken fysisk kamera
eller fysisk mobil ingår. Fixturedata och frysta scope-koder normaliseras
inte för att passa mätningen.

inventory.save-feedback mäter submit till paint-proxy för Sparar.
inventory.save-request mäter fetch inklusive JSON-läsning.
inventory.after-save mäter serversvar till paint-proxy efter uppdatering.
inventory.save-workflow mäter submit till denna paint-proxy, inklusive
hela tidigare blockerande GET-flödet före 3B. clickToContinueMs mäts utifrån
Playwright-klick till borttagen dialog; clickToPaintMs lägger till två
animation frames. Dessa sistnämnda inkluderar automationens actionability-
och locator-omkostnad och är inte fysisk touchlatens. Tio browserprov ger
en grov P95 (största provet), inte en stabil mobilpercentil. Serverkvantiler
har 100 prov. Kalla utvecklingskompileringar och E2E-last körs inte samtidigt
med dessa mätningar. Första invocation är inte kall process per fixture.

### Uppföljning av tidigare långsammare spara/GET

Tre jämförbara lokala tjänsteserier med 100 prov/fixture använder först
aktuellt count-index, sedan tar mätverktyget bort just detta index i sin
egen tillfälliga databas, och därefter körs aktuellt index igen. Se
performance-3b-control-on.json, control-off.json och control-on-repeat.json
(samtliga med prefix performance-3b-). Inget index i applikations-/driftdata
har tagits bort.

| Fixture | Spara index på ms | Index av ms | Index på, upprepning ms |
| --- | --- | --- | --- |
| 40/10 | 41,1 / 53,0 | 40,1 / 49,4 | 41,2 / 55,8 |
| 100/40 | 39,1 / 66,6 | 35,2 / 44,0 | 37,1 / 43,2 |
| 500/100 | 36,9 / 46,4 | 38,0 / 53,1 | 39,3 / 57,9 |
| 2000/200 | 38,0 / 53,5 | 36,6 / 41,7 | 38,3 / 44,3 |
| 500 rader, sned | 242,4 / 365,5 | 272,4 / 418,8 | 281,7 / 457,4 |
| Tom plats | 29,4 / 34,5 | 30,0 / 50,7 | 32,2 / 55,9 |

P50/P95 visas. Kommandon och svarsbytes är oförändrade för dessa spara/GET-
kontroller; det utesluter inte underliggande indexarbete. Skillnaderna har
inte en konsekvent riktning. 500-radersprovet ändras även mellan två körningar
med samma index. Ingen tydlig kausal indexregression kan påvisas här.

Beroendena jämfördes sedan i samma isolerade tjänsterigg. Endast en separat
ignorerad test-results/performance-runtime har Mongoose 9.12.2/driver 7.8.0;
preload-hjälpen tillåter enbart den syntetiska tjänstebenchmarken, aldrig
HTTP/serverstart. Rotens paket, låsfil och säkerhetsuppdatering är orörda.
En direkt efterföljande modern körning kontrollerar tidsdrift.

| Fixture | Äldre beroenden spara ms | Moderna, direkt upprepning ms | Äldre GET ms | Moderna GET ms |
| --- | --- | --- | --- | --- |
| 40/10 | 30,8 / 43,3 | 29,5 / 39,7 | 16,7 / 23,4 | 15,9 / 20,8 |
| 100/40 | 27,5 / 32,7 | 26,8 / 30,6 | 19,9 / 24,3 | 19,2 / 22,5 |
| 500/100 | 27,6 / 33,3 | 26,6 / 29,5 | 39,5 / 46,1 | 37,7 / 41,2 |
| 2000/200 | 30,3 / 42,2 | 28,0 / 46,8 | 111,6 / 146,3 | 101,7 / 120,5 |
| 500 rader, sned | 211,7 / 292,5 | 192,9 / 264,1 | 234,0 / 310,1 | 220,5 / 271,9 |
| Tom plats | 22,6 / 27,1 | 22,8 / 32,2 | 151,8 / 169,9 | 156,5 / 182,3 |

Se performance-3b-control-legacy-dependencies.json och
performance-3b-control-current-repeat.json. De äldre beroendena är snabbare
än tidiga moderna serier, men inte konsekvent snabbare än den moderna
upprepningen direkt efteråt. Skillnader mellan moderna serier är större
än flera beroende-/indexskillnader. Detta talar för betydande systemvariation;
det bevisar inte att beroende- eller indexkostnaden är noll. En randomiserad
stagingjämförelse med stabil resurslast, serverprofiler och verkligt nät
återstår om tidigare regressioner ska kausalt förklaras. Säkerhetsfixen
behålls oavsett detta resultat. Inga funktionella regressioner har hittats.

### Två samtidiga användare, separat tjänstemätning

[performance-3b-concurrent.json](performance-3b-concurrent.json) kör 100 varma
par per variant, 200 aktörsprov, mot två olika platser i samma lager med
befintliga gemensamma lås. Legacy PUT plus full GET jämförs med v1 PUT utan
GET i samma säkerhetsuppdaterade kod och samma syntetiska dataset. Det är
en kontrollerad kontraktsjämförelse i tjänster, inte historisk HTTP- eller
browserlatens. Ordningen är legacy före v1 och inte randomiserad. De varma
proven är samtidiga omräkningar; normal samtidig första räkning/progress
verifieras separat i integrationstesterna.

| Data, valda platsrader | Flöde/aktör före → efter ms | Hela paret före → efter ms | DB-kommandon/par före → efter | JSON/par byte före → efter |
| --- | --- | --- | --- | --- |
| 2000/200, 10 + 10 | 215,0 / 286,1 → 45,7 / 100,1 | 257,3 / 293,3 → 87,8 / 102,3 | 59 / 59 → 50 / 50 | 1163220 → 21550 |
| 2000/200, 500 + 8 | 493,9 / 688,8 → 256,0 / 349,9 | 638,7 / 698,9 → 285,8 / 363,2 | 73 / 76 → 65 / 69 | 1184694 → 166375 |

Kvantilparen är P50/P95. JSON/par är samma på P50 och P95. PUT- och
transaktionstider redovisas separat i JSON. Exempel: jämn v1 PUT
45,7 / 100,1 ms, transaktionsomslag 44,1 / 99,2 ms; sned v1 PUT
256,0 / 349,9 ms, transaktionsomslag 252,8 / 349,0 ms.

Transaktionsomförsök per 100 par ökar 254 → 291 i jämnt prov och
520 → 564 i snett prov. De befintliga låsen behålls och det nya kvittot
lägger till arbete under skrivtransaktionen. Omförsöken är inte nya
användarmutationer: idempotens och scope-/lagerversioner valideras vid
varje försök, och slutlig progress är två räknade platser även vid omräkning.
Det snabbare arbetsflödet ska inte beskrivas som minskad låskonkurrens.


### Slutlig härdning av förhandling vid blandade serverversioner

Den inledande enbart huvudbaserade förhandlingen hade ett integritetsproblem:
en gammal server ignorerar nya huvuden och kan spara utan kvitto. Om en ny
server senare kontrollerar detta UUID kan frånvaro av kvitto då inte bevisa
not_saved. Denna risk upptäcktes vid slutgranskning och åtgärdas före leverans.

V1 kräver nu operationId både i huvudet och kroppen, med samma värde.
Den gamla strikta saveCountSchema avvisar det extra kroppsfältet med
400 VALIDATION_ERROR före mutation. Först efter denna verifierade
pre-mutationsavvisning får klienten göra ett enda kompatibilitetsanrop
med ursprunglig legacy-kropp utan nya huvuden. Det är ingen upprepning av
en mutation med okänt resultat. Legacy-schemat är fortsatt oförändrat och
strikt; den nya routen accepterar explicit dess separata v1-variant och
skickar enbart domänfält vidare till tjänsten.

Om svaret från legacy-kompatibilitetsanropet förloras måste utfallet förbli
okänt. Klienten läser då full aktuell inventering men använder varken dess
antal/revisioner eller en senare ny servers saknade kvitto som bevis för
just den gamla mutationens utfall. Ingen kvitto-fence/ny PUT initieras för
den legacy-operationen. Detta testas med en simulerad gammal strikt server,
förlorat svar efter verklig legacy-commit och senare matchande serverdata.
V1-operationer kan däremot säkert fence:as även om poolen växlar version:
en gammal server kan aldrig genomföra deras nya strikta kropp.

Den föregående gröna 46+6-körningen och HTTP-serien av be50ad7 arkiveras som
en mellanversion i performance-3b-http-intermediate.json. Den används inte
som slutligt efterresultat. Efter härdningen krävs ny full körning och ny
HTTP-/browsermätning; inga tidigare referenser ersätts.


## Etapp 3B – slutresultat och leverans

Slutlig applikationsreferens: 376573b6734021b6776987e31449c189df582fd8. Produktionsbuild: 3OlQUjYQ9D2D7duBl-g0l. Kodfilerna har inte ändrats efter den sammanhängande gröna produktions-E2E-körningen. Följande tabeller använder enbart den slutliga härdade versionen; mellanversionen används inte som efterdata.

### HTTP: serverarbete och normal sparväg

100 varma prover/operation och fixture. Tider är P50/P95 ms. PUT är loopback HTTP inklusive autentisering, rate limit, tjänst, JSON och svarsläsning. Transaktionsomslaget inkluderar commit och eventuella interna omförsök. Kommandon/bytes gäller sista varma provet; inga skrivomförsök förekom i enkla HTTP-serier. Föreflödets kommandon/bytes summerar PUT+GET, efterflödet enbart PUT. Latenskvantiler adderas inte.

| Fixture | PUT före → efter ms | Transaktion före → efter ms | DB-kommandon normalflöde | JSON normalflöde byte | JSON enbart PUT byte |
| --- | --- | --- | --- | --- | --- |
| 40/10 | 51,2 / 60,9 → 58,5 / 75,3 | 32,1 / 38,5 → 39,0 / 49,4 | 31 → 23 | 12994 → 1953 | 23 → 1953 |
| 100/40 | 46,1 / 55,4 → 53,0 / 64,5 | 28,6 / 34,4 → 34,6 / 44,1 | 31 → 23 | 33882 → 2767 | 23 → 2767 |
| 500/100 | 48,3 / 74,1 → 49,9 / 62,1 | 30,5 / 44,7 → 33,9 / 44,5 | 33 → 23 | 152866 → 5584 | 23 → 5584 |
| 2000/200 | 55,4 / 97,7 → 56,5 / 77,9 | 36,2 / 55,8 → 39,7 / 54,9 | 34 → 24 | 581376 → 10774 | 23 → 10774 |
| 2000/200, 500 rader | 261,3 / 450,3 → 272,7 / 389,7 | 240,6 / 429,7 → 251,9 / 354,5 | 38 → 27 | 592157 → 156191 | 23 → 156191 |
| 2000/200, tom | 49,3 / 72,2 → 49,4 / 57,6 | 30,0 / 42,4 → 32,5 / 37,3 | 33 → 23 | 581157 → 7802 | 23 → 7802 |

Den senaste godkända HTTP-referensen efter 3A behålls även som direkt jämförelse. Den separata före-3B-upprepningen fångar variation före den nya klientmätningen:

| Fixture | Godkänd 3A PUT ms | Ny före-3B PUT ms | Slutlig 3B PUT ms |
| --- | --- | --- | --- |
| 40/10 | 56,9 / 71,9 | 51,2 / 60,9 | 58,5 / 75,3 |
| 100/40 | 51,0 / 58,9 | 46,1 / 55,4 | 53,0 / 64,5 |
| 500/100 | 50,0 / 54,4 | 48,3 / 74,1 | 49,9 / 62,1 |
| 2000/200 | 52,7 / 59,7 | 55,4 / 97,7 | 56,5 / 77,9 |
| 2000/200, 500 rader | 273,3 / 317,3 | 261,3 / 450,3 | 272,7 / 389,7 |
| 2000/200, tom | 44,1 / 53,4 | 49,3 / 72,2 | 49,4 / 57,6 |

### Bevarad riktad verifiering och full GET som kontroll

Samma 100-provsmetod, P50/P95 ms. Den slutliga klienten förhandlar kompakt scan; den äldre kompatibilitetsvägens fulla svar ingår inte. Skannerns canvas/start/slingkod är oförändrad. Ingen ny fysisk kameramätning eller decoder-loopbenchmark görs i 3B; tidigare skannerreferenser bevaras och produktions-E2E verifierar livscykeln.

| Fixture | HTTP scan före → efter ms | Scan DB före → efter | Scan JSON före → efter byte | Separat GET före → efter ms |
| --- | --- | --- | --- | --- |
| 40/10 | 36,6 / 49,8 → 36,4 / 53,6 | 13 → 13 | 1487 → 1487 | 30,6 / 39,5 → 31,1 / 40,3 |
| 100/40 | 32,8 / 38,8 → 33,4 / 39,5 | 13 → 13 | 1191 → 1191 | 32,3 / 40,1 → 33,4 / 41,1 |
| 500/100 | 34,3 / 53,1 → 30,9 / 37,5 | 13 → 13 | 1787 → 1787 | 58,8 / 89,8 → 53,5 / 66,5 |
| 2000/200 | 37,9 / 74,6 → 32,0 / 51,3 | 13 → 13 | 3277 → 3277 | 152,6 / 271,1 → 131,6 / 190,5 |
| 2000/200, 500 rader | 72,8 / 121,8 → 73,4 / 99,3 | 16 → 16 | 148694 → 148694 | 276,5 / 504,3 → 271,0 / 393,6 |
| 2000/200, tom | 35,5 / 51,1 → 30,4 / 40,4 | 12 → 12 | 305 → 305 | 219,6 / 329,5 → 176,1 / 207,5 |

### Hela webbläsarflödet

Tio varma Chromium-prov per fixture, syntetisk QR-trigger, mobil viewport och verklig produktionsapp/API/databas. P50/P95 ms. Dessa kvantiler mäts från sammanhängande flöden, inte från summerade serverpercentiler. Paint är den dokumenterade rAF/timer-proxyn.

| Fixture | Tryck/submit → Sparar före → efter | HTTP+JSON i browser före → efter | Serversvar → vy före → efter | Helt submitflöde före → efter |
| --- | --- | --- | --- | --- |
| 40/10 | 9,5 / 12,5 → 10,5 / 14,1 | 74,7 / 87,3 → 72,3 / 79,0 | 53,3 / 61,2 → 2,5 / 16,2 | 131,0 / 144,5 → 74,7 / 95,6 |
| 100/40 | 11,0 / 13,9 → 10,8 / 13,0 | 59,8 / 73,5 → 67,7 / 116,8 | 55,9 / 63,9 → 2,9 / 29,0 | 115,7 / 132,4 → 70,1 / 146,0 |
| 500/100 | 10,1 / 13,1 → 11,3 / 13,8 | 65,5 / 88,5 → 67,6 / 100,7 | 102,0 / 120,6 → 3,6 / 33,6 | 167,4 / 188,3 → 71,6 / 106,8 |
| 2000/200 | 8,4 / 16,1 → 10,7 / 16,5 | 69,8 / 76,0 → 92,2 / 147,6 | 209,7 / 259,1 → 64,3 / 163,2 | 285,0 / 327,8 → 161,7 / 311,4 |
| 2000/200, 500 rader | 67,1 / 94,8 → 67,0 / 76,8 | 371,9 / 538,1 → 349,2 / 389,0 | 346,0 / 468,1 → 67,1 / 79,8 | 708,8 / 967,7 → 415,2 / 456,4 |
| 2000/200, tom | 12,3 / 17,0 → 10,0 / 13,0 | 56,9 / 69,3 → 69,7 / 79,3 | 283,1 / 364,0 → 53,6 / 71,2 | 343,8 / 431,6 → 123,6 / 147,5 |

Automationens klickmått redovisas också separat. De inkluderar Playwright-omkostnad och kan inte översättas till fysisk touchlatens:

| Fixture | Klick → kan fortsätta före → efter ms | Klick → två frame-proxy före → efter ms | Tidigare GET i browser ms | Full GET per normal sparning |
| --- | --- | --- | --- | --- |
| 40/10 | 295,5 / 308,9 → 162,5 / 178,3 | 304,7 / 323,1 → 186,8 / 189,7 | 40,4 / 47,9 → ej körd | 1 → 0 |
| 100/40 | 182,0 / 311,2 → 172,9 / 331,2 | 208,3 / 322,8 → 190,1 / 341,7 | 36,5 / 43,3 → ej körd | 1 → 0 |
| 500/100 | 282,1 / 287,8 → 172,7 / 210,6 | 301,4 / 314,5 → 189,5 / 238,0 | 64,8 / 70,7 → ej körd | 1 → 0 |
| 2000/200 | 345,0 / 422,2 → 230,2 / 523,2 | 373,7 / 435,2 → 254,3 / 545,6 | 144,5 / 176,1 → ej körd | 1 → 0 |
| 2000/200, 500 rader | 1082,4 / 1156,0 → 521,1 / 550,4 | 1090,5 / 1168,1 → 546,4 / 573,0 | 289,8 / 375,7 → ej körd | 1 → 0 |
| 2000/200, tom | 401,5 / 501,4 → 184,6 / 215,1 | 430,1 / 524,2 → 208,8 / 239,6 | 193,0 / 294,9 → ej körd | 1 → 0 |

Efter 3B initieras ingen normal full bakgrundssynk. Legacy-kompatibilitet använder en separat icke blockerande GET med Synkroniserar/synkfel och läsbaserad återförsöksknapp; detta funktionstestas med en hållen nätbarriär, men blandas inte med normalflödets latens. Okänd legacy-mutation förblir okänd även efter matchande full GET.

### Lokala tjänster, isolerad skrivkostnad

Kontrollserien med moderna beroenden direkt före v1-tjänsteserien jämför samma sex fixtures och 100 varma omräkningar. Här ingår ingen HTTP/auth/rate limit/browser. Denna jämförelse ska hållas isär från HTTP-tabellerna.

| Fixture | Spara legacy → v1 ms | Transaktion legacy → v1 ms | Spara DB-kommandon | JSON spara byte |
| --- | --- | --- | --- | --- |
| 40/10 | 29,5 / 39,7 → 36,2 / 47,6 | 29,0 / 38,8 → 35,8 / 47,0 | 15 → 18 | 23 → 1953 |
| 100/40 | 26,8 / 30,6 → 33,2 / 36,3 | 26,4 / 30,3 → 32,6 / 35,6 | 15 → 18 | 23 → 2767 |
| 500/100 | 26,6 / 29,5 → 34,2 / 40,8 | 26,3 / 29,1 → 33,6 / 40,2 | 15 → 18 | 23 → 5584 |
| 2000/200 | 28,0 / 46,8 → 36,7 / 42,2 | 27,7 / 46,4 → 36,0 / 41,4 | 15 → 19 | 23 → 10774 |
| 2000/200, 500 rader | 192,9 / 264,1 → 214,6 / 311,7 | 192,0 / 262,9 → 212,2 / 309,6 | 18 → 22 | 23 → 156191 |
| 2000/200, tom | 22,8 / 32,2 → 29,9 / 40,3 | 22,6 / 31,9 → 29,5 / 39,7 | 14 → 18 | 23 → 7802 |

### Regressioner, begränsningar och bedömning

Ingen funktionell regression hittas i den slutliga sviten. Normalflödet kräver verifierat noll fulla GET och P50 för hela submitflödet förbättras i samtliga sex browser-fixtures. Det betyder inte att varje mått förbättras:

- Själva skrivningen är dyrare i den kontrollerade tjänsteserien: exempel 2000/200 går 28,0 / 46,8 till 36,7 / 42,2 ms, med 15 till 19 kommandon. PUT-svaret växer från 23 byte till en platssnapshot. Den borttagna GET-operationen ger nettovinsten.
- Jämfört med godkänd 3A-HTTP ökar 2000/200 PUT-P95 från 59,7 till 77,9 ms. Riktad scan-P95 ökar 42,0 till 51,3 ms, trots identiska kommandon/bytes och oförändrad platsprojektion. Tidigare kontroller visar stor systemvariation; dessa ökningar får inte beskrivas som förbättringar.
- Browser 100/40 får högre workflow-P95: 132,4 till 146,0 ms. 2000/200 får högre automatiserad fortsättnings-P95: 422,2 till 523,2 ms, och paint-P95 435,2 till 545,6 ms. Dess workflow-P50 förbättras 285,0 till 161,7 ms, medan P95 bara går 327,8 till 311,4 ms. Tio prover räcker inte för kausal förklaring av dessa svansar. Ingen extra väntetid eller timeout införs för att dölja dem.
- Den stora platsens feedback tar fortfarande 67,0 / 76,8 ms. Rendering/formulärarbete och delade skrivlås kvarstår; ingen global fokus-/PWA- eller större transaktionstuning läggs till här.
- Tvåaktörsprovets fler transaktionsomförsök redovisas ovan. Korrekthet och befintliga lås prioriteras framför mindre skrivvinster.

Bekräfta P95 och spikar med fler browserprov, profiler och stabil staginglast samt fysisk iPhone/Android innan produktionsgodkännande. Servicetider, loopback HTTP, syntetisk browser och verklig mobil får inte blandas. En tidig referensriggkörning avbröts med HTTP500 utan reproducerad orsak; den serien används inte. Cookie-/fixturkod- och indexuppsättning rättades i riggen. Slutliga kompletta mätserier uppfyller sina ursprungliga 200-status-, provantal-, byte- och kommandokrav.

### Slutkontroller

| Kontroll | Utfall |
| --- | --- |
| Node och skyddade beroenden | Node 22.20.0; Mongoose 9.13.4 / driver 7.9.1; engines/CI och rotens låsfil oförändrade |
| Typecheck och full lint | Godkända efter kontraktshärdningen, inklusive mätverktyg |
| Hela integrationerna | 136/136 godkända i en körning efter sista kodändringen; tidigare baslinje 126 |
| Audit | 0 sårbarheter; applikationsberoenden oförändrade |
| Produktionsbuild och full E2E | 48 godkända, 0 underkända, 6 avsiktligt hoppade; 54 fall, 2 workers, en sammanhängande körning på 5,3 min efter sista appändringen |
| HTTP före/efter | 6 fixtures × 100 varma prov/operation; samma grunddata, separat första invocation |
| Syntetisk browser före/efter | 6 fixtures × 10 varma sammanhängande flöden; normal full GET 1 → 0 |
| Samtidighet | 2 stora dataset × 2 kontrakt × 100 varma par; 200 aktörsprov/variant |
| Skyddade filer och referenser | Fullreader, signaturserver, rapportkod, qr-scanner-slinga, SW, beroenden, Playwright-konfiguration och godkända före-/3A-JSON är oförändrade mot 7802985 |
| Fysisk mobil, installerad äldre PWA, verklig HTTP/mobilnät | Väntande enligt mobile-verification.md; ingen produktionsåtgärd utförd |

De sex E2E-hoppen är samma fyra mobilfall i desktopprojektet och två opt-in-benchmarkfall som tidigare. Samtliga befintliga timeoutgränser är bevarade. Förväntad tidigare reload-timing efter normal sparning ersätts med starkare uttryckligt krav på noll fulla GET; serverbarriärer, UI-, layout-, skanner-, PDF- och signeringsassertions är kvar. Inga appkodändringar görs efter denna gröna fullkörning.

### Berörda filer och commits

- Backend/kontrakt: sessions.ts, count-operations.ts, count-contract.ts, place-projection.ts, workspace-state.ts under src/features/inventory; src/models/inventory-count-operation.ts; count- och scan-routes; scanner/service.ts; scripts/create-indexes.ts.
- Klient: count-place.tsx, inventory-workspace.tsx, scanner/inventory-scanner.tsx; lib/client-api.ts och client-performance.ts. count-place-state.ts och den skyddade session-queries.ts är genomgångna men oförändrade.
- Tester/rigg: tests/counting.test.ts, tests/e2e/inventory-save.spec.ts och performance-flow.spec.ts; scripts/e2e-app.ts.
- Mätverktyg: scripts/performance-baseline.ts, performance-browser.ts, performance-concurrent.ts och den strikt avgränsade performance-legacy.cjs.
- Dokumentation: denna fil, architecture.md, operations.md, mobile-verification.md; separata performance-3b-JSON för före/efter, mellanversion, tjänster, index-/beroendekontroller och samtidighet.
- Kodcommits: 73801f1 (server/kvitto), f6c6e29 (klient/ingen blockerande GET), be50ad7 (synkstatus) och 376573b (integritetsgaranti över serverversioner). Mätresultat och slutrapport sparas i separat lokal commit. Ingen push utförs.

### Reproduktion och nästa etapp

Använd Node 22 först på PATH och npm-cli.js direkt enligt Windows-anvisningen ovan. Normal slutkontroll: typecheck, lint, test, audit och E2E_PRODUCTION=1 med båda prestandaflaggorna 1; test:e2e -- --workers=2. Produktionsriggen bygger .next-e2e och skapar samtliga index enbart i egen tillfällig MongoDB.

HTTP/browsereftermätning: PERFORMANCE_HTTP=1, PERFORMANCE_DIST_DIR=.next-e2e, PERFORMANCE_EXTRA_FIXTURES=1, PERFORMANCE_SAMPLES=100, PERFORMANCE_BROWSER=1, PERFORMANCE_BROWSER_SAMPLES=10, PERFORMANCE_COMPACT_COUNT=1, PERFORMANCE_SOURCE_REF=aktuell kodcommit; kör node --conditions=react-server --import tsx scripts/performance-baseline.ts. Före-3B körs den bevarade 7802985-builden med COMPACT_COUNT=0 och dess sourceRef. Bevara resultat som separat UTF-8-JSON utan npm-banner.

Tjänster: HTTP=0, EXTRA_FIXTURES=1, SAMPLES=100, COMPACT_COUNT=0 eller 1. Samtidighet: node --conditions=react-server --import tsx scripts/performance-concurrent.ts med SAMPLES=100. Indexdiagnostik: PERFORMANCE_COUNT_INDEX=off används bara av verktygets nya tillfälliga databas; applikationsindex ska inte tas bort.

Beroendediagnostik: installera exakt mongoose@9.12.2 och mongodb@7.8.0 med npm --prefix test-results/performance-runtime --no-save --ignore-scripts --no-audit --no-fund. Kör endast den syntetiska tjänstebenchmarken med --require ./scripts/performance-legacy.cjs, HTTP=0 och COMPACT_COUNT=0. Preload vägrar annan entrypoint, HTTP och andra versioner; rotens paket ändras inte. test-results/performance-server.log är en ignorerad lokal diagnostikfil med enbart syntetisk kördata och ska inte publiceras som prestandaresultat.

Kvarvarande risker är P95-spikar, manuell mobil-/PWA-/nätverifiering, minnesbaserade utkast, äldre servers okända mutationsutfall och växande kvittolagring utan automatisk gallring. Ett unikt operationsindex och bevarade huvuden genom proxy är releasekrav. Gallring kräver en separat bevis-/retentionsdesign; inga aktiva spärrar får försvinna. Ingen beständig offlinekö, generell fokushantering eller ny produktfunktion införs.

Rekommendation: genomför de väntande fysiska mobil- och stagingkontrollerna först. Därefter prioriteras etapp 4 (Native Touch Experience) framför en bred 3C-refaktor, eftersom full GET nu bara återstår vid inträde, granskning/avslut och uttrycklig kompatibilitetssynk. Behåll 3C som avgränsat alternativ om staging visar att dessa fulla läsningar faktiskt stör arbetsflödet vid stor skala. Varken 3C, global fokushantering eller etapp 4 påbörjas utan nytt godkännande.


## Etapp 4 – Native Touch Experience (2026-12-14)

Etapp 3B är godkänd som implementerad och automatiskt verifierad. Fysisk acceptans,
staging och produktionsgodkännande är separata väntande kontrollpunkter. Etapp 3C
skjuts upp tills verkliga mätningar motiverar full-läsningsoptimering. Etapp 5 är
inte påbörjad. Ingen push eller ändring av produktion ingår i denna leverans.

### Referens och säker mobilmiljö

Före appändringarna skapades taggen perf-stage4-before på 1ddcfe1. Den refererar
till godkänt 3B-kontrakt 376573b och samtliga oförändrade baslinjefiler. Det första
HTTPS-provet använde befintlig .next-e2e BUILD_ID 3OlQUjYQ9D2D7duBl-g0l. Nya
E2E-byggen ersätter denna arbetsartefakt; beständig jämförelseversion är git-taggen.
Bygg föreversionen i en separat arbetskopia vid fysisk jämförelse.

scripts/mobile-test-app.ts startar produktionsbuild med egen tillfällig
MongoMemoryReplSet, alla nödvändiga index, syntetisk användare/organisation,
produkt, två platser, inventering och riktiga QR-etiketter. TLS-nyckeln anges
lokalt; origin tillåter endast loopback/privat LAN/testnamn. Proxy bevarar
headers, inklusive operationskontraktet. Next lyssnar på loopback och TLS bindar
till loopback om inte LAN-bindning uttryckligen väljs. Ingen produktionsdatabas
eller produktionsdomän används. Mätning kan väljas vid build med
MOBILE_TEST_PERFORMANCE=1. .next-mobile har egen utdata och ignoreras av git/lint.

Miljön har körts automatiskt över HTTPS. Ett separat strikt loopback-prov med
förberedd test-CA verifierade serverns CA-kedja och SAN för storageviewr.test.
Playwrights loopback-prov ignorerar däremot betrodd-CA-kontrollen; telefonens
installation och tillit, LAN och fysisk kamera/PWA är därför
fortfarande väntande. Styrbar fysisk iPhone finns inte i utvecklingsmiljön.
Fullständiga instruktioner och separata Safari-/PWA-protokoll finns i
[mobile-verification.md](mobile-verification.md).

### Identifierade mekanismer och beslut

- Ursprungligt fokusprov i Chromium och WebKit över HTTPS reproducerade inte
  den kvarliggande ramen i just den testsekvensen. Skanna-knappens beräknade
  border-radius var 0 px. Detta får inte generaliseras till fysisk iOS.
- Befintliga fokusregler använder :focus-visible, men många komponenter anropade
  focus utan preventScroll och flera använde en senare requestAnimationFrame.
  Native dialog hade dessutom egen återställning. Detta gav dubbla ägare och
  risk att gammal fokusåterställning kördes efter en ny panel.
- I den gemensamma native-livscykeln behöver Safari först få rätt returknapp,
  eftersom touch inte alltid fokuserar en knapp. Utan komplettering reproducerade
  WebKit 27.2 en solid :focus-visible-ram efter pekarstängning av Skanna, lagerhälsa
  och Mer. Se [tekniskt prov](test-evidence/stage4-focus-reproduction.json) och
  [ursprungligt referensprov](test-evidence/stage4-focus-before.json).
- Generella hoverregler och kvarvarande Tailwind-hoverklasser gällde touch.
  Mediafrågor räcker inte ensamma för en hybrid med primär mus och fingertryck.
- Manuell verifiering tog bort det fokuserade kodfältet. Fokus kunde då hamna på
  body trots att nästa platsdialog var öppen; detta reproducerades av den nya
  kontrollen av ett sent A-kvitto medan B var öppnad.

Standarden anger native återställning utan scroll vid dialogstängning
([WHATWG](https://html.spec.whatwg.org/multipage/interactive-elements.html#close-the-dialog)).
WebKit beskriver också problem med :focus-visible vid programmatisk dialogöppning
([WebKit 309245](https://bugs.webkit.org/show_bug.cgi?id=309245)). Dessa källor
förklarar mekanismerna; de bevisar inte orsaken till varje fysisk referensbild.

### Genomförd strategi

workspace-focus.ts är en liten central DOM-hjälpare installerad en gång av
AppViewport. Den lägger inte React-state eller lyssnare på lager-/inventeringsrader.
:focus-visible är huvudregeln. Bara en specifik programmatisk pekarretur får
markeringen data-pointer-focus; formulärfält omfattas aldrig. Tangenttryck,
virtuell aktivering utan pekarhändelse och focusout rensar markeringen. Ingen
permanent enhetsklassificering, skärmbreddsbaserad input-modality, global blur
eller global outline:none införs. Fysisk VoiceOver behöver fortfarande verifieras.

Hover kräver hover:hover och pointer:fine samt att den senaste faktiska pekaren
inte är touch. Mus/penna återaktiverar hover direkt. Aktiva flikar, öppna menyer
och valda chips behåller separata regler. Tryckrespons använder gemensam
bakgrund och 120 ms-token; enbart nav-/profilknappar skalas till 0,98.
Reducerad rörelse tar bort skalning/övergångar. Inga blur-animationer, API-väntetider,
kameraväntetider eller nya övergångsväntor införs.

BottomSheet använder showModal/close och rubrikfokus med preventScroll. Dess
useLayoutEffect stänger före DOM-borttagning så att native återställning fungerar.
Fördröjda komponentegna fokusåterställningar har tagits bort. Lightbox och
signaturdialog delar samma livscykel; signaturens ritning/snapshots/PDF-data ändras
inte. Fokusfällan hanterar Shift+Tab även från rubriken. En redan öppnad senare
modal skyddas mot den tidigare modalens stängning.

Kontomenyn är fortsatt en disclosure: Escape ger synkron retur, klick utanför
behåller sitt nya mål. Övergång till konto-/företags-/lagerinställningar etablerar
en synlig returpunkt innan menyraden döljs. Bokmärkt Skanna använder befintlig
synlig navknapp som synkron reservpunkt. Annan ruttnavigation och annonsering
hanteras av Next. CountPlace fokuserar sin produktrubrik lokalt när skannern
ersätts av räkningsformuläret. Inget extra list-state, ingen full GET och inget
nytt mutationsanrop läggs till.

### API, arkitektur och skyddad funktionalitet

API-kontrakt före/efter är **identiskt med 3B**: place-v1 med samma operation-ID
i kropp och headers, atomärt CountSaved-kvitto, POST-kontroll/fence, strikt legacy-
fallback, globala/platsbaserade revisioner och samma snapshots/tenantkontroller.
Inga routes, serverfunktioner, modeller, beräkningar, beroenden eller service
worker-regler har ändrats. Normal räkning har fortsatt noll fullständiga GET.
PDF-rapporter, historiska underlag och affärslogik är oförändrade.

Berörda appfiler: globals.css och gemensamma styles (inklusive nya
workspace-interactions.css), workspace-focus.ts; BottomSheet, AppViewport,
AccountMenu, MoreMenu och ProductPhotoLightbox; scannerknapp/-rutt och enbart
preventScroll vid manuellt scanner-/valrubrikfokus; ProductStockSummary,
LocationVerification, dashboardens hälsopanel; inventeringens CountPlace,
InventoryWorkspace, historikfilter/-detaljer, lagerhändelser, startpanel och
signaturdialogens fokuslivscykel; plats-/lagerredigering, platsborttagning,
medlemspanel och rapport-/medlemsmodulers hoverregler. Se commits för exakt fillista.
Interaktionstokens och regler dokumenteras i [ui-style.md](ui-style.md).

Testriggen kompletteras med HTTPS-konfiguration, syntetisk användarseedning,
nya native-touch-fall, förstärkt sent-svar-fokusprov och klientstängningsprov.
Nya fall loggar in med separata sessionscookies per prov och använder egna
organisationer. Säkerhetsgränser för registrering/inloggning ändras inte. Seedningen
kräver launcherns flagga, loopback-URI och en av de två ägda temporära databasernas
namn; den läser inte .env och kan inte användas med en extern databasadress.

### Slutlig automatiserad verifiering av etapp 4

Slutlig appversion är 47baa7b; förstärkt testversion är bc26a6c. Samtliga
nedanstående körningar använder Node 22.20.0. Appkoden ändrades inte mellan
dessa slutkörningar. Produktionsbuild och testdatabas är lokala och isolerade.

| Kontroll | Slutresultat | Underlag |
| --- | --- | --- |
| Lint och typecheck | Godkända efter sista källkodsändringen | [Quality](test-evidence/stage4-quality.json) |
| Integration/enhet | 136/136, 0 fel | [Quality](test-evidence/stage4-quality.json) |
| Produktionsbuild utan instrumentering | Godkänd; BUILD_ID C2WaaUHoMa2pRVgH0s_qf | [Quality](test-evidence/stage4-quality.json) |
| Full produktions-E2E, Chromium desktop/mobil | 58 godkända, 6 avsiktligt hoppade, 0 fel; en sammanhängande körning, 2 workers, 0 retries, 7,1 min | [E2E](test-evidence/stage4-e2e.json) |
| Fokuserad HTTPS, WebKit/Chromium | 8/8, 0 fel eller hoppade; en sammanhängande körning | [HTTPS](test-evidence/stage4-https.json) |
| Beroendeaudit, moderate | 0 sårbarheter | [Quality](test-evidence/stage4-quality.json) |
| Fysisk iPhone Safari/PWA/VoiceOver | Väntar | [Protokoll](mobile-verification.md) |

E2E-baslinjens 48 godkända och 6 avsiktligt hoppade fall är bevarade. Tio nya
fall tillkommer: åtta interaktionsfall och två klientstängningsfall. Befintliga
timeouts och prestandaassertions är oförändrade. Kontroll av fokus i en senare
öppnad platsdialog och synlighet efter tangentbordsomslag har förstärkts.

Interaktionsproven omfattar touch på Skanna och lagerhälsa, normal/reducerad
rörelse, manuell fältfokus, aktiv produktflik, bokmärkt skanner, korrekt retur,
Tab/Shift+Tab/Enter/Space/Escape, native dialogfälla, kontomeny och Mer, virtuell
aktivering, scrollbevarande samt synlig sista länk i lång panel. Hybridprovet
växlar verklig mus-hover och syntetisk touch på en kontext vars CSS-primärpekare
är fine; det är inte ett fysiskt hybridprov. WebKit 27.2 över HTTPS är inte iOS.

Tidiga diagnostiska körningar var inte gröna: bland annat en felaktig
skärmbreddsberoende testlocator, osäker HTTP-origin i WebKit, för lång syntetisk
beskrivning, otillräcklig scrollhöjd och ett hybridprov med coarse primärpekare
rättades i testuppställningen. Fler registreringar slog i den verkliga globala
registreringsgränsen; nya interaktionsfall seedar därför egna syntetiska konton
innan appstart. Ingen produktionsgräns höjdes. Appfelen med borttaget manuellt
fält, bokmärkt skanner vid reducerad rörelse och osynlig tangentbordsretur i
lång panel rättades före de fullständiga slutkörningarna ovan.

Fault injection när en klient stängs efter commit kan logga abortIncoming 500
för den avbrutna anslutningen. Provets återhämtning visar att originalkvittot
fortfarande är sparat och ingen automatisk PUT sker. Fel QR-plats ger avsiktlig
404. Dessa injicerade utfall redovisas separat från den gröna kvalitetssviten.

Granskningen av arbetsytan omfattar dashboard, produkter och produktformulär,
platser och platsdetaljer, inventering, avvikelser, lagerhälsa, inleverans,
historik, rapporter/dokument, navigation, konto, menyer, scanner och dialoger.
Gemensamma kontroller och hoverregler används; rapport- och medlemsmodulernas
lokala CSS får samma guard. Ingen sidvis redesign eller ändring av affärsflöden
har genomförts.

### Prestanda efter etapp 4: historik och kontrollpar (2026-12-15)

Den första kompletta eftermätningen gav högre tider än den godkända 3B-serien.
Dessa resultat är bevarade och får inte ersättas med enbart den snabbaste omkörningen.
Alla tal nedan är P50 / P95 i ms. Historisk 3B → första etapp 4:

| Fixture | PUT före → efter | Submit → paint-proxy före → efter |
| --- | --- | --- |
| 40/10 | 58,5 / 75,3 → 70,9 / 98,1 | 74,7 / 95,6 → 112,4 / 206,2 |
| 100/40 | 53,0 / 64,5 → 68,6 / 96,1 | 70,1 / 146,0 → 115,0 / 132,4 |
| 500/100 | 49,9 / 62,1 → 76,0 / 138,5 | 71,6 / 106,8 → 182,7 / 289,5 |
| 2000/200 | 56,5 / 77,9 → 82,9 / 128,3 | 161,7 / 311,4 → 171,7 / 344,7 |
| 2000/200, 500 rader | 272,7 / 389,7 → 279,7 / 395,9 | 415,2 / 456,4 → 678,7 / 1057,2 |
| 2000/200, tom | 49,4 / 57,6 → 54,4 / 85,0 | 123,6 / 147,5 → 133,7 / 252,0 |

Underlag: [historisk godkänd 3B](performance-3b-http-after.json) och
[första etapp 4](performance-4-http-after.json). Även oförändrad diagnostisk full
GET blev långsammare. Historiska körningar räcker därför inte för att avgöra
orsak eller tillskriva skillnaden fokusarbetet.

En separat checkout av perf-stage4-before (1ddcfe1) byggdes och mättes på samma
dator, följd av aktuell etapp 4 (bc26a6c, app 47baa7b), utan andra bygg-/testjobb
parallellt med mätproven. Samma oförändrade benchmarkskript, fixtures, index,
Node 22.20.0, MongoDB 7.0.24, Mongoose 9.13.4, instrumentering och provantal:
sex fixtures, 100 varma serverprov per operation och 10 varma browserflöden.
Första invocation redovisas separat i JSON och ingår inte i varma percentiler.

Kontrollens BUILD_ID är YMJqcJ6-0wjOJIhtyRqwj; aktuell repeat har
BUILD_ID y1Pg3DkfZhVIyBWkcXnbA. Kontrollcheckouten använder en junction till
samma låsta node_modules och en lokal buildanpassning: turbopack.root pekar på
den gemensamma föräldrakatalogen, enligt den installerade Next-guiden för
länkade beroenden. Ingen API-/affärskod ändrades. Huvudarbetskopians Next-config
är oförändrad. Checkout: C:/my-repos/repos/StorageViewr-stage4-reference.

Ett första repeat-startförsök stoppades av MongooseServerSelectionError före
första mätprov. Orsaken kunde inte fastställas; det är inte ett latensresultat.
Den fullständiga omstarten använder en tillfällig, ej incheckad connect-vakt som
avvisar andra värdar/databasnamn och loggar lokal port. Både förälder och server
anslöt till den ägda temporära databasen. Vakten körs vid anslutning, utanför de
varma proverna; inga query-, transaktions- eller timingfunktioner ändras.

Kontroll 3B → aktuell etapp 4, uppmätt HTTP inklusive JSON-tolkning:

| Fixture | SCAN | PUT | Diagnostisk full GET |
| --- | --- | --- | --- |
| 40/10 | 49,0 / 72,5 → 43,0 / 57,8 | 75,5 / 105,7 → 68,9 / 82,3 | 40,5 / 56,5 → 35,9 / 49,9 |
| 100/40 | 40,3 / 50,2 → 40,7 / 53,0 | 63,6 / 76,0 → 63,1 / 87,5 | 40,5 / 49,6 → 40,5 / 53,4 |
| 500/100 | 40,9 / 67,8 → 41,0 / 57,7 | 66,4 / 109,9 → 65,8 / 96,5 | 70,6 / 105,7 → 68,7 / 99,0 |
| 2000/200 | 46,1 / 83,9 → 39,4 / 55,6 | 83,7 / 163,1 → 70,9 / 89,8 | 191,7 / 302,9 → 162,7 / 266,2 |
| 2000/200, 500 rader | 97,4 / 145,4 → 83,4 / 119,4 | 372,1 / 541,0 → 313,7 / 439,1 | 364,0 / 582,7 → 310,4 / 417,8 |
| 2000/200, tom | 37,4 / 65,0 → 35,8 / 53,1 | 62,9 / 88,7 → 60,0 / 78,7 | 226,5 / 320,1 → 214,5 / 281,5 |

Webbläsarflöde, kontroll 3B → aktuell etapp 4. Feedback mäts inom klienten;
submit → paint är instrumenterad två-frame-proxy. Klick → fortsätta inkluderar
Playwright och får inte kallas fysisk touchlatens.

| Fixture | Feedback | Efter sparning → paint | Submit → paint | Klick → fortsätta |
| --- | --- | --- | --- | --- |
| 40/10 | 8,9 / 10,6 → 10,0 / 13,0 | 13,8 / 19,4 → 12,9 / 17,2 | 112,7 / 136,7 → 96,2 / 130,7 | 191,0 / 313,9 → 175,7 / 205,8 |
| 100/40 | 10,5 / 12,7 → 8,7 / 11,8 | 23,8 / 47,3 → 27,7 / 35,8 | 112,7 / 290,0 → 109,6 / 165,5 | 205,5 / 537,7 → 183,5 / 284,9 |
| 500/100 | 12,4 / 16,7 → 10,3 / 12,3 | 58,9 / 72,2 → 45,8 / 58,6 | 167,0 / 331,7 → 135,0 / 159,8 | 253,0 / 416,2 → 203,3 / 244,8 |
| 2000/200 | 14,1 / 19,2 → 11,9 / 17,5 | 91,1 / 124,2 → 91,5 / 109,6 | 194,7 / 248,6 → 201,8 / 226,9 | 278,4 / 334,6 → 275,4 / 328,7 |
| 2000/200, 500 rader | 94,9 / 103,0 → 78,1 / 89,0 | 97,1 / 113,9 → 109,5 / 184,9 | 564,1 / 720,1 → 566,4 / 679,5 | 1133,0 / 1186,2 → 1068,7 / 1154,3 |
| 2000/200, tom | 10,9 / 15,4 → 10,1 / 14,8 | 82,9 / 95,1 → 77,5 / 185,2 | 170,7 / 186,6 → 158,0 / 286,2 | 240,8 / 268,1 → 239,2 / 373,9 |

Databasoperationer och JSON-byte är exakt oförändrade mot den godkända 3B-serien,
i både första eftermätningen och kontrollparet. Nedan står kommandon / byte.
Full GET körs bara som diagnostiskt mätprov; i samtliga normala browserflöden är
antal blockerande fulla GET **0**. Riktade automatiska kontroller av provantal,
fixtures, bytes, kommandon och noll GET har passerat för alla fyra JSON-serier.

| Fixture | SCAN kommandon / byte | PUT kommandon / byte | GET kommandon / byte |
| --- | --- | --- | --- |
| 40/10 | 13 / 1487 | 23 / 1953 | 11 / 12971 |
| 100/40 | 13 / 1191 | 23 / 2767 | 11 / 33859 |
| 500/100 | 13 / 1787 | 23 / 5584 | 13 / 152843 |
| 2000/200 | 13 / 3277 | 24 / 10774 | 14 / 581353 |
| 2000/200, 500 rader | 16 / 148694 | 27 / 156191 | 15 / 592134 |
| 2000/200, tom | 12 / 305 | 23 / 7802 | 14 / 581134 |

Underlag: [bevarad 3B körd i samma miljö](performance-4-control-before.json) och
[etapp 4 direkt efter kontrollen](performance-4-http-repeat.json). Råfilerna
innehåller även server-, transaktions- och databasfasernas tider samt klickets
paint-proxy. Kontrollparet visar ingen genomgående försämring: 500-radersplatsens
klickmedian går 1133,0 → 1068,7 ms och dess workflow-median 564,1 → 566,4 ms.
Uniform 2000/200 får workflow-median 194,7 → 201,8 ms. Tom plats får högre
workflow-P95, 186,6 → 286,2 ms, och klick-P95 268,1 → 373,9 ms. Även PUT-P95 för
100/40 stiger 76,0 → 87,5 ms. Dessa ökningar är synliga och avfärdas inte.

Den bevarade 3B-versionen visar också stora skillnader mot sin historiska
körning; miljövariation är därmed belagd. Detta bevisar inte orsaken till varje
enskild svans eller statistisk likvärdighet. Tio browserprov ger en grov P95,
och körordning/buildkonfiguration är begränsningar. Ingen ny timeout eller
animation används för att dölja spikarna. Inga extra React-stateuppdateringar
för inventeringslistan eller nya anrop införs av interaktionshjälparen.
Stabil last, fler kontrollerade browserprov och fysisk iPhone krävs före slutlig
prestandaacceptans; ingen generell prestandaförbättring utlovas av etapp 4.

### Skanner: oförändrad algoritm, QR-kvalitet och kontrollerad jämförelse

Originalets produktionsbaserade prov kördes med samma 1280×720 canvasström,
30 fps, 120 ms innan QR visas, en kall decoder och 100 varma omstarter.
[Historisk etapp 2](performance-scanner-loop-after.json) →
[etapp 4 med ny automatisk QR-fixture](performance-4-scanner-loop.json):

| Mått | Historiskt → etapp 4, P50 / P95 ms |
| --- | --- |
| Start → första frame | 46,4 / 56,2 → 53,9 / 62,7 |
| Första frame → identifierad kod | 162,8 / 256,6 → 193,3 / 284,8 |
| Avkodnings-CPU per skanning | 79,3 / 118,5 → 104,0 / 137,1 |

Tiderna är högre än historiskt och innebär inte en prestandaförbättring.
Originalprovets första etapp 4-försök misslyckades dessutom före första varma
skanningen. Kamera och decoder startade, men just den genererade QR-matrisen
lästes inte. En separat statisk rekonstruktion visar att samma matris läses
vid 1280×720 men missas vid 960×540. Sju andra maskmönster för samma text läses
vid båda storlekarna. Detta är ett bildberoende kvalitetsfynd i oförändrad
avkodning, inte ett bevis för att alla QR-koder med en viss mask missas.
Se [diagnostik](test-evidence/stage4-scanner-fixture-diagnostic.json).

För att skilja bildskillnad från interaktionsarbete tillkom det fristående
scripts/scanner-control.ts. Det återanvänder identifierade produktionsbyggen,
startar originalets ägda temporära databas/index och genererar endast tre
markerade hjälpfiler under buildkatalogen. Dessa tre filer tas bort efter
körningen. Appkoden och originalets benchmark ändras inte.

Kontrollparet använder exakt samma QR-text, bildstorlek och mask 0, samma
120 ms/30 fps och 100 varma skanningar. Testet kräver att avkodad text är exakt
lika med den fasta QR-texten. Först därefter mappar en context-route texten
till testdatabasens verkliga QR-token för platsverifieringen. Detta isolerar
scannerloopen från slumpad kodning; det är inte ett end-to-end-prov av just
den fasta etikettens serveridentitet. Originalets status-, synlighets-,
provantals- och kameracleanup-assertions är bevarade. Inga timeouts höjs.

Originalets testkällkod är identisk efter normalisering av CRLF/LF; dess
kanoniska SHA256 är a84f6f72b8368a46cc3f512075512a472de144148c5326254de5df28e95d6731.
Råhashen i JSON skiljer sig på grund av arbetskopiornas radslut.
Kontrollerat 3B → etapp 4 med samma bild, i sekventiella körningar:

| Mått | Före → efter, P50 / P95 ms |
| --- | --- |
| Start → första frame | 52,6 / 58,1 → 53,0 / 60,2 |
| Första frame → identifierad kod | 184,3 / 291,0 → 189,6 / 288,0 |
| Avkodnings-CPU per skanning | 100,8 / 139,4 → 104,9 / 144,3 |

Underlag: [kontrollerad föreversion](performance-4-scanner-control-before.json)
och [kontrollerad efterversion](performance-4-scanner-control-after.json).
Båda: Chromium 156.0.8078.4, Node 22.20.0, kamera startad under spärrad
decoderhämtning, 101 starter, 101 stopp och 202 canvasdimensioneringar.
Före-BUILD_ID YMJqcJ6-0wjOJIhtyRqwj, efter-BUILD_ID 3wM3FueWp4BN7gObkRXSE.
Medianen till identifierad kod ökar 5,3 ms; dess P95 minskar 3,0 ms. Första
frame och avkodnings-CPU har små ökningar. Detta begränsade kontrollpar visar
inte en säker kausal förbättring eller statistiskt garanterad likvärdighet.
Den större historiska skillnaden kan inte tillskrivas enbart etapp 4.

Två preliminära kontrollserier sparas också som
[preliminär före](performance-4-scanner-control-before-preliminary.json) och
[preliminär efter](performance-4-scanner-control-after-preliminary.json).
De föregick det extra kravet på exakt avkodad text och används inte i tabellen
eller som slutlig acceptans. Den slutliga jämförelsen ovan har detta krav.

Reproduktion, efter att respektive produktionsbuild identifierats och byggts
med klientinstrumentering (kör från huvudarbetskopian under Node 22, sekventiellt):

~~~powershell
node --import tsx scripts/scanner-control.ts C:/my-repos/repos/StorageViewr-stage4-reference docs/scanner-control-before-new.json
node --import tsx scripts/scanner-control.ts . docs/scanner-control-after-new.json
~~~

Verktyget vägrar skriva över en befintlig mätfil. Använd nya filnamn och
kontrollera git-ref/BUILD_ID; verktyget bygger inte om appen. Kör inga andra
CPU-tunga jobb samtidigt med mätproven. Ingen kamera-/decoderimport, canvas-
eller frame-loop har ändrats av etapp 4; inga Worker-/BarcodeDetector-/3C-
ändringar har införts. QR-kvalitetsfyndet hålls öppet och bör följas upp med
flera riktiga etiketter, avstånd och ljus på fysisk iPhone innan en separat
avläsningsändring övervägs. En lyckad syntetisk skanning mäter inte missfrekvens
för alla etiketter eller verklig kamerastart.

### Kvarvarande releasekontroller och etapp 5

Minnesbaserade utkast/operations-ID:n och växande kvittolagring kvarstår. Ett nytt
automatiskt prov håller svaret efter servercommit och stänger klienten: vid
återöppning läses serverns aktuella läge, ingen PUT skickas automatiskt och ingen
egen sparnotis uppfinns. Kvittot kan återhämtas med det ID som testet behåller
utanför klienten; en avslutad klient saknar fortfarande sådan beständig metadata.
Detta modellerar klientförlust, inte ett fysiskt iOS-processavslut.

Ett avgränsat förslag för senare godkännande finns i mobilprotokollet: beständig
operationsmetadata före PUT, återkontroll av samma ID under rätt inloggad tenant
och ingen automatisk omsändning. Ingen sådan mekanism, offlinekö eller TTL
införs nu. Fysisk testning krävs även före commit/vid offline.

Bevara kontrollpunkterna från 3B: browser-P95-spikar, transaktionskonkurrens,
minnesutkast, kvittotillväxt, index, vidarebefordrade API-huvuden, äldre öppna
klienter och rollback av okända operationer. Ingen ny retentionstrategi införs.

Rekommendation inför etapp 5 (PWA Stability): börja med fysiska Safari/PWA-prov
på samma iPhone, betrodd HTTPS och separata syntetiska data. Prioritera appbyte,
OS-avslut/okänt PUT, skärmtangentbord/träffytor, kameraåtergång och signaturrotation.
Gör därefter bara evidensstyrda, avgränsade viewport-/cache-/återhämtningsändringar.
Större viewportomskrivning, service worker-förändringar och 3C kräver fortsatt
separat godkännande. Fysisk användarupplevelse är inte slutgodkänd av dessa tester.

### Leveransläge efter slutkontroll

Appkoden är slutligt verifierad på 47baa7b med regressionstesterna i bc26a6c.
Ingen appändring har gjorts efter den sammanhängande gröna produktions-E2E-
körningen. Det senare fristående mätverktyget och samtliga kontrollserier ligger
i separat lokal commit f0045d6; verktyget har lint/typecheck och två fullständiga
100-skanningsprov med exakt QR-textkontroll. Underlagen skiljer tydligt mellan
historiska mätningar, diagnostik och slutligt kontrollpar.

Etapp 4 är implementerad och funktionellt automatiskt verifierad. Fysisk
iPhone/Safari/PWA/VoiceOver, stabil P95-bedömning, QR-etiketternas missfrekvens,
staging och produktionsgodkännande kvarstår. Ingen push, produktionsändring,
etapp 3C eller etapp 5 har genomförts. Inför nästa godkännande rekommenderas
det fysiska protokollet först; QR-kvalitetsfyndet och eventuell beständig
operationsmetadata ska bedömas separat innan ytterligare implementation.


## Uppföljning av etapp 1–5 den 16 december 2026

### Föregående release

Efter godkännande publicerades d7039cc den 15 december på main. Vercel
rapporterade en lyckad [produktionsdeployment](https://vercel.com/tobias-lindbloms-projects/storage-viewr/t7pFKLzCqTcTBhJzkJmArwHi1jaV).
Platsindexet för inventoryCounts och det unika operationsindexet för
inventoryCountOperations skapades och kontrollerades före push.
[Quality-körningen](https://github.com/Tobias-Lindblom/StorageViewr/actions/runs/49552047779)
startade inga steg på grund av en faktureringsspärr. Vercels inloggningsskydd
hindrade separat HTTP-verifiering. Dessa uppgifter beskriver föregående release.
Korrigeringarna nedan finns på den lokala grenen fix/inventory-recovery-pwa.

### Ändringar och gränser

- Vid skanning ersätts orörda förifyllda antal från den nya platsbilden.
  Egen inmatning, även 0 och avsiktligt tomt fält, bevaras per produkt.
  Bekräftelser nollställs och aktuella revisioner och versioner används.
  Ett Map-uppslag ersätter upprepad sökning vid sammanslagning. Oförändrade
  platsknappar återanvänds med React.memo.
- Skannern provar högst 1280 pixlar i stället för 960 var åttonde bild vid
  utebliven träff. Ingen andra avkodning på samma bild. En återanvänd canvas
  växer vid behov och läser den aktuella bildytan. Stängning och pagehide
  stoppar kameran. Verifiering kräver fortfarande serversvar.
- Klientens tidsgränser omfattar anrop och svarskropp. Skanning och kontroll
  av platskvitto har 15 s, GET via clientApi 20 s, platsräkning 30 s och
  inventeringsavslut 60 s. Dessa är val för felhantering, inga svarstidsmål.
  Inga höjda E2E-gränser. Vid okänd PUT används befintlig kvittokontroll.
- Före ett place-v1 PUT sparas endast plats-ID och operations-UUID med en
  kontraktsversion och en SHA-256-nyckel för organisation, användare och
  inventering i localStorage. Hashen är en avgränsning, inte kryptering.
  Servern avgör behörighet och kontrollerar ursprunglig aktör och plats.
  Varje operation har en egen nyckel. Kontroll efter omstart sker först efter
  användarens val eftersom POST kan spärra en ännu ej genomförd skrivning.
  Kända utfall och läsning av avslutad inventering rensar lokala referenser.
  De kan annars finnas kvar på en delad enhet efter utloggning. Legacy saknar
  spårbart kvitto. Blockerad eller rensad webbläsarlagring kan förhindra
  återhämtning efter processavslut. Ingen beständig lagring av antal, QR,
  signatur eller begärans innehåll. Ingen offlinekö eller TTL.
- Vid avslut verifieras befintligt svar med id och status. En förlorad
  bekräftelse skiljs från misslyckad hämtning efter bekräftat avslut.
  Kontrollknappen gör bara GET. En genomförd inventering visar serverns
  status och ger inget påstående om vem som slutförde den vid okänt svar.
  Avslut saknar ett eget personbundet operationskvitto.
- Service worker v5 behåller endast ikoner och offlinesida, städar egna äldre
  skalcacher och undantar API-vägar. Uppdatering av arbetaren sker utan
  HTTP-cache. Ingen framtvingad omladdning av en öppen räkningsvy.
- Serverkontrakt, transaktioner, behörigheter, PDF, beräkningar, signering och
  historiska underlag är oförändrade. Etapp 3C är fortsatt uppskjuten.
  Se [mobilprotokollet](mobile-verification.md) för kvarvarande fysiska prov.


### Uppföljande mätning på c53d79c

Node v22.20.0, produktionsbygge ivK4QuTMK2rJkBYmSi2Ap, lokalt HTTP med egen
replikuppsättning och syntetiska data. P50 / P95 i ms från [etapp 4](performance-4-http-repeat.json)
→ [ny körning](performance-5-http.json). 100 varma prover per HTTP-operation.
Kommandon och okomprimerade JSON-byte avser scan / PUT och är oförändrade.
Diagnostisk GET ingår enbart i mätverktyget.

| Produkter / platser (rader här) | Skanna | Spara | DB-kommandon | JSON-byte |
| --- | --- | --- | --- | --- |
| 40 / 10 (4) | 43 / 57,8 → 52,1 / 89 | 68,9 / 82,3 → 84,4 / 150 | 13 / 23 | 1487 / 1953 |
| 100 / 40 (3) | 40,7 / 53 → 45,9 / 58,3 | 63,1 / 87,5 → 70,2 / 93 | 13 / 23 | 1191 / 2767 |
| 500 / 100 (5) | 41 / 57,7 → 42,9 / 56 | 65,8 / 96,5 → 71,8 / 86,8 | 13 / 23 | 1787 / 5584 |
| 2000 / 200 (10) | 39,4 / 55,6 → 43,9 / 69,9 | 70,9 / 89,8 → 79,1 / 100,7 | 13 / 24 | 3277 / 10774 |
| 2000 / 200 (500) | 83,4 / 119,4 → 92,2 / 111,7 | 313,7 / 439,1 → 355,7 / 481,5 | 16 / 27 | 148694 / 156191 |
| 2000 / 200 (0) | 35,8 / 53,1 → 39,2 / 67,8 | 60 / 78,7 → 64,8 / 80,6 | 12 / 23 | 305 / 7802 |

Chromium har tio varma prover per fall. Samtliga normala sparflöden har noll
blockerande fullständiga GET vid P50 och P95. Tiderna använder samma
renderingsindikator som tidigare. P95 här motsvarar högsta observationen av tio.

| Produkter / platser (rader här) | Återkoppling | Efter svar | Hela sparflödet |
| --- | --- | --- | --- |
| 40 / 10 (4) | 10 / 13 → 10,4 / 15,2 | 12,9 / 17,2 → 20,7 / 26,6 | 96,2 / 130,7 → 127,7 / 160,8 |
| 100 / 40 (3) | 8,7 / 11,8 → 12,1 / 13,9 | 27,7 / 35,8 → 35,2 / 43,6 | 109,6 / 165,5 → 134,8 / 147,3 |
| 500 / 100 (5) | 10,3 / 12,3 → 14,6 / 17 | 45,8 / 58,6 → 65,9 / 82,7 | 135 / 159,8 → 174,2 / 191,2 |
| 2000 / 200 (10) | 11,9 / 17,5 → 16,7 / 24,3 | 91,5 / 109,6 → 92,7 / 110,9 | 201,8 / 226,9 → 191,8 / 229,9 |
| 2000 / 200 (500) | 78,1 / 89 → 98,9 / 139 | 109,5 / 184,9 → 121,7 / 147,1 | 566,4 / 679,5 → 687,8 / 875,5 |
| 2000 / 200 (0) | 10,1 / 14,8 → 14,3 / 23,4 | 77,5 / 185,2 → 97,3 / 120,7 | 158 / 286,2 → 194,1 / 307,8 |

[Skanner före](performance-4-scanner-control-after.json) → [efter](performance-5-scanner.json)
med samma syntetiska QR-text och mask 0, 100 varma avläsningar.
Första bild 53 / 60,2 → 51,6 / 58,6 ms,
identifiering 189,6 / 288 → 183,9 / 285,8 ms,
sammanlagd avkodningstid 104,9 / 144,3 → 102,6 / 144,6 ms.
Kameran startades och stoppades 101 gånger med 202 dimensionsändringar.
Mask 2 med den tidigare missade QR-texten kontrolleras separat i E2E.
Dessa mätningar saknar fysisk kamera, mobilnät och produktionslast.

### Resultat och kvarstående risker

Den första HTTP-verifieringen tog 5 368,3 ms mot tidigare 3 666,3 ms vid lokal
serverstart. Detta är ett enskilt prov, ingen mätning på Vercel. För den jämnt
fördelade inventeringen med 2 000 produkter sjönk medianen för sparflödet från
201,8 till 191,8 ms. P95 steg från 226,9 till 229,9 ms. Efter svar tog
uppdateringen 110,9 ms vid P95 och missade riktvärdet 100 ms.

För platsen med 500 produkter sjönk P95 efter svar från 184,9 till 147,1 ms,
men återkopplingen tog 139 ms och hela sparflödet steg från 679,5 till 875,5 ms
vid P95. Den tomma platsens P95 efter svar sjönk från 185,2 till 120,7 ms.
Fem av sex medianer för hela sparflödet var högre. Mätningarna är från skilda
körningar och även serverns svarstider varierade. Underlaget räcker inte för
att tillskriva ändringarna en generell förbättring eller en säker förklaring.
Profilera nästa gång 500-radersformuläret och kallstarten separat på staging
och gör fler parade webbläsarprov innan ytterligare optimering av full GET.

### Kvalitetskontroll den 16 december

- Node 22.20.0. Lint och typkontroll godkända. 138 av 138 enhets- och
  integrationstester godkända. Produktionsbyggen med isolerade databaser.
- Slutlig Chromium-körning från c53d79c med två arbetare och noll omförsök
  gav 72 godkända, 6 avsiktligt hoppade, 0 fel på 9,8 minuter. Båda profilerna
  läste den tidigare missade mask 2-koden med exakt text. Förlorade svar vid
  signering gav exakt ett avslutsanrop i båda fallen. Testet av återöppning
  krävde uttrycklig kvittokontroll och gjorde ingen ny PUT.
- Under samtidig körning av HTTPS och Chromium nådde tre WebKit-fall 30 s
  trots att sista kontrollen i respektive spår slutfördes utan rapporterat fel.
  Hela HTTPS-sviten separat med en arbetare och oförändrad tidsgräns gav
  8 av 8 godkända, varav fyra WebKit, på bygget J_iNhKnBxLese5wx6ZBqi.
  Den isolerade körningen bevisar inte orsaken till tidsöverskridandet.
- npm audit identifierade ett måttligt semver-problem. Låsfilen uppdaterades
  till 6.3.2 och 7.8.6 och rapporterade sedan noll sårbarheter. Den lokala
  installationen hade fortfarande 6.3.1 och 7.8.5 på berörda sökvägar trots
  npm install. Ominstallation med flytt av den lokala npm-låsfilen godkändes
  inte. Kontrollera därför en ren installation från låsfilen före release.
- Fysisk iPhone, VoiceOver, operativsystemets processavslut, faktisk
  uppgradering mellan två releaser, långsam mobilanslutning och kontroll
  av proxyhuvuden är kvar. Ingen ändring av extern drift eller fakturering.
