# Fysisk mobilverifiering

Webbläsartesterna kör StorageViewr i Chromium med desktop- och Pixel 7-profiler. En fysisk
kontroll behövs dessutom eftersom kamera, skärmtangentbord, safe areas och rotation styrs av
operativsystemet.

## Förberedelser

1. Kör en produktionslik build över HTTPS på en adress som telefonen når.
2. Sätt `APP_URL` till exakt samma origin och använd en separat testorganisation.
3. Skriv ut minst två riktiga QR-etiketter och skapa en liten inventering för platserna.
4. Använd inga verkliga person- eller lagervärden i testorganisationen.

## Enheter

Kontrollera minst en aktuell iPhone/Safari och en aktuell Android/Chrome. Notera modell,
operativsystem, webbläsarversion, skärmorientering och datum i testprotokollet.

## Kontrollpunkter

- Logga in, välj företag och navigera med den fasta mobilnavigationen.
- Öppna en QR-länk från telefonens vanliga kamera; returvägen ska överleva inloggning.
- Öppna en inventeringsplats; kameran ska starta direkt efter beviljad behörighet.
- Skanna rätt och fel etikett, neka kamerabehörighet och använd den manuella reservvägen.
- Räkna, lägg till en hittad produkt, spara och kontrollera konflikt/omläsning.
- Signera i liggande helskärmsläge, rotera tillbaka och slutför inventeringen.
- Ladda ner inventeringsrapporten och kontrollera tabell, lagervärde, namn och signatur.
- Kontrollera 200 % textzoom, skärmtangentbord, fokus, safe area och att inga primärknappar döljs.
- Kontrollera långsam anslutning och återhämtning efter att nätverket tillfälligt bryts.

## Protokoll

| Enhet | OS/webbläsare | Datum | Resultat | Avvikelser |
| --- | --- | --- | --- | --- |
| iPhone, modell ej noterad | iOS, installerad PWA och mobil webbläsare; versioner ej noterade | 2026-10-30 | Delvis godkänd | Baseline-inventeringen slutfördes. Signering efter rotation fungerade inte i PWA:n och genomfördes därför i webbläsaren. Efter återgång från en annan app kunde en tryckning registreras ovanför eller nedanför den synliga träffytan. Båda PWA-fixarna väntar på ett nytt fysiskt test. |
| Android | Ej genomförd | – | Väntar | – |

### Första baseline-inventeringen på iPhone

Inventeringen genomfördes från start till färdigt resultat på en iPhone. Det ordinarie
mobilflödet fungerade fram till signeringen. När telefonen skulle vridas för signering i
liggande helskärmsläge fungerade inte flödet i den installerade PWA:n. Inventeringen kunde
slutföras genom att öppna StorageViewr i den mobila webbläsaren och signera där.

| Kontroll | Resultat | Kommentar |
| --- | --- | --- |
| Inloggning och mobil navigation | Godkänd | Baseline-inventeringen kunde öppnas och genomföras på iPhone. |
| Inventeringsflöde på mobil | Godkänd | Den första baseline-inventeringen genomfördes med telefonen. |
| Signering i mobil webbläsare | Godkänd | Webbläsaren användes som reservväg och inventeringen kunde signeras och slutföras. |
| Signering i liggande läge i installerad PWA | Omtest krävs | Rotation till signeringsläget fungerade inte under det fysiska testet. En kodändring har gjorts och verifierats automatiskt, men behöver testas igen på en fysisk iPhone. |
| Återgång till PWA:n efter byte till en annan app | Omtest krävs | En tryckning kunde träffa ett element ovanför eller nedanför det synliga målet. Viewport- och fokusläget återställs nu när appen lämnar och återgår till förgrunden; ändringen är automatiskt verifierad men behöver testas på samma sätt på en fysisk iPhone. |
| Fel etikett, nekad kamerabehörighet och manuell reservväg | Ej verifierad | Ingick inte uttryckligen i baseline-testet. |
| Rapportens innehåll på mobil | Ej verifierad | Ingen separat fysisk kontroll noterades för den nedladdade rapporten. |
| Textzoom, skärmtangentbord, fokus och safe area | Ej verifierad | Kräver en riktad tillgänglighetskontroll på enheten. |
| Långsam anslutning och nätverksavbrott | Ej verifierad | Kräver ett separat test med begränsad eller bruten anslutning. |

