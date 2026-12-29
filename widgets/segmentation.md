# Segmentation Widget

*Widget type: `"segmentation"` (called the form diagram, `"form-diagram"`, before file format 3) | v1.0 | June 2026*

Segmentation, shown on screen as **Segments**, is the v1 widget and the proof of concept for the Strata widget system. Each of its layers cuts the timeline into consecutive segments, one claim per stretch, drawn as brackets: form, phrases, bars, key areas, functions. It is the data spine of the analysis: the layer all other widgets reference for span boundaries and section identity.

**Data model reference:** `schema/strata-schema-reference.md`, "Layers" and "Spans".

**Contract reference:** `widgets/_contract.md` — the `WidgetDefinition` interface this document implements.

**Design rationale:** `docs/decisions.md`, sections "Form Diagram Editor — Interaction Model" and "Merge".

**Status (2026-10-03):** §2 onwards describes the widget as built. §1 describes
it in terms of the widget contract (`widgets/_contract.md`), which is the
design: the app doesn't load widgets through a registry yet, so these functions
are the intended shape rather than code you'll find under these names.

---

## 1. Contract Implementation

### 1.1 Identity

```typescript
type: "segmentation"
label: "Segments"
description: "Layered section-level formal analysis synchronized to the timeline."
```

### 1.2 Data Type

`FormDiagramData` from `src/types/strata.ts`:

```typescript
interface FormDiagramData {
  spans: Span[];
}
```

### 1.3 createDefaultData

```typescript
createDefaultData: (): FormDiagramData => ({
  spans: [],
})
```

### 1.4 contributeTimePoints

The Segments block offers every span's `startTime` and `endTime` as snap targets, once each (adjacent spans share a boundary). Computed from the spans when needed; never stored in the file (see `_contract.md` §1.3).

```typescript
contributeTimePoints: (data: FormDiagramData): number[] =>
  [...new Set(data.spans.flatMap((s) => [s.startTime, s.endTime]))]
```

Until the widget registry exists, point markers snap to these boundaries directly (`markerSnapCandidates` in `components/FormLayers.tsx`).

---

## 2. Timeline Presence

**Showing the grid.** The Grid menu's **Show** switch hides the beat grid's lines on the canvas and the ruler's bar-number strip without changing the grid, so snapping, Fit to grid, the metronome and the bar tools still use it; the Grid button then reads "Grid · hidden". The reading view's View menu has a **Grid** row when the analysis has one. A view preference (`uiStore.gridShown`, remembered in the browser), not part of the file. Exports never draw the grid.

**As a block.** Segments is one block of the work area, holding every segmentation layer (`docs/decisions.md`, "Widgets as Blocks" and "Where Controls Live"). Its first row has its name, an **Editing** tag while it is the widget being edited and another block is on screen, any hidden layers, a hide icon and a ⋯ with Move up and Move down (when there is another block); it can't be removed. While it is the widget being edited, that row also holds its tools (docs/decisions.md, "Tools in the Name Bar" and "Add, Change, View"): what adds, **Boundary**, **Marker** and **Add layer…**; what changes the selection, **Split** and **Merge**, greyed until they can act, and **Bars ▾** with a bar layer; and at the right end **Grid ▾** and **Quick pick ▾**. Quick pick's row of types, shapes or fills appears over the selected spans only when asked: **Q** brings it up (and puts it away), and a number key applies its option and brings it up; a new selection, or leaving Segments, puts it away (docs/decisions.md, "Four Default Calls"). While Streams is being edited, a click on a section here selects it without switching, and a double-click switches ("Tools Reach Across Widgets"). **Normalize** opens as a strip under that row. Hidden, it comes back from a chip above the blocks. The shared ruler stays at the bottom of all blocks, and holds what every block shares: the names' collapse in its left cell, under the names (docs/decisions.md, "UI Pass After Streams"); zoom is in the play bar.


`TimelinePresenceComponent` renders tick marks on the shared ruler at each span boundary.

