# Pianoapp – plan och status

> Startdokument för projektet. Uppdatera **Status** och **Beslutslogg** efter varje arbetspass så att arbetet kan återupptas i en ny session. Idéer och saker att fixa samlas i `BACKLOG.md`. Detaljplaner för enskilda arbeten ligger i `dev-tickets/` (se `dev-tickets/INDEX.md`).

## Mål

En gratis app med öppen källkod för att lära sig spela piano, i stil med Artie och flowkey. Appen lyssnar på ett riktigt piano (digitalt eller akustiskt) **via mikrofonen** och leder användaren genom låtar.

**Plattformar:** Android först (telefon och surfplatta), iOS som bonus.

## Måste-krav (MVP)

1. **Låtbibliotek** med inbyggda låtar och import av egna MIDI-filer.
2. **Lugn notvy** med fallande noter (piano roll) och lång, inställbar framförhållning (antal sekunder framåt). Vyn ska vara mjuk och avskalad, med minimalt UI medan man spelar.
3. **Tre låtlägen** (se *Låtlägen* nedan):
   - *Lyssna:* låten spelas som pianoljud, mikrofonen används inte.
   - *Spela med:* noterna rullar i tempo, appen lyssnar och visar vad som träffades, utan att stanna.
   - *Vänta:* låten står still tills rätt ton eller ackord spelas.
   - Tempot går att justera (25–150 %) i alla lägen.
4. **Spolning:** dra bakåt och framåt i låten, med reglaget eller direkt på notbrädet, och fortsätt därifrån. Det ska också gå att loopa ett avsnitt, som ställs in direkt på notbrädet.
5. **Träffsäker mikrofondetektering**, även för ackord.
6. **Välja hand:** öva vänster, höger eller båda händerna.

## Senare / bonus

- Notvy (vanliga noter) som alternativ till piano roll
- MIDI över USB eller Bluetooth för den som har det
- Statistik och framsteg per låt
- Import av MusicXML
- Kalibrering mot användarens piano och rum

## Licensprinciper

- Appen licensieras under **MIT**.
- **Ingen kod kopieras från repon utan licens**, till exempel `emiliorl/piano` ("Keyfall"). Repot får bara studeras som inspiration för upplägg och funktioner. Implementationen skrivs från egen design och originalkällor som artiklar och biblioteksdokumentation.
- Kod från repon med MIT-licens, till exempel `Sourish25/Pianotes`, får återanvändas. Licenstexten ska då behållas och källan anges i `THIRD_PARTY_NOTICES.md`.
- Alla beroenden ska ha en tillåtande licens (MIT, BSD, Apache 2.0). Kontrollera licensen innan något läggs till.
- **Låtar:** bara verk som är fria (public domain, till exempel klassisk musik och folkvisor) i egna eller fritt licensierade arrangemang. Användarens egna importer är användarens ansvar.
- En issue har skickats till Keyfall med en fråga om licens. Får vi ett ja kan kod därifrån övervägas senare.

## Teknikval

**Webbteknik (TypeScript), paketerad som native-app med Capacitor.**

Motivering:
- De bästa biblioteken för just det här (MIDI, tonhöjd, ML-modell för polyfon detektering) finns som JS/TS.
- En kodbas räcker för Android, iOS och webben, så det går att testa direkt i webbläsaren under utvecklingen.
- Det passar en webbutvecklares kompetens.
- Mikrofonen fungerar via `getUserMedia` i både Android WebView och iOS WKWebView (iOS 14.3+). Det måste verifieras tidigt (se Fas 0).

Förkastat:
- *Native Kotlin:* ger bara Android och har färre färdiga bibliotek för musik och ML.
- *Flutter / React Native:* ljud och ML kräver mer egen native-kod. Det blir krångligare än nödvändigt.

### Stack (förslag – licens verifieras innan installation)