Nästa fysiska kontroll på iPhone ska i första hand verifiera att signaturen bevaras när
telefonen roteras, att hela signeringsytan går att använda i PWA:n och att inventeringen kan
signeras och slutföras utan att lämna den installerade appen. Växla därefter flera gånger
mellan PWA:n och Kalkylatorn, både med och utan ett aktivt formulärfält, och kontrollera att
knappar, fält och listposter reagerar exakt där de visas.

En kontroll är klar först när avvikelser har fått en reproducerbar beskrivning och antingen
åtgärdats eller accepterats med ansvarig person och datum.

## Performance-sprint 2026-12-10

Viewportåterställning, kameracleanup och signaturrotation har granskats i aktuell
kod. Detta är inte ett nytt fysiskt godkännande. Protokollet ovan gäller
fortfarande; ingen fysisk iPhone/Android har verifierats i denna omgång.
Global fokusstrategi ändras först efter reproduktion och godkännande.

Nästa protokoll ska även notera första/upprepad kamera, behörighetsdialog,
cold/warm server och bundle, nätprofil, enhets-/OS-version och minst 100 varma
prov per mätkohort när P50/P95 rapporteras. Se [mätstrategi och acceptans](performance-native-experience.md).

## Väntande fysisk prestandakontroll efter etapp 2/3A (2026-12-11)

Ingen styrbar fysisk Safari/PWA finns i verktygsmiljön. Referens före ändring
finns i c1151af (teknisk bas), 9a7c166 (produktionsrigg) och 67762c4
(kontinuerlig syntetisk kamerareferens). Skannerändring: 2604376.
Jämför på samma iPhone/Android, OS, etikett, nätprofil och produktionsbuild
med minst 100 varma prov; redovisa kall behörighet separat. Kontrollera
upprepad skanning, kameraindikator/tracks vid stängning och appbyte, sena
behörighetssvar, manuell kod, ändrat saldo och bibehållna inmatade antal.
Mät CPU/termik/batteri eftersom tätare avläsning behöver fysisk validering.
Signering/rotation, appbyte och rapportkontroller från tidigare protokoll
kvarstår. Se performance-native-experience.md för exakt metod och JSON-data.


## Väntande fysiska kontroller efter 3B (2026-12-11)

Automatiska Chromium-prov ersätter inte dessa kontroller. Använd en separat
stagingmiljö med syntetiska data, inte produktionsinventeringar. En fysisk
styrbar Safari/iPhone- eller Android-session har inte funnits tillgänglig
för denna leverans; de bevarade git-referenserna och föredata ska användas
vid senare jämförelse.

- iPhone Safari och installerad PWA: tid från tryck till Sparar och fortsatt
  arbete på nästa plats efter bekräftat svar; kontrollera 40/10 och 2000/200.
- Stor plats med 500 rader och tom plats: rendering, tangentbord och att
  tidigare antal inklusive 0/tomt värde finns kvar vid förnyad verifiering.
- Förlorat PUT-svar efter servercommit: bara en mutation, operationskontroll
  ger sparnotis. Vid fortsatt offline ska resultatet förbli okänt och ingen
  ny PUT skickas automatiskt. Upprepa vid nätbyte, flygplansläge och appbyte.
- Två enheter på samma inventering: progress, omräkning och konflikt;
  äldre svar får inte återställa nyare data eller stänga en annan platsvy.
- Installerad äldre PWA/öppen äldre flik vid samordnad 3A/3B-release:
  legacy-kontraktet fungerar, osparad räkningsvy lämnas öppen, inga tvingade
  reloads. Behåll gamla JavaScript-chunks under uppgraderingen.
- HTTP på fysisk enhet: kamerans säkerhetsbegränsning ska ge begriplig
  manuell fallback. Räkningens operations-ID ska fungera även utan
  crypto.randomUUID; automatiskt test inaktiverar den funktionen, men
  verklig HTTP-/mobilverifiering återstår.
- Granskning/signering: ny full läsning före granskning och före avslut;
  ändrad räkning/saldoversion kräver ny granskning, beslut och signatur.
