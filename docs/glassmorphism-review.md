# Glassmorphism – implementation och granskning

Designarbete 2026-11-16–2026-12-09.

## Ny produkt med tydligare första steg, 2026-12-09

Ny produkt börjar med namn och artikelnummer i ett eget kompakt kort.
Streckkod har flyttats till Valfria uppgifter, tillsammans med styckvärde och
beskrivning. Dessa kan lämnas tomma. Produktbilden behåller sitt separata
kort med samma glasyta och bildval som redigeringssidan. Alla fält är synliga.

Vid Skapa produkt förklaras att lagerplats och saldo läggs till på produktsidan
efter skapande. Informationen är kopplad till knappen med aria-describedby.
Knappen visar Skapar… under anropet. Redigeringsläget behåller sin tidigare
gruppering. Befintliga fältdefinitioner återanvänds utan ändrade API-regler.

Typkontroll och riktad ESLint passerar. Båda arbetsvytesterna passerar med
Axe, 320–430 px, skapande med bild och valfria uppgifter samt skapande med
bara namn och artikelnummer. Det senare får 0 i saldo, inget angivet
styckvärde och inga lagerplatser. Även bildhantering, avbryt och sparande i
redigeringsläget passerar. Mobil och desktop är visuellt granskade;
förhandsbilderna visar isolerad testdata.

[Ny produkt på mobil](screenshots/glassmorphism/mobile-product-new.png) ·
[Bildval och skapa på mobil](screenshots/glassmorphism/mobile-product-new-actions.png) ·
[Ny produkt på desktop](screenshots/glassmorphism/desktop-product-new.png).

## Produktformulär i samma glasstil, 2026-12-09

Redigera produkt har kompaktare sektionsrubriker, jämna fältavstånd och
samma 16 px kort som produktdetaljen. Ny produkt delar formuläret och får
samma utförande. Inmatningsfält behåller 16 px text, statusens klickyta är
minst 44 px och spara/avbryt minst 48 px.

Bildkortets extra inre panel och upprepade texter om vald bild har tagits bort.
Fotot fyller förhandsvisningen med centrerad beskärning. Ta foto och Byt bild
ligger samlat; när bild saknas heter valet Välj bild. Ta bort bild har en
dämpad röd text och Ångra ändring återställer den befintliga bilden.
Spara/avbryt följer efter formuläret utan sticky-position eller egen panel.
På desktop ligger knappraden vänsterställd under fälten.

Typkontroll och riktad ESLint passerar. Båda arbetsvytesterna passerar med
Axe, bildbyte från fil, borttagning och ångra, avbryt utan att spara, sparande
av produkt samt styckvärdets validering. Knapposition och bildens fyllnad
kontrolleras även vid 320, 360 och 430 px. Mobil, desktop och Ny produkt är
visuellt granskade. Förhandsbilder använder isolerad testdata.

[Redigering på mobil](screenshots/glassmorphism/mobile-product-edit.png) ·
[Bild och knapprad på mobil](screenshots/glassmorphism/mobile-product-edit-photo-actions.png) ·
[Redigering på desktop](screenshots/glassmorphism/desktop-product-edit.png).

## Kompaktare produktdetalj, 2026-12-09

Produktdetaljen fortsätter produktlistans glasstil med kompaktare produktkort,
88 × 96 px bild på mobil, 44 × 44 px redigeringsknapp och 12 px mellan korten.
Namn och redigeringsknapp har separata ytor. Aktivstatus behålls medan
lagerplatsantalet i produktkortet tas bort. Bilderna fyller sin yta och går
fortfarande att öppna i helbild.

Saldo, styckvärde och totalvärde ligger i eget kort med gemensam textstorlek
och baslinje. Totalvärdet har något bredare kolumn. Saknade värden får en
lugnare textstil. Verifieringen ligger kvar i separat kort, med kort datum,
verifierat antal och lagerhälsa. Full tid visas i datumets title, knappens
tillgängliga namn och den befintliga verifieringspanelen.

Lagerplatsraderna är kompaktare och händelser delar nu översiktens två rader
med datum till höger. Full händelsebeskrivning finns kvar i länkens tillgängliga
namn. Inga beräkningar eller regler för lagerhändelser har ändrats.

Typkontroll och riktad ESLint passerar. Båda arbetsvytesterna passerar med
Axe, 44 px redigeringsknapp, separat verifieringskort, korrekt visning av helt
och delvis verifierat saldo, bildvisning, fokusåterställning och lageråtgärder.
Namn och belopp kontrolleras utan överlapp eller klippning vid 320, 360 och
430 px. Händelsernas kompakta radhöjd verifieras. Mobil och desktop är visuellt
granskade; bilderna visar isolerad testdata.

[Verifierad produkt på mobil](screenshots/glassmorphism/mobile-product-detail-verified.png) ·
[Produktdetalj vid 320 px](screenshots/glassmorphism/mobile-product-detail-320.png) ·
[Produktdetalj på desktop](screenshots/glassmorphism/desktop-product-detail.png).

## Kompaktare produktöversikt, 2026-12-09

Titel och Ny produkt ligger på samma rad medan sidbeskrivningen behåller
hela bredden. Sökning och filter delar en sticky glasyta i appens verkliga
innehållsscroll, med en enda frostning. Aktiva sökningar eller filter kan
återställas tillsammans. Filterpanelen behåller sina befintliga val.

Produktraderna har cirka 84 px höjd, jämna avstånd och 64 px produktbilder
med täckande beskärning. På smala mobiler är bilderna 56 px breda. Namnet får
två rader, SKU och plats är dämpade och saldon står i en gemensam högerställd
kolumn med enheten under. Nollsaldo visar Slut i text. Produktregistret har
ingen miniminivå för lågt saldo, så någon sådan markering har inte lagts till.

Typkontroll och riktad ESLint passerar. Båda arbetsvytesterna passerar med
Axe-kontroll, sökning med bibehållet saldofilter, återställning, filterpanelens
fokus och sticky-läge i innehållsscrollen. Radmått och stora saldon kontrolleras;
mobil, desktop samt 320, 360 och 430 px är visuellt granskade.
Förhandsbilderna visar isolerad testdata.

[Produktlista på mobil](screenshots/glassmorphism/mobile-products.png) ·
[Produktlista vid 320 px](screenshots/glassmorphism/mobile-products-320.png) ·
[Vid scrollning](screenshots/glassmorphism/mobile-products-scrolled.png) ·
[Produktlista på desktop](screenshots/glassmorphism/desktop-products.png).

## Kompaktare översikt, 2026-12-09

Översiktens statistikkort har 80 px minsta höjd på mobil och 92 px på desktop,
med samma glasstil och stora värden. Registrerat antal heter nu Totalt antal
i lager. Hälsokortet blir kompakt med 76 px ring när samtliga produktplaceringar
är verifierade och inga öppna avvikelser finns. Övriga lägen behåller större
ring, förklarande status och relevanta avvikelsemått.

