# Streams Widget
*Widget type: `"streams"` | draft spec | November 2026*

> **Built** 2026-11-29 (first version). Code: `src/lib/streams.ts` (the
> pure rules: terms, steps, moments, overlaps), `src/widgets/streams/`
> (the block, its rows, figure and export part), the store's stream
> actions. `docs/decisions.md`, "The Texture Widget Is Called Streams",
> "Streams, Designed" and "The Widget You're Editing". Open questions are in
> §9; what the first version leaves out is in §8.

A widget that shows **what is sounding**: one row per stream (a kick, a
synth bass, a lead vocal, a riser, a melody), on while it sounds, drawn as
its own block on the shared timeline. Segments says where in the form a
moment is; Streams says what fills it. A stream's span carries how it sounds
as well as when: how prominent it is, and how far forward in the mix.

"Stream" is auditory scene analysis's term for sounds the ear groups into one
strand (Bregman). It covers an instrument, an effect and a melody alike, which
"instrumentation" doesn't.

---

## 1. What it is for

- Instrumentation and texture: which parts play when, and how the texture
  thickens and thins across a form.
- Production: risers, sweeps, impacts and drops in and out, aligned with the
  formal moments they serve.
- Timbre and mix: what is in front and what is behind.
- Melody: when a hook or a countermelody is present.

The widget shares the timeline, the playhead, the moments and the vocabulary
with Segments, so a riser can end exactly where a buildup does and stay there.

## 2. Data

Each stream is a layer (the typed envelope, `widgets/_contract.md` §1.1), as
each Segments row is. The block holds every `streams` layer, top to bottom.

```ts
type StreamsLayer = LayerBase & { type: 'streams'; data: StreamsData }

interface StreamsData {
  /** What the stream is: a vocabulary id (`synth-bass`, `riser`), or null. Rows compare across files by this. */
  type: string | null
  /** The group this stream is in (StreamsBlock.groups), or null for none. */
  group: string | null
  /** Spans in time order. They never overlap within a stream. */
  spans: StreamSpan[]
}

interface StreamSpan {
  id: string
  startTime: number          // seconds, recording time
  endTime: number
  /** A refinement of the stream's type for this stretch (`snare-roll` in a Snare row), or null. */
  type: string | null
  label: string | null       // free text, as on a Segments span
  annotation?: string | null
  /**
   * How the stretch sounds, at moments within it. At least one; the first
   * sits at startTime. A value holds until the next keyframe, or ramps to it.
   */
  keyframes: StreamKeyframe[]
  /** The analyst chose to leave this end off a nearby moment (§5.3). */
  startApart?: boolean
  endApart?: boolean
}

interface StreamKeyframe {
  time: number               // seconds, within the span
  /** How much it commands attention: 0 (silent) to 1 (foreground). Drawn as thickness. */
  prominence: number
  /** How far forward it sits in the mix: 0 (far back) to 1 (front). Drawn as colour strength. */
  depth: number
  /** Ramp evenly to the next keyframe. Absent = hold, then step. */
  ramp?: boolean
}
```

The block's own entry in `StrataDocument.widgets` carries what belongs to all
streams:

```ts
interface StreamsBlock extends WidgetBlock {
  type: 'streams'
  /** Optional groups, top to bottom. */
  groups?: Array<{ id: string; label: string; color: string }>
  /** How many steps the controls offer. The data is always 0–1. Absent = 3 each. */
  steps?: { prominence: number; depth: number }
}
```

**Why 0 to 1.** The analyst chooses how many steps to work in: 3 by default,
5 as the next option, or a custom count (§5.4). The file stores the value
between 0 and 1 whatever the count, so "middle of three" in one file and "3
of 5" in another are both 0.5, and analyses compare across choices.

**What isn't stored.** Whether an end is attached to a moment (§5.2) is
worked out from where the moments are, as the shared time-point pool is
(`widgets/_contract.md` §1.3). Groups' shades per stream are derived from the
group's colour.

A format change: `fileFormatVersion` stays, since nothing existing changes
meaning; the schema, `src/types/strata.ts` and
`schema/strata-schema-reference.md` gain the new layer type together.

## 3. Vocabulary

