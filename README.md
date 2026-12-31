# Exodia Companion

An Obsidian plugin with one review queue for new videos, finished summaries and repo drafts. It works on desktop and mobile.

It adds a **Queue** view to Obsidian Bases. The view reads and changes note properties only. It does not fetch or summarize videos itself: other tools do that and write the notes. It starts no program, unless you set one up for the button described below. The only thing it loads from the network is each video's thumbnail, from YouTube's image server (`i.ytimg.com`).

## Clickable blocks in notes

Five code blocks turn YAML into something to click through. They need nothing else in the note.

| Block | Shows |
|---|---|
| `repo-steps` | Named steps, one open at a time |
| `repo-map` | Parts in layers. Tap one to see what it does, what it uses and what uses it |
| `repo-cards` | Words with meanings, and a filter |
| `repo-board` | A small model to play with. It answers with yes or no, and says why |
| `repo-change` | Something before and after a change, such as two shelves that become one |

`fixtures/vault/30-Repos/tea-shop.md` has an example of each. A block with a mistake shows its text and what is wrong.

### Boards

A board holds its rules as data. There are eight kinds:

| `kind` | For | Its own parts |
|---|---|---|
| `checks` | Inputs, and checks in order | `inputs`, `asks` |
| `sums` | Inputs, checks, and a sum worked out step by step | `inputs`, `steps`, `asks` |
| `path` | One thing that goes from state to state, by actions of different people | `states`, `start`, `actions`, `days_until`, `keeps`, and `calendar` if only some days matter |
| `places` | Things in containers, day by day if there are `days`. They can be dragged or tapped | `things`, `containers`, `labels`, `start`, `actions`, `counts`, `shows`, `days`, and `owners` if a container belongs to somebody |
| `days` | One thing or person that goes from place to place while the days of a month pass | `month`, `lanes`, `states`, `start`, `actions`, `night` |
| `cover` | Spots that people cover, and things that follow the people of their spot | `called`, `spots`, `covers`, `things`, `states`, `start`, `follow`, `one_left`, `actions` |
| `pick` | Several rules about one thing, and the best rank wins for each field | `subject`, `fields`, `states`, `ranks`, `same`, `rules`, `inputs`, `actions` |
| `map` | Boxes in boxes, to look at from more than one side. A tap lights up what belongs to a box. Nothing is refused | `top`, `ways`, `boxes`, `lines`, `people` |

````markdown
```repo-board
kind: checks
title: May I come in?
flag: SUMMER_HOURS
inputs:
  open: {say: The door is open, start: true}
  hour: {say: Hour, start: 18, min: 0, max: 23}
refusals:
  door: {when: {open: false}, short: Closed, pass: Door open, text: Come back later.}
  late: {when: {if-on: {hour: {over: 21}}, if-off: {hour: {over: 17}}}, short: Too late, pass: In time, text: 'At {hour} the shop is closed.'}
asks: {first: [door, late]}
goals:
  - {say: 'Get "Too late"', reach: {shorts: [Too late]}}
examples:
  - {do: [{open: false}], then: {shorts: [Closed]}}
  - {flag: if-on, do: [{hour: 20}], then: {ok: true}}
  - {flag: if-off, do: [{hour: 20}], then: {shorts: [Too late]}}
```
````

A `sums` board works out something from what the reader sets:

````markdown
```repo-board
kind: sums
title: Which badge?
inputs:
  cups: {say: Cups, start: 10, min: 0, max: 200}
  guests: {say: Guests, start: 2, min: 0, max: 20}
steps:
  - name: badge
    say: Badge
    none: none yet
    ladder:
      - {name: Green, at: {cups: 10, guests: 2}, gives: {points: 1}}
      - {name: Black, at: {cups: 50, guests: 5}, gives: {points: 2}}
      - {name: Gold, at: {cups: 100, guests: 10}, gives: {points: 3}}
  - {name: points in all, say: Points in all, adds: [badge, points]}
  - {name: best, say: The best one, highest: [badge, points]}
refusals: {}
goals:
  - {say: Get Black, reach: {gives: {badge: Black}}}
  - {say: Miss only one guest for Black, reach: {gives: {badge: Green, missing guests: 1}}}
examples:
  - {do: [{cups: 50, guests: 5}], then: {gives: {badge: Black, points in all: 3, best: 2}}}
```
````

