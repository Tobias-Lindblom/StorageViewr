# StorageViewr UI-system

## Aktuellt designsystem, 2026-12-07

Arbetsappen och autentiseringsvyerna använder dämpade mörkblå glasytor med teal
som primär accent. Samma uttryck gäller listor, detaljvyer, formulär och dialoger. Se [implementation och QA](glassmorphism-review.md) samt
`src/app/styles/workspace-theme.css` för gällande tokens och ytregler.
Lagerbakgrunden ska vara urskiljbar: behåll hyllornas detaljer och använd
CSS-nedtoning i stället för inbakad oskärpa. Toppbaren är transparent.
Datakort använder genomskinligt, lätt frostat glas med diskreta reflexer
och tunna ljusa kanter. Frostning hör till yttre kort, inte nästlade rader.
Kontrollerna i workspace-controls.css ger sökfält, filter, formulär och
knappar en gemensam mörk glasbotten, tunn kant och diskret reflex. Primära
knappar och valda filter använder teal med ljus text. Lägg glaset på sökfältets
yttre ram och undvik dubbla blur-lager i formulär. Bottennavigationen delar
kortens glasyta och har en genomskinlig teal-markering för aktuell sida.
I genomförda inventeringar använder värdesammanställningar samma yttre
glasyta som övriga kort. Inre värdeceller och utfällda produktresultat är
transparenta. Lagerplatser samlas i ett glaskort med tunna radavdelare.
Bottom sheets använder en sammanhängande glasyta med 16 px lokal frostning,
ljus kant och transparent rubrik- och knapprad. Bakomliggande sida tonas ned
försiktigt. Behåll opak fallback vid reducerad transparens.
Landingpage, pilot och utskrifter behåller sitt tidigare uttryck.
Översikten visar KPI-kort, lagerhälsa och Senaste händelser med dämpade
kanter, fristående statistikikoner och större händelsetext. Lagerhälsan
sammanfattas i en statusmening och visar avvikelser när de finns.
Aktiv mobilnavigation använder teal utan yttre glöd. Dagens fokus
och översiktens snabbknappar är borttagna. Produktlistan använder separata
glaskort med produktbild, SKU, lagerplats och en avdelad saldokolumn.
Uppladdade produktbilder fyller miniatyren med centrerad beskärning, utan
padding eller färgad kant. Helbildsvisningen visar hela fotot.
Produktdetaljen har samlat produktkort, tre värdekolumner i eget kort, ett
separat verifieringskort, lagerplatskort och samma händelsestil. Produktnamnet
och redigeringsknappen har reserverade ytor och lagerplatsrubriken saknar
antal. Lageråtgärder finns under Hantera. Lagerplatsöversikten visar separata
glaskort med verifieringsstatus, senaste räkning och faktisk lagerhälsa samt
filterchips för zon, status och lagerhälsa. Platsens detaljvy har separata
identitets-, värde- och verifieringskort, produktlista och händelser.
Lageråtgärderna finns under Hantera och borttagning i Redigera plats.
Trepunktsmenyn och QR-dialogen är borttagna. Produktlistans rubrik saknar antal.
Skannern har samma glasstil med separat kamerayta, felstatus, återförsök och
knapp för manuell platskod. Videobilden återges utan visuella filter.
Ny produkt och Redigera produkt använder tre separata glaskort med tydliga fält, ett eget bildkort och
en gemensam handlingsrad i det normala dokumentflödet, efter produktbilden.
Avbryt och Skapa/Spara ska inte vara sticky eller täcka formulärets innehåll.

Sidhuvuden byggs med PageHeading. Komponenten äger titel, beskrivning,
valfri primäråtgärd och tillbaka-länk. Alla arbetsvyer ska ha en kort,
beskrivande text under sidtiteln, inklusive Lager, Historik och Inventering. Titelns storlek, vikt, radavstånd och
bokstavsavstånd kommer från samma regler, även i dialoger och autentisering.
Detaljernas produktnamn, platskod och inventeringsnamn behåller sin egen
innehållshierarki under sidhuvudet.

Ange backHref och en beskrivande backLabel för detalj-, skapa-, redigera-
och undervyer. Knappen är 44 × 44 px och leder till överordnad route, så att
direktlänkar fungerar utan tidigare webbläsarhistorik. Avgränsad historik går
till produkten eller platsen; lageravgränsade lagerplatser går till lagerlistan.
Huvudvyerna använder den ordinarie navigationen.

Gemensamma regler för den fortsatta utvecklingen:

- Använd temats yt- och kanttokens. Vanliga kort ska ha diskreta reflexer,
  utan dekorativ glöd. Teal markerar handlingar och val; status har egna färger.
- Sidrubriker är normalt 28 px på mobil och 32 px på desktop. Hjälptexter
  och listornas metadata ska vara läsbara, med utrymme för radbrytning.
- Formulärfält har mörk bakgrund, tydlig kant och 11 px hörnradie.
  Primära knappar har en jämn tealton; sekundära handlingar är nedtonade.
- Lager, inventering, historik, rapporter och företagsinställningar använder
  samma ytor och avstånd. Undvik en extra färgad ruta runt varje ikon.
- Konto- och företagsdialoger, Mer-menyn, autentisering, 404 och offlinevyn
  följer samma färgsystem. Även PWA-ikoner och startbakgrund använder teal.