| Behov | Bibliotek | Licens |
|---|---|---|
| Bygg / dev-server | Vite + TypeScript | MIT |
| UI-ramverk | Svelte 5 (notvyn ritas på canvas utan ramverk) | MIT |
| Native-paketering | Capacitor (Android + iOS) | MIT |
| MIDI-parsning | `@tonejs/midi` | MIT |
| Ljuduppspelning (lyssna på låten) | Tone.js + piano-samples med fri licens | MIT |
| Monofon tonhöjd | `pitchy` (McLeod-metoden) | MIT |
| Polyfon detektering (experiment) | `@spotify/basic-pitch` (TF.js) | Apache 2.0 |
| Rendering av notvy | Canvas 2D eller PixiJS (WebGL) | MIT |
| Tester | Vitest | MIT |
| Notvy (senare) | VexFlow eller OpenSheetMusicDisplay | MIT / BSD |

## Nyckelidé för detekteringen

**Verifiera i stället för att transkribera.** Appen vet redan vilka toner som *ska* spelas. I stället för att gissa fritt vad som hörs ("vad spelas?") räcker det att avgöra om de förväntade tonerna hörs just nu ("hörs C4+E4+G4?").

- Gör en FFT eller en konstant-Q-transform per ljudram.
- Mät energin vid varje förväntad tons grundton och övertoner, jämfört med omgivningen och brusgolvet.
- Kräv en anslagsökning (onset) och några stabila ramar för att undvika att gamla, kvarklingande toner räknas.
- Ignorera de första ca 300 ms efter appens egna ljud, eller stäng av uppspelningen i väntläget.

Det klarar ackord, är snabbare och robustare än full transkription och kan kalibreras per piano. Basic Pitch och `pitchy` utvärderas som komplement och jämförelse, inte som självklara lösningar.

## Arkitektur (moduler)

```
src/
  audio/      mic.ts (getUserMedia, AudioWorklet), analysis.ts (FFT/CQT),
              detector.ts (verifiering av förväntade toner), calibration.ts,
              piano.ts (samplat flygelljud), song-player.ts (noter på ljudklockan)
  song/       model.ts (Song, Note, Hand), midi.ts (import), library.ts
  engine/     practice.ts (vänta/tempo, position, seek, loop, hand) – ren logik, testbar med fake clock
  render/     roll.ts (fallande noter, framförhållning, keyboard)
  ui/         skärmar: bibliotek, övning, inställningar
  platform/   Capacitor-specifikt (behörigheter, skärm vaken)
spikes/       tillfälliga experiment, en mapp per spike. Tas bort när beslutet är fattat.
```

Principer:
- Övningsmotorn (`engine/`) är ren logik utan beroende till ljud eller rendering, och får tester från start.
- Detektorn får ett gränssnitt (`expected notes → match/no match + confidence`) så att flera implementationer kan bytas och jämföras.
- Spara inspelade testljud från riktigt piano och mobilmikrofon i `test/fixtures/` för regressionstester av detekteringen.

## Låtlägen (2026-11-21)

**Val av läge (UX):**
- När en låt öppnas, och varje gång den står stilla i början, visas tre kort med linjeikon, namn och en kort rad: *Lyssna*, *Spela med*, *Vänta*. Ett tryck startar låten i det läget.
- Valet sparas och är förvalt nästa gång. Under spelning syns bara noterna och tangenterna. Läget kan bytas i den infällda inställningspanelen.
- Lägena med mikrofon frågar om behörighet vid första start. Låten börjar först när mikrofonen är igång. Går den inte att starta står låten kvar, en kort rad säger varför och man väljer *Försök igen* eller *Lyssna i stället*. Valt läge ändras inte.
- *Spela med* räknar ned 3, 2, 1 innan låten börjar, och 1 sekund när den fortsätter efter paus. *Lyssna* väntar tills pianoljudet är laddat.
- Standard för nya användare: *Vänta*, eftersom det är lättast att lära sig en låt så.