**Visual specification:**
- `<line>` elements at the pixel x-position of each boundary, spanning the full ruler height
- Selected boundary: 2px, accent color
- Unselected boundaries: 1px, muted color at 40% opacity
- Span start and end boundaries within a single span use the same tick style — there is no visual distinction between "this is a start" and "this is an end" on the ruler (that distinction is visible in the span block below)

**Pixel position formula** (from `_contract.md`, `ViewState`):
```
pps = BASE_PPS * viewState.zoom            // BASE_PPS = 10 px/s, see lib/timeline.ts
x   = timestamp * pps - viewState.scrollOffset   // scrollOffset is in pixels
```

Ticks outside the visible viewport (`x < 0` or `x > viewportWidth`) are not rendered.

**The end of the track.** The timeline stops at the track's end: it scrolls
only `END_MARGIN_PX` (2px) past it, room for the closing line of a span that
ends the track, and Fit fills the width with the track (lib/timeline.ts
`scrollableWidth`, `computeFitZoom`). Nothing past the end is shaded; a dashed
line in the ruler marks the end.

---

## 3. Export Formats

The Export dialog offers three formats for the segments, plus the commentary
exports described in `widgets/written-analysis.md`. Segments can export alone
or stacked with Tempo over one time axis (`src/widgets/exportFigure.tsx`,
which adds the margins, the clip and the axis; `widgets/tempo.md` §3c):

| Format | How it's made |
|---|---|
| **SVG** | `src/widgets/segmentation/exportSvg.tsx` (`segmentsFigurePart`) renders the same pure figure the editor draws (`figure.tsx`), with the print theme, for a chosen `[startTime, endTime]` range at a chosen width. Editing-only elements are never part of that figure. |
| **PNG** | The same SVG, drawn by the browser at twice the size. If the browser can't make the image, the dialog says so and the SVG download still works. |
| **PDF** | The same SVG, alone on a print page in a hidden frame (`src/lib/printFigure.ts`): landscape unless the figure is taller than it is wide, scaled to the page width, in Inter. You choose Save as PDF in the browser's print dialog, so the figure stays vector and no PDF library is loaded. |

The dialog chooses the layers, starting from the visible ones but independent
of them. Each chosen layer is cut to the range first: a layer with no span in it
is left out, and a span crossing an edge is trimmed there with its cut end drawn
square and running off the edge, so its label sits at the centre of the part
that shows. No external library is needed for either format.

---

## 4. Rendering Rules

### 4.1 Span Shapes

Each span is a **single** SVG `<path>` (fill + stroke in one path — never decomposed
into separate fill / boundary / top passes). Position and width share the timeline
pixel contract used by the ruler:

```
x     = span.startTime * pps - viewState.scrollOffset
width = (span.endTime - span.startTime) * pps
```

where `pps = BASE_PPS * viewState.zoom`.

- **Islands, not abutments:** the drawn shape is inset within its time range so
  adjacent spans are separated by a miniscule (~2px) gap. Stored timestamps stay
  exact; only the rendered geometry insets. Adjacent tails therefore never share
  pixels — the double-stamp/collision problem is removed at the source.
- **Top line:** always flat. There is no dome/arc.
- **Fill / stroke color:** `span.fillColor ?? layer.fillColorDefault` and
  `span.strokeColor ?? layer.strokeColorDefault`. The path is open; fill closes it
  along the baseline, so a white fill reads as an open bracket and a colored fill as
  a solid block.
  With the viewer's **Color-blind safe** switch on, a quick fill is drawn as its
  safe counterpart (lib/palette.ts `safeFill`); the file keeps the quick fill.
- **Filling a letter family:** a form letter's family is the letter, primes aside
  (A, A′, A″: lib/vocabulary.ts `letterFamily`, from a letter type or else the
  label). With a lettered selection, Quick pick's Fills row first offers
  **Every A, A′ (N)**, which selects the whole family in the layer so the next
  fill reaches them all. The Inspector's same-fill button covers the family too.