Lagerhälsan benämner kombinationen produkt/lagerplats som produktplacering.
Detaljpanelen förklarar varför fler produktplaceringar än fysiska lagerplatser
kan förekomma. Händelserna använder två rader med datum till höger och
beskrivning som kortas visuellt. Länkens tillgängliga namn innehåller fortfarande
hela beskrivningen och datumet.

Hälsningen beräknas vid sidvisning enligt Europe/Stockholm, med separata
hälsningar för morgon, förmiddag, eftermiddag och kväll samt Hej under natten.
Ett lager visas med namn i sidbeskrivningen; vid flera lager framgår att
översikten gäller alla. Det påverkar inte beräkningarnas omfattning.

Typkontroll och riktad ESLint passerar. Samtliga 13 grundtester passerar,
inklusive hälsningens tidsgränser i vinter- och sommartid.

Båda arbetsvytesterna passerar efter ändringen. De kontrollerar bland annat
kompakt 100 %-läge jämfört med uppmärksamhetsläge, händelsernas höjd,
lageromfattning och förklaringen i detaljpanelen. Mobil, desktop och 320 px
är visuellt granskade, med Axe och reducerad transparens i browserkontrollen.
Förhandsbilder använder isolerad testdata.

[Full verifiering på mobil](screenshots/glassmorphism/mobile-dashboard-healthy.png) ·
[Behöver uppmärksamhet på mobil](screenshots/glassmorphism/mobile-dashboard.png) ·
[Översikt på desktop](screenshots/glassmorphism/desktop-dashboard.png).

## Rapporter och dokument, 2026-12-09

Rapportsidan följer referensens upplägg med sammanfattning, kompakta
rapportrader och en samlad dokumentdel. Samma genomskinliga glasytor,
tunna kanter och teal-knappar som övriga arbetsappen används. Desktop visar
rapporter och dokument i två kolumner; på mobil följer de efter varandra.

Sammanfattningen visar verkligt lagervärde, totalantal genomförda inventeringar
och öppna avvikelser. För lagerpersonal ersätts avvikelsemåttet med produkter
i lagerurvalet. Totalantalet beräknas före paginering. Lagervärde förtydligar
vad lagerurvalet styr, medan inventeringar och avvikelser gäller alla lager.

Lagervärde, inventering, avvikelser och lagerhälsa behåller sina rapportflöden.
Öppna avvikelser får en dämpad röd markering. Dokumentdelen länkar till
företagsuppgifter, rapportarkiv och utskrivbara QR-etiketter. Arkivet visar
genomförda inventeringar med detaljlänk, PDF-export och sidindelning.

Typkontroll och riktad ESLint passerar. Samtliga 30 inventeringstester
passerar, inklusive totalantal över flera arkivsidor. Båda arbetsvytesterna
passerar med Axe, riktig PDF-nedladdning, lagerurval, QR-länk och navigering
till arkivet. Mobil, desktop och 320 px är visuellt granskade.

[Rapportsida på mobil](screenshots/glassmorphism/mobile-reports.png) ·
[Dokument på mobil](screenshots/glassmorphism/mobile-reports-documents.png) ·
[Rapportsida på desktop](screenshots/glassmorphism/desktop-reports.png).

## Skannerns öppningsövergång, 2026-12-09

Laddningstexten för skannerpanelen låg tidigare direkt i bottennavigationens
rutnät. Vid första öppningen kunde dockan därför växa från 70 till 142 px
och flytta sidinnehållet innan panelen öppnades. Panelens UI importeras nu
direkt av ScannerButton. QR-avkodaren laddas fortfarande vid behov inuti
QrScanner. Kompatibilitetsvägen /scanner har ingen synlig laddningstext i
sidans innehåll och behåller sin klientrenderade panel.

Regressionstestet scanner-transition.spec.ts återskapade höjdhoppet före
korrigeringen. Efter korrigeringen passerar båda mobilfallen: normal och
reducerad rörelse, med nedladdningen av kod aktivt fördröjd. Testet kontrollerar
oförändrad navigationsgeometri, öppen panel under laddning, bibehållen URL,
stängning och återställt fokus, återöppning, manuell platskod samt /scanner.
Kameraåtkomst simuleras nekad. Riktad ESLint och projektets typkontroll är godkända.

## Kontomenyn uppe till höger, 2026-12-09

Kontomenyn använder samma mörka, genomskinliga glasyta och 16 px frostning
som bottom sheets. Tunn ljus kant, diskret reflex och skugga avgränsar menyn
från innehållet bakom. Menyraderna har transparent grundyta och en diskret
ljus markering vid hovring eller tangentbordsfokus. Logga ut behåller sin
röda färg. Avdelare, konto- och företagsuppgifter följer arbetsappens typografi.

Profilknappen delar kortens glasstil, markerar öppet läge med teal-kant och
vänder pilen uppåt. Reducerad transparens ger en opak meny utan frostning.

Verifiering 2026-12-09: båda arbetsvytesterna passerar (mobil och desktop).
Kontomenyn är visuellt granskad, Axe kontrollerar den öppna menyn och
konto- samt företagsinställningar öppnas och stängs via menyn.
Förhandsbilderna använder isolerad testdata.

[Kontomeny på mobil](screenshots/glassmorphism/mobile-account-menu.png) ·
[Kontomeny på desktop](screenshots/glassmorphism/desktop-account-menu.png).

## Genomförd inventering, 2026-12-07

Sammanställningen av inkommande varuvärde och sammanställningen efter en
första inventering använder nu samma glasyta och frostning som övriga
arbetskort. Inre värdeceller är transparenta med tunna avdelare. Rubriker,
etiketter och värden följer arbetsappens typografi.

Lagerplatserna delar en yttre glasyta. De tidigare opaka bakgrunderna på
enskilda details-element är borttagna, även för utfällda räknade produkter.
Postlistan för inkommande värden följer kontrollernas glasstil. Antal och
sparade värden visas som tidigare.

Verifiering: båda arbetsvytesterna passerar (mobil och desktop, 26 vyer och
befintliga lagerflöden). Den genomförda inventeringen granskas nu även med
två sparade inkommande poster och utfällda räknade produkter. Produktnamn,
postbelopp och räknade saldon kontrolleras tillsammans med Axe. Bredden
320 px saknar horisontell överströmning. Riktad ESLint är godkänd.

[Inkommande värden på mobil](screenshots/glassmorphism/mobile-inventory-completed-values.png) ·
[Räknade produkter på mobil](screenshots/glassmorphism/mobile-inventory-completed-counts.png).

## Bottom sheets, 2026-12-07