**Återkoppling i *Spela och lyssna*:** en träffad ton lyser grönt på tangenten och noten blir fylld. En missad ton bleknar när den passerat linjen, utan rött och utan ljud. När låten är slut visas en enda rad, till exempel "12 av 15 rätt", med knapparna *Igen* och *Tillbaka*.

**Motor (`engine/`):**
- `PracticeMode` behålls som tidslogik: `wait` eller `flow` (byter namn från `tempo`, som var förvirrande när tempot gäller alla lägen).
- Nytt `listening: boolean` i `PracticeOptions`. UI-lägena (`SongMode`: `listen`, `along`, `wait`) mappas så här: *Lyssna* = `flow` + av, *Spela med* = `flow` + på, *Vänta* = `wait` + på. Ljudet i högtalaren hörs bara i *Lyssna*.
- Ny `StepResult = 'pending' | 'hit' | 'missed'` per steg. `reportMatch()` sätter `hit`, och ett steg som passerar sent-fönstret i `flow` med `listening` sätter `missed`. `seek`, loop-varv och byte av hand nollställer resultaten från positionen och framåt.
- `results()` och `summary()` (träffade / totalt) för notvyn och slutraden. Allt testas med fake clock.
- Ljudsidan ändras inte: `PracticeListener` driver motorn via `PracticeTarget`, och detektorn bakom `Detector`-gränssnittet kan bytas. Mikrofonen startas av UI:t bara när `listening` är på.

**Glow och felmarkering (2026-11-23):** en rätt spelad ton får glow på tangenten och noten så länge noten ska ljuda. Spelas en annan ton visas en liten markering på just den tangenten (korall), men bara den rätta får glow. `FftVerifier.detect` tar nu en lista kandidattoner (tangenterna på skärmen) och returnerar `heard`: de som just anslagits, med samma krav som för förväntade toner. Toner som är överton till en lägre ton som inte efterfrågades filtreras bort. Markeringen ligger kvar ca 0,5 s. Detta är best effort och kan ge enstaka falska markeringar.

**Spola på brädet (2026-11-23):** dra upp/ned på notbrädet eller använd mushjul. Innehållet följer fingret: drag nedåt = framåt i låten. Låten pausas under dragningen och fortsätter när man släpper om den spelade. Ett kort tryck utan dragning pausar som förut. Avstånd räknas av `dragToSeconds` (`render/timeline.ts`) utifrån framförhållningen.

## Faser

### Fas 0 – Grund och riskspikes
- [x] Skapa projekt, Vite + TS, Vitest, lint, `AGENT.md`, `LICENSE` (MIT)
- [x] Välj UI-ramverk: Svelte 5
- [ ] **Spike: mikrofonen i Capacitor på Android.** Fungerar `getUserMedia` i WebView, och hur är latensen? Kontrollera att echo cancellation, noise suppression och auto gain går att stänga av.
- [x] **Spike: detektering.** Resultat i `spikes/detection/README.md`. Spela in några toner och ackord på det digitala pianot via telefonen. Jämför a) FFT-verifiering, b) `pitchy`, c) Basic Pitch. Mät träffsäkerhet och latens.
- [x] Beslut om detekteringsmetod → beslutslogg

### Fas 1 – Kärnan (MVP)
- [x] Låtmodell och MIDI-import (händer från spår eller kanaler, tempoändringar)
- [ ] Övningsmotor: vänta, tempo, seek, loop, val av hand, med tester
- [ ] Notvy: fallande noter, inställbar framförhållning, mjuk rullning i 60 fps, keyboard längst ner med markering av nästa toner
- [ ] Detektor kopplad till motorn
- [ ] Övningsskärm med minimalt UI: play/paus, spolningslist, läge och tempo i en infälld panel