- **Fill pattern:** `span.fillPattern` (hatch, cross, dots, lines) draws a faint
  texture over the fill, in a darker shade of the fill as shown, under the
  outline (lib/patterns.ts).
- **Text on a fill:** an inside label or annotation keeps the ink while it reaches
  4.5:1 against the fill, else a deeper ink or white (lib/formShape.ts `textOnFill`).
- **Label:** per layer rendering config — above the shape (in the negative space of
  the layer above) by default; truncated to fit when rendered inside the body.
- **Annotation:** `span.annotation` inside the shape body; tooltip on hover for long text.
- **Notes:** `span.notes` is tooltip-only; never rendered on the diagram.

### 4.2 Spans Never Overlap Within a Layer

*Revised 2026-09-27 (Devin). This section used to specify sub-rows for spans that
overlap inside one layer; that design is retired and was never built.*

A layer's spans lie end to end, with gaps allowed. Overlap between analytical
frameworks is expressed by putting them on separate layers, which is what the
multi-layer model is for. Every editing gesture keeps a layer tiled — B
splits a span or fills a gap, a boundary drag moves a shared edge with a
hard-stop, numeric time entry moves a shared edge or stops at a gap — and the
document store refuses any write that would create an overlap. A file that
already contains one still opens, with a warning naming the layer, and the two
spans draw on top of each other until the analyst resolves them.

### 4.3 Shape Vocabulary (visual style — the analyst's choice)

The drawn shape is the analyst's explicit choice and is **decoupled from the
analytical data**. The renderer reads only the visual fields below;
`startBoundaryType` / `endBoundaryType` are queryable data and **do not affect
rendering** (see decisions log, 2026-06-27).

**Caps** — `span.startCap` / `span.endCap`, type `CapStyle`:

| value | rendering |
|---|---|
| `"rounded"` (default) | flat top meeting a vertical tail through a rounded corner |
| `"square"` | flat top meeting a vertical tail at a sharp corner |
| `"angled"` | diagonal tail (processual feel) |
| `"open"` | no tail on that side — the flat top simply ends |
| `"elision"` | the vertical tail plus a lighter inner boundary line (overlap cue) |

**Stroke** — `span.lineStyle`: `"solid"` (default) or `"dashed"`. Whole-shape uniform —
solid and dashed are never mixed within a path or at a shared edge. A standalone
dashed vertical is a separate boundary-marker construct, not a dashed bracket tail.

**Defaults & back-compat:** a cap defaults to the layer default, ultimately
`"rounded"`. When a span has no explicit cap, the renderer derives one from the
analytical boundary type (`definite`→`rounded`, `gradual`→`angled`, `elided`→`elision`)
so existing `.strata` files render with no migration; `"square"` is reachable only as
an explicit visual choice (it has no data analog). `lineStyle` defaults to `"solid"`.

### 4.4 Grouping

A grouping (e.g. a "Drop section" bracket spanning several sub-spans) is not a special
construct: it is an ordinary span on a **higher layer** whose width covers its
children, drawn as a wide bracket. It reuses the entire shape / label / color /
interaction model; cross-layer overlap is already valid in Strata's data model.

### 4.5 Selected and Hovered States

- **Selected span:** highlight ring (1.5px accent-color border, slightly elevated z-order in stacking)
- **Hovered span:** subtle background lightening; no ring until selected
- **Selected boundary handle:** visible as a draggable line at the boundary position

---

## 5. Interaction Model

Full design rationale in `docs/decisions.md`. This section is the implementation-facing summary.

### 5.1 Primary Gestures