Beskrivningen nedan dokumenterar det tidigare systemet; dess lila arbetsappsfärger
och samlade KPI-block ersätts av det nya temalagret.

## Audit 2026-10-15

Genomgången visade att PWA-skalet, safe-area-hanteringen och den interna
scrollmodellen redan var stabila. De tydligaste bristerna var ett för litet
färgsystem, många hårdkodade gradienter, varierande radier och kontrollhöjder,
samt flera parallella varianter av listor, tomlägen och statusytor.

Redesignen använder därför ett semantiskt lager med tokens i `globals.css`: tre
yt-nivåer, subtil/normal/aktiv kant, primär/sekundär/dämpad text, tre
radier och en kontrollhöjd på 48 px. Äldre feature-klasser pekar mot samma
tokens så att visuella beslut inte behöver dupliceras i varje domän.

`globals.css` innehåller endast imports, tokens, grundelement och utskriftsregler.
Domänstilar ligger i `src/app/styles`: exempelvis `products.css`, `locations.css`,
`inventory.css`, `dashboard.css` och `scanner.css`. Gemensamma ytor och färgregler
ligger i `design-system.css`, `component-surfaces.css` och `semantic-colors.css`.
Nya domänregler ska läggas i rätt modul och imports ska behålla ordningen där
semantiska overrides kommer sist.

Lila är reserverat för primära handlingar, aktiv navigation och vald status.
Grönt, gult och rött används för semantisk återkoppling. Långa listor använder
sammanhållna ytor och separators, medan dashboardens KPI:er samlas i ett
gemensamt block. Glow och dekorativa gradienter hålls borta från vanliga kort.

StorageViewr utgår från de kompakta mobilvyerna: mörk bakgrund, diskreta
lila ytor, tunna kanter och tydliga lila primäråtgärder. Desktop använder
samma komponenter med mer utrymme, inte ett separat formspråk.

## Gemensamma byggstenar

- Typsnittet laddas en gång i appens root via `src/app/fonts.ts`.
  Sidor, formulär, dropdown-menyer och portaler ärver samma Roboto.
- Färgerna i `@theme` i `globals.css` är gemensamma. Lila används för
  navigation och åtgärder, grönt för verifiering/inleverans, rött för fel
  och fel, gult för varningar, cyan för saldon.
- `PageHeading` använder 22 px på mobil och 28 px på desktop.
  Formulärsektioner använder `form-section-heading` på 14 px.
- `button`, `button-secondary` och vanliga formulärfält har minst
  44 px höjd och 8 px hörnradie. Textfält använder 16 px för läsbarhet
  och iOS-fokus. Befintliga kompakta liståtgärder behåller sina mått.
- `form-card` och `panel` använder 10 px hörnradie, tunna kanter och
  16–20 px inre avstånd. `editor-form` och `form-actions` håller
  avstånden mellan sektioner och knapprader konsekventa.
- `choice-chip` visar valt läge via `aria-pressed` eller `aria-checked`.
  Både lagerhändelser och CSV-import använder samma visuella val.
- `notice`, `notice-success`, `notice-warning` och `error` ger
  gemensamma meddelandestilar. Status ska även framgå i text.
- `BottomSheet` äger rubrik, handtag, innehållsyta och eventuell footer.
  Använd dess gemensamma avstånd i stället för separata panelramar.
  Mer och skannern behåller sina specialiserade innehållsvyer.

## Layout och funktion

Root-dokumentet är låst; appens main och panelernas innehåll sköter scroll.
Safe-area, fokusmarkering, modal fokusfälla, draghandtag, tangentbordsstöd
och reducerad rörelse ska bevaras vid framtida stiländringar.
QR-etiketternas vita utskriftsyta är avsiktlig.

Genomgången 2026-10-15 omfattar huvudvyer, skapa/redigera, import,
inställningar, inventeringsräkning, filter, lagerhändelser, navigation,
inloggning/registrering, fel- och offlinevyer. Affärsregler och API:er
har inte ändrats. Installerad iPhone-PWA behöver fortfarande kontrolleras
på fysisk enhet; Chrome-emulering verifierar inte native iOS-beteende.

## Styckvärde och lagervärde

Produkter kan ha ett valfritt styckvärde i SEK, angivet i Ny produkt eller
Redigera produkt. Fältet accepterar komma eller punkt och högst fyra decimaler,
till exempel 0,8451 kr. Tomt fält betyder att värdet saknas; noll är ett
uttryckligt värde.

Produktsidans saldokort visar styckvärde och totalt lagervärde för samma
lagerplatser som ingår i totalt saldo. Totalen beräknas från aktuellt
styckvärde × aktuellt antal och uppdateras efter lagerhändelser. Styckvärdets
fyra decimaler används i hela beräkningen och totalsumman avrundas därefter
till två decimaler. Det är ett aktuellt beräknat värde, inte historisk
inköpsvärdering.

Databas/API använder det valfria fältet unitValue som en normaliserad
decimalsträng med fyra decimaler eller null. Befintliga värden i det tidigare
fältet unitValueOre läses med oförändrat belopp och flyttas när styckvärdet
redigeras. Utelämnat fält i äldre uppdateringsanrop bevarar ett redan angivet
värde; null tar bort det. Beräkningen använder heltal/BigInt i enheter om
1/10 000 krona för att undvika flyttalsfel.