A stream's type and a span's type are vocabulary ids, like Segments' types,
from a library of their own (`kind: 'stream'`) with the file's own terms
alongside ("Sound Layers Come From a Shared List"). Typing a new one asks for
its one-line definition ("A Definition for Your Own Types"). A term of the
file's own can be renamed from any stream of that type, in its ⋯; the id
stays, and streams still named after it follow ("Renaming Your Own Stream
Terms").

The built-in list is a music-theory decision and starts small, as the first
vocabulary did. The first list, to review (§9), covers instruments across popular,
electronic and orchestral music, so a stream can be named before the analyst
needs a term of their own:

| Group | Terms |
|---|---|
| Drums and percussion | Kick, Snare, Hi-hat, Ride, Crash, Toms, Claps, Snaps, Shaker, Tambourine, Congas, Bongos, Timpani, Drum kit, Percussion, Drum loop |
| Bass | Bass, Electric bass, Double bass, Synth bass, Sub-bass, 808 |
| Synths | Lead synth, Arpeggio, Pad, Pluck, Stab, Supersaw, Drone, Synth |
| Keyboards | Piano, Electric piano, Organ, Harpsichord, Keys |
| Guitars | Electric guitar, Acoustic guitar, Lead guitar, Rhythm guitar, Banjo, Mandolin |
| Strings | Violin, Viola, Cello, Strings, Harp, Pizzicato strings |
| Brass | Trumpet, Trombone, Horn, Tuba, Brass section |
| Woodwinds | Flute, Clarinet, Oboe, Bassoon, Saxophone, Woodwinds |
| Voice | Lead vocal, Backing vocals, Harmony vocal, Choir, Rap vocal, Spoken word, Vocal chop |
| Effects and production | Riser, Downlifter, Sweep, Impact, Siren, Noise, Snare roll, Filter sweep, Reverse, Sample, Field recording |

## 4. Drawing

Each stream is a row: its name in the header column, then its spans on the
timeline.

- **Thickness is prominence.** A silent stretch has no bar; a foreground one
  is the thickest.
- **Colour strength is depth:** heard distance, dry and close against wet
  and far. Front is the group's full colour; back is a pale tint of it.
  **Set aside since 2026-11-29:** streams draw at full strength and no
  control offers depth, until analyses show what it should stand for
  (`DEPTH_SHOWN` in lib/streams.ts restores it; the data stays).
- **Both read at once** (while depth shows). A loud part far back is thick
  and pale; a quiet part up front is thin and dark.
- **A ramp tapers** (thickness) and **fades** (colour) across its stretch. A
  fade in or out is a ramp to or from silence.
- **Groups** (optional): a heading row with a fold arrow, and a coloured bar
  down the left of its rows. Each group is one colour family; its streams
  take shades of it. Colours can be changed per group.
- **Guides** (remembered per viewer): faint dashed lines from one or more
  Segments layers' boundaries down through the streams, chosen in the
  **Guides** chip at the right of the tool row ("Guides: Phrases ▾"), which
  also turns them off. Unticking every source leaves none ("Guides: none"):
  no lines, no snapping to them, and nothing to fill or paint by. The beat grid can be a guide too, by its bar lines or
  every beat (**Beat grid: bars** / **beats**), for music at a steady tempo
  with no bar layer. While editing, thin rows above the first stream name
  the sections: one per guide layer with names on at least half its spans,
  top to bottom, else the coarsest such layer that isn't the bar layer.
  Clicking a name moves the playhead to that section's start; a
  double-click plays from there. They start on the layer whose spans are
  nearest phrase length, about 8 to 30 seconds: bars are finer than quick
  entry needs, and sections coarser. While on, a stream's ends snap to them
  and to other streams' ends, and to nothing else: 12 px for a drag, 0.35 s
  for a tap ("Streams From the Sections").
- **While editing only:** a dot on each end attached to a moment, and the
  near-miss mark (§5.3).

The reading view, embeds and exports show the streams without the editing
marks. Export adds Streams as a part of the stacked figure
(`widgets/exportFigure.tsx`), as Tempo was added.

## 5. Editing

### 5.1 Making spans

The same gestures as Segments where they mean the same thing: **B** marks a
boundary in the selected stream at the playhead, a drag moves one, merge and
split work as there. A new span starts at the middle step of each scale.
**Split ▾** cuts the selected span **At the playhead** (S) or **At every
guide line** inside it. **At a guide line I click** turns on a split mode:
moving over a span highlights the guide line nearest the pointer, and a
click cuts there, until Esc or the same row turns it off. With Bars as the
guide, that's how a stream is cut at one chosen bar. In every split, the first piece keeps the span's id, label,
slug and commentary.

**An overlapping span opens a new row.** Drawing a span over one already in
the stream (a second riser while the first still rises) puts it in a new
stream with the same type and group, named with the next number ("Riser 2").
Within a stream, spans never overlap, so each stays a clean span to query.

### 5.2 Attached and free ends

The moments are every boundary of every Segments layer, and of every other
stream. A stream end on a moment is **attached**: it moves with it, as
Segments' shared moments do ("Shared Moments Move Together"). A riser's end
on the buildup's end stays there when the buildup moves. An end anywhere else
is **free**. **Alt-drag** moves an attached end alone.

**A shared edge.** Where two spans of one stream touch (after a split), the
edge between them drags as one, as a Segments boundary does: both pieces
follow, snapping as an end does. **Alt-drag** moves the one end alone, so
the pieces part.

Order doesn't matter. Starting with Streams and adding Segments later, the
new layer's boundaries snap to the moments the streams already make.

**As built.** After every edit, a stream end that sat on a Segments boundary
moves where that boundary went, and its keyframes stretch with the span
(`followMoments` in `lib/streams.ts`, applied to every store write by
`store/followMoments.ts`), in the same undo step. It stays when
another Segments boundary is still at the old time, when it was left short on
purpose, or when the move would overlap its neighbour or leave the span under
0.1 s. Streams follow Segments; one stream's end doesn't yet carry another's.

### 5.3 Near misses, and ending short on purpose

An end within half a second of a moment, and not on it, gets the amber mark
Segments uses. Its menu offers:

- **Move onto the line**, which attaches it;
- **Leave it short**, which records the end as apart on purpose
  (`startApart` / `endApart`) and removes the mark for good. A break before a
  drop is the usual reason.

### 5.4 Prominence and depth

**Prominence** (working text, the maintainer's to confirm): how much a
stream stands out, by its level and how much it draws the ear. **Depth** is
set aside for now (§4).

The tool row's **Prominence** steps are a brush: press one, then click or
drag sections inside a span to set that value there (§5.8); press it again
to stop. **Whole span**, in the span's panel, sets the whole selected span to
one step in a click, clearing every change inside it. A stretch at one value
is one stretch: a keyframe that holds the value already held is dropped, on
every edit and when a file opens, so painting section by section leaves one
keyframe where the value changes, not one per section ("Streams: One Stretch
per Value"). ↑ / ↓ set the value at the playhead instead, adding a keyframe
there if there is none (§5.6). **R** turns on a ramp from the keyframe
before the playhead to the next, as does the Ramp checkbox in the span's
panel. The panel lists the keyframes (time, prominence) with Ramp and
Remove. Below them, **Ends** shows only for an end the amber mark flags or
one already left short, and **Notes** stays one line, Add a note, until
there is a note ("Streams UI Pass").

**How finely:** the block's ⋯ sets it, as **Mark prominence and depth in**
3 steps (background, middle, foreground; back, middle, front), 5 steps, or
Other, a number from 2 to 11. Changing it moves no value: each keyframe keeps
its 0–1 value and shows at the nearest step.

### 5.5 Groups

**Group** in a stream's ⋯ menu puts it in a group; its last row, **New
group…**, asks for a name. A group's
heading row folds its streams, takes a name and a colour, and can be
reordered as one. Groups are optional: a stream with none sits on its own.

### 5.6 Keys, while you edit Streams

Every widget will want its own keys, and there aren't enough to go round,
so a widget's keys work only while you're editing it (decisions.md, "The
Widget You're Editing"). A click in a block makes it the one you're editing:
its frame takes a strong outline and an **Editing** tag beside its name,
and every other block shows its name plainly. While Streams is the one:

| Key | Does |
|---|---|
| B | Starts a span in the selected stream at the playhead; B again ends it. Tap along while it plays. A span that would overlap opens a new row (§5.1). |
| ↑ / ↓ | Prominence up or down a step at the playhead |
| Shift+↑ / Shift+↓ | Depth up or down a step (while depth shows) |
| R | Ramp from the keyframe before the playhead to the next, on or off |
| S | Split the selected span at the playhead |
| P | Fill sections, on or off; Escape stops (§5.8) |
| Delete | Deletes the selected span |
| Escape | Clears the selection |

Segments keeps its keys while it is the one being edited, as before.

### 5.7 Commentary

A stream span takes commentary as a Segments span does: written in the
Inspector while it is selected, it surfaces while the span plays, and a
`[[slug]]` link in any commentary can point to it. Stream spans share the
document's one slug namespace.

### 5.8 Painting from the sections

The guide lines cut the track into cells. **Fill sections** (or P) fills a
stream cell by cell: a click fills the cell under it, a drag every cell it
crosses, and starting on a filled cell clears instead. A fill joins the
spans it touches, but stops against one with a label, an annotation or
commentary. A clear cuts back spans across its edges and splits one across
it. **The Prominence steps** set prominence for exactly the cells clicked or
dragged inside a span. Each click or drag is one undo step. With no guides
(no Segments layer with spans), neither shows. While filling or painting, a
span's end dots still drag: only its body and empty row space paint.

**+ Stream** opens a browser like a DAW's: the families down the left, the
names of the family under the pointer as a plain list on the right, and a
search over every name (each shown with its family; Enter adds the first).
A name that matches none is added as the file's own, with a one-line
definition.

**Reordering and grouping.** A stream's name drags: dropped on the top half
of another stream it goes just above it, on the bottom half just below,
in that stream's group, so dropping under a group's last stream adds it to
the end of the group. Dropped on a group's heading, it joins the group at
its top; a line (or, on a heading, a frame) shows where it will land.

**The tool row, left to right** ("Streams UI Pass"): + Stream, Fill
sections, Prominence 1 2 3, Split ▾ (with a span selected), a one-line hint
("Fill sections, drag in a row, or press B to start and stop"), and the
Guides chip. A new Streams block goes just under Segments. `lib/streamPaint.ts`;
docs/decisions.md, "Streams From the Sections".

## 6. Queries this makes possible

- How long is the kick out before each drop, across the corpus?
- Which streams are present at every climax?
- Does the lead move forward (depth) through a buildup, or get louder
  (prominence), or both?
- How often do the two vocalists of a duo overlap?

## 7. Interop

An importer for AuraLayer files is a possible later bridge: each layer
becomes a stream, its 0–10 presence becomes prominence, and its blank
spacer rows become groups. It reads the file only; nothing of AuraLayer's
code (AGPL v3) is used.

## 8. Not in the first version

Built 2026-11-29: moving a whole span by dragging it (its length and keyframes kept, either end snapping to a moment), changing a stream's type from its ⋯ (its name follows unless the analyst named it), dragging names to reorder streams or join a group and headings to reorder groups, a warning naming what goes before a stream or the widget is removed (its commentary staying on its time), attached ends following a moved Segments boundary (§5.2), the format, Add stream (built-in names or the file's own,
with a definition), drawing and keys, overlaps opening a new row, ends that
snap to moments and the guides, near misses with **Leave it short**, groups
with colour families, the step count, the Inspector's keyframes, commentary,
and export. Left for later:

- A second parameter for rhythm or activity (8ths becoming 16ths). Held until
  analyses show what it should measure; keyframes have room for it.
- Functional layers (Moore's explicit beat, functional bass and so on) as a
  second way to group.
- Filling rows from stems or audio.
- Pitch, register or stereo position.

## 9. Open questions

- **The built-in stream list** (§3): which terms stay, and under which groups.
- **What prominence means** (§5.4): the working text is the maintainer's to
  confirm or reword.
- **What depth should stand for**, before it comes back (§4).
- **Group colours:** the first set gives each group one family; whether
  analysts need a custom colour per stream as well.

Settled 2026-11-29: depth is heard distance (wet and dry); prominence takes
the same 3, 5 or custom steps as depth; the guides come from a layer the
analyst picks and switches in one click, starting near phrase length.