Alla gemensamma bottom sheets använder en sammanhängande mörk glasyta med
16 px lokal frostning, diskret reflex och tunn ljus kant. Sidan bakom tonas
ned till 38 % i stället för 78 %. Rubrik och knapprad är transparenta inom
panelen och har tunna avdelare. Formulärfält, knappar och platskodens
förhandsvisning följer samma kontrollstil som resten av arbetsappen.

Panelernas scroll, safe area, fokusfälla och stängning med Escape eller
svepning behålls. Reducerad transparens och webbläsare utan backdrop-filter
får en opak yta utan frostning.

Verifiering 2026-12-07: båda arbetsvytesterna passerar (mobil och desktop,
26 vyer samt dialoger, Axe-kontroller, lagerflöden och utskrifter). Reducerad
transparens kontrolleras även med öppen panel. Riktad ESLint är godkänd.
127 granskningsbilder är uppdaterade från körningen. Lagerplatsens editor
har dessutom granskats separat på båda skärmstorlekarna: transparent rubrik,
16 px frostning och ingen horisontell överströmning.

[Panel på mobil](screenshots/glassmorphism/mobile-location-editor-sheet.png) ·
[Panel på desktop](screenshots/glassmorphism/desktop-location-editor-sheet.png).

## Synlig lagerbakgrund, 2026-12-03

Den inbakade oskärpan är borttagen från bakgrundsbilden. WebP-versionen
behåller originalets detaljer och färger; ett enda mörkt övertoningslager
ersätter de tre tidigare lagren. Nedtoningen är starkast bakom sidhuvudet
och lättare längre ned, så att hyllor och lagergång går att urskilja.
På mobil ligger bildutsnittet något åt vänster för att visa hyllorna.
Toppbaren är transparent utan kant, skugga eller frostat lager. Korten
använder en gemensam genomskinlig glasyta med diskret ljusreflex, tunn kant
och lokal frostning (10 px) bakom innehållet. Lagerbilden förblir skarp mellan
korten. Samma tokens används i detaljvyer, formulär, rapporter och medlemsvyer.
Sökfält, formulärfält, filter och knappar delar glaskontroller med en mörk genomskinlig ton för läsbarhet. Primära handlingar och valda filter använder teal med ljus text.

Bottennavigationen använder samma glasyta och frostning som korten, med
ljus kant och diskret reflex. Aktiv destination har en genomskinlig teal-yta;
ikoner och text följer samma färg. Klickytor och utrymme för telefonens safe area behålls.

Själva bilden är fortsatt en fast bakgrund utan oskärpa. Frostningen
beräknas lokalt för de yttre kortytorna; nästlade formulärkort undviker
ytterligare glaslager. Reducerad transparens och utskriftsläget behåller sina fallbacks.
En ny bildversion i CSS-adressen gör att den tidigare suddiga filen inte
återanvänds från webbläsarens cache.

Kontrollerna samlas i workspace-controls.css och omfattar även portalernas
formulär, rapportknappar och medlemsadministration. Fokusmarkering, felstatus,
nativa valmenyer och reducerad transparens behåller tydliga tillstånd.

Produktminiatyrer fyller hela bildytan med centrerad beskärning, utan padding
eller färgad kant. Samma beteende gäller listor, detaljer, lagerplatsens
produktlista och formulärets förhandsvisning. Helbildsvisningen behåller hela fotot.

## Enhetliga sidhuvuden och tillbaka-navigation, 2026-12-03

Arbetsvyerna använder nu samma PageHeading för sidtitel, beskrivning,
handling och valfri tillbaka-knapp. Rubriken har 28 px på mobil och 32 px på
desktop, vikt 700, radhöjd 1,2 och bokstavsavstånd −0,025 em. Dialogtitlar,
autentisering och reservsidor följer samma typografi.

Tillbaka-knappen har en klickyta på 44 × 44 px, tydligt tillgängligt namn
och fast länk till rätt överordnad vy. Det omfattar formulär, produkt- och
platsdetaljer, inventering, medlemsinställningar, konto, företag, QR-etiketter
och avgränsad historik. Listor som öppnas för ett bestämt lager får en länk
till lagerlistan. Huvudvyerna behåller den ordinarie navigationen.

Browserkontrollen jämför titelstilen i samtliga 26 arbetsvyer, kontrollerar
förväntade tillbaka-länkar och klickar igenom medlemsinställningar,
produktformulär, produkt-/platshistorik samt lageravgränsade lagerplatser
från direktöppnade adresser. Smala skärmbredder granskas som tidigare.
Samtliga 26 vyer kontrolleras även för beskrivning under titeln. Lint,
typkontroll och båda arbetsvytesterna är godkända efter kompletteringen.

Produktformulärens knapprad ligger nu i normalt dokumentflöde efter
produktbilden. Sticky-positioneringen och den flytande panelytan är borttagna;
Avbryt och Skapa/Spara följer formulärets scroll. Knappraden ingår även i den efterföljande browserkontrollen.

## Gemensamt uttryck i hela arbetsappen, 2026-12-03

Den lugnare översiktsstilen används nu också i produkter, lagerplatser, lager,
inventering, historik, rapporter, konto och företagsinställningar. Gemensamma
yt- och kanttokens ersätter kraftiga reflexer och glöd. Sökfält och formulär
behåller tydliga kanter, primärknappar har en jämn tealton och valda flikar
använder en mörkare accent. Sidrubriker, listtexter och hjälptexter har
samordnats; lagerplatsernas metadata får två rader på smala skärmar.

Produkt- och platsdetaljernas händelser använder samma läsbara radlayout som
översikten. Rapporter och medlemsvyer har större metadata och färre nästlade
rutor. Inventeringsdetaljen visar appens vanliga header och navigation, med
en separat tillbaka-knapp som har en tillgänglig etikett.

Skannern, Mer-menyn, profilmenyn och konto- och företagsdialogerna följer
samma ton. Inloggning och registrering har lugnare ytor. 404-, fel- och
offlinevyer samt appikoner och PWA-startbakgrund använder samma färgskala.
Offlinecachens version har höjts för att den nya reservsidan ska hämtas.

Den gemensamma browserkontrollen sparar nu bilder av samtliga 26 arbetsvyer.
Ytterligare kontroller omfattar konto- och företagsdialogerna, profil- och
Mer-menyn, registrering, 404 och offline. Sjutton kompletterande list-,
formulär- och inställningsvyer kontrolleras även vid 320 px, inklusive den
interna scrollregionens bredd. Produkt- och platsvyerna behåller sina
befintliga kontroller vid 320, 360 och 430 px.

