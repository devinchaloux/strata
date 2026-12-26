# Streams Widget
*Widget type: `"streams"` | draft spec | November 2026*

> **Built** 2026-11-29 (first version); **rebuilt around sections**
> 2026-11-30. Code: `src/lib/streams.ts` (steps, moments, overlaps, streams
> and their spans), `src/lib/streamSections.ts` (the section model),
> `src/lib/streamPaint.ts` (guides, filling, splitting), `src/lib/streamBlock.ts` (what the tools do
> to a selected block), `src/lib/streamVocab.ts`
> (the three lists of names), `src/lib/streamGroups.ts`, and
> `src/widgets/streams/` (the block, the canvas, the Inspector panel, the
> name picker, the figure and export part, the keys, and the actions they
> share with the tools). `docs/decisions.md`,
> "Streams Are Made of Sections", and the entries it follows. Open questions
> are in §9.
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
  /** The analyst chose to leave this end off a nearby moment (§5.3). */
  startApart?: boolean
  endApart?: boolean
}

interface StreamKeyframe {
  time: number               // seconds, within the section
  /** How much it stands out: 0 (the lowest step) to 1 (foreground). Drawn as height. */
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

**What isn't stored.** Whether an end is attached to a moment (§5.2) is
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
- **Height is prominence.** A strand stands on its row's floor, a pale shape
  under a strong line, and the line runs from 5 px up at the lowest step to
  20 px in the foreground: a section is sound, so even the lowest step is
  plainly there. Silence is the bare floor.
- **Names above.** Each section's label, way of playing and role are written
  small above it ("Pizzicato · Countermelody"), cut to fit; a stream that
  names any section gets a slightly taller row for them.
- **Patterns.** A way of playing can carry a fill pattern (set in the
  Inspector, §5.5), and every section played that way shows it, so a switch
  from pizzicato to arco can be seen.
- **A ramp climbs or falls:** its line rises or drops from where it starts to
  the section's end. A fade out comes right down to the floor.
- **Colour strength is depth:** heard distance, dry and close against wet
  and far. **Set aside since 2026-11-29:** streams draw at full strength and
  no control offers depth, until analyses show what it should stand for
  (`DEPTH_SHOWN` in lib/streams.ts restores it; the data stays).
- **Groups** (optional): a heading row with a grip, a fold arrow and a
  coloured bar down the left of its rows. Each group is one colour family;
  its streams take shades of it. An empty group shows a drop zone.
- **Guides** (remembered per viewer): faint dashed lines from one or more
  Segments layers' boundaries, or the beat grid's bars or beats, down through
  the streams, chosen in the **Guides** chip ("Guides: Phrases ▾"), which also
  turns them off; ticking none leaves none. They start on the layer whose
  spans are nearest phrase length.
- **The section strip,** while editing: a thin row per guide layer above the
  streams, named or not, top to bottom as Segments shows them, with the
  layer's name at the left, and a row of bar numbers when the grid is a
  guide. A section with no name shows its type's letter, or nothing; every
  one can be clicked (§5.10). With no guide layer, the coarsest named layer
  that isn't the bar layer.
- **While editing only:** the selected sections outlined, with their edges
  and ramp handle (◆, on the line) showing, and a dot on each of their ends
  attached to a moment; the near-miss mark (§5.3); and the selected block (§5.10).

The reading view, embeds and exports show the streams without the editing
marks, names and patterns included. Export adds Streams as a part of the
stacked figure (`widgets/exportFigure.tsx`).

## 5. Editing

Analysis goes in two passes (docs/decisions.md, "Streams Start as a Grid").
**First, where each stream sounds**: on or off, section by section, as
quickly as possible. **Then shape it**: cut it into sections, set
prominence, playing and role. Where Streams and Segments do the same thing,
they do it the same way: the same click, keys, right-click menu, Inspector
and dragging.

### 5.1 The first pass: where each stream sounds

**The grid.** With guides (§4), each stream's row is cut into cells at the
guide lines, and silence is a grid to fill. A click on an empty cell
switches the stream on there; the empty cell under the pointer is lit. To
fill more at once, **drag to select a block** (§5.10), down across rows too,
and press a prominence: one drag and one key put the kick, snare and hats in
the whole of a drop. A new stretch continues the section it touches (its
level, way of playing and role) and joins it.

**Every section of a kind.** With streams selected (click a name,
Shift-click more), **Alt-click** a section's name in the strip switches them
on in every section of that kind on that layer (every Drop: same type, else
same label), or, when they are on in all of them already, off in all of
them. One undo step.

**By ear.** **B** in a silent stretch of the selected stream starts a section
at the playhead, and B again ends it, so a stream can be tapped in as it
plays.

**Freehand.** **Alt-drag** in a silent stretch draws a section off the cells,
snapping to guide lines or moments as an edge does; on a section, it moves
the whole strand. Without guides (none chosen, or Show guides off), a drag
selects the time it crosses.

A new section starts at the middle step, or continues the section it
touches.

**The second pass: cutting sections.** **B inside a section splits it** at the playhead, as on Segments, and
**Shift+B** ends it there. **Split ▾** cuts every selected section **At the
playhead** (S), **At every guide line** inside it, or **At the ends of the
selection** (a block over part of it). To cut at one guide line, right-click
the section near it. The first piece keeps the section's id, label, slug
and commentary; every piece keeps its way of playing and role.

**An overlapping section opens a new row.** Drawing over a section already
in the stream (a second riser while the first still rises) puts it in a new
stream with the same type and group, named with the next number ("Riser 2").
Within a stream, sections never overlap, so each stays clean to query.

### 5.2 Edges, strands and attached ends

**An edge two sections share drags for both**, as a Segments boundary does,
with the ↔ pointer and a line while you hover; **Alt-drag** moves one
section's end alone. A free end resizes its section. A press on an edge
selects nothing, as on Segments. **Alt-dragging a section's body
moves its whole strand**, keeping every length, clear of the stream's other
sections; whichever end of the strand lands near a moment snaps to it.

The moments are every boundary of every Segments layer, and of every other
stream. A strand end on a moment is **attached**: it moves with it, as
Segments' shared moments do ("Shared Moments Move Together"). A riser's end
on the buildup's end stays there when the buildup moves. An end anywhere
else is **free**. Alt-drag moves an attached end alone.

**As built.** After every edit, a stream end that sat on a Segments boundary
moves where that boundary went, and its keyframes stretch with the section
(`followMoments` in `lib/streams.ts`, applied to every store write by
`store/followMoments.ts`), in the same undo step. It stays when
another Segments boundary is still at the old time, when it was left short on
purpose, or when the move would overlap its neighbour or leave the section
under 0.1 s. Streams follow Segments; one stream's end doesn't yet carry another's.

### 5.3 Near misses, and ending short on purpose

A strand end within half a second of a moment, and not on it, gets the amber
mark Segments uses. Its menu offers:

- **Move onto the line**, which attaches it;
- **Leave it short**, which records the end as apart on purpose
  (`startApart` / `endApart`) and removes the mark for good. A break before a
  drop is the usual reason.

### 5.4 Prominence and ramps

**Prominence** (settled 2026-12-02): how much a stream stands out, by its
level and how much it draws the ear. **Depth** is
set aside for now (§4).

**Prominence belongs to a section.** It is set with the number keys (1, 2,
3), the bar's or the Inspector's named steps, or the right-click menu, on
selected sections or on a block (§5.10).
Its steps are named everywhere they show: Background, Middle, Foreground;
with 5, Background, Low, Middle, High, Foreground. With a custom count, the
buttons are numbered, 1 the lowest. Setting a
step over part of a section cuts it there; neighbours that end up the same in
everything (level, way of playing, role, no words on the later one) join
into one, so a stretch at one level is one section.

**A ramp** starts where the analyst chooses inside a section and runs **up**
or **down** to the section's end. R ramps the selection up and Shift+R down;
the same key again takes the ramp away. **Ramp ▾** in the bar and the
right-click menu do the same. The levels it runs between, to begin with
(`rampEnds`):

- *Up* goes to what follows when that is louder, else to the foreground.
- *Down* goes to what follows when that is quieter, else to the lowest step,
  or to silence at the end of a strand.
- When what follows is just as prominent, or the section is already as loud
  or quiet as it goes, the ramp arrives at that level from the far side.

Turning a ramp round swaps its two levels. The Inspector sets the level it
**Ends at** and the time it **Starts at**; the ◆ on a selected section drags the
start, snapping to the guides, and Ramp ▾ starts it at the playhead or the
last guide line. Touching sections selected together, and a block, are one
ramp from start to end in each stream.

The end level stays when what follows is cut or moved. If the ramp led
exactly into the next section and that section changes level, the ramp
follows it, unless that would turn it round. Setting a section to the level
its ramp was going to, or past it, takes the ramp away.

**How finely:** the block's ⋯ sets it, as **Mark prominence in** 3 steps, 5,
or Other, a number from 2 to 11 (7 until one is typed). Changing it moves no value: each section
keeps its 0–1 value and shows at the nearest step.

### 5.5 Selecting, and the Inspector

A click on a section selects it, and, paused, moves the playhead to its
start; a double-click plays from there. **Shift-click** selects a run of
sections in the same stream, or adds one in another stream; **⌘ / Ctrl-click**
adds or takes one away; **a drag** selects a block of time (§5.10). ← → step along the stream, ↑ ↓ to the stream above
or below. A click on a stream's name selects the stream (and its section
under the playhead); Shift-click on names selects several streams, for Group,
or for a stretch picked in the strip.

