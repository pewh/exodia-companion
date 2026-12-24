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

## A block with a mistake

This one has a step without a text. It should say so, and the note should still work.

```repo-steps
title: Broken on purpose
steps:
  - name: Counter
```