| Gesture | Behavior |
|---|---|
| **B** | Place a boundary at `currentTime` — split the span containing `currentTime`, or mark a boundary in empty layer space. (Space until 2026-10-01; Space now plays and pauses.) |
| **Shift+B** | End the span containing `currentTime` there, leaving the rest of it empty. |
| **R** | Re-tap: move the nearest boundary on the active layer (within 40% of the shorter span beside it) to the average of its re-taps this session. The original mark isn't counted; not snapped to the grid; a toast says what moved ("Bar 37 · 3 taps · −42 ms"), with Undo. A boundary moved since its last re-tap (Undo, a drag, Normalize) starts its taps over. `lib/retap.ts`, `uiStore.retaps`. |
| **Delete** | Remove the selected spans (or the selected point marker), one undo step; not while typing in a field. Backspace does not delete spans. |
| **Ctrl/⌘+C, Ctrl/⌘+V** | Copy the selected spans; paste the chosen parts of them (label and type by default; annotation, hypermeter, commentary, lyrics, fill, pattern, shape by choice in the Inspector's Paste menu), one undo step. One copied span pastes onto every selected span; several paste onto the same number, paired in time order (at the same time, the higher layer first), and a different number is refused with a note saying how many to select. Not in a text field or over selected page text. store/spanClipboard.ts. |
| **← / →** | Select the previous / next span in the layer; `Shift` extends the selection |
| **↑ / ↓** | Select the span in the layer above / below |
| **Drag boundary handle** | Move boundary; hard-stops at adjacent span boundaries; minimum span width enforced |
| **Click span** | Select it and open it in the Inspector; when paused, also move the playhead to its start |
| **Double-click span** | Play from its start |
| **Right-click span** | Menu: split at the playhead, merge with the previous or next span, delete |

Whole-span dragging is not implemented. Span movement is always via boundary adjustment.

### 5.2 Boundary Placement (B)

1. Determine the span (if any) that contains `currentTime`: `span.startTime ≤ currentTime ≤ span.endTime`
2. If a containing span exists: split it into `[span.startTime, currentTime]` and `[currentTime, span.endTime]`. The first child inherits the original span's `label`, `type`, and metadata; the second child is created blank.
3. If no span contains `currentTime`, it falls in an empty stretch (an empty layer is one). By default the stretch fills on both sides: one span from the previous boundary (or 0) to `currentTime`, one from `currentTime` to the next boundary (or the end). With the layer's `fillGaps` set to `false` ("B fills gaps" off, in layer settings), only the second is made, so a first boundary starts a span rather than closing one. docs/decisions.md, "B in an Empty Stretch".

Shift+B ends the span containing `currentTime` there. The Grid menu offers **Fit boundaries to the grid** for a chosen layer (the active one by default; Bars or Beats; a toast reports how many moved, with Undo): every boundary moves to its nearest bar or beat in one undo step, a boundary two spans share moving once, and one that would collapse a span or sits in a free stretch staying put.

#### Quick Setup by Tempo, and Resizing by Bars

While the source is linked and no layer has spans, the open area above the diagram offers **Quick setup by tempo…**; once some layer has spans, it offers the same, named (**Quick setup by tempo: Phrases**), while the active layer is empty. It opens a card asking for the tempo (the document's `bpm`, editable there; a grid already covering the start supplies its own), the first downbeat (typed, or **Use playhead**), and how many bars each span lasts. **Fill** starts a beat-grid segment at the first downbeat if none covers it (at the document's tempo and meter), then tiles the active layer (or the top empty one) with a span every N bars, from the bar line nearest the start to where the grid stops: the end of the segments that follow on without a free stretch, or the track's end. The last span takes the leftover, unless it is under a tenth of a bar, when the span before absorbs it. One undo step. `fillLayerWithBars` in the document store, `barTiling` in lib/beatGrid.ts.

Beside its time, the Inspector's Timing shows the bars a span covers ("bars 9–16"), leaving out a bar it enters by less than an eighth of a bar, so a hand-tapped boundary a little late doesn't add one (`barRange` in lib/beatGrid.ts). A selected span inside the grid shows its **Length** in bars in the Inspector: a field to type a length in ("this phrase is 2 bars", `setSpanBars`), between − and + buttons. Each changes the span's end by one bar (of the grid where it ends) and moves every later boundary in the layer by the same amount, so the spans after it keep their lengths. The layer still ends where it did: lengthening pushes the last span's start later and drops a span pushed past the end; shortening stretches the last span to fill. On the last span itself, only its end moves, within the track. `resizeSpanByBars` in the store, `rippleSpanEnd` in lib/spanEdit.ts.

**The bar layer.** A switch in a segmentation layer's settings, **Bar layer**, makes it the document's one bar layer (`role: "bars"`; turning it on elsewhere turns it off here). Each span is a bar: the label is its bar number, its hypermeter its place in a group (below). Turning it on numbers the bars from 1 when every label is empty or a count (counts written as labels move into the hypermeter of bars that have none; labels that are words stay). Under the switch, a line says the tools are in Bars. Turning it on also offers Tempo when the bars' tempo moves (see the tempo spec, "Offering Tempo").

**Hypermeter.** Any span can carry a hypermeter, its place in a hypermetric group (`Span.hypermeter`: `{ count, becomes? }`, written "4", or "4=1" for an elided hyperbeat; docs/decisions.md, "The Hypermeter Is Its Own Field"). It is a field of its own, beside the annotation, which the bar tools never touch. In the Inspector, **Hypermeter** is a text field taking "4" or "4=1" (empty clears it; anything else is put back), with **Show** beside it: this span's own choice, which wins over the layer's. With several spans selected it sets them all, and shows "Mixed" where they differ. On the diagram it is drawn centered inside the span, on the inside annotation's line, in the label's ink; the annotation stops short of it on that line (a centered one keeps to the left). A layer's **Under the layer** (Nothing, Hypermeter or Annotation; `rendering.underneath`) opens a thin, unfilled strip under its spans and draws that there instead, leaving the other a line to itself inside; under the strip comes room for the layer below's labels, so the order is bracket, strip, the next layer's labels, its spans (docs/decisions.md, "A Strip Under the Layer"; `stripHeight`, `STRIP_LABEL_ROOM`). A count short of room is drawn smaller, down to 70% of the annotation size; only then is it left out. The layer menu's **Appearance ▸** section (closed until opened, remembered) has **Under the layer** always, and **Show hypermeter** (on by default) once any of the layer's spans has a count, beside the default colors, text size and thin bars. On the bar layer, Quick pick's Type mode offers counts instead of types: 1–8 on the number keys, "=1" on "=" to elide one counted bar, and None, and its chip reads "counts" while the selection is there (docs/decisions.md, "UI Review: the Layer Menu Folds, Quick Pick Counts Bars"). Copy to layer takes it by default; Paste can. A merge keeps the first span's. `HypermeterField`, `SpanFigure`, lib/hypermeter.ts.

**The Bars menu.** Every bar tool is in **Bars ▾**, on the Segments tool row (`BarsMenu`; docs/decisions.md, "Where Controls Live" and "Menus Are Names"). It shows only once there is a bar layer (docs/decisions.md, "The Bars Menu Waits for the Bar Layer"); nothing in it makes one. Each row is a name. The header says once what the tools act on: "all 198", or "17 selected" (the selected bars of the bar layer). One hint line at the foot follows the row under the pointer or keyboard focus and says what it does; a row that can't act yet stays in place, greyed, and its hint says what to do first ("Select one counted bar to elide it."). With nothing highlighted, the hint says "Acts on all bars. Select some to narrow it." Rows that ask first end in "…" and open a short form, with a way back, whose button names the outcome ("Number 198 bars", "Count 198 bars", "Split 15 spans"); the form's hint line carries its one note ("Use 0 for a pickup."). A row that changes the document closes the menu, except Elide, and shows a toast naming the change, with Undo. **Number…** (labels from a first bar, defaulting to the first bar's number); **Count…** (group by a segmentation layer above with spans, each of its spans counting its bars from 1 to its end, a bar belonging to the span its middle falls in, the default when there is one; or by a set size, 4 by default, kept for the session); **Elide** (one counted bar: its count becomes the one it would have had and "=1", "4=1", and the bars after it count on from 2 until one with no hypermeter), then, where a layer above has a boundary at the elided bar's start or end, **Elide the … boundary too**, which marks the end of the span ending there elided; **Phrases from count**; **Normalize…**; **Beat grid from bars**; then **Split into bars…** (spans selected on another layer) and **Fill from grid** (the bar layer, while it is empty and there is a grid). While the bar layer is empty, Number…, Count…, Normalize… and Beat grid from bars are greyed: "Fill from grid or split phrases first." Counts go into each bar's hypermeter and never touch its annotation. One undo step each. `setBarLayer`, `numberBarLayer`, `countBars`, `numberBars`, `elideSpan` and `elideGroupBoundary` in the store, lib/hypermeter.ts, `BarLayerSettings`, `BarsMenu`, `Toast`.

**Bars from phrases, phrases from bars.** Both work on the selected spans, a chunk of the track or all of it. **Split into bars…** (N bars each, shared with the group size) divides each span selected on a layer that isn't the bar layer into N equal bars on the bar layer; without one it isn't offered, since the Bars menu waits for the bar layer. Each bar's `parentId` is its span, its hypermeter its count 1 to N, its label its bar number, going on from the nearest numbered bar before. Refused, with a note, when the bar layer has bars in that stretch. **Phrases from the count** makes a phrase from the first bar acted on and from each bar counted 1 ("1" or "4=1"), on the layer just above when it is empty in that stretch, else on a new "Phrases" layer just above. The bars become the phrases' children; a phrase starting on an elided bar marks the end of the one before it elided. One undo step each. `splitIntoBars` and `phrasesFromCount` in the store, `splitEvenly` and `phraseRuns` in lib/hypermeter.ts.

**The beat grid from the bars.** **Beat grid from the bars**, in Bars, makes the grid from the selected bars, or from every bar when none are selected. Each bar becomes a grid stretch from its start at 60 × beats ÷ its length BPM (beats from the grid's meter there, else the document's), bars that follow one another within 0.01 BPM of the first of a stretch merging into it. A run's first stretch takes `firstBar` from its first bar's label when that is a whole number; a run's last stretch ends where the run does. The grid is replaced over the bars' stretch only: a stretch running in stops at its start; one running on resumes at its first downbeat at or after the end. Tempos are exact. One undo step. `gridFromBars` in the store, lib/gridFromBars.ts.

**Normalize.** **Normalize…**, in Bars and as **Normalize** in Tempo's bar, opens a mode on the selected bars (or every bar), two or more following one another: a strip under the block it was opened from (docs/decisions.md, "Tools Reach Across Widgets"), left with Apply, Cancel or Esc (`uiStore.normalizing`, `NormalizeMode`). **Steady** spaces the run's boundaries evenly between its first and last (one tempo, shown in BPM, with a warning when that moves a boundary more than a quarter of a bar). **Smooth** (three bars or more) fits the boundary times with a Whittaker smoother on third differences on each run of ordinary bars, keeping as marked any bar more than 25% off the running median of the seven bars around it (`oddBars`: a held fade, a pickup), so one odd bar can't drag the curve; its amount on a **Smoothing** range (log10 λ from −2 to 6), starting at **Auto**: the largest λ at which the leftovers' lag-1 correlation is still ≤ 0, read from the longest run of ordinary bars. **Steady between ramps** (offered only when the run has a steady stretch of 16 bars or more and, elsewhere, a tempo more than 4 BPM from it, and then selected when the strip opens) fits the bars to their tempo map (lib/tempoMap.ts): steady stretches at one tempo and ramps at an even rate, a percent or a number of BPM a bar, fitted as one continuous tempo line. The strip sums the map up in one line ("13 ramps · 1 steady · 1 as marked") with **Show the tempo map ▾**, which unfolds it one stretch a line, in BPM only: "Bars 52–165 · steady · 125.99 BPM", "Bars 166–168 · ramp · 124 → 117 BPM". Each line's **ends at bar N** moves its corner a bar at a time with − and +, **join with next** makes two ramps one, and a ramp's **curve** (even BPM or even percent a bar, chosen by best fit) switches on a click. A corner also drags on the diagram, landing on the nearest bar line (`requestNormalizeCornerMove`). **Corners on** (beside the summary, shown when another layer shares lines with the run) puts the corners only on that layer's lines, Phrases for one: the proposed corners move to the nearest of them, a drag lands on one, and − and + step from one to the next. It starts on **any bar**, and is one choice for the session, shared with the Tempo widget's map and exported figures (docs/decisions.md, "Tempo-Map Corners on Another Layer" and "One Corner Choice for Every Tempo Map"; `snapCorners`, `uiStore.mapCornerLayerId`). **Back to proposed** restores the map as found (docs/decisions.md, "Normalize Reads in BPM"). The corners show as solid amber lines (docs/decisions.md, "Steady Between Ramps" and "The Tempo Map"). A mistimed tap or two that comes back to the line doesn't end a steady stretch. Steady between ramps has no smoothing scale. The ends never move. **Hold**, on its own line, shown when other layers have lines on some of the run's inner boundaries, has a chip per layer with how many it shares ("Phrases (10)"): a held layer's lines stay where they are, and the bars between them are evened out. Smooth runs its curve through them, Steady makes each stretch between them steady at its own tempo, and Steady between ramps shares each one's move out over the bars up to the next. None is held until chosen (docs/decisions.md, "Normalize Holds Chosen Lines"; `sharedLines`, `heldIndices`, `holdBoundaries`). While the panel is open, amber dashed lines on the layer show the new inner boundaries (`uiStore.normalizePreview`), and the strip reports figures rather than a sentence: "191 moved · ≤ 128 ms · ±22 ms scatter" (the scatter, the RMS distance of the marks from the result, explained on hover); Steady adds its tempo. The button names the outcome, **Apply to 198 bars**, and a toast confirms it with Undo. **Apply** moves the bars, carrying moves through parent and child links, or, with **New layer**, copies the run (label, annotation, hypermeter, type) normalized to "<layer> (normalized)" just below, reusing that layer where it has nothing in the stretch. One undo step. `normalizeBars` in the store, lib/normalize.ts, `NormalizePanel`.

**To end** (beside the End time in the Inspector, and **Extend to the end** on right-click) runs a span to the end of the track and removes the spans after it in its layer, one undo step: for an ending that stops being metered, where a quick setup laid out spans the music doesn't have. Their commentary survives, anchored to their times. `extendToEnd` in the store, `extendSpanToEnd` in lib/spanEdit.ts.

#### Group and Copy to Layer

**Group into…** (Inspector, several spans selected) lists the other form layers, the one just above first, each with what grouping there would do: "fits" an empty stretch, or replaces and cuts back the spans already there. A last row makes a new layer just above. Picking one makes a blank span over the whole selection on that layer, selected for labelling. Right-click on several offers **Group into the layer above**, a one-click action that never cuts or replaces: where the layer above already has a span in the way it is greyed out with the reason.

**Copy to layer…** (Inspector, one span; right-click opens the same picker) copies the span, taking the parts ticked under **What to copy**: label, type, annotation, hypermeter, key area, colours, pattern, and shape and line by default; lyrics, notes and commentary only when ticked, since they would otherwise show twice. The choice is remembered in the browser (`copyFields`, lib/groupSpans.ts `COPY_FIELDS`). Never its `mergedFrom`, since the copy wasn't made by a merge to any other form layer, listed in drawing order, each marked above or below and with what the copy would do there. A last row makes a new layer just above or just below. There is no fixed direction: a section can be copied down to start its phrases as well as a phrase copied up. All are one undo step. `groupSpans` and `groupIntoLayerAbove` in the store, lib/groupSpans.ts, components/GroupPopover.tsx.

Grouped spans become the **children** of the new span (`parentId`). Of a span and its copy, the one on the **higher layer is the parent**: a copy made up becomes the original's parent; a copy made down is the original's child. Boundaries at the same moment move together, linked or not (docs/decisions.md, "Shared Moments Move Together"). A drag, a typed time, a re-tap, Fit to the grid, a change of length in bars or Normalize moves every other form layer's edge at that moment, neighbours included, and on from there. **Alt-drag** moves a boundary alone, and a locked layer stays put. While editing, an amber mark sits over each boundary within half a second of a finer layer's line but not on it. Its menu offers **Move onto the Bars line** and **Line up Phrases with Bars (N)**, and the other way round, **Move the Bars line here** and **Line up Bars with Phrases (N)**, which move the finer layer's line onto this boundary (not offered when that layer is locked; docs/decisions.md, "Lining Up Either Way"). One undo step each (`nearMisses`, `moveBoundaryTo`, `lineUpWith`, `lineUpOnto`). Parent links record the hierarchy: the Inspector shows "Part of … in …" or "Groups N spans in …" with **Unlink**, which clears `parentId` (the child's own, or all the children's). Unlinking doesn't stop a shared boundary from moving. lib/linkedBoundaries.ts, lib/nearMisses.ts.

When a parent goes, its children follow: merging a parent hands its children to the merged span; deleting it, deleting its layer, running a span over it with To end, or replacing it with Group or Copy to layer unlinks them (`repairParentLinks`).

**Splitting a parent** (B, the Boundary button, Split, Split at playhead): a split within half a second (`SPLIT_SNAP_SEC`) of a boundary between its children moves onto it, so no child straddles the split. Each child then belongs to the half that holds most of it, the left half on a tie; the left half keeps the parent's id. A span cut back or in two by Group or Copy to layer does the same, and a child no piece covers any more is unlinked (`splitTimeNearChildren`, `relinkToPieces`).

**Label and type.** A span with no type whose label is exactly a type's label or full name ("Intro", any case) shows **Set type: Intro · General** under the Label field: one click sets the type and leaves the label as written, and nothing is set without the click. The layer's own library wins when several have the word (`typeMatchingLabel` in lib/vocabulary.ts; docs/decisions.md, "Fixes From a First Analysis").

### 5.3 Merge

Two or more consecutive spans are selected (box-select or shift-click), then merged via an explicit action (Ctrl/Cmd+J, or the right-click menu). However it's made, a merge shows a toast naming it ("Merged 3 spans"), with Undo; so does a split from the Inspector or the right-click menu ("Split at 4:13") and a delete, from a button or the Delete key ("Deleted 3 spans"), though not a boundary placed with B. Non-conflicting fields are resolved automatically; conflicting fields surface in a conflict-only dialog. The rules are in `docs/decisions.md`, "Merge UX (Phase 0.5)" and "Merge".

Merged spans receive a new UUID. The source IDs are stored in `mergedFrom: string[]` (minimum 2 entries) on the result span.

### 5.4 Hierarchical Enforcement

> *Superseded 2026-06-22 (see `docs/decisions.md` → the hierarchical enforcement
> reversal entry). The per-layer definition below is no longer the design.*

Hierarchical enforcement is redefined as a **cross-layer nesting** constraint scoped to the **segmentation widget type**: when enabled, a span must nest within the boundaries a coarser layer has established (each layer's boundary set must be a superset of the layer above it; bottom = finest, top = coarsest; coextensive spans allowed). It is therefore not a per-layer flag; the per-layer `FormDiagramData.hierarchicalEnforcement` field, never used, was removed in file format 2, and the setting will get its own home if the feature is built. The underlying data is unchanged either way — the schema always supports overlapping spans.

Activation requires user confirmation (warning about what is being given up). The warning is presented by the editor shell, not by the widget. The constraint is intentionally strict and off by default — the default is the theoretical statement.
