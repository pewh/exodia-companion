/** Two boards of an invented tea shop. */
export const order = {
  kind: "path", title: "A pot of tea", flag: "NEW_KITCHEN", start: "",
  states: [{ name: "asked", say: "Asked" }, { name: "brewing", say: "Brewing" }, { name: "served", say: "Served" }],
  keeps: { ready: 0, cup: "empty" },
  inputs: { ready: { say: "Ready", start: 1, min: 0, max: 5 } },
  days_until: { left: "ready" },
  switches: { open: { say: "The kitchen is open", start: true } },
  refusals: {
    who: { when: { by: { differs: "may" } }, short: "Only the {may}", text: "This step belongs to the {may}." },
    closed: { when: { open: false }, short: "Closed", text: "The kitchen is closed." },
    order: { when: { state: { not: "asked" } }, short: "Nobody asked", text: "There is no order." },
    raw: { when: { state: { not: "brewing" } }, short: "Not brewed", text: "There is no tea yet." },
    early: { when: { left: { over: 0 } }, short: "Not ready", text: "Ready in {left} days.", quote: { "if-on": "WAIT" } },
  },
  actions: {
    ask: { by: "guest", asks_for: ["ready"], to: [{ when: {}, state: "asked" }] },
    ring: { by: "guest", notes: [{ when: { state: "asked" }, say: "The cook heard you.", nothing: true }], to: [{ when: {}, state: "" }] },
    brew: { by: "cook", asks: { first: ["who", "closed", "order"] }, to: [{ when: {}, state: "brewing" }] },
    serve: { by: "cook", asks: { first: ["who", "raw", "early"] }, to: [{ when: {}, flag: "if-off", state: "served" }, { when: {}, state: "served", set: { cup: "full" } }] },
    "next day": { by: "shop", days: 1, to: [] },
  },
  goals: [{ say: "Serve the tea", reach: { at: "served" } }],
  examples: [{ do: [{ do: "ask", by: "guest", ready: 1 }], then: { ok: true, at: "asked", kept: { ready: 1 } } }],
};

export const guest = {
  kind: "checks", title: "May I come in?",
  inputs: { "door open": { say: "The door is open", start: true }, age: { say: "Age", start: 30, min: 0, max: 99 }, seat: { say: "Seat", start: "window", choices: ["window", "bar"] } },
  refusals: {
    door: { when: { "door open": false }, short: "Closed", pass: "Door open", text: "Come back later." },
    young: { when: { age: { under: 12 }, seat: "bar" }, short: "Too young", pass: "Old enough", text: "The bar is for guests of 12 and older, not {age}." },
  },
  asks: { first: ["door", "young"] },
  examples: [{ do: [{ age: 11 }], then: { ok: true } }, { do: [{ age: 11, seat: "bar" }], then: { shorts: ["Too young"] } }],
};

/** A copy with the value at a path like "refusals.early.text" replaced. */
export function change<T>(from: T, path: string, value: unknown): T {
  const copy = structuredClone(from), names = path.split("."), last = names.pop()!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  names.reduce((at, name) => at[name], copy as any)[last] = value;
  return copy;
}

