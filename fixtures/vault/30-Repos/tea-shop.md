# Tea shop

A sample of the clickable blocks. The tea shop is invented.

An order goes from the counter to the kitchen, and the tea goes to the table.

```repo-steps
title: Follow one order
steps:
  - name: Counter
    text: A guest orders tea. The counter checks that the tea is on the menu.
    file: src/counter/takeOrder.ts
  - name: Order list
    text: The order is saved, so it is not lost if the kitchen is busy.
    file: src/orders/save.ts
  - name: Kitchen
    text: The kitchen takes the oldest order and makes the tea.
    file: src/kitchen/brew.ts
  - name: Table
    text: A waiter brings the tea. The order is marked as done.
```

## The parts of the shop

```repo-map
title: Inside the tea shop
layers:
  - name: Guests see
    parts:
      - id: counter
        name: Counter
        text: Takes orders and money.
        folder: src/counter
        uses: [orders]
      - id: table
        name: Table
        text: Where guests sit.
        folder: src/table
  - name: Behind the wall
    parts:
      - id: orders
        name: Order list
        text: Keeps every order until the tea is served.
        folder: src/orders
        uses: [notebook]
      - id: kitchen
        name: Kitchen
        text: Makes the tea, oldest order first.
        folder: src/kitchen
        uses: [orders, stove, table]
  - name: Things we need
    parts:
      - id: notebook
        name: Notebook
        text: All orders are written here, so nothing is lost.
      - id: stove
        name: Stove
        text: Heats the water.
```

## Words

```repo-cards
title: Words you will hear
cards:
  - word: Steep
    meaning: Leave tea in hot water.
    more: Three minutes for black tea, two for green tea.
  - word: Pot
    meaning: Holds the tea for one table.
  - word: Second pour
    meaning: More hot water on the same leaves.
    more: The shop does this once, and it is free.
```

## Boards to try

A guest asks, the cook brews. Try to serve the tea too early.

```repo-board
kind: path
title: A pot of tea
flag: NEW_KITCHEN
start: ""
states:
  - name: asked
    say: Asked
  - name: brewing
    say: Brewing
  - name: served
    say: Served
keeps:
  ready: 0
  cup: empty
inputs:
  ready:
    say: Ready
    start: 1
    min: 0
    max: 5
days_until:
  left: ready
switches:
  open:
    say: The kitchen is open
    start: true
refusals:
  who:
    when:
      by:
        differs: may
    short: Only the {may}
    text: This step belongs to the {may}.
  closed:
    when:
      open: false
    short: Closed
    text: The kitchen is closed.
  order:
    when:
      state:
        not: asked
    short: Nobody asked
    text: There is no order.
  raw:
    when:
      state:
        not: brewing
    short: Not brewed
    text: There is no tea yet.
  early:
    when:
      left:
        over: 0
    short: Not ready
    text: Ready in {left} days.
    quote:
      if-on: WAIT
actions:
  ask:
    by: guest
    asks_for:
      - ready
    to:
      - when: {}
        state: asked
  ring:
    by: guest
    notes:
      - when:
          state: asked
        say: The cook heard you.
        nothing: true
    to:
      - when: {}
        state: ""
  brew:
    by: cook
    asks:
      first:
        - who
        - closed
        - order
    to:
      - when: {}
        state: brewing
  serve:
    by: cook
    asks:
      first:
        - who
        - raw
        - early
    to:
      - when: {}
        flag: if-off
        state: served
      - when: {}
        state: served
        set:
          cup: full
  next day:
    by: shop
    days: 1
    to: []
goals:
  - say: Serve the tea
    reach:
      at: served
examples:
  - do:
      - do: ask
        by: guest
        ready: 1
    then:
      ok: true
      at: asked
      kept:
        ready: 1
```

A guest at the door. The checks run from top to bottom.