- Manuell full navigation, stängd flik eller OS-avslutad PWA kan tappa
  minnesbaserade utkast och korrelations-ID:n. Ingen beständig offlinekö
  införs i 3B. Kontrollera återupptagning och dokumentera denna gräns.

Dokumentera enhet/OS, Safari/Chrome/PWA, nät, antal prov, P50/P95 och
observerat utfall. Behåll före- och efterversioner åtskilda och blanda inte
fysiska tider med lokala HTTP-/tjänstemått eller syntetisk kamera.

## Etapp 4: separat HTTPS-miljö och bevarad referens (2026-12-14)

Referens före appändringar: taggen `perf-stage4-before` (1ddcfe1), appkontrakt 376573b.
Referensbuildens dokumenterade BUILD_ID var 3OlQUjYQ9D2D7duBl-g0l.
.next-e2e används för nya tester; git-taggen är den beständiga referensen.
Tidigare mätfiler ändras inte. För en annan dator: checka ut taggen i en separat
arbetskopia och bygg den där, med samma Node 22, fixtures och instrumenteringsval.

`scripts/mobile-test-app.ts` använder en egen tillfällig MongoDB-replika,
skapar samtliga index före start, seedar endast syntetiska testdata och genererar
riktiga QR-etiketter med testets origin. Ingen extern databas-URI accepteras.
Miljön har produktionsbuild, separat distDir .next-mobile, inga Sentry-uppgifter,
valbar instrumentering och en lokal TLS-proxy som bevarar API-huvuden. Den
binder till loopback som standard. Databasen försvinner när processen stoppas.
Detta är en lokal testmiljö, inte en staging- eller produktionsdeployment.

Förutsättning: ett PFX-testcertifikat vars SAN matchar telefonens lokala adress,
signerat av en test-CA som är betrodd på iPhone (även full tillit aktiverad).
Installera aldrig testets privata nyckel på telefonen. Lägg certifikat, lösenord
och genererade åtkomstfiler utanför git, exempelvis i en lokal certifikatkatalog. Playwright tömmer test-results vid start;
förvara därför PFX utanför den katalogen vid automatiska HTTPS-prov.
En förbiklickad TLS-varning räcker inte som verifierad kamera/PWA-miljö.

Kör under Node 22 i en separat PowerShell-session:

```powershell
$env:MOBILE_TEST_ORIGIN = 'https://storageviewr.test:3443'
$env:MOBILE_TEST_PFX = 'C:\local-test-certs\storageviewr.pfx'
$env:MOBILE_TEST_PFX_PASSWORD = '<lokalt certifikatlösenord>'
$env:MOBILE_TEST_BIND = '0.0.0.0' # bara på betrott test-LAN, begränsa brandväggen
$env:MOBILE_TEST_PERFORMANCE = '1' # annars 0; samma värde före/efter
node --import tsx scripts/mobile-test-app.ts
```

Låt telefonens DNS peka testnamnet mot datorns LAN-adress, eller använd privat
IP som finns i certifikatets SAN. Inga publika tunnlar eller produktionsdomäner.
Logga in med test-results/mobile/access.json. Skriv ut labels.pdf på annan skärm
eller papper. QR-länkarna måste öppna samma HTTPS-origin. För en redan identifierad .next-e2e-build: lägg till --existing-e2e-build;
kommandot skriver då inte över den. Flaggan garanterar inte att builden är
föreversionen: kontrollera alltid git-ref och BUILD_ID. För fysisk föreversion,
använd taggen i separat arbetskopia och kopiera enbart testriggen dit:
scripts/mobile-test-app.ts, scripts/seed-interaction-users.ts och
tests/fixtures/interaction-users.ts. Behåll appkoden på referenstaggen och
använd samma låsfil och Node 22. Kopiera inga .env-filer eller riktiga användardata.
Klientinstrumentering bestäms vid build och kan inte aktiveras i en gammal build
med en runtime-flagga. Ny fysisk förebuild ska därför byggas på referenstaggen.

