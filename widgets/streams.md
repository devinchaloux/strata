# Streams Widget
*Widget type: `"streams"` | draft spec | November 2026*

> **Built** 2026-11-29 (first version); **rebuilt around sections**
> 2026-11-30, and as **a chart** 2026-12-29. Code: `src/lib/streams.ts` (steps,
> moments, overlaps, streams and their spans), `src/lib/streamSections.ts` (the
> section model), `src/lib/streamPaint.ts` (filling, clearing, splitting),
> `src/lib/streamChart.ts` (the columns and their names),
> `src/lib/streamBlock.ts` (what is done to the selected boxes, and to edges),
> `src/lib/streamVocab.ts` (the three lists of names),
> `src/lib/streamGroups.ts`, and `src/widgets/streams/` (the block, its
> headings, the canvas, the quick picker, the Inspector panel, the name picker,
> the figure and export part, the keys, and the actions they share).
> `docs/decisions.md`, "Streams Is a Chart You Fill In", and the entries it
> follows. Open questions are in §9.
>
> **A preview** (2026-12-01): the editor tags the block and its Add widget
> entry **Preview**, and Help says it may still change while files made with
> it keep opening. `docs/decisions.md`, "Streams Is a Preview".

A widget that shows **what is sounding**: one row per stream (a kick, a
synth bass, a lead vocal, a riser, a melody), on while it sounds, drawn as
its own block on the shared timeline. Segments says where in the form a
moment is; Streams says what fills it. **A stream is made of sections**, the
way a Segments layer is: each section is a stretch at one prominence, and
can say how the stream plays there (pizzicato, open, a fill) and what it does
(melody, riff, pedal point). Sections lie end to end while the stream keeps
sounding; a gap is silence.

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
  /** What plays: a vocabulary id (`synth-bass`, `strings`), or null. Rows compare across files by this. */
  type: string | null
  /** The group this stream is in (StreamsBlock.groups), or null for none. */
  group: string | null
  /** Its sections, in time order. They never overlap within a stream. */
  spans: StreamSpan[]
}

/** A section of a stream. */
interface StreamSpan {
  id: string
  startTime: number          // seconds, recording time
  endTime: number
  /** How the stream plays here: a way of playing's id (`pizzicato`, `open`, `fill`), or null. */
  type: string | null
  /** What it does in the texture: a role's id (`melody`, `countermelody`), or null. */
  role?: string | null
  label: string | null       // free text, as on a Segments span
  annotation?: string | null
  /** Its prominence, and a ramp if it has one (below). */
  keyframes: StreamKeyframe[]
  /** The analyst marked this end as off a nearby moment on purpose (§5.3). */
  startApart?: boolean
  endApart?: boolean
}