```repo-board
kind: checks
title: May I come in?
inputs:
  door open:
    say: The door is open
    start: true
  age:
    say: Age
    start: 30
    min: 0
    max: 99
  seat:
    say: Seat
    start: window
    choices:
      - window
      - bar
refusals:
  door:
    when:
      door open: false
    short: Closed
    pass: Door open
    text: Come back later.
  young:
    when:
      age:
        under: 12
      seat: bar
    short: Too young
    pass: Old enough
    text: The bar is for guests of 12 and older, not {age}.
asks:
  first:
    - door
    - young
examples:
  - do:
      - age: 11
    then:
      ok: true
  - do:
      - age: 11
        seat: bar
    then:
      shorts:
        - Too young
```

Tins on two shelves. Drag one, or tap it first.

```repo-board
kind: places
title: Tins
flag: NEW_KITCHEN
called:
  thing: Tin
  person: Guest
days:
  today: 10
  last: 30
containers:
  low:
    name: Low shelf
    people: 3
    limit: 5
  high:
    name: High shelf
    people: 1
    limit: 3
things:
  A:
    colour: red
  B:
    colour: red
  C:
    colour: blue
  D:
    colour: red
  E:
    colour: blue
labels:
  Open:
    icon: shop
  Sealed:
    icon: shop-outline
start:
  - thing: A
    in: low
    label: Open
  - thing: B
    in: low
    label: Sealed
  - thing: C
    in: low
    label: Sealed
  - thing: D
    in: high
    label: Open
counts:
  open:
    of:
      label: Open
  colours:
    of: {}
    distinct: colour
shows:
  - when:
      open: 0
    say: None open
  - when:
      open: 1
    say: One open
    number: 1
  - when:
      colours: 1
    flag: if-on
    say: "{open} open, one colour"
    number: 2
  - when: {}
    say: "{open} open"
    number: 3
group_by: colour
switches:
  dry:
    say: The shelf is dry
    start: true
refusals:
  late:
    when:
      if-on:
        day:
          below: today
    short: Too late
    text: Day {day} is over.
  here:
    when:
      from day:
        not: ""
    short: Already on a shelf
    text: "{thing} is on {from day}."
  last:
    when:
      from:
        not: ""
      left.open: 0
    short: "{from name} needs an open tin"
    text: "{doing} {thing} leaves no open tin."
  wet:
    when:
      dry: false
    short: Wet
    text: The shelf is wet.
    skip: true
  full:
    when:
      number:
        below: people
    short: "{people} people"
    text: "{name} is used by {people} people."
actions:
  add:
    does: add
    counts: day
    button: Add anyway
    asks:
      all:
        - late
        - here
        - wet
  move:
    does: move
    counts: day
    words:
      doing: Moving
    button: Move anyway
    asks:
      all:
        - ask: late
          stop: true
        - last
        - wet
  remove:
    does: remove
    counts: today
    words:
      doing: Removing
    asks:
      first:
        - last
  type:
    does: label
    counts: today
  max:
    does: limit
    counts: today
    asks:
      first:
        - full
    notes:
      - when:
          fewer:
            over: 0
        say: "{fewer} fewer"
      - when:
          more: 0
        say: The same
        nothing: true
goals:
  - say: Get A off the low shelf
    reach:
      holds:
        - thing: A
          in: high
          day: 30
examples:
  - do:
      - do: move
        thing: B
        in: high
        label: Sealed
        day: 15
    then:
      ok: true
      holds:
        - thing: B
          in: low
          day: 14
          label: Sealed
        - thing: B
          in: high
          day: 15
      shown:
        - in: low
          day: 10
          number: 1
      limit:
        low: 5
```

## Today and tomorrow

```repo-change
title: New shelves
flag: NEW_KITCHEN
cases:
  - name: Split
    say: Two shelves from tomorrow
    today:
      - name: low
        people: 3
        places: 4
        things:
          - name: A
            icon: shop
          - name: B
            icon: shop-outline
    tomorrow:
      - name: left
        people: 2
        places: 2
        things:
          - name: A
            icon: shop
      - name: right
        people: 1
        places: 3
        things:
          - name: B
            icon: shop-outline
  - name: Merge
    say: 2 + 3 = 5 places
    today:
      if-on:
        - name: left
          people: 2
          places: 2
          things: []
        - name: right
          people: 1
          places: 3
          things: []
      if-off:
        - name: left
          people: 2
          places: 2
          things: []
        - name: right
          people: 1
          places: 3
          things: []
        - name: low
          people: 0
          places: 2
          things: []
    tomorrow:
      - name: low
        people: 3
        places: 5
        things: []
```