Styrbar fysisk iPhone saknas i utvecklingsmiljön. Certifikattillit, LAN och
Safari/PWA-kontroller är väntande användarkontroller; automatiserad WebKit
räknas inte som fysisk iOS-acceptans. Ingen produktion ändras.

### Manuellt jämförelseprotokoll för Safari och installerad PWA

Kör samma sekvens separat på före-taggen och etapp 4. Fyll i modell, iOS/Safari-
version, git-ref/BUILD_ID, origin, instrumenteringsval, nätprofil, kall/varm och
orientering. Starta utan service-worker-cache från den andra versionen; använd
skilda testorigins och förhindra blandade chunks. Samma testnamn med port 3443
respektive 3444 fungerar med certifikatets SAN; kör miljöerna sekventiellt eftersom
Next-upstream använder port 3112. Behåll backend/index från 3B.

| Steg | Förväntat utfall | Safari före/efter | PWA före/efter |
| --- | --- | --- | --- |
| Ny och upprepad Skanna | Omedelbar respons; kamera/decoder startar parallellt; notera behörighet separat | Väntar | Väntar |
| QR, rätt/fel plats, manuell kod | Identifierad återkoppling före verifiering; ingen förtida räkning | Väntar | Väntar |
| Räkna 0, tomt och tidigare antal; skanna om | Utkast bevaras, ändrad version ger konflikt | Väntar | Väntar |
| Spara och fortsätt till nästa plats | Ett PUT; inget fullständigt GET i normalfallet; korrekt progress | Väntar | Väntar |
| Stäng skanner, lagerhälsa, Mer, konto och sheet | Rätt returpunkt, ingen kvarliggande fyrkantig ram eller scrollförflyttning | Väntar | Väntar |
| Finger, därefter tangentbord/mus på samma enhet | Ingen sticky hover; tydlig fokusram med Tab/Shift+Tab, Enter/Space och Escape | Väntar | Väntar |
| VoiceOver, rotor och aktivering | Logisk fokusordning, ingen tappad kontext, fält/returpunkt annonseras | Väntar | Väntar |
| Appbyte med/utan fält och kamera | Korrekta träffytor och kameracleanup; inga nya viewportförändringar i etapp 4 | Väntar | Väntar |
| Flygplansläge före/efter PUT | Okänt resultat visas; ingen automatisk ny mutation; återkontroll ger eget kvitto | Väntar | Väntar |
| Avsluta PWA-process efter skickat PUT, före känt svar | Servern kan ha sparat; minnesutkast/ID kan gå förlorade. Läs aktuellt läge utan automatisk omsändning | Väntar | Väntar |
| Rotation/signering/PDF | Signatur och exakta historiska värden oförändrade | Väntar | Väntar |

Prova flera olika giltiga QR-etiketter, avstånd, vinklar och ljusförhållanden.
Ett syntetiskt prov visade en QR-matris som den befintliga decodern läser i
1280-upplösning men missar efter nedskalning till 960; andra maskmönster för samma
text lästes. Algoritmen är oförändrad i etapp 4. Logga missade etiketter separat
och bedöm avläsningskvalitet fysiskt, inte enbart tiden för lyckade skanningar.

Vid OS-avslut: använd nätinspektion/testproxy för att hålla svaret efter servercommit,
avsluta PWA:n i appväxlaren, öppna igen och kontrollera serverhistorik från en annan
testenhet. Upprepa före commit och med avbruten anslutning. Skriv inte samma
räkning igen förrän utfallet har undersökts. Automatisk klientstängning testar
minnesgränsen men motsvarar inte iOS-processavslut eller kamerans OS-livscykel.

### Etapp 5 – kontroll efter processavslut och avbrott

Kör både Safari och installerad PWA med syntetiska data. Anteckna varje resultat
med version, enhet, nätprofil och tid. Alla fysiska prov nedan väntar.

1. Öppna en plats med förifyllt antal 5. Räkna om till 8 på en annan klient.
   Verifiera platsen igen. Ett orört värde ska bli 8. Ändra själv till 0 eller
   rensa fältet och skanna igen. Den egna ändringen ska stå kvar.
2. Växla till Kalkylatorn med tangentbordet öppet. Kontrollera fält, rullning
   och knappens synliga träffyta vid återgång. Upprepa med kamera och signering.
   Vid återgång från bakgrunden startar användaren själv kameran igen.
