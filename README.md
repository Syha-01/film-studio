# Film Studio

**Ask an AI for a video, then open it and touch it up yourself.** Film Studio is a video editor for Linux that Claude, or any other AI that can use a terminal, can work in as well as you can.

What the AI makes isn't a finished video you're stuck with. It's a project: every word, picture, colour, sound and camera move is there on the timeline to click on and change. Or make the whole film by hand, with moving type, pictures, clips and 3D under one camera, all drawn on the graphics card.

![Around things in 3D, one of the films it comes with](docs/film.webp)

*One of the films it comes with. Type your own words, or tell an AI what they should be.*

- [Make a video with AI](#make-a-video-with-ai)
- [What you need](#what-you-need)
- [Install](#install)
- [Your first film](#your-first-film)
- [The window](#the-window)
- [Moving things with keys](#moving-things-with-keys)
- [3D](#3d)
- [Transitions](#transitions)
- [The camera](#the-camera)
- [Music and sound](#music-and-sound)
- [Exporting](#exporting)
- [Keyboard and mouse](#keyboard-and-mouse)
- [The `film` command](#the-film-command)
- [The project file](#the-project-file)
- [Scenes in code](#scenes-in-code)
- [When something's wrong](#when-somethings-wrong)
- [How it's built](#how-its-built)
- [Licences](#licences)

## Make a video with AI

![The app open while its project file is written: a sky, a train, the words, night, a camera path and sound turn up one after another](docs/ai.webp)

*The app is open here and nobody is touching it. The project file is being written by an AI, and each change turns up by itself.*

You ask in your own words:

> Make me a 20 second film about my garden with the photos in ~/Pictures/garden. Calm, no music, end on the one with the roses.

The AI makes a project, puts your files in it, writes the film, looks at frames of it to check its own work, and opens it in the app. Then it goes back and forth:

- **You change things by hand.** Move the words, swap a photo, redraw the camera's path.
- **You ask for more.** *"Make the second part slower"*, *"the title is too close to the edge at 4 seconds"*, *"give me a tall version for my phone"*.
- **You both work at once.** The app puts the AI's changes together with yours, and `Ctrl Z` undoes them like your own. The instructions tell the AI to read the film again before it writes, so that what you did stays in.

### Set it up

[Install the app](#install) first. The instructions for the AI are one file, [`ai/film/SKILL.md`](ai/film/SKILL.md), in the open [Agent Skills](https://agentskills.io) format, so several of them read it as it is.

**Claude Code**

```
mkdir -p ~/.claude/skills
ln -s ~/film-studio/ai/film ~/.claude/skills/film
```

**Codex, Gemini CLI** and others that read `~/.agents/skills`

```
mkdir -p ~/.agents/skills
ln -s ~/film-studio/ai/film ~/.agents/skills/film
```

After that, just ask for a video.

**Any other AI that can run commands.** There's nothing to set up. Start your request with this:

> Run `film guide` and follow it.

**A chat with no access to your computer.** It takes a little more by hand:

1. Run `film new "My film"`, then `film add "My film"` with your photos, clips and music after it. It prints what each file is called in the film.
2. Run `film guide --all > guide.txt` and give the chat that file. It has the instructions and every setting there is.
3. Give it those file names, say what you want, and ask for the whole `project.json`.
4. Save the answer over the `project.json` in the film's folder, which `film list` shows.
5. Run `film check "My film"`. If it finds mistakes, paste them back.

A chat like that can't see the film, so expect to touch up more yourself.

### Why it works well with AI

- **A film is a readable file.** One `project.json` with the layers, times and settings in it. There's no hidden format to get wrong.
- **The AI can see what it made.** `film shots` puts frames from any moment on one picture for it to look at.
- **It can check itself.** `film check` says in plain words what's wrong, and `film fields` lists every setting with its range, so it doesn't have to guess.
- **Nothing gets lost.** `film keep` saves a version before a big change, and exports never write over each other.
- **It can go further than the buttons.** For something the app has no layer for, it can write [a scene in code](#scenes-in-code), and what's in it can still be changed in the app.

It was made with Claude Code, and that's what it's been tested with. The rest only needs files and commands, so others should manage too, but I haven't tried them yet. If one trips over something, open an issue.

The app itself has no AI in it and sends nothing anywhere. What your AI sees is up to the AI you use: it can read the film's files and look at frames, so think of that before you put private photos in.

## What you need

| | |
| --- | --- |
| **Linux with a desktop** | Made and tested on Ubuntu 26.04, GNOME on Wayland. It hasn't been tried on anything else yet. |
| **A graphics card with WebGL2** | Laptop graphics are enough: it's made on an Intel Iris Xe. |
| **Node.js 22.12 or newer** | It's tested on 26. |
| **ffmpeg** | Reads clips and writes the finished video. |
| **Chrome or Chromium** | Only for `film shots`, `film render`, `film parts` and the tests. The window doesn't need it. |
| **ImageMagick** | Only for `film shots` with several frames on one sheet. |

On Ubuntu:

```
sudo apt install ffmpeg imagemagick git
```

Ubuntu's own Node can be too old. Check with `node -v`, and get a newer one from [nodejs.org](https://nodejs.org) if you need it.

## Install

```
cd ~
git clone https://github.com/Syha-01/film-studio.git
cd film-studio
./install.sh
```

It downloads what the app is built from (about 430 MB, most of it Electron), puts **Film Studio** in your app menu and the `film` command in `~/.local/bin`. The app runs from this folder, so keep the folder. If you move it, run `./install.sh` again.

To update:

```
cd ~/film-studio && git pull && npm install && ./install.sh
```

To remove it, delete the folder, `~/.local/share/applications/film-studio.desktop` and `~/.local/bin/film`. Your films are somewhere else and stay.

## Your first film

![New film, with the shapes and the films to start from](docs/new.jpg)

1. Open the app and press **New film**. Start empty (wide, tall or square), or from one of the seven that already move. **Around things in 3D** shows the most.
2. Click the words in the picture, then type your own on the right.
3. Press `Space` to play.
4. Drag things about in the picture, and drag their bars on the timeline to change when they're there.
5. To add something, open **Add** on the left and click it. It lands at the playhead.
6. Press **Export**. The video goes to your `Videos` folder.

There's no save button because it saves as you go. **Undo** goes back step by step. To keep a version you can return to, open the `⋯` menu and choose **Versions**.

## The window

![The editor with some 3D words picked](docs/editor.jpg)

**Left: what goes in.**

- **Layers** lists everything in the film.
- **Add** has four shelves: **Flat** (words, numbers, pictures, clips, shapes, backgrounds, particles, walls of pictures, lists of names), **3D**, **On a cut** (transitions) and **Sounds**.
- **Files** is for your own pictures, clips, sounds and 3D models. Bring them in there or drop them anywhere in the window. They're copied into the film's folder, so the original can move or go.

**Middle: the picture.** Click a thing to pick it, drag it to move it, and use the corners to size it. It lines up with the middle and the edges as you drag; hold `Alt` to stop that, or `Shift` to go in a straight line. The camera button saves the frame you're on as a picture at full size.

**Right: settings** for whatever is picked. With nothing picked you see the film itself: its shape, length, beats a minute and look. The looks are ready-made light and colour, and **Light and colour** under them has every setting: glow, exposure, contrast, warmth, dark corners, grain, motion blur and a fade to black.

**Bottom: the timeline.**

- Rows higher up are in front.
- Drag a bar to move it, or its ends to make it longer or shorter.
- The ruler has seconds on top and bars of music below. Things snap to beats and to each other. The magnet turns that off.
- Drag along the ruler with `Shift`, or press `I` and `O`, to mark a stretch. You can then play only that, export only that, or cut it out of everything at once.
- The eye hides a row and the speaker silences one.

### How things come, stay and go

Every flat layer has three movements you can pick without any keys:

- **Comes:** fade, rise, slide, grow, slam down, out of focus, typed, flip up, drop and settle, letters close in, wipe, circle open, ink, flash. Words can do it all at once, by line, by word or by letter.
- **While it's there:** slow push in, slow pull back, drift, float, breathe, sway.
- **Goes:** the same list as for coming.

In words, put `*stars*` round a part to give it the second colour.

## Moving things with keys

A key says "at this moment, this setting is this much". The app works out everything between two keys.

1. Put the playhead where the change should start.
2. Click the **diamond** beside a setting. That's the first key.
3. Move the playhead and change the setting. That's the second.

Nearly every number and colour with a diamond works this way, on layers, on the camera and on the light. Keys show as diamonds on the timeline, where you can drag them. **Then goes** under the setting is how it travels to the next key: smooth, slow start, fast then settle, small overshoot, spring, constant, or a jump. **Flowing round corners** passes through a key without stopping there, which is the one to use for a camera path.

## 3D

Open **Add**, then **3D**:

| | |
| --- | --- |
| **Sky and ground** | A real sky with a sun you can set, clouds and stars, over a sea or a floor. Or studio lamps. |
| **3D words** | Any font, standing up, in paint, metal, glow, stone, wood or pictures. |
| **3D model** | A `.glb` file of your own. |
| **Train, Station, Board** | A train with up to 70 coaches and lit windows, a platform, and a board for words or a picture. |
| **Planet** | Turns, and can have your pictures standing all over its land. |
| **3D fireworks** | They light up what's below, and the sea shows them. |

Things in 3D share one light, one ground and one camera, so they need a **Sky and ground** behind them. The app adds one if there isn't any. A hundred pixels are a metre.

When something 3D is picked there are three buttons above it: lift it off the ground, turn it round, and size it. Dragging the thing itself moves it over the ground.

**Your own models.** Save as `.glb`. In Blender that's **File, Export, glTF 2.0**. If the model has animations, pick which one plays under **Plays**. Files squeezed with Draco, Meshopt or KTX2 can't be read, so export without compression.

**Flat things among 3D ones.** A flat layer can go in with the rest, so that it's hidden behind things and shows in the water. It's a switch in its settings.

## Transitions

![The transitions, and a whip pan halfway](docs/cut.jpg)

1. Put two things one after the other **on the same row**, so that one ends where the next starts.
2. Open **Add**, then **On a cut**, and drag a transition onto the place where they meet. A click puts it on the cut nearest the playhead.
3. Click it on the timeline to change it. Drag its edges to make it longer or shorter. `Del` takes it away.

There are twelve: crossfade, through a colour, flash, out of focus, wipe, circle, ink, push, whip pan, zoom through, spin and cube.

Usually only the two things change and what's behind them stays. Turn on **The whole picture goes** to take everything along. With 3D it's always the whole picture. Two sounds that meet can crossfade too.

## The camera

![The camera's path from above, beside the picture](docs/path.jpg)

One camera sees the whole film. Click **Camera** on the timeline for its settings: across, down, forward, zoom, turning, lens blur and a hand-held shake. They all take keys.

For a move through a place, use the map. Press the **path** button under the picture, and the film from above opens beside it.

- **Point by point:** drag the camera to where it should be, move the playhead, drag it again. Every circle is a point, and you can drag those later. Click the line to put one in between.
- **In one go:** press **Draw a path** and draw the way it goes. Set how many seconds it takes, or mark a stretch first and it takes that.
- **From the side** and **From the front** show how high it is.
- Drag the background to move the map, and use the wheel to zoom it.

**Looks** decides which way it faces: by hand, along the path, or at a thing in the film. Following a thing keeps it in the middle however the camera moves. It takes keys, so the camera can look at one thing and then at another.

For a new scene, put the playhead on the cut and press **Start a new path here**. The camera jumps there. If there's a transition over that cut, each side keeps its own path.

## Music and sound

Drop a song in the window and it goes on the timeline. With nothing picked, press **Find the beat by listening** and the ruler's bars line up with it, so what you drag snaps to the beat. If it guesses wrong, set **Beats a minute** and **First beat** by hand.

**Add**, then **Sounds** has 24 effects: whooshes, hits, rises, booms, clicks, a sea, wind and more. Those that build up to something land with their hit on the playhead, so put the playhead on the moment and click.

Each sound has volume (with keys), a fade in and out, speed and left or right.

## Exporting

![The export window](docs/export.jpg)

| | |
| --- | --- |
| **Full quality** | The one to keep and to upload. |
| **Lighter** | The same size of picture in a smaller file. |
| **For Discord** | Always under 10 MB. |

Videos are MP4 (H.264 and AAC) and go to `~/Videos`. A file that's already there is never written over: the next one is called `v2`.

Every frame of an export is an average of 16 moments, which is where the motion blur comes from, so it takes longer than playing. A 14 second film full of 3D at 1080p and 60 frames a second took a bit over two minutes on an Intel Iris Xe. After that, only the parts you changed are drawn again.

You can close the export window and go on editing. If you close the app, it finishes the export first.

## Keyboard and mouse

| Key | What it does |
| --- | --- |
| `Space` | Play and pause |
| `←` `→` | One frame back or on |
| `Shift` `←` `→` | One beat back or on |
| `↑` `↓` | To the cut before or after |
| `Home` `End` | To the start or the end |
| `I` `O` | Mark where a stretch starts and ends |
| `S` | Cut what's picked in two at the playhead |
| `Shift S` | Cut everything in two there |
| `Del` | Delete what's picked |
| `Shift Del` | Delete it and close the gap |
| `Ctrl D` | Another one like it |
| `Ctrl C` `Ctrl V` | Copy, and paste at the playhead |
| `Ctrl A` | Pick everything |
| `Ctrl Z` `Ctrl Shift Z` | Undo and redo |
| `Ctrl wheel` | Zoom the timeline |
| `Shift Z` | Show all of the timeline |
| `Alt` while dragging | Don't snap |
| `Shift` click | Pick several |
| `Ctrl E` | Export |
| `F11` | Full screen |
| `?` | This list, in the app |

## The `film` command

The same films, from a terminal. This is what an AI uses, and you can too. The app can stay open: what changes on disk shows up in the window.

```
film new "My film"                          make one; prints its folder
film new "My film" --size 1080x1920         a tall one
film add "My film" song.mp3 photo.jpg       copy files into it
film list                                   every film
film fields                                 the kinds of layer, movement, transition and look
film fields text                            every setting of one kind, with its range
film check "My film"                        anything wrong in its project file
film shots "My film" sheet.jpg 0 2.5 4-6/0.5    frames on one sheet: at 0, at 2.5, and from 4 to 6 every half second
film render "My film" --k .5                a quick draft at half the size
film render "My film" --kinds full,share,discord
film render "My film" --from 3 --to 9       only a part
film keep "My film" "before the new ending" keep a version
film sounds                                 the sounds it comes with
film scene "My film" "The sea"              start a scene in code
film parts "My film"                        what can be changed inside such a scene
film open "My film"                         open it in the app
film guide                                  how to make a film, for an AI to read
film guide --all                            the same, with every setting there is
```

`film import` and `film refresh` are for bringing in films made outside the app, with a converter for each in a `films/` folder. This repo has none.

## The project file

Everything about a film is in `~/Videos/Projects/<name>/`:

```
project.json    the film
media/          the files it uses
scenes/         scenes written in code
versions/       the versions you kept
```

This is a whole film:

```json
{
  "format": 1, "name": "Hello", "width": 1920, "height": 1080, "fps": 60, "duration": 6,
  "music": { "bpm": 120, "offset": 0, "beats": 4 },
  "look": { "bloom": 0.45, "keys": { "fade": [[0, 1, "smooth"], [0.6, 0]] } },
  "camera": { "keys": { "z": [[0, 0, "smooth"], [6, 200]] } },
  "layers": [
    { "id": "hello", "type": "text", "row": 0, "start": 0.5, "end": 5.5,
      "text": "Hello,\n*world.*", "size": 230, "color2": "#ffcf4a",
      "in": { "type": "rise", "each": "line", "gap": 0.09, "dur": 0.8 },
      "hold": { "type": "push" },
      "out": { "type": "fade", "dur": 0.3 } },
    { "id": "sky", "type": "back", "row": 1, "start": 0, "end": 6 }
  ]
}
```

- `x` and `y` are pixels from the middle of the picture, with `y` going down.
- `depth` is how far away a thing is. Something at depth 5000 is its real size when the camera's `z` is 5000.
- Row 0 is in front.
- Keys are `[seconds, value, how it goes on]`. On a layer the seconds count from where the layer starts. On the camera and the look they count from the start of the film.
- A transition is `"cut": { "type": "whip", "dur": 0.6 }` on the layer that comes in.
- Leave out anything you don't want to change. `film fields` has every setting and what it is when left out, and `film check` finds mistakes.

`library/templates.mjs` has the seven films it comes with, written this way.

To keep things in other places, set `FILM_ROOT` (projects), `FILM_OUT` (finished videos) or `FILM_CACHE` before you start it.

## Scenes in code

For something layers can't do, a layer can be a small web page that draws itself:

```
film scene "My film" "The sea"
```

That puts a working example in the film's `scenes/` folder and on the timeline. It has one rule: `draw(t)` draws moment `t` and depends on nothing else. No clock, no `Math.random()`, nothing remembered from the frame before. That way any frame can be drawn on its own.

What you list in `Ed.parts([...])` (words, colours, numbers, pictures, the camera) can be changed in the app like any layer: by clicking on it, with keys, on the timeline. The rest stays as you wrote it.

A scene is code, and it runs when you open the film. Only open projects with scenes from people you trust.

## When something's wrong

**`film` isn't found.** `~/.local/bin` has to be on your `PATH`. Ubuntu adds it when the folder exists, so log out and in again.

**It doesn't start.** Run `~/film-studio/film-studio` in a terminal and read what it says. After an update, run `npm install && ./install.sh` again.

**It plays in jerks.** While it plays it leaves out frames to stay with the sound. The export has every frame, so it isn't affected. The first seconds after opening a film with 3D are the slowest. Large clips are heavier than anything the app draws.

**The picture is slow or black.** Open `chrome://gpu` in Chrome. If WebGL2 isn't on the graphics card there, it won't be here either, and the drivers are the place to look.

**A model won't come in.** It has to be a `.glb` without Draco, Meshopt or KTX2 compression.

**Disk space.** Parts of films that are already drawn are kept in `~/.cache/film-studio`, up to 20 GB and for a month at most. You can delete that folder any time.

**The sandbox on Ubuntu.** Ubuntu only lets an app use Chrome's sandbox if it has an AppArmor profile. Without one the app still works, with the sandbox off. To turn it on, with the app in `~/film-studio`:

```
cd ~/film-studio
sudo cp electron/film-studio.apparmor /etc/apparmor.d/film-studio
sudo apparmor_parser -r /etc/apparmor.d/film-studio
```

## How it's built

An Electron window onto a small server that answers only this computer, and only with a key. Nothing goes online: fonts, sounds and films are all on your disk.

- `engine/` draws. WebGL2, in linear light, everything a function of the time. The window, the stills and the export all use it, so what's on screen is what comes out. `schema.js` is the one list of settings; the inspector, the checker and `film fields` read it. `three/` is the 3D, `cuts.js` the transitions and `camera.js` where the camera is.
- `srv/` has the projects on disk and the export.
- `ui/` is the window, in React. `electron/` is the shell round it.
- `ai/` has the instructions for an AI.
- `library/` has the fonts, the sounds (made by `make.py`), the films to start from and the scene to start from.
- `test/` is `npm test`. It works the real window in a hidden Chrome and takes about a minute. One of its checks needs a film that isn't in this repo, and is left out without it.

After changing something in `ui/`, run `npm run build`. The engine isn't built, so there a restart is enough.

## Licences

**The code has no licence yet.** You can read it and run it, but until there is one, ask before you publish something built from it.

The fonts keep their own: the SIL Open Font License for all but Permanent Marker, which is under Apache 2.0. The full texts are in `library/fonts/LICENSES.txt`. The land on the planet comes from [Natural Earth](https://www.naturalearthdata.com), which is in the public domain. The sounds are made by the code in this repo.

What you make with it is yours.