One teapot that is lent from table to table. Plan a table for later, then let the days pass.

```repo-board
kind: days
title: The blue teapot
flag: NEW_KITCHEN
month:
  today: 3
  last: 12
  after: New month
lanes:
  low:
    name: Low table
  high:
    name: High table
  bar:
    name: Bar
states:
  used:
    say: In use
    active: true
  booked:
    say: Booked
    waits: true
  back:
    say: Given back
start:
  - in: low
    from: 1
    to: 12
    state: used
switches:
  clean:
    say: The table is clean
    start: true
refusals:
  past:
    when:
      start:
        below: today
    short: Too late
    text: Day {start} is over.
  same:
    when:
      to:
        same: from
    short: Already there
    text: It is on {to name}.
  order:
    when:
      end:
        below: start
    short: Ends before it starts
    text: "{end} is before {start}."
  booked:
    when:
      waits: true
    short: Already booked
    text: A booking waits.
  twice:
    when:
      overlaps: true
    short: Two tables at once
    text: It is booked on some of these days.
  dirty:
    when:
      clean: false
    short: Dirty
    text: Clean {to name} first.
actions:
  lend:
    asks:
      if-on:
        all:
          - past
          - same
          - order
          - twice
      if-off:
        first:
          - past
          - same
          - order
          - booked
          - dirty
    to:
      - when:
          start:
            same: today
        old: end
        old_state: back
        state: used
      - when:
          start:
            same: stay from
        old: drop
        state: booked
      - when: {}
        old: end
        state: booked
night:
  notes:
    - when:
        day:
          same: last
      say: Nobody works tonight
  to:
    - when:
        day:
          same: last
    - when:
        since end: 1
      state: back
    - when:
        state: booked
        since start: 0
      state: used
goals:
  - say: Use it on the high table
    reach:
      stays:
        - day: 5
          in: high
          state: used
      today: 5
examples:
  - do:
      - do: lend
        from: low
        to: high
        start: 5
        end: 8
    then:
      ok: true
      stays:
        - day: 4
          in: low
          state: used
        - day: 5
          in: high
          state: booked
```

Waiters and the rooms that they serve. Take one away and see who follows.

```repo-board
kind: cover
title: Who serves whom?
flag: NEW_KITCHEN
called:
  cover: Waiter
  thing: Guest
spots:
  hall:
    name: Hall
  garden:
    name: Garden
  attic:
    name: Attic
covers:
  A:
    name: Ann
    team: ours
  B:
    name: Ben
    team: ours
  C:
    name: Cleo
    team: theirs
states:
  served:
    say: Served
  fresh:
    say: Just came in
  choose:
    say: Waits for a choice
  left:
    say: Lost the waiter
  nobody:
    say: Nobody serves here
start:
  hall:
    - A
  garden:
    - A
    - B
  attic: []
things:
  g1:
    at: hall
    cover: A
    state: served
  g2:
    at: garden
    cover: A
    state: served
  g3:
    at: garden
    cover: ""
    state: fresh
  g4:
    at: attic
    cover: ""
    state: nobody
follow:
  - when:
      still: true
    cover: keep
  - when:
      covers: 1
    cover: only
    state: served
  - when:
      covers: 0
    cover: none
    state: nobody
  - when:
      state:
        - fresh
        - left
    cover: none
  - when:
      had: true
    cover: none
    state: left
  - when: {}
    cover: none
    state: choose
one_left:
  say: "{cover name} is alone, and also gets {spots}"
refusals:
  closed:
    when:
      if-off: {}
    short: Closed
    text: The kitchen is closed.
  theirs:
    when:
      cover.team: theirs
    short: Not our waiter
    text: "{cover name} is not ours."
  twin:
    when:
      twin:
        not: ""
    short: The same rooms as {twin}
    text: "{cover name} and {twin} ({twin.team}) would have the same rooms."
  last:
    when:
      in all: 1
      left: 0
    short: The only waiter
    text: Nobody else serves {spot name}.
  one:
    when:
      covers:
        under: 2
    short: No choice here
    text: "{thing} gets whoever serves {spot name}."
  far:
    when:
      reaches: false
    short: Does not serve this room
    text: "{cover name} does not serve {spot name}."
actions:
  put:
    does: put
    asks:
      first:
        - closed
        - theirs
        - twin
    notes:
      - when:
          already: true
        say: Already here
        nothing: true
  take:
    does: take
    asks:
      first:
        - closed
        - twin
        - last
  give:
    does: give
    state: served
    asks:
      first:
        - closed
        - one
        - far
goals:
  - say: Serve all four
    reach:
      has:
        g3:
          state: served
        g4:
          state: served
examples:
  - flag: if-on
    do:
      - do: take
        cover: B
        spot: garden
    then:
      ok: true
      covers:
        attic:
          - A
      has:
        g3:
          cover: A
          state: served
```

