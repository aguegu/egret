# Models, sounds and music: where from

**First, make it in code.** A submarine is a capsule, a box and a few discs; a
tree is a ball on a stick; mist, water and sky are colours. Engines, wind and
chimes come from Web Audio's oscillators and noise. It weighs nothing, needs no
licence, looks of a piece, and is the maker's own. Fetch what code does badly:
the player, usually, and the music.

Terms as read in December 2026. They change: **read the licence on the page of
the very thing you take**, on the day.

| Where | What | Licence |
|---|---|---|
| [Kenney](https://kenney.nl/assets) | 3D models, sound effects, pictures, buttons | CC0 |
| [KayKit](https://kaylousberg.itch.io) | 3D characters and places, glTF | CC0 for the free pack we read (Adventurers); see each |
| [Quaternius](https://quaternius.com) | 3D models, many animated | CC0, or its own QAL: free in a game, no credit, but the files not to be passed on by themselves |
| [Poly Pizza](https://poly.pizza) | Low-poly 3D models from many makers, one by one | Each its own, by the model. Egret's plane is CC BY |
| [Poly Haven](https://polyhaven.com) | Skies, ground, some models; big files | CC0 |
| [ambientCG](https://ambientcg.com) | Ground and wall pictures | CC0 |
| [OpenGameArt](https://opengameart.org) | All kinds, sounds and music too | Each its own: CC0, CC BY, CC BY-SA, GPL and more |
| [Freesound](https://freesound.org) | Recorded sounds; an account to download | Each its own: CC0, CC BY, CC BY-NC |
| [jsfxr](https://sfxr.me) | Makes game sounds: jumps, coins, bangs | Its page says free, commercial use too |
| [Incompetech](https://incompetech.com/music/royalty-free/) | Music by Kevin MacLeod, by mood | CC BY 4.0: credit in his words |
| [Free Music Archive](https://freemusicarchive.org) | Music from many | Each its own: some allow no changes, or no commercial use |

## What the licences ask

- **CC0**: nothing. Credit anyway: it's kind, and you'll know where it came from.
- **CC BY**: the title, the maker, a link, the licence, and that you changed it if you did. Where a player can see it, not only in the code.
- **CC BY-SA**, **GPL**: what you make from it goes under the same. Ask the maker first.
- **CC BY-NC**: no money made, ever. Ask the maker first.
- **CC BY-ND**: not to be changed. Leave it: a game nearly always changes something.
- **"Free", "royalty-free", or nothing said**: that's not a licence. Find the terms, or leave it.

A public repo passes the files on. Where that isn't allowed (QAL, some
"royalty-free" music), take another, or ask the maker.

Never: things ripped from other games, films or brands, or songs people know.
Not for a child's game made for fun either.

## Taking one

1. Show the maker two or three, with pictures or links, and let them choose.
2. Download it into the project (`public/models/`, `public/sounds/`). Never load it from someone else's site as the game runs: it breaks, and it tells that site who plays.
3. The same minute, write it into `CREDITS.md`: title, maker, link, licence, the date, what was changed. Put CC BY ones in the game's menu.
4. Models: `.glb` is easiest, by three's `GLTFLoader`. Look at it from all sides, and turn it so its nose points your way. Under 1 MB and some 10,000 triangles is plenty for a phone.
5. Sounds: MP3 plays everywhere. A loop shouldn't click where it joins. Music under 3 MB, streamed by an `<audio>` element, not unpacked whole.
6. If you can't open a page or find its licence, say so and ask the maker to look. Don't guess.
