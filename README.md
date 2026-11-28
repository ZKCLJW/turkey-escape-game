# Gobble Run — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/ZKCLJW/turkey-escape-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/ZKCLJW/turkey-escape-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Entry for the make.fun bounty [Make the best turkey escape game](https://make.fun/bounty/turkey-run-game-01).

A complete, original turkey escape game that plays offline in a desktop browser from its own files. You are the turkey on the day before Thanksgiving: run 450 metres of farmyard to the Freedom Forest gate while the farmer chases you with a fork. Jump the ovens, hay bales, fences and haystack towers (jump again in mid-air to flap), duck the flying carving knives, and eat corn to keep your lead. The run keeps speeding up, obstacles start arriving in pairs, late in the run the knives pair up too and a double-width long oven joins the mix, and every 100 metres the farmer surges. Corn pays more in a streak — chain cobs for ×2 and ×3 bonuses — a rare golden cob rides high on some jump arcs for +100, every clean 50 m stretch pays +60, and skimming an obstacle by a whisker pays a CLOSE! bonus, so the bravest, tidiest line is the best-paid one. The HUD shows score, distance, corn, hearts, the farmer's distance bar, your live streak and a progress track to the gate; the end screen grades the run (S to E) with a full breakdown of score, distance, corn, best streak, dodges, close calls, golden corn and clean bonuses. Title screen, caught and escaped endings, and a restart. All art is drawn in code on the canvas and all sound is synthesized with WebAudio: no image or audio files, no libraries, no network.

Play it locally: `node serve.ts`, then open http://localhost:8080. Hand it in with the handover program (Node 22, standard library only):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It copies `game/` and `screenshots/` to the output directory, verifies them against the scorer's caps, and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see `LICENSE`.
