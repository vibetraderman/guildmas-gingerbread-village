/**
 * Story bible data for Gingerbread Village.
 * Fan project for Factory's 12 Days of Guildmas — keep tone cozy, secular, dry.
 * Full lore and content boundaries live in STORY.md.
 */

export const VILLAGE = {
  title: "Gingerbread Village",
  subtitle: "Outpost 6 · Kettlefall Peak",
  charter:
    "Gingerbread Village is the northern outpost of the Droid Express, built on the flat top of Kettlefall Peak. Six workshops keep the last stretch of the gift run moving: dough, icing, post, beds, decisions and quiet. The stream below never freezes, the waterfall never stops, and nobody has ever agreed on who is in charge."
};

export const HOUSES = {
  bakery: {
    title: "Mrs. Crumb's Bakery",
    keeper: "The Night Owl",
    body:
      "Warm cinnamon air, trays of star cookies, and a queue that never ends. The Night Owl runs the ovens between midnight and dawn, when the dough behaves. Orders are chalked on the door, and the first loaf is always for the snowman."
  },
  workshop: {
    title: "The Icing Workshop",
    keeper: "The Foreman",
    body:
      "Where roofs get their scallops. Three agents work in parallel — one pipes icing, one sets gumdrops, one argues about sprinkles. The Foreman keeps the build order, the materials list, and the peace, roughly in that order."
  },
  cottage: {
    title: "Peppermint Cottage",
    keeper: "the kettle",
    body:
      "A small cottage with a striped porch and a kettle that is always on. Best view of the waterfall in the whole village. Visitors are expected to take a cup and say nothing for a while."
  },
  post: {
    title: "Candy Cane Post",
    keeper: "The Wrapper",
    body:
      "Letters to the North Pole leave from here. The Wrapper boxes, papers and ribbons every parcel twice, then checks the address a third time. The postmaster stamps each letter with a tiny gingerbread seal."
  },
  hall: {
    title: "Gumdrop Hall",
    keeper: "The Dispatcher",
    body:
      "The village hall, lit all night. The Dispatcher reads the board, picks a start, and pretends there is only one item on the agenda. There is never only one item on the agenda."
  },
  inn: {
    title: "The Sugarplum Inn",
    keeper: "The Closer",
    body:
      "Six rooms, all full. The Closer keeps the guest list, the scores, and the reports, and has strong opinions about both. Every guest gets a cocoa and a small bag of gumdrops at check-in."
  },
  gate: {
    title: "The village gate",
    keeper: "nobody, officially",
    body:
      "Two candy canes and a gumdrop banner, and the only place on the peak where the path is wider than the doorways. Everything past this point is sugar, snow, and a suspicious amount of good cheer."
  },
  snowman: {
    title: "Snowman on plaza duty",
    keeper: "himself",
    body:
      "He has been standing here since the first snow. Nobody has told him about the backlog, and nobody is going to. The bakery leaves him a loaf every morning; the birds take it."
  },
  sign: {
    title: "Gingerbread Village",
    keeper: "the charter",
    body:
      "Population: six workshops, five droids, a handful of people, three cats, one dog, more birds than anyone counted, and an unreasonable number of gumdrops."
  }
};

export const NPCS = [
  { id: "baker", line: "Carrying the morning tray from the bakery to the plaza." },
  { id: "piper", line: "Piping scallops on a roof that was already finished." },
  { id: "postmaster", line: "Sorting letters that are all addressed to the same place." },
  { id: "skater", line: "Testing the ice on the stream pool, repeatedly." },
  { id: "woodcutter", line: "Splitting logs for a fire that is already lit." },
  { id: "child", line: "Pulling a sled uphill so it can come back down." },
  { id: "lamplighter", line: "Walking the lamps, though they light themselves." },
  { id: "innkeeper", line: "Sweeping snow off a step that keeps refilling." },
  { id: "dog", line: "Following the sled, in case it becomes food." },
  { id: "cat-fence", line: "Sitting on the fence, supervising the plaza." },
  { id: "cat-bakery", line: "Waiting outside the bakery door with intent." },
  { id: "birds", line: "Arguing about the best perch on the arch." },
  { id: "deer", line: "Watching from the treeline, unimpressed." },
  { id: "rabbit", line: "Hopping between bushes that have no food in them." }
];

export const AUDIO_NOTES = {
  music: "Procedural: slow pad chords (D – Bm – G – A), sparse pentatonic bells, low wind and distant water.",
  sfx: "Soft bell on select, muted chime on UI, filtered noise for the waterfall and snow toggle.",
  constraints: "No samples, no downloads, no autoplay. Audio starts muted and only after a gesture."
};