Lint och typkontroll är godkända. Den kombinerade browserkörningen gav
**8 godkända och 2 avsiktligt överhoppade desktopfall**. Den omfattar Axe,
navigation, PWA-återställning och signering vid rotation samt arbetsflöden
för produkter, lagerplatser, inventering och utskrift. Det är Chromium-
emulering; fysisk mobil-QA återstår enligt det befintliga protokollet.
Efter de sista justeringarna av sidrubriker och tillbaka-knappen passerade
även båda arbetsvytesterna igen (2 av 2).

Äldre avsnitt nedan beskriver tidigare steg i designarbetet. Detta avsnitt
anger det aktuella uttrycket.

## Lugnare översikt, 2026-12-03

Översikten använder nu dämpade kanter och svaga reflexer, fristående
statistikikoner och mer utrymme för siffror och lagervärde. Lagerhälsan har
en tunnare ring och en sammanhängande statusmening. Upprepad verifieringssiffra
och nollrader är borttagna; avvikelser och gamla kontroller visas när antalet
är positivt. Detaljdialogen behåller den fullständiga informationen.
Den dekorativa diagonalen är borttagen.

Händelsernas rubriker och beskrivningar har större text, datum på en egen rad
och diskreta avdelare. Se historik och Se detaljer är visuellt enkla länkar.
Den aktiva mobila navigationsfliken har en stilla tealmarkering utan yttre glöd.
Samma radlayout används nu även i produkt- och platsdetaljernas händelselistor.

Granskningsbild med verifierat lager: [mobil](screenshots/glassmorphism/mobile-dashboard-healthy.png)
och [desktop](screenshots/glassmorphism/desktop-dashboard-healthy.png).
Smalskärmskontroll: [320 px](screenshots/glassmorphism/mobile-dashboard-320.png).

Typkontroll och riktad ESLint är godkända. Båda arbetsvytesterna passerar
efter förfiningen, inklusive tillgänglighet, 100 % respektive delvis verifierat
lager, detaljdialog och befintliga lagerflöden. Mobilens huvudbild visar
det verifierade läget från sidans början.

## Ny produkt och redigering, 2026-12-03

Produktformuläret använder nu tre separata glaskort: produktuppgifter,
värde och beskrivning samt produktbild. Kortens rubriker har samma
tealmarkerade ikoner som detaljvyerna. Fälten har mörka bakgrunder, tydliga
kanter och måttligt rundade hörn. Obligatoriska och valfria uppgifter samt
hjälptexter är tydligare åtskilda. Skapa/Spara och Avbryt ligger i en egen
handlingsrad som följer formulärets scroll.

Mobilen visar korten i en kolumn. På desktop ligger produktbilden vid sidan
av övriga fält. Ny produkt och Redigera produkt delar samma formulär och
rubrikstil. Behörigheter, fältnamn, validering, fyra decimaler i styckvärdet,
bildhantering och sparflöden använder befintlig logik.

Browserkontrollen granskar även formuläret vid 320 px och skapar en produkt
via formuläret, kontrollerar att alla textuppgifter och exakt styckvärde
sparas samt redigerar produkten. Den provar också felmeddelandet för ett
styckvärde med för många decimaler utan att ifyllda uppgifter försvinner.

Lint och typkontroll är godkända. Den riktade webbläsarkörningen den
3 december passerar på både desktop och mobil (2 av 2). Den omfattar också
lagerplatsernas uppdaterade vyer, skannern och inventeringsflödet.

## Skanna efter referens, 2026-11-18

Skannerns panel har en sammanhållen mörk glasbakgrund med tealreflexer,
tydlig rubrik och beskrivning samt en rundad kamerayta. Vid kamerafel visas
ikon, aktuell status, återförsöksknapp och det verkliga felmeddelandet.
Manuell platskod har en egen glasknapp med tangentbordsikon. Kamera, avkodning,
behörighetsfel, avbrutna anrop och manuell platsupplösning behåller sitt
befintliga flöde. Kamerans videobild har inget visuellt filter.

Direktöppning via /scanner laddar kameradialogen först i webbläsaren. Det
rättar den tidigare serverrenderingen av BottomSheets document-portal.
En manuellt öppnad plats använder samma header och detaljvy som platslistan.
När en kod är upplöst behåller navigeringen sin destination även när
dialogen stängs.
Webbläsarkontrollen simulerar nekad kameraåtkomst, provar ett nytt
kameraförsök, felaktig och korrekt manuell kod samt visar panelen vid 320 px.

## Lagerplatsens detaljvy efter referens, 2026-11-18

Platsens detaljvy har appheader och mobildocka, tillbaka-knapp och ett glaskort
med platskod, lager, verifieringsstatus, zon, sektion och direkt redigering.
Saldo, lagervärde och lagerhälsa visas i ett separat kort. Verifieringen har
ett eget kort med datum och namn på den som slutförde platsräkningen, när det
finns i den avslutade inventeringen. Kortet öppnar befintlig inventeringsstatus.

Produktlistan visar större produktbilder, SKU och en avdelad antalskolumn.
Hantera fäller ut placering, inventering, inleverans och flytt med samma
behörigheter som tidigare. Trepunktsmenyn och dialogen QR-kod och
platsuppgifter är borttagna. Ta bort lagerplats finns i Redigera plats och
behåller befintlig bekräftelse och serverregler. Rubriken Produkter på
lagerplatsen visar inget antal. Händelserna använder det gemensamma glaskortet
med historik avgränsad till lagerplatsen och användarens behörighet.

Lagervärdet räknas med samma exakta 1/10 000-kronorsaritmetik som produktvyn
och avrundas först i visningen. Saknat pris för ett positivt saldo ger
Ej komplett med antal saknade priser; ingen uppskattning visas som ett fullt
lagervärde. En tom plats har noll saldo och noll lagervärde samt okänd
lagerhälsa. Appens faktiska enhet st används. Platstyp som Plockplats finns
inte i datamodellen; zon och sektion visas i stället.

115 projekttester omfattar även exakta styckvärden, saknade priser och
företagsavgränsning. Webbläsarkontrollen provar redigering, borttagningsdialog
och avbryt, verifieringsdialog och lageråtgärder samt en tom lagerplats.

## Lagerplatsöversikt efter referens, 2026-11-18

Översikten har en fullbred sökruta, filterchips för Alla platser, Zon, Status
och Lagerhälsa samt separata glaskort. Korten visar platskod, zon och sektion,
lagernamn, verifieringsstatus, produktantal, senaste avslutade fysiska räkning
och en hälsoring med faktiskt procentvärde. Ny lagerplats och QR-etiketter
finns kvar. Lager, beläggning och administratörens aktiveringsfilter finns
under Filter. Rensa filter återställer både chips och filterpanelen.

Lagerhälsan använder samma spårbara produktpositioner som dashboard och
detaljvyer: andelen betrodda positioner på platsen. Platser utan bedömbara
produktpositioner visar – i stället för ett påhittat hälsovärde. En tom plats
kan vara verifierad av en färsk avslutad inventering utan att ha ett
procentvärde. Pågående räkningar räknas inte som avslutad verifiering.

