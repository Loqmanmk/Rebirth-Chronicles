# Rebirth Chronicles

An original 2D action RPG about being reborn in the fantasy world of Aetheria
and growing up there: child, teen, adult, master.

Built with TypeScript + [Phaser 3](https://phaser.io) + Vite.

## Run the game

```bash
npm install
npm run dev
```

Then open http://localhost:5173

## Controls

- Move: arrow keys, WASD or ZQSD
- Run: hold Shift
- Sword: Space or J
- Cast spell: K or F
- Choose spell: 1-5, or R for the next one
- Talk: E (also confirms in conversations; Up/Down or numbers pick an answer)
- Guild technique: G (after joining a guild)
- Bag (materials, gold, equipment): I
- Stats panel: C
- Music on/off: M, sound effects on/off: N

## Roadmap

- [x] Step 1 — Project setup, movement, camera, first map (Willowbrook Village)
- [x] Step 2 — Combat: sword attack, slimes, health, fainting
- [x] Step 3 — Magic: 5 elements, mana, spell shrines
- [x] Step 4 — XP, levels, life stages and stats
- [x] Step 5 — Dialogue with choices, villagers that remember
- [x] Step 6 — Save / load (autosave, title screen)
- [x] Step 7 — Chapter 1: A Second Childhood (intro, quests, mini-games, King Slime, ending)
- [x] Step 8 — Chapter 2: The Academy (new maps, trial, duel, the Undercroft dungeon, Crystal Golem, ending)
- [x] Step 9 — Chapter 3: Lunaris City, the Trial of Destiny, 7 guilds (bonuses, techniques, ranks, missions)
- [x] Step 10 — Chapter 4: Echoes of the First Life (Wildlands, Eldra Woods, Drake Peaks, 2 bosses, memory fragments, the Pale Stranger)
- [x] Step 11 — Chapter 5: The Abyss (Lyra as companion, final boss, three endings and epilogue), sound effects and music
- [x] Step 12 — The Master Years: materials and gold, crafting 12 pieces of gear, your Homestead, 3 apprentices, Sky Haven and the Stormwyrm
- [ ] Step 13 — Art polish and publishing the game online

## Project structure

```
src/
  main.ts              game config
  art/textures.ts      placeholder pixel art drawn in code
  art/chapter2Art.ts   academy, dungeon, new enemies and characters
  art/chapter3Art.ts   Lunaris City, Hall of Destiny, guild pavilions and emblems
  art/chapter4Art.ts   Wildlands, forest, mountain, new monsters and bosses
  art/chapter5Art.ts   the Abyss, its monsters, the Hollow One and the Door
  audio/sound.ts       sound effects and music, made in the browser (no audio files)
  art/masterArt.ts     items, homestead, Sky Haven, apprentices
  items/items.ts       materials, loot, equipment and recipes
  world/               maps: village, academy, undercroft, lunaris, destiny, crossroads, eldra, drake, abyss, homestead, skyhaven
  guilds/              the 7 guilds, techniques, Trial of Destiny scoring, missions
  entities/Player.ts   player movement, attack, health
  entities/Enemy.ts    every enemy: slimes, bats, wisps, sentinels, bosses, the duel
  entities/Companion.ts  Lyra, who fights at your side in the Abyss
  minigames/           target practice, meditation
  magic/               spell list and spell effects
  systems/progression.ts  levels, ages, stats
  systems/save.ts      save and load (browser storage)
  story/               memory, conversations, objectives and events of each chapter
  ui/DialogueBox.ts    the talking window
  ui/BagPanels.ts      the bag (I) and the workbench
  scenes/              Boot, Title, Cutscene, World (any map), UI
```
