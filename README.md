# Ember Wastes 2

A single-player 3D fantasy action RPG for Windows and the browser, written in TypeScript with [Three.js](https://threejs.org).
You play one fully explorable starting zone, the **Ember Wastes**: a red-rock desert on the east coast of a continent,
home to the orc clans and a sea-faring troll tribe.

This is the upgrade to **[Ember Wastes](https://github.com/aoancea/ember-wastes)**, the original Python/Ursina game. The world,
quests, items, classes and combat rules are the same. The engine, art, effects and interface were rebuilt from scratch.

⏱ **The whole game was built in about 46 minutes** with [Claude Code](https://claude.com/claude-code) (Claude Opus 5.6).

![Ember Wastes 2 gameplay](docs/gameplay.gif)

▶ **[Watch the full 3-minute gameplay video with sound](https://github.com/aoancea/ember-wastes-v2/raw/main/docs/gameplay.mp4)**

| | |
|---|---|
| ![Redtusk Post in the morning](docs/screenshots/redtusk.jpg) | ![Scorchspine Ridge](docs/screenshots/scorchspine.jpg) |
| ![Character creation](docs/screenshots/character_creation.jpg) | ![Quest dialogue](docs/screenshots/quest_dialogue.jpg) |
| ![Brineclaw Shore at dusk](docs/screenshots/coast_dusk.jpg) | ![Ashfang Hollow at night](docs/screenshots/ashfang_night.jpg) |
| ![Grakk the Tunnelmaw](docs/screenshots/grakk_boss.jpg) | ![World map](docs/screenshots/world_map.jpg) |

## What changed from the original

| | [Ember Wastes](https://github.com/aoancea/ember-wastes) | Ember Wastes 2 |
|---|---|---|
| Built with | Python, Ursina | TypeScript, Three.js, Vite |
| Runs in | a Windows window | its own Windows window, or the browser |
| Ground, rocks, plants | flat-shaded, generated | photo-scanned textures and models |
| Characters | blocky rigs | smooth sculpted bodies with full animation and visible gear |
| Light | basic shading and fog | sun shadows, ambient occlusion, light shafts, bloom, lit campfires |
| Hollowfang Mine | tile corridors | one continuous cave with crystals, torches and a boss arena |
| Interface | simple panels | new HUD, 3D-rendered item icons and portraits, relief map |
| Quests, items, classes, balance data | `data/*.json` | the same files |

## Download and play (Windows, nothing to install)

1. Download **`EmberWastes2-v…-windows-x64.zip`** from the
   [latest release](https://github.com/aoancea/ember-wastes-v2/releases/latest).
2. Right-click the zip and choose **Extract All**.
3. Open the extracted `EmberWastes2` folder and double-click **`EmberWastes2.exe`**.

The game isn't code-signed, so Windows may show *"Windows protected your PC"*. Click **More info → Run anyway**.
For full screen, use **Settings → Full screen**, `F11` or `Alt+Enter`. The game remembers your choice.

To run it in your browser from source instead, see [Setup](#setup) below.

## Features

- **An open zone of about 640 x 770 units** with seven regions: Ashfang Hollow (orc start), Saltroot Isles (troll start),
  Redtusk Post (hub town), Scorchspine Ridge, Brineclaw Shore, the Hollowfang Mine dungeon and the Ironmaw Gate.
- **A detailed landscape**: canyons, mesas, dry riverbeds, moving grass, quiver trees, beaches and islands, an animated sea,
  and a full day/night cycle with stars and moon.
- **Races and classes**: Orc or Troll, then Warrior (rage), Hunter (mana, ranged, pet) or Shaman (mana, spells, totem).
  Each class has 5 abilities with cooldowns, unlocked at levels 1/2/4/6/8 and upgradable in ranks at the trainer.
- **Levels 1-10**: stat growth per class, level-up effect and fanfare, XP from kills and quests.
- **Combat**: tab and click targeting, auto-attack, aggro radius, leashing, respawns, floating numbers, telegraphed boss
  attacks, 13 enemy types and 2 multi-phase bosses (Grakk the Tunnelmaw and the Warlord).
- **21 quests** (17 per character): kill, collect, deliver, explore and escort, with a story that ends at the Ironmaw Gate.
- **Loot and gear**: common/uncommon/rare items, 5 equipment slots that change your character's appearance, bags,
  vendors and gold.
- **UI**: unit frames, target frame, hotbar, XP bar, cast bar, nameplates, quest tracker, quest log, bags, character
  sheet, circular minimap and world map, main menu, character creation with a 3D preview, pause menu, settings, and save/load.

![Character sheet and bags](docs/screenshots/gear_and_bags.jpg)

## Requirements

The Windows download needs only Windows 10 or 11 (64-bit). To run from source:

- [Node.js](https://nodejs.org) **22.18 or newer** (developed with 26)
- A current browser with WebGL 2 and hardware acceleration (tested in Chrome on Windows 11)
- A dedicated graphics card is recommended. There are four quality levels for slower machines.

## Setup

```bat
git clone https://github.com/aoancea/ember-wastes-v2.git
cd ember-wastes-v2
npm install --legacy-peer-deps
```

## Run

| Command | What it does |
|---|---|
| `Play.bat` | build once if needed, start the game and open the browser |
| `Play.bat --no-open` | the same, without opening the browser |
| `npm run dev` | development server with live reload at `http://localhost:5173` |
| `npm run build`, then `node serve.mjs` | build and play the optimized version at `http://localhost:5180` (works on any system) |
| `npm run typecheck` | check the types |
| `npm run package:win` | build the Windows download, see [below](#building-the-windows-package) |

Add `?q=low`, `medium`, `high` or `ultra` to the address to override the graphics quality. After pulling new code, run
`npm run build` so that `Play.bat` uses it.

## Controls

| Input | Action |
|---|---|
| `W A S D` / arrow keys | move (relative to the camera); `Q`/`E` also strafe |
| hold **Right mouse** + drag | rotate the camera and turn your character |
| hold **Left mouse** + drag | rotate the camera only |
| both mouse buttons | run forward |
| mouse wheel | zoom |
| `Space` | jump |
| hold `Shift` | walk |
| **Left click** | select a target, talk to an NPC, loot a corpse or use a quest object |
| **Right click** | the same, and attack |
| `Tab` / `Shift+Tab` | cycle hostile targets |
| `1`-`5` | abilities |
| `6` / `7` | potion / food and drink |
| `R` | toggle auto-attack on the current target |
| `F` | interact with the nearest NPC, corpse or quest object; again to take all loot |
| `B` / `C` / `L` / `M` | bags / character / quest log / world map |
| `F5` | quick save |
| `Alt+Enter` | full screen on/off, also in **Settings** (`F11` works too) |
| `Esc` | close the windows, clear the target, or open the pause menu |

## Getting started

1. **New Game**: pick Orc or Troll, a class, a look and a name.
2. Orcs start in **Ashfang Hollow** (south-west canyon). Talk to **Chieftain Ghorvash** (golden `!`).
   Trolls start on the **Saltroot Isles** (south-east islands). Talk to **Elder Wazuko**.
3. After the starting chain (about level 3) you are sent to **Redtusk Post**, the crossroads town. There you'll find:
   - **Overseer Kazreth**, the main story giver
   - class trainers for new abilities and ranks: **Warmaster Koltrak** (Warrior), **Huntmaster Sika** (Hunter) and
     **Seer Makuna** (Shaman)
   - vendors: **Quartermaster Hesk** (arms, armor, potions) and **Mama Oshra** (inn: food, drink, potions)
4. The story then takes you east to the burned caravan, north-east to **Brineclaw Shore**, north-west up
   **Scorchspine Ridge** into the **Hollowfang Mine** to face Grakk, and finally north to the **Ironmaw Gate**.

Tips: eat and drink out of combat (`7`), keep a couple of potions for bosses (`6`), and step out of glowing ground circles,
which mark incoming boss attacks. Grey-named enemies give no XP.

## Saving

- The game saves by itself every 90 seconds, when you return to the main menu and when you close the page. `F5` or
  **Esc → Save Game** saves right away.
- **Continue** on the main menu loads the most recent save; **Load Game** lists all of them.
- The Windows download keeps saves and settings in `%APPDATA%\Ember Wastes 2`.
- In the browser they are kept in its storage for `localhost:5180`. Clearing that site's data deletes them, and
  another browser won't see them. Saves from the original game can't be imported.

## Editing the game data

All balance and content data is plain JSON in `data/`, in the same format as the original game:

| File | Contents |
|---|---|
| `classes.json` | base stats, how stats convert to health/mana/attack power/crit/spell power, ability list, starting gear |
| `levels.json` | XP table, kill XP formula, **level-up stat gains per class**, difficulty colours |
| `abilities.json` | every ability: cost, cooldown, range, cast time, unlock level, ranks and trainer prices |
| `enemies.json` | enemy types (level-1 stats), per-level scaling, abilities and loot tables |
| `items.json` | all items: slot, rarity, level, stats, weapon damage and speed, prices, vendor/drop flags |
| `npcs.json` | NPC names, positions, looks, greetings, vendor stock and trainer class |
| `quests.json` | quests (text, objectives, rewards, prerequisites) and clickable quest objects |
| `zones.json` | regions, landmarks, terrain features, building layouts and enemy spawn tables |

`npm run dev` picks up changes when the page reloads. For `Play.bat`, run `npm run build` after editing. Enemy stats scale as
`hp * (1 + hp_growth * (level - 1))` (and similarly for damage and armor), so you balance level 1 and the growth factors.
If you change terrain features in `zones.json`, also run `npm run assets:terrain`.

## Rebuilding the art

The finished assets are in `public/`, so you only need this to change them.

| Command | What it does |
|---|---|
| `npm run assets:sculpt` | sculpt the characters and creatures (`public/models/chars.bin`) |
| `npm run assets:terrain` | bake the terrain |
| `node tools/bake-mine.ts` | bake the Hollowfang Mine |
| `npm run assets:fetch`, then `npm run assets:pack` | download the Poly Haven sources (about 400 MB) and pack textures and models |

## Building the Windows package

This makes the zip with `EmberWastes2.exe` that players download. You need Windows, the [Setup](#setup) steps done and an
internet connection.

1. Raise the version, for example `npm version 2.2.0 --no-git-tag-version`. It ends up in the file name and in the exe.
2. Run `npm run package:win`. The first run also downloads [Electron](https://www.electronjs.org), which is over 100 MB.
3. Test the result by running `release/EmberWastes2/EmberWastes2.exe`.
4. The file to share is **`release/EmberWastes2-v<version>-windows-x64.zip`**.

To publish it, commit and push first, then on GitHub open **Releases → Draft a new release**, create the tag `v<version>`, attach
the zip and choose **Publish release**. The download link at the top of this page always leads to the latest release.

How it works: `tools/package-win.mjs` builds the game with Vite, adds the window code from `desktop/`, and packs both with
Electron, which contains its own browser engine. That's why players don't need anything installed, and why the zip is about 195 MB.
The Electron version is set at the top of that script, and the icon is drawn from `desktop/icon.svg`. The `release/` folder is
emptied on every run and isn't committed.

## Testing

`tools/tests/` contains scripted play-throughs that drive the real game in Chrome, run checks and save screenshots to
`shots/`. They need Chrome in its default Windows location and `npm run dev` running in another window.

| Test | Covers |
|---|---|
| `quests <race> <class>` | the whole quest line to victory, then save and load (uses teleports and instant kills) |
| `combat [class]` | every ability of each class on real enemies, loot |
| `mine` | the walk through Hollowfang, Grakk's two phases, death and release |
| `input` | real keyboard and mouse: movement, camera, a fair fight, loot, vendor, trainer, swimming, pause, continue |
| `ui` | menus, character creation, dialogue, bags, character sheet, quest log, map, frame rate |
| `regions`, `look` | screenshots of the regions and the character classes |

Example: `node tools/play.mjs tools/tests/quests.mjs orc warrior`

The images above come from `tools/media/screenshots.mjs` and `tools/media/record.mjs`. In the video a scripted player plays in
real time. It skips ahead between chapters, it is kept alive in the later fights, and the boss fight is shortened.

## Project structure

```
index.html, src/main.ts   entry point and frame loop
src/engine/        world.ts (loading, scattering, grass), terrain.ts, sky.ts (day/night), materials.ts, fx.ts (particles, lights),
                   post.ts (post-processing, quality levels), collision.ts
src/art/           chars.ts and anim.ts (characters and animation), build.ts and structures.ts (buildings and props)
src/game/          game.ts (loop, camera, input, saves), player.ts, enemy.ts (AI, bosses), unit.ts (movement, auras),
                   allies.ts (NPCs, quests, escort, pet, totem), mine.ts and mine-shape.ts (dungeon), vfx.ts, audio.ts, data.ts
src/ui/            ui.ts (HUD, windows, menus, maps), icons.ts (3D item icons and portraits), style.css
src/dev.ts         test hooks, loaded only with ?dev in the address
data/              editable JSON content
public/            packed textures, models, baked world and sounds
tools/             asset pipeline, tests and media scripts
desktop/           window, full screen and icon of the Windows download
serve.mjs          small local web server used by Play.bat
```

## Performance notes

- Characters are sculpted and the terrain is baked ahead of time, so nothing heavy is generated at start-up.
- Scanned models have lower-detail versions for distance, and enemies far from you are hidden and don't run AI.
- On the development machine (RTX 5070 Ti) the game runs at about 160 FPS at 1600x900. It hasn't been tested on slower
  hardware. If your frame rate is low, lower **Settings → Graphics quality**.

## Troubleshooting

- **"Ember Wastes needs WebGL 2", or a very low frame rate**: turn on hardware acceleration in your browser and update your
  graphics driver.
- **`Play.bat` says Node.js is needed**: install it from [nodejs.org](https://nodejs.org), then open the file again.
- **No sound**: click once in the page (browsers block sound until then) and check the volume sliders in Settings.
- **A quest NPC is missing its `!`**: check the level and prerequisites in the quest log. Some quests need earlier quests
  first.

## Credits and license

Textures and scanned rocks, plants and props come from [Poly Haven](https://polyhaven.com) (CC0). Characters, creatures,
buildings, terrain, icons and sounds are generated by code. Fonts: Cinzel and Alegreya Sans (SIL Open Font License). Built with
three.js, postprocessing, n8ao, Vite and, for the Windows download, Electron. All names, characters, places and quests are original.

The code is licensed under the [Apache License 2.0](LICENSE).
