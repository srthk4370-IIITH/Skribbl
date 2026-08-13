/**
 * THE WORD LIST. This file is data and nothing else, so edit it freely.
 *
 * Written for one room on one evening: IIIT Hyderabad, drawn by people who
 * live there, at a Decore event. So it is two things and nothing else —
 * **campus life** and **design work**. A word earns its place if somebody in
 * the room grins before they have finished reading it.
 *
 * Rules for adding a word:
 *   1. Could somebody put it on paper in eighty seconds and have the room name
 *      it? If not, it does not belong here. No abstractions.
 *   2. Lowercase, single spaces, letters only. The server lowercases guesses
 *      before comparing, so casing here only affects the reveal at round end.
 *   3. Prefer single words. Add a phrase only when the phrase is itself the
 *      picture: "mess tray" yes, "design system" no. Two or three words at the
 *      very most — every letter becomes a slot on a phone screen.
 *   4. Keep it unambiguous. If two people would draw it completely differently,
 *      guessers will never land on the same word. This is the rule that kills
 *      most funny ideas, and it should.
 *   5. Nothing that can only be drawn by writing the word out. "cgpa" is a
 *      guessing game about handwriting, not drawing.
 *
 * Unlike NoLift, the pen lifts here — separate strokes, dotted things and
 * scattered parts are all fine, so this list can be more detailed than that
 * one.
 *
 * The headings are only for your eyes. The game picks uniformly at random from
 * the whole array and will not repeat a word inside a room until the list runs
 * out, so a short list means repeats sooner.
 *
 * NOTE FOR WHOEVER RUNS THIS: campus names change. Check the campus, hostel
 * and mess blocks against what things are actually called this year before an
 * event, and edit freely.
 *
 * This list is never sent to any client, the host included. Only a bcrypt hash
 * of the current word ever leaves the server.
 */
export const WORDS: string[] = [
  /* ---------------------------------------------------------------- campus
     Buildings and landmarks. Drawn as the shape everybody pictures. */
  "vindhya",
  "himalaya",
  "nilgiri",
  "main gate",
  "cycle stand",
  "basketball court",
  "cricket net",
  "badminton court",
  "amphitheatre",
  "football ground",
  "campus cat",
  "campus dog",
  "peacock",
  "water cooler",
  "notice board",
  "lab door",
  "server room",
  "parking lot",
  "speed breaker",
  "campus shuttle",

  /* ---------------------------------------------------------------- hostel */
  "obh",
  "nbh",
  "bakul nivas",
  "palash nivas",
  "parijat nivas",
  "bunk bed",
  "study table",
  "ceiling fan",
  "bucket bath",
  "laundry pile",
  "clothes line",
  "extension board",
  "table lamp",
  "wall poster",
  "instant noodles",
  "electric kettle",
  "alarm clock",
  "unmade bed",
  "roommate asleep",
  "corridor cricket",

  /* ------------------------------------------------------------------ mess */
  "mess tray",
  "kadamba",
  "yuktahar",
  "juice canteen",
  "chai glass",
  "samosa",
  "dosa",
  "idli",
  "curd rice",
  "paratha",
  "vada",
  "gulab jamun",
  "ice cream cone",
  "water bottle",
  "steel plate",
  "long queue",

  /* ------------------------------------------------------------- academics */
  "lecture hall",
  "whiteboard",
  "projector",
  "laptop",
  "backpack",
  "notebook",
  "sticky note",
  "highlighter",
  "calculator",
  "answer sheet",
  "question paper",
  "graduation cap",
  "certificate",
  "trophy",
  "medal",
  "bookshelf",
  "library desk",
  "coffee cup",
  "empty battery",
  "rubber duck",
  "tangled earphones",
  "loading spinner",

  /* -------------------------------------------------------------- felicity */
  "felicity",
  "stage lights",
  "open mic",
  "microphone",
  "guitar",
  "drum",
  "speaker",
  "dj console",
  "confetti",
  "photo booth",
  "camera flash",
  "wristband",
  "food stall",
  "fairy lights",
  "hackathon",
  "flag",

  /* ---------------------------------------------------------- design tools
     Decore's own subject. Everything here is a thing you can hold or see. */
  "paintbrush",
  "pencil",
  "crayon",
  "marker",
  "eraser",
  "ruler",
  "compass",
  "scissors",
  "sketchbook",
  "easel",
  "canvas",
  "palette",
  "paint tube",
  "ink bottle",
  "quill",
  "stamp",
  "sticker",
  "glue stick",
  "drawing tablet",
  "stylus",
  "colour wheel",
  "mood board",
  "grid paper",
  "swatch card",

  /* ------------------------------------------------------------ design work */
  "logo",
  "poster",
  "banner",
  "business card",
  "billboard",
  "magazine cover",
  "book cover",
  "album cover",
  "wireframe",
  "storyboard",
  "mockup",
  "thumbnail",
  "pixel art",
  "gradient",
  "drop shadow",
  "speech bubble",
  "hamburger menu",
  "toggle switch",
  "progress bar",
  "search bar",
  "shopping cart",
  "trash can",
  "magic wand",
  "star rating",
  "broken image",
  "qr code",
  "barcode",
  "crop marks",

  /* ------------------------------------------------------- cameras and film */
  "camera",
  "tripod",
  "lens",
  "film strip",
  "clapperboard",
  "green screen",
  "ring light",
  "headphones",
  "microphone stand",
  "vinyl record",
  "cassette",
  "polaroid",

  /* -------------------------------------------------------------- hyderabad */
  "biryani",
  "irani chai",
  "osmania biscuit",
  "charminar",
  "golconda fort",
  "auto rickshaw",
  "metro train",
  "hussain sagar",
  "buddha statue",
  "pearl necklace",
  "traffic jam",
  "monsoon puddle",

  /* ------------------------------------------------------------------- life */
  "bicycle",
  "scooter",
  "skateboard",
  "umbrella",
  "sunglasses",
  "wristwatch",
  "wallet",
  "power bank",
  "wifi router",
  "phone charger",
  "paper plane",
  "kite",
  "campfire",
  "full moon",
  "sunrise",
  "potted plant",
  "cactus",
  "chess board",
  "playing cards",
  "carrom board",
];
