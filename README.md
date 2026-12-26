# Rebirth Chronicles

An original 2D action RPG about being reborn in the fantasy world of Aetheria
and growing up there: child, teen, adult, master.

Built with TypeScript + [Phaser 3](https://phaser.io) + Vite.
The world is drawn in 3D with [Three.js](https://threejs.org) (the classic 2D view is still in the pause menu).

## Run the game

```bash
npm install
npm run dev
```

Then open http://localhost:5173

## Accounts

The title screen asks who is playing: **Sign in with Google** (the save is also kept online
and follows you to any device) or **Play as a guest** (the save stays in this browser).
Google sign-in needs a free Firebase project: see [ONLINE_SETUP.md](ONLINE_SETUP.md).
Without it the game works as guest only.

## Controls

- Move: arrow keys, WASD or ZQSD
- Run: hold Shift
- Attack: Space or J (X: change weapon)
- Cast spell: K or F
- Choose spell: 1-5, or R for the next one
- Talk: E (also confirms in conversations; Up/Down or numbers pick an answer)
- Guild technique: G (after joining a guild)
- Bag (materials, gold, equipment): I
- Stats panel: C
- Achievements, daily quests and friends: H
- Friends (gifts, side missions), next to someone you have met: T
- Fish (facing water, lava, the void or the sky) and cook (at a pot): E
- Decorate (at your Homestead): B
- Photo mode (free camera, poses, filters, saves a picture): V
- Dance (funny moves; more are found in the daily chest): L
- Play with a friend (invite, join with a code): O, quick words while playing together: 6 to 0
- Mini-games at the Fairground (with a friend, or alone to practise): O, then Mini-games
- Your pet (look after it, change companion, new name): P
- Music on/off: M, sound effects on/off: N
- World map: Tab
- Pause menu (volume, objective arrow, 3D / 2D view, controls, save and return to title): Esc
- Phones and tablets: on-screen joystick and buttons appear when you touch the screen

## Testing

With `npm run dev`, the title screen has a **Test menu (dev only)** that starts the game at any
point of the story (with the right level, spells, guild and items). It is not in the published game.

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
- [x] Step 13 A — Art polish: detailed characters, terrain edges, animated water and lava, shadows, damage numbers, painted title screen, HUD panels, pause menu
- [x] Step 13 A+ — Test menu, objective arrow and world map, waystones (fast travel), touch controls
- [x] Character creator: name, 4 hair styles, hair colour, skin, outfit, trousers (change it later at a mirror)
- [x] Accounts: sign in with Google or play as a guest, online saves (Firebase)
- [x] 3D test: Willowbrook in 3D, made with Three.js
- [x] 3D, part 1: the whole game in 3D (ground, walls, water, lava, houses, trees, 3D characters and slimes; everything else as standing pictures). View 3D / 2D in the pause menu
- [x] 3D, part 2: 3D models for the buildings and objects of every place (halls, tents, huts, the skyship, gates, fires, crystals...)
- [x] 3D, part 3: every monster and boss in 3D (they walk, fly, flap, flash when hit and fade when beaten)
- [x] 3D, part 4: 3D spell effects (glowing fireballs and water bolts that light up the ground, stone spikes, wind gusts, a column of healing light, glowing monster shots)
- [ ] Step 13 B — Publishing the game online

### More to make the world alive (and to play with friends)

- [x] Step 14 — Day and night, 4 seasons, weather (rain, storms, snow, fog), Winter Festival and Harvest Night (real calendar)
- [x] Step 15 — 61 achievements, 3 daily quests every day, a daily login reward (bigger for days in a row). See them with H
- [x] Step 16 — Friendships with 17 people (T): chat, one gift a day, hearts and secrets; 8 side missions; wildflowers to pick
- [x] Step 17 — Four pets to befriend (P): fox pup, baby slime, library owl, baby drake. They follow you, fight, grow, and each has a talent
- [x] Step 18 — Fishing (12 fish in water, lava, the void and the sky) and cooking (6 recipes, meals that make you stronger for a while)
- [x] Step 19 — Decorate your Homestead (B): 29 things to place, trophies of your victories, cosiness, and friends who visit
- [x] Step 20 — Secrets: 3 hidden bosses with relics, the Golden Slime, 10 buried treasures with riddles; photo mode (V)
- [x] Step 21 — Rebirth: after the story, the Door in the Abyss lets you be born again with one power kept (new game+)
- [x] Step 22 — Online co-op for 2 (O): invite with a 6-digit code or a link, share the monsters, the XP and the loot. Setup: [ONLINE_SETUP.md](ONLINE_SETUP.md)
- [ ] Step 23 — Anime characters made in VRoid Studio (character creator, or Esc > Hero: Classic, Anime boy, Anime girl, Dragon fighter or Moon mage). Done: two boys and two girls. They can be chosen in the character creator (New Game or a mirror) and are kept in the save. They grow up with the story: child, teen and adult proportions from the same file. In co-op, friends see each other's anime hero. Sources to edit in VRoid Studio: `characters/*.vroid`; files the game loads: `public/characters/*.vrm`

### The best version: a lobby, markets and weapons

- [x] Step 24 — The lobby: before playing you see your hero, turn them 360°, change their clothes (6 outfits, 6 colours each), see today's quests, and press PLAY
- [x] Step 25 — Diamonds (with gold as the coins) from missions, daily quests, bosses, treasures and achievements, and the clothes market in the lobby: try anything on before you buy. Diamonds are only earned by playing. Prices: `src/items/market.ts`
- [x] Step 26 — The weapon market: 7 new weapons (daggers, spear, staff, axe, hammer, scythe... and a fish), each with its own speed, reach and moves. Change weapon with X or in the lobby. Numbers and prices: `src/items/weapons.ts`
- [x] Step 27 — Weapon levels 1 to 5: more damage, faster, and a light in 3D from level 3. Paid with gold (and diamonds for the last two) in the market, when the hero is old enough. Prices: `WEAPON_LEVELS` in `src/items/weapons.ts`
- [x] Step 28 — New complete outfits made in VRoid Studio, sold in the market: the Snow bear (girls, with a hood and ears) and the Royal captain (boys), 6 colours each. To add one: a `.vrm` in `public/characters/`, a line in `EXTRA_CLOTHES` (`src/three/animeHero.ts`) and its colours in `src/items/clothes.ts`
- [x] Step 29 — A daily surprise chest in the lobby (gold, diamonds, a new dance or a new colour; every 7th one always has something new) and 10 funny emotes with L: villagers answer, and a friend in co-op sees them. Chances: `src/systems/chest.ts`. To add a dance: a line in `src/items/emotes.ts` and its moves in `src/three/dances.ts`
- [x] Step 30 — Mini-games with a friend at the Fairground (O > Mini-games): slime football, a race and a fishing contest, with prizes for both (the good ones for the first 3 games of a day). They can also be practised alone. The games: `src/minigames/FriendGames.ts`; the place, with its race track: `src/world/fairMap.ts`; prizes: `src/minigames/gameTable.ts`
- [x] Step 31 — Your pet in the lobby, next to your hero (tap it, or P), and 10 little hats in the market (Hats). One hat fits all your pets, you can turn the pet all the way around to see it, and it shows in the game and to your co-op friend. The hats: `src/items/hats.ts` (prices), `src/three/hats.ts` (3D), `src/art/hatArt.ts` (2D)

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
  art/terrain.ts       ground edges, animated tiles, shadows
  art/titleArt.ts      painted title and cutscene backgrounds
  art/playerLook.ts    the hero's look (colours, hair) and name
  items/items.ts       materials, loot, equipment and recipes
  world/               maps: village, academy, undercroft, lunaris, destiny, crossroads, eldra, drake, abyss, homestead, skyhaven, fair (mini-games)
  guilds/              the 7 guilds, techniques, Trial of Destiny scoring, missions
  entities/Player.ts   player movement, attack, health
  entities/Enemy.ts    every enemy: slimes, bats, wisps, sentinels, bosses, the duel
  entities/Companion.ts  Lyra, who fights at your side in the Abyss
  minigames/           target practice, meditation
  magic/               spell list and spell effects
  systems/progression.ts  levels, ages, stats
  systems/save.ts      save and load (browser storage, one slot per account)
  systems/clock.ts     time of day, seasons, weather, festivals
  systems/achievements.ts  achievements, daily quests, login reward
  ui/ProgressPanel.ts  the Your Journey page (H)
  systems/chest.ts     the daily chest: chances and prizes (ui/DailyChest.ts shows it in the lobby)
  items/emotes.ts      the dances (three/dances.ts moves them, world/EmoteShow.ts plays them, ui/EmotePanel.ts is the list)
  three/sky3d.ts       sky, sun and moon, rain and snow, seasons in 3D
  world/festivals.ts   festival decorations
  story/friends.ts     friendships, gifts and side missions
  systems/secrets.ts   legends, Golden Slime, buried treasures (story/secretHooks.ts wakes them)
  ui/PhotoMode.ts      photo mode
  online/account.ts    Google sign-in, guests, online saves
  online/coop.ts       co-op: rooms and the direct connection between two players
  coop/                the friend in your world, shared monsters (ui/CoopPanel.ts is the menu)
  systems/rebirth.ts   new lives: powers kept, what is remembered, tougher monsters (scenes/RebirthScene.ts)
  systems/decor.ts     decorations, prices, cosiness (world/HomeDecor.ts places them, ui/DecorPanel.ts is the list)
  world/visitors.ts    friends who visit your Homestead
  systems/fishing.ts   which fish lives where and when
  minigames/Fishing.ts the fishing mini-game
  minigames/FriendGames.ts  slime football, race, fishing contest (gameTable.ts: invitations and prizes, art/fairArt.ts: pictures)
  systems/cooking.ts   recipes and meal effects (ui/CookPanel.ts is the pot)
  story/pets.ts        the four pets: befriending, levels, the pet menu
  entities/Pet.ts      your pet in the world: following and fighting
  world/flowers.ts     wildflowers to pick, new ones each game day
  world/sideObjects.ts the lost cat, the lost flute...
  online/account.ts    Google sign-in, guest play, online saves (Firebase)
  three/World3D.ts     the 3D view: draws the running 2D world in 3D every frame
  three/terrain3d.ts   3D ground, walls, water and lava from the map tiles
  three/models.ts      low-poly 3D models built in code (characters, slimes, houses, trees...)
  three/buildings.ts   3D buildings and objects of every map
  three/monsters.ts    3D monsters and bosses
  story/               memory, conversations, objectives and events of each chapter
  ui/DialogueBox.ts    the talking window
  ui/BagPanels.ts      the bag (I) and the workbench
  ui/PauseMenu.ts      the pause menu (Esc)
  ui/WorldMapPanel.ts  the world map (Tab)
  ui/ObjectiveMarker.ts the objective arrow and marker
  ui/TravelPanel.ts    waystone travel
  ui/TouchControls.ts  joystick and buttons for touch screens
  dev/presets.ts       the test menu (development only)
  scenes/              Boot, Title, Creator, Cutscene, World (any map), UI
```