The Inspector (widgets/streams/StreamSpanPanel.tsx), as Segments' is:
**Playing** and **Role**, from the same browser as + Stream (with the
**Pattern for every … section** under a way of playing), **Label**,
**Prominence** as named steps, the **Ramp** (None, Up or Down; for one section, also
where it ends and starts), **Start** and
**End** as typed times (a shared edge moves for both), **Ends** (only for an
end the amber mark flags, or one left short), **Notes** behind "Add a note",
and **Commentary**. With several sections selected, each field sets them all
and shows *Mixed* where they differ. With a block selected it shows the
sections wholly inside it, and its Prominence sets the whole block; a block
with none inside shows Prominence alone.

### 5.6 Keys, while you edit Streams

A widget's keys work only while you're editing it (decisions.md, "The
Widget You're Editing"). While Streams is the one:

| Key | Does |
|---|---|
| B | Splits the section at the playhead; in a silent stretch, starts a section, and B again ends it. With Guides on, a tap lands on a guide line or a stream's end within 0.35 s. |
| Shift+B | Ends the section under the playhead there |
| 1 2 3 (to 9) | The selection's prominence; in a block, blank time starts to sound at it |
| ← / → | Previous / next section in the stream; Shift adds it to the selection |
| ↑ / ↓ | The stream above / below, at the same time |
| R / Shift+R | A ramp up / down: across the block, or in the selected sections, from the playhead when it is inside; again, none |
| S | Splits the selected sections at the playhead |
| Delete | Clears the block, or removes the selected sections |
| ⌘J | Merges the selected sections within each stream (they must touch) |
| ⌘G | Groups the selected streams |
| Esc | Lets go of the selection |

### 5.7 Groups

Drag across streams or Shift-click their names, then **Edit ▾ › Group the streams** (or ⌘G): the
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

On a block: **Prominence**, **Ramp up**, **Ramp down**, **No ramp**, **Split at every
guide line** and **Clear**.

On a section, as on a Segments span: **Split at the playhead**, **Split at the
guide line here** (the one nearest the pointer), **Merge with
the previous / next**, the **Prominence** steps (with their keys), **Ramp up**, **Ramp down** and
**No ramp**, **Playing…** and **Role…** (opening the Inspector's picker), **Starts / Ends short on purpose** (at a strand end), and
**Delete**. With several selected: **Merge**, Prominence, Ramp, Playing, Role and
Delete, for all of them. A merge keeps the first section's id and words, and
moves the one piece of commentary onto it; it is refused when the sections
don't touch one after another in one stream, or when more than one has
commentary.

### 5.9 Commentary

A section takes commentary as a Segments span does: written in the
commentary editor while it is selected, it surfaces while it plays, and a
`[[slug]]` link in any commentary can point to it. Sections share the
document's one slug namespace. How commentary should fold into a stream as
a whole, rather than piece by piece, is open (§9).

### 5.10 Selecting a block, and the strip

**A drag selects a block of time** (docs/decisions.md, "Drag Selects, Then You
Act"), from blank space or from a section: whole guide cells, in every stream
from the row it starts in to the row under the pointer, outlined in the blue
Segments uses. Without guides it takes the time crossed, snapped to moments.
**Shift-drag** (or Shift-click on blank space) stretches it. A chip in the bar
names it ("Buildup in 2 streams"); clicking the chip, Esc, or a click on
blank space lets go of it.

**What the tools and keys do to it.** A prominence fills its blank time and
sets what sounds there. Clear (Delete) silences it. Ramp, Split and Merge act
on the sections in it, stream by stream. An action that changes part of a
section cuts it at the block's edge first; selecting alone cuts nothing. The
block stays selected, and each action is one undo step
(`lib/streamBlock.ts`, `widgets/streams/actions.ts`).

**The strip.** A click on a section in the strip goes to its start; a
double-click plays from there. **Alt-click** switches the selected streams on
in every section of its kind (§5.1). **Shift-click** selects its time as a
block across the selected streams (a second Shift-click stretches it).

**The tools, in the block's name bar** (docs/decisions.md, "Add, Change,
View"): **+ Stream** (the instruments browser: families down the left, names
on the right, search across all of them, Enter for the first, and **Add your
own stream** at the foot, which asks for a name and what it is); then what
changes the selection, always there and greyed while there is none:
prominence (a menu when there are more than five steps), **Ramp ▾**, and
**Edit ▾**, which holds Split, Merge, Group and Clear; then the chip or a one-line hint;
and **Guides** at the right end. A new Streams block goes just under Segments.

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
- Copy and paste of sections, as Segments has.

## 9. Open questions

- **Commentary on a stream** (§5.9): the maintainer doesn't want a stream's
  commentary to be pieces pasted together, one per section, as it is for
  Segments' spans. How it should fold in is to be designed.
- **What depth should stand for**, before it comes back (§4).
- **Group colours:** each group is one family; whether analysts need a
  custom colour per stream as well.

Settled 2026-11-29: depth is heard distance (wet and dry); prominence takes
the same 3, 5 or custom steps as depth; the guides come from a layer the
analyst picks, starting near phrase length. Settled 2026-11-30: a stream is
made of sections; a section has a way of playing and a role, in two fields;
the three lists of names; a ramp starts where the analyst picks (and, since 2026-12-26, goes up or
down as they choose). Settled
2026-12-02: what prominence means (§5.4), and names for 5 steps (docs/decisions.md,
"Four Default Calls").