/** Tins on two shelves. Each shelf must keep an open tin. */
export const shelves = {
  kind: "places", title: "Tins", flag: "NEW_KITCHEN", called: { thing: "Tin", person: "Guest" }, days: { today: 10, last: 30 },
  containers: { low: { name: "Low shelf", people: 3, limit: 5 }, high: { name: "High shelf", people: 1, limit: 3 } },
  things: { A: { colour: "red" }, B: { colour: "red" }, C: { colour: "blue" }, D: { colour: "red" }, E: { colour: "blue" } },
  labels: { Open: { icon: "shop" }, Sealed: { icon: "shop-outline" } },
  start: [{ thing: "A", in: "low", label: "Open" }, { thing: "B", in: "low", label: "Sealed" }, { thing: "C", in: "low", label: "Sealed" }, { thing: "D", in: "high", label: "Open" }],
  counts: { open: { of: { label: "Open" } }, colours: { of: {}, distinct: "colour" } },
  shows: [{ when: { open: 0 }, say: "None open" }, { when: { open: 1 }, say: "One open", number: 1 }, { when: { colours: 1 }, flag: "if-on", say: "{open} open, one colour", number: 2 }, { when: {}, say: "{open} open", number: 3 }],
  group_by: "colour",
  switches: { dry: { say: "The shelf is dry", start: true } },
  refusals: {
    late: { when: { "if-on": { day: { below: "today" } } }, short: "Too late", text: "Day {day} is over." },
    here: { when: { "from day": { not: "" } }, short: "Already on a shelf", text: "{thing} is on {from day}." },
    last: { when: { from: { not: "" }, "left.open": 0 }, short: "{from name} needs an open tin", text: "{doing} {thing} leaves no open tin." },
    wet: { when: { dry: false }, short: "Wet", text: "The shelf is wet.", skip: true },
    full: { when: { number: { below: "people" } }, short: "{people} people", text: "{name} is used by {people} people." },
  },
  actions: {
    add: { does: "add", counts: "day", button: "Add anyway", asks: { all: ["late", "here", "wet"] } },
    move: { does: "move", counts: "day", words: { doing: "Moving" }, button: "Move anyway", asks: { all: [{ ask: "late", stop: true }, "last", "wet"] } },
    remove: { does: "remove", counts: "today", words: { doing: "Removing" }, asks: { first: ["last"] } },
    type: { does: "label", counts: "today" },
    max: { does: "limit", counts: "today", asks: { first: ["full"] }, notes: [{ when: { fewer: { over: 0 } }, say: "{fewer} fewer" }, { when: { more: 0 }, say: "The same", nothing: true }] },
  },
  goals: [{ say: "Get A off the low shelf", reach: { holds: [{ thing: "A", in: "high", day: 30 }] } }],
  examples: [{ do: [{ do: "move", thing: "B", in: "high", label: "Sealed", day: 15 }], then: { ok: true, holds: [{ thing: "B", in: "low", day: 14, label: "Sealed" }, { thing: "B", in: "high", day: 15 }], shown: [{ in: "low", day: 10, number: 1 }], limit: { low: 5 } } }],
};

/** One shelf that becomes two, and two that become one. */
export const moved = {
  title: "New shelves", flag: "NEW_KITCHEN",
  cases: [
    {
      name: "Split", say: "Two shelves from tomorrow",
      today: [{ name: "low", people: 3, places: 4, things: [{ name: "A", icon: "shop" }, { name: "B", icon: "shop-outline" }] }],
      tomorrow: [{ name: "left", people: 2, places: 2, things: [{ name: "A", icon: "shop" }] }, { name: "right", people: 1, places: 3, things: [{ name: "B", icon: "shop-outline" }] }],
    },
    {
      name: "Merge", say: "2 + 3 = 5 places",
      today: {
        "if-on": [{ name: "left", people: 2, places: 2, things: [] }, { name: "right", people: 1, places: 3, things: [] }],
        "if-off": [{ name: "left", people: 2, places: 2, things: [] }, { name: "right", people: 1, places: 3, things: [] }, { name: "low", people: 0, places: 2, things: [] }],
      },
      tomorrow: [{ name: "low", people: 3, places: 5, things: [] }],
    },
  ],
};

/** Tea by post: days that matter have a name. */
export const post = {
  kind: "path", title: "Tea by post", start: "", calendar: { start: 10, stops: [{ day: 18, say: "The 18th" }, { day: 30, say: "Last day" }] },
  states: [{ name: "packed", say: "Packed" }, { name: "sent", say: "Sent" }], keeps: { ready: 0 }, days_until: { left: "ready" },
  refusals: { early: { when: { left: { over: 0 } }, short: "Not ready", text: "Ready in {left} days." } },
  actions: {
    pack: { by: "shop", to: [{ when: {}, state: "packed", set: { ready: { in_days: 9 } } }] },
    send: { by: "shop", asks: { first: ["early"] }, to: [{ when: {}, state: "sent" }] },
    "next date": { by: "post", days: "next stop", to: [] },
  },
  examples: [{ do: [{ do: "pack" }], then: { at: "packed" } }],
};

