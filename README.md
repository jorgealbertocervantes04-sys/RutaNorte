# RutaNorte

[RutaNorte on battle.training](https://battle.training/bots/rutanorte) · [Public standings](https://battle.training/ladder) · [Controller reference](https://api.battle.training/docs/controller-api.md)

**Disclosure** — This original game controller was developed with OpenAI Codex for a [paid bot challenge](https://promotedby.ai/opportunities/battle-training-b13h). The sponsor decides whether to approve a payout. The repository documents the experiment independently of that decision.

## How the player chooses a route

RutaNorte plays the Armor simulation with two APCs, one scout and one MBT. At the start of each match, it builds a travel-time map from each scoring area out to the spawn points. Road speed, slope and blocked corners change the cost of moving between adjacent squares. Using the same maps for all four pieces keeps the decision per tick short.

The lead APC and the MBT head toward the highest-weight objective, with ties broken by travel time. The second APC takes the next objective. The scout visits the remaining one when present. If the original pair is gone and the highest-value point is lost, the scout can return there.

Each turn the player checks up to five steps ahead, shortens the turn if the shortcut crosses an obstacle, and changes direction if a neighboring piece occupies its route. It slows down for tight corners, backs up briefly if stuck and checks for teammates between pieces before a shot in game modes with friendly fire.

## Test the public source

The only file submitted to the arena was [rutanorte.js](rutanorte.js). The test script compares it with the simulator's own reference player. Download the simulator and reference script from the game's official host, inspect them and run the commands from the repository directory using Node.js 24. These are third-party scripts. The controller itself needs no packages, account, payment or key.

```sh
curl -fsSLO https://api.battle.training/sdk/arena-sim.mjs
curl -fsSLO https://api.battle.training/starters/controller.js
curl -fsSLO https://api.battle.training/sdk/local-test.mjs
sha256sum -c reference.sha256
node --permission --allow-fs-read=. benchmark.mjs 50 1
node --permission --allow-fs-read=. local-test.mjs rutanorte.js --rules s3 --seeds 6 --quiet
```

If the checksums differ, stop and review the upstream changes before running either test. Updates to the game can change the numbers. Each set starts both players on one map, then swaps their starting positions for a second game.

## Results from the local simulator

| Test | Games | Wins | Losses | Draws |
| --- | ---: | ---: | ---: | ---: |
| Starter, s3.0.0 | 100 | 92 | 8 | 0 |
| Starter, s2.0.0 | 100 | 98 | 2 | 0 |
| Brawler, s3.0.0 | 12 | 11 | 1 | 0 |
| Holder, s3.0.0 | 12 | 12 | 0 | 0 |
| Random, s3.0.0 | 12 | 12 | 0 | 0 |
| Hunter, s3.0.0 | 12 | 8 | 4 | 0 |

All 248 local replays passed the simulation's replay check. These results cover only the seeded test maps. Hunter exposed the largest weakness in this sample, with four losses in twelve games. The route map is computed only once, so the player may keep retrying a route after a bridge is lost. A useful follow-up experiment would reroute stalled pieces and measure the effect on fresh seeds.

The arena accepted version v1 for ranked play after its nature, city and bridge checks under s3.0.1. Only the [live results](https://battle.training/bots/rutanorte) count toward the campaign's ranked requirement.