En gemensam hälsohämtning och en samlad uppslagning av avslutade platsräkningar
används för listan. Lagerplats- och lagerbehörigheter behålls, och både
platsräkningar och inventeringar avgränsas till aktuell organisation.
Projekttesterna omfattar 115 fall, inklusive nya kontroller för pågående och
avslutade räkningar, tomma platser, korrigeringar, gamla kontroller och
företagsavgränsning. Webbläsarkontrollen använder fyra riktiga testplatser
med olika verifieringsstatus och provar sökning, chips och beläggningsfilter.

## Produktdetalj efter referens, 2026-11-18

Detaljvyn använder nu appens vanliga header och mobildocka. Överst finns
en tillbaka-knapp och en tydlig sidtitel, följt av ett sammanhållet
produktkort med större bild, namn, SKU, aktiv status och direkt redigering
för administratörer. Namnet och redigeringsknappen har separata ytor, så även
långa namn kan radbrytas utan överlappning. Befintliga produktbilder går
fortfarande att förstora.

Saldo, styckvärde och totalt lagervärde ligger i tre lika breda kolumner i ett
eget glaskort. Siffrorna har samma storlek och gemensam baslinje. Enheterna
st, kr / st och kr visas på raden under. Beräkningar, fyra decimaler för
styckvärden och avrundning av totalvärdet behåller sina befintliga regler.
Inventeringsstatus, senast verifierat saldo, lagerhälsa och avvikelser nås
från ett separat glaskort under värdekortet.

Lagerplatserna visas i ett eget glaskort med rubriken Lagerplatser utan antal.
Hantera fäller ut befintliga
åtgärder för placering, inleverans, flytt och korrigering enligt användarens
behörighet. Händelserna använder det gemensamma kortet Senaste händelser,
med faktiska typer, antal, orsaker och lagerplatser från produkthistoriken.
Appens befintliga enhet st och dess produktstatus används.

Lint, typkontroll och båda arbetsvytesterna passerar. Browserkontrollen
kontrollerar även exakt visat saldo och lagervärde, öppnar inventeringsstatus
och inleverans genom Hantera, samt granskar detaljen vid 320 px. Testet använder
samma långa produktnamn som den rapporterade överlappningen och kontrollerar
avståndet till redigering samt mellan värdekort och verifieringskort. Det
kontrollerar även att sexsiffriga belopp och fyra decimaler i styckvärdet
ryms på en rad och att de tre sifferraderna ligger på samma höjd. Den tidigare
felaktiga definition-list-strukturen är rättad; Axe-kontrollen har inte längre
något undantag för produktens sammanfattning.

## Produktlista efter referens, 2026-11-18

Produktöversikten har en tydligare rubrik och beskrivning, ett fullbrett sökfält,
rundade filterchips och separata glaskort med större bildytor. Varje kort visar
namn, SKU, en faktisk lagerplats, antal ytterligare platser samt en avdelad
saldokolumn med etiketten Saldo och enheten st. Befintliga produktfoton används;
produkter utan foto får appens vanliga platshållare.

Lagerplatsuppgifterna hämtas i en samlad uppslagning för aktuell sida. Både
plats och lager kontrolleras mot aktiv status och samma organisation. Exakta
saldosummor, behörigheter, sökning, CSV-import, filtrering och sidindelning
behåller sina befintliga regler.

Chipsen använder appens fungerande filter: Alla produkter, I lager, Slut och
Filter. Referensbildens favoriter, kategorier och förpackningsenheter kräver
separat produktstöd. Knappen Ny produkt finns kvar för administratörer.

Browserkontrollen använder sex isolerade testprodukter och ett sexsiffrigt
saldo. Belopp och antal får inte delas mitt i normalfallet. Produktlistan har
även granskats vid 320, 360 och 430 pixlars bredd.

## Senaste händelser efter referens, 2026-11-18

Översiktens aktivitetskort heter nu Senaste händelser och har en kompakt
rubrikrad med Se historik. Varje rad har en typstyrd ikon, en rubrik,
en beskrivning, relativ tidsangivelse och en pil. Inleverans är grön, flytt
blå och inventering lila. Saldokorrigeringar har en egen gul ikon.

Beskrivningarna använder händelsens sparade artikelnummer, antal och
lagerplatser. En genomförd inventering visas en gång, med dess namn och
lager. Platsvyn behåller sin befintliga aktivitetslista. Behörigheterna till
lagerhistorik och inventeringar behålls. Idag/Igår beräknas efter kalenderdag
i Stockholm, även vid sommartidsbyte; äldre årtal visas när det behövs.

Efter de senaste ändringarna passerar lint, typkontroll, samtliga 115
projekttester och båda arbetsvytesterna. Sex separata kontroller av datumformat
omfattar midnatt, sommartid och äldre årtal. Browserkontrollerna använder riktiga
inleveranser, en flytt och en signerad inventering i en isolerad organisation.
Dess nya mottagarposition saknar tidigare fysisk produkträkning, så den
förväntade lagerhälsan i testet är 50 procent.

## Visuell korrigering efter referensjämförelse

Den första versionen hade för stora mellanrum och för opaka, plana ytor jämfört
med inspirationsbilden. Korrigeringen gör KPI-korten 68 px höga i normal
mobilbredd i stället för 92 px, placerar hälsostatistiken bredvid ringen och
samlar navigationen i en helt rundad glasdocka. Scannerknappen ligger i dockan
med synlig etikett. Kontoknappen har en diskret pil.

Glasytorna har tydligare ljusa överkanter och större skillnad mellan reflektion
och mörk botten. Den förberedda lagerbilden syns tydligare mellan panelerna.
Dagens fokus och snabbknapparna har därefter tagits bort helt på användarens begäran.
Översikten består nu av KPI-kort, lagerhälsa och senaste aktivitet. På desktop
ligger lagerhälsa och aktivitet bredvid varandra. Även fokusförslag, tillhörande
databasfrågor, komponenter och CSS har tagits bort.

Lagervärdet har en särskild typografisk storlek för långa belopp. Browserkontrollen
använder nu sexsiffrigt antal och ett belopp med decimaler, och kontrollerar
att hela beloppet inklusive valuta ligger på en rad. Dataformatering och
statusregler är oförändrade.

Efter korrigeringen passerade lint, typkontroll, produktionsbygge och båda
arbetsvytesterna. De senare granskar 26 arbetsvyer och hela flödet för manuell
platsverifiering, räkning, granskning och signering. Produktionsversionens
dashboard granskades separat i 320, 360, 394 och 430 pixlars bredd samt desktop.