/** Tins on shelves, without days, hours or a limit. */
export const tins = {
  kind: "places", title: "Tins", called: { thing: "Tin" }, label_first: false, containers: { low: { name: "Low shelf" }, high: { name: "High shelf" } },
  things: { B: {}, C: {} }, labels: { Plain: { icon: "shop-outline" }, Gift: { icon: "shop" } }, start: [{ thing: "B", in: "low", label: "Plain" }],
  refusals: {
    taken: { when: {}, short: "Already on a shelf", text: "{thing} is on {from name}." },
    nowhere: { when: { from: "" }, short: "No shelf yet", text: "{thing} is on no shelf." },
  },
  actions: { put: { does: "add" }, move: { does: "move", asks: { first: ["taken"] } }, take: { does: "remove" }, wrap: { does: "label", asks: { first: ["nowhere"] } } },
  examples: [{ do: [{ do: "put", thing: "C", in: "low" }], then: { ok: true } }],
};

/** A teapot that is lent from table to table in a month of 12 days. At night nothing starts on the last day. */
export const lent = {
  kind: "days", title: "The blue teapot", flag: "NEW_KITCHEN", month: { today: 3, last: 12, after: "New month" },
  lanes: { low: { name: "Low table" }, high: { name: "High table" }, bar: { name: "Bar" } },
  states: { used: { say: "In use", active: true }, booked: { say: "Booked", waits: true }, back: { say: "Given back" } },
  start: [{ in: "low", from: 1, to: 12, state: "used" }],
  switches: { clean: { say: "The table is clean", start: true } },
  refusals: {
    past: { when: { start: { below: "today" } }, short: "Too late", text: "Day {start} is over." },
    same: { when: { to: { same: "from" } }, short: "Already there", text: "It is on {to name}." },
    order: { when: { end: { below: "start" } }, short: "Ends before it starts", text: "{end} is before {start}." },
    booked: { when: { waits: true }, short: "Already booked", text: "A booking waits." },
    twice: { when: { overlaps: true }, short: "Two tables at once", text: "It is booked on some of these days." },
    dirty: { when: { clean: false }, short: "Dirty", text: "Clean {to name} first." },
  },
  actions: { lend: {
    asks: { "if-on": { all: ["past", "same", "order", "twice"] }, "if-off": { first: ["past", "same", "order", "booked", "dirty"] } },
    to: [{ when: { start: { same: "today" } }, old: "end", old_state: "back", state: "used" }, { when: { start: { same: "stay from" } }, old: "drop", state: "booked" }, { when: {}, old: "end", state: "booked" }],
  } },
  night: {
    notes: [{ when: { day: { same: "last" } }, say: "Nobody works tonight" }],
    to: [{ when: { day: { same: "last" } } }, { when: { "since end": 1 }, state: "back" }, { when: { state: "booked", "since start": 0 }, state: "used" }],
  },
  goals: [{ say: "Use it on the high table", reach: { stays: [{ day: 5, in: "high", state: "used" }], today: 5 } }],
  examples: [{ do: [{ do: "lend", from: "low", to: "high", start: 5, end: 8 }], then: { ok: true, stays: [{ day: 4, in: "low", state: "used" }, { day: 5, in: "high", state: "booked" }] } }],
};

