# <img src="https://raw.githubusercontent.com/KristianSic/critters/main/logo.svg" width="48" align="absmiddle" alt="A winking frog, the critters logo"> critters

[Check it out !](https://kristiansic.github.io/critters/)

Hand-inked animal avatars as SVG, drawn from a user id like `wet-formidable-pheasant`.
The same id always gives the same avatar, within one version of the package. There are faces for 362 animals.

![A frog with heart eyes, a starfish in sunglasses and a monkey with a bow sticking its tongue out](https://raw.githubusercontent.com/KristianSic/critters/main/preview.png)

Get it from [npm](https://www.npmjs.com/package/@kristiansic/critters):

```sh
npm install @kristiansic/critters
```

```ts
import { critter } from '@kristiansic/critters'

element.innerHTML = critter('wet-formidable-pheasant')
```

`critter(id, options?)` returns an SVG string with a `0 0 100 100` viewBox.

## How an id is read

Ids are words joined with `-`, in the shape `unique-names-generator` makes with two adjectives and an animal.

| Word | Sets |
|---|---|
| last (`pheasant`) | the animal; a word that is not a known animal gets one picked by its hash |
| first (`wet`) | the background's hue |
| second (`formidable`) | the accessory or expression, or none |

An id with fewer than three words, such as a bare `pheasant`, wears nothing and sits on plain paper.
The whole id also sets how the lines wobble.

## Options

| Option | Type | Default | |
|---|---|---|---|
| `outline` | `boolean` | `false` | Ink lines only, no colors. |
| `layered` | `boolean` | `true` | Lets some accessories bring a second one along (a sad critter may also wear a bandaid). |
| `animals` | `string[]` | all | The only animals an id may become. Any other word gets one of these picked by its hash. |
| `groups` | `string[]` | all | The only groups the animal may come from. Empty means all. |
| `background` | `boolean` | `true` | `false` gives every avatar the same plain paper ground instead of a colored one. |
| `round` | `boolean` | `true` | A round ground; `false` for a square one. |
| `wobble` | `boolean` | `true` | `false` draws clean lines and shapes, without the hand-drawn randomness. |
| `bold` | `boolean` | `false` | Heavy, even outlines with round corners and softer colors, instead of thin lines inked by hand. |
| `backgroundColors` | `string[]` | none | The ground's color is picked from these by the id, instead of from the first adjective. |
| `size` | `number \| string` | none | The SVG's width and height, in pixels or any CSS length. Left out, it fills its container. |
| `look` | `Look` | `lookOf(id)` | Draws this look instead of the one read from the id. |

The groups are `mammal`, `bird`, `reptile`, `amphibian`, `fish`, `bug`, `blob` and `star`.

### Only the id generator's animals

The animal dictionary of `unique-names-generator` has 355 animals, all of which have a face.
Seven more faces exist that it never produces (bullfrog, dartfrog, firebelly, hellbender, pufferfish, redpanda, treefrog).
To draw only what the generator can come up with, pass its dictionary:

```ts
import { animals } from 'unique-names-generator'

critter(id, { animals })
```

### Keeping avatars the same across versions

An id gives the same avatar only within one version of this package.
The accessory is picked by hash from the list of accessories, so a version that adds one hands most ids a different accessory.
The same goes for the fallback animal of an id that does not end in a known one, and for a changed `animals`, `groups` or `backgroundColors` list.

If a user's avatar must not change, save their look once and pass it back on every render:

```ts
import { critter, lookOf } from '@kristiansic/critters'

user.look = lookOf(user.id) // once, when the user is created
critter(user.id, { look: user.look })
```

For users who already exist, save their looks before updating to a version that adds accessories or animals.
A saved look pins the animal, the hue and the accessories. If a later version redraws one of them, the new drawing still shows.

## Other exports

- `lookOf(id, layered?, animals?, groups?)` returns the `Look` an id gets: `{ animal, hue, accessories }`.
  Change it and pass it back as the `look` option to draw a variation.
- `faces` is a `Map` from animal name to its face (group, kind, colors and parts).
- `ACCESSORIES` lists the accessories and expressions.
- Types: `Options`, `Look`, `Accessory`.

## Using it

The package is a single ES module with no dependencies and ships its own types.
It runs in the browser and in Node.

## Development

```sh
npm install
npm run dev
npm run typecheck
npm run build:lib  # the package, into lib/
```

Animals are rows in `src/animals.txt`, one per animal: head, ears, snout, whiskers, teeth, extras, pattern, two colors and kind.