| Jämförelse | Före korrigeringen | Efter korrigeringen |
| --- | --- | --- |
| Mobil | [Visa](screenshots/glassmorphism/mobile-dashboard-before-refinement.png) | [Visa](screenshots/glassmorphism/mobile-dashboard.png) |
| Desktop | [Visa](screenshots/glassmorphism/desktop-dashboard-before-refinement.png) | [Visa](screenshots/glassmorphism/desktop-dashboard.png) |

De aktuella efterbilderna kommer från den godkända browserkontrollen efter
borttagningen av fokus och snabbknappar. Alla bilder använder isolerad testdata.

Efter borttagningen passerade lint, typkontroll, samtliga 112 projekttester
och båda arbetsvytesterna för desktop och mobil. De senare kontrollerar även
att fokus och översiktens snabbåtgärder saknas. Skannern testas via mobildockan.

## Designsystem

Arbetsappen använder mörkblå glasytor, teal för primära interaktioner, kallvita
kanter och vit typografi. Referenserna är `public/images/image.png` och
`public/images/Application-background.jpg`.

`src/app/styles/workspace-theme.css` är det centrala temalagret. Det importeras
efter övriga ytstilar i `globals.css`, följt av `workspace-controls.css`, och återanvänder appens befintliga komponentklasser.
`WorkspaceFrame` och `AuthPageShell` aktiverar temat med `workspace-theme`.
Temats tokens ligger på `body:has(.workspace-theme)` så att även dialoger och
menyer i React-portaler får rätt färger. Reglerna gäller skärmvisning.

| Yta | Användning | Teknik |
| --- | --- | --- |
| Glass Surface | Kort, formulär, listor och sammanfattningar | Tonad yta, svag reflektion, kant och liten skugga; ingen blur på varje kort |
| Glass Elevated | Bottom sheets, profilmeny, menyer och dialoger | Cirka 97 % opacitet; begränsad blur på panelen |
| Glass Navigation | Sidebar, mobildocka och header | Sammanhållna glasytor; 12 px blur på sidebar/docka; header utan extra blur |

Nya komponenter kan använda `glass-surface`, `glass-elevated` eller
`glass-navigation`. CSS Modules kan använda `--glass-surface`,
`--glass-elevated`, `--glass-navigation`, `--shadow-card` och `--on-brand`.
Använd gemensamma glastokens och lägg frostningen på kortets yttre yta, inte på varje nästlad rad.

Bakgrunden finns en gång i root-layouten, ligger bakom arbetsytan och har
`pointer-events: none`. Den monteras inte om för varje sida. CSS aktiverar den
endast när ett workspace finns. Scrollregioner, safe areas och hanteringen av
visual viewport har behållits.

Bakgrunden bereds reproducerbart med:

```sh
node scripts/prepare-workspace-background.mjs
```

Sharp skapar en 1440 × 810 WebP utan oskärpa eller färgfilter.
CSS tonar ned bilden med en mörk övertoning. Originalet ändras inte.

## Uppdaterade vyer

Alla ordinarie arbetsroutes använder `AppShell` eller `OrganizationShell`
och får därmed det gemensamma temat:

- Dashboard, inklusive befintligt uppstartsflöde.
- Produkter: lista, detalj, skapa, redigera och CSV-import.
- Lager och lagerplatser: listor, detaljer, skapa och redigera.
- Pågående och genomförda inventeringar, platsräkning, granskning och signering.
- Avvikelser, lagerhälsa, lagerhistorik samt rapport- och dokumentöversikt.
- Inleverans, lagerflytt, filter och formulär genom de gemensamma ytorna.
- Konto, företagsval, företagsinställningar och medlemmar.
- Inloggning, registrering och inbjudan genom AuthPageShell.
- Profilmenyer, bottom sheets, scannerkontroller, desktopsidebar och mobildocka.

Landingpage och pilotflöde aktiverar inte temat. PDF-kod och QR-etiketter har
inte ändrats. Temats skärmregler är inaktiva vid utskrift.

## Dashboard och avvikelser från konceptbilden

De fyra befintliga KPI:erna visas först: produkter, lagerplatser, registrerat
antal och lagervärde. Samma riktiga data, länkar och behörigheter används.
KPI-blocket ligger först både visuellt och i dokumentets läsordning.

Lagerhälsan visas som en SVG-ring med samma procentsats, tillgängliga etikett,
tomläge och gränsvärden som tidigare. Grönt, gult och rött behåller sin
operationella betydelse. Ringen delas inte upp i konceptbildens färgsegment:
appens befintliga statusmått är inte en sådan ömsesidigt uteslutande fördelning.

Senaste aktivitet använder befintlig komponent och datakälla. Konceptbildens exempelvärden, notifieringsknapp
och nya funktioner har inte lagts till. Befintlig logotyp har behållits.
Desktop använder fyra KPI-kolumner och två arbetskolumner.

Signeringsytan behåller sin ljusa bakgrund och oförändrade canvas.
Kamerabilden får inget visuellt filter. Räknefält har en stabil mörk bakgrund.

## Prestanda och tillgänglighet

| Mått | Resultat |
| --- | --- |
| Ursprunglig JPG | 357 482 byte |
| Förberedd WebP | 83 676 byte, 76,59 % mindre |
| Centrala tema- och kontrollstilar | 102 638 byte, 16 280 byte gzip före produktionsminifiering |
| Nya beroenden | Inga |
| Nya klientkomponenter | Inga |
| Frostning på yttre datakort | 10 px där backdrop-filter stöds; avstängd vid reducerad transparens |

Bildjämförelsen mäter filstorlek, inte en förbättring av appens tidigare
laddningstid: appen använde inte lagerbilden före detta arbete.
Ingen kontrollerad före/efter-mätning av FPS eller LCP har gjorts.

Fokusmarkeringar och formulärens kontrast förstärks. Utan stöd för
backdrop-filter används opaka navigations- och dialogytor. Med
`prefers-reduced-transparency: reduce` döljs bilden och glasytorna blir opaka.
Befintligt stöd för reducerad rörelse behålls. Forced colors får en särskild
fallback för hälsoringen.

## Tester

| Kontroll | Resultat |
| --- | --- |
| `npm run lint` | Godkänd |
| `npm run typecheck` | Godkänd |
| `npm test` | 115 av 115 godkända efter föregående funktionsändring; denna omgång gäller presentation |
| `npm run build` | Godkänd i grundgranskningen 2026-11-17 |
| Browserkontroller | 8 godkända, 2 avsiktliga desktop-skips 2026-12-03; 26 arbetsvyer, dialoger, autentisering och reservsidor. Grundgranskningen omfattade 24 körbara testfall |

Kombinerad kontroll: `npm.cmd run test:e2e -- tests/e2e/workspace-design.spec.ts tests/e2e/accessibility.spec.ts --workers=2`.