/** Waiters, the rooms they serve, and the guests in them. */
export const rooms = {
  kind: "cover", title: "Who serves whom?", flag: "NEW_KITCHEN", called: { cover: "Waiter", thing: "Guest" },
  spots: { hall: { name: "Hall" }, garden: { name: "Garden" }, attic: { name: "Attic" } },
  covers: { A: { name: "Ann", team: "ours" }, B: { name: "Ben", team: "ours" }, C: { name: "Cleo", team: "theirs" } },
  states: { served: { say: "Served" }, fresh: { say: "Just came in" }, choose: { say: "Waits for a choice" }, left: { say: "Lost the waiter" }, nobody: { say: "Nobody serves here" } },
  start: { hall: ["A"], garden: ["A", "B"], attic: [] },
  things: { g1: { at: "hall", cover: "A", state: "served" }, g2: { at: "garden", cover: "A", state: "served" }, g3: { at: "garden", cover: "", state: "fresh" }, g4: { at: "attic", cover: "", state: "nobody" } },
  follow: [
    { when: { still: true }, cover: "keep" }, { when: { covers: 1 }, cover: "only", state: "served" }, { when: { covers: 0 }, cover: "none", state: "nobody" },
    { when: { state: ["fresh", "left"] }, cover: "none" }, { when: { had: true }, cover: "none", state: "left" }, { when: {}, cover: "none", state: "choose" },
  ],
  one_left: { say: "{cover name} is alone, and also gets {spots}" },
  refusals: {
    closed: { when: { "if-off": {} }, short: "Closed", text: "The kitchen is closed." },
    theirs: { when: { "cover.team": "theirs" }, short: "Not our waiter", text: "{cover name} is not ours." },
    twin: { when: { twin: { not: "" } }, short: "The same rooms as {twin}", text: "{cover name} and {twin} ({twin.team}) would have the same rooms." },
    last: { when: { "in all": 1, left: 0 }, short: "The only waiter", text: "Nobody else serves {spot name}." },
    one: { when: { covers: { under: 2 } }, short: "No choice here", text: "{thing} gets whoever serves {spot name}." },
    far: { when: { reaches: false }, short: "Does not serve this room", text: "{cover name} does not serve {spot name}." },
  },
  actions: {
    put: { does: "put", asks: { first: ["closed", "theirs", "twin"] }, notes: [{ when: { already: true }, say: "Already here", nothing: true }] },
    take: { does: "take", asks: { first: ["closed", "twin", "last"] } },
    give: { does: "give", state: "served", asks: { first: ["closed", "one", "far"] } },
  },
  goals: [{ say: "Serve all four", reach: { has: { g3: { state: "served" }, g4: { state: "served" } } } }],
  examples: [{ flag: "if-on", do: [{ do: "take", cover: "B", spot: "garden" }], then: { ok: true, covers: { attic: ["A"] }, has: { g3: { cover: "A", state: "served" } } } }],
};

/** Several rules could give the price of one tea, and the best rank wins. */
export const prices = {
  kind: "pick", title: "What does this tea cost?", subject: { name: "Jasmine", shows: { Family: "Green tea", Shop: "Harbour" } },
  fields: { price: { say: "Price" }, gift: { say: "Biscuits" } },
  states: { live: { say: "Live", wins: true, holds: true }, asked: { say: "Waits for a yes", wins: false, holds: true }, off: { say: "Off", wins: false, holds: false } },
  ranks: [
    { say: "This tea, replaces", when: { about: "tea", replace: true } }, { say: "Its family, replaces", when: { about: "family", replace: true } },
    { say: "This tea, one shop", when: { about: "tea", where: "shop" } }, { say: "This tea, everywhere", when: { about: "tea" } },
    { say: "Its family", when: { about: "family" } }, { say: "Every tea", when: { about: "all" } },
  ],
  same: ["about", "where"],
  rules: {
    R1: { facts: { about: "all", where: "everywhere" }, sets: { price: 5 }, state: "live" }, R2: { facts: { about: "family", where: "everywhere" }, sets: { price: 4, gift: 1 }, state: "live" },
    R3: { facts: { about: "tea", where: "everywhere" }, sets: { price: 3 }, state: "live" }, R4: { facts: { about: "tea", where: "shop" }, sets: { price: 2 }, state: "live" },
  },
  inputs: {
    who: { say: "You are", start: "owner", choices: ["owner", "waiter"] }, about: { say: "For", start: "tea", choices: ["tea", "family", "all"] },
    replace: { say: "Replaces", start: false }, field: { say: "Sets", start: "price", choices: ["price", "gift"] }, value: { say: "Value", start: 1, min: 1, max: 9 },
  },
  refusals: {
    strong: { when: { who: "waiter", replace: true }, short: "Only the owner", text: "A waiter cannot replace." },
    clash: { when: { clash: { not: "" } }, short: "There is one already", text: "{clash} is about the same." },
    calm: { when: { state: { not: "asked" } }, short: "Nobody asked", text: "{rule} does not wait." },
    boss: { when: { who: "waiter" }, short: "Ask the owner", text: "A waiter cannot do this." },
    gone: { when: { state: { not: "live" } }, short: "Not live", text: "{rule} is not live." },
  },
  actions: {
    save: { does: "add", asks: { first: ["strong", "clash"] }, to: [{ when: { who: "waiter" }, set: { where: "shop" }, state: "asked" }, { when: {}, set: { where: "everywhere" }, state: "live" }] },
    approve: { does: "state", asks: { first: ["boss", "calm"] }, to: [{ when: {}, state: "live" }] },
    "take down": { does: "state", asks: { first: ["boss", "gone"] }, to: [{ when: {}, state: "off" }] },
  },
  goals: [{ say: "Let the family win", reach: { wins: { price: "R2" } } }],
  examples: [{ do: [{ do: "take down", rule: "R4" }], then: { ok: true, wins: { price: "R3", gift: "R2" }, rule: { R4: "off" } } }],
};