interface StreamKeyframe {
  time: number               // seconds, within the section
  /** How much it stands out: 0 (the lowest step) to 1 (foreground). Drawn as thickness. */
  prominence: number
  /** How far forward it sits in the mix: 0 (far back) to 1 (front). Set aside for now (§4). */
  depth: number
  /** Ramp evenly to the next keyframe. Absent = hold. */
  ramp?: boolean
}
```

**A section's keyframes** take one of two shapes. A held section has one,
its level, at its start. A ramped one adds a keyframe where the ramp starts
(`ramp: true`, at the level) and one at its end with the level it ramps up or
down to, which the analyst chooses (§5.4). One that ends at 0 with silence
after it is a fade out. A file from before sections, with changes of prominence inside
one span, is cut into sections when it opens: a section at each change, the
first keeping the span's id, so its label, link and commentary stay with it
(lib/streamSections.ts `sectionize`). What it sounds like doesn't change.

The block's own entry in `StrataDocument.widgets` carries what belongs to all
streams:

```ts
interface StreamsBlock extends WidgetBlock {
  type: 'streams'
  /** Optional groups, top to bottom. */
  groups?: Array<{ id: string; label: string; color: string }>
  /** How many steps the controls offer. The data is always 0–1. Absent = 3 each. */
  steps?: { prominence: number; depth: number }
  /** A fill pattern per way of playing, so every section played that way shows it. */
  patterns?: Record<string, 'hatch' | 'cross' | 'dots' | 'lines'>
}
```

**Why 0 to 1.** The analyst chooses how many steps to work in: 3 by default,
5 as the next option, or a custom count (§5.4). The file stores the value
between 0 and 1 whatever the count, so "middle of three" in one file and "3
of 5" in another are both 0.5, and analyses compare across choices.

**What isn't stored.** Whether an end is attached to a moment (§5.3) is
worked out from where the moments are, as the shared time-point pool is
(`widgets/_contract.md` §1.3). Groups' shades per stream are derived from the
group's colour.

`fileFormatVersion` stays 3: a section's `role`, the block's `patterns` and
the vocabulary's `streamPlaying` and `streamRoles` are additions, and no
existing field changes meaning (a span's `type` was never written before).

## 3. Vocabulary

Streams has three lists of names (lib/streamVocab.ts), each with the file's
own terms alongside, each typed once with a one-line definition ("A
Definition for Your Own Types"):

- **What plays**, a stream's type (`vocabulary.streamTypes` for the file's own).
- **Playing**, a section's type: how the stream plays there
  (`vocabulary.streamPlaying`).
- **Role**, a section's role: what it does in the texture
  (`vocabulary.streamRoles`).

The lists are the maintainer's (approved 2026-11-30), laid out the way a
DAW's browser files sounds, with what jazz and classical analyses need. A
file stores ids, so a term can be relabelled without breaking a file
(Arpeggio became Synth arpeggio, keeping `arpeggio`); a term that leaves the
list still names the files that use it, but isn't offered (Snare roll,
Pizzicato strings: a Snare stream with Roll sections, a Strings stream with
Pizzicato ones).

| What plays | |
|---|---|
| Drums | Kick, Snare, Rimshot, Clap, Snap, Hi-hat, Ride, Crash, Toms, Drum kit, Drum loop |
| Percussion | Shaker, Tambourine, Congas, Bongos, Cowbell, Woodblock, Triangle, Timpani, Orchestral percussion, Percussion |
| Bass | Bass, Electric bass, Synth bass, Sub-bass, 808 bass |
| Synth lead | Synth lead, Supersaw lead, Synth pluck, Synth stab |
| Synths | Synth pad, Synth chords, Supersaw, Synth drone, Synth texture, Synth arpeggio, Synth sequence, Gated synth, Synth |
| Keys | Piano, Electric piano, Organ, Clavinet, Harpsichord, Celesta, Keys |
| Mallets | Vibraphone, Marimba, Xylophone, Glockenspiel, Tubular bells |
| Guitar and plucked | Electric guitar, Acoustic guitar, Lead guitar, Rhythm guitar, Distorted guitar, Slide guitar, Banjo, Mandolin, Ukulele, Harp |
| Strings | Violin, Viola, Cello, Double bass, Solo strings, Strings, String pad |
| Brass | Trumpet, Flugelhorn, Trombone, Horn, Baritone, Euphonium, Tuba, Brass section, Brass stab |
| Winds | Flute, Piccolo, Clarinet, Oboe, Bassoon, Alto sax, Tenor sax, Baritone sax, Saxophone, Woodwinds |
| Voices | Lead vocal, Backing vocals, Harmony vocal, Choir, Rap vocal, Spoken word, Vocal chop, Vocal pad, Ad-libs |
| FX | Riser, Downlifter, Sweep, Filter sweep, Reverse cymbal, Impact, Orchestra hit, Siren, Noise, Reverse, Sample, Field recording |
| Ensembles | Rhythm section, Horn section, Big band, Orchestra, Tutti, Continuo, String quartet, Soloist |

| Playing | |
|---|---|
| General | Sustained, Staccato, Legato, Muted, Accented, Trill, Glissando |
| Strings | Arco, Pizzicato, Tremolo, Harmonics |
| Drums | Open, Closed, Fill, Roll, Ghost notes, Half-time, Double-time |
| Production | Filtered, Sidechained, Chopped, Reversed |

| Role | |
|---|---|
| Line | Melody, Countermelody, Hook, Riff, Ostinato, Bass line, Inner voice, Pedal point |
| Support | Comping, Accompaniment |
| Foreground | Solo, Call, Response, Anthem |

## 4. Drawing

Each stream is a row: its name in the header column, then its sections on
the timeline (widgets/streams/figure.tsx).

- **A strand.** Touching sections join into one strand, with a hairline
  where one ends and the next begins. A gap is silence.
- **Thickness is prominence.** The strand is a solid band around the middle of
  its row, from about 6 px at the lowest step to 20 px in the foreground: a
  section is sound, so even the lowest step is plainly there.
- **Names above.** Each section's label, way of playing and role are written
  small above it ("Pizzicato · Countermelody"), cut to fit; a stream that
  names any section gets a slightly taller row for them.
- **Patterns.** A way of playing can carry a fill pattern (set in the
  Inspector, §5.5), and every section played that way shows it, so a switch
  from pizzicato to arco can be seen.
- **A ramp opens or closes** like a hairpin, from where it starts to the
  section's end. A fade into silence closes to a point.
- **Colour strength is depth:** heard distance, dry and close against wet
  and far. **Set aside since 2026-11-29:** streams draw at full strength and
  no control offers depth, until analyses show what it should stand for
  (`DEPTH_SHOWN` in lib/streams.ts restores it; the data stays).
- **Groups** (optional): a heading row with a grip, a fold arrow and a
  coloured bar down the left of its rows. Each group is one colour family;
  its streams take shades of it. An empty group shows a drop zone.
- **The columns,** in the editor: a line down through the streams at each
  column's edge (§5.1), the sections' lines the stronger ones among bars or
  beats. Along the top are the sections' names and, under them, the bar number
  each column starts at ("94", or "94.2" from its second beat), or the next
  finer layer's names in a document without a beat grid.
- **While editing only:** the silent box under the pointer is lit; the
  selection is outlined in the blue Segments uses, one outline per run of
  neighboring streams, with a grip on each edge it could move; the edge in hand
  is solid, with a readout of where it is; and a ramp that starts later than
  its section has a handle (◆) there.

The reading view, embeds and exports show the streams without the editing
marks, names and patterns included. Export adds Streams as a part of the
stacked figure (`widgets/exportFigure.tsx`).

## 5. Editing

Streams is a chart to fill in (docs/decisions.md, "Streams Is a Chart You Fill
In"): a row per stream, a column per section, and a **box** where they meet.
**A quick fill first**, a click per box. **Then the timing**, by dragging an
edge as finely as the music needs. Where Streams and Segments do the same
thing, they do it the same way.

### 5.1 Columns, and going closer

**The columns follow the zoom** (`columnsAt` in `lib/streamChart.ts`). With the
whole track in the window they are the Segments layer whose spans run nearest
15 seconds, whatever the window's width. Zooming in, they become the finest layer, bars or
beats whose typical column is wide enough to click (44 px for a layer, 24 px
for bars and beats). Where a finer layer has no spans, the coarser one's lines
stay. **Columns**, in the block's ⋯, fixes them to one layer, bars, beats or
none; the choice is the viewer's, and isn't saved.

**Going inside.** A double-click on a box or a heading, Enter, or **Go
inside** fills the window with that stretch, so its columns become the next
finer ones. Esc goes back to the view from before.

**Without columns** (no Segments and no grid, or None), a drag selects the time
it crosses, landing on moments within 6 px, and a click selects a section.

### 5.2 Selecting and filling

- **A click** on a box selects it, and a silent one starts to sound at the
  middle step, or continues the section it touches. Paused, the playhead goes
  to the box's start.
- **A drag** selects boxes, down across streams too, and fills nothing.
- **Shift-click** or Shift-drag stretches the selection to a box.
- **Ctrl+click** (⌘) on a box or a stream's name adds that stream to the
  selection, next to the others or not, or drops it. A box in another column
  widens the selection to reach it. The last stream stays.
- **A stream's name** moves the selection to that stream, over the same
  columns.
- **A column's heading** selects it in every stream.
- **Alt-drag** marks a stretch anywhere, at the middle step, whatever the
  columns. **Shift+Alt-drag** on a section moves its whole strand, clear of the
  stream's other sections.

Selecting cuts nothing. An action that changes part of a section cuts it at the
box's edge first (`lib/streamBlock.ts`), and the boxes stay selected, so
several actions can follow one another. Each is one undo step.

**A box owns the edges near its lines.** An edge within 0.3 of the narrowest
selected box, and a second at most, of the box's line is that box's own
(`reach`): filling, clearing or copying the box works to that edge and leaves
it where it is.

**By ear.** **B** in a silent stretch of the selected stream starts a section
at the playhead, and B again ends it. A tap lands on a column's line or another
stream's end within 0.35 s, and never more than a third of a column away.

**Copy to every …** gives every other section of the same kind on that layer
(its name without its number: every Drop, Verse 2) what the selected one has,
in the selected streams. Times near its start and end keep their distance, to
the millisecond; what lies between stretches to fit. Copies take the level,
ramp, way of playing and role; labels, notes and commentary stay with their
own sections.

### 5.3 Edges and timing

An edge is where a stream comes in, goes out or changes. The selection shows a
grip on each of its own; any other edge shows one under the pointer.

- **It drags freely**, to the millisecond, and catches on a column's line only
  within 4 px of it (2 px once closed in). **Alt** turns that off. A readout
  says where it is and how far from the nearest beat, or from the nearest
  Segments line without a grid: "1:55.020, 120 ms before the bar".
- **Holding still** for 450 ms while dragging closes in until one pixel is
  10 ms. Letting go zooms back out.
- **An edge that selected streams share** moves in all of them.
- **Where two sections touch**, the edge moves for both, as a Segments boundary
  does; **Shift** pulls them apart, leaving a silence.
- **A click picks an edge**, and ← → then move it 10 ms, or 100 ms with Shift.
- **Typed times:** Starts and Ends in the Inspector.
- A ramp that starts with its section starts wherever that edge goes.

**Attached ends.** The moments are every boundary of every Segments layer.
After every edit, a stream end that sat on a Segments boundary moves where that
boundary went, and its keyframes stretch with the section (`followMoments` in
`lib/streams.ts`, applied to every store write by `store/followMoments.ts`), in
the same undo step. It stays when another Segments boundary is still at the old
time, when it was marked short on purpose, or when the move would overlap its
neighbour or leave the section under 0.1 s. Streams follow Segments; one
stream's end doesn't yet carry another's.

**Short on purpose.** Until 2026-12-29 an amber mark asked about an end just
off a moment, and the analyst could record it as left there on purpose
(`startApart` / `endApart`). Being just off the line is now ordinary, and
nothing asks. A file that has the mark keeps it, and the Inspector shows a
checkbox to take it off.

### 5.4 Prominence and shape

**Prominence** (settled 2026-12-02): how much a stream stands out, by its
level and how much it draws the ear. **Depth** is
set aside for now (§4).

Its steps are named everywhere they show: Background, Middle, Foreground;
with 5, Background, Low, Middle, High, Foreground. With a custom count they are
numbered, 1 the lowest. **Silent** is a box with nothing in it. Setting a
prominence fills the silent boxes selected and sets the others where they
sound, so a late entrance stays late. Neighbours that end up the same in
everything (level, way of playing, role, no words on the later one) join into
one, so a stretch at one level is one section.

**Steady, Grows or Fades** is a box's shape, a ramp in the data. A ramp runs
from the box's start to its end. With sections selected and no box, it starts
at the playhead when that is inside. Its handle (◆), or **Changes from** in the
Inspector, starts it later. The levels it runs between, to begin with
(`rampEnds`):

- *Growing* goes to what follows when that is louder, else to the foreground.
- *Fading* goes to what follows when that is quieter, else to the lowest step,
  or to silence at the end of a strand.
- When what follows is just as prominent, or the section is already as loud
  or quiet as it goes, the ramp arrives at that level from the far side.

Turning a ramp round swaps its two levels. The Inspector sets the level it
**Ends up at**. Several boxes in a row are one ramp from start to end in each
stream.

The end level stays when what follows is cut or moved. If the ramp led
exactly into the next section and that section changes level, the ramp
follows it, unless that would turn it round. Setting a section to the level
its ramp was going to, or past it, takes the ramp away.

**How finely:** the block's ⋯ sets it, as **Mark prominence in** 3 steps, 5,
or Other, a number from 2 to 11 (7 until one is typed). Changing it moves no value: each section
keeps its 0–1 value and shows at the nearest step.

### 5.5 The quick picker and the Inspector

**The quick picker** is a strip of pictures beside the selection: silent, each
step (five spread over the range when there are more), growing and fading. It
sits to one side of the column, just under the selection, or on the chart's
last row, so the next box down stays free to click. It steps aside during a
drag, while an edge is picked, and while Ctrl or Shift is down. Esc puts it
away until the next selection.

**The Inspector** (widgets/streams/StreamPanel.tsx) is titled with the selected
streams and names the stretch. It has the same choices in words with their
keys; **Starts** and **Ends** as typed times, each with its distance from the
nearest beat or line; **Copy to every …** and **Go inside**; for one section that
grows or fades, **Ends up at** and **Changes from**; then **Playing** and
**Role**, from the same browser as Add stream (with the **Pattern for every …
section** under a way of playing), **Label**, **Notes** behind "Add a note",
and **Commentary**. With several sections selected, each field sets them all
and shows *Mixed* where they differ. Playing, Role and Label change only what
the boxes hold, cutting a section that runs past them.

### 5.6 Keys, while you edit Streams

The keys of the widget you're editing come first (decisions.md, "The Widget
You're Editing" and "Tools Reach Across Widgets"). While Streams is the one:

| Key | Does |
|---|---|
| 0, Delete | Silences the selection |
| 1 2 3 (to 9) | The selection's prominence; a silent box starts to sound at it |
| R / Shift+R | The selection grows / fades; again, steady |
| ← → ↑ ↓ | The next box that way; Shift takes it in |
| ← → with an edge picked | Moves the edge 10 ms; Shift, 100 ms |
| Enter | Goes inside the selection |
| Esc | Steps back: lets go of the edge, puts the quick picker away, comes back out, deselects |
| B | Splits the section at the playhead; in a silent stretch, starts a section, and B again ends it |
| Shift+B | Ends the section under the playhead there |
| S | Splits the selected sections at the playhead |
| ⌘J | Merges the selected sections within each stream (they must touch) |
| ⌘G | Groups the selected streams |

**Segments stays in reach.** A click on a Segments section selects it and,
paused, moves the playhead there, and you go on editing Streams. A double-click
on it, or a click on Segments' name, switches. Q, / and = work on that section
without switching, and so do 0 to 9 and ⌘J while nothing is selected in
Streams. B, R, S, the arrows and Delete are always Streams'.

### 5.7 Groups

Select streams, then press ⌘G, or right-click and choose **Group the streams**: the
streams go into a new group, in their order, named after their family when
they share one ("Synths"), else "Group 1". **Group by family**, in the block's
⋯, puts every stream with a family into a group named after it; streams
already in a group stay. A stream's ⋯ also has **Group**, with **New group…**.
A double-click on a group's or a stream's name renames it in place. A
heading folds its streams, and its ⋯ sets the colour or removes the group
(its streams stay).

**Reordering.** A stream's grip drags it: dropped on the top half of another
stream it goes just above it, on the bottom half just below, in that
stream's group, so below a group's last stream is the end of the group.
Dropped on a group's heading or an empty group's drop zone, it joins the
group. A line (or a frame) shows where it will land. A group's grip drags it
onto another to reorder groups.

### 5.8 The right-click menu

It acts on the selection; on a box outside it, it selects that box first. The
prominence steps, Silent, Steady, Grows and Fades, with their keys; **Copy to
every …** and **Go inside**; **Playing** and **Role**, which open the
Inspector's picker; **Split at the playhead**, and **Split at** the columns'
lines; **Merge**; and **Group the streams**.

**Splitting and merging.** Every piece of a split keeps the way of playing and
role; the first keeps the section's id, label, slug and commentary. A merge
keeps the first section's id and words, and moves the one piece of commentary
onto it. It is refused when the sections don't touch one after another in one
stream, or when more than one has commentary.

### 5.9 Commentary

A section takes commentary as a Segments span does: written in the
commentary editor while it is selected, it surfaces while it plays, and a
`[[slug]]` link in any commentary can point to it. Sections share the
document's one slug namespace. How commentary should fold into a stream as
a whole, rather than piece by piece, is open (§9).

### 5.10 Adding streams

**Add stream** is the chart's last row. It opens the instruments browser:
families down the left, names on the right, search across all of them, Enter for
the first, and **Add your own stream** at the foot, which asks for a name and
what it is. A new Streams block goes just under Segments. Its name bar holds no
tools: only a hint while nothing is selected, and what a first press of B is
waiting for.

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

## 8. Not yet built

- A second parameter for rhythm or activity (8ths becoming 16ths). Held until
  analyses show what it should measure; keyframes have room for it.
- Functional layers (Moore's explicit beat, functional bass and so on) as a
  second way to group.
- Filling rows from stems or audio.
- Pitch, register or stereo position.
- Copy and paste of sections to anywhere, as Segments has (§5.2 copies to sections of the same kind).

## 9. Open questions

- **Commentary on a stream** (§5.9): the maintainer doesn't want a stream's
  commentary to be pieces pasted together, one per section, as it is for
  Segments' spans. How it should fold in is to be designed.
- **What depth should stand for**, before it comes back (§4).
- **Group colours:** each group is one family; whether analysts need a
  custom colour per stream as well.

Settled 2026-11-29: depth is heard distance (wet and dry); prominence takes
the same 3, 5 or custom steps as depth; the chart's columns start on the layer whose
spans run nearest 15 seconds. Settled 2026-11-30: a stream is
made of sections; a section has a way of playing and a role, in two fields;
the three lists of names; a ramp starts where the analyst picks (and, since 2026-12-26, goes up or
down as they choose). Settled 2026-12-29: Streams is a chart to fill in, drawn
as solid bands. Settled
2026-12-02: what prominence means (§5.4), and names for 5 steps (docs/decisions.md,
"Four Default Calls").
