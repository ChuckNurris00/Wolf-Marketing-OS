# Übergabe

## Erster Start
1. https://wolf-marketing-os.vercel.app/login?mode=signup aufrufen, Konto anlegen, Mail bestätigen.
2. Unter /setup den Einrichtungscode eingeben, den Joel im Chat bekommen hat (30 Tage gültig, einmalig). Danach ist das Konto Owner aller 4 Firmen der „Wolf Pilotgruppe“.
3. Firma „Wolf Smart Energy“ wählen, Kampagne „Daimlerstraße“ anlegen.

## Von Joel benötigt
1. **Supabase → Authentication → URL Configuration**: Site URL `https://wolf-marketing-os.vercel.app`, Redirect URL `https://wolf-marketing-os.vercel.app/**`. Ohne das führen Bestätigungsmails auf localhost.
2. **Supabase Secret Key** (Settings → API Keys → Secret key) in Vercel als `SUPABASE_SECRET_KEY` (Production, sensitive) eintragen. Damit läuft der Worker.
3. **Anthropic API Key** in Vercel als `ANTHROPIC_API_KEY` eintragen und in der Anthropic Console ein Ausgabenlimit setzen. Ohne Key bleiben KI-Jobs „blockiert“, alles andere läuft.
4. Danach in Vercel einmal „Redeploy“.
5. Inhalte für Wolf Smart Energy: Impressum/Datenschutz-Texte, Logo/Farben, Telefonnummer.
6. Bestätigen: PLZ-Regel für die Region (aktuell nur 53757), Pilotbudget, Flyer-Auflage, Verteilteam.
7. Entscheiden: Vier-Augen-Freigabe an oder aus (aktuell aus, Selbstfreigabe wird protokolliert).
8. Empfehlung: GitHub-Repo auf privat stellen.
9. Optional: eigene Domain (z. B. aktion.wolf-smart-energy.de) in Vercel verbinden.

## Betrieb
- Code: github.com/ChuckNurris00/Wolf-Marketing-OS, Push auf `main` deployt automatisch.
- Lokal: `npm i`, `npx supabase start`, `.env.local` nach `.env.example`, `npm run dev`; Tests `npm run test:db`.
- Architekturentscheidungen: docs/adr/.
