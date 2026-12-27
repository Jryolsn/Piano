# Backlogg

Idéer och saker som bör fixas, oavsett om arbetet sker i Claude-appen, i Claude Code, med andra
AI-verktyg eller för hand. En rad per punkt, kort nog att förstå utan sammanhang.

Så används filen:
- Nya idéer och buggar läggs under **Idéer** eller **Att göra**, med datum (2026-11-21).
- **Att göra** är ordnad efter prioritet, viktigast först.
- När arbetet på en punkt börjar blir den en ticket i `dev-tickets/` (se `dev-tickets/INDEX.md`)
  och punkten tas bort härifrån. Det som är klart syns i ticketen och i git, inte här.

## Att göra

- 2026-11-21 — Bättre detektering i basen (under C3): längre analysfönster eller CQT.
- 2026-12-27 — Kort, frivilligt mikrofontest som mäter pianots stämning och nivå. Behövs mest för akustiska pianon: detekteringen klarar ungefär 30 cent fel stämning.
- 2026-12-27 — Prova pratfiltret mot en inspelning av tal i samma rum som pianot, och mot ett akustiskt piano, vars strängar kan sväva mer.
- 2026-11-21 — Mikrofonspike del 2: `getUserMedia` och latens i Capacitor-appen på Android.
- 2026-11-21 — Spela in tagningen med höga toner igen, med fastare anslag.

## Idéer

- 2026-12-26 — Appikon och startbild på Android i samma stil som appen (nu Capacitors standard).