- **`steps`** are worked out in order. Each has a `name` and one of `plus`, `minus` (names), `divide` (two names), `percent` (a name, and how many percent), `first` (lines `{when, is}`: the first that holds, and the last one has `when: {}`. With `text` in place of `is` in every line, the step gives words, and `bad: true` marks a line as bad news), `ladder`, `adds` or `highest` (a ladder, and the name of what its rungs give). A later step, a refusal and a goal can use the name of an earlier one. A step with `say` is a line on the board, with its `unit`, and `when` hides the line. `round` is `up` or `down`.
- A **`ladder`** is climbed from the first rung. A rung is reached if every fact in `at` is there or above; a text there names another fact. It stops at the first rung that is not reached. The step is the name of the last reached rung (or `none`), and `missing cups` says how much is left until the next one.
- A `sums` board has no button that passes a refusal.
- The sum is worked out before the refusals. If one says no that tests inputs only, no number is shown. In `goals` and `examples`, `gives` names what must come out.

- **`refusals`** are the reasons for a "no". All lines of `when` must hold: a value, a list of values, or `{under: 5}`, `{over: 5}`, `{not: x}`, and `{below: fact}`, `{same: fact}`, `{differs: fact}` to compare with another fact. In a `path`, `leaves` names the kept values that change although the answer is no. There and in `set`, `{add: 1}` makes a kept number go up. What a step `asks_for` is remembered only if it is in `keeps` too. With `only`, a refusal is only asked if that holds, and in `checks` its lamp is only there then.
- **`asks`** is the order of the checks: `first` shows the first one that fails, `all` shows every one. Use one of the two.
- **`notes`** say more when the answer is yes: the first line that holds, `{when, say}`. With `nothing: true` nothing changes. A `title` takes the place of "Accepted", for a yes that is bad news, such as an upload that failed. It can name facts in braces, such as `{where}`.
- **`show`** in a `path` lists the kept values to draw: `{of: 5}` as dots, `{boxes: [...]}` as a box for each value, `{good: value}` as a card that is ticked at that value, and `{reached: now}` as that word once the day of `days_until` has come. `say` renames one. Without `show`, every kept value is drawn once something changed.
- **`only`** on an action has its button just when that holds. It can ask for kept values and `state`.
- **`flag`** adds a switch, and `if-on` and `if-off` say what differs. One switch counts for the whole note.
- **`by`** in a `path` is one person or a list. With `days`, nobody has to be chosen: `days: 1` is the next day, `days: 0` something that just happens, and `days: next stop` goes to the next stop of the `calendar`. With `own_steps: true`, only the buttons of the chosen person are there.
- **`owners`** in `places` are the people a container can belong to, and `owner` in a container is the first one. An action that `does: owner` gives it to another one, or to nobody (`owner: ''`, and `nobody` in `called` is the word for it). With `with_planned`, every container that shares a thing with it, on whatever day, gets the same owner too. A refusal can compare `thing.x` and `in.x` (from `is` of the container) with `owner.x` of the new owner. A container with a `limit` and no `people` is filled by its things, and `free` is what is left.
- **`night`**, **`follow`** and **`ranks`** are lists where the first line that holds decides: the state of a stay on the next day, who a thing goes to after a change, and how strong a rule is.
- **`boxes`** in a `map` name the box or boxes that they are in (`in`), and those of the first level name a column (`way`). `lines` join boxes that are not in each other, and `people` say whose eyes a reader can borrow: what they see (`sees`) and what they can do (`can`).
- **`examples`** say what must come out. `node check-boards.mjs <folder>` plays them for every `.yaml` file in a folder that has the data under `board`, and `change` for `repo-change`.

## A button that updates notes

The block `repo-update` draws a button, on desktop only. It is for notes that a program of yours writes.

````markdown
```repo-update
repo: tea-shop
```
````

The button is off until you enter the full path of that program under **Settings → Exodia Companion → Updater**. A click then runs `<program> update tea-shop --fetch` with your rights, without a shell, and shows the lines that it prints. A note can only choose the name after `update`, and only letters, digits, `.`, `_` and `-` are allowed in it. The program should refuse names that it does not know.

## Summary audio

The server uploads a summary's audio to the storage that the Remotely Save plugin syncs, while the note that says `audio: ready` arrives sooner through your note sync. When such a note arrives and the file is not on the device, this plugin runs Remotely Save's sync, so the audio follows in seconds. Without Remotely Save it does nothing. Such a sync shows Remotely Save's own messages, as a sync that you start yourself does.

## Install

1. Install **BRAT** from Obsidian's community plugins and enable it.
2. In BRAT's settings, choose **Add beta plugin** and enter `pewh/exodia-companion`.
3. Enable **Exodia Companion** under **Community plugins**.

It needs Obsidian 1.11.4 or later.

## Try it with sample notes

```bash
npm ci && ./package.sh
```

Unzip `dist/queue-sample.zip`, open the folder as a vault and open **Review Queue**.

## Develop

```bash
npm test
```

This is a personal project, published so that BRAT can install it. Each release replaces the files here with a copy from the main project.