Den ursprungliga browsersviten kördes med `npm.cmd run test:e2e -- --workers=2 --timeout=60000`.
Tidiga körningar hade starttidsgränser. Därefter korrigerades det nya testets
scannerselektor till knappens befintliga tillgängliga namn. Ett intermittent
fel i det oförändrade publika sidfotstestet passerade vid omkörning på båda
skärmstorlekarna. Den slutliga riktade körningen gav **4 av 4 godkända**:

```sh
npm.cmd run test:e2e -- --grep 'arbetsvyer delar|footer routes' --workers=2 --timeout=60000
```

De två avsiktliga desktop-skipsen gäller mobilens PWA-återställning och
signering vid rotation. Dessa testfall passerade i mobilprojektet.



Browserkontrollen skapar en isolerad testorganisation, etablerar en riktig
baseline och går igenom 26 arbetsvyer på desktop och mobil. Den kontrollerar
tillgänglighet, temat, horisontell overflow, platsverifiering, räkning,
signering, reducerad transparens, textzoom och QR-etiketternas utskriftsyta.
Den kontrollerar också att landingpage och pilot inte får arbetsappens tema.

## Granskningsbilder

Bilderna kommer från den isolerade testorganisationen och visar testdata.
Desktop är 1440 × 1000, mobil är 394 × 854 CSS-pixlar med mobil webbläsarprofil.
De sparas i dokumentationen så att nästa testkörning inte raderar dem.

| Vy | Desktop | Mobil |
| --- | --- | --- |
| Dashboard | [Visa](screenshots/glassmorphism/desktop-dashboard.png) | [Visa](screenshots/glassmorphism/mobile-dashboard.png) |
| Produkter | [Visa](screenshots/glassmorphism/desktop-products.png) | [Visa](screenshots/glassmorphism/mobile-products.png) |
| Lagerplatser | [Visa](screenshots/glassmorphism/desktop-locations.png) | [Visa](screenshots/glassmorphism/mobile-locations.png) |
| Lagerplatsdetalj | [Visa](screenshots/glassmorphism/desktop-location-detail.png) | [Visa](screenshots/glassmorphism/mobile-location-detail.png) |
| Tom lagerplats | [Visa](screenshots/glassmorphism/desktop-location-detail-empty.png) | [Visa](screenshots/glassmorphism/mobile-location-detail-empty.png) |
| Ny produkt | [Visa](screenshots/glassmorphism/desktop-product-new.png) | [Visa](screenshots/glassmorphism/mobile-product-new.png) |
| Redigera produkt | [Visa](screenshots/glassmorphism/desktop-product-edit.png) | [Visa](screenshots/glassmorphism/mobile-product-edit.png) |
| Produktdetalj | [Visa](screenshots/glassmorphism/desktop-product-detail.png) | [Visa](screenshots/glassmorphism/mobile-product-detail.png) |
| Senaste händelser | [Visa](screenshots/glassmorphism/desktop-activity-card.png) | [Visa](screenshots/glassmorphism/mobile-activity-card.png) |
| Pågående inventering | [Visa](screenshots/glassmorphism/desktop-inventory-detail.png) | [Visa](screenshots/glassmorphism/mobile-inventory-detail.png) |
| Rapporter | [Visa](screenshots/glassmorphism/desktop-reports.png) | [Visa](screenshots/glassmorphism/mobile-reports.png) |
| Lagerhälsa | [Visa](screenshots/glassmorphism/desktop-health-sheet.png) | [Visa](screenshots/glassmorphism/mobile-health-sheet.png) |
| Skanna, nekad kameraåtkomst | [Visa](screenshots/glassmorphism/desktop-scanner.png) | [Visa](screenshots/glassmorphism/mobile-scanner.png) |
| Skanna, manuell platskod | [Visa](screenshots/glassmorphism/desktop-scanner-manual.png) | [Visa](screenshots/glassmorphism/mobile-scanner-manual.png) |
| Verifierad plats och räkning | [Visa](screenshots/glassmorphism/desktop-count-sheet.png) | [Visa](screenshots/glassmorphism/mobile-count-sheet.png) |
| Granskning | [Visa](screenshots/glassmorphism/desktop-review-sheet.png) | [Visa](screenshots/glassmorphism/mobile-review-sheet.png) |
| Signering | [Visa](screenshots/glassmorphism/desktop-signature.png) | [Visa](screenshots/glassmorphism/mobile-signature.png) |
| Reducerad transparens | [Visa](screenshots/glassmorphism/desktop-reduced-transparency.png) | [Visa](screenshots/glassmorphism/mobile-reduced-transparency.png) |
| Inloggning | [Visa](screenshots/glassmorphism/desktop-login.png) | [Visa](screenshots/glassmorphism/mobile-login.png) |

| Lager | [Visa](screenshots/glassmorphism/desktop-warehouses.png) | [Visa](screenshots/glassmorphism/mobile-warehouses.png) |
| Nytt lager | [Visa](screenshots/glassmorphism/desktop-warehouse-new.png) | [Visa](screenshots/glassmorphism/mobile-warehouse-new.png) |
| Ny lagerplats | [Visa](screenshots/glassmorphism/desktop-location-new.png) | [Visa](screenshots/glassmorphism/mobile-location-new.png) |
| Inventeringslista | [Visa](screenshots/glassmorphism/desktop-inventories.png) | [Visa](screenshots/glassmorphism/mobile-inventories.png) |
| Genomförd inventering | [Visa](screenshots/glassmorphism/desktop-inventory-completed-detail.png) | [Visa](screenshots/glassmorphism/mobile-inventory-completed-detail.png) |
| Historik | [Visa](screenshots/glassmorphism/desktop-history.png) | [Visa](screenshots/glassmorphism/mobile-history.png) |
| Avvikelser | [Visa](screenshots/glassmorphism/desktop-discrepancies.png) | [Visa](screenshots/glassmorphism/mobile-discrepancies.png) |
| Produktimport | [Visa](screenshots/glassmorphism/desktop-product-import.png) | [Visa](screenshots/glassmorphism/mobile-product-import.png) |
| Konto | [Visa](screenshots/glassmorphism/desktop-account.png) | [Visa](screenshots/glassmorphism/mobile-account.png) |
| Kontodialog | [Visa](screenshots/glassmorphism/desktop-account-sheet.png) | [Visa](screenshots/glassmorphism/mobile-account-sheet.png) |
| Företagsinställningar | [Visa](screenshots/glassmorphism/desktop-organization.png) | [Visa](screenshots/glassmorphism/mobile-organization.png) |
| Företagsdialog | [Visa](screenshots/glassmorphism/desktop-organization-sheet.png) | [Visa](screenshots/glassmorphism/mobile-organization-sheet.png) |
| Medlemmar | [Visa](screenshots/glassmorphism/desktop-members.png) | [Visa](screenshots/glassmorphism/mobile-members.png) |
| Företagsval | [Visa](screenshots/glassmorphism/desktop-organizations.png) | [Visa](screenshots/glassmorphism/mobile-organizations.png) |
| Registrering | [Visa](screenshots/glassmorphism/desktop-register.png) | [Visa](screenshots/glassmorphism/mobile-register.png) |
| Sidan saknas | [Visa](screenshots/glassmorphism/desktop-not-found.png) | [Visa](screenshots/glassmorphism/mobile-not-found.png) |
| Offline | [Visa](screenshots/glassmorphism/desktop-offline.png) | [Visa](screenshots/glassmorphism/mobile-offline.png) |