### Fas 2 – Låtar och Android
- [ ] Inbyggt bibliotek med cirka 15–30 fria låtar i stigande svårighetsgrad
- [x] Bibliotekskärm och import av egna filer
- [ ] Capacitor-bygge av APK och test på telefon och surfplatta (liggande läge, skärmen hålls vaken)

### Fas 3 – Förfining
- [ ] Kalibrering (brusgolv och nivå per oktav)
- [x] Låten hörs som flygelljud i *Lyssna* (se Status 2026-11-23)
- [x] Taktstreck och valfri metronom (se beslutsloggen 2026-12-26)
- [ ] Sparade framsteg per låt
- [ ] iOS-bygge

## Inspiration (bara idéer, ingen kod)

- `emiliorl/piano` (Keyfall): väntläge som kräver att tonen hålls, seek via reglage och piltangenter, McLeod-detektering med anslagskrav och stabila ramar, att telefonens ljudbearbetning stängs av, ren och testbar motor med fake clock.
- `Sourish25/Pianotes` (MIT): Capacitor-uppsättning och 3D-vattenfall. Här finns ett avskräckande exempel: för mycket UI.
- Kommersiella appar (Artie, flowkey, Simply Piano): UX-flöden.

## Kända risker

- Mikrofonlatensen i Android WebView kan vara för hög. Reserv: ett Capacitor-plugin med native-inspelning som skickar ramar till JS.
- Basic Pitch kan vara för tungt eller långsamt i realtid på mobil.
- Högtalarljud från digitalpianot plus rumsakustik ger övertoner och oktavfel. Därför verifiering och kalibrering.

## Status

**2026-11-16:** Fas 0 påbörjad.
- Grundprojekt klart: Vite 8, TypeScript 6, Vitest 5, ESLint 10 (flat config med typescript-eslint). `npm test`, `npm run lint` och `npm run build` går igenom.
- Mappstrukturen enligt arkitekturen finns. Första kod: `song/model.ts` (typer), `audio/detector.ts` (gränssnitt), `engine/window.ts` (`notesInWindow` för framförhållning och handval) med tester.
- Licensgranskning av hela dev-trädet gjord, se `THIRD_PARTY_NOTICES.md`.
- Svelte 5 inkopplat (`App.svelte`, `svelte-check` för typkontroll). ESLint täcker .ts/.js, `svelte-check` täcker .svelte.

- Repo: github.com/Jryolsn/piano. Branchar och releaser beskrivs i README: PR:er mot `dev`, varje push till `dev` ger en prerelease med Android-APK och webbversion på `/Piano/dev/`. `main` är stabil på `/Piano/`.
- Mikrofonspike, del 1: `spikes/mic/` visar ljudfiltrens status, rapporterad latens, nivå, spektrum och toppar som tonnamn. Sidan kan spela in guidade tagningar som WAV plus en `report.json`, för analys offline och som testdata. Ljudmodulerna `audio/mic.ts`, `audio/wav.ts`, `audio/pitch.ts` och `audio/spectrum.ts` har tester.

- Övningsmotorn: `engine/practice.ts` (`PracticeSession`: vänteläge, tempoläge 25–150 %, seek, loop A–B, handval; drivs med `tick(dt)` utan timers) och `engine/steps.ts` (noter grupperas till steg/ackord). Detektorkoppling: `audio/verifier.ts` (`FftVerifier`, FFT-verifiering av förväntade toner), `audio/practice-listener.ts` (debounce och krav på nytt anslag vid upprepad ton) och `createFrameSource` i `audio/mic.ts`. Gränsvärdena är kalibrerade mot spikeinspelningarna.
- Låtbibliotek: `song/midi.ts` (import med `@tonejs/midi`, händer från spårnamn eller tonhöjd), `song/notation.ts` (kompakt notation för inbyggda låtar), `song/builtin.ts` (8 fria låtar, svårighet 1–4), `song/library.ts` + `song/storage.ts` (importer sparas i IndexedDB), skärm i `ui/library/`.

