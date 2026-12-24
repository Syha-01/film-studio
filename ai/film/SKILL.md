---
name: film
description: Make or change a video, film, promo, trailer, clip, intro or animation as a project the user can open and edit in Film Studio (~/film-studio, command `film`). Use whenever they ask for a video of any kind, or ask to change or export one.
---

# Making films they can touch up

Every video is a project in the editor, never a loose render script: they open it, click a thing in the picture and change it. A project is a folder in `~/Videos/Projects/<name>/`: `project.json`, `media/`, `scenes/`, `versions/`. The app and you work on the same files. If it's open there while you write, your change shows up in the window by itself and they can undo it. They may have changed things too, so read `project.json` again right before you write it, and change only what was asked for.

`film guide` prints this page and `film guide --all` adds every setting there is.

## How to go about it

1. `film list`. Is there a project for this already? Then change that one: `film keep "Name" "Before …"` first, then edit `project.json`.
2. `film new "Name"` (or `--size 1080x1920`), `film add "Name" file …` for pictures, clips, music. `film sounds` lists effects; add one by its path. Put a sound's `hit` on the moment it belongs to: `start = moment - hit`.
3. Write `project.json`. `film fields` and `film fields text` print every setting, its range and its default, straight from the app. Don't guess names. Leave out what's at its default.
4. `film check "Name"`, then `film shots "Name" /path/sheet.jpg 0.5 2 4-9/0.5` and **look at the sheet**. Check the moments between things too, not only where they rest. Fix, look again.
5. Show them stills before a full render. `film render "Name" --k .5` is a quick draft. `film render "Name" --kinds full,share,discord` is the real thing, in `~/Videos`, never over an older file. Only stretches that changed are drawn again.
6. Finish with `film open "Name"` when they're at the computer, and tell them the project's name.

One render at a time: two at once can run a computer out of memory.

## project.json

```json
{ "format": 1, "name": "…", "width": 1920, "height": 1080, "fps": 60, "duration": 26,
  "music": { "bpm": 120, "offset": 0, "beats": 4 },
  "look": { "bloom": 0.45, "keys": { "fade": [[0, 1, "smooth"], [0.6, 0]] } },
  "camera": { "keys": { "z": [[0, 0, "smooth"], [4.6, 120, "in"], [6.2, 5000, "out"]] } },
  "layers": [ { "id": "t1", "type": "text", "row": 0, "start": 0.5, "end": 5.4, "text": "Start with\n*one line.*", "size": 230,
               "in": { "type": "rise", "each": "line", "gap": 0.09, "dur": 0.8 }, "out": { "type": "fade", "dur": 0.3 }, "hold": { "type": "push" } } ] }
```

- Pixels from the middle of the frame, y down. `depth` is further away. A thing at depth D is life size when the camera's `z` is D. Row 0 is in front.
- Keys are `[seconds, value, ease]`. On a layer the seconds count from its start; on camera and look, from the film's. The ease is the way to the next key.
- `*stars*` take `color2`. `in`/`out`/`hold` types are in `film fields`. `dir` is the way a thing travels.
- Give layers a `name` they'd recognise. It's what they read on the timeline.
- `library/templates.mjs` in the app has seven worked examples. `one-shot` is the pattern for an unbroken camera: things stand at depths 5,000 apart, and each one fades out as the camera sets off, before it's flown through.

## Things in 3D

`world` (sky and sea, or lamps and a floor), `solid` (standing words), `model` (a .glb), `train`, `station`, `board`, `planet`, `rockets`. They share one light, one ground and the film's camera. A film with any of them needs a `world` layer behind, over the same time.

- A hundred px are a metre. `x` across, `depth` away from us, `up` off the ground; the ground is the world's `y` px down (300). `tiltY` turns a thing round.
- A flat layer with `deep: true` goes behind and in front of them, and shows in the ground.
- `film add "Name" thing.glb` takes a model in. Squeezed ones (Draco, Meshopt, KTX2) are refused, and it says what to do.
- `in-the-round` in the templates has all of it: two places, a path in each, a whip pan between.

## Cuts

A transition is `"cut": { "type": "whip", "dur": 0.6 }` on the layer that comes in, where another on the same row ends as it starts. It's centred on the cut; both sides go on past it. Types: fade color flash blur wipe circle ink push whip zoom spin cube. `dir`, `color` and `all` (the whole picture goes, not just those two; always so with 3D) are in `film fields cut`. `in` of the one and `out` of the other don't count then. Between two sounds, `fade` crosses them over.

## The camera's path

- Keys with the ease `flow` go round corners without stopping: use it on `x`, `y` and `z` at the same times. In the app they can be dragged on a map, from above, the side or the front.
- `"aim"`: `hand`, `path` (along the way it goes) or a layer's id. It takes keys too: `"aim": [[0, "a", "hold"], [7, "b"]]`. `pan` and `tilt` are added on top.
- For a new scene the camera jumps: a key with `hold` one frame before the cut, and the new place on it. Over a transition each side then keeps its own camera.

## When layers aren't enough

For a world of its own, write a scene: `film scene "Name" the-sea` makes `scenes/the-sea/film.js`, a small working example. The rules:

- `draw(t, final)` draws moment t and depends on nothing else: no clock, no `Math.random()`, no state from the last frame. `final` is for the export: average moments across `0.5/60` s for motion blur.
- Read sizes from `SIZE` and scale by `W / 1920`. It's drawn smaller in the preview.
- **Everything they might change is a part**, in `Ed.parts([...])`: every line of words, number, picture, name, colour, camera, light. `Ed.at(id, t)` says what it's set to now. Without that the scene is a sealed video to them.
- `mark(id, x, y, w, h)` where each part lands, so that clicking on it in the picture finds it.
- No network. Files live in the scene's own folder or in `media/`.

To change something inside such a scene, `film parts "Name" some words` finds a part and prints its id, settings and layer. Changes go on the layer in `project.json`, not in the scene's code:

```json
"edits": { "title": { "text": "New words", "keys": { "x": [[2, 0, "smooth"], [4, 200]] } } }
```

## What makes one good

- Show, don't tell: no words for what the picture already says.
- Text reads downwards: the big thing first, what explains it underneath.
- Cuts and moves on the beat.
- Names stay readable: about 150 px a second, at least 5 s on screen.
- Nothing flashes more than 3 times a second.