Four rules about the price of one tea. The best rank wins, for each field on its own.

```repo-board
kind: pick
title: What does this tea cost?
subject:
  name: Jasmine
  shows:
    Family: Green tea
    Shop: Harbour
fields:
  price:
    say: Price
  gift:
    say: Biscuits
states:
  live:
    say: Live
    wins: true
    holds: true
  asked:
    say: Waits for a yes
    wins: false
    holds: true
  off:
    say: Off
    wins: false
    holds: false
ranks:
  - say: This tea, replaces
    when:
      about: tea
      replace: true
  - say: Its family, replaces
    when:
      about: family
      replace: true
  - say: This tea, one shop
    when:
      about: tea
      where: shop
  - say: This tea, everywhere
    when:
      about: tea
  - say: Its family
    when:
      about: family
  - say: Every tea
    when:
      about: all
same:
  - about
  - where
rules:
  R1:
    facts:
      about: all
      where: everywhere
    sets:
      price: 5
    state: live
  R2:
    facts:
      about: family
      where: everywhere
    sets:
      price: 4
      gift: 1
    state: live
  R3:
    facts:
      about: tea
      where: everywhere
    sets:
      price: 3
    state: live
  R4:
    facts:
      about: tea
      where: shop
    sets:
      price: 2
    state: live
inputs:
  who:
    say: You are
    start: owner
    choices:
      - owner
      - waiter
  about:
    say: For
    start: tea
    choices:
      - tea
      - family
      - all
  replace:
    say: Replaces
    start: false
  field:
    say: Sets
    start: price
    choices:
      - price
      - gift
  value:
    say: Value
    start: 1
    min: 1
    max: 9
refusals:
  strong:
    when:
      who: waiter
      replace: true
    short: Only the owner
    text: A waiter cannot replace.
  clash:
    when:
      clash:
        not: ""
    short: There is one already
    text: "{clash} is about the same."
  calm:
    when:
      state:
        not: asked
    short: Nobody asked
    text: "{rule} does not wait."
  boss:
    when:
      who: waiter
    short: Ask the owner
    text: A waiter cannot do this.
  gone:
    when:
      state:
        not: live
    short: Not live
    text: "{rule} is not live."
actions:
  save:
    does: add
    asks:
      first:
        - strong
        - clash
    to:
      - when:
          who: waiter
        set:
          where: shop
        state: asked
      - when: {}
        set:
          where: everywhere
        state: live
  approve:
    does: state
    asks:
      first:
        - boss
        - calm
    to:
      - when: {}
        state: live
  take down:
    does: state
    asks:
      first:
        - boss
        - gone
    to:
      - when: {}
        state: off
goals:
  - say: Let the family win
    reach:
      wins:
        price: R2
examples:
  - do:
      - do: take down
        rule: R4
    then:
      ok: true
      wins:
        price: R3
        gift: R2
      rule:
        R4: off
```

Shelves that belong to somebody. A tap on the keeper gives a shelf to another one.

