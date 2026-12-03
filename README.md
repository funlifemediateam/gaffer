# Gaffer · FPL coach

A phone-friendly Fantasy Premier League helper: best line-up, captain, transfers and chip advice for every team in the League of Extraordinary Gentleman, with the reasons behind each pick.

- **The app:** this folder (plain HTML, installable on phones)
- **The data:** `data.json`, refreshed every 3 hours by `.github/workflows/update.yml` running `update.mjs`
- **Change the teams:** edit `TEAM_IDS` and `LEAGUE_ID` at the top of `update.mjs`
- **Refresh now:** Actions tab → "Update FPL data and publish" → Run workflow

Unofficial; uses public Fantasy Premier League data. Not affiliated with the Premier League.
