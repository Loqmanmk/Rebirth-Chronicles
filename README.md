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
- Stats panel: C

## Roadmap

- [x] Step 1 — Project setup, movement, camera, first map (Willowbrook Village)
- [x] Step 2 — Combat: sword attack, slimes, health, fainting
- [x] Step 3 — Magic: 5 elements, mana, spell shrines
- [x] Step 4 — XP, levels, life stages and stats
- [x] Step 5 — Dialogue with choices, villagers that remember
- [x] Step 6 — Save / load (autosave, title screen)
- [x] Step 7 — Chapter 1: A Second Childhood (intro, quests, mini-games, King Slime, ending)
- [ ] Step 8 — Chapter 2: Teen (levels 6-10), academy, first dungeon
- [ ] Step 9 — Trial of Destiny and the 7 guilds
- [ ] Step 10 — New regions and the adult arc

## Project structure

```
src/
  main.ts              game config
  art/textures.ts      placeholder pixel art drawn in code
  world/villageMap.ts  the village map (ground + objects)
  entities/Player.ts   player movement, attack, health
  entities/Slime.ts    enemies: slime, King Slime, straw target
  minigames/           target practice, meditation
  magic/               spell list and spell effects
  systems/progression.ts  levels, ages, stats
  systems/save.ts      save and load (browser storage)
  story/               memory, conversations, chapter 1 objectives and cutscene text
  ui/DialogueBox.ts    the talking window
  scenes/              Boot, Title, Cutscene, Village, UI
```