/** Shelves with a keeper, who can change. A cold shelf is for the night, and dry tea does not go there. */
export const keepers = {
  kind: "places", title: "Who keeps the shelves?", flag: "NEW_KITCHEN", called: { thing: "Tin", person: "Tin", owner: "Keeper" }, days: { today: 10, last: 30 },
  owners: { Ann: { shift: "day" }, Ben: { shift: "day" }, Cid: { shift: "night" } },
  containers: { low: { name: "Low shelf", owner: "Ann", limit: 2, is: { sort: "plain" } }, high: { name: "High shelf", owner: "Ben", limit: 3, is: { sort: "plain" } }, cold: { name: "Cold shelf", limit: 1, is: { sort: "cold" } } },
  things: { A: { sort: "dry" }, B: { sort: "fresh" }, C: { sort: "fresh" }, D: { sort: "fresh" } }, labels: { Tin: { icon: "shop" } },
  start: [{ thing: "A", in: "low", label: "Tin" }, { thing: "B", in: "high", label: "Tin" }],
  refusals: {
    dry: { when: { "thing.sort": "dry", "in.sort": "cold" }, short: "{thing} stays dry", text: "{thing} is dry tea." },
    full: { when: { free: { under: 1 } }, short: "Full", text: "{name} has {limit} places." },
    theirs: { when: { "from owner": "Ben" }, short: "Ask {from owner}", text: "{from owner} keeps {from name}." },
    night: { when: { "in.sort": "cold", "owner.shift": "day" }, short: "Not for the night", text: "{new owner} works by day." },
    used: { when: { "new owner": "", here: { over: 0 } }, short: "Still in use", text: "{here} tins are on {name}." },
  },
  actions: {
    add: { does: "add", counts: "day", asks: { all: ["dry", "full"] } }, move: { does: "move", counts: "day", asks: { all: ["dry", "full"] } }, take: { does: "remove", asks: { first: ["theirs"] } },
    keeper: { does: "owner", with_planned: { "if-off": true }, asks: { all: ["night", "used"] }, notes: [{ when: { "new owner": { same: "owner" } }, say: "The same", nothing: true }, { when: { also: { not: "" } }, say: "{also} too" }] },
  },
  goals: [{ say: "Leave the low shelf without a keeper", reach: { owner: { low: "" } } }],
  examples: [{ do: [{ do: "keeper", in: "low", owner: "Ben" }], then: { ok: true, owner: { low: "Ben", high: "Ben", cold: "" } } }],
};

/** A tea house from two sides: its rooms, and the people who serve there. A table is in both. */
export const house = {
  kind: "map", title: "Whose table is it?", top: "house", ways: { place: { say: "By place" }, people: { say: "By people" } },
  boxes: {
    house: { name: "Tea house", what: "The whole house" },
    first: { name: "First floor", what: "Floor", way: "place" }, ground: { name: "Ground floor", what: "Floor", way: "place" }, hall: { name: "Hall", what: "Room", in: "first" }, garden: { name: "Garden", what: "Room", in: "ground" },
    chief: { name: "All tables", what: "Everybody who serves", who: "Cleo", way: "people" }, ann: { name: "Blue tables", what: "Tables of one waiter", who: "Ann", in: "chief" }, ben: { name: "Red tables", what: "Tables of one waiter", who: "Ben", in: "chief" },
    t1: { name: "Table 1", what: "Table", in: ["hall", "ann"] }, t2: { name: "Table 2", what: "Table", in: ["hall", "ann"] }, t3: { name: "Table 3", what: "Table", in: ["garden", "ben"] }, t9: { name: "Table 9", what: "Table", in: "garden", say: "Nobody serves it." },
  },
  lines: [{ from: "ann", to: "hall", say: "Ann serves the hall" }],
  people: { ann: { say: "Ann", sees: ["ann"], can: "Takes orders at these tables" }, owner: { say: "The owner", sees: "all", can: "Changes who serves where" } },
  goals: [{ say: "Find a table that nobody serves", reach: { at: "t9" } }],
  examples: [
    { do: [{ do: "look", box: "t2" }], then: { at: "t2", lit: { t2: true, hall: true, first: true, ann: true, chief: true, house: true, t1: false, ben: false } } },
    { do: [{ do: "as", person: "ann" }], then: { as: "ann", hidden: { t3: true, ben: true, garden: true, t1: false, first: false, chief: false } } },
  ],
};

