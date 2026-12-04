# BFFFMAP

Website for **Battle For Fanny, Flower, Match, and Pencil**.

## Real accounts

See **[SETUP.md](SETUP.md)** for Firebase Auth + Firestore (works on GitHub Pages).

- Web API keys in `js/config.js` are **public by design**
- Protection is **Firestore security rules** (`firestore.rules`)
- Never commit a Firebase **service account** JSON
- Admin = your Auth UID in `adminUid` + the same UID in rules

Until Firebase is configured, the site runs in **local demo mode** (per-browser only).

## Structure

- `index.html`, `characters.html`, `teams.html`, `episodes.html`, `vote.html`, `account.html`
- `teams/` team rosters · `characters/` bios · `assets/characters/` icons
- `js/auth.js` · `js/config.js` · `firestore.rules`