Skannerbilderna visar simulerad nekad kameraåtkomst och manuell platskod,
inte en bild från en fysisk kamera. Räkningen testas även genom appens
manuella platsverifiering. Skannern finns också i
[320 px](screenshots/glassmorphism/mobile-scanner-320.png).

Nödvändig efterkontroll är fysisk mobil-QA enligt det befintliga protokollet.
Ramverkets säkerhetsuppdatering hanteras separat från designarbetet.

## Kända befintliga problem och kvarvarande kontroll

- Testmiljön har Chromium, men inte WebKit eller en fysisk telefon. Verklig
  iOS Safari/PWA, kamera, tangentbord och safe areas behöver verifieras enligt
  [mobile-verification.md](mobile-verification.md). Emulering är inte ett fysiskt test.
- Next.js visade en säkerhetsuppdateringsrekommendation vid teststart. Versionen
  har inte ändrats inom designarbetet.

Produktöversikten finns även i [320 px](screenshots/glassmorphism/mobile-products-320.png),
[360 px](screenshots/glassmorphism/mobile-products-360.png) och
[430 px](screenshots/glassmorphism/mobile-products-430.png). Huvudprodukten använder lagerfotot som lokal testbild, övriga produkter visar platshållare.
Produktdetaljen finns också i [320 px](screenshots/glassmorphism/mobile-product-detail-320.png).

Lagerplatsöversikten finns även i [320 px](screenshots/glassmorphism/mobile-locations-320.png),
[360 px](screenshots/glassmorphism/mobile-locations-360.png) och
[430 px](screenshots/glassmorphism/mobile-locations-430.png).

Lagerplatsens detaljvy finns i [320 px](screenshots/glassmorphism/mobile-location-detail-320.png),
[360 px](screenshots/glassmorphism/mobile-location-detail-360.png) och
[430 px](screenshots/glassmorphism/mobile-location-detail-430.png).

Formuläret Ny produkt finns också i [320 px](screenshots/glassmorphism/mobile-product-new-320.png).

## Ändrade filer

| Fil | Ändring |
| --- | --- |
| `src/app/styles/workspace-theme.css` | Centrala glastokens, ytor, komponenter, dashboard och fallbacks |
| `src/app/globals.css` | Import av tema- och kontrollstilar |
| `src/app/styles/workspace-controls.css` | Gemensamma glasfält, filter, knappar och interaktionstillstånd |
| `src/app/layout.tsx` | Gemensamt dekorativt bakgrundslager |
| `src/components/workspace-frame.tsx` | Aktiverar temat för arbetsappen |
| `src/components/mobile-nav-icon.tsx` | Linjeikoner för mobilens glasdocka |
| `src/components/app-icon.tsx` | Hem- och menyikon i samma ikonsystem |
| `src/components/account-menu.tsx` | Pil i den befintliga kontoknappen |
| `src/features/auth/auth-page-shell.tsx` | Aktiverar temat för autentisering |
| `src/features/auth/auth-page.module.css` | Glasytor, teal och tydliga fält |
| `src/features/dashboard/dashboard-view.tsx` | KPI-blockets placering och läsordning; fokus och snabbknappar borttagna |
| `src/features/dashboard/dashboard-actions.tsx`, `product-picker.tsx` | Oanvända komponenter borttagna |
| `src/features/dashboard/insights.ts`, `service.ts` | Fokusförslag och deras inventeringsfrågor borttagna |
| `src/app/dashboard/page.tsx`, `src/app/styles/dashboard.css` | Laddningsvy och desktoplayout utan tomma områden |
| `src/app/styles/component-surfaces.css`, `design-system.css`, `semantic-colors.css` | Oanvända fokus- och knappstilar borttagna |
| `tests/warehouse.test.ts`, `tests/counting.test.ts` | Assertions följer kvarvarande dashboarddata och lagerhälsa |
| `src/features/dashboard/dashboard-insights.tsx` | Cirkulär hälsomätare med befintliga värden |
| `src/app/products/page.tsx` | Produktöversikt med bild, SKU, lagerplats och saldokolumn |
| `src/app/products/[id]/page.tsx` | Produktkort, tillbaka-knapp, direkt redigering och synlig mobildocka |
| `src/features/products/product-stock-summary.tsx` | Tre värdekolumner och kompakt inventeringsstatus; rättad HTML-struktur |
| `src/features/products/product-placement-list.tsx` | Glasrader med lagerplatser och linjeikoner |
| `src/features/products/product-movement-list.tsx` | Samma händelsekort som översikten |
| `src/features/inventory/stock-panel.tsx`, `stock-section.tsx` | Detaljlayout och befintliga lageråtgärder bakom Hantera |
| `src/features/products/product-details-menu.tsx` | Oanvänd meny borttagen efter att redigering flyttats till produktkortet |
| `src/features/products/product-filters.tsx` | Befintligt filter som chip i filterraden |
| `src/features/products/service.ts` | Samlad och organisationsavgränsad hämtning av lagerplatsnamn |
| `src/features/dashboard/activity.ts` | Typ, rubrik och beskrivning för verkliga händelser; en post per genomförd inventering |
| `src/features/dashboard/recent-activity.tsx` | Händelsekort, ikoner, historiklänk och relativa datum |
| `tests/inventory.test.ts` | Verifierar produktkortens lagerplatsuppgifter och exakta saldon |
| `src/features/reports/reports.module.css` | Kontrasterande text på teal primärknapp |
| `scripts/prepare-workspace-background.mjs` | Reproducerbar bildberedning med Sharp |
| `public/images/workspace-background.webp` | Optimerad, förberedd lagerbakgrund |
| `tests/e2e/workspace-design.spec.ts` | Granskning av arbetsvyer och kritiska arbetsflöden |
| `docs/ui-style.md` | Hänvisning till aktuellt designsystem |
| `docs/glassmorphism-review.md` | Denna rapport |
| `docs/screenshots/glassmorphism/*.png` | Aktuella granskningsbilder, före/efter samt tre extra mobilbredder |

`public/images/Application-background.jpg` och `public/images/image.png` är
användarens tillagda original och referens, och har lämnats oförändrade.