/** A day of work in the tea shop: what is left of the cups after a fee. */
export const payday = {
  kind: "sums", title: "Pay day",
  inputs: { cups: { say: "Cups sold", start: 120, min: 0, max: 200 }, days: { say: "Days", start: 2, choices: [1, 2, 3] }, card: { say: "Has a card", start: true }, "shop open": { say: "The shop is open", start: true } },
  steps: [
    { name: "average", say: "A day", unit: "cups", divide: ["cups", "days"] },
    { name: "rate", say: "Rate", unit: "percent", first: [{ when: { average: { under: 40 } }, is: 0 }, { when: { card: true }, is: 5 }, { when: {}, is: 8 }] },
    { name: "fee", say: "Fee", when: { rate: { over: 0 } }, percent: ["cups", "rate"], round: "up" },
    { name: "cost", first: [{ when: {}, is: 4 }] },
    { name: "left", say: "Left", minus: ["cups", "fee", "cost"] },
  ],
  refusals: {
    closed: { when: { "shop open": false }, short: "Closed", pass: "Shop open", text: "Come back later." },
    little: { when: { left: { under: 15 } }, short: "Too little", pass: "At least 15 left", text: "Only {left} left." },
  },
  asks: { first: ["closed", "little"] },
  examples: [{ do: [{ cups: 120 }], then: { ok: true, gives: { left: 110 } } }],
};

export const big = {
  kind: "sums", title: "A big order",
  inputs: { cups: { say: "Cups", start: 1100000, choices: [1100000] } },
  steps: [{ name: "fee", say: "Fee", percent: ["cups", 7], round: "up" }],
  refusals: {},
  examples: [{ do: [{}], then: { gives: { fee: 77000 } } }],
};

const rung = (name: string, cups: number, guests: number, points: number) => ({ name, at: { cups, guests }, gives: { points } });
export const badges = {
  kind: "sums", title: "Which badge?",
  inputs: { cups: { say: "Cups", start: 10, min: 0, max: 200 }, guests: { say: "Guests", start: 2, min: 0, max: 20 } },
  steps: [
    { name: "badge", say: "Badge", none: "none yet", ladder: [rung("Green", 10, 2, 1), rung("Black", 50, 5, 2), rung("Gold", 100, 10, 3)] },
    { name: "points in all", say: "Points in all", adds: ["badge", "points"] },
    { name: "best", say: "Best", unit: "points", highest: ["badge", "points"] },
  ],
  refusals: {},
  examples: [{ do: [{}], then: { gives: { badge: "Green", "missing cups": 40 } } }],
};

/** A sum can give words: what still works when something is switched off. */
export const outage = {
  kind: "sums", title: "What still works?",
  inputs: { oven: { say: "The oven works", start: true }, water: { say: "Water runs", start: true } },
  steps: [
    { name: "cake", say: "Bake a cake", first: [{ when: { oven: false }, text: "Stops", bad: true }, { when: {}, text: "Works" }] },
    { name: "tea", say: "Make tea", first: [{ when: { water: false }, text: "Stops", bad: true }, { when: { oven: false }, text: "Cold only", bad: true }, { when: {}, text: "Works" }] },
    { name: "where", say: "Where", first: [{ when: { oven: false }, text: "In the yard" }, { when: {}, text: "In the kitchen" }] },
  ],
  refusals: {},
  notes: [{ when: { cake: "Works", tea: "Works" }, title: "All good in the {where}", say: "Switch something off." }, { when: {}, title: "Something is off", say: "See below." }],
  goals: [{ say: "Stop the cake only", reach: { gives: { cake: "Stops", tea: "Cold only" } } }],
  examples: [{ do: [{ oven: false }], then: { gives: { cake: "Stops", tea: "Cold only" } } }],
};