```repo-board
kind: places
title: Who keeps the shelves?
flag: NEW_KITCHEN
called:
  thing: Tin
  person: Tin
  owner: Keeper
days:
  today: 10
  last: 30
owners:
  Ann:
    shift: day
  Ben:
    shift: day
  Cid:
    shift: night
containers:
  low:
    name: Low shelf
    owner: Ann
    limit: 2
    is:
      sort: plain
  high:
    name: High shelf
    owner: Ben
    limit: 3
    is:
      sort: plain
  cold:
    name: Cold shelf
    limit: 1
    is:
      sort: cold
things:
  A:
    sort: dry
  B:
    sort: fresh
  C:
    sort: fresh
  D:
    sort: fresh
labels:
  Tin:
    icon: shop
start:
  - thing: A
    in: low
    label: Tin
  - thing: B
    in: high
    label: Tin
refusals:
  dry:
    when:
      thing.sort: dry
      in.sort: cold
    short: "{thing} stays dry"
    text: "{thing} is dry tea."
  full:
    when:
      free:
        under: 1
    short: Full
    text: "{name} has {limit} places."
  theirs:
    when:
      from owner: Ben
    short: Ask {from owner}
    text: "{from owner} keeps {from name}."
  night:
    when:
      in.sort: cold
      owner.shift: day
    short: Not for the night
    text: "{new owner} works by day."
  used:
    when:
      new owner: ""
      here:
        over: 0
    short: Still in use
    text: "{here} tins are on {name}."
actions:
  add:
    does: add
    counts: day
    asks:
      all:
        - dry
        - full
  move:
    does: move
    counts: day
    asks:
      all:
        - dry
        - full
  take:
    does: remove
    asks:
      first:
        - theirs
  keeper:
    does: owner
    with_planned:
      if-off: true
    asks:
      all:
        - night
        - used
    notes:
      - when:
          new owner:
            same: owner
        say: The same
        nothing: true
      - when:
          also:
            not: ""
        say: "{also} too"
goals:
  - say: Leave the low shelf without a keeper
    reach:
      owner:
        low: ""
examples:
  - do:
      - do: keeper
        in: low
        owner: Ben
    then:
      ok: true
      owner:
        low: Ben
        high: Ben
        cold: ""
```

One house from two sides. A table lights up in both.

```repo-board
kind: map
title: Whose table is it?
top: house
ways:
  place:
    say: By place
  people:
    say: By people
boxes:
  house:
    name: Tea house
    what: The whole house
  first:
    name: First floor
    what: Floor
    way: place
  ground:
    name: Ground floor
    what: Floor
    way: place
  hall:
    name: Hall
    what: Room
    in: first
  garden:
    name: Garden
    what: Room
    in: ground
  chief:
    name: All tables
    what: Everybody who serves
    who: Cleo
    way: people
  ann:
    name: Blue tables
    what: Tables of one waiter
    who: Ann
    in: chief
  ben:
    name: Red tables
    what: Tables of one waiter
    who: Ben
    in: chief
  t1:
    name: Table 1
    what: Table
    in:
      - hall
      - ann
  t2:
    name: Table 2
    what: Table
    in:
      - hall
      - ann
  t3:
    name: Table 3
    what: Table
    in:
      - garden
      - ben
  t9:
    name: Table 9
    what: Table
    in: garden
    say: Nobody serves it.
lines:
  - from: ann
    to: hall
    say: Ann serves the hall
people:
  ann:
    say: Ann
    sees:
      - ann
    can: Takes orders at these tables
  owner:
    say: The owner
    sees: all
    can: Changes who serves where
goals:
  - say: Find a table that nobody serves
    reach:
      at: t9
examples:
  - do:
      - do: look
        box: t2
    then:
      at: t2
      lit:
        t2: true
        hall: true
        first: true
        ann: true
        chief: true
        house: true
        t1: false
        ben: false
  - do:
      - do: as
        person: ann
    then:
      as: ann
      hidden:
        t3: true
        ben: true
        garden: true
        t1: false
        first: false
        chief: false
```

## A block with a mistake

This one has a step without a text. It should say so, and the note should still work.

```repo-steps
title: Broken on purpose
steps:
  - name: Counter
```
