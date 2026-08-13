/**
 * THE WORD LIST. This file is data and nothing else, so edit it freely.
 *
 * Written for one room on one evening: IIIT Hyderabad, drawn by people who
 * live there, at a Decore event. So it is two things and nothing else —
 * **campus life** and **design work**.
 *
 * Rules for adding a word. Every one of these has killed an entry that seemed
 * funny at the time, so read them before you add anything:
 *
 *   1. **It has to be a picture.** Not a name, not an idea, not a situation.
 *      "clapperboard" yes. "hackathon" no — there is nothing to draw. The test
 *      is whether somebody could put it on paper in eighty seconds and have
 *      the room name it.
 *
 *   2. **Nothing that is only drawable by writing it.** Acronyms and proper
 *      nouns — OBH, Felicity, CGPA — become a guessing game about somebody's
 *      handwriting. Building names are the same trap: three halls on campus
 *      all come out as "a building", and the room cannot tell which one you
 *      meant.
 *
 *   3. **The drawing must name itself.** If the picture is a cat, the answer
 *      cannot be "campus cat" — guessers type "cat", get rejected, and stop
 *      trusting the game. Adjectives that do not change the drawing are out.
 *
 *   4. **No two entries may draw the same.** Every near-duplicate makes both
 *      of them worse: "poster", "book cover" and "wall poster" are all a
 *      rectangle, and whoever gets one of them cannot win. One survives, the
 *      rest go.
 *
 *   5. Lowercase, single spaces, letters only. Prefer single words; two or
 *      three at the very most, because every letter becomes a slot on a phone
 *      screen.
 *
 * Unlike NoLift, the pen lifts here — separate strokes, dotted things and
 * scattered parts are all fine, so this list can be more detailed than that
 * one.
 *
 * The headings are only for your eyes. The game picks uniformly at random from
 * the whole array and will not repeat a word inside a room until the list runs
 * out, so a short list means repeats sooner. A short *good* list still beats a
 * long one padded with entries nobody can guess.
 *
 * NOTE FOR WHOEVER RUNS THIS: check the campus and mess blocks against what
 * things are actually called this year before an event, and edit freely.
 *
 * This list is never sent to any client, the host included. Only a bcrypt hash
 * of the current word ever leaves the server.
 */
export const WORDS: string[] = [
  /* ------------------------------------------------------- campus and sport
     Only things with a shape of their own. Hall names are deliberately absent:
     see rule 2. */
  "main gate",
  "cycle stand",
  "amphitheatre",
  "notice board",
  "water cooler",
  "basketball court",
  "cricket net",
  "cricket bat",
  "shuttlecock",
  "table tennis",
  "peacock",
  "id card",
  "lanyard",

  /* ---------------------------------------------------------------- hostel */
  "bunk bed",
  "unmade bed",
  "study table",
  "table lamp",
  "ceiling fan",
  "bucket bath",
  "laundry pile",
  "clothes line",
  "extension board",
  "instant noodles",
  "electric kettle",
  "alarm clock",
  "flip flops",

  /* ------------------------------------------------------------------ mess */
  "mess tray",
  "chai glass",
  "samosa",
  "dosa",
  "idli",
  "gulab jamun",
  "ice cream cone",
  "water bottle",

  /* -------------------------------------------------------- acads and labs */
  "lecture hall",
  "whiteboard",
  "projector",
  "laptop",
  "monitor",
  "keyboard",
  "mouse",
  "usb drive",
  "backpack",
  "notebook",
  "clipboard",
  "sticky note",
  "push pin",
  "paper clip",
  "calculator",
  "bookshelf",
  "graduation cap",
  "certificate",
  "trophy",
  "medal",
  "coffee cup",
  "empty battery",
  "rubber duck",
  "tangled earphones",
  "microscope",
  "test tube",
  "lab coat",
  "circuit board",
  "soldering iron",
  "drone",
  "vr headset",

  /* ---------------------------------------------------------------- felicity
     The fest itself is not here — it is a name, not a picture. What is here is
     the stuff you can actually see on the night. */
  "stage lights",
  "microphone",
  "guitar",
  "drum",
  "speaker",
  "dj console",
  "confetti",
  "wristband",
  "food stall",
  "fairy lights",
  "flag",

  /* ------------------------------------------------------------ design tools
     Decore's own subject. Everything here is a thing you can hold. */
  "paintbrush",
  "pencil",
  "crayon",
  "marker",
  "eraser",
  "ruler",
  "set square",
  "protractor",
  "french curve",
  "compass",
  "scissors",
  "sketchbook",
  "easel",
  "palette",
  "paint tube",
  "paint roller",
  "spray can",
  "ink bottle",
  "quill",
  "stamp",
  "glue stick",
  "sticky tape",
  "drawing tablet",
  "colour wheel",
  "swatch card",
  "grid paper",
  "printer",

  /* ------------------------------------------------------------ on a screen
     Interface furniture. Every one of these has a shape everybody has seen a
     thousand times, which is exactly why they work. */
  "hamburger menu",
  "toggle switch",
  "progress bar",
  "search bar",
  "shopping cart",
  "trash can",
  "magic wand",
  "eyedropper",
  "star rating",
  "broken image",
  "speech bubble",
  "qr code",
  "barcode",
  "wireframe",
  "storyboard",
  "pixel art",
  "gradient",
  "drop shadow",
  "crop marks",
  "banner",
  "billboard",
  "business card",

  /* ------------------------------------------------------- cameras and film */
  "camera",
  "tripod",
  "lens",
  "ring light",
  "film strip",
  "clapperboard",
  "headphones",
  "vinyl record",
  "cassette",
  "polaroid",

  /* -------------------------------------------------------------- hyderabad */
  "biryani",
  "charminar",
  "golconda fort",
  "buddha statue",
  "auto rickshaw",
  "metro train",
  "pearl necklace",
  "traffic jam",

  /* -------------------------------------------------------------- every day */
  "bicycle",
  "scooter",
  "skateboard",
  "umbrella",
  "sunglasses",
  "wristwatch",
  "wallet",
  "phone charger",
  "wifi router",
  "envelope",
  "stopwatch",
  "hourglass",
  "calendar",
  "paper plane",
  "kite",
  "campfire",
  "sunrise",
  "potted plant",
  "cactus",
  "chess board",
  "playing cards",
  "carrom board",
];
