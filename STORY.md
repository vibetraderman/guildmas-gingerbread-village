# Gingerbread Village — story bible

Unofficial fan project for Factory's [12 Days of Guildmas](https://factory.com/guildmas), Stop O.
The village is ours; the event, the stamps, the Droid crew and the player code are Factory's.

## Premise

Gingerbread Village is the northern outpost of the **Droid Express**, built on the flat top of **Kettlefall Peak**.
Six workshops keep the last stretch of the gift run moving. A stream leaves the plateau as a waterfall, drops into the valley, and nobody has ever agreed on who is in charge.

- **Where:** high peak, above the clouds. Waterfall on the near face, stream below, open sky above.
- **When:** the twelve days of the event, Dec 1–12.
- **Who:** five droids, eight villagers, three cats, one dog, more birds than anyone counted, one deer, one rabbit.
- **Mood:** cozy, dry, slightly tired. Warm windows against cold air. Nothing is urgent except the post.

## Tone

| Do | Don't |
|---|---|
| Dry understatement ("Nobody has told him about the backlog") | Quips, memes, exclamation marks |
| Small, specific work (piping icing, sorting letters) | Epic stakes, chosen-one plots |
| Snow, sugar, woodsmoke, distance | Violence, danger, peril for the village |
| Secular winter warmth | Religious ritual or doctrine |

## The village

| Place | Keeper | What happens there |
|---|---|---|
| Mrs. Crumb's Bakery | The Night Owl | Ovens run midnight to dawn, when the dough behaves. First loaf goes to the snowman. |
| The Icing Workshop | The Foreman | Scallops, gumdrops, arguments about sprinkles. Build order and materials live here. |
| Peppermint Cottage | the kettle | Best view of the waterfall. Take a cup, say nothing. |
| Candy Cane Post | The Wrapper | Every parcel boxed, papered, ribboned and checked a third time. |
| Gumdrop Hall | The Dispatcher | The board, the start, and the agenda that is never one item. |
| The Sugarplum Inn | The Closer | Guest list, scores, reports, cocoa, gumdrops at check-in. |
| The village gate | nobody, officially | Two candy canes, one banner, the widest path on the peak. |
| Snowman on plaza duty | himself | Fed daily by the bakery; robbed daily by the birds. |

## Residents (NPCs)

Humans: baker (carrying a tray), icing piper, postmaster, skater on the rink, woodcutter, child with a sled, lamplighter, innkeeper sweeping, farmer, shepherd, skier, two skaters, two snowball throwers, two snowman builders, two kids running, three carolers, musician, two dancers, stall vendor, two farmhands, shoveler, two hockey players, sledder, sleigh driver, four campers, pilot, bridge keeper.
Pets and livestock: two dogs (one follows the sled, one works the farm), four cats, eight sheep, two cows, four pigs, ten chickens, two horses, a reindeer.
Birds: two perched (arch, bakery roof), two circling the peak.
Others: deer at the treeline, rabbit between the bushes.

Each resident is doing one small, repeatable job. Nobody waits for the player; the village works whether or not anyone is watching.

## Grounds

| Zone | What is there |
|---|---|
| Plaza | lit tree, festival stalls, bunting, brazier, stage, gift pile, garlands, candy-cane path |
| East farm | barn, silo, two crop patches, scarecrow, fenced field, hay bales, trough, barrel, coop |
| Rim | waterfall off the western edge, stream on the terrace below |
| East rim | long bridge to a flat mesa on the far peak, carriage and rider traffic |
| North | watchtower with a lit lantern and a flag |
| South-west | helipad with a parked helicopter, windsock and pilot; approach kept clear of trees and props |
| Camps | two camps with tents, log seats, marshmallow sticks and a live fire |

## Audio

- **Music:** procedural pad chords (D – Bm – G – A), sparse pentatonic bells, a public-domain carol, low wind, distant water.
- **SFX:** soft bell on select, muted chime on UI, filtered noise for snow toggle.
- **Rules:** no samples, no downloads, no autoplay. Audio starts muted and only after a gesture.
- Everything is synthesised in `audio.js`; there are no audio files in the repo.

## Content boundaries

Gingerbread history is real and mixed: medieval Lebkuchen and guild bakers, Hansel and Gretel (1812), Victorian Christmas, German and Scandinavian and Polish and Russian traditions. It is **not** inherently religious, and it is not one culture's property.

Safe to use:

- snow, workshops, markets, gifts, bells, horses, woodsmoke, baking, posting letters
- regional names used accurately: Lebkuchen, Pepparkakor, Pierniki, Pryaniki, Speculaas
- Santa / North Pole / naughty-or-nice as secular, commercial winter fiction

Handle with care:

- **The witch's house (Hexenhaus).** Academic readings treat some fairy-tale witch depictions as ethnic caricature. Keep any witch playful and abstract; never give her real-world ethnic features, and never touch "eats children" as symbolism.
- **Religious framing.** Keep the village secular-winter. No nativity, no mass, no saints, no denomination.

Do not use:

- Sinterklaas / Zwarte Piet imagery (blackface controversy)
- living traditions as decoration (Día de Muertos, Kwanzaa, etc.)
- "ginger" as a comment on people (UK slur for red hair; unrelated to gingerbread)
- Factory's event canon as editable: stamps, crew names, voucher copy, finale rules, player code
- the player code anywhere public

## Canon rules

1. The village never explains the joke.
2. The droids are colleagues, not servants, and not comic relief.
3. Weather is a character; it is always snowing a little.
4. Every object is edible, except the ones that are clearly not.
5. The waterfall is louder than the conversation.

## Files

| File | Holds |
|---|---|
| `story.js` | village charter, house copy, NPC lines, audio notes |
| `world.js` | terrain, waterfall, stream, sky, aurora, clouds |
| `village.js` | houses, props, lamps, NPC rigs and animation |
| `audio.js` | procedural music and SFX |
| `assets.js` | textures, materials, geometry helpers, merge/bake |
