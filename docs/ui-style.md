# StorageViewr UI-system

## Aktuellt designsystem, 2026-12-09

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
Kontomenyn uppe till höger delar panelernas glasyta och frostning. Menyrader
är transparenta med diskret markering vid hovring och tangentbordsfokus.
Profilknappen markerar öppet läge med teal-kant och uppåtriktad pil.
Rapporter och dokument har en kompakt sammanfattning överst, separata
rapportrader och samlade dokumentlänkar. Arkivet visar genomförda
inventeringar med PDF-export. Använd verkliga totalsiffror och markera
avvikelser med dämpad röd ton när det finns öppna ärenden.
Landingpage, pilot och utskrifter behåller sitt tidigare uttryck.
Översikten har kompaktare KPI-kort, en mindre hälsoring vid full verifiering
och händelser på två rader med datum till höger. Produktplacering används
för en produkt på en lagerplats och förklaras i hälsopanelen. Hälsningen
följer svensk tid vid sidvisning och beskrivningen anger lageromfattningen.
Översikten visar KPI-kort, lagerhälsa och Senaste händelser med dämpade
kanter, fristående statistikikoner och större händelsetext. Lagerhälsan
sammanfattas i en statusmening och visar avvikelser när de finns.
Aktiv mobilnavigation använder teal utan yttre glöd. Dagens fokus
och översiktens snabbknappar är borttagna. Produktlistan använder separata
glaskort med produktbild, SKU, lagerplats och en avdelad saldokolumn.
Produktöversikten visar titel och Ny produkt på samma rad med beskrivningen
under. Sökning och filter delar en sticky glasyta inne i appens innehållsscroll.
Toolbarens kontroller har ingen egen frostning. Rensa sökning och filter visas
vid aktiva urval. Produktrader är cirka 84 px med 64 px bilder (56 px breda på
smala mobiler), två rader för namn och dämpad SKU/plats. Saldon är högerställda
med enheten under och nollsaldo markeras med texten Slut. Lågt saldo kräver en
verklig produktgräns och visas inte utifrån en påhittad standardnivå.
Uppladdade produktbilder fyller miniatyren med centrerad beskärning, utan
padding eller färgad kant. Helbildsvisningen visar hela fotot.
Produktdetaljens kort har 12 px mellanrum, en något mindre produktbild och
44 × 44 px redigeringsknapp med reserverat utrymme. Produktkortet visar
aktivstatus utan upprepat lagerplatsantal. Värdena har samma textstorlek och
baslinje; totalvärdets kolumn får något mer utrymme. Verifieringskortet visar
kort datum och verifierat antal; full tid finns i datumets title och i panelen.
Händelser använder översiktens två rader med datum till höger och hela
beskrivningen i länkens tillgängliga namn.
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
Ny produkt börjar med ett kompakt kort för de två obligatoriska fälten:
namn och artikelnummer. Streckkod, styckvärde och beskrivning samlas i Valfria
uppgifter. Bildvalet behåller ett eget kort. Vid Skapa produkt förklaras att
lagerplats och saldo läggs till på produktsidan efter skapande; texten är även
knappens tillgängliga beskrivning. Redigeringssidan behåller sin befintliga
gruppering och sina förifyllda värden.
Ny produkt och Redigera produkt använder tre separata glaskort med tydliga fält, ett eget bildkort och
en gemensam handlingsrad i det normala dokumentflödet, efter produktbilden.
Avbryt och Skapa/Spara ska inte vara sticky eller täcka formulärets innehåll.
Formulärkorten använder samma 16 px hörn och 12 px avstånd som produktdetaljen.
Sektionsrubrikerna är kompaktare; inmatningsfält behåller 16 px text. Bildkortet
visar en kantfyllande förhandsvisning, Ta foto och Byt/Välj bild. Borttagning
markeras diskret i rött och går att ångra före sparande. Undvik upprepade
bildrubriker och nästlade paneler. Spara/avbryt är 48 px höga och ligger efter
hela formuläret; på desktop är raden vänsterställd under fälten.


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