3. Bryt nätet under verifiering, efter skickat PUT och under kvittokontroll.
   Kontrollera att räkningen aldrig skickas om automatiskt. Gå till listan och
   tryck på **Kontrollera sparresultatet för [platskod]** när nätet är tillbaka.
   Kontrollera också en långsam anslutning med fördröjt svar och fördröjd svarskropp.
4. Avsluta processen efter PUT med nätverkssvaret kvarhållet. Logga in med samma
   användare och organisation. Kontrollera referensen från platslistan, en gång
   för sparad och en gång för avbruten operation. En annan användare eller
   organisation ska inte se referensen. Upprepa med lagring blockerad. Då kan
   klienten bara kontrollera resultatet medan vyn finns kvar. Inga antal eller
   signaturer återställs från enhetens lagring.
5. Håll tillbaka avslutssvaret och bryt sedan nätet. Upprepa med mottaget svar
   och bruten efterföljande GET. Kontrollera att okänt respektive bekräftat
   avslut framgår. **Kontrollera inventeringens status** ska bara göra en GET.
6. Installera en ny version över en gammal på samma testorigin. Prova gammal
   öppen flik, ny flik, avbrutet nät, manuell platskod om skannerns kod inte
   laddas, utloggning och organisationsbyte. Kontrollera att endast offlinesida
   och ikoner finns i appens Cache Storage och att inga saldon visas offline.
7. Prova små och tydliga QR-etiketter på olika avstånd. Notera missar, värme,
   batteriförbrukning, tid och bildflyt även vid längre avläsningar. Efter sju
   missar får nästa bild analyseras med upp till 1280 pixlar på längsta sidan.

Utkast kräver en separat integritets- och lagringsbedömning om de ska bevaras.

Automatisk HTTPS/WebKit-körning: sätt MOBILE_TEST_ORIGIN=https://127.0.0.1:3443,
MOBILE_TEST_PFX och MOBILE_TEST_PFX_PASSWORD (certifikatet utanför test-results),
kör sedan node node_modules/@playwright/test/cli.js test --config playwright.mobile-https.config.ts.
Denna loopback-körning använder ignoreHTTPSErrors för ett tillfälligt testcertifikat.
Det är ingen kontroll av certifikattillit på fysisk telefon. För telefonen gäller
betrodd CA, korrekt SAN och nätåtkomst enligt förberedelserna ovan.

### Förberett certifikat för telefonens testnamn

Windows-hjälparen scripts/prepare-mobile-certificate.ps1 skapar en kortlivad lokal
CA och ett servercertifikat för storageviewr.test utanför git i
%LOCALAPPDATA%/StorageViewr/mobile-test-certs. Den ändrar inte datorns betrodda
rötter och tar bort de tillfälliga signeringsnycklarna ur certifikatlagret efter
export. Befintliga åtkomstfiler skrivs inte över. Ny katalog kan väljas med
-CertificateDirectory. Denna hjälpare kräver Windows certifikatcmdlets.

```powershell
powershell -NoProfile -File scripts/prepare-mobile-certificate.ps1
$mobileAccess = Get-Content "$env:LOCALAPPDATA/StorageViewr/mobile-test-certs/access.json" -Raw | ConvertFrom-Json
$env:MOBILE_TEST_ORIGIN = $mobileAccess.origin
$env:MOBILE_TEST_PFX = $mobileAccess.pfx
$env:MOBILE_TEST_PFX_PASSWORD = $mobileAccess.password
$env:MOBILE_TEST_BIND = '0.0.0.0'
node --import tsx scripts/mobile-test-app.ts
```

Överför endast mobile-test-ca.cer till testtelefonen och aktivera certifikatets
fulla tillit i iOS. Peka storageviewr.test mot datorns LAN-adress i testnätets DNS.
Behåll PFX och access.json på datorn. Kontrollera origin och certifikattillit i
Safari innan PWA:n installeras. Ta bort test-CA:n från telefonen efter provet.
DNS, brandvägg och telefonens installation/tillit är fortfarande manuella
kontrollpunkter; den automatiserade loopback-körningen verifierar inte dessa.