- Appflöde: biblioteket öppnar övningsskärmen, och tillbaka-knappen leder till biblioteket.

- Detekteringsspike klar (2026-11-21): 9 tagningar från digitalpiano via Android-telefon (Chrome) i `test/fixtures/mic/`. Den nya `FftVerifier` (`audio/verifier.ts`) jämfördes med appens `SpectralDetector`, `pitchy` och Basic Pitch. Kör `npm run spike:detection`. Ljudfiltren gick att stänga av, rapporterad latens 40 ms.
- Övningsläget använder nu `FftVerifier` med en brusgräns som anpassar sig till rummet. `SpectralDetector` är borttagen.

- Repot är förberett för att växla mellan Claude-appen, Claude Code, andra AI-verktyg och manuell kodning i en IDE (2026-11-21): `AGENT.md` (läses av Claude Code via `CLAUDE.md`), `BACKLOG.md` för idéer och saker att fixa, `dev-tickets/` för planer per arbete, `.editorconfig`, `.nvmrc` och rekommenderade VS Code-tillägg.
- Tre låtlägen (2026-11-21), omdöpta 2026-11-23 till *Lyssna*, *Spela med* och *Vänta*, se *Låtlägen*.
- 2026-11-23: nya lägen och namn, glow och felmarkering, spola genom att dra på notbrädet. Ljudknappen är borttagen eftersom ljud bara hörs i *Lyssna*.
- 2026-11-23: tryck var som helst på notbrädet växlar spela/pausa (`ui/practice/gestures.ts`: kort tryck utan drag, så scrollning pausar inte av misstag). Inställningar kan öppnas medan låten spelar och pausar då låten. Loopen visas i tidslisten (`ProgressBar.svelte`) med dragbara handtag, minst 2 s lång (`ui/practice/loop.ts`), och inställningen heter *Upprepa ett avsnitt* med På/Av.
- 2026-11-23: renare övningsskärm. Förloppsraden högst upp syns alltid under spel; knapparna (tillbaka, spela, inställningar) ligger under den och visas bara vid paus. Ingen play-knapp i mitten, så ett tryck på brädet är enda sättet att pausa/fortsätta där. Loopen är smala pinnar med tid på förloppsraden plus streckade Start/Stopp-linjer på brädet. Inställningar: loopen är en av/på-knapp, händerna har ikoner (`ui/Icon.svelte`). Egna låtar kan döpas om i biblioteket (`renameImported` i `song/library.ts`).
- 2026-12-25: fel från kodgranskningen rättade (issues #33, #42–#44, #47–#49). Brusgränsen har ett tak så att bakgrundsljud inte stänger ute pianot, och inspelningarna i `test/fixtures/mic` körs som test. I *Spela med* kan flera steg vara öppna samtidigt (`openSteps`), så en missad ton drar inte med sig resten. Första tonen hörs i *Lyssna*. `MicSession` stänger alltid mikrofonen. Bakåtknappen stänger inställningarna, sedan låten (`ui/back-stack.ts`, `platform/back-button.ts`). Övriga fynd ligger som GitHub issues.
- 2026-12-25: start och paus (issues #31, #40, #41, #45, #46). Låten väntar på mikrofonen eller pianoljudet, och nedräkningen ligger i motorn (`play(countIn)`). Texter och regler för starten finns i `ui/practice/start.ts`. Pianoljudet laddas en gång per appstart (`Piano` skapas i `App.svelte`). Toner under paus räknas inte, och mikrofonen stängs när låten är slut eller efter en minuts paus. Resultatet finns kvar när tempo eller loop ändras.
- 2026-12-27: prat tas mer sällan för toner (pratfilter i `audio/verifier.ts`, test i `test/detection-speech.test.ts`). Kvar: om någon pratar nästan lika högt som pianot missas fler toner än förut. Kontrollera vid ett riktigt piano.
- 2026-12-26: färre falska toner. De flesta kom av dunsen när en tangent slås an, som togs för bastoner. En delton räknas nu bara om den är en tydlig topp på rätt frekvens, felmarkeringen hoppar över övertoner, och en ton måste höras i 3 ramar (6 för en felmarkering). Kontrollera på ett riktigt piano.
- 2026-12-25: kortkommandon och paus i bakgrunden (issues #36, #39). Mellanslag och pilar går till reglaget eller knappen som är markerad (`ui/practice/shortcuts.ts`). När appen döljs pausas låten och mikrofonen stängs (`platform/visibility.ts`), och ett tryck på brädet fortsätter. Försvinner mikrofonen pausas låten med ett meddelande. Kvar: kontrollera på en Android-telefon.
- 2026-12-26: ny design. Appen har ett enda, mörkgrönt utseende med elfenbensvita knappar; färg används bara för händerna (blå höger, orange vänster) och rätt/fel. Typsnitten Besley (rubriker) och Figtree (text) ligger i `public/fonts/`, färger och gemensamma knappar i `ui/app.css`, notbrädets färger i `render/theme.ts`. Varje låt i biblioteket visar sin melodi (`render/preview.ts`). Startskärmen täcker noterna men inte tangenterna, och inställningarna ryms utan att scrolla. Rättar #26 och det mesta av #35.

- 2026-12-26: tydligare tangenter. Tangenten som ska tryckas nu är helt färgad med notnamn, nästa har bara en färgad framkant. Fallande noter har namn där det får plats. Rätt ton ger ljus och gnistor (`render/sparks.ts`), som stängs av när telefonen är inställd på mindre rörelse.
- 2026-12-26: låtkatalog. *Hitta fler låtar* i biblioteket öppnar 81 fria pianostycken från Mutopia med sökning och tre svårighetsgrader (`ui/library/CatalogScreen.svelte`, `song/catalog.ts`). MIDI-filerna följer med appen i `public/songs/`, källor och licenser står i `docs/song-catalog.md`. Svårighetsgraderna är en bedömning och kan behöva justeras.
- 2026-12-26: ackordnamn för vänsterhanden. Namnet räknas ut från noterna (`song/chords.ts`), eftersom MIDI-filer sällan innehåller det, och visas nere till vänster medan ackordet spelas. Bara vanliga treklanger och septimackord som klingar samtidigt får namn; en baston precis före räknas med (vals, ragtime). Stäng av med *Visa ackordnamn* i inställningarna, som bara finns när låten har ackord.
- 2026-12-27: loopen ställs in på notbrädet. Loopknappen ligger bland knapparna vid paus (inte längre i inställningarna). Då visas linjerna Start och Stopp med små handtag längs vänsterkanten som dras i notflödet; är en linje utanför bild väntar handtaget vid kanten, och hålls den förbi kanten rullar låten med. Placering och träffyta finns i `render/loop-lines.ts`, gränser och snäpp i `ui/practice/loop.ts`. Pinnarna på förloppsraden finns kvar.
- 2026-12-27: smidigare låtval. Låtkatalogen har en lyssna-knapp per låt (`audio/audition.ts`), är indelad efter typ och börjar med 13 kända melodier i egna enkla arrangemang (`song/familiar.ts`, skrivna ur minnet och inte jämförda mot noter). Låtlistan har låga rader med en liten notbild, och frågan om att ta bort en låt visas i låtens eget kort.

**Nästa steg:** Jerry testar övningsläget med riktigt piano. Sedan bättre bas (längre fönster eller CQT) och Capacitor-spiken (del 2).
- Pianoljud (2026-11-23, bara vald hand hörs): i *Spela med* spelas låtens noter som samplad flygel (Salamander Grand Piano, CC-BY 3.0) i takt med notvyn, och tryck på tangenterna låter också. `audio/piano.ts` laddar 30 samples (var tredje halvton, mono mp3, 1,5 MB, i `public/samples/piano/`) och höjer eller sänker närmaste sample med uppspelningshastighet. `audio/song-player.ts` schemalägger noter ca 100 ms framåt på ljudklockan och drar av enhetens utlatens. Ljudet är avstängt i lägena med mikrofon, så detektorn inte hör appen. Ett högtalarmärke på spelskärmen slår av och på ljudet i *Spela med*.

## Beslutslogg

| Datum | Beslut |
|---|---|
| 2026-11-16 | Eget projekt i stället för fork. Keyfall bara som inspiration (saknar licens). |
| 2026-11-16 | TypeScript + Capacitor. Android först, iOS som bonus. |
| 2026-11-16 | Detektering bygger på verifiering av förväntade toner. Metod fastställs efter spike. |
| 2026-11-16 | TypeScript 6 i stället för 7, eftersom typescript-eslint ännu inte stöder 7. Uppgraderas när stödet finns. |
| 2026-11-16 | `lightningcss` (MPL-2.0) accepteras som byggberoende via Vite. Det följer inte med i appen. |
| 2026-11-16 | UI-ramverk: Svelte 5 för skärmar och paneler. Notvyn ritas på canvas utan ramverk. |
| 2026-11-16 | GitHub Pages för testsidor (gratis, samma repo). Vercel kan övervägas senare för förhandsvisningar av PR. |
| 2026-11-16 | Mikrofonspiken körs först i Chrome på Android via Pages, sedan i Capacitor. |
| 2026-11-16 | Releaseflöde: `dev` för löpande prereleases (`vX.Y.Z-dev.N`), `main` för stabila releaser via tagg. APK:n byggs i CI med Capacitor, innehåller webbygget och fungerar offline. Webben på Pages: stabil på `/Piano/`, dev på `/Piano/dev/`. |
| 2026-11-16 | Upphovsrättsraden i LICENSE är "PianoApp contributors" för att hålla personuppgifter utanför repot. |
| 2026-11-16 | Standarddetektor: FFT-verifiering där en ton räknas som spelad om grundtonen, eller både 2:a och 3:e övertonen, sticker ut. Ersatt 2026-11-21, se nedan. |
| 2026-11-16 | MIDI-import: händer från spårnamn (left/right, LH/RH, bass/treble), annars högsta av två spår = höger, ett enda spår delas vid mellan-C. Slagverk (kanal 10) ignoreras. |
| 2026-11-21 | Detektering: `FftVerifier` blir standard. Den hittade alla rätta toner och ackord i mellanregistret med få falsklarm, medan `SpectralDetector` godkände nästan alla fel toner och tystnad. Den kräver anslag (stigande nivå), udda överton, kontrast mot halvtonsgrannar och en brusgräns som följer rummets tystaste stund (ingen manuell kalibrering). |
| 2026-11-21 | Basic Pitch används inte i realtid: för långsam på mobil, arbetar på hela klipp och hittar på toner i brus. `pitchy` kan bli kontroll för enstaka toner. |
| 2026-11-21 | Basregistret (under C3) behöver längre analysfönster eller CQT. Diskanten fungerade vid fastare anslag. |
| 2026-11-16 | Importerade låtar sparas lokalt i IndexedDB som tolkad `Song`, inte som rå MIDI. Inbyggda låtar skrivs i egen textnotation i koden. |
| 2026-11-21 | Planer på två nivåer: `PLAN.md` för hela projektet, `dev-tickets/<ticket>/PLAN.md` för varje arbete enligt metoden i `dev-tickets/README.md`. Allt som behövs för att fortsätta ska stå i filerna, inte i en chatt. |
| 2026-11-23 | Pianoljud: Web Audio direkt med egna sampleladdare, utan Tone.js eller smplr, för att hålla beroendena nere. Samples bundlas i appen så att det fungerar offline i APK:n och på Pages. Ljudet tystas i lyssnande lägen i stället för att filtreras bort ur mikrofonen. |
| 2026-11-23 | Inställningar pausar låten men återupptar den inte vid stängning (minst överraskande). Loopen snäpper inte till takt eller slag eftersom låtmodellen saknar taktinfo. |
| 2026-11-23 | Loopen styrs bara med pinnarna på förloppsraden och en av/på-knapp. "Start här" och "Slut här" togs bort eftersom de förvirrade. Förloppsraden är bara en visning under spel, så den inte flyttas av misstag. |
| 2026-12-27 | Looplinjerna kan bara dras vid paus, så att ett tryck under spel alltid pausar. De snäpper till närmaste notstart eller taktstreck inom 8 px, annars kan en linje strax efter en nots början lämna noten utanför. Kortaste loop är 0,5 s (var 2 s). Vyn står still när loopen ändras på brädet; spelningen börjar vid Start om positionen är utanför. |
| 2026-12-25 | Taket för brusgränsen är −26 dB. Det är det lägsta värdet utan falska toner i tystnadsinspelningen, och skalan känns igen även med tydligt brus. |
| 2026-12-26 | Innan rummet har mätts (de första 2 sekunderna) gäller den högsta brusgränsen, inte den lägsta, så att brus inte ger toner direkt när mikrofonen slås på. |
| 2026-12-25 | Detektorn bedömer varje öppet steg för sig i samma ram, i stället för alla toner tillsammans, så att oktavkontrollen fortsätter att gälla. |
| 2026-12-25 | Bakåt följer webbläsarens historik på alla plattformar. `@capacitor/app` (MIT) kopplar Androids bakåtknapp till den. |
| 2026-12-26 | Ett mörkt utseende i stället för att följa telefonens ljusa eller mörka läge, så att bibliotek och spelskärm hör ihop. |
| 2026-12-26 | Typsnitt under SIL Open Font License 1.1 accepteras som resurser i appen. Licenstexten följer med i bygget. |
| 2026-12-26 | Egen låtkatalog från Mutopia i stället för sökning mot en öppen MIDI-sajt: tydliga licenser (bara public domain och CC BY) och fungerar offline. BitMidi har sök-API men oklara rättigheter. |
| 2026-12-26 | Ackordnamn visas hellre för sällan än fel. Brutna ackord, förminskade och överstigande treklanger, sus- och sextackord får inget namn, eftersom de ofta kan tolkas på flera sätt. Omvändningar visas utan baston (C, inte C/E). |
| 2026-12-26 | Metronomens klick ligger över 5 kHz, ovanför det område där detektorn letar toner, så att mikrofonen inte tar dem för pianotoner. Den hörs i Lyssna och Spela med, inte i Vänta, som saknar jämn puls. |
| 2026-12-26 | Takten läses från MIDI-filens taktart, annars räknas 4/4. Upptakt syns inte i filen och går inte att gissa säkert (prövat mot katalogen), så katalogens låtar har den angiven i `barStarts`. Utan både tempo och taktart visas inga taktstreck. |
| 2026-12-27 | Kända melodier läggs in som egna arrangemang av fria verk. Moderna låtar är skyddade av upphovsrätt och kan inte följa med appen, men går att lägga till som egen MIDI-fil. |
| 2026-12-27 | Pratfilter i `FftVerifier`: en ton räknas bara om två av dess fyra starkaste deltoner håller tonhöjden över fyra tidigare ramar. En slagen sträng gör det, en röst glider. Det går före kalibrering, eftersom pianot i testinspelningarna redan är rätt stämt. Snävare tolerans för stämningen kräver kalibrering: ett piano 20 cent fel tappar annars nästan alla toner. |
| 2026-12-27 | Appikonen är en flygel ovanifrån i elfenben med röd filtremsa på mörkgrön botten (Jerry valde bland tre förslag). Androids startbild använder samma bild, och `public/favicon.svg` är webbens. |