## Interaktioner och fokus – etapp 4 (2026-12-14)

Gemensamma tillstånd finns i workspace-interactions.css. Tokens: interaction-hover,
interaction-pressed, interaction-focus, interaction-focus-offset, interaction-duration
(120 ms), interaction-easing, interaction-radius, interaction-disabled-opacity och
interaction-loading-opacity. Aktiv navigation och valda filter behåller sina
befintliga regler; de uttrycker beständiga val. :active ger omedelbar tryckrespons.
Bara nav-/profilknappar skalas till 0,98, aldrig fält, rader eller sparformulär.
Reducerad rörelse tar bort denna skalning och interaktionsövergångarna. Ingen
animation får fördröja kamera, anrop eller navigering. Blur animeras inte.

Använd semantiska knappar/länkar och :focus-visible. Fält behåller :focus och
:focus-within samt synlig fokusindikator även efter touch. Arbetsappen installerar
en liten DOM-baserad hjälpare (workspace-focus.ts), utan React-state eller
lyssnare per listpost. Ett fingertryck stänger av hoverregler via data-touch-input;
mus/penna aktiverar dem igen. Mediafrågan kräver samtidigt hover och fine pointer.
Det behövs på hybridenheter där en mus kan vara primär pekare under fingertryck.
Ingen permanent klassificering eller skärmbredd används för input-modality.

WebKit över HTTPS reproducerade :focus-visible efter programmatisk återställning
till en pekaraktiverad knapp. Hjälparen märker bara den specifika återställda
knappen/länken med data-pointer-focus, aldrig formulärfält. Markeringen rensas
före tangenttryck, virtuell aktivering utan pekarhändelse och när fokus lämnar
kontrollen. Tangentbord och hjälpmedel använder fortfarande native fokusheuristik.
Ingen global outline:none eller blur efter klick. Verifiera VoiceOver fysiskt.

BottomSheet öppnar native dialog och fokuserar rubriken utan scroll. På Safari
etableras pekarens öppningsknapp före showModal, eftersom touch inte alltid
fokuserar knappar. Native close äger återställningen. useLayoutEffect stänger
före DOM-borttagning; inga efterföljande requestAnimationFrame-fokus får ligga i
anropande komponenter. Fokusfällan hanterar även Shift+Tab från rubriken.
Lightbox och signaturdialog delar livscykeln. Kontomenyn är en disclosure och
återställer fokus synkront vid Escape; klick utanför behåller sitt nya mål.
Vid byte från kontomeny till inställningar etableras profilknappen som returpunkt.
En redan öppnad senare dialog skyddas mot fokus från den som stängs.

Använd focusWithoutScroll för nödvändiga manuella fokuseringar utanför modalens
native återställning. Lägg inte till privata blur-/focus-timers i nya komponenter.
Vanlig sidnavigation och dess annonsering hanteras av Next. Överstyr inte
ruttfokus med en gammal öppningsknapp efter navigering.

När platsverifiering ersätter skannerns manuella fält fokuserar CountPlace sin
produktrubrik lokalt i useLayoutEffect. Det håller fokus inne i samma dialog och
lägger inte state eller effekter på inventeringslistan. En bokmärkt skanner saknar
öppningsknapp; vid stängning används därför den redan synliga Skanna-knappen
synkront som reservpunkt, utan väntande fokus över ruttbytet.

För dashboardens bokmärkta ?scan=1-panel tas frågan bort med Nexts stödda
window.history.replaceState. Det undviker en ny servernavigation som annars kan
ersätta returknappen efter stängning, särskilt vid reducerad rörelse.

preventScroll används vid öppning/retur, inte vid tangentbordets Tab-omslag.
Tab/Shift+Tab måste kunna rulla panelens egen innehållsyta så att den fokuserade
kontrollen blir synlig i ett långt formulär. Dokumentet förblir scrollåst.
