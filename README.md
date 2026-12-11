# roguelike-deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/canvascn00-crypto/roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/canvascn00-crypto/roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

## 🏮 Lumen Depths — a roguelike deckbuilder

The lighthouse drowned a hundred years ago, but its light still burns — stolen, at the
bottom of a bioluminescent trench. You are the last lantern-keeper. Descend a branching
route of fights, elites, shops, rests and strange mysteries, build a deck of light-and-tide
cards, and take the light back from **the Hollow Leviathan**.

An original entry for make.fun's [“Make the best roguelike deckbuilder game”](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
bounty — original theme, names, cards and hand-drawn SVG creatures; no libraries, no assets,
no network requests.

### What's in the run

- **Branching map** — 8 depths of combat / elite / rest / shop / mystery nodes, all roads
  ending at the boss. Every run's route and encounters differ.
- **Turn-based card combat** — 3 Energy, a 5-card hand, draw/discard/exhaust piles, and
  enemies that telegraph their intent (attack, guard, surge, expose, venom) before they act.
- **25 original cards** — attacks, skills and powers across common/uncommon/rare, with Ward
  (block), Exposed (take +50%), Dimmed (deal −25%), Venom, Surge and multi-hit / area effects.
  Every card can be upgraded.
- **Deck building** — pick 1 of 3 cards after each fight (or skip to stay lean), buy cards
  and card removal at the Shell Merchant, upgrade or rest at quiet ledges.
- **8 relics & 4 potions** — elites drop relics (Ember Lantern, Sunken Anchor, Tide Bell…);
  potions are usable mid-fight from the top bar.
- **9 enemy types + boss** — Drift Jellies, Lantern Crabs, Gloom Anglers, the Drowned
  Warden and the Hollow Leviathan, each with its own move pattern and SVG portrait.
- **Events with choices**, gold economy, win/lose screens with a full run summary,
  WebAudio sound effects, keyboard play (1–9 play cards, E ends the turn).

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server works too — `game/index.html` is plain HTML/CSS/JS and plays fully
offline in desktop Chrome. Screenshot states: `?shot=combat|map|reward&seed=1`.

To hand the entry in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node 22+, standard library only. MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
