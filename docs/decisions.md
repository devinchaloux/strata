# Strata — Architectural Decisions Log

**Reviewed:** not yet

## Now

This log records every significant design decision in Strata, with its
reason. You add a new entry at the bottom and never rewrite an old one: when
a decision is reversed, a new entry records the reversal and why. **When two
entries disagree, the later one wins.** The log is binding: where another doc
in this repository disagrees with it, the log is right and the doc is stale.

The **Current rulings** below list every decision still in force, one line
each, linked to the entry that holds its reasoning. They leave out what later
entries reversed or replaced (Space placing a boundary, domes, point markers
in the ruler, the video curtain, the build-time viewer, the `confidence`
field, and others). Read the rulings to learn what holds today; read the
entries to learn why. When you add an entry, update the rulings in the
same commit. For what the code does, read the code and the specs in
`widgets/`. For the file format, read `schema/`.

**Entries made before November 2026 live in
[decisions-archive.md](decisions-archive.md)** (moved 2026-11-29, unchanged).
The rulings and the index below link to them where they are, so reading
this file is enough to know what holds. Code comments cite entries by title
(`docs/decisions.md, "Title"`): when a title isn't here, it's in the archive.

Some early entries cite working notes by path (`_private/…`). Those notes
aren't part of this repository.

*Seeded from the v0.1 vision document, May 2026.*

## Current rulings

**The file format**

- [A `.strata` file is plain JSON under its own extension.](decisions-archive.md#file-format)
- [A saved file is named `[title]_[artist].strata`, and exports start with the same name.](#files-named-by-title-and-artist-2026-11-28)
- [Times are seconds, stored as recording time; a source's `sourceOffset` converts them to player time at the player.](decisions-archive.md#source-references)
- [A span has a stable `id`, a display `label` and a `slug` for links; `label` and `type` are separate fields.](decisions-archive.md#span-data-model)
- [A slug is unique in the file, follows its label until the file is saved, and then stays fixed; opening a file fills in missing slugs.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Spans may overlap across layers, never within one; gaps within a layer are allowed.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Every layer is a typed envelope: the core schema fixes its frame, and the widget type defines its `data`.](decisions-archive.md#schema)
- [Point markers belong to the document, not to a layer.](decisions-archive.md#schema-finalization-phase-01)
- [`context` is optional: `recording` (studio) or `performance` (live).](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05)
- [`artist` is a list and may be empty; `derivativeOf` records a remix or cover; `notes` holds document-level text.](decisions-archive.md#schema-revision-phase-01--session-2)
- [Lyrics, annotation and notes are separate span fields; lyrics stay in the file.](decisions-archive.md#shared-links-treat-lyrics-like-any-other-view-2026-10-03)
- [`fileFormatVersion` changes only when the meaning of existing data changes; files upgrade on load, one step at a time, and are never downgraded.](decisions-archive.md#file-format-integrity-round-2-2026-09-27)
- [Format 2 removed `sharedTimePoints`, `hierarchicalEnforcement` and `confidence`.](decisions-archive.md#schema-review-three-fields-cut-2026-10-31)
- [The widget once called the form diagram is segmentation (`type: "segmentation"`, "Segments" on screen); format 3 renamed it.](#segments-not-form-diagram-2026-11-25)
- [The planned texture and timbre widget is called Streams.](#the-texture-widget-is-called-streams-2026-11-28)
- [Streams' design (`widgets/streams.md`): thickness is prominence, colour is depth, both stored 0–1 whatever the step count; optional groups; ends attach to moments or are left apart on purpose.](#streams-designed-2026-11-29)
- [Streams is built (format `type: "streams"`): depth is heard distance, both values take 3, 5 or custom steps, and stream spans take commentary.](#streams-built-2026-11-29)
- [A stream end on a Segments boundary moves with it, in the same undo step, unless another boundary stays there or the end was left short.](#attached-stream-ends-follow-2026-11-29)
- [Removing a widget or a stream that holds spans asks first, in a warning that counts what goes; commentary on removed spans stays on its stretch of time.](#a-warning-before-removing-analysis-2026-11-29)
- [A stream's type changes from its ⋯ (its name follows unless the analyst named it).](#streams-moving-retyping-and-reordering-2026-11-29)
- [Depth is set aside: no control offers it and streams draw at full strength, the data and drawing kept behind one switch.](#streams-from-the-sections-2026-11-29)
- [A new Streams block goes under Segments; the Inspector folds Notes.](#streams-ui-pass-2026-11-30)
- [A stream is made of sections, as a Segments layer is: each has one prominence, a way of playing (`type`) and a role (`role`), and touching sections draw as one strand; a ramp starts where the analyst picks. Files from before open cut into sections.](#streams-are-made-of-sections-2026-11-30)
- [A ramp goes up (R) or down (Shift+R), to a level the analyst can choose; touching sections selected together ramp as one.](#ramps-go-up-or-down-2026-12-26)
- [Streams is a chart: a row per stream, a column per section, phrase, bar or beat as the zoom allows (or one division, picked in its ⋯). A click fills a silent box and selects it; a drag, Shift and Ctrl+click select more, next to each other or not.](#streams-is-a-chart-you-fill-in-2026-12-29)
- [A stream is a solid band around the middle of its row, as thick as it is prominent; a box that grows or fades opens or closes like a hairpin.](#streams-is-a-chart-you-fill-in-2026-12-29)
- [A stream's edge drags freely, catches on a line only from right beside it, and closes in when held still; typed times and ← → place it to 10 ms. A box keeps its own timing when it is filled or copied again.](#streams-is-a-chart-you-fill-in-2026-12-29)
- [The quick picker beside the selection and the Inspector set prominence and shape; Streams' name bar holds no tools.](#streams-is-a-chart-you-fill-in-2026-12-29)
- [Streams works as Segments does where they do the same thing: B and Shift+B, ⌘J, right-click, a shared edge dragging for both, and an Inspector that sets several sections at once.](#streams-are-made-of-sections-2026-11-30)
- [Streams has three lists of names (what plays, ways of playing, roles), each with the file's own; terms are relabelled by id, never removed from files; a way of playing can carry a fill pattern.](#streams-are-made-of-sections-2026-11-30)
- [Prominence steps are named (Background, Middle, Foreground) wherever they show; 1 2 3 set them](#streams-are-made-of-sections-2026-11-30) [and 0 is silence.](#streams-is-a-chart-you-fill-in-2026-12-29)
- [A ramp or a prominence acts on every selected section, in any streams.](#round-buttons-and-what-sticks-2026-12-26)
- [Five prominence steps are named too: Background, Low, Middle, High, Foreground. Prominence is how much a stream stands out, by its level and how much it draws the ear (settled).](#four-default-calls-2026-12-02)
- [In Streams a drag selects, silent or not, and never paints or erases; what you do next acts on all of it.](#drag-selects-then-you-act-2026-12-26)
- [Copy to every Drop (or whatever the section is) gives the same streams the same shape in each one; Alt-drag marks a stretch freehand, and Shift+Alt-drag moves a strand.](#streams-is-a-chart-you-fill-in-2026-12-29)
- [Right-click menus keep clear of the play bar, as popovers do, and scroll when the window is short.](#right-click-menus-keep-clear-of-the-play-bar-2026-11-30)
- [Streams are grouped by selecting them and pressing ⌘G, or with Group by family; names rename on a double-click; a grip drags a stream above or below another, or into a group.](#streams-are-made-of-sections-2026-11-30)
- [The JSON Schema is the published contract; `src/types/strata.ts` mirrors it, and a test checks what the app writes against it.](decisions-archive.md#file-format-integrity-round-2-2026-09-27)
- [Every document enters through one reader, which refuses what it can't interpret, names where, and keeps layers it can't draw.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Saved files record the app version that wrote them.](decisions-archive.md#file-format-integrity-round-2-2026-09-27)
- [Help shows the package version, raised for each named release, and the commit: "Strata 0.1.0 (b88f438)".](#stratas-version-in-help-2026-11-23)
- [A colour may be `"none"` (no colour) as well as `null` (use the layer default).](decisions-archive.md#color-picker--layer-defaults-phase-2x-2026-06-30)
- [A `.strata` file links to an MEI file only by sharing a `work` value.](decisions-archive.md#corpus-builder)

**How the diagram looks**

- [Light mode only, sentence case.](decisions-archive.md#visual-design-phase-07-2026-06-20)
- [The diagram's labels and exported figures use neutral inks](#one-ink-and-ibm-plex-2026-12-25) [and Inter; an export never takes the reader's own app color or font.](#round-buttons-and-what-sticks-2026-12-26)
- [Layers pack flush at one bracket height; each layer measures one analytical level.](decisions-archive.md#visual-design-phase-07-2026-06-20)
- [A span is one path, drawn as an island a hair apart from its neighbours, with a flat top always.](decisions-archive.md#form-diagram-shape-model--adjoin-rework-2026-06-27)
- [Each end has a cap (rounded, square, angled, open or elision) and the line is solid or dashed; the drawing is a choice apart from the data.](decisions-archive.md#form-diagram-shape-model--adjoin-rework-2026-06-27)
- [Choosing a boundary type resets that end's cap; the caps stay in the open.](decisions-archive.md#elision-rendering--boundary-first-shape-control-2026-07-25)
- [An elision is drawn, never stored: the cap reaches 8px past the boundary, one end at a time, and the analyst picks which bracket sits on top.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Two open caps that meet join into one shape.](decisions-archive.md#paused-clicks-stay-paused-open-caps-fill-and-join-issue-links-2026-10-01)
- [Grouping is an ordinary span on a higher layer, not a construct of its own.](decisions-archive.md#form-diagram-shape-model--adjoin-rework-2026-06-27)
- [The label sits above the shape and the annotation inside, set per layer; text size is per layer (S, M, L).](decisions-archive.md#layer-text-size-2026-09-27)
- [The app places labels; an above label never truncates, and falls back to the short label, then to a hover card.](decisions-archive.md#hidden-labels-show-on-hover-and-selection-2026-10-02)
- [Inside text keeps clear of rounded and angled ends.](decisions-archive.md#inside-text-keeps-clear-of-rounded-and-angled-ends-2026-10-02)
- [A layer can draw thin bars instead of brackets (key areas).](decisions-archive.md#point-markers--redesign-2026-07-04)
- [Colour is per span, fill and stroke apart; the layer's default colours are editable.](decisions-archive.md#color-picker--layer-defaults-phase-2x-2026-06-30)
- [The palette offers muted shades first; Quick pick offers seven muted hues and a grey.](decisions-archive.md#quick-pick-colours-and-a-colour-blind-safe-switch-2026-10-24)
- [Text on a fill meets 4.5:1.](decisions-archive.md#muted-fills-same-label-same-fill-legible-text-on-any-fill-2026-10-24)
- [A colour-blind safe switch is the viewer's preference and never changes the file.](decisions-archive.md#quick-pick-colours-and-a-colour-blind-safe-switch-2026-10-24)
- [A span can carry one of four faint fill patterns.](decisions-archive.md#fill-patterns-2026-10-24)
- [The timeline stops at the track's end, with no shaded margin past it.](#the-timeline-stops-at-the-tracks-end-2026-11-25)

**Drawing and editing spans**

- [B places a boundary on the active layer, playing or paused; Space plays and pauses.](decisions-archive.md#space-plays-b-marks-a-boundary-2026-10-01)
- [B in an empty stretch fills both sides unless the layer turns that off; Shift+B ends the span there.](decisions-archive.md#b-in-an-empty-stretch-shiftb-fit-to-the-grid-2026-10-02)
- [You drag boundaries, never whole spans; a drag stops at the neighbour and at a width you can still see.](decisions-archive.md#phase-2-implementation-form-diagram--milestone-a)
- [Typed start and end times keep the layer tiled.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Shift-click selects a range, Ctrl-click toggles, and a drag draws a box, even from a span.](decisions-archive.md#phase-25-merge--interaction-completion-2026-06-30)
- [Several selected spans edit together in one undo step.](decisions-archive.md#merge-implementation-phase-25)
- [Merge joins consecutive spans in one layer, through a dialog only for real conflicts; the merged span records `mergedFrom`.](decisions-archive.md#merge)
- [Merge is on Ctrl+J, right-click, the Inspector and the Segments bar.](#add-change-view-2026-12-26)
- [Right-click holds every span operation.](decisions-archive.md#phase-25-merge--interaction-completion-2026-06-30)
- [Only Delete removes spans or a marker; Backspace doesn't.](decisions-archive.md#backspace-no-longer-deletes-spans-2026-10-24)
- [Arrow keys move the selection through spans and layers; Enter edits the label.](decisions-archive.md#keyboard-navigation-of-spans-2026-09-27)
- [Undo groups a whole gesture: one drag, one field's typing.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Ctrl/⌘+C and V copy parts of spans onto others, one onto many or run onto run.](decisions-archive.md#copy-and-paste-several-spans-2026-10-24)
- [Picking a type replaces a label only when the label came from a type.](decisions-archive.md#a-spans-label-follows-its-type-2026-10-01)
- [Quick pick offers types, shapes and fills on number keys above the selection.](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05)
- [Quick pick shows only when asked: Q brings it up for the selection, a number key applies and brings it up, and a new selection or leaving Segments puts it away. Q works on a Segments selection from Streams too.](#four-default-calls-2026-12-02)
- [On the bar layer, Quick pick's types are counts instead: 1–8, "=1" to elide one counted bar, None.](#ui-review-the-layer-menu-folds-quick-pick-counts-bars-2026-11-26)
- [One fill can reach every span with the same label, or a whole letter family.](#the-tracks-end-shows-quick-pick-closes-filling-a-letter-family-2026-11-05)
- [To end runs a span to the track's end.](decisions-archive.md#to-end-2026-10-24)
- [Inline label editing and Duplicate are dropped.](decisions-archive.md#improvement-backlog-batch-2-2026-07-03)

**Grouping and linked layers**

- [Group into… makes one span over the selection on another layer; Copy to layer… copies a span up or down.](decisions-archive.md#schema-review-three-fields-cut-2026-10-31)
- [The span on the higher layer is the parent (`parentId`); parent links record the hierarchy.](decisions-archive.md#group-spans-into-another-layer-2026-10-24)
- [Boundaries at the same moment in different layers move together, linked or not; Alt-drag moves one alone, and a locked layer stays put. An amber mark shows a boundary within half a second of a finer layer's line but not on it, and offers to move it there or line up the layer.](#shared-moments-move-together-2026-11-26)
- [The amber mark also works the other way: it moves the finer layer's line onto the boundary, one at a time or the whole layer.](#lining-up-either-way-2026-11-29)
- [The one-click actions never cut or replace a span.](decisions-archive.md#group-spans-into-another-layer-2026-10-24)
- [When a parent goes, its children follow or unlink.](decisions-archive.md#schema-review-three-fields-cut-2026-10-31)
- [Splitting a parent snaps to a child boundary within half a second, and each child joins the half holding most of it.](decisions-archive.md#splitting-a-parent-2026-10-31)
- [You choose what Copy to layer takes; lyrics, notes and commentary start unticked.](decisions-archive.md#choosing-what-copy-to-layer-takes-2026-10-31)
- [Hierarchical enforcement, if built, means cross-layer nesting, and stays off unless an analyst turns it on.](decisions-archive.md#phase-2-implementation-layer-management--24-part-2)

**The timeline, the beat grid and playback**

- [100% is a fixed 10 px a second; the timeline fits the window on every load.](decisions-archive.md#correctness-pass-post-phase-2-polish)
- [Zoom runs from the fit (or 100%) to 5000%, with its own scrollbar.](decisions-archive.md#timeline-zoom--scroll-phase-2-polish)
- [The view follows the playhead only while it plays.](decisions-archive.md#shared-timeline-axis-phase-16)
- [Clicking the ruler seeks; a paused click on a span seeks there; a double-click plays from it; a seek while paused stays paused.](decisions-archive.md#paused-clicks-stay-paused-open-caps-fill-and-join-issue-links-2026-10-01)
- [Key presses read the player's exact time.](decisions-archive.md#getting-around-the-timeline-2026-10-01)
- [The playhead and marks follow what is heard: a headphone delay, set per browser and never in the file, comes off while it plays, and the playhead never steps back as playback starts.](#listening-delay-is-the-listeners-2026-11-27)
- [Move marks earlier, in Document settings, moves everything or one layer's marks, and all of them or those from a moment on; streams move too.](#moving-marks-earlier-one-layer-or-from-a-moment-2026-12-17)
- [The beat grid is a list of segments, each with one tempo and meter; beats are computed, and a stretch between segments is free.](decisions-archive.md#beat-grid-2026-09-29)
- [Bar numbers run on across a free stretch unless a segment sets its first bar.](decisions-archive.md#beat-grid-2026-09-29)
- [T taps the grid in, rounded to a whole BPM and reaching back to where the music starts; Shift+T stops it.](decisions-archive.md#tap-along-refinements-click-to-seek-a-visible-pause-2026-10-01)
- [Snapping is off by default and remembered per browser, never in the file.](decisions-archive.md#snapping-remembered-as-a-preference-2026-09-29)
- [The first grid laid in a browser turns snapping to Beat, once; the remembered choice holds after that.](#fixes-from-a-first-analysis-2026-12-01)
- [The Grid menu shows what fits its state, and can start a grid by hand.](decisions-archive.md#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24)
- [The metronome clicks the grid and tunes it to a thousandth of a BPM.](decisions-archive.md#click-track-and-beat-matching-2026-10-24)
- [Quick setup by tempo fills a layer with a span every N bars.](decisions-archive.md#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24)
- [Quick setup is offered before any span exists, and, named, while the active layer is empty.](#fixes-from-a-first-analysis-2026-12-01)
- [The editor's and the reading view's zoom sits at the right end of the play bar](#round-buttons-and-what-sticks-2026-12-26); [embeds, phones held upright and narrow windows keep it in a row under the ruler, and nothing covers the ruler's labels.](#fixes-from-a-first-analysis-2026-12-01)
- [The Inspector's bar range leaves out a bar the span enters by less than an eighth of a bar.](#fixes-from-a-first-analysis-2026-12-01)
- [A span's length in bars can be stepped or typed, and later boundaries move with it.](decisions-archive.md#typed-phrase-lengths-quick-pick-fixes-and-drawn-shapes-2026-10-24)
- [One layer can be the bar layer (`role: "bars"`): each span a bar, its label the bar number, its hypermeter its place in a group.](#the-hypermeter-is-its-own-field-2026-11-26)
- [Any span can carry a hypermeter (`hypermeter: { count, becomes? }`, written "4" or "4=1"), its own field beside the annotation, which it never replaces.](#the-hypermeter-is-its-own-field-2026-11-26)
- [The hypermeter is drawn centered inside the span, sharing the annotation's line (the annotation gives way); it shows or hides per layer, and a span's own choice wins.](#the-hypermeter-is-its-own-field-2026-11-26)
- [A layer can open a thin, unfilled strip under its spans for their hypermeter or their annotation; under the strip, the layer below's labels sit just above their own spans.](#a-strip-under-the-layer-2026-11-26)
- [The bar layer counts its bars by a layer above (each span from 1) or in groups; selected bars recount from 1; Elide makes a bar "4=1" and offers to elide the boundary above it.](#the-bar-layer-2026-11-25)
- [Fill from grid fills the bar layer, while it is empty, with the grid's bars, numbered and counted.](#the-bars-menu-waits-for-the-bar-layer-2026-11-26)
- [Selected spans split into equal bars on the bar layer; selected counted bars make phrases on the layer above. Either works on a chunk or the whole track.](#bars-from-phrases-phrases-from-bars-2026-11-25)
- [Only the analyst makes a layer the bar layer, with its switch; no tool makes one.](#the-bars-menu-waits-for-the-bar-layer-2026-11-26)
- [Tempo is its own widget (`type: "tempo"`), reading the bar layer (or a beat layer); tempo is derived, never stored.](#tempo-becomes-its-own-widget-2026-11-25)
- [A widget is a block: one kind of analysis with its own tools, drawn as a card on the shared timeline. The file lists the blocks top to bottom (`widgets`); the analyst moves them with ↑ ↓, hides and shows them, adds them, and removes any but Segments.](#widgets-as-blocks-2026-11-25)
- [Tempo is a block of its own; its display choices are saved in the file; deviation is in milliseconds; the scale comes from the data unless fixed; it reads a source layer only.](#the-tempo-widget-settled-2026-11-25)
- [Normalize evens out a run of selected bars, Steady or Smooth (or Steady between ramps, when offered), with a preview; the run's ends stay, and it can copy to a new layer instead.](#normalize-2026-11-25)
- [Normalize can hold the lines other layers share with the run, chosen per layer; the bars between are evened out and the held boundaries stay.](#normalize-holds-chosen-lines-2026-11-29)
- [The beat grid can be made from the bar layer, or from selected bars: a stretch per bar at its own tempo, equal tempos merged, replacing the grid only where the bars are.](#the-beat-grid-from-the-bars-2026-11-25)
- [Fit boundaries to the grid moves a layer's boundaries to bars or beats.](decisions-archive.md#b-in-an-empty-stretch-shiftb-fit-to-the-grid-2026-10-02)
- [Rewind goes to 0:00.](decisions-archive.md#player-chrome-phase-03)
- [The play bar's ⚙ holds speed (0.25–1.25× and a custom speed, 0.25× at the slowest on YouTube, 0.1× on an audio file), the headphone delay, changing the source and where the video sits; a speed other than 1× and a delay that's on show beside it. In an embed it holds only speed and delay.](#speed-and-delay-in-one-settings-menu-2026-11-27)
- [Shift+< and Shift+> step the speed by a quarter, as in YouTube; the metronome's bigger nudge is Alt/Option with , and . instead. An audio file can play with its pitch kept or, like tape, lowered.](#speed-keys-and-tape-style-slowing-2026-11-28)
- [The play bar's clock reads m:ss; editable times keep milliseconds.](decisions-archive.md#ui-review-fixes-and-tighter-chrome-2026-09-27)

**The player**

- [Local audio files play as well as YouTube, through one set of controls.](decisions-archive.md#source-linking-2026-07-02)
- [A YouTube link is pasted in any shape and stored in one form.](decisions-archive.md#source-linking-2026-07-02)
- [Relinking the same media keeps its offset; new media resets it.](decisions-archive.md#source-linking-2026-07-02)
- [Nothing is ever drawn over the YouTube player; dialogs and menus move clear of it.](decisions-archive.md#menus-keep-clear-of-the-player-2026-10-02)
- [While a dialog is open, the corner video slides to the window's right edge, below the app bar, and the dimming stops exactly at its edge](#round-buttons-and-what-sticks-2026-12-26); [the dialog sits as near the middle as it can while clear of it.](#dialogs-sit-near-the-middle-2026-11-30)
- [The player is never hidden or under 200×200: it sits docked below the fold or as the corner mini player, which is where it starts.](decisions-archive.md#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24)

**Point markers and keys**

- [M or the Marker button places a marker at the playhead; markers drag and snap to boundaries.](decisions-archive.md#file-format-integrity-round-2-2026-09-27)
- [Markers sit in a band at the foot of the Segments block, which takes no space while there are none.](decisions-archive.md#marker-band-absent-events-and-the-diagram-control-bar-2026-07-24-cont)
- [Selecting a marker and selecting spans exclude each other.](decisions-archive.md#point-markers--implementation-2026-07-03)
- [A marker's `kind` picks which fields lead, and never restricts what it holds.](decisions-archive.md#point-markers--redesign-2026-07-04)
- [Built-in marker types (cadences, Sonata Theory, general events) ship in code.](decisions-archive.md#ui-copy-pass--point-marker-vocabulary-2026-07-24)
- [A caption reads `V:PAC`, joining key and type only when both are set; the key field is labelled "In key".](decisions-archive.md#ui-copy-pass--point-marker-vocabulary-2026-07-24)
- [An absent marker's caption is struck through.](decisions-archive.md#marker-band-absent-events-and-the-diagram-control-bar-2026-07-24-cont)
- [A document switch hides cadence captions.](decisions-archive.md#point-markers--redesign-2026-07-04)
- [The home key is a tonic and a mode from a vocabulary of modes; Major and Minor lead.](decisions-archive.md#point-markers--redesign-2026-07-04)
- [`keyArea` and `harmonicContext` hold Roman numerals; accidentals convert to Unicode by whole token.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [A symbol palette inserts symbols into the free-text fields.](decisions-archive.md#symbol-palette-for-free-text-fields-2026-09-27)

**Vocabulary**

- [Built-in terms ship in code, grouped into libraries and optional packs; files store only ids.](decisions-archive.md#vocabulary-libraries-2026-10-01)
- [A term has one id and one meaning wherever it is listed; `broader` lets a query roll terms up.](decisions-archive.md#vocabulary-libraries-2026-10-01)
- [Letters are made, not listed: `a-section`, `a-prime`, `a-double-prime`, as queryable types.](decisions-archive.md#v1-feature-scope-phase-06)
- [A file can carry types of its own.](decisions-archive.md#v1-feature-scope-phase-06)
- [Packs import and export as `.vocab.json`; a clashing id is left out.](decisions-archive.md#vocabulary-packs-2026-10-01)
- [The Type picker leads with the layer's types in order of first appearance, then suggests from its library.](decisions-archive.md#the-type-picker-follows-the-layer-2026-10-01)
- [A layer can name its library (`Layer.library`).](decisions-archive.md#quick-entry-2026-10-02)
- [Packs switch on in the Libraries dialog.](decisions-archive.md#the-libraries-dialog-2026-10-01)
- [Adding a type of your own asks for a one-line definition, kept in its `description`; it can stay empty.](#a-definition-for-your-own-types-2026-11-28)
- [A label that names a type, on a span with no type, offers that type in one click; nothing is set without the click.](#fixes-from-a-first-analysis-2026-12-01)
- [A stream term of the file's own can be renamed from a stream's ⋯; its id stays, and streams still named after it follow.](#renaming-your-own-stream-terms-2026-11-29)
- [Only released libraries are offered: the beta releases General, Pop/Rock, EDM and Form letters; a file's hidden terms still show.](#a-smaller-first-vocabulary-2026-11-28)

**Commentary and lyrics**

- [Commentary anchors to a span or to a stretch of time, and survives merges and deletes.](decisions-archive.md#written-analysis-widget-2026-09-27)
- [Commentary is Markdown with `[[slug]]` links to spans and markers; raw HTML is never rendered.](decisions-archive.md#commentary-in-markdown-edited-in-place-2026-10-24)
- [You write commentary in one editor, above the diagram.](#one-commentary-editor-2026-11-05)
- [The stack shows each layer's span at the moment, top down.](decisions-archive.md#the-commentary-stack-2026-10-01)
- [A bare link shows the label; the link picker inserts `[[slug|Label]]`.](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05)
- [Hide commentary turns the layer off; a chip brings it back.](decisions-archive.md#hiding-commentary-2026-09-27)
- [Lyrics show by default, in the editor and the reading view.](decisions-archive.md#lyrics-show-in-the-editor-2026-10-24)

**The interface**

- [A click in a block makes it the widget being edited: its frame darkens, an Editing tag shows, and its keys come first. While Streams is, a click on a Segments section selects it and Streams stays the one; a double-click, or a click on Segments' name, switches.](#tools-reach-across-widgets-2026-12-29)
- [A key Streams doesn't use goes to Segments. B, R, S, the arrows and Delete stay with the block being edited; 0–9 and ⌘J go to the block with the selection.](#tools-reach-across-widgets-2026-12-29)
- [Normalize has two doors, Segments' Bars menu and Tempo's bar, to one panel on the same bars; it sits under the block it was opened from.](#tools-reach-across-widgets-2026-12-29)
- [The Inspector describes the selection; its footer keeps the span verbs everyone uses (Split, Merge, Copy, Paste, Delete).](#where-controls-live-2026-11-26)
- [A block's tools are about six things, and more become named menus whose items say what they do and what they act on.](#where-controls-live-2026-11-26)
- [Big jobs open as a mode inside their block; `⋯` menus hold settings, never one-off jobs; nothing moves without a named new home.](#where-controls-live-2026-11-26)
- [The layer menu keeps what a layer is and does in view; how it looks (default colors, text size, thin bars, under the layer, show hypermeter) folds into Appearance, closed until opened and remembered.](#ui-review-the-layer-menu-folds-quick-pick-counts-bars-2026-11-26)
- [The Tempo block has a tool row while editing: View ▾ (as marked, smoothed, deviation, smoothing) and Scale ▾; a tempo row's `⋯` keeps its name and the layer it reads.](#tempo-gets-a-tool-row-2026-11-26)
- [The bar tools, Elide included, live in Segments' Bars menu, shown only once there is a bar layer; Tempo is offered, not added, when the bar layer's smoothed tempo ranges more than 4 BPM.](#the-bars-menu-waits-for-the-bar-layer-2026-11-26)
- [An ellipsis marks a menu item or tool that asks for something before it acts; buttons named for a place (Share, Export) and ▾ menus get none.](#where-controls-live-2026-11-26)
- [A menu row is a name; its header says once what it acts on; one hint line at the foot explains the highlighted row, or what to do first; a form's button names the outcome.](#menus-are-names-2026-11-26)
- [A change made from a menu shows on the diagram with a toast naming it, with Undo; menus don't report results in their own text.](#menus-are-names-2026-11-26)
- [A menu keeps still: its hint line always holds three lines, and menus keep clear of the play bar, opening upward rather than crowding it.](#menus-keep-still-2026-11-30)
- [First-run text shows keys rather than sentences about keys, names the outcome on its buttons, and puts examples in placeholders.](#first-run-text-2026-11-26)
- [Merge, however it's made, Split from the Inspector or the right-click menu, and Delete, from a button or the Delete key, confirm with a toast and Undo; a boundary placed with B doesn't.](#merge-split-and-delete-confirm-with-a-toast-2026-11-26)
- [The beat grid can be hidden without losing it (Grid menu, or Grid in the reading view's Show); snapping still works, and the choice is remembered in the browser.](#showing-and-hiding-the-grid-2026-11-26)
- [Normalize's Smooth keeps bars far off their neighbours (more than 25% off the running median of seven) as marked and smooths the runs between them.](#the-controls-rebuilt-2026-11-26)
- [Normalize offers Steady between ramps only when the bars have a steady stretch of 16 bars or more and, elsewhere, a tempo more than 4 BPM from it; its corners are proposals, moved a bar at a time.](#steady-between-ramps-2026-11-26)
- [The tempo map reads in BPM only (a steady tempo, or a ramp's start → end), folded under a one-line summary; a corner moves by dragging it on the diagram or stepping its "ends at bar"; a ramp's curve is a setting on its line.](#normalize-reads-in-bpm-2026-11-30)
- [The tempo map's corners can be kept to another layer's lines (Corners on: Phrases lines, say); it starts on any bar.](#tempo-map-corners-on-another-layer-2026-11-30)
- [A steady stretch's tempo can be typed in Normalize's tempo map; the fit holds it exactly, the ramps meet it, and it is marked "yours" with a way back to the fitted tempo.](#four-default-calls-2026-12-02)
- [Normalize, the Tempo widget and exported figures draw one tempo map: Corners on is one choice for the session, set from either.](#one-corner-choice-for-every-tempo-map-2026-11-30)
- [R re-taps: the nearest boundary on the active layer moves to the average of its re-taps this session, the original mark set aside.](#re-tapping-boundaries-2026-11-26)
- [A tempo map is steady stretches and ramps at an even rate, a percent or a number of BPM a bar, fitted as one continuous line; the tempo widget shows it, and Steady between ramps fits the bars to it.](#the-tempo-map-2026-11-26)
- [One dark ink (graphite, or Oxford blue) colors the app's frame: a solid app bar, the headings, a rule above each heading and small marks. Every other surface is white or a neutral grey.](#one-ink-and-ibm-plex-2026-12-25)
- [Tools are plain words on the bar, in every widget, with grey only under the pointer and on what is on;](#plain-words-in-the-bar-2026-12-26) [buttons elsewhere are softly rounded, small commands among the Inspector's fields are underlined words, and blocks and the video are square.](#round-buttons-and-what-sticks-2026-12-26)
- [The ruler is an engraved scale, ticks of two lengths hanging from one line; in the editor a dimension line under it shows how long the selected spans last.](#a-measuring-ruler-bracket-icons-and-a-flush-bar-2026-12-26)
- [The playhead is one plain 2 px line, the same in every block and on the ruler, where it ends above the times; each time is centered under its tick.](#paint-select-erase-2026-12-26)
- [Split, Merge, Copy to layer and Group carry icons drawn as brackets, always beside their names.](#a-measuring-ruler-bracket-icons-and-a-flush-bar-2026-12-26)
- [Inter is the default font; IBM Plex and Commissioner are choices.](#round-buttons-and-what-sticks-2026-12-26)
- [The Inspector widens by dragging its edge, and keeps that width in this browser.](#round-buttons-and-what-sticks-2026-12-26)
- [Keys are written Ctrl and Alt, and ⌘ and ⌥ only on a Mac.](#round-buttons-and-what-sticks-2026-12-26)
- [The app's color and font are the reader's, set in Document settings, remembered in the browser and never in the file; an embed keeps the defaults.](#one-ink-and-ibm-plex-2026-12-25)
- [The Inspector is white, its sections parted by rules](#one-ink-and-ibm-plex-2026-12-25); [labels are in sentence case and fields are filled, not outlined; Merge is one menu.](#the-controls-rebuilt-2026-11-26)
- [The Inspector is a collapsible right-hand column that hosts the selected thing's editor; it starts collapsed and opens on a selection.](decisions-archive.md#app-shell--inspector-2026-06-27)
- [The span Inspector is one column of sections (Timing, Describe, Shape & color, More), each folding on its own.](#the-inspector-as-sections-zoom-in-the-reading-view-2026-11-05)
- [Timing lays out each end with its boundary type.](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05)
- [The diagram is anchored to the ruler at the bottom of the work area, with room above it.](decisions-archive.md#app-shell--inspector-2026-06-27)
- [Boundary and Marker sit in the diagram's top bar; there is no bottom strip.](decisions-archive.md#ui-review-fixes-and-tighter-chrome-2026-09-27)
- [A new analysis asks for title, artist, source, tempo and meter; the rest is under Advanced.](decisions-archive.md#a-shorter-new-analysis-dialog-darker-interface-greys-2026-10-24)
- [A new analysis starts with one layer, "Form", and a layer is always active.](decisions-archive.md#ui-review-fixes-and-tighter-chrome-2026-09-27)
- [The layer names collapse to a rail, size to fit, and a hidden layer gives up its row.](#layer-names-sized-to-fit-2026-11-06)
- [What every block shares sits on the ruler under them: the names' collapse in its left cell, zoom at its right end (in an embed or on a phone held upright).](#ui-pass-after-streams-2026-11-29)
- [A block's tools sit in its name bar and show only while it is the widget being edited; the bar is one line at every width, so nothing moves, and in a small window the tools fold into a Tools menu. Its hide icon and ⋯ work without editing it.](#tools-in-the-name-bar-2026-12-26)
- [Every widget's tools come in one order: what adds, what changes the selection (greyed while there is none), and, at the right end, how it looks. Segments has Split and Merge there.](#add-change-view-2026-12-26)
- [Layers reorder by drag; a new layer goes on top.](decisions-archive.md#phase-2-implementation-layer-management--24-part-2)
- [The interface says "layers".](decisions-archive.md#levels-not-layers-in-the-interface-2026-10-01)
- [Every popover closes on a press outside it.](decisions-archive.md#typed-phrase-lengths-quick-pick-fixes-and-drawn-shapes-2026-10-24)
- [Text is at least 11px, chrome's muted text reads at 4.5:1 or better, and every field is named for screen readers.](decisions-archive.md#space-plays-b-marks-a-boundary-2026-10-01)
- [Help is a page over the whole window: the guide, in one column, and every shortcut.](#help-is-a-page-2026-11-26) [What's new is a page of its own.](#round-buttons-and-what-sticks-2026-12-26) The YouTube player leaves the page while either is open and comes back paused where it was; only Esc acts. Report an issue (in Help ▾) opens a prefilled form.
- [The app's text: a person does things, in plain American English, with tooltips that are never the only route.](#people-do-things-in-stratas-text-2026-11-05)

**Reading, sharing, embedding and export**

- [The reading view lays an analysis out for reading, with editing off.](decisions-archive.md#the-reading-view-2026-10-01)
- [What the reading view shows is one View ▾ menu of checked rows, not a row of chips.](#reading-view-has-a-view-menu-2026-11-26)
- [On a phone Strata reads and plays: the reading view stacks, and editing waits for a wider screen.](#read-and-play-on-a-phone-2026-11-23) [Turned sideways, it puts the video beside the diagram.](#a-phone-turned-sideways-2026-12-30)
- [While playing, the view follows a playhead that walks off it and shows where a seek lands, but leaves alone a view the reader scrolled away.](#following-the-playhead-2026-11-23)
- [A reader hides a layer in the reading view with the eye on its name; it changes the view, never the file.](#hiding-layers-in-the-reading-view-2026-11-23)
- [The app bar is File ▾, Undo and Redo, the analysis's title (it opens Document settings), then Reading view, Share and Help ▾; nothing folds.](#the-app-bar-2026-11-26) [Its items are softly rounded and have no outlines; Share is a solid white one.](#round-buttons-and-what-sticks-2026-12-26)
- [You share an analysis as a link to its file (`?src=`); Strata reads GitHub, Dropbox, OneDrive and Google Drive links.](decisions-archive.md#share-from-the-toolbar-dropbox-and-onedrive-links-2026-10-02)
- [Strata stays link-only, with no hosted files and no general fetch proxy; its one server piece reads Drive files by id with a key held on the server.](#google-drive-links-through-a-drive-only-proxy-2026-11-28)
- [Shared links treat lyrics like any other view.](decisions-archive.md#shared-links-treat-lyrics-like-any-other-view-2026-10-03)
- [A page embeds Strata in an iframe (`?embed`), with a focus, layers and window messages.](decisions-archive.md#embedding-an-analysis-2026-10-03)
- [An embed shows zoom controls, opens a whole track at 100%, and shows layer names at 640px and wider.](#embed-layout-on-wide-screens-2026-11-06)
- [A `?new` link starts an analysis with its setup filled in; the tonic is passed as written.](decisions-archive.md#starting-an-analysis-from-a-link-2026-10-03)
- [A page that opens Strata on its file with `return=` gets the file back by window message when the analyst chooses Save to …; Strata holds no credential.](#saving-back-to-the-page-that-opened-strata-2026-11-27)
- [A link that can save back opens in the editor; every other shared link opens in the reading view.](#opening-to-save-back-starts-editing-2026-11-29)
- [The figure exports as SVG and PNG from the editor's own drawing, with its own layer choice and spans cut at the range.](decisions-archive.md#export-choose-layers-cut-spans-at-the-range-2026-10-02)
- [Export has a checkbox per widget: the chosen ones stack over one time axis, or save as separate files that line up; the PDF is the stacked figure.](#several-widgets-in-one-figure-2026-11-28)
- [PDF goes through the browser's print dialog, with no library.](#save-as-pdf-through-the-print-dialog-2026-11-23)
- [The PDF can carry the range's commentary after the figure; the SVG and PNG stay figures.](#commentary-in-the-pdf-2026-11-23)
- [Commentary exports as one HTML page; Markdown is the second option.](decisions-archive.md#widgets)
- [Example analyses live in `public/demos/` under CC BY 4.0, and the first screen lists them.](decisions-archive.md#example-analyses-2026-10-02)
- [A demo corpus ships with the release.](decisions-archive.md#launch)

**Architecture, scope and process**

- [React, Vite and TypeScript, client-side, with no backend.](decisions-archive.md#tech-stack)
- [Zustand with zundo for state, the UI state outside undo.](decisions-archive.md#tech-stack)
- [Tailwind and shadcn/ui on Radix, never a hand-rolled primitive.](decisions-archive.md#phase-2-implementation-layer-management--24-part-2)
- [Files save in place where the browser allows, by download elsewhere, with a crash copy every 30 seconds.](decisions-archive.md#tech-stack)
- [A widget is a `WidgetDefinition` object whose render component never edits.](decisions-archive.md#widget-contract-phase-02)
- [The Segments block's figure is one pure component, shared by the editor, export and embed.](decisions-archive.md#render--edit-split-2026-09-27)
- [The time point pool is computed from the layers, never stored.](decisions-archive.md#schema-review-three-fields-cut-2026-10-31)
- [The energy contour, when built, uses control points with a 0–1 intensity and stored transitions.](decisions-archive.md#energy-contour-widget)
- [A sound-layers widget will name its rows from a shared list.](decisions-archive.md#sound-layers-come-from-a-shared-list-2026-10-01)
- [The playhead is the only thing that redraws every frame.](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27)
- [Merging into `main` is a release; an open tab keeps its version.](decisions-archive.md#releases-and-open-tabs-2026-10-02)
- [Tests run in Node unless a file needs a DOM; the audit runs weekly.](decisions-archive.md#faster-checks-tests-in-node-a-weekly-audit-2026-10-05)
- [Lint runs React's full hooks set; CI fails on a `TEMPORARY` marker.](decisions-archive.md#reacts-newer-checks-on-2026-10-16)
- [ESLint's tools need no minimatch override: since ESLint 10.15 and typescript-eslint 8.74 they ask for 11 themselves.](#lint-tools-use-a-patched-minimatch-2026-11-07)
- [The beta analyses one recording at a time; a Corpus Builder is planned for version 2, its backend still open.](decisions-archive.md#the-corpus-builder-is-planned-for-version-2-2026-10-31)
- [The Library may never be built.](decisions-archive.md#architecture-1)
- [Report-building across widgets waits for version 2.](decisions-archive.md#widgets)
- [Strata's public docs are written for analysts first.](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05)
- [Feedback goes to the contact form on devinchaloux.com, with no account; GitHub issues stay offered.](#feedback-without-an-account-2026-11-29)
- [Keys go through one router (`store/keyRouter.ts`); browser tests cover the main gestures; older log entries live in an archive.](#code-health-pass-2026-11-29)
- [`main` stays live; a release bumps the version with notes Help shows behind a dot; saved files from every format must keep opening; browser tests run in CI on app pull requests.](#release-hygiene-2026-11-29)
- [Streams is a preview: a Preview tag on its block and in Add widget, in the editor only, with a line in Help; Segments and Tempo are the release.](#streams-is-a-preview-2026-12-01)
- [The start screen has no play bar; an analysis whose audio file needs picking again says so above the diagram; Share says when to save first and that an audio file stays behind.](#fixes-from-a-first-analysis-2026-12-01)

---

## Find a decision

By area, in the order the entries were made:

**File format and schema:** [File Format](decisions-archive.md#file-format) · [Span Data Model](decisions-archive.md#span-data-model) · [File-Level Metadata](decisions-archive.md#file-level-metadata) · [Schema](decisions-archive.md#schema) · [Shared Time Point Pool](decisions-archive.md#shared-time-point-pool) · [Source References](decisions-archive.md#source-references) · [Schema Finalization (Phase 0.1)](decisions-archive.md#schema-finalization-phase-01) · [Schema Revision (Phase 0.1 — Session 2)](decisions-archive.md#schema-revision-phase-01--session-2) · [Schema Changes (Phase 2 prep, 2026-06-20)](decisions-archive.md#schema-changes-phase-2-prep-2026-06-20) · [Trust and Format Integrity, Round 1 (2026-09-27)](decisions-archive.md#trust-and-format-integrity-round-1-2026-09-27) · [File Format Integrity, Round 2 (2026-09-27)](decisions-archive.md#file-format-integrity-round-2-2026-09-27) · [Fill Patterns (2026-10-24)](decisions-archive.md#fill-patterns-2026-10-24) · [Schema Review: Three Fields Cut (2026-10-31)](decisions-archive.md#schema-review-three-fields-cut-2026-10-31) · [Public Docs for Analysts; American Spelling; "Live Performance" (2026-11-05)](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05) · [Strata's Version in Help (2026-11-23)](#stratas-version-in-help-2026-11-23) · [The Hypermeter Is Its Own Field (2026-11-26)](#the-hypermeter-is-its-own-field-2026-11-26) · [Files Named by Title and Artist (2026-11-28)](#files-named-by-title-and-artist-2026-11-28)

**Drawing and editing segments:** [Merge UX (Phase 0.5)](decisions-archive.md#merge-ux-phase-05) · [Hierarchical Enforcement](decisions-archive.md#hierarchical-enforcement) · [Form Diagram Editor — Interaction Model](decisions-archive.md#form-diagram-editor--interaction-model) · [Merge](decisions-archive.md#merge) · [Form Diagram Editor (Phase 0.4)](decisions-archive.md#form-diagram-editor-phase-04) · [Phase 2 Implementation (Form Diagram — Milestone A)](decisions-archive.md#phase-2-implementation-form-diagram--milestone-a) · [Merge Implementation (Phase 2.5)](decisions-archive.md#merge-implementation-phase-25) · [Form Diagram Shape Model — Adjoin Rework (2026-06-27)](decisions-archive.md#form-diagram-shape-model--adjoin-rework-2026-06-27) · [Label Collision Strategy (2026-06-27)](decisions-archive.md#label-collision-strategy-2026-06-27) · [Phase 2.5 Merge — Interaction Completion (2026-06-30)](decisions-archive.md#phase-25-merge--interaction-completion-2026-06-30) · [Elision Rendering & Boundary-First Shape Control (2026-07-25)](decisions-archive.md#elision-rendering--boundary-first-shape-control-2026-07-25) · [Keyboard Navigation of Spans (2026-09-27)](decisions-archive.md#keyboard-navigation-of-spans-2026-09-27) · [Space Plays, B Marks a Boundary (2026-10-01)](decisions-archive.md#space-plays-b-marks-a-boundary-2026-10-01) · [Paused Clicks Stay Paused; Open Caps Fill and Join; Issue Links (2026-10-01)](decisions-archive.md#paused-clicks-stay-paused-open-caps-fill-and-join-issue-links-2026-10-01) · [Quick Type (2026-10-01)](decisions-archive.md#quick-type-2026-10-01) · [Quick Entry (2026-10-02)](decisions-archive.md#quick-entry-2026-10-02) · [B in an Empty Stretch; Shift+B; Fit to the Grid (2026-10-02)](decisions-archive.md#b-in-an-empty-stretch-shiftb-fit-to-the-grid-2026-10-02) · [Hidden Labels Show on Hover and Selection (2026-10-02)](decisions-archive.md#hidden-labels-show-on-hover-and-selection-2026-10-02) · [Inside Text Keeps Clear of Rounded and Angled Ends (2026-10-02)](decisions-archive.md#inside-text-keeps-clear-of-rounded-and-angled-ends-2026-10-02) · [Quick Setup From the Tempo; a Plainer Grid Menu and Quick Pick (2026-10-24)](decisions-archive.md#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24) · [Typed Phrase Lengths; Quick Pick Fixes and Drawn Shapes (2026-10-24)](decisions-archive.md#typed-phrase-lengths-quick-pick-fixes-and-drawn-shapes-2026-10-24) · [Muted Fills; Same Label, Same Fill; Legible Text on Any Fill (2026-10-24)](decisions-archive.md#muted-fills-same-label-same-fill-legible-text-on-any-fill-2026-10-24) · [To End (2026-10-24)](decisions-archive.md#to-end-2026-10-24) · [Quick Pick Colours, and a Colour-Blind Safe Switch (2026-10-24)](decisions-archive.md#quick-pick-colours-and-a-colour-blind-safe-switch-2026-10-24) · [Fill Patterns (2026-10-24)](decisions-archive.md#fill-patterns-2026-10-24) · [Backspace No Longer Deletes Spans (2026-10-24)](decisions-archive.md#backspace-no-longer-deletes-spans-2026-10-24) · [Copy and Paste Between Spans (2026-10-24)](decisions-archive.md#copy-and-paste-between-spans-2026-10-24) · [Copy and Paste Several Spans (2026-10-24)](decisions-archive.md#copy-and-paste-several-spans-2026-10-24) · [Splitting a Parent (2026-10-31)](decisions-archive.md#splitting-a-parent-2026-10-31) · [The Track's End Shows; Quick Pick Closes; Filling a Letter Family (2026-11-05)](#the-tracks-end-shows-quick-pick-closes-filling-a-letter-family-2026-11-05) · [The Timeline Stops at the Track's End (2026-11-25)](#the-timeline-stops-at-the-tracks-end-2026-11-25)

**Layers:** [Phase 2 Implementation (Layer Management — 2.4 part 1)](decisions-archive.md#phase-2-implementation-layer-management--24-part-1) · [Phase 2 Implementation (Layer Management — 2.4 part 2)](decisions-archive.md#phase-2-implementation-layer-management--24-part-2) · [Color Picker & Layer Defaults (Phase 2.x, 2026-06-30)](decisions-archive.md#color-picker--layer-defaults-phase-2x-2026-06-30) · [Layer Text Size (2026-09-27)](decisions-archive.md#layer-text-size-2026-09-27) · [Levels, Not Layers, in the Interface (2026-10-01)](decisions-archive.md#levels-not-layers-in-the-interface-2026-10-01) · [Group Spans Into Another Layer (2026-10-24)](decisions-archive.md#group-spans-into-another-layer-2026-10-24) · [Schema Review: Three Fields Cut (2026-10-31)](decisions-archive.md#schema-review-three-fields-cut-2026-10-31) · [Choosing What Copy to Layer Takes (2026-10-31)](decisions-archive.md#choosing-what-copy-to-layer-takes-2026-10-31) · [Shared Moments Move Together (2026-11-26)](#shared-moments-move-together-2026-11-26) · [Lining Up Either Way (2026-11-29)](#lining-up-either-way-2026-11-29)

**Timeline and beat grid:** [Timeline](decisions-archive.md#timeline) · [Shared Timeline Axis (Phase 1.6)](decisions-archive.md#shared-timeline-axis-phase-16) · [Timeline Zoom & Scroll (Phase 2 polish)](decisions-archive.md#timeline-zoom--scroll-phase-2-polish) · [Beat Grid (2026-09-29)](decisions-archive.md#beat-grid-2026-09-29) · [Snapping Remembered as a Preference (2026-09-29)](decisions-archive.md#snapping-remembered-as-a-preference-2026-09-29) · [Getting Around the Timeline (2026-10-01)](decisions-archive.md#getting-around-the-timeline-2026-10-01) · [Beat Grid Input: Tap Along (2026-10-01)](decisions-archive.md#beat-grid-input-tap-along-2026-10-01) · [Tap-Along Refinements, Click to Seek, a Visible Pause (2026-10-01)](decisions-archive.md#tap-along-refinements-click-to-seek-a-visible-pause-2026-10-01) · [Click Track and Beat Matching (2026-10-24)](decisions-archive.md#click-track-and-beat-matching-2026-10-24) · [Numbering Hypermeter (2026-11-20)](#numbering-hypermeter-2026-11-20) · [The Bar Layer (2026-11-25)](#the-bar-layer-2026-11-25) · [Bars From Phrases, Phrases From Bars (2026-11-25)](#bars-from-phrases-phrases-from-bars-2026-11-25) · [The Tempo Lane (2026-11-25)](#the-tempo-lane-2026-11-25) · [Tempo Becomes Its Own Widget (2026-11-25)](#tempo-becomes-its-own-widget-2026-11-25) · [Normalize (2026-11-25)](#normalize-2026-11-25) · [The Tempo Widget, Settled (2026-11-25)](#the-tempo-widget-settled-2026-11-25) · [Widgets as Blocks (2026-11-25)](#widgets-as-blocks-2026-11-25) · [Segments, Not Form Diagram (2026-11-25)](#segments-not-form-diagram-2026-11-25) · [The Beat Grid From the Bars (2026-11-25)](#the-beat-grid-from-the-bars-2026-11-25) · [The Bars Menu Waits for the Bar Layer (2026-11-26)](#the-bars-menu-waits-for-the-bar-layer-2026-11-26) · [The Hypermeter Is Its Own Field (2026-11-26)](#the-hypermeter-is-its-own-field-2026-11-26) · [Tempo Gets a Tool Row (2026-11-26)](#tempo-gets-a-tool-row-2026-11-26) · [A Strip Under the Layer (2026-11-26)](#a-strip-under-the-layer-2026-11-26) · [Steady Between Ramps (2026-11-26)](#steady-between-ramps-2026-11-26) · [Normalize Reads in BPM (2026-11-30)](#normalize-reads-in-bpm-2026-11-30) · [Tempo-Map Corners on Another Layer (2026-11-30)](#tempo-map-corners-on-another-layer-2026-11-30) · [One Corner Choice for Every Tempo Map (2026-11-30)](#one-corner-choice-for-every-tempo-map-2026-11-30) · [The Tempo Map (2026-11-26)](#the-tempo-map-2026-11-26) · [Re-Tapping Boundaries (2026-11-26)](#re-tapping-boundaries-2026-11-26) · [The Texture Widget Is Called Streams (2026-11-28)](#the-texture-widget-is-called-streams-2026-11-28) · [Streams, Designed (2026-11-29)](#streams-designed-2026-11-29) · [Streams, Built (2026-11-29)](#streams-built-2026-11-29) · [The Widget You're Editing (2026-11-29)](#the-widget-youre-editing-2026-11-29) · [Attached Stream Ends Follow (2026-11-29)](#attached-stream-ends-follow-2026-11-29) · [UI Pass After Streams (2026-11-29)](#ui-pass-after-streams-2026-11-29) · [A Warning Before Removing Analysis (2026-11-29)](#a-warning-before-removing-analysis-2026-11-29) · [Streams: Moving, Retyping and Reordering (2026-11-29)](#streams-moving-retyping-and-reordering-2026-11-29) · [Streams From the Sections (2026-11-29)](#streams-from-the-sections-2026-11-29) · [Streams UI Pass (2026-11-30)](#streams-ui-pass-2026-11-30) · [Streams: Snapping, the Grid, and Splitting Where You Click (2026-11-30)](#streams-snapping-the-grid-and-splitting-where-you-click-2026-11-30) · [Streams Are Made of Sections (2026-11-30)](#streams-are-made-of-sections-2026-11-30) · [Streams Start as a Grid (2026-11-30)](#streams-start-as-a-grid-2026-11-30) · [Normalize Holds Chosen Lines (2026-11-29)](#normalize-holds-chosen-lines-2026-11-29)

**Point markers:** [Point Markers](decisions-archive.md#point-markers) · [Point Markers — Implementation (2026-07-03)](decisions-archive.md#point-markers--implementation-2026-07-03) · [Point Markers — Redesign (2026-07-04)](decisions-archive.md#point-markers--redesign-2026-07-04) · [Marker Band, Absent Events, and the Diagram Control Bar (2026-07-24, cont.)](decisions-archive.md#marker-band-absent-events-and-the-diagram-control-bar-2026-07-24-cont)

**Vocabulary and types:** [Vocabulary](decisions-archive.md#vocabulary) · [UI Copy Pass & Point Marker Vocabulary (2026-07-24)](decisions-archive.md#ui-copy-pass--point-marker-vocabulary-2026-07-24) · [Vocabulary Libraries (2026-10-01)](decisions-archive.md#vocabulary-libraries-2026-10-01) · [A Span's Label Follows Its Type (2026-10-01)](decisions-archive.md#a-spans-label-follows-its-type-2026-10-01) · [Vocabulary Packs (2026-10-01)](decisions-archive.md#vocabulary-packs-2026-10-01) · [The Libraries Dialog (2026-10-01)](decisions-archive.md#the-libraries-dialog-2026-10-01) · [The Type Picker Follows the Layer (2026-10-01)](decisions-archive.md#the-type-picker-follows-the-layer-2026-10-01) · [Sound Layers Come From a Shared List (2026-10-01)](decisions-archive.md#sound-layers-come-from-a-shared-list-2026-10-01) · [A Smaller First Vocabulary (2026-11-28)](#a-smaller-first-vocabulary-2026-11-28) · [A Definition for Your Own Types (2026-11-28)](#a-definition-for-your-own-types-2026-11-28) · [Renaming Your Own Stream Terms (2026-11-29)](#renaming-your-own-stream-terms-2026-11-29)

**Commentary and lyrics:** [Written Analysis Widget (2026-09-27)](decisions-archive.md#written-analysis-widget-2026-09-27) · [Commentary Links to Point Markers (2026-09-27)](decisions-archive.md#commentary-links-to-point-markers-2026-09-27) · [Commentary on a Stretch of Time (2026-09-27)](decisions-archive.md#commentary-on-a-stretch-of-time-2026-09-27) · [Hiding Commentary (2026-09-27)](decisions-archive.md#hiding-commentary-2026-09-27) · [The Commentary Stack (2026-10-01)](decisions-archive.md#the-commentary-stack-2026-10-01) · [Lyrics Stay in the File; Shared Views Leave Them Out by Default (2026-10-01)](decisions-archive.md#lyrics-stay-in-the-file-shared-views-leave-them-out-by-default-2026-10-01) · [Shared Links Treat Lyrics Like Any Other View (2026-10-03)](decisions-archive.md#shared-links-treat-lyrics-like-any-other-view-2026-10-03) · [Lyrics Show in the Editor (2026-10-24)](decisions-archive.md#lyrics-show-in-the-editor-2026-10-24) · [Fixes From a Real Analysis: Stray Type List, Bar Over the Inspector, Untitled Spans (2026-10-24)](decisions-archive.md#fixes-from-a-real-analysis-stray-type-list-bar-over-the-inspector-untitled-spans-2026-10-24) · [Commentary in Markdown, Edited in Place (2026-10-24)](decisions-archive.md#commentary-in-markdown-edited-in-place-2026-10-24) · [One Commentary Editor (2026-11-05)](#one-commentary-editor-2026-11-05)

**The player and the source:** [Player Chrome (Phase 0.3)](decisions-archive.md#player-chrome-phase-03) · [Source Linking (2026-07-02)](decisions-archive.md#source-linking-2026-07-02) · [Video Curtain Covers Every Dialog (2026-09-27)](decisions-archive.md#video-curtain-covers-every-dialog-2026-09-27) · [Dialogs Stay Clear of the Player (2026-09-27)](decisions-archive.md#dialogs-stay-clear-of-the-player-2026-09-27) · [Video Below the Fold (2026-09-27)](decisions-archive.md#video-below-the-fold-2026-09-27) · [Menus Keep Clear of the Player (2026-10-02)](decisions-archive.md#menus-keep-clear-of-the-player-2026-10-02) · [Dialogs Sit Near the Middle (2026-11-30)](#dialogs-sit-near-the-middle-2026-11-30) · [Click Track and Beat Matching (2026-10-24)](decisions-archive.md#click-track-and-beat-matching-2026-10-24) · [Moving Marks Earlier: One Layer, or From a Moment (2026-12-17)](#moving-marks-earlier-one-layer-or-from-a-moment-2026-12-17)

**Reading, sharing, embedding and export:** [Sharing](decisions-archive.md#sharing) · [Embeddable Viewer](decisions-archive.md#embeddable-viewer) · [Export (2026-09-27)](decisions-archive.md#export-2026-09-27) · [The Reading View (2026-10-01)](decisions-archive.md#the-reading-view-2026-10-01) · [Sharing by Link (2026-10-01)](decisions-archive.md#sharing-by-link-2026-10-01) · [Export: Choose Layers, Cut Spans at the Range (2026-10-02)](decisions-archive.md#export-choose-layers-cut-spans-at-the-range-2026-10-02) · [Share From the Toolbar; Dropbox and OneDrive Links (2026-10-02)](decisions-archive.md#share-from-the-toolbar-dropbox-and-onedrive-links-2026-10-02) · [Example Analyses (2026-10-02)](decisions-archive.md#example-analyses-2026-10-02) · [Embedding an Analysis (2026-10-03)](decisions-archive.md#embedding-an-analysis-2026-10-03) · [Starting an Analysis from a Link (2026-10-03)](decisions-archive.md#starting-an-analysis-from-a-link-2026-10-03) · [Embed Zoom (2026-11-06)](#embed-zoom-2026-11-06) · [Embed Layout on Wide Screens (2026-11-06)](#embed-layout-on-wide-screens-2026-11-06) · [Layer Names Sized to Fit (2026-11-06)](#layer-names-sized-to-fit-2026-11-06) · [Save as PDF Through the Print Dialog (2026-11-23)](#save-as-pdf-through-the-print-dialog-2026-11-23) · [Commentary in the PDF (2026-11-23)](#commentary-in-the-pdf-2026-11-23) · [Read and Play on a Phone (2026-11-23)](#read-and-play-on-a-phone-2026-11-23) · [Following the Playhead (2026-11-23)](#following-the-playhead-2026-11-23) · [Hiding Layers in the Reading View (2026-11-23)](#hiding-layers-in-the-reading-view-2026-11-23) · [The Toolbar Folds When Narrow (2026-11-23)](#the-toolbar-folds-when-narrow-2026-11-23) · [Link-Only Through the Beta (2026-11-23)](#link-only-through-the-beta-2026-11-23) · [Google Drive Links Through a Drive-Only Proxy (2026-11-28)](#google-drive-links-through-a-drive-only-proxy-2026-11-28) · [Reading View Has a View Menu (2026-11-26)](#reading-view-has-a-view-menu-2026-11-26) · [Saving Back to the Page That Opened Strata (2026-11-27)](#saving-back-to-the-page-that-opened-strata-2026-11-27) · [Several Widgets in One Figure (2026-11-28)](#several-widgets-in-one-figure-2026-11-28) · [Opening to Save Back Starts Editing (2026-11-29)](#opening-to-save-back-starts-editing-2026-11-29) · [A Phone Turned Sideways (2026-12-30)](#a-phone-turned-sideways-2026-12-30)

**The app shell, help and wording:** [Visual Design (Phase 0.7, 2026-06-20)](decisions-archive.md#visual-design-phase-07-2026-06-20) · [App Shell & Inspector (2026-06-27)](decisions-archive.md#app-shell--inspector-2026-06-27) · [Global Settings & Toolbar Cleanup (2026-06-30)](decisions-archive.md#global-settings--toolbar-cleanup-2026-06-30) · [Help and Beta Notice (2026-09-27)](decisions-archive.md#help-and-beta-notice-2026-09-27) · [Symbol Palette for Free-Text Fields (2026-09-27)](decisions-archive.md#symbol-palette-for-free-text-fields-2026-09-27) · [UI Copy Pass, Batch 3 (2026-09-27)](decisions-archive.md#ui-copy-pass-batch-3-2026-09-27) · [UI Review Fixes and Tighter Chrome (2026-09-27)](decisions-archive.md#ui-review-fixes-and-tighter-chrome-2026-09-27) · [The Span Inspector: a Header and Three Tabs (2026-10-01)](decisions-archive.md#the-span-inspector-a-header-and-three-tabs-2026-10-01) · [Inspector Tabs That Stand Out; Confidence Explained (2026-10-02)](decisions-archive.md#inspector-tabs-that-stand-out-confidence-explained-2026-10-02) · [How the App's Text Reads (2026-10-03)](decisions-archive.md#how-the-apps-text-reads-2026-10-03) · [Copy Pass, Second Round (2026-10-03)](decisions-archive.md#copy-pass-second-round-2026-10-03) · [A Shorter New Analysis Dialog; Darker Interface Greys (2026-10-24)](decisions-archive.md#a-shorter-new-analysis-dialog-darker-interface-greys-2026-10-24) · [People Do Things in Strata's Text (2026-11-05)](#people-do-things-in-stratas-text-2026-11-05) · [The Inspector as Sections; Zoom in the Reading View (2026-11-05)](#the-inspector-as-sections-zoom-in-the-reading-view-2026-11-05) · [Quick Pick Types on Typed Spans; Timing With Boundaries; Commentary Links (2026-11-05)](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05) · [Public Docs for Analysts; American Spelling; "Live Performance" (2026-11-05)](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05) · [Where Controls Live (2026-11-26)](#where-controls-live-2026-11-26) · [The Controls Rebuilt (2026-11-26)](#the-controls-rebuilt-2026-11-26) · [Menus Are Names (2026-11-26)](#menus-are-names-2026-11-26) · [The App Bar (2026-11-26)](#the-app-bar-2026-11-26) · [First-Run Text (2026-11-26)](#first-run-text-2026-11-26) · [Merge, Split and Delete Confirm With a Toast (2026-11-26)](#merge-split-and-delete-confirm-with-a-toast-2026-11-26) · [Showing and Hiding the Grid (2026-11-26)](#showing-and-hiding-the-grid-2026-11-26) · [The Bars Menu Waits for the Bar Layer (2026-11-26)](#the-bars-menu-waits-for-the-bar-layer-2026-11-26) · [Tempo Gets a Tool Row (2026-11-26)](#tempo-gets-a-tool-row-2026-11-26) · [UI Review: the Layer Menu Folds, Quick Pick Counts Bars (2026-11-26)](#ui-review-the-layer-menu-folds-quick-pick-counts-bars-2026-11-26) · [Help Is a Page (2026-11-26)](#help-is-a-page-2026-11-26) · [Menus Keep Still (2026-11-30)](#menus-keep-still-2026-11-30) · [One Ink and IBM Plex (2026-12-25)](#one-ink-and-ibm-plex-2026-12-25) · [A Measuring Ruler, Bracket Icons and a Flush Bar (2026-12-26)](#a-measuring-ruler-bracket-icons-and-a-flush-bar-2026-12-26) · [Flat Tools and Square Corners (2026-12-26)](#flat-tools-and-square-corners-2026-12-26) · [Round Buttons, and What Sticks (2026-12-26)](#round-buttons-and-what-sticks-2026-12-26) · [Tools in the Name Bar (2026-12-26)](#tools-in-the-name-bar-2026-12-26) · [Paint, Select, Erase (2026-12-26)](#paint-select-erase-2026-12-26) · [Drag Selects, Then You Act (2026-12-26)](#drag-selects-then-you-act-2026-12-26) · [Ramps Go Up or Down (2026-12-26)](#ramps-go-up-or-down-2026-12-26) · [Streams Stand on a Floor (2026-12-26)](#streams-stand-on-a-floor-2026-12-26) · [Plain Words in the Bar (2026-12-26)](#plain-words-in-the-bar-2026-12-26) · [Add, Change, View (2026-12-26)](#add-change-view-2026-12-26) · [Streams Is a Chart You Fill In (2026-12-29)](#streams-is-a-chart-you-fill-in-2026-12-29) · [Tools Reach Across Widgets (2026-12-29)](#tools-reach-across-widgets-2026-12-29)

**Architecture, scope and process:** [Architecture](decisions-archive.md#architecture) · [Widgets](decisions-archive.md#widgets) · [Architecture](decisions-archive.md#architecture-1) · [Launch](decisions-archive.md#launch) · [Corpus Builder](decisions-archive.md#corpus-builder) · [v1 Feature Scope (Phase 0.6)](decisions-archive.md#v1-feature-scope-phase-06) · [Energy Contour Widget](decisions-archive.md#energy-contour-widget) · [EDM as Origin — Product Claim Reframe](decisions-archive.md#edm-as-origin--product-claim-reframe) · [Tech Stack](decisions-archive.md#tech-stack) · [v1 Scope](decisions-archive.md#v1-scope) · [Widget Contract (Phase 0.2)](decisions-archive.md#widget-contract-phase-02) · [Correctness Pass (post-Phase 2 polish)](decisions-archive.md#correctness-pass-post-phase-2-polish) · [Improvement Backlog Batch 1 (2026-07-03)](decisions-archive.md#improvement-backlog-batch-1-2026-07-03) · [Improvement Backlog Batch 2 (2026-07-03)](decisions-archive.md#improvement-backlog-batch-2-2026-07-03) · [Render / Edit Split (2026-09-27)](decisions-archive.md#render--edit-split-2026-09-27) · [Large-Analysis Performance (2026-09-27)](decisions-archive.md#large-analysis-performance-2026-09-27) · [Safari and Firefox Read-Through (2026-09-27)](decisions-archive.md#safari-and-firefox-read-through-2026-09-27) · [Beta Launch Pass (2026-10-01)](decisions-archive.md#beta-launch-pass-2026-10-01) · [Releases and Open Tabs (2026-10-02)](decisions-archive.md#releases-and-open-tabs-2026-10-02) · [Faster Checks: Tests in Node, a Weekly Audit (2026-10-05)](decisions-archive.md#faster-checks-tests-in-node-a-weekly-audit-2026-10-05) · [Development Tools Upgraded (2026-10-07)](decisions-archive.md#development-tools-upgraded-2026-10-07) · [No Corpus Builder: Strata Stays a One-File Tool (2026-10-16)](decisions-archive.md#no-corpus-builder-strata-stays-a-one-file-tool-2026-10-16) · [React's Newer Checks On (2026-10-16)](decisions-archive.md#reacts-newer-checks-on-2026-10-16) · [The Corpus Builder Is Planned for Version 2 (2026-10-31)](decisions-archive.md#the-corpus-builder-is-planned-for-version-2-2026-10-31) · [Lint Tools Use a Patched minimatch (2026-11-07)](#lint-tools-use-a-patched-minimatch-2026-11-07) · [Code Health Pass (2026-11-29)](#code-health-pass-2026-11-29) · [Feedback Without an Account (2026-11-29)](#feedback-without-an-account-2026-11-29) · [Release Hygiene (2026-11-29)](#release-hygiene-2026-11-29) · [Streams Is a Preview (2026-12-01)](#streams-is-a-preview-2026-12-01) · [Fixes From a First Analysis (2026-12-01)](#fixes-from-a-first-analysis-2026-12-01) · [Four Default Calls (2026-12-02)](#four-default-calls-2026-12-02)

---

## Embed Zoom (2026-11-06)

**Decision.** An embed shows the same zoom controls as the reading view (zoom
out, zoom in, Fit and 100%), and an embed of a whole track opens at the 100%
scale on every width, scrolling and following the playhead. An embed with a
focus still opens zoomed to that span.
**Rationale.** Fitted to a page's column, a whole track leaves each span too
narrow for its label, so a reader sees colored bars and no names. In the
maintainer's words, "because it's 'to fit' you can't see any of the labels."
The 100% scale keeps labels readable, as it already did on narrow screens.
The controls let a reader fit the whole track when they want its shape, which
an embed had no way to do before. "Embedding an Analysis" had left the view to
the host page; the host still sets the focus, and the reader now sets the zoom.

## Embed Layout on Wide Screens (2026-11-06)

**Decision.** On a screen 640px wide or more, an embed shows a 320×200 video
beside the diagram, with the play bar across the full width under both. The
layer names fold to the narrow rail at every width, as they already did on
phones; a name shows when the reader points at its row.
**Rationale.** The wide layout gave the video a third of the width and ran it
down beside the play bar, which left an empty block under the video, while
the layer names took 176px of their own. The diagram, which is what a reader
opens an embed for, got what was left. The phone layout already worked well;
this brings its priorities to wider screens while keeping the video beside the
diagram, so an embed stays short. 200px is the smallest height YouTube allows
for its player.

*Updated 2026-11-06, later the same day:* the names stay shown on wide
screens after all. On the rail they were hard to find ("Strata's embed doesn't
show the name of the layers"). The embed now opens with them shown at 640px
and wider, folded on narrower screens, and a button at the left of the zoom
bar shows or hides them, in the embed and in the reading view.

## Layer Names Sized to Fit (2026-11-06)

**Decision.** The layer-name column beside the form diagram is as wide as its
longest visible name needs, in the editor, the reading view and the embed. In
the editor it also leaves room for each row's grip, hide and settings
buttons. It stays between 64 and 220px while reading and 112 and 260px while
editing, and the collapsed rail is unchanged. The rule is in
`src/lib/layerHeader.ts`.
**Rationale.** The column was a fixed 176px, wide enough for "Large-scale
form" but mostly empty for names like "Phrases", and that width came out of
the diagram. In the maintainer's words, "There's a lot of white space."
Measuring the names gives the room back to the spans. The bounds keep a
column of short names readable and stop one long name from taking over.

## People Do Things in Strata's Text (2026-11-05)

**Decision.** In the README, the docs, and the app's own text, a person does
what happens, usually "you". This extends "How the App's Text Reads".
- **A person is the subject.** "Search for `verse` to find both", not "a
  search for `verse` finds both"; "see the Roadmap for what's planned", not
  "the Roadmap has what's planned". Strata is the subject only when it really
  acts on its own ("Strata upgrades older files when you open them").
- **Active voice**, not "each analysis is saved as one file".
- **No closing aphorisms.** A paragraph ends on information, not on a
  quotable line.
- **No slogan labels.** A bold lead-in names something the reader does
  ("Number the bars."), never a claim ("Times are exact.").
- **No contrast taglines** ("Other tools do X. Strata does Y."). Say plainly
  what Strata does and who it is for.
- **No tacked-on "and" clauses.** When a sentence keeps going with ", and …"
  after its point is made, end it and start a new sentence.
- **The Oxford comma, always:** "share, cite, and compare".
- **Clear beats short.** A sentence with a person in it is worth the extra
  words.
**Why.** Devin, reviewing the README: the text should be clear and direct. It
should give the reader agency and read "more humanistic", even when it is
longer. Sentences where a feature or a search does the acting read as
marketing copy. So do lines written to be quoted, and sentences that run on
with one more "and". Analysts discount text that reads that way.

---

## Public Docs for Analysts; American Spelling; "Live Performance" (2026-11-05)

**Decision.** Strata's public docs are rewritten for analysts first and
contributors second.
- **How Strata describes itself.** Strata is a tool for marking points and
  spans of time in a recording and saving them as structured, queryable data.
  Widgets are the ways you see and work with those points and spans. The form
  diagram is the first widget and the best place to start, not the whole
  tool. The README leads with what the data lets you do across a corpus.
- **Where things live.** The README says what Strata is and how to start.
  `docs/getting-started.md` walks through a first analysis. `docs/faq.md`
  answers analysts' questions. `docs/roadmap.md` holds the phases.
  `docs/developers.md` covers running Strata, contributing, and opening it from
  another page. `docs/json-structure.md` shows the JSON shape and the reasons
  behind it.
- **The file guide replaces the schema reference.**
  `schema/strata-schema-reference.md` keeps its path, because the types and the
  widget specs point to it. It now explains each part of the file in analysts'
  terms and names the field in the file beside it. The contributor detail
  (vocabulary terms, packs, commentary anchors) stays in it.
- **American spelling** in the app's text and in these docs: color, analyze,
  behavior. Identifiers stay as they are (the copy option `'colours'`, for
  example), so saved preferences and files keep working.
- **`context: "performance"` means a live performance.** The description no
  longer says "of a composed work", because a live performance of any music
  belongs there. The values stay `recording` and `performance`, so no file
  changes.
**Why.** Most of Strata's readers are music analysts who will never open the
code. They need to know what it is, how to start, and what their file
says, in their own terms. The positioning follows Devin's framing: what sets
Strata apart is that each analysis is data you can query across many
recordings. On context, Devin approved dropping "of a composed work": the
distinction the field records is studio against live.

---

## The Track's End Shows; Quick Pick Closes; Filling a Letter Family (2026-11-05)

**Decision.** The timeline keeps a 24px margin after the end of the track.
Fit leaves it on the right, and the ruler and canvas past the end are shaded,
with a line at the end.
**Why.** Devin, on a finished analysis: the drawing ran past the end of the
track. At Fit the end of the track sat on the diagram's right edge. Each
layer's last span had an open end, which draws no closing line, so the
brackets looked as if they ran on. With the end shown, an open end visibly
stops at the track's end.

**Decision.** Choosing an option in the Quick pick menu closes the menu.
**Why.** Devin: the menu stayed open after a choice, and the only way to close
it was a click outside, which on the diagram also cleared the selection.

**Decision.** A form letter's family is the letter, primes aside: A, A′, and
A″. With a lettered selection, Quick pick's Fills row first offers **Every A,
A′ (N)**, which selects the whole family in the layer. The next fill then
colors them all in one step. The Inspector's same-fill button ("Use this fill
on all N spans") now reaches the family for a lettered span, and stays
same-label for any other.
**Why.** Devin asked for one fill to reach A and every A′. Selecting the family
first, rather than filling it automatically, keeps a single A free to take
its own color. The family is read from a letter type, or else from the label.

---

## The Inspector as Sections; Zoom in the Reading View (2026-11-05)

**Decision.** The span Inspector scrolls as one column. The label and type
sit at the top. Below them are four sections you open and close on their own:
**Timing** (times, length in bars, links to other levels), **Describe**,
**Shape & color**, and **More**. Each header is a tinted bar that stays
pinned while you scroll through its section. A closed section shows a short
summary: the times and bars, what's written, or the fill. Strata remembers
in your browser which sections you keep open; Timing and Describe start open. Copy and
Paste join the actions at the foot, which stay in reach. More… in Quick pick
opens Shape & color and scrolls to it. Double-click a header to open that
section alone: Strata closes the others and scrolls back to the top, so the
section sits right under the type. The label and type keep their box sizes
with less space around them. This replaces the header and three tabs of
2026-10-01.
**Why.** Devin: on a smaller screen the tabs' contents scrolled in the bottom
third of the panel, under a fixed header that took the rest. One column puts
all the height to use. He found the tabs easier to tell apart than the
earlier plain headings, so the section headers keep that weight.
Devin also asked about dragging sections into a new order, so the one you're
working on comes first. Double-click covers that in one gesture. Dragging in
a narrow panel with pinned headers is fiddly, and it would be a second way to
arrange the same panel.

**Decision.** The reading view shows the diagram's zoom controls (−, +, Fit,
and 100%) in a slim bar above the layers. An embed still has none: the page
that embeds it sets its view.
**Why.** Devin: a reader needs to look closely at a passage and then see the
whole track again.

**Decision.** Explanations leave the panels they crowded. The Inspector's
Length hint, the Quick pick option descriptions, and the Metronome's and Grid's
descriptions become tooltips. Quick pick's explanation and the Metronome's
how-to (matching the grid by ear, setting the exact tempo) move to Help (?),
under Describe and Grid. A popover keeps a line only when you can't act
without it, such as "No grid yet".
**Why.** Devin: some recent additions were too wordy. Instructions that matter
belong in the help menu, not in the way of the controls.

---

## Quick Pick Types on Typed Spans; Timing With Boundaries; Commentary Links (2026-11-05)

**Decision.** Quick pick's Types row shows for typed spans too, with the
current type marked. Its buttons are named by the type's name, with the
definition on hover.
**Why.** Devin found Types broken. The row hid once every selected span had a
type, so on a finished analysis it never appeared, and changing A to A′ meant
opening the Inspector.

**Decision.** The Inspector's Timing section lays each end out as a row, Start
and End, with its time and its boundary type (Clean, Gradual, or Elided). A
Lasts row follows with the duration, the bars, and To end. Boundary types move
here from More.
**Why.** Devin found Timing sparse. A boundary type is a claim about what
happens at one of those times, so it belongs beside the time.

**Decision.** A bare `[[slug]]` link in commentary shows the span's or
marker's label, not the slug. The commentary editor's link picker inserts
`[[slug|Label]]` with the label selected, so you can type your own words over
it. The Inspector's Commentary box gains **Open in the commentary editor**,
which opens that span's commentary above the diagram with the toolbar.
**Why.** Devin: links showed lowercase slugs, and he needs to name them
himself. The `[[slug|text]]` form already existed but nothing in the editor
offered it.

**Decision.** The layer menu keeps each setting to one line, with what it does
on hover: Thin bars (key areas), B fills gaps, and Fit to grid.
**Why.** Devin: the menu's language needed tightening, with tooltips in place
of explanations.

---

## One Commentary Editor (2026-11-05)

**Decision.** You write commentary in one place: the editor above the
diagram. The Inspector shows a span's commentary as a short preview with
**Write commentary** or **Edit in the commentary editor**, which opens it
there. With several spans selected, the Inspector offers the same for the
stretch they cover. The panel then shows an editor for that stretch at the
top, and the stretch's commentary is made on the first keystroke.
**Why.** Devin chose the widget as the only editor. It has the toolbar and the
link picker, and two editors for the same text was one too many. Before, the
Inspector's box was a second, plainer editor, so writers missed the
formatting and the links.

**Decision.** Switching to or from the reading view closes any open
commentary editor, and the reading view never holds the commentary at one
moment.
**Why.** Devin: commentary stopped following playback in the reading view.
An editor left open (easy now that the Inspector opens one) held the stack at
the moment editing began, and switching views didn't close it.

## Lint Tools Use a Patched minimatch (2026-11-07)

**Decision.** `package.json` overrides the version of minimatch that ESLint,
its config loader and typescript-eslint use, to 11.0.5. Nothing else in the
project gets it.
**Why.** minimatch 10 has a denial-of-service advisory that is fixed only in
11.0.1, and the newest ESLint (10.14) and typescript-eslint (8.72) still ask
for 10. Lint covers the same 159 files with the override, and the suite
passes. Remove the override once ESLint's own dependency range reaches 11.
**Update (2026-11-25).** The override is gone. ESLint 10.15 and
typescript-eslint 8.74 ask for minimatch 11 themselves, so `package.json`
takes those versions and has no `overrides` block. Lint covers the same 170
files, and `npm audit` reports nothing.


---

## No Ellipsis on Buttons and Menu Items (2026-11-13)

**Decision.** A button or menu item reads "Copy to layer", not "Copy to
layer…". An ellipsis stays only where text is unfinished on purpose: a
loading state ("Loading…") or a placeholder ("Find a span or marker…").
Help text that names a control uses its label as written.
**Why.** Devin, reviewing the app's text: the ellipsis adds nothing a
reader acts on. The November text review applied this, together with the
rules in "People Do Things in Strata's Text", across the editor.

## Numbering Hypermeter (2026-11-20)

*From the maintainer, after annotating real tracks: "I want to be able to put
1, 2, 3, 4 quickly to show hypermeter, but there are cases where there's
elision, so it needs to be quickly put in chunks."*

**Decision.** A layer's settings offer **Number bars**: on an empty layer it
makes one span per bar of the beat grid, labelled 1, 2, 3, 4, 1 … in groups
of a size the analyst sets (4 by default). With bars selected on one layer,
the Inspector's **Number from 1** recounts just them, so a three- or six-bar
phrase among fours is one action. On a single bar whose label is a count,
**Elide** relabels it with the count it would have had and the 1 it becomes
("4=1"), and the bars after it count on from 2 until a bar whose label isn't
a count. Each is one undo step. The counts are ordinary labels: the format
doesn't change, and the analyst can type over any of them.
**Rejected.** *A time-range selection to number:* Strata selects spans, not
stretches of time, and a run of selected bars says the same thing. *Numbering
over existing spans:* Number bars never writes over a layer's spans; recounting
is what Number from 1 is for.
**Why.** Numbering bars by hand, one label at a time, is slow, and the count
restarts wherever the phrase does. An elided bar is the common exception, so it
gets one action. How a hypermetric reinterpretation should be written is still
an open question; an elision often suggests one, but they are not the same
mark, so Elide doesn't claim to write it.
`numberBars`, `renumberSpans` and `elideSpan` in the store; `lib/hypermeter.ts`.

---

## Strata's Version in Help (2026-11-23)

*From the maintainer: "We should probably add versioning into Strata."*

**Decision.** Help shows which build is running, "Strata 0.1.0 (b88f438)":
the package version and the short commit the build came from
(`src/lib/version.ts`; the commit is set at build time in `vite.config.ts`,
from Vercel's own variable when there is one). Every merge into `main` still
goes live ("Releases and Open Tabs"), but the version is raised only for a
release the maintainer names, such as the beta; the commit tells apart the
builds in between. The report form's field is "Strata version" again,
filled in when a report starts from the app.
**Rejected.** *The build date:* it says when, not what. *The commit alone:*
files already record the package version, so the two should read alike.
**Why.** Files have recorded the version that wrote them since September,
but the app showed its own nowhere, so the report form asked for a date. The
commit tells two builds of the same release apart.

---

## Save as PDF Through the Print Dialog (2026-11-23)

*From the maintainer's approval of a PDF export with no library.*

**Decision.** The Export dialog's PDF button puts the exported SVG alone on a
print page, in a hidden frame, and opens the browser's print dialog, where you
choose Save as PDF (`src/lib/printFigure.ts`). The page is landscape unless the
figure is taller than it is wide. The figure fills the page width, keeps its
own colors and loads Inter, as the app does. The suggested file name is the
figure's, as for the SVG and PNG.
**Rejected.** *jsPDF with svg2pdf.js:* one click and still vector, but about
350 KB and a dependency, for a step the print dialog already does. It stays
the fallback if analysts find the dialog clumsy; nothing here blocks it.
*pdf-lib with the PNG:* it can't draw SVG ("Export", 2026-09-27), so the
figure would lose its vector quality.
**Why.** A PDF from the print dialog is vector, needs no new code to draw, and
adds nothing to the bundle.

**Decision.** `docs/vision.md` §3 is reconciled with format 2: its tables list
the schema's fields, `confidence` is gone, and custom types and pack import
read as v1, as Phase 0.6 made them. The schema stays the source of truth.
**Why.** The vision is the first thing many analysts read, and its stale table
was the first wrong thing they'd meet.

---

## Commentary in the PDF (2026-11-23)

*From the maintainer: "yes to commentary in the PDF."*

**Decision.** The Export dialog has a "Commentary in the PDF" checkbox,
shown when the analysis has commentary and off by default. Ticked, the PDF
holds the figure first, then each piece of commentary in time order, headed
with its span and times, as in the HTML export. Only commentary whose time
overlaps the export's range goes in, so a PDF of the Exposition carries the
Exposition's commentary. A link to commentary outside the range reads as
the span's name. The SVG and
PNG are unchanged: they are figures, and the commentary keeps its own HTML
and Markdown exports.
**Amends.** `docs/vision.md` §7.6 deferred figure and text in one document
to v2. This is that document for the one case analysts asked for, the form
diagram and its commentary; exporting several widgets together is still v2.
**Rejected.** *Commentary always in the PDF:* a figure for a slide or a
paper shouldn't grow a page of prose unasked. *The whole commentary whatever
the range:* the range is how you choose what the export is about.
**Why.** A handout is the figure and what you have to say about it. Before
this, it took two exports and a third tool to put them together.

---

## Read and Play on a Phone (2026-11-23)

*From the maintainer: read and play now, editing later.*

**Decision.** Narrower than 640px, the width at which the embed already
stacks, Strata reads and plays but doesn't edit (`src/hooks/usePhone.ts`).
The reading view stacks in exactly one screen: the video at full width on
top, then what's playing and its commentary, then the diagram just above the
play bar. What's playing takes the room that's left and scrolls inside it, so
the diagram stays put as the readout grows and shrinks with the playhead. The
screen is shared by bands, each scrolling inside its share and never growing
the page: what's playing takes the room that's left, and the diagram's layer
stack stops at a third of the screen (`PHONE_STACK_MAX`) and scrolls up and
down past it while the ruler stays put. A widget added later takes a band of
its own the same way. A double tap on a span or marker plays from it, as a
double-click does with a mouse (`src/lib/doubleTap.ts`): phones don't reliably
turn two taps into a double-click. The layer names fold to the rail, the
diagram opens at 100% and scrolls, and a finger drags it sideways, all as in
the embed (`src/hooks/useTouchPan.ts`, now shared by both). The header
wraps: the piece and Share on one row, the Show chips on the next, scrolling
sideways. There is no Edit and no editing toolbar; an analysis opened for
editing shows a note, "Editing needs a wider screen", with a button to read
and play it instead.
**Leaves open.** "Form Diagram Editor (Phase 0.4)" planned the Inspector as a
bottom sheet on narrow screens. That stays a plan: it waits for touch
editing, which is later work.
**Rejected.** *Editing on a phone now:* dragging boundaries and box-selecting
by touch, and the Inspector as a bottom sheet, are a much larger job, and
analysts write at a desk. Readers of a shared link are the ones on phones.
**Why.** A shared link opened on a phone was unreadable: the toolbar ran off
the screen, the video and the commentary were squeezed side by side, and the
layer names took a third of the width.

---

## Following the Playhead (2026-11-23)

*From the maintainer: dragging the scrollbar while playing "always hops back."*

**Decision.** While playing, the view follows the playhead only when the
playhead walks off the right of the view on its own: it moves the view so the
playhead sits at 80% (`followOffset` in `src/lib/timeline.ts`). A playhead
the reader scrolled out of view, with the scrollbar, the wheel or a finger, is
left alone. The view picks it up again when the playhead walks back into view,
or at the next seek. Every seek (the seek bar, the keys, a click or link that
plays from a span) shows where it landed, at 20% of the view, if it landed off
screen (`revealOffset`). During a hand scroll, following waits 1.5 seconds
after the last movement, so the view never fights the hand. While the playhead
is off screen, a button beside the zoom controls brings it back, at 20%: a map
app's location arrow, with "Back to the playhead" as its tooltip and label.
**Replaces.** Following that snapped back whenever the playhead was off screen,
which pulled the view back the moment a reader scrolled away. The embed's
4-second hold after a finger pan ("Embed Layout on Wide Screens") is now this
rule, with the shorter hold.
**Rejected.** *A crosshair target for the button* (the maps "my location"
icon): the maintainer didn't want its connotations. *The word "Playhead"
beside it:* the icon should speak for itself.
**Why.** A reader scrolls ahead to look at the drop while the intro plays. The
view should stay where they put it, with one click back.

---

## Hiding Layers in the Reading View (2026-11-23)

*From the maintainer: "one way to solve the phone view is letting the viewer
hide layers."*

**Decision.** In the reading view each layer's name has an eye, as in the
editor. Pressing it hides that layer from this view: from the diagram and from
the readout of what's playing. It comes back from a "Hidden:" chip in the bar
above the diagram. This is the view's own choice, like the Show chips
(`uiStore.readingHiddenLayers`): the file's layer visibility is never changed,
and opening another analysis starts with every layer showing. On a phone, where
the names are folded to the rail, the eyes show alone. The embed gets the same
eyes.
**Rejected.** *A chip per layer in the Show row:* one place for everything a
reader shows or hides, but further from the layer itself.
**Why.** On a phone, hiding the levels you don't need gives the rest the room.

---

## The Toolbar Folds When Narrow (2026-11-23)

*From the maintainer: the toolbar "scrunched in a normal desktop view."*

**Decision.** The editing toolbar's labels never wrap. When the toolbar is
narrower than its items need (about 1,070px with every label), they fold into a
⋯ More menu one at a time, least used first: Report an issue (below 1,080px),
Demo (1,000), Save As (930), Export (870), then Settings and Help (810); below
760 "Unsaved changes" shrinks to its dot. Always in the bar: New, Open,
Save or Download, Undo and Redo, Reading view and Share. The widths are
measured from the items themselves, and the toolbar's width is watched as the
window resizes (`FOLD_BELOW` in `src/App.tsx`). The menu, like every popover,
keeps clear of the video, so it can open below the player rather than right
under the button.
**Rejected.** *A File menu first:* closer to a desktop app, but it hides New
and Open, which the toolbar uses most. *Icons before folding:* saves room, but
the labels are what make the toolbar readable to a first-time analyst.
**Why.** At half a laptop screen the labels wrapped onto two lines, and Report
an issue ran off the edge with a sideways scrollbar under the page.

---

## Link-Only Through the Beta (2026-11-23)

*From the maintainer, approving option (a) of five.*

**Decision.** Through the beta, a shared analysis is a link to a file the
analyst hosts, as "Sharing by Link" set out. Strata runs no server for it:
no fetch proxy, no Google API key, no files of its own. GitHub, Dropbox,
OneDrive (personal) and any site that lets other sites read its files work;
Google Drive doesn't. The FAQ says how to share from each.
**Rejected, for now.** *A fetch proxy on Vercel*, so any host works: it is a
public relay anyone could aim anywhere, so it waits until analysts hit a host
that fails. *A Google API key* for Drive: a key to guard and a quota to watch,
for one host. *Strata-hosted files:* accounts, storage and moderation.
*Analyses as atproto records* stay deferred and watched (2026-10-17).
**Why.** No server, nothing to moderate, and three common hosts already work.

---

## The Timeline Stops at the Track's End (2026-11-25)

*From the maintainer, on a nine-minute analysis with every bar marked: "I
really want to get rid of this gray bar at the end. I want the scrolling to
stop … I don't want any of this dead space."*

**Decision.** The timeline stops at the track's end. It scrolls only 2px past
it (`END_MARGIN_PX`), room for the closing line of a span that ends the track,
and Fit fills the width with the track. The shading past the end and its line
are gone; the ruler's dashed line still marks the end. This replaces the 24px
shaded margin of "The Track's End Shows" (2026-11-05).
**Why.** The shaded stretch read as one more bar after the last one, which on
a layer of bars is wrong, and it was space nobody could use. The problem it
solved, an open last end that looked as if it ran on, is answered by the
timeline itself stopping there: nothing is drawn past the end to run into.

---

## The Bar Layer (2026-11-25)

*From the maintainer, after counting with Number bars on a nine-minute track
with all 198 bars marked by hand: "In my head, this is an annotation. It is not
a label." And then: "the label really should be the bar number … and the
grouping is the annotation." An analyst who marks every bar is trying to show
something with it, and the hour that skeleton takes should pay off.*

**Decision.** A layer can be **the bar layer** (`Layer.role: "bars"`, a new
optional field, so no format version bump). Each span on it is a bar: its
label is the bar number, its annotation its place in the hypermetric group
(`1`, `2` …, `4=1` for an elided bar). A document has at most one; making a
layer the bar layer takes the role from any other, and a reader that finds two
keeps the first. A switch in the layer menu turns it on. Turning it on numbers
the bars from 1 where every label is empty or a count, moving counts written as
labels into empty annotations; labels that are words stay. The menu then
numbers the bars from a first bar (0 for a pickup), and counts them **by a
layer above**, each of whose spans counts its bars from 1 to its end (a six-bar
phrase counts to 6, an expansion on to 7 or 8, with no group size set), or **in
groups** of a set size. Fill with the grid's bars, on an empty layer, makes it
the bar layer, labelled with the grid's own bar numbers and counted in groups.

**Decision.** Hypermetric counts go into span annotations, on any layer, and a
count is never written over an annotation that holds other text; the menu says
how many it left alone. This replaces counts as labels ("Numbering Hypermeter",
2026-11-20). The Inspector's row reads "Count these N from 1, in groups of N"
(the old "in [4] s" read as nothing).

**Decision.** On an elided bar, the Inspector offers **Elide the Phrases
boundary too** when a layer above (the nearest with one) has a boundary at the
bar's start or end. It marks the end of the span that ends there elided, since
elision is recorded per side. It is an offer, not automatic: a hypermetric
elision often goes with a phrase elision, but they are different claims.

**Rejected.** *Counts as labels with an option to put them inside:* on the bar
layer the label is needed for the bar number, and as labels the counts made a
slug each ("1", "1-2" … 198 on one track), useless as link targets. Bar numbers
make good ones. *A choice per layer between label and annotation for counts:*
the bar layer settles which is which. *A structured count field* (`count: 4,
becomesCount: 1`) would make "every elision in the corpus" a query; it is a
format design for later. How a hypermetric reinterpretation is written is still
open.

**Why.** The text zones ruling already put bar numbers and analytical detail
inside the shape and the name above; counts as labels contradicted it. Knowing
which layer holds the bars lets Strata offer tools for it without guessing:
counting from the phrases already drawn, and next (agreed with the maintainer,
in this order) a tempo lane drawn from the bar lengths, a Normalize that evens
out tapping error, steady or along a smooth curve, with a preview, and a beat
grid made from the bars. Quick setup should help whichever layers an analysis
has: bars only, phrases only, both, or neither.
`setBarLayer`, `numberBarLayer`, `countBars`, `elideGroupBoundary`,
`numberBars`, `renumberSpans` and `elideSpan` in the store; `lib/hypermeter.ts`;
`BarLayerSettings`.

---

## Bars From Phrases, Phrases From Bars (2026-11-25)

*From the maintainer, on quick setup for analyses that have bars but no
phrases, phrases but no bars, or both: "it should allow to do it with a span
only … it may not be the whole entire recording, but it may be like a chunk of
the recording."*

**Decision.** Both tools work on the selected spans, so they set up a chunk of
the recording as readily as all of it. With spans selected on one layer that
isn't the bar layer, the Inspector's **Split into N bars** divides each into N
equal bars on the bar layer, or on a new "Bars" layer made the bar layer just
below theirs when there is none. Each bar's parent is the span it came from,
its annotation its count (1 to N), and its label its bar number, going on from
the numbered bar before. It is refused if the bar layer already has bars in
that stretch. With counted bars selected, **Phrases from the count** makes one
phrase from the first selected bar and from every bar counted 1, each running
to the bar before the next; they go on the layer just above when it has
nothing in that stretch, else on a new "Phrases" layer there. The bars become
the phrases' children. A phrase that starts on an elided bar ("4=1") marks the
end of the phrase before it elided, as Elide's offer does. One undo step each.
**Rejected.** *Whole-layer only, from the layer menu:* an analysis often marks
bars for one passage, and selecting a whole layer covers the rest. *Writing over
bars already there:* like Fill with bars, splitting never replaces spans.
**Why.** Marking every bar of a nine-minute track by ear took over an hour.
Tapping 33 phrase boundaries and splitting each into six takes a fraction of
that. Equal bars inside a tapped phrase are close wherever the tempo is steady
across the phrase; where it moves (an accelerando), the planned Normalize, with
its smooth mode, is what evens them along the curve.
`splitIntoBars` and `phrasesFromCount` in the store; `splitEvenly` and
`phraseRuns` in lib/hypermeter.ts; `BarSetupRow` in MetadataPanel.

---

## The Tempo Lane (2026-11-25)

*From the maintainer, on a track whose bars are all marked by hand: "one of
the things that I wanted to show is that the tempo steadily increases until
… it kind of locks in, and then it slows down at the end."*

**Decision.** A switch on the bar layer, **Tempo lane** (`Layer.showTempo`, a
new optional field, so no format version bump), draws each bar's tempo under
the diagram, between the marker band and the ruler: a step line, one level per
bar, in a 52px band. A bar's tempo is its beats over its length in minutes;
the beats come from the beat grid's meter at the bar, else the document's
meter, else 4. The scale runs from the lowest tempo to the highest, out to the
nearest 10, with dashed guide lines at both ends and at a round tempo between
them when there's room; the top one reads "140 BPM". In the editor the scale's
labels stay at the left edge as the drawing scrolls. Hovering a bar shows
"Bar 37: 103 BPM". The lane follows the bar layer: hidden with it, and drawn
in the reading view and in an SVG export that includes it, where an exported
range keeps each bar's whole-bar tempo.
**Rejected.** *Storing the tempos:* they follow from the bar boundaries, and a
stored copy would go stale the moment a boundary moved. *A lane on by default:*
it changes what a reader sees, so the analyst turns it on. *Clipping the scale
to leave out an outlier bar,* such as a long last bar that holds the decay to
the end: the lane shows the bars as marked.
**Why.** Marking every bar is how an analyst shows tempo they can hear moving.
The narrowing brackets imply it; the lane states it, with numbers.
`lib/tempoLane.ts`; `TempoLaneFigure` in widgets/form-diagram/figure.tsx; drawn
by FormLayers and exportSvg; the switch in BarLayerSettings.

---

## Tempo Becomes Its Own Widget (2026-11-25)

*From the maintainer, on the tempo lane: "this feels like a separate widget
entirely … I wonder what else could be done with it (thinking about
performances!)" And: "linking it to a bar layer (or even a beat layer) is a
smart idea."*

**Decision.** Tempo is planned as its own widget type, `"tempo"`, a layer that
reads a source layer of bars (or, later, beats) and draws each one's tempo.
This reverses the tempo lane above: `Layer.showTempo` is removed before it
reached a merged file, so no file carries it and nothing needs migrating. The
drawing and the tempo arithmetic stay in the code (`lib/tempoLane.ts`,
`TempoLaneFigure`) as groundwork. The widget will offer display-only smoothing
(the "normalization draw") that changes no boundary, beside Normalize, which
does. Its draft spec, with the questions still open, is `widgets/tempo.md`.
**Why.** Tempo is analysis in its own right, above all for performances:
comparing recordings bar by bar, rubato as the deviation from a smooth curve,
tempo with loudness. It should hide, reorder and export like any layer, and
its views would crowd the bar layer's settings. Deciding before the merge kept
the format change free.

---

## Normalize (2026-11-25)

*From the maintainer: "there probably needs to be a scale for normalization if
anyone wants to try to normalize but also measure some micro adjustments."*

**Decision.** With two or more bars on the bar layer selected, one after
another, the Inspector's **Normalize…** opens a panel. **Steady** makes every
bar the same length: one tempo across the run, given in BPM. **Smooth** fits a
smooth tempo curve (a Whittaker smoother on the boundary times, third
differences) with a **Smoothing** scale from light to heavy. It starts at
**Auto**, the smoothest setting at which what's left over still looks like
tapping scatter (the leftovers' lag-1 correlation reaches zero). The run's
first and last boundaries never move. While the panel is open, dashed amber
lines show where each boundary would go. The panel says how many move and how
far, and how far the marks sit from the result ("±24 ms"), saying that timing
within that can't be told apart from tapping. Steady warns when the tempo
moves across the run, since it would then shift bars a long way. **Into a new
layer** copies the bars, normalized, with their labels, counts and types, to
"<layer> (normalized)" just below (reused where it is free), keeping the
originals as marked. Otherwise boundaries linked to phrases carry their moves.
One undo step.
**Rejected.** *One smoothing over the whole track:* on the maintainer's
nine-minute track it couldn't flatten the 126 BPM plateau without pulling the
corners where the accelerando meets it by 300 ms or more. Normalizing a
selected stretch at a time, Steady on the plateau and Smooth on the ramps,
does both. *A strength blend between marks and fit as the scale:* the
smoothing amount is the more useful scale, because a lighter setting keeps
more of the music's detail rather than a fraction of everything. *Fitting with
a standard selector (generalized cross-validation):* tapping error sits on
boundaries, so bar lengths carry correlated error, and it under-smooths.
**Why.** Marking bars by hand scatters them by 20–30 ms. Normalize removes
that and shows how much it removed, so an analyst who wants micro-timing knows
what the marks can and can't show. Display-only smoothing, which leaves the
marks alone, belongs to the tempo widget.
`lib/normalize.ts`; `normalizeBars` in the store; `NormalizePanel`; the
preview in `uiStore.normalizePreview`, drawn by FormLayers.

---

## The Tempo Widget, Settled (2026-11-25)

*The maintainer's answers to the open questions in `widgets/tempo.md`.*

**Decision.** The tempo widget takes a row of its own in the layer stack,
taller than a bracket row, and hides, reorders and exports like any layer.
Its display choices (smoothing, which views, a fixed scale) are saved in the
file. The deviation view is in milliseconds. The BPM scale comes from the data
(lowest to highest, out to the nearest 10) unless a fixed range is set. A
tempo layer reads a source layer of bars or beats only; a tempo map of its
own waits until something produces one.
**Rejected.** *A band under the diagram:* it can't be reordered or sit beside
the bars it reads, and allows only one. *Display choices per viewer:* a reader
might not see what the analyst meant. *Deviation as a percentage of the bar:*
comparable across tempos, but the tapping-scatter band, the point of the view,
is in milliseconds. *A fixed default scale:* a narrow tempo range reads flat.
*A stored tempo map now:* nothing produces one yet, and an optional field can
add it later without breaking files.
**Why.** Each answer keeps the widget an ordinary layer whose numbers can't
disagree with the bars they come from, while a reader sees the analysis as the
analyst drew it.

---

## Widgets as Blocks (2026-11-25)

*From the maintainer, correcting where tempo goes: "the form diagram bit is its
own widget, a block. So the tempo should be a block that goes above or below
it, but that it can be moved around. I don't want it like in between layers of
the form diagram." And: "the widgets are … one type of analysis or category of
analysis with a certain set of tools," with "the option to show/hide widgets,
add widgets, remove them."*

**Decision.** A widget is a block: one kind of analysis with its own tools,
drawn as a framed card on the shared timeline, all blocks above the one ruler.
A block holds every layer of its widget type: the form diagram block holds
the form layers, the tempo block the tempo layers. The document lists its
blocks top to bottom (`StrataDocument.widgets`: `{ type, hidden? }`, one per
type, a new optional field, so no format version bump), so readers, embeds and
exports see the arrangement the analyst made. A file without the list shows
the form diagram alone, plus tempo when it has a tempo layer; the reader adds
any block a layer needs and drops duplicates. Each block's top bar has ↑ ↓ to
move it past its neighbour (when there is more than one block) and hide; any
block but the form diagram also has remove, with a confirm, which removes its
layers. Above the blocks, in the editor, hidden blocks come back from chips
and **Add widget** adds one; the strip takes no room when there's nothing to
show. With the form diagram hidden, its zoom controls move to the strip.
Tempo is built as such a block (`type: "tempo"` layers, `widgets/tempo.md`).
This corrects the first answer in "The Tempo Widget, Settled": tempo is not a
row among the form diagram's layers.
**Rejected.** *Dragging blocks:* blocks are tall, and with a few of them
arrows are quicker and work from the keyboard. *A ruler per block:* it costs
room, and one ruler at the bottom keeps every block lined up with it and the
play bar. *Removing the form diagram:* its layers are the analysis; it hides.
*Block order per viewer:* a reader might not see the analysis as arranged.
**Why.** Each kind of analysis brings its own tools and settings; as its own
block it keeps them out of the others' way and can be placed where it reads
best against them.
`lib/widgets.ts`; `addTempoWidget`, `removeWidget`, `setWidgetHidden`,
`moveWidget`, `setTempoDisplay` and `setTempoSource` in the store;
`BlockControls` and `WidgetStrip` in FormDiagram.tsx; `TempoBlock`.

---

## Segments, Not Form Diagram (2026-11-25)

*From the maintainer: "the 'form diagram' name needs to be changed. It's not
just form. I'm reticent to use 'time span diagram' because the texture/timbre
layer is also that." Of the candidates: "Segmentation (Segments) and Grouping
are the two best options but … Segments wins … especially with the
connection to music cognition/MIR."*

**Decision.** The widget once called the form diagram is **segmentation**,
shown on screen as **Segments**. In the file its layers' `type`, and its entry
in `widgets`, change from `"form-diagram"` to `"segmentation"`: file format 3.
Older files are renamed when they open (migration 2 → 3); nothing else in them
changes. The schema's `FormDiagramData` is `SegmentationData`. The code
follows: `src/widgets/segmentation/`, `SegmentLayers`, `SegmentationFigure`,
`segmentSpans`, `lib/segmentShape.ts`, and `WorkArea` for the component that
lays out the blocks and the ruler. The spec is `widgets/segmentation.md` (it
was `widgets/form-diagram.md`; older entries in this log cite that path).
Older entries keep the name they were written with.
**Rejected.** *Grouping:* Lerdahl and Jackendoff's grouping is nested brackets
over time, but it is defined against meter, and the bar layer lives in this
widget. *Brackets:* names the drawing, not the analysis, and key areas draw as
thin bars. *Structure* and *time span diagram:* both take in texture and
timbre too, so they don't say what sets this widget apart. *Renaming on screen
only:* the file format is the invention, and a name in it that says something
the widget isn't would last in every file; during the beta, with few files
out, renaming it costs least.
**Why.** What sets this widget apart is the rule it already keeps: within a
layer, spans never overlap, so each layer cuts the timeline into consecutive
segments and makes one claim about each. That holds for form, phrases, bars,
key areas and sonic functions alike. A texture or timbre widget is the other
kind, many things sounding at once, and belongs to the planned instrumentation
widget. Segmentation is also the established term for this act in music
cognition and music information retrieval.

---

## The Beat Grid From the Bars (2026-11-25)

*The last of the first pass of tempo tools agreed with the maintainer: Fill
with the grid's bars makes bars from a grid; this goes the other way.*

**Decision.** **Beat grid from the bars** (the bar layer's menu) makes the
beat grid from every bar of the bar layer; **Grid from these** (the
Inspector's Bars row) makes it from selected bars, a chunk of the track. Each
bar becomes a grid stretch starting on its downbeat at its own tempo (60 ×
beats ÷ its length), its meter read from the grid as it was, else the
document's. Bars one after another whose tempos differ by 0.01 BPM or less
merge into one stretch, so a plateau evened with Normalize's Steady becomes a
single stretch. Each run of bars that follow one another starts at its first
bar's number when the label is a whole number, and its last stretch ends
where the run ends, leaving a gap free. The new stretches replace the grid
only over the bars' stretch: a stretch running into it stops at its start,
and one running on past its end resumes on its own next downbeat, so its bar
lines don't move. Tempos are stored exactly, not rounded: a rounded tempo
leaves the last bar of a stretch a hair short, and the grid would draw a
stray downbeat just before the next one. One undo step. The grid is a copy:
moving a bar afterwards doesn't move the grid; making it again does.
**Rejected.** *A grid that follows the bars live:* the grid is the analyst's
statement of where beats fall, edited on its own terms (tapping, tempo
correction, Downbeat is here); tying it to a layer would make every boundary
drag rewrite it. *A tempo-ramp stretch* (a tempo that changes within a
stretch): a format change for later; a stretch per bar already follows an
accelerando bar by bar.
**Why.** With the grid following hand-marked bars, snapping, the ruler's bar
numbers and the metronome all follow music whose tempo moves.
`lib/gridFromBars.ts` (`gridFromBars`, `spliceGrid`); `gridFromBars` in the
store; BarLayerSettings and the Inspector's Bars row.

---

## Where Controls Live (2026-11-26)

*From the maintainer, stopping a change that moved every bar tool into the
Inspector: "the inspector is starting to try to do too much … It can't be
everything … what is getting lost in the complexity is clear understanding of
what does what." Agreed after a review of every control (the "Strata Interface
Review" page): "these principles are good."*

**Decision.** Every control has one kind and one home:

1. **The Inspector describes the selection.** Its body holds properties
   only: what the selected span, marker or bar is, every one editable as
   today (typed times, boundary types, To end, Length in bars, Part of and
   Unlink stay in Timing).
2. **Its footer holds the span verbs everyone uses:** Split, Merge, Copy,
   Paste and Delete, with anything rarer in an overflow.
3. **Each block has two rows in edit mode.** The first, always shown, has
   the block's name, its view controls and move / hide / `⋯`; the second,
   only while editing, has that analysis's tools. Reading shows the first row
   alone. A new widget brings its tools to its own second row.
4. **A tool row holds about six things.** Controls pressed constantly
   (Boundary, Marker) stay buttons; the rest group into menus named for the
   job (Grid, Bars, Layers), each item with one line saying what it does and
   what it will act on ("17 bars", "all 198").
5. **Tools say what they will touch,** and an item that needs a selection
   says so rather than doing something unexpected.
6. **Big jobs open as a mode inside their block,** with their effect drawn
   next to them; one at a time, entered on purpose, left with Esc.
7. **`⋯` menus hold settings, never one-off jobs.** Fit to grid moves to the
   Grid menu; the bar jobs move to the Bars menu.
8. **Offer what helps, when it helps.** When a layer becomes the bar layer,
   its tempos are smoothed (Normalize's Auto, so tapping scatter doesn't
   count); if the smoothed tempo ranges more than **4 BPM**, Tempo is offered
   with what was found ("Tempo moves from 30 to 126 BPM. Show Tempo"), and if
   not, a note says so ("Steady at 120 BPM", with Show Tempo anyway). Nothing
   is added unasked.
9. **Nothing is lost in a move:** every control gets a named new home before
   it moves.
10. **Advanced is one deliberate step away:** in a menu, a disclosure or a
    mode; later a searchable command list may index everything.

The bar tools, Elide included, belong to Segments (bars, counts and elisions
are segmentation), in a **Bars** menu shown once there is a bar layer; Tempo
is a view of tempo, with only its display settings. Normalize opens as a mode
under the Segments tool row.

**Decision.** The ellipsis rule of "No Ellipsis on Buttons and Menu Items"
(2026-11-13) is softened: **an ellipsis marks a menu item or tool that asks
for something before it acts** (opens a mode, panel or dialog of choices):
Number…, Count…, Normalize…, Split into bars…, Set from a tempo…. Items that
act at once get none (Elide, Phrases from the count, Beat grid from the bars,
Delete). Buttons named for a place get none (Share, Export, Settings, Help),
nor do menu triggers with ▾. Text unfinished on purpose keeps it (Loading…).
**Why the ellipsis came back.** The maintainer had taken it out as dated, and
on visible buttons it is: modern web tools have dropped it there, and a
button named for a place already says a dialog follows. In menus it still
does a job the name can't: in a menu that mixes both, it tells an item that
acts the moment it's clicked from one that asks first, so people can explore
without fear; and it settles names that read as nouns ("Count", "Number").
This is the long-standing meaning in Apple's and Microsoft's guidelines,
where an ellipsis means "asks for more before acting", never just "opens a
window".

**Rejected.** *Every bar tool in the Inspector* (the stopped change): it made
the panel a toolbox as well as a description, and put a whole-layer job and
its selection version in different places. *Right-click as the home for
actions:* fine as a shortcut, invisible as a home. *Adding Tempo
automatically with the bar layer:* a steady track gains nothing from it.
*Putting the bar tools in the Tempo block:* they would disappear whenever
Tempo isn't shown.

**Why.** Each feature landed in a reasonable place, and together they made
it hard to know what does what. One kind of control per place lets people
guess where a new feature lives, and lets whoever builds the next widget put
its tools where they belong. The Inspector's visual weight (every field the
same grey label over the same white box) is part of the same review: groups
get weight, labels sit beside values.
The build follows in this order: block rows and menus; the Bars menu and
Normalize as a mode; offering Tempo; the Inspector restyled; the layer menu
trimmed; then the app bar on the same budget.

---

## The Controls Rebuilt (2026-11-26)

*The build of "Where Controls Live", and what it settled along the way.*

**Decision.** The Segments block has its two rows: the first with the layer
names' collapse, "Segments", hidden layers, zoom and move / hide; the second,
while editing, with Boundary and Marker, then Add layer…, Grid ▾, Bars ▾ and
Quick pick ▾, the menus drawn as chips with a ▾. **Bars ▾** holds every bar
tool, each item with a line saying what it does and what it will act on, and
why when it can't; items that ask first open a form inside the menu with a
way back. The bar tools left the Inspector (its Count and Bars rows) and the
layer menu (Number, Count, Beat grid, Fill). **Fit boundaries to the grid**
moved from the layer menu to the Grid menu, for a chosen layer. **Normalize**
opens as a strip under the tool row and closes with Apply, Cancel or Esc. The
**Tempo offer** appears above the blocks when a layer becomes the bar layer
(by its switch, or by Split into bars or Fill making one).

**Decision.** Normalize's **Smooth** keeps any bar more than 25% off the
running median of the seven bars around it as marked, and smooths the runs of
ordinary bars between such bars; Auto is read from the longest run. The same
rule sets such bars aside when deciding whether the tempo moves, and the
Tempo block's smoothed view uses the anchored smoother too.
**Why.** With "all bars" now the default scope, the maintainer's 198-bar
track normalized whole: its last bar, 25 seconds holding the fade, dragged
the smooth curve so that boundaries moved by up to 5.2 s and the scatter read
±394 ms. Anchored, the same press moves nothing more than 128 ms, with a
scatter of ±22 ms. A held fade, a pickup or a fermata is the analyst's mark,
not tapping error, and shouldn't be smoothed into its neighbours. An
accelerando changes by a few percent a bar, well inside 25%.

**Decision.** The Inspector sits on a tinted ground (`--panel`, #eef2f6),
its title area and each section a white group; field labels are in sentence
case; fields are filled (the faint guide grey) rather than outlined, taking an
outline on hover and focus. The footer is Split, Merge ▾ (with the span
before or after), Copy, Paste, Copy to layer… and Delete. Every Timing
control stays: typed times, boundary types, To end, Length in bars, Part of
and Unlink.
**Why.** "The inspector is a bit too white": every field had the same grey
uppercase label over the same white box, with hairlines between, so nothing
grouped and nothing led. Groups with weight and quieter labels let the eye
find a section, then a field.
`BarsMenu`, `NormalizeMode`, `FitLayerToGrid` (GridPopover), `TempoOffer`
(WorkArea), `MergeMenu` (MetadataPanel); `oddBars` and `smoothAnchored` in
lib/normalize.ts; `tempoSummary` in lib/tempoLane.ts.

---

## Menus Are Names (2026-11-26)

*From the maintainer, after the first text pass on the new menus: "it really
is feeling excessive wordiness up front and needs better design from that
experience." Chosen from three alternates in the "Strata Menu Review" page:
"B, yes, yes."*

**Decision.** A menu row is a name, one to three words, with "…" when it
asks first. The menu's header says once what its tools act on ("Bars · all
198", "17 selected"). One **hint line** at the foot of the menu follows the
row under the pointer or keyboard focus and says, in one short sentence, what
it does; for a row that can't act yet, it says what to do first ("Select one
counted bar to elide it."). Such a row stays in place, greyed, so the menu
doesn't change shape. A form opened from a menu has one field or two and a
button that names the outcome ("Count 198 bars"); its one note sits in the
same hint line. Strips and banners use figures and a few words rather than
sentences ("191 moved · ≤ 128 ms · ±22 ms scatter", "Tempo varies, 40–127
BPM"), with any explanation on hover.

**Decision.** A change made from a menu, a strip or a form shows on the
diagram, and a **toast** at the foot of the screen names it ("Counted 198
bars") with **Undo**, for five seconds. Menus no longer write results into
their own text. A toast that reports nothing to undo has no Undo ("Every
boundary is on the grid already"). This is Strata's first toast; other
actions adopt it as their surfaces are next revised.

**Rejected.** *A description under every row* (as shipped in "The Controls
Rebuilt"): it helped the first time and cost every time after, making the
Bars menu about 590 px tall for eight items. *Tooltips only* (option A):
easy to miss, and absent on touch screens. *A floating selection toolbar*
(option C): fastest for repeated work, but one more surface, overlapping
the Quick pick bar; worth revisiting when the two are reconsidered together.
*Icons beside names:* the maintainer didn't choose them, and music-theory
actions have no standard icons; names only for now.

**Why.** People scan menu names and skip paragraphs inside menus. One
sentence at a time, in a fixed place, keeps the help without the cost, and
works with a mouse, a keyboard, and a touch screen. A toast puts the
confirmation next to the undo that makes trying things safe.
`BarsMenu` (hint line, forms), `Toast` and `uiStore.toast`/`showToast`;
`NormalizePanel`, `TempoOffer`, `FitLayerToGrid` and `BarLayerSettings`
follow it.

---

## The Bars Menu Waits for the Bar Layer (2026-11-26)

*From the maintainer: "Bars existed in the menu before a bars layer was
identified." "Where Controls Live" had ruled a Bars menu "shown once there
is a bar layer"; the build showed it always, because two of its rows made
one.*

**Decision.** **Bars ▾** shows only once a layer is the bar layer, turned on
with **Bar layer** in that layer's `⋯` menu. Nothing in the menu makes a bar
layer any more: **Fill from grid** fills the bar layer with the grid's bars
while it is empty (greyed, "The bar layer has bars already.", once it has
some), and **Split into bars…** puts its bars on the bar layer, never on a
new "Bars" layer. While the bar layer is empty, the rows that act on bars
(Number…, Count…, Normalize…, Beat grid from bars) are greyed with "Fill
from grid or split phrases first." The store holds the same line:
`numberBars` fills only the bar layer and `splitIntoBars` refuses without
one. The Tempo offer follows the bar layer's first bars, from Fill or Split,
as well as its switch.

**Rejected.** *Keeping the menu always shown* and correcting the ruling to
match: a Bars menu with no bars in the document offered tools for a thing
the analyst hadn't named, and called its own outcome a bar layer. *Moving
Fill and Split elsewhere* (Grid ▾, the Inspector) so they could still make
one: two more homes for bar tools, against "one kind of control per place".

**Why.** Which layer holds the bars is an analytical claim, and the analyst
makes it; the tools then work on that layer. One switch is the only way in,
so the menu's presence says something true: there is a bar layer.
`BarsMenu`; `numberBars` and `splitIntoBars` in the store.

---

## The Hypermeter Is Its Own Field (2026-11-26)

*From the maintainer, on counts in annotations: "I'm wondering if it
shouldn't be written as an annotation, but is supplemental to an annotation.
It shows up where an annotation exists (I'd argue it should be centered) but
it doesn't overwrite an annotation." Then: it should be "toggleable as
visible or not in the graph (including in spans - not as a whole)", and it
"can go in any span because Lerdahl and Jackendoff had the concept of
hyperbeats." The structured form, the name and the visibility were chosen
from options; where the annotation goes was left to the analyst: "Can we
choose?"*

**Decision.** A span's place in a hypermetric group is its own optional
field, **`hypermeter: { count, becomes? }`**: `count` the place (whole, from
1), `becomes` only on an elided hyperbeat, the place it starts in the next
group. It is written as analysts write it, "4" and "4=1", in the Inspector,
on the diagram and in the reference; the file holds the numbers. Any span can
carry one, not only a bar: a span is one hyperbeat at its level (after
Lerdahl and Jackendoff's metrical levels above the bar). The bar layer's
tools (Count, Elide, Fill from grid, Split into bars, Phrases from count,
turning the bar layer on) read and write this field and never touch an
annotation, so a bar can hold a count and a note at once, and Count no
longer skips bars with notes. This replaces "Hypermetric counts go into
annotations" ("The Bar Layer", 2026-11-25).

**Decision.** It is drawn **centered inside the span**, on the inside
annotation's line, in the label's ink. Where both sit on one line the
annotation stops short of the count (a centered annotation has no side to
keep to, so it drops to the line below); with the layer's **Hypermeter
line** set to **Own** (`rendering.hypermeterLine: "own"`), the annotation
goes on a line below it. A count short of room is drawn smaller, down to
70% of the annotation size, so "4=1", the widest and the one that matters
most, survives narrow bars; only then is it left out, whole rather than cut. A layer's **Show hypermeter** (`showHypermeter`, on unless turned off)
shows or hides its spans' counts; a span's own **Show**, in the Inspector
(`Span.showHypermeter`), wins over its layer. Both settings appear in the
layer menu once the layer has a count. Hiding is a drawing choice: the count
stays in the file. Copy to layer and Paste can take the hypermeter
(Copy to layer by default, as it took counts when they were annotations);
a merge keeps the first span's, as it keeps the first span's start.

**Not yet.** Files whose counts are annotations are left as they are, at the
maintainer's word ("Don't worry about existing files right now"); turning
the bar layer on still moves counts written as labels. How a hypermetric
reinterpretation beyond elision is written stays open; it would be another
field of `hypermeter`.

**Rejected.** *A string* (`hypermeter: "4=1"`): flexible for notation not
yet settled, but every query would parse text, and the reason for the field
was to make "every elision in the corpus" a query. *An annotation style* for
counts: the count would still be the annotation's text, so the two would
still compete for one field. *Showing or hiding per layer only:* the
maintainer wanted it per span as well. *One placement for everyone:* the
maintainer asked to choose.

**Why.** The label names a span, the annotation observes something about it,
and the count says where it falls in a larger meter: three claims, three
fields. Sharing one field made a note and a count exclude each other, which
is why Count had to skip bars with notes.
`Span.hypermeter`, `Span.showHypermeter`, `Layer.showHypermeter` and
`rendering.hypermeterLine` in the schema; lib/hypermeter.ts (`countRun`,
`elideCounts`, `placeOf`, `parseHypermeter`, `hypermeterText`,
`hypermeterShown`); `SpanFigure` in widgets/segmentation/figure.tsx;
`HypermeterField`; `LayerSettingsPopover`; the store's bar tools.

---

## Tempo Gets a Tool Row (2026-11-26)

*From the maintainer: "I can't find any of the menu buttons on tempo." What
the Tempo block shows (as marked, smoothed, deviation), its smoothing and its
scale were all inside a small `⋯` beside the tempo row's name, which shows
only while editing and only with the layer names expanded.*

**Decision.** While editing, the Tempo block has a **tool row** under its
name, as Segments has: **View ▾** (As marked, Smoothed, Deviation, each a
check, and Smoothing, from Auto, active when Smoothed or Deviation is shown)
and **Scale ▾** (From the data, or Fixed with a range in BPM). Each menu
names the tempo layer it acts on in its header, and with several tempo
layers the header chooses which. They follow "Menus Are Names": rows are
names, with one hint line at the foot. A tempo row's `⋯` keeps its settings:
its name and the layer it reads. Reading view has no tool row and shows what
the author saved.

**Rejected.** *View in the top row, shown in Reading view too,* so readers
could switch views: the maintainer chose the tool row, keeping what a reader
sees to what the author saved.

**Why.** "Where Controls Live" put view controls on a block's rows and kept
`⋯` for settings, and said a new widget brings its tools to its own second
row; Tempo, built just before that ruling, had never been moved. A chip in
a row is found; a `⋯` that can disappear is not.
`TempoViewMenu` and `TempoScaleMenu` in widgets/tempo/TempoMenus.tsx;
`TempoBlock`.

---

## A Strip Under the Layer (2026-11-26)

*"The Hypermeter Is Its Own Field" let a layer put the annotation on a second
line inside the shape ("Own"). Drawn, it collided: a bracket's lower interior
is where the layer below raises its labels, so a phrase's note sat on the bar
numbers. The maintainer: "if there needs to be an own layer shown with
annotations, there should be a thin space between layers that expands that
sits underneath that layer … someone may want the annotation to sit
underneath." Then: "I think the strip idea works. We can tweak it later if
we need to." And, seeing the first build, which lifted the bar numbers over
the strip into the phrase brackets: "it should be flipped where those numbers
are above their relative span and the thin bar is above that."*

**Decision.** A layer's **Under the layer** setting (the layer menu;
`rendering.underneath`) opens a thin **strip** under its spans, 13 px and
unfilled, and draws each span's **hypermeter** (centered) or its
**annotation** (at its justification) there. The other stays inside the
span with its line to itself. With nothing chosen there is no strip. Under
the strip comes room for the layer below's labels (`STRIP_LABEL_ROOM`), so
the order down the page is bracket, strip, the next layer's labels, its
spans: the labels sit just above their own spans instead of rising into the
bracket above. It is per layer, the author's choice saved in the file, as a reader
sees it. This replaces the Own line (`rendering.hypermeterLine`), which never
left its branch. Sharing a line, a centered annotation now keeps to the left
of the count instead of dropping a line, for the same collision.

**Open, to tweak once used:** whether a span can send its own text under,
and whether a reader may open a strip the author didn't.

**Rejected.** *A taller layer* for a second inside line: the maintainer
didn't like how it would look, "especially with a fill." *The count below the
bracket with no strip:* the layer below's labels are already there. *The
next layer's labels lifted over the strip,* into the bracket above as without
one (the first build): it split the labels from their spans, with the strip
between them.

**Why.** Showing a count and a note together is sometimes wanted and often
not; a strip that appears only when chosen keeps the default diagram as it
was and gives the second line real room, outside the fill.
`stripHeight`, `STRIP_HEIGHT` and `STRIP_LABEL_ROOM` in lib/segmentShape.ts;
`SpanFigure` and `SegmentationFigure`; `LayerSettingsPopover`.

---

## UI Review: the Layer Menu Folds, Quick Pick Counts Bars (2026-11-26)

*The review CLAUDE.md asks for after controls land, held after the Bars menu,
the hypermeter, the strip and Tempo's tool row. Four candidates were listed;
the maintainer chose two: "Do 1 and 2." The other two (an empty bar layer's
Bars menu showing only the ways to make bars, and a bar's Type and Lyrics
behind More in the Inspector) wait.*

**Decision.** The layer `⋯` menu keeps in view what a layer is and does:
label, description, library, B fills gaps, the bar layer, lock and delete.
How it looks (default colors, text size, thin bars, under the layer, show
hypermeter) folds into **Appearance ▸**, closed for a first visit, its open
or closed remembered in the browser. The menu had grown to 13 controls and
720 px, taller than the Segments block it opens from.

**Decision.** On the bar layer, Quick pick's Type mode offers **counts**
instead of section types, which never apply to a bar: **1–8** on the number
keys set the hypermeter of every selected bar, **=1** on "=" elides one
counted bar as the Bars menu's Elide does (the bars after it count on), and
**None** clears it. There is no library chooser there, and More… opens the
Inspector's Describe section, where the Hypermeter field is. The Quick pick
chip in the tool row reads "counts" instead of "types" while the selection
is on the bar layer. Other layers keep their types.

**Why.** Settings you make once shouldn't crowd the ones you reach for, and
a menu taller than the block it belongs to reads as a page. Quick pick is
for the job you're doing on the selection; on bars that job is counting,
and a count is one key, as a type is elsewhere.
`LayerSettingsPopover`, `uiStore.layerAppearanceOpen`; `QuickEntryBar`.

---

## The App Bar (2026-11-26)

*The last step of the build order in "Where Controls Live": the app bar on
the same budget as the block tool rows.*

**Decision.** The editing app bar holds seven things, left to right:
**Strata · BETA**; **File ▾**; **Undo** and **Redo**; the analysis's
**title** and artist, which opens Document settings (the gear button is
gone), with an **Unsaved** dot after it; then, at the right, **Reading view**,
**Share** (the bar's one filled button) and **Help ▾**. File holds New…,
Open…, Open the demo, Save (Download where the browser can't save in place),
Save as… and Export…, each with its shortcut on the right (⌘N, ⌘O, ⌘S, ⇧⌘S;
Ctrl on other systems). Help holds How Strata works (?) and Report an issue.
Both are `NamedMenu`s: rows are names, and one hint line at the foot says
what the highlighted row does, or what to do first ("Open or start an
analysis first."). Narrower than 760 px, "Unsaved" shrinks to its dot; the
title truncates. Nothing folds into a ⋯ More menu any more: this replaces
"The Toolbar Folds When Narrow" (2026-11-23).
**Rejected.** *Keeping file actions as buttons:* six buttons for actions
used a few times a session crowded out the analysis itself. *A Settings
button beside the title:* the title is where document editors put a file's
own settings. *Report an issue on the bar:* it is used rarely and belongs
with Help.
**Why.** The bar had grown to thirteen items and needed folding rules to
fit. On the same budget as the tool rows, it fits a narrow window as it is,
names the analysis you're working on, and leaves the two things people do
from it most, reading and sharing, at the right where they're found.
`NamedMenu`; the header in App.tsx.

---

## First-Run Text (2026-11-26)

*The pass the "Strata Menu Review" proposed for the text people meet first,
asked for by the maintainer ("do the first-run text pass next").*

**Decision.** The text on screen in a new analysis follows "Menus Are
Names":
- **Before any spans,** the commentary area shows keys, not a sentence about
  them: **Space** play · **B** boundary · **M** marker. Before a source, it
  says "Link a video or audio file in the play bar to start."
- **Once there are spans,** it says "Commentary for the playing passage shows
  here." Clicking a span to describe it is how every editor works; Help says
  it.
- **The Quick pick bar,** on a layer with no types yet, reads **Types**
  [Library ▾] · More… / rather than "Choose a library for one-click types,
  or More…". With types, the library reads "Guessed" until one is chosen.
- **Quick setup** says "Fill a layer with a span every few bars." Its button
  names the layer it fills ("Fill Phrases"), and it waits with "Waiting for
  the track…".
- **The New analysis dialog** gives the artist field an example placeholder
  ("e.g. Eric Prydz, Pryda") instead of a helper line, and its source tooltip
  is two sentences rather than a semicolon splice.
**Why.** "It really is feeling excessive wordiness up front": the first
minutes are where a person reads least and most needs to see what to do.
Keys read faster than sentences about keys, a button that names its outcome
replaces a line explaining it, and examples belong in placeholders (rule 2
of the copy rules).

---

## Merge, Split and Delete Confirm With a Toast (2026-11-26)

*Asked for by the maintainer after "Menus Are Names" brought in the toast; Delete
added at the maintainer's "yes".*

**Decision.** A merge shows "Merged 3 spans" with Undo, whether it comes from
the Inspector's Merge menu, the multi-span Merge button, the right-click menu,
Ctrl/Cmd+J, or the dialog that resolves conflicting fields. A split from the
Inspector's Split button or the right-click "Split at playhead" shows "Split
at 4:13" with Undo. Deleting spans, from the Inspector, the right-click menu
or the Delete key, shows "Deleted 1 span" (or "Deleted 3 spans"); deleting a
marker shows "Deleted the marker". A boundary placed with **B** shows nothing.
**Why.** A merge removes boundaries and can be hard to see at a wide zoom;
naming it, with Undo beside it, makes it safe to try. A delete is the change
most worth taking back at once. B is the marking
gesture itself, pressed again and again while listening: a toast each time
would be noise over the diagram the analyst is watching, and the new
boundary is already in view at the playhead.
`useMerge`, `MergeConflictDialog`, the Inspector's Split and Delete,
SegmentLayers' context menu, the Delete key in App.tsx, and PointMarkerPanel.

---

## Showing and Hiding the Grid (2026-11-26)

*From the maintainer: "I don't think there's a way to turn the grid off if you
set it up via BPM … it's more that I want it hidden, not that I want it
deleted, because the grid is necessary for snapping but I want to be able to
hide it when exporting."*

**Decision.** A **Show** switch at the top of the Grid menu hides the beat
grid's lines on the diagram and the bar numbers on the ruler. The grid stays
in the file, and snapping, Fit to grid, the metronome and the bar tools keep
using it. While it's hidden, the Grid button reads "Grid · hidden". The
reading view's Show chips gain **Grid** (when the analysis has one), for
laying out a figure or a printout. The choice is a view preference,
remembered in the browser like the snap setting, not saved in the file.
**Rejected.** *A Remove the grid button:* removing was possible already (the
✕ on a grid row) and isn't what was asked; hiding keeps the work. *Saving the
choice in the file:* it is how one person wants to look at the diagram, not
part of the analysis. SVG, PNG and PDF exports already leave the grid out.
**Why.** The grid is scaffolding for marking: needed for snapping, but noise
in a screenshot, a print or a reading. Turning snapping off left the lines
and bar numbers on screen, and the only way to clear them was to delete the
grid.
`uiStore.gridShown`; GridPopover; TimelineAxis and SegmentLayers' grid lines;
ReadingHeader.

---

## Reading View Has a View Menu (2026-11-26)

*From the maintainer: "The show menu in reading mode is getting too
cumbersome and won't scale with more options."*

**Decision.** The reading view's row of Show chips (Commentary, Segments,
Lyrics, Grid, Color-blind safe) becomes one **View ▾** menu beside Share. Each
row is a name with a check, and the menu stays open while rows are toggled.
What it shows comes first, then a line, then how it's drawn (Color-blind
safe). Rows appear only when the analysis has the thing: Commentary with
commentary, Lyrics with lyrics, Grid with a beat grid. One hint line at the
foot follows the highlighted row, as in "Menus Are Names". As before, the menu
changes only this view, never the file. On a phone the header is now one row:
the piece, View and Share.
**Rejected.** *Folding only the chips that don't fit:* the bar would change
from file to file and screen to screen. *A settings panel:* five switches
don't need one.
**Why.** Every new kind of content (Tempo, the planned energy contour) would
have added a chip, and on a phone the chips already scrolled sideways. A menu
stays the same size however many rows it holds, and it reads like the View
menus of other apps and the settings menu of a video player.
ReadingHeader (`ViewMenu`); `src/test/phone.test.tsx`.

---

## Help Is a Page (2026-11-26)

*From the maintainer: "The help menu should pull a full open modal. It
shouldn't allow playing so we don't need to worry about hiding the YouTube
video … almost like it's its own page. It also doesn't fully work with the
shortcuts as they're cut off." And, on a first version that kept the video
on top: "There's not any way I can hide it if we have a full on different
page? That seems wrong."*

**Decision.** How Strata works opens as a page over the whole window, with a
bar along its top (the title, and Close with Esc), the steps in two columns,
and the shortcuts in two columns. Each shortcut's key column is as wide as its
longest key, so no key is cut off. While it's open, the YouTube player is off
the page: it is destroyed when Help opens, and built again when Help closes,
at the same time and playback speed, paused. A local audio file just pauses.
While Help is open, the app's keys (Space, K, B, the arrows and the rest) do
nothing; Esc closes it and does nothing else, so it doesn't also leave the
reading view.
**Amends** "Video Below the Fold", which rejected turning dialogs into pages
because the rule against covering the player holds whether it plays or not.
That rule is about a player on the page. A player that isn't on the page
can't be covered, and a Help page doesn't need one.
**Rejected.** *Keeping the player on top of the page,* as for every dialog,
with the text laid out beside it: it was the first version, and it left a
video in the corner of a page about something else. *Help in a new browser
tab:* it needs no player change, but it leaves the app for a page the analyst
reads for a minute.
**Cost.** Coming back reloads the video, which takes a moment. The playhead,
the speed and the analysis are where they were.
**Why.** The dialog was a narrow box kept clear of the player, and its fixed
key column cut off keys such as "Right-click a span" and "Ctrl+Shift+S". Help is
something to read at length, not a quick choice, so it gets the room of a page,
with nothing else on it.
HelpDialog (`useAppKeysOff`); `uiStore.helpOpen`; PlayerDock and
useYouTubePlayer (`away`); `src/test/helpPage.test.tsx`,
`src/test/youtubeAway.test.tsx`.

---

## Steady Between Ramps (2026-11-26)

*From the maintainer, on Opus normalized with Smooth: "the BPM still shifts a
bit more during the flat part. What would be the instructions to follow to
bring this into something that actually more accurately reflects the DAW",
then: "I would want some suggestions based on the rate of change, so that it
isn't offered all of the time but only when it makes sense", and "Does it make
sense to propose points that the user can then tweak if needed?" On the first
version's proposal for Opus, which ended the steady stretch at bar 150: "I
think the deconstruct is wrong … that dip and bump should still be close to
126 BPM."*

**Decision.** Normalize gains a third way, **Steady between ramps**, for a
tempo made in a DAW: steady stretches joined by ramps. Each steady stretch is
put on the straight line that best fits all its marks, so it has one tempo and
no single tap at its ends tilts it. The ramps between were first smoothed,
with the stretches, the run's ends and odd bars held. *Since "The Tempo
Map":* the bars are fitted to their tempo map, each ramp at an even rate.
**When it's offered.** Only when the bars have both a steady stretch of 16
bars or more and, outside it, a tempo more than 4 BPM away from it
(`TEMPO_MOVES_BPM`, as for the Tempo offer). Steady handles a tempo that is
steady throughout, and Smooth one with no steady stretch. When offered, the
strip opens on it. Detection (`findFlats`):
1. The run is smoothed at Auto. A bar is steady when its tempo changes less
   than 0.5% a bar (`FLAT_RATE`), and runs of eight such bars are seeds.
2. Each seed grows or shrinks while a straight line fits its marks as well as
   tapping allows. The leftovers' spread, read robustly, must be within 1.5
   times the tapping scatter, and no three leftovers in a row may sit beyond 4
   times it on the same side. A ramp leaving the line makes such a run. A
   mistimed tap or two that comes back to the line doesn't, so it doesn't end
   a stretch. The scatter is read robustly too, and never below 15 ms (a
   typical tapping scatter), so bars already smoothed still find their
   stretches. A seed that doesn't fit as a whole is trimmed from its start,
   from its end, or from whichever end misses more, and the longest result
   that fits is kept. Both ends then grow a bar at a time in turn, so neither
   runs into a ramp first and tilts the line against the other.
3. Each corner comes in by up to four bars, to where a hinge fits the 12 bars
   either side best: steady on one side, and on the other a tempo changing at
   a steady rate. Growing runs a bar or two into a ramp, because a ramp's first
   bars are hard to tell from steady. The hinge may not move a corner further:
   as a least-squares fit, it was pulled 8 bars by two mistimed taps. Once the
   first corner is placed, the far end grows again and is placed in turn.
**The corners are proposals.** The strip names each stretch: "126.02 BPM from
bar 53 to bar 149". Each corner has − and + to move it a bar, and **Back to
proposed** undoes that. The diagram marks each corner with a solid amber line
while the preview is up. The fit can only estimate where the automation
points were; the analyst may know.
**Tested on** steady–ramp–steady and ramp–steady–ramp shapes with 10 to 25 ms
of scatter, where corners land within a bar or two, and with two taps late by
100 and 170 ms inside the stretch. It is not offered for a steady tempo, an
accelerando, a 2 BPM drift, or rubato. On Opus it finds bars 53 to 165 at
126.00 BPM from the original marks, and 52 to 165 from the bars already
smoothed. The late taps at bars 160 and 161 (92 and 169 ms), around
Deconstruct, stay inside the stretch, as the maintainer heard it.
**Open, then settled in "The Tempo Map":** *the ramps' shape.* Here they're smoothed,
so a ramp keeps whatever shape the marks give it, wobbles included, and a
ramp that Smooth has already rounded can step at its corner (on the smoothed
Opus, from 123.8 to 126.0 at bar 52). A DAW ramp is usually one even curve: straight in BPM over
time, or bending. Fitting that shape would remove the wobble, but it means
choosing a shape. Heavy smoothing isn't a substitute: on Opus it bends a
48-bar ramp out of shape and moves boundaries by up to 2.6 s.
**Rejected.** *Always showing the option:* most hand-marked tempos aren't
DAW-shaped, and an option that doesn't apply reads as one to try. *Finding
corners only by growing the stretches:* they ran into the ramps.
`findFlats`, `rampsOffered` and `settleFlats` in lib/normalize.ts;
NormalizePanel (`Corner`); the preview's `corners`;
`src/test/flatAndRamps.test.ts`. (`flatAndRampsTimes` and `smoothFixed`, which
smoothed the ramps, went with "The Tempo Map".)

---

## The Tempo Map (2026-11-26)

*From the maintainer: "Fit the ramps as a constant percentage per bar", then,
on learning that Opus's ramps aren't all that shape: "I may be over
engineering but it would be cool if that could be detected with the tempo
tool", and "I'd like to fix the normalized version that has extra stuff".*

**Decision.** A run of bars has a **tempo map**, the way a DAW's tempo track is
built. It is a list of pieces:
- **steady:** one tempo;
- **ramp:** the tempo changing evenly from one end to the other, in one of two
  shapes, the same **percent** each bar (×r a bar) or the same **BPM** each
  bar;
- **as marked:** an odd bar, such as a long last bar holding a fade.

The map is worked out from the bars, never stored (`lib/tempoMap.ts`). The
tempo widget's View gains **Tempo map**, which draws it and labels each piece
("126.00 BPM", "+3.8%/bar", "−3.0 BPM/bar"), with its corners dashed.
Normalize's **Steady between ramps** fits the bars to the map. Its strip lists
the pieces in order. Each corner has − and +, a corner between two ramps can
go (×), and clicking a ramp's rate switches its shape.
**Format.** `TempoData.display.show` gains `"map"`. The addition is optional,
so the file format version stays 3.
**Finding it** (`detectTempoMap`):
1. Steady stretches come from `findFlats`, and odd bars from `oddBars`.
2. The stretch between each pair is one ramp to begin with. The whole map is
   fitted, and any ramp that moves its marks further than tapping explains is
   split where two ramps fit it best, the worst first. "Further than tapping
   explains" means one boundary more than 3 times the tapping scatter, or
   three in a row more than twice it on the same side (`rampMisfits`). This
   repeats until every ramp fits or is too short to split (3 bars each side,
   `RAMP_MIN_BARS`).
3. Two ramps in a row are merged where the map still fits: the merged ramp
   doesn't misfit, and no more ramps misfit than before. The line is
   continuous, so one merge can make a neighbouring ramp misfit. The corner
   must also save no more than 40 squared tapping scatters of miss
   (`CORNER_COST`). Hand-marked drift runs over several bars, so this is well
   above the 2 to 6 that a model-selection rule for independent scatter would
   ask.
**Fitting it** (`fitTempoMap`). The map is fitted as one continuous tempo line,
because a DAW's tempo track doesn't jump at a corner:
- Each corner has a tempo, and each ramp runs between its corners' tempos in
  its shape, each bar at the tempo at its middle.
- The tempos and the line's start time are found by least squares
  (Levenberg–Marquardt) on all the marks. Each miss is in plain seconds,
  because a downbeat is tapped about as tightly in a slow bar as in a fast one.
  Opus's marks scatter about 25 ms around a smooth curve in its 6–8 s bars, and
  about 18 ms in its 1.9 s ones.
- A steady stretch keeps the tempo of the line through its own marks. Fitted
  freely, the ramps' misfit pulled Opus's 126.00 to 125.96.
- The run's ends don't pin the line: they're single taps like any other.
  Normalize keeps them where they are, so only the first and last bar take up
  the difference.
- Each ramp takes whichever shape fits better, one ramp at a time, unless the
  analyst has chosen one.
**On Opus,** from the bars already smoothed: +1.5 BPM/bar to bar 13, +3.8%/bar
to 34, +1.1 BPM/bar to 51, 126.00 BPM to 165, then −3.0 BPM/bar to the end,
with the last bar as marked. One percentage per bar doesn't fit the outro.
Fitted as one ramp, it misses by 1.2 s rms against 78 ms for BPM per bar,
since its rate grows from about 2% a bar at 126 BPM to 8% at 33. From the
original marks the intro and outro split more finely (the outro into two
percent ramps). Their corners can be joined in the strip.
**Revised the same day.** *From the maintainer, on the raw file: "it shifted the
original bars way too much in the ramp up."* The first version moved the
intro's boundaries by up to 91 ms, in runs of six to eight on the same side,
while Smooth moved none there by more than 41 ms. Two causes:
- Each ramp was judged on its own fit, not on the whole map's fit, where the
  steady tempo is held and the ramps must join.
- Misses were weighed by bar length, which made a 90 ms miss in a 6 s bar
  count like 30 ms.

Now no ramp may move its marks further than tapping explains, misses are in
plain seconds, and a merge may not make any ramp misfit. On the raw marks the
intro's largest move is now 53 ms (3 times the scatter), and the map is finer:
six ramps in the intro, four in the outro. Within tapping precision those
marks don't follow one or two even ramps. That was the maintainer's own
reading on replay ("a lot of my initial presses are off"), and it led to
re-tapping.
**Rejected.** *A constant percentage for every ramp,* as first asked: it would
move the outro's boundaries by up to 2 s. *Fitting each ramp on its own between
held corners:* the tempo jumped at corners, by 5 BPM at Opus's bar 35. *Weighing
misses by bar length,* tried so that slow bars wouldn't split into
near-identical ramps (−2.8 then −3.0 BPM a bar): it let the ramp-up move bars
too far.
**Open (the maintainer's call):** *the names* "tempo map", "steady",
"ramp", "%/bar" and "BPM/bar"; and whether the map belongs in the reading view
and in exports. It is a view of the tempo layer, so it shows wherever the
tempo block does, but the SVG and PDF exports don't draw the tempo block yet.
`lib/tempoMap.ts` (`detectTempoMap`, `fitTempoMap`, `rampsPlan`, `rateText`);
`tempoView`'s `map`, `mapLabels` and `mapCorners`; TempoBlock; TempoMenus;
NormalizePanel; `src/test/tempoMap.test.ts`.

---

## Re-Tapping Boundaries (2026-11-26)

*From the maintainer, after Steady between ramps moved the raw Opus bars too
far: "I'm replaying it zoomed in and a lot of my initial presses are off. So
I've got a better idea … I need a way to jitter boundaries by repressing and
have it fix it."*

**Decision.** While the track plays, **R** re-taps. The nearest boundary on the
active layer between two touching spans moves to the tap, if the tap is within
40% of the shorter span beside it (`RETAP_REACH`), so it can't reach the next
boundary. Further re-taps of the same boundary, on later passes, move it to the
average of its re-taps.
- **The original mark doesn't count** once a boundary is re-tapped: it's the
  one being fixed.
- **No snapping:** a re-tap isn't snapped to the grid, because the timing is
  the point.
- **Feedback:** a toast says what moved ("Bar 37 · 3 taps · −42 ms"), with
  Undo. Each re-tap is one undo step, and linked boundaries move with it, as
  for a drag.
- **Session only:** the taps are kept for the session (`uiStore.retaps`), not
  in the file. They're cleared when another analysis loads. A boundary that
  isn't where its taps put it was moved since (by Undo, a drag or Normalize),
  so its taps start over.
- R does nothing in the reading view, and with no boundary near enough it says
  so.

**Why.** Correcting marks by ear fixes them at the source, which no fit can do.
Normalize and the tempo map can only guess which deviations are tapping and
which are music. A re-tap is new evidence, and the average of n taps scatters
about 1/√n as much: three passes cut 20 ms of scatter to about 12. Bad first
presses are why the tempo map had to split the raw Opus ramps so finely.
**Rejected.** *Averaging in the original mark:* the analyst re-taps because it's
wrong. *The median instead of the mean:* with two or three taps they are
nearly the same, and the mean moves on every tap, so each tap visibly counts.
*Storing the taps in the file:* they're a working aid, like the tap-along
taps for the grid.
**Open (the maintainer's call):** *a re-tap mode,* where B re-taps instead of
splitting, for a whole pass of corrections with the key already under the
finger. And whether to show each boundary's tap count on the diagram.
`lib/retap.ts`; PlayerDock (the R key); `uiStore.retaps`; HelpDialog;
`src/test/retap.test.ts`.

---

## Shared Moments Move Together (2026-11-26)

*From the maintainer, after re-tapping Opus: "some of the spans aren't connected
to the other spans, and it isn't immediately clear what those are or how to
attach them". Asked whether a boundary should move with the others at its
moment, linked or not: "Yes - that sounds exactly right".*

**Decision (amends "Group Spans Into Another Layer").** A boundary is shared
by every layer with an edge at that same moment, and moves with them. Linking
no longer decides it. A drag, a typed time, a re-tap, Fit to the grid, a change
of length in bars or Normalize carries a boundary's move to every other form
layer with an edge where it was, neighbours included, and on from there.
- **Alt-drag** moves a boundary alone.
- **A locked layer** stays put.
- **Parent links** (`parentId`, set by Group and Copy to layer) still record
  the hierarchy, "this bar is in that phrase", for the Inspector, splitting a
  parent and queries. **Unlink** clears that record. It no longer keeps a
  boundary from moving.

**Near misses.** While editing, a small amber mark sits over each boundary
that is within half a second of a finer layer's line (one with more spans) but
not on it, so it won't move with that line (`nearMisses`, `NEAR_MISS_SEC`).
The mark is on the coarser layer: bars are usually marked more carefully than
the phrases over them. Its menu offers **Move onto the Bars line**, and
**Line up Phrases with Bars (31)**, which moves every such boundary of that
layer at once. Both take one undo step, end in a toast with Undo, and carry
what shares the moved boundary. A move that would squeeze a span below its
minimum, or make two overlap, does nothing and says so.
**Why.**
- **The links weren't visible,** and they didn't match what the layers
  showed. On Opus every phrase edge sat on a bar line, but 192 bars were
  linked to Sonic Functions, and only 6 to Phrases. A re-tap moved the bars
  and Sonic Functions, and left 31 phrase boundaries off the bar lines: 11 of
  them by the 285 ms tapping delay, 20 by a few to 63 ms that Normalize had
  already opened.
- **A span has one parent,** so with Phrases, Sonic Functions and Alt Phrase
  Grouping all over the bars, whichever Group ran last decided what moved.
  Overlapping frameworks are one of Strata's bets ("Overlapping frameworks are
  valid").
- **Snapping already lines up most boundaries meant to be shared,** and two
  layers touching by accident is rare. Alt-drag covers it.
- **Near misses are exactly the boundaries the new rule can't reach:** marked
  apart, or left behind. The mark shows them where they are and fixes them in
  place, so no new menu is needed. A ⋯ menu holds settings only ("Where
  Controls Live").

**Rejected.**
- *Several parents per span* (one per layer): a format change, still invisible
  on the diagram, and still silent about boundaries never linked.
- *A Link to layer… tool in the layer's ⋯ menu:* it's a tool, not a setting.
- *Marking near misses on both layers:* twice the marks for one problem.

**Not built yet.** Highlighting, on hover, the layers that share a boundary.
lib/linkedBoundaries.ts (`followLinks`, `moveAlone`); lib/nearMisses.ts;
`moveBoundaryTo` and `lineUpWith` in the store; SegmentLayers
(`NearMissMarks`); `src/test/nearMisses.test.ts`, `src/test/groupSpans.test.ts`.

---

## Saving Back to the Page That Opened Strata (2026-11-27)

*From the maintainer, who keeps his analyses in a private research database
that opens them in Strata: could he save his changes to the copy he opened,
instead of downloading the file and uploading it again? He approved handing
the file back to the opening tab, over Strata signing in to the database or a
one-time upload link.*

**Decision.** A page that keeps analyses opens Strata on a file with
`?src=<file>&return=<its origin>[&returnName=<its name>]`, in a tab it opens
itself. Strata then offers **Save to <name>** first in the File menu, on
Ctrl/⌘S; Download stays below it. Saving sends the file's text to the tab
that opened Strata by window message; that page saves it with its own
sign-in and answers.
- **The exchange** (`lib/saveBack.ts`): Strata sends `strata:save` with an
  `id`, the file's `text` and a `filename`. The page answers
  `strata:save-received` within 10 seconds, then, when it's done,
  `strata:saved`, `strata:save-refused` with a `reason`, or
  `strata:save-cancelled`. Only the receipt has a deadline, because the page
  may ask the analyst something first (a draft or the published version, or
  what to do about a newer copy).
- **Only to the page that gave the file:** the message goes to
  `window.opener`, addressed to the `return` origin, so the browser drops it
  if that tab has moved elsewhere. Replies count only from that tab, at that
  origin, for that `id`. `return` must be a whole https site (http only on
  localhost).
- **Only the analysis it opened:** Save to … belongs to that one load. Opening
  or starting another analysis, or the demo, removes it. A tab opened from a
  bookmark or a pasted link has no opener, and ignores `return`.
- **What the analyst sees:** a toast while it sends ("Sending to …"), another
  once the page has it ("… has it. Switch to its tab to finish saving."), and
  "Saved to …" at the end, which also clears the unsaved mark. A refusal shows
  the page's reason. If the page never confirms (its tab closed or reloaded),
  or its tab closes while it asks, Strata says so and suggests Download.
**Rejected.** *Strata signs in to the page's service:* a public, forkable app
would hold someone's session for one private backend. *A one-time upload
link in the address:* a write credential in browser history for its
lifetime, and a new endpoint for every host.
**Why.** Strata stays a one-file tool with no accounts and no server, as
"Link-Only Through the Beta" set out. The write happens inside the page that
already has the right to make it. Any site that keeps analyses can use it,
because nothing in Strata names one. It is the embed's window messages
("Embedding an Analysis"), pointed the other way.
lib/saveBack.ts (`saveBackParam`, `sendToOpener`); `saveToHost` in
hooks/useFileIO.ts; the File menu and Ctrl/⌘S in App.tsx; `saveBack` in the
UI store; `src/test/saveBack.test.ts`.

---

## Listening Delay Is the Listener's (2026-11-27)

*From the maintainer: "I think I need a 'calibrate Bluetooth headphone' option
in Strata." Their Opus (Eric Prydz) analysis was marked on Bluetooth
headphones and sits late; analyses marked on wired headphones look early when
played back over Bluetooth. Also: "there is a bit of a lag when clicking play
for the YouTube video … the playhead starts but then it jumps back when the
audio plays."*

**Decision.** A **headphone delay**, in the play bar's Delay panel: how many
milliseconds (0–500) these headphones play behind the player, and a switch
to take it off or not. It's remembered in this browser
(`uiStore.listeningDelayMs`, `listeningDelayOn`) and is never in the file.
- **Display and input together.** While playing, both engines give the time
  being *heard*: the reading less the delay, scaled by the playback rate (the
  delay is wall-clock time). The playhead, B, M, R, T and D all read it, so the
  playhead and new marks agree with each other and with the ear. Paused, the
  playhead is the player's time. Seeking is unchanged: a span at 1:34 still
  plays from 1:34.
- **The playhead never steps back while playing** by less than a jump (the
  delay plus half a second), and holds while buffering (`PlayheadClock`). When
  Play is pressed it holds at the paused position until the heard time
  catches up, instead of moving back by the delay. This also cures YouTube's
  own start-up wobble: its reading runs on before the sound starts, then
  snaps back.
- **The metronome reads the player's own time** (`mediaNow`), because its
  clicks reach the headphones as late as the media does.
- **Calibrating** plays a click every 0.6 s and flashes a dot the set delay
  after each click is sent; the analyst moves the slider until they land
  together. Web Audio and the YouTube player go through the same headphones,
  so their delay is close, though not guaranteed identical.
- **The repair for an analysis already marked late:** *Move every mark earlier*
  in Document settings (Advanced) moves every time in the document (spans,
  point markers, the beat grid, commentary ranges) by the amount, as one undo
  step. It starts from the headphone delay. Times on 0:00 or the track's end
  stay put, as they mark the recording's edges; it refuses rather than shrink
  a span below the shortest a span can be.
**Rejected.** *Storing the delay in the file:* it belongs to the listener's
headphones, not to the analysis, the way `sourceOffset` belongs to the video;
a reader on wired headphones would be thrown off by it. *Folding the repair
into `sourceOffset`:* it would line the analysis up with this video only, and
the offset resets on relinking to another source; the marks themselves are
what's late. *Calibrating by tapping along to clicks:* it measures the
headphones plus the analyst's own habit of tapping early or late, which their
wired marks already carry, so the habit would be taken off twice. *Reading the
delay from the browser* (`AudioContext.outputLatency`): it reports Web Audio's
latency at best, unreliably for Bluetooth, and nothing for the YouTube player.
**Open (the maintainer's call):** whether the read-only embed offers the
setting to readers; for now it applies there when this browser has it on, but
the panel is only in the editor. Named profiles (wired, AirPods …) if
switching one delay on and off proves too coarse.
lib/listeningDelay.ts (`PlayheadClock`, `shiftAllTimes`);
hooks/playheadClock.ts; the two player hooks; components/HeadphonesPopover.tsx;
`ShiftAllTimes` in DocumentSettingsDialog; `src/test/listeningDelay.test.ts`.

---

## Speed and Delay in One Settings Menu (2026-11-27)

*From the UI review after the headphone delay landed: the play bar held up to
eleven items. The maintainer: "I would actually advocate for putting the speed
multiplier in a deeper settings menu like it is on YouTube with a custom
option for someone wanting to slow it down even further to do some
microtiming." On the embed: "a good idea … but it should be quiet."*

**Decision.** A ⚙ at the end of the play bar opens **playback settings**:
- **Speed** (a submenu): 0.25×, 0.5×, 0.75×, Normal and 1.25×, and a
  **custom** speed by slider or typed, in steps of 0.05. On YouTube it runs
  0.25–2×, as YouTube plays nothing slower; on an audio file, 0.1–2×. When
  YouTube rounds a speed it doesn't offer, the menu shows the speed it
  actually plays (`onPlaybackRateChange`).
- **Headphone delay** (a submenu): the panel that was the Delay button.
- **Video** (editor only): in the corner or below the play bar, the former
  dock button.
- **Change source…** (editor only): the former link button.
- **Nothing changes playback out of sight:** a speed other than 1× is written
  beside the ⚙, and a dot marks the delay while it's on.
- **In an embed** and the reading view, the ⚙ holds speed and delay only. In
  an embed it's quiet: no dot, only the speed when it isn't 1×.
The play bar keeps Rewind, Play, the Space label, the seek bar and time,
Metronome, Video ↓ and the source prompts (Link, Locate). Metronome stays out
because it's worked by key while it plays, and its on-dot matters.
**Reverses** "Playback rates are 0.5×, 0.75×, 1× and 1.25×" (Player Chrome,
Phase 0.3), which left out 0.25× as rarely needed and badly distorting: for
microtiming, a slow, distorted pass is the point.
**Rejected.** *Speed as a fifth play-bar control beside the delay:* both are
set now and then, not worked while playing. *Hiding the speed entirely
inside the menu:* a slowed track with nothing showing is a trap; YouTube
shows nothing, and that's the part not copied.
lib/playbackRate.ts; components/PlaybackSettingsMenu.tsx,
HeadphoneDelayPanel.tsx; PlayerDock; `src/test/playbackSettings.test.tsx`,
`playbackRate.test.ts`.

---

## Speed Keys and Tape-Style Slowing (2026-11-28)

*From the maintainer, choosing among suggestions for this pass: speed keys
"use the YouTube options", and a switch to slow an audio file without
keeping its pitch.*

**Decision.**
- **Shift+< and Shift+>** step the speed as YouTube's player does: by 0.25×,
  from 0.25× to 2×, and on an audio file one step further down, to 0.1×. A
  custom speed steps to the nearest step past it. A toast names the new speed.
  They work wherever the player does, the reading view included.
- **The metronome's bigger nudge moves** from Shift+, and Shift+. (which are
  < and >) to **Alt/Option with , and .**, read by physical key, since Option
  changes the character typed on a Mac. Shift still takes the tempo's bigger
  step ({ and }).
- **Keep pitch** (Speed submenu, audio files only, on by default, remembered
  in this browser): off, slowed audio plays lower, like tape. Keeping the pitch
  stretches each sound, which blurs its attack, and the attack is what
  microtiming listens for.
- **Not for YouTube:** its player always keeps the pitch. Its embed API has no
  setting for it, and the video element inside its frame is out of the page's
  reach. The Speed submenu says so and points to linking an audio file of the
  recording.
**Why the keys and not others:** YouTube's are the ones the hand already
knows. The nudge was the newer, rarer binding, used only with the metronome
on.
lib/playbackRate.ts (`stepRate`); store/beatMatch.ts (`beatMatchKey`);
PlayerDock; `uiStore.keepPitch`; useAudioPlayer; PlaybackSettingsMenu;
HelpDialog; `src/test/playbackRate.test.ts`, `beatMatchKey.test.ts`,
`playbackSettings.test.tsx`.

---

## Google Drive Links Through a Drive-Only Proxy (2026-11-28)

*From the maintainer: "I think I want to do it Server-side Proxy," for the
Google Drive API key.*

**Decision.** Strata reads Google Drive share links. A Vercel function,
`GET /api/drive?id=<file id>` (`api/drive.ts`), fetches the file from the
Drive API with a key kept in the `GOOGLE_DRIVE_API_KEY` environment variable,
which never reaches the browser. The app turns a Drive link
(`/file/d/<id>/…`, `/open?id=`, `/uc?id=`) into that address when it fetches;
the shared link keeps the Drive address, as for the other hosts. The function
reads nothing but Drive, by file id; an API key opens only files shared with
"Anyone with the link"; it passes on only a JSON object under 5 MB; and
Vercel's cache keeps a file 60 seconds, so a link a class opens at once costs
one Drive read. It sends no CORS header, so other sites' pages can't use it.
Without the key the function says Drive isn't set up. A Drive link with no
file in it (a folder) is declined in the Share dialog.
**Changes.** "Link-Only Through the Beta" (2026-11-23) rejected a Google API
key; this replaces that part. Its other rejections stand: no general fetch
proxy and no Strata-hosted files.
**Why.** Drive is where many scholars keep files. A key in the browser would
be public in this repository and in every page load, open to anyone's quota.
On the server it is one secret in Vercel's settings. Reading only Drive, by
id, keeps the function from becoming the open relay the earlier ruling
turned down.
**Setting it up.** In Google Cloud, enable the Google Drive API, create an
API key and restrict it to that API. Add it to the Vercel project as
`GOOGLE_DRIVE_API_KEY`. `npm run dev` doesn't run `api/`, so Drive links work
on Vercel deployments (or `vercel dev`), not the plain dev server.

---

## A Smaller First Vocabulary (2026-11-28)

*Approved by the maintainer on 2026-11-27, option (a) of three: hide every
library whose definitions haven't been read, and release each one as it is.*

**Decision.** Each library in `lib/vocabulary.ts` carries `released`. The beta
releases four: General, Pop/Rock, EDM and Form letters, about 30 terms. The
others (Song form, Common practice, Jazz and the fifteen packs) stay in code,
unchanged, but are hidden: out of the Type picker, the Libraries dialog, the
layer's Library menu and search. Common practice and Jazz come next; Song
form waits on the form-types question; the packs follow the beta.
**What a hidden term still does.** A file that already uses one opens as
before: the term keeps its name and definition, lists among the file's types
in the picker, and can be picked again from there. A layer whose `library`
names a hidden library keeps that choice in its Library menu, but nothing is
suggested from it. The file's own terms and imported packs are untouched.
**Why.** A term added later costs nothing; a term taken away later breaks the
files that use it. About 200 terms had only draft definitions, none yet read
by the maintainer. The beta's walkthrough and its first analysis need only
EDM and Pop/Rock, so the list starts with what has been read and grows.
**Options turned down.** (b) Release the seven built-in libraries and hide
only the packs: about 110 terms to read first. (c) Release everything,
marked as draft definitions: a draft term that later changes meaning is the
breakage this avoids.
**Releasing a library** is one line in code, `released: true`, once its
definitions are read, plus the matching change to the ruling above.
lib/vocabulary.ts (`released`, `OFFERED_LIBRARIES`, `isOffered`,
`libraryChoices`); lib/typeSuggestions.ts; TypePicker; LibrariesDialog;
LayerSettingsPopover; QuickEntryBar; `src/test/vocabulary.test.ts`.

---

## Several Widgets in One Figure (2026-11-28)

*Approved by the maintainer on 2026-11-27, option (c) of three. Earlier, on
2026-11-23: "seems bad to have each SVG just be separate, right?"*

**Decision.** Export has a checkbox per widget, starting from the ones the
editor shows. The chosen widgets stack in their on-screen order over one
shared time axis, with the same gap between them as between the blocks on
screen. A **Separate files** switch, offered once two widgets are chosen,
saves one SVG or PNG per widget instead, each with the same range, width and
side margins and its own axis, so they line up when placed one above the
other. The PDF is always the stacked figure, with commentary after it as
before. Tempo exports for the first time: each chosen tempo layer is a row,
drawn with what its View menu shows, its scale labels written as SVG text.
**How.** Each block draws its part of a figure in range coordinates
(`segmentsFigurePart`, `tempoFigurePart`); `widgets/exportFigure.tsx` adds the
margins, the clip to the range, the gaps and the axis. The tempo drawing moved
into a pure figure (`widgets/tempo/figure.tsx`) that the editor and the export
share, as the Segments figure already was. File names: a widget alone keeps
its own (`-segmentation`, `-tempo`); a stacked figure is `-figure`.
**Options turned down.** (a) Stacked only: an analyst laying out a paper
often wants each part separately, and the same drawing code makes both. (b)
Separate files only: the analyst would have to line them up by hand, which is
what the 2026-11-23 remark objected to.
**Changes.** Vision §7.6 called multi-widget export version 2; Tempo, a
second drawn widget, moved it into the beta.
widgets/exportFigure.tsx; widgets/segmentation/exportSvg.tsx;
widgets/tempo/exportSvg.tsx, figure.tsx, theme.ts; ExportDialog;
`src/test/exportFigure.test.ts`.

---

## The Texture Widget Is Called Streams (2026-11-28)

*From the maintainer: "Streams is good."*

**Decision.** The planned instrumentation, texture and timbre widget (vision
§6.3, "Instrumentation / Layer Widget") is called **Streams**. Each row is a
stream, one strand of the sound (a kick, a bass, a lead vocal, a riser, a
melody), on while it sounds. Its widget type will be `"streams"`. Nothing is
built yet; its design comes next.
**Why.** Segments answers where in the form a moment is; this widget answers
what is sounding then. "Stream" is the term auditory scene analysis uses for
sounds the ear groups into one strand (Bregman), which is what a row holds,
whether an instrument, an effect or a melody. "Layer" already names Segments'
rows. "Texture" is too broad: it describes how the strands combine, which is
the whole widget, not a row. "Instrumentation" leaves out effects and melodies,
which aren't instruments.
**Options turned down.** Texture, Instrumentation, Arrangement, Parts.
docs/roadmap.md; vision §6.3.

---

## A Definition for Your Own Types (2026-11-28)

*Approved by the maintainer: "yes, go ahead with the definition line."*

**Decision.** When you add a type of your own in the Type picker, Strata asks
"What does it mean?" in one line before adding it. The answer goes in the
term's `description`, which the format already has; you can leave it empty
and add the type without one. Letters (A, B′) ask for nothing: they mean the
same in every file. The definition shows as the term's tooltip in the picker.
**Why.** Two analysts can each make a "riser" and mean different things, and
both files would store the same id and label. A corpus that gathers their
files needs something to tell the two apart, and a definition is the
cheapest thing that does. It can only be asked for when the term is made:
asked later, nobody goes back to fill in fifty terms. It comes before the
beta because files made then keep whatever they were made with.
**Who made a term** needs nothing new: a file's own terms share the file's
optional `analysisAuthor`, and an imported pack's terms record their
`source`. A field per term was considered and turned down as redundant.
**No format change.** `description` was already optional on every term.
TypePicker; `src/test/typePickerDefinition.test.tsx`;
schema/strata-schema-reference.md.

---

## Files Named by Title and Artist (2026-11-28)

*From the maintainer: "save files need to be in the format of
[title]_[artist].strata - right now it only saves title".*

**Decision.** The name Strata suggests when saving is `[title]_[artist].strata`,
for example `opus_eric-prydz.strata`. Each part is lowercase with hyphens
between its words, accents dropped ("Beyoncé" becomes `beyonce`); an underscore
separates title from artist, so the two can be told apart; several artists
join with hyphens. With no artist it is the title alone, and with neither,
`strata`. Exports start with the same name (`opus_eric-prydz-figure.svg`,
`opus_eric-prydz-commentary.html`).
**Why.** Analyses of the same title by different artists (covers, remixes,
two songs called "Alive") no longer collide in a folder, and a file says what
it holds before it is opened.
lib/fileIO.ts (`fileBaseName`); `src/test/fileBaseName.test.ts`.

---

## Streams, Designed (2026-11-29)

*From a design session with the maintainer, with two rounds of sketches on an
analysis of Eric Prydz's* Opus.

**Decision.** The spec is `widgets/streams.md`; the widget is built after the
maintainer approves it. What it settles:
- **Each stream is a layer** (`type: "streams"`), named from the vocabulary,
  its spans never overlapping. Drawing a span over another opens a new
  stream of the same type ("Riser 2").
- **A span carries keyframes of prominence and depth**, each held or ramped.
  Thickness draws prominence ("how loud or salient"), colour strength draws
  depth ("front or back of the box", the sound-box's depth axis). The
  maintainer: "I can read both at once."
- **Values are stored from 0 to 1.** The steps offered are 3 by default, 5,
  or a custom count. The maintainer: "Why lock people in?" Storing 0–1 keeps
  files comparable whatever count each analyst chose.
- **Groups are optional**, each one colour family, its streams in shades.
- **Ends attach to moments** (Segments' boundaries and other streams') and
  move with them; an end near a moment can be **left short** on purpose, as
  before a drop, which the file records and the near-miss mark respects.
- **Attached dots and near-miss marks show only while editing; the guides
  from a Segments layer are a switch**, and ends snap to them.
**Held.** A second, rhythmic parameter (8ths becoming 16ths), until analyses
show what it should measure; Moore's functional layers as a second grouping.
**Why.** AuraLayer, the nearest tool, draws presence with a slope or a
gradient and leaves names and groups to free text and spacing. Streams keeps
its proven drawing and adds what a corpus needs: names from the vocabulary,
groups as data, values that compare across files, and ends tied to the form.
widgets/streams.md.

---

## The Widget You're Editing (2026-11-29)

*Changed on 2026-12-29 by "Tools Reach Across Widgets": a click on a Segments
section no longer leaves Streams, and a key Streams doesn't use goes on to
Segments.*

*From the maintainer: "We're going to run out of keys if we consider all
widgets so we need a functional 'I'm editing this widget' feature to give more
flexibility (and clearly showing it too!)"*

**Decision.** One widget at a time is **the widget being edited**
(`uiStore.activeWidget`). A click anywhere in a block makes it the one, and so
does selecting something in it. Its frame takes a 2 px outline in the ink
colour and an **Editing** tag beside its name; the others keep their plain
frame. The tag shows only when there is more than one block to tell apart.
(Since 2026-12-26, ⋯ and Hide are the exception: "Tools in the Name Bar".)
A widget's keys work only while it is the one: while Streams is, B, the
arrows, R and Delete are Streams' (`widgets/streams/keys.ts`), and Segments'
B, R and span navigation stand down. Keys that belong to the whole app
(Space, J, K, L, M, T, undo, save) work whichever widget it is.
**Why.** Each widget wants the same few keys: B to mark, the arrows to adjust,
R to refine. Without a single owner they would collide, or each new widget
would take a rarer key. A visible owner makes the same key mean the obvious
thing in each block.
**Rejected.** *A key prefix per widget:* slower to type while listening.
*Keys by where the mouse is:* invisible, and wrong whenever the pointer rests
on another block.
uiStore (`activeWidget`, `setActiveWidget`, `selectStream`); WorkArea;
StreamsBlock (`EditingTag`); PlayerDock; App; HelpDialog.

---

## Streams, Built (2026-11-29)

*The maintainer, approving the spec and answering its open questions: "Wet and
dry can work for depth. Yes to same 3/5 divide. Yes, the one you pick (and you
should be able to switch easily. Bars create granularity but phrases are
probably better for quick entry)", and "remember that commentary could be
attached to these as well."*

**Decision.** Streams is built from `widgets/streams.md`, as format layer type
`streams`, with:
- **depth as heard distance**, dry and close (front) against wet and far
  (back), so it stays apart from prominence;
- **3, 5 or a custom step count** for prominence and depth together, set in the
  tool row; values stay 0 to 1 in the file;
- **guides from a Segments layer** picked in the tool row, starting on the
  visible layer whose median span is nearest 15 seconds (phrase length);
- **stream spans in the commentary namespace**: they take commentary in the
  one editor, get slugs from their labels, and join the commentary stack
  while they play if they have any;
- **a wider built-in list of stream names** across popular, electronic and
  orchestral instruments, ten families, still a proposal to review;
- **an empty block** from Add widget, its first stream named by the analyst.
**Not yet** (spec §8), built the same day ("Streams: Moving, Retyping and
Reordering"): moving a whole span, changing a stream's type after it is made, reordering
by dragging.
lib/streams.ts; widgets/streams/ (StreamsBlock, StreamSpanPanel, figure,
theme, keys, exportSvg); documentLoad (`readStreamsLayer`); the schema's
`StreamsData`, `StreamSpan` and the Streams block's `groups` and `steps`;
`src/test/streams.test.ts`.

---

## Attached Stream Ends Follow (2026-11-29)

*The maintainer: "go ahead with the attached ends."*

**Decision.** When an edit moves a Segments boundary (a drag, a typed time, a
re-tap, Normalize, Fit to the grid, a change of length in bars), every stream
end that sat exactly on it moves to where it went, and the span's keyframes
stretch with it. It happens in the store's one write path
(`followMoments`), so every way of moving a boundary is covered, and it
lands in the same undo step as the move. An end stays put when another
Segments boundary is still at the old time (the moment didn't go anywhere),
when it was left short on purpose, or when following would overlap the next
span or leave it under 0.1 s. Loading a file and undo don't run it.
**Why.** The spec promised it (§5.2): a riser that ends on the buildup's end
should stay there when the buildup is re-tapped. Doing it once, after every
write, is what "Shared Moments Move Together" does for Segments layers, and it
can't miss a code path.
**Not yet.** A stream's end doesn't carry another stream's end, or a Segments
boundary; Streams follow Segments.
lib/streams.ts (`followMoments`); documentStore (the wrapped `set`);
`src/test/streams.test.ts`.

---

## UI Pass After Streams (2026-11-29)

*A review the maintainer answered after Streams added a third block: 71
controls were on screen with Segments and Streams open. Then: "the collapse
of the names needs to be universal across widgets. Anything that is shared
should be in a shared space."*

**Decision.**
- **What every block shares sits on the ruler under them.** The names'
  collapse moves to the ruler's left cell, under the names column, and
  collapses every block's names at once; zoom moves to the ruler's right end,
  over the axis, so the ruler stays as wide as the blocks. The reading view's
  bar above the diagram goes with them; it shows only the chips for layers
  the reader hid.
- **A block's tool row shows only while it is the widget being edited.** The
  others show their name bar alone, so the tools on screen match the keys
  that work.
- **A block's bar keeps a hide icon and one ⋯** holding its settings (when it
  has any), Move up, Move down and Remove, in place of four icons.
- **Streams:** how finely prominence and depth are marked, and the guides'
  layer, move to its ⋯; the tool row shows Prominence, Depth and Ramp only
  with a span selected; the Inspector's keyframes become a list (Ramp and
  Remove only). The count reads **Mark prominence and depth in** 3 steps, 5
  steps or Other, with a number field; the maintainer turned down "Levels"
  ("it needs to read what is actually being done").
- **Kept:** Segments' Boundary B and Marker M buttons (rejected: they stay as
  the keys' reminders). The guides start on.
**Changes.** "Where Controls Live" (2026-11-26) put zoom and the collapse in
the Segments bar; this moves them to the ruler.
WorkArea (`BlockControls`, the ruler row); `components/EditingTag.tsx`;
TempoBlock; StreamsBlock (`StreamsSettings`); StreamSpanPanel.

---

## A Warning Before Removing Analysis (2026-11-29)

*From the maintainer: "I should make sure that the remove function for a widget
has a big warning if there is any destruction of data happening."*

**Decision.** Removing a widget (its ⋯ › Remove) or a stream (its ⋯ › Remove
stream) opens a warning when it would delete analysis: a modal dialog titled
"Remove …? This deletes analysis.", the count of layers and spans that go in
a red box, a line on the commentary attached to them, and a note that Undo
brings it back and saved copies keep it. Its buttons are **Keep it** and a
red **Delete …**. When nothing an analyst made would go (an empty stream, a
tempo layer, whose values are read from the bars), it removes at once. Either
way, commentary on a removed span is kept, re-attached to the stretch of time
the span covered, as when a span is deleted in Segments.
**Why.** Remove sat in a small inline confirm, the same weight as renaming. A
widget can hold an analysis's worth of work, and one click took all of it.
**Rejected.** *Typing the widget's name to confirm:* heavy for something Undo
restores.
components/RemoveWarning.tsx; lib/streams.ts (`removalCost`, `losesData`);
WorkArea (`BlockControls`); StreamsBlock (`StreamMenu`); documentStore
(`removeWidget` and `applyStreams` keep commentary).

---

## Streams: Moving, Retyping and Reordering (2026-11-29)

*The maintainer: "go ahead with the rest of the streams list."*

**Decision.**
- **A span moves whole** when its body is dragged: its length and keyframes
  go with it, it stops at its neighbours and the track's ends, and whichever
  end lands nearer a moment snaps to it (Alt keeps it free). A click without
  a drag only selects it.
- **A stream's type changes** from its ⋯ (What it is), from the built-in list
  or the file's own names; its name follows unless the analyst gave it one of
  their own.
- **Streams reorder by dragging their names:** onto another stream to go just
  above it (joining its group), or onto a group's heading to join that group.
  Group headings drag onto each other to reorder groups.
lib/streams.ts (`moveStreamSpan`, `setStreamType`, `moveStreamBefore`,
`moveStreamToGroup`, `moveGroupBefore`); StreamsBlock.

---

## Code Health Pass (2026-11-29)

*The maintainer approved the pass, its one new dependency, reshaping this
log and deleting emptied files: "I approve of the new dependency, reshaping
the decisions log, and deleting old files."*

**Decision.** A pass that changes no behaviour, only where code lives and
how it's checked:
- **One key router.** Every keyboard shortcut registers with
  `store/keyRouter.ts` (`registerKeys(scope, handle)`), scoped to the whole
  app or to the blocks whose keys they are (`SEGMENTS_KEYS`,
  `STREAMS_KEYS`). It runs one window listener, in registration order, and
  skips a block's keys unless that block is the one being edited. It
  replaces separate listeners in PlayerDock, App, QuickEntryBar and
  NormalizePanel, and the `activeWidget` checks that each had made by hand.
  The Help page keeps its own listener, since it has to stop every other
  key while open.
- **The store's standing rule has its own module.** `store/followMoments.ts`
  (`withFollowingMoments`) wraps every write so attached stream ends follow
  a moved Segments boundary. The store's types are in `store/documentTypes.ts`
  and its pure helpers in `store/documentOps.ts`.
- **WorkArea's parts have their own files** under `components/workArea/`.
- **One copy of each shared helper:** `lib/xml.ts` (`escapeXml`) and
  `lib/typing.ts` (`isTypingTarget`, true in a text field).
- **Browser tests.** `@playwright/test` drives the editor in Chromium on the
  demo analysis (`e2e/*.e2e.ts`, `npm run test:e2e`). They run locally, not
  in CI, to keep CI quick and cheap.
- **This log keeps the rulings, the index and the November entries;**
  earlier ones moved unchanged to `decisions-archive.md`, every link
  rewritten to where its entry now is.

**Why.** Six strain points had built up: a 1,600-line store, a 1,070-line
WorkArea, twelve keydown listeners each deciding for itself when to act,
duplicated helpers, no test that a gesture works in a browser, and a
7,000-line log every session had to read.

**Rejected.** *Running the browser tests in CI:* they start a dev server and
a browser on every push; worth revisiting once they catch a real
regression. *Coverage reports:* a second dependency, for numbers a count of
which modules the tests import gives well enough.

store/keyRouter.ts; store/followMoments.ts; store/documentTypes.ts;
store/documentOps.ts; components/workArea/; lib/xml.ts; lib/typing.ts;
e2e/; playwright.config.ts; docs/decisions-archive.md.

---

## Feedback Without an Account (2026-11-29)

*The maintainer: "Can we use the same form on my Contact Us page on the site
and add an option for Strata? But I also want to have the GitHub option
available too."*

**Decision.** The Help menu has **Send feedback** above **Report an issue**.
It opens the contact form on devinchaloux.com with Strata picked as the topic
(`?topic=Strata`), and the Strata version and browser go in a hidden field
the message carries (`&context=…`). The Help page's footer offers both.
Report an issue still opens the GitHub issue form.

**Why.** The first people to use Strata are friends analysing their own
tracks, and most of them have no GitHub account. The site already has a form
that emails the maintainer, so Strata needs no form service of its own.

**Rejected.** *An email link:* it shows an address to scrapers, and the
message arrives without the version unless the person keeps it. *A second
form for Strata alone:* one inbox is easier to keep up with.

lib/issues.ts (`feedbackUrl`); App (Help menu); HelpDialog. The form itself,
and its `topic` and `context` parameters, belong to the site.

---

## Release Hygiene (2026-11-29)

*The maintainer, before friends start using Strata: "prep for update hygiene
when I go live with this", then: "main stays live, src-only CI, dot on
Help — go ahead".*

**Decision.**
- **`main` stays live.** A merge is a release, as before ("Releases and Open
  Tabs"). Changes people will notice wait for a batch rather than shipping
  one at a time. A `release` branch, with `main` as staging, was considered
  and left for when there are more users and more than one person shipping.
- **Versions and notes.** Each release raises `version` in `package.json`
  (0.2.0 is the first for friends) and adds its notes to `lib/releases.ts`
  and `CHANGELOG.md`. A test keeps the three in step. Help opens with
  What's new for the latest release. The Help menu shows a dot until Help
  has been opened since that release, remembered in the browser. A first
  visit shows the dot too, which only points a newcomer at Help.
- **Saved files must keep opening.** `src/test/compat/` holds a file from
  every format version, and every run opens each one. Each must load with
  no notices, pass the schema, keep every span and survive a save. A format
  change adds its own sample.
- **Errors can be sent.** The error screen has **Send this error to us**,
  which opens Send feedback with the error message in front of the version
  and browser.
- **Browser tests run in CI** (`.github/workflows/e2e.yml`) on pull requests
  into `main` that change `src/`, `e2e/`, `public/` or the lockfile. This
  reverses the Code Health Pass's "locally, not in CI". It isn't a required
  check unless the maintainer makes it one in branch protection.
- **The routine is written down:** `docs/developers.md` → Releasing,
  rollback included.

**Why.** Friends' files are the one thing a release can't take back. Nothing
tested that a file saved months ago still opens, every merge went live with
no word of what changed, and a crash reached the maintainer only if someone
wrote in.

**Rejected.** *A toast on each update:* it would interrupt someone
mid-analysis. *Browser tests on every push:* they cost Actions minutes for
branches that never become pull requests.

lib/releases.ts; CHANGELOG.md; store/uiStore.ts (`whatsNewSeen`); App (the
dot); HelpDialog (What's new); ErrorBoundary; lib/issues.ts (`feedbackUrl`
takes an error); src/test/compat/; .github/workflows/e2e.yml;
docs/developers.md → Releasing.

---

## Lining Up Either Way (2026-11-29)

*From the maintainer, fixing an analysis whose bars he re-tapped on speakers
after marking them over Bluetooth: the phrase boundaries over the re-tapped
bars sat up to 65 ms off the bar lines, and his phrase marks were the more
careful ones. The amber mark could only move the phrase onto the bar.*

**Decision.** The amber near-miss mark's menu also works the other way. Under
**Move onto the Bars line** and **Line up Phrases with Bars (N)** it offers
**Move the Bars line here**, which moves the finer layer's line onto this
boundary, and **Line up Bars with Phrases (N)**, which does that for every
near miss between the two layers. Edges that share the moved line move with
it, as any boundary move does ("Shared Moments Move Together"). One undo step
each. When the finer layer is locked, the two aren't offered, since its line
wouldn't move. Two near misses of one line move it once, onto the nearer.

**Why.** Which mark is right depends on how each layer was marked, not on
which layer is finer. Bars are usually tapped more carefully than the phrases
over them, so that stays the first offer, but a layer re-tapped in a hurry, or
on another device, can be the rougher one.

`lineUpOnto` in the store; `NearMissMarks` in SegmentLayers;
`src/test/nearMisses.test.ts`. Amends "Shared Moments Move Together".

---

## Normalize Holds Chosen Lines (2026-11-29)

*Same analysis: once the bars sit on the phrase lines, Normalize should even
out the bars between the phrases and leave the phrase moments where they are.
It kept only the run's two ends.*

**Decision.** When other layers have lines on some of the run's inner
boundaries, the Normalize strip shows **Hold**, then a chip per layer with how
many boundaries it shares ("Phrases (10)"). A held layer's lines stay exactly
where they are, and the bars between them are evened out. None is held until
chosen.
- **Smooth** solves the same smoother with the held boundaries fixed, so the
  curve runs through them.
- **Steady** makes each stretch between held boundaries steady at its own
  tempo.
- **Steady between ramps** fits the map, then takes each held boundary's move
  off again, shared out in a straight line over the bars up to the next one.

The preview, the figures and Apply all use the held result. Boundaries that
move still carry the edges that share them ("Shared Moments Move Together").

**Why.** A layer shares lines with the bars for two reasons: someone marked it
carefully, or it was built from the bars and copies their scatter. Only the
analyst knows which, so Strata asks per layer. Holding everything shared
would freeze the noisy bars along with the good lines. On the analysis that
prompted it, an alternative grouping shared six lines with raw bars and none
with the phrases.

`smoothTimes`, `smoothAnchored`, `holdBoundaries` and `heldIndices` in
lib/normalize.ts; `sharedLines` in lib/linkedBoundaries.ts; `normalizeBars`
takes `holdLayerIds`; `NormalizePanel`; `src/test/normalize.test.ts`.

---

## Opening to Save Back Starts Editing (2026-11-29)

*From the maintainer: when he opens one of his own analyses from the page
that keeps them, he wants it open for editing.*

**Decision.** A link that can save back (`?src=…&return=…`, opened by the page
that keeps the file; "Saving Back to the Page That Opened Strata") opens the
analysis in the editor. Every other shared link still opens in the reading
view ("Sharing by Link"), and Reading view in the app bar still switches.

**Why.** Saving back only works for the analyst whose page holds the file, so
they opened it to work on it. A reader following a shared link still lands
on the reading view.

`openShared` in App.tsx.

---

## Renaming Your Own Stream Terms (2026-11-29)

*From the maintainer: he added "Synth Arp" as a stream of his own before
noticing the built-in names capitalize only the first word, and had no way
to change it.*

**Decision.** A stream whose type is one of the file's own terms shows that
term's name in its ⋯, under What it is, as a field: "This file's term,
renamed everywhere". Changing it renames the term. Its id stays, since files,
queries and links refer to the id, and every stream still named after the
term takes the new name. A stream the analyst named otherwise keeps its
name. Built-in terms can't be renamed, and the stream's own Name field is
unchanged.

**Why.** A term typed in a hurry shouldn't be fixed for good, and renaming
each stream by hand would leave the term's old name in the file's list.

`renameStreamTerm` in lib/streams.ts; the stream's ⋯ in StreamsBlock;
`src/test/streams.test.ts`.

---

## Streams From the Sections (2026-11-29)

*From the maintainer, after starting Streams on a nine-minute analysis: "I
need quick draw stuff for Streams based on the segmentation I've already
made because I don't want to have to listen to a whole 9 minute piece x 10
for each stream." Also: Streams needs to snap to the guides, to break a
stream at chosen points to change its prominence, and fewer dimensions until
analyses show what the second one should stand for. He approved the plan
below on 2026-11-29.*

**Decision.**
- **Snap to the guides.** The guides come from one or more Segments layers,
  chosen with checkboxes in the block's ⋯ (default: the layer nearest
  phrase length, as before). With Guides on, a dragged end snaps within
  12 px to a guide line or another stream's end, and a B tap within 0.35 s.
  Bar lines and other layers' lines no longer compete. With Guides off,
  snapping is as before: every moment, 6 px, and 0.12 s for a tap. The
  near-miss marks follow the same targets.
- **Paint spans.** A cell is the stretch between two guide lines (the
  track's start and end close the first and last). **Paint › Spans** (or P)
  turns painting on. A click in a stream's row fills that cell, and a drag
  fills every cell it crosses. Starting on a filled cell clears instead. A
  fill joins the spans it touches, unless one carries a label, an annotation
  or commentary, which the fill stops against. A cleared cell cuts back the
  spans across its edges and splits one that runs across it. Esc or pressing
  Spans again stops painting. One undo step per click or drag.
- **Paint prominence.** Paint's numbered steps set prominence for exactly
  the cells clicked or dragged inside a span: a keyframe at the cell's start
  with the step, and one at its end giving back what was there.
- **Split.** With a span selected, **Split** (or S) cuts it at the playhead,
  and **Split at guides** at every guide line inside it. The first piece
  keeps the span's id, so its label, slug and commentary stay with it. Each
  later piece starts with the sound at its start.
- **Depth is set aside.** No control, key or panel offers it, and streams
  draw at full colour strength. The format still has `depth`, files keep
  their values, and the gradient drawing is still there: `DEPTH_SHOWN` in
  lib/streams.ts brings it all back.

**Why.** Setting up was the slow part. Each stream meant listening through
the whole piece, and its ends landed on the nearest bar line instead of the
section the analyst meant. The form is already marked in Segments, so a
stream can be laid out from it in clicks, and listening is then for checking
and adjusting. Prominence changes come at the sections' lines far more
often than anywhere else, so painting them by cell matches how they're
heard. Depth goes until analyses show what it should mean.

**Open.** The definition of prominence is the maintainer's to word. The
working text (Help, `widgets/streams.md` §5.4) says how much a stream stands
out, by its level and how much it draws the ear, for him to confirm or
change.

lib/streamPaint.ts; `streamGuideLayerIds` and `streamPaint` in the UI
store; StreamsBlock (PaintControls, SplitMenu, the canvas); widgets/streams
keys.ts; `depthStops` in widgets/streams/theme.ts; `DEPTH_SHOWN`;
`src/test/streamPaint.test.ts`.

---

## Streams UI Pass (2026-11-30)

*Strata's UI review after a set of tools lands, here the paint-and-snap pass
("Streams From the Sections"). The maintainer approved all twelve
proposals on 2026-11-30.*

**Decision.**
- **The tool row** is + Stream, **Fill sections** (was Paint › Spans; P),
  **Prominence 1 2 3**, **Split ▾** (with a span selected), a one-line hint,
  and the **Guides** chip.
  - **One set of prominence steps, used as a brush.** A step paints that
    value on the sections clicked or dragged inside a span; ↑ / ↓ set it at
    the playhead. The second row of steps, which set the value at the
    playhead, is gone.
  - **Split ▾** holds At the playhead (S) and At the guides (n).
  - **Ramp leaves the row.** R and the span panel's Ramp checkbox stay.
  - **The Guides chip** ("Guides: Phrases ▾") turns the guides on or off and
    picks their layers. That choice leaves the block's ⋯.
  - **The hint** reads "Fill sections, drag in a row, or press B to start
    and stop".
- **Section names along the top.** While Streams is being edited with Guides
  on, a thin strip above the first stream names the sections. They come from
  the coarsest guide layer with names on at least half its spans, else the
  coarsest such layer that isn't the bar layer. The reading view and exports
  leave it out.
- **A new Streams block goes just under Segments**, so the section shapes sit
  right above the stream rows. A file that names its own order keeps it.
  ⋯ › Move Streams up still moves it.
- **A stream's ⋯:** New group is the Group list's last row, "New group…",
  which asks for the name. The always-open field goes.
- **The span panel:** Ends shows only for an end the amber mark flags, or one
  already left short. Notes is one line, "Add a note", until there is a
  note. The hint under the keyframes reads "Paint a section, or press ↑ / ↓
  at the playhead".

**Why.** After the paint pass, the row held two sets of 1 2 3 doing
different things, two split buttons and a ramp button, and ran nearly the
width of the screen. Painting by section is now the main way in, so it gets
the row, and what the playhead does moves to the keys. The guides drive both
snapping and painting, so their layers belong where they're changed.

StreamsBlock (ToolRow, PaintControls, SplitMenu, GuidesChip, SectionStrip,
the stream ⋯); `stripLayer` in lib/streamPaint.ts; `widgetBlocks` and
`addStreamsWidget`; StreamSpanPanel; Help.

---

## Streams: Snapping, the Grid, and Splitting Where You Click (2026-11-30)

*From the maintainer, trying the Streams UI pass: "It doesn't snap to the
guides when you drag"; a press on a span's end dot while painting painted
instead of dragging; he wants to split at one chosen guide line, since
splitting at every one is no help with bars as the guide; and for music at a
steady tempo, the beat grid as a guide.*

**Decision.**
- **Snapping works.** `snapToMoment` began from the time itself, at distance
  0, so no moment could ever be nearer and nothing snapped: not a drag, not
  a B tap, with or without guides. It now takes the nearest moment within
  reach. The snap distances set in "Streams From the Sections" apply as
  written.
- **End dots drag while painting.** Fill sections, the prominence brush and
  split mode act on a span's body and on empty row space. A press on an end
  dot moves the end, as at any other time, and a press on the amber mark
  opens its menu.
- **Split at a guide line you pick.** Split ▾ gains **At a guide line I
  click**, a mode. Over a span, the guide line nearest the pointer is drawn
  solid, and a click cuts the span there. Esc, or the same row, turns it off.
  "At the guides" is renamed **At every guide line**.
- **The beat grid as a guide.** The Guides chip offers **Beat grid: bars**
  and **Beat grid: beats** (one or the other) beside the Segments layers,
  when the analysis has a grid. Their lines guide snapping, filling and
  splitting like a layer's.
- **The section strip has a row per guide layer.** Every guide layer with
  names on at least half its spans gets its own row, top to bottom as
  Segments shows them, with the layer's name beside it. It was the coarsest
  one only.
- **The section strip seeks.** A click on a name in the strip above the
  streams moves the playhead to that section's start; a double-click plays
  from there, as a click and double-click on a Segments span do.
- **Choosing from Add widget keeps focus on the new block.** The Add widget
  menu no longer hands focus back to its button as it closes. On a slow
  machine, that focus arrived after the new block's first menu (+ Stream) had
  opened, and closed it. It is the likeliest cause of two browser-test
  failures in CI that wouldn't reproduce locally.

**Why.** The snap was the point of the guides, and splitting at every bar
line would cut a stream into hundreds of pieces. A steady-tempo piece often
has a grid and no bar layer, and the grid already is its bars.

`snapToMoment` in lib/streams.ts; `GRID_BARS`, `GRID_BEATS`, `guideInside`
and the grid in `guideLines` (lib/streamPaint.ts); the canvas and SplitMenu
in StreamsBlock; `src/test/streamPaint.test.ts`; `e2e/streams.e2e.ts`.

---

## Normalize Reads in BPM (2026-11-30)

*From the maintainer, on Steady between ramps: "this is a really really
confusing screen to me and the switching between %/bar and BPM/bar is wild
to me." He approved the plan below on 2026-11-30.*

**Decision.**
- **One unit.** The strip and the tempo widget write each stretch in BPM: a
  steady stretch's tempo ("125.99 BPM"), a ramp's tempo where it starts and
  ends ("124 → 117 BPM", with a decimal when it moves less than 2 BPM). A
  ramp's curve, even BPM or even percent a bar, is still fitted; it shows
  only as a setting on its line ("curve: even %"), with its rate per bar on
  hover.
- **A summary, the map folded under it.** One line counts the stretches
  ("13 ramps · 1 steady · 1 as marked") beside **Show the tempo map ▾**. The
  map unfolds one stretch a line: its bars, its kind, its tempo, then
  **ends at bar N** with − and +, and **join with next** between two ramps.
  Hold sits on its own line above, and the figures on theirs.
- **Corners drag on the diagram.** Each amber corner line can be dragged to
  another bar line; it lands on the nearest, each side keeping two bars, as
  the − and + do. The strip owns the map, so the drag is a request it
  applies (`requestNormalizeCornerMove`).

**Why.** The map was laid out as one run of chips across two lines, and a
ramp's unit depended on which curve fitted it best. The analyst thinks of a
ramp as going from one tempo to another; the curve is a detail of the fit.

**Rejected.** *Choosing one curve for every ramp:* the better fit differs by
ramp, and forcing one would move bars further than tapping explains.

`mapText` in lib/tempoMap.ts; NormalizePanel; the corners in SegmentLayers;
`normalizeCornerMove` in the UI store; the tempo lane's labels
(lib/tempoLane.ts); `src/test/tempoMap.test.ts`; `e2e/normalize.e2e.ts`.

---

## Tempo-Map Corners on Another Layer (2026-11-30)

*From the maintainer, moving tempo-map corners on a DAW-made track: the map
put its corners between phrases, but tempo changes there land on the phrase
lines, "because those are landing points". He asked for it as an option:
"a toggle to snap the corners to a different segment."*

**Decision.** Beside the tempo map's summary, **Corners on** offers **any
bar** (the start, and the behaviour so far) or any layer that shares lines
with the run ("Phrases lines"). With a layer chosen:
- each proposed corner moves to the nearest of that layer's lines that
  leaves both stretches two bars or more, or stays where it is if there is
  none;
- a corner beside a bar kept as marked doesn't move;
- a dragged corner lands on the nearest such line, and − and + step from
  one line to the next.

Changing the choice starts again from the proposal.

**Why.** Where a tempo change lands is the analyst's reading of the music.
In a DAW track it is usually a phrase line, so the map should be able to put
it there. In a live recording, a ritardando can start mid-phrase, so it
stays a choice, and bars remain the start.

**Open.** A steady stretch's tempo is still fitted (125.99 where the track
is 126); typing an exact one waits on the maintainer.

`snapCorners`, `nearestAllowed` in lib/tempoMap.ts; NormalizePanel;
`src/test/tempoMap.test.ts`; `e2e/normalize.e2e.ts`.

---

## One Corner Choice for Every Tempo Map (2026-11-30)

*From the maintainer: with Normalize's corners on phrase lines, the Tempo
widget's map still showed its corners elsewhere.*

**Decision.** **Corners on** is one choice for the session
(`uiStore.mapCornerLayerId`), set from Normalize's tempo map or from the
Tempo widget's View ▾ (shown while Tempo map is). Normalize, the Tempo
widget's map and the tempo part of an exported figure all keep their corners
to it, the same way (`snapCorners`). It isn't saved in the file, as the
streams' guides aren't. A layer that has gone counts as any bar.

**Why.** The two maps are the same map, worked out from the same bars;
showing two sets of corners for one tempo reads as a contradiction.

**Rejected, for now.** *Saving the choice in the tempo layer's display
settings:* a format change for a choice that so far is made per session.
It can move there if analyses come to need it kept.

`mapCornerLayerId` in the UI store; `tempoView` takes the corner layer;
`CornersOn` in widgets/tempo/TempoMenus.tsx; NormalizePanel; the tempo
export; `src/test/widgets.test.ts`.

---

## Menus Keep Still (2026-11-30)

*From the maintainer: "there's a fluttering in the tempo view menu when
coming at tempo map from the bottom because of the change of size of the
explanation bar - and I hate it. Probably needs to be tweaked elsewhere
too. The scale menu tends to open down too and it's crunched on the
bottom."*

**Decision.**
- **The hint line holds three lines**, whatever it says (`MenuHint`, shared
  by every named menu: the named menus, Bars ▾, the Tempo menus and the
  reading view's View ▾). It used to grow and shrink with each row, so a
  menu that had opened upward moved under the pointer.
- **Menus keep clear of the play bar.** Every popover keeps 56 px free at
  the bottom of the window (the 48 px play bar and a margin), 8 px at the
  other edges, so one that wouldn't fit below opens upward instead.

**Why.** A menu that moves while the pointer crosses it can't be read or
aimed at, and the play bar is always there.

`src/components/MenuHint.tsx`; `PLAY_BAR_CLEARANCE` in
src/components/ui/popover.tsx; `e2e/normalize.e2e.ts`.

---

## Streams Are Made of Sections (2026-11-30)

*From the maintainer, analysing a nine-minute piece. A synth arpeggio ran
from bar 1 to bar 197, and setting it to the top step "changes it by
cell": painting with Bars as the guide left a change of prominence at every
bar line, and nothing set a whole stretch at once. Dragging streams should
feel like dragging Segments; grouping by drag didn't reach the end of a
group; there was no way to have no guides; the + Stream menu, all chips,
was hard to read. And: open and closed hi-hat, drum fills, pizzicato and
tremolo "should be marked a different way" than as streams of their own;
texture roles need "a better way"; sections inside a stream should be
"actual queryable data". He approved the design below on a review page on
2026-11-30, with three changes: a ramp starts at a point the analyst picks
inside a section; the Inspector keeps narrowing the timeline as it does,
since it shows all the work; and a way of playing can carry a fill pattern.
The built-in lists of names are his, from the same review.*

**Decision.**
- **A stream is made of sections, as a Segments layer is.** A stream span is
  a section: one prominence, a **way of playing** (`type`, such as
  pizzicato, open, fill) and a **role** (`role`, a new optional field, such
  as melody, countermelody, pedal point), with a label and commentary.
  Sections that touch are one strand; a gap is silence. A change of
  prominence is a section boundary. Neighbours that end up the same in
  everything after painting join into one, so a stretch at one level is one
  section.
- **A ramp** starts where the analyst chooses inside a section and runs to
  its end, into the next section's level or, at the end of a strand, to
  silence. The app keeps its end value true after every edit. R, the
  Inspector, the right-click menu and a ◆ handle on the strand set it.
- **Files from before** open with each change of prominence inside a span cut
  into a section of its own; the first keeps the span's id and words, the
  rest its way of playing and role. Nothing they sound like changes.
- **Where Streams and Segments do the same thing, they do it the same way.**
  Click selects (paused, the playhead goes there); double-click plays;
  Shift-click selects a run in a stream or adds one in another; ⌘ / Ctrl
  toggles; ← → move along a stream and ↑ ↓ between streams; B splits a
  section at the playhead (in a silent stretch it still starts one, and B
  again ends it) and Shift+B ends it; ⌘J merges; Delete deletes; the
  right-click menu splits, merges, sets prominence, playing and role, ramps,
  leaves an end short and deletes. An edge two sections share drags for
  both, Alt one alone, and a press on an edge selects nothing. A section's
  body drags its whole strand.
- **The Inspector** is Segments' shape: Playing and Role (the same browser as
  + Stream), Label, Prominence as named steps, the ramp, Start and End typed,
  Ends, Notes, Commentary. With several sections selected it sets them all,
  showing Mixed where they differ.
- **Prominence is named** everywhere it shows, Background, Middle,
  Foreground, with 1 2 3 as its keys (numbers stand in with 5 or a custom
  count). The tool row's steps are a brush over sections. Shift-click on a
  section in the strip picks it as a stretch over the selected streams, and a
  number key sets that level there in each.
- **Three lists of names:** what plays, ways of playing, roles
  (lib/streamVocab.ts), each with the file's own terms
  (`vocabulary.streamTypes`, `streamPlaying`, `streamRoles`). The first
  list's terms are relabelled by id, never removed from a file: Arpeggio is
  Synth arpeggio, keeping `arpeggio`; Snare roll and Pizzicato strings still
  name files that use them, and aren't offered. One browser picks from each:
  families down the left, names on the right, search across all.
- **Patterns:** a way of playing can carry a fill pattern
  (`widgets[streams].patterns`), and every section played that way shows it.
- **Drawing:** a section's label, way of playing and role are written above
  it, in a slightly taller row; the lowest step is 3.5 px tall, not a
  hairline, since a section is sound.
- **The tool row** names the tool or stretch in hand in a chip, with how to
  put it away; each tool has its own pointer; Esc puts a tool away, then a
  stretch, then the selection, and a widget that used Esc for a step keeps
  the selection. **Guides can be none.**
- **The strip** has a row for every guide layer, named or not, and bar
  numbers when the grid is a guide.
- **Groups:** Shift-click stream names, then Group (⌘G), named after their
  family when they share one; Group by family in the block's ⋯; a
  double-click renames a stream or a group; a grip drags a stream above or
  below another, into its group, or onto an empty group's drop zone.

**Why.** Prominence is heard in stretches, and so are articulations and
roles: a section is the natural unit, and Segments already taught the
analyst how to work with one. Making the sections the data turns "every
pizzicato countermelody in the corpus" into a query, and makes Streams feel
like the tool beside it rather than a different one. Technique and role are
two fields because a section can be both, and queries want them apart.

**Open.** How commentary folds into a stream as a whole, rather than one
piece per section (the maintainer: commentary shouldn't be "a pasting of
different bits together"). Names for 5 steps.

lib/streamSections.ts, lib/streamVocab.ts, lib/streamGroups.ts,
lib/streamPaint.ts (fill, strip); widgets/streams (StreamsBlock,
StreamsCanvas, StreamSpanPanel, StreamTermPicker, figure, keys); the
reader's `sectionize`; the schema, types and reference;
`src/test/streamSections.test.ts`, `src/test/compat/format-3-sections.json`,
`e2e/streams.e2e.ts`.

---

## Dialogs Sit Near the Middle (2026-11-30)

*From the maintainer: the warning before removing a stream, and Document
settings, opened far down the window, "way too low - it should be
centered".*

**Decision.** A dialog still never covers the YouTube player ("Dialogs Stay
Clear of the Player"). Of the free areas round the player that it fits in
whole, it takes the one that lets it sit nearest the middle of the window,
at the point nearest the middle. With the mini player at the top right, a
small dialog sits at the window's middle height, to the player's left; a
wide one sits under the player, as high as it can. One that fits nowhere
whole goes in the roomiest area, as before.

**Why.** Each dialog was centred in the largest free area. With the player
at the top, that was the strip below it, so every dialog sat in the lower
half of the window, though the side had room at the middle.

**And the video moves out of the way** (approved by the maintainer the same
day): while a dialog is open, the corner video sits in the window's own
top-right corner instead of the editor's, at the same size, the same
element, so it plays on. A wide dialog such as Document settings then has
the middle free.

`dialogPlace` in lib/playerClearance.ts; KeepsClearOfPlayer and `uiStore.dialogOpen`; PlayerDock;
`src/test/playerClearance.test.ts`.

---

## Streams Start as a Grid (2026-11-30)

*From the maintainer, trying the sections build: "the way that I would want
to enter them is start by entering in, like, does this stream exist at this
point? And then from there, divide it into sections … the first pass of
analysis is, you know, is this stream active or not? And just getting it on
the map and then tweaking after … I want that to be like really easy to
enter in those streams and when they exist as quickly as possible." Of a
grid, live tapping, or both, he chose the grid.*

**Decision.**
- **Two passes.** First, where each stream sounds; then shaping it (cutting
  sections, prominence, playing, role).
- **The first pass is a grid, and needs no tool.** With guides, each stream's
  row is cut into cells at the guide lines. A click or drag in silence
  switches the stream on cell by cell, and a drag carries down across rows,
  so one drag switches several streams on at once. A drag that starts on a
  section switches the cells it crosses off. A click on a section still
  selects it, for the second pass. The empty cell under the pointer is lit,
  and the pointer is the cell pointer.
- **Nothing is selected by the grid**, so the Inspector stays shut and the
  timeline keeps still while the first pass goes on.
- **Every section of a kind:** with streams selected, Alt-click on a
  section's name in the strip switches them on in every section of that kind
  on that layer (same type, else same label), or off in all of them when they
  are on in all of them already.
- **Fill sections leaves the tool row**, and P with it: what it did is what a
  click does now.
- **Without guides**, a drag draws a section freely and a section's body
  drags its strand, as before. With guides, a strand moves by re-painting.

**Why.** Analysis starts with presence, not prominence, and the form is
already marked in Segments: on/off per section, across several streams at a
time, is the fastest way to get every stream on the map. A grid needs no
listening pass per stream, and no tool to remember to turn on.

StreamsCanvas (the grid drag, the lit cell), SectionStrip (Alt-click);
`e2e/streams.e2e.ts`.

---

## Right-Click Menus Keep Clear of the Play Bar (2026-11-30)

*From the maintainer: in a screenshot, the menu crossed over the play bar
again.*

**Decision.** Right-click menus (Segments' and Streams') keep the same room
from the window's edges as every popover, 56 px at the bottom for the play
bar ("Menus Keep Still"), and a menu taller than the room left scrolls. They
had been missed when the popovers were fixed.

`ContextMenuContent` in src/components/ui/context-menu.tsx takes
`PLAY_BAR_CLEARANCE` from src/components/ui/clearance.ts, as popover.tsx does; `e2e/streams.e2e.ts`.

---

## Streams Is a Preview (2026-12-01)

*From the maintainer (2026-11-29): Segments and Tempo are the release;
Streams ships in the app, marked as a preview.*

**Decision.** In the editor, the Streams block's name carries a small
**Preview** tag, and so does Streams in Add widget. Hovering it says that
Streams may still change, and that files made with it will keep opening,
upgraded if they need to be. Help's Streams step opens with the same line.
The reading view and embeds show no tag: a reader isn't choosing whether to
build on the widget, and the tag would only crowd the figure.

**Why.** Analysts will make analyses of their own while Streams is still
settling. The tag sets the expectation that the block's look and gestures
can change, while the promise that matters, that their files keep opening,
is already kept by the format's migrations and the sample files in
`src/test/compat/`.

`PreviewTag` (src/components/PreviewTag.tsx), StreamsBlock, WidgetStrip,
HelpDialog.

---

## Fixes From a First Analysis (2026-12-01)

*From a walk-through of a first analysis as a new analyst would make it
(new analysis from an audio file, tempo, sections, phrases, names and types,
commentary, saving, reopening, sharing). The maintainer marked each rough
edge Fix now, Later or Leave; these are the Fix now ones. Left as it is: the
type picker's "+ A" for a new form letter.*

**Decision.**

- **Zoom has its own row under the ruler.** It sat over the ruler's right
  end ("UI Pass After Streams"), which hid the last 10–15 seconds' labels
  and turned a click there into a zoom instead of a seek. The ruler stays
  exactly as wide as the blocks.
- **The bar range ignores a graze.** The Inspector's "bars 1–16" now leaves
  out a bar the span enters by less than an eighth of a bar (half a beat in
  4/4), or leaves that close to its end, so it agrees with the length
  ("15 bars") for a hand-tapped boundary. `barRange` in lib/beatGrid.ts.
- **The first grid turns snapping on.** Snapping stays off until there is a
  grid. The first grid laid in a browser that holds no snap choice turns it
  to Beat, so B lands on the grid just laid; the choice is then remembered
  like any other, and turning it off sticks. A grid that comes with a file
  someone opens doesn't count. `snapOnFirstGrid` in the UI store, called
  from store/snap.ts.
- **A label that names a type offers it.** On a span with no type, a label
  that is exactly a type's label or full name ("Intro", any case) shows
  **Set type: Intro · General** under the Label field. One click sets the
  type and leaves the label as written; nothing happens without it. With the
  same word in several libraries, the layer's own library wins.
  `typeMatchingLabel` in lib/vocabulary.ts. "A Span's Label Follows Its
  Type" covers the other direction and is unchanged.
- **Quick setup for a later layer.** While the active layer is empty and
  some other layer has spans, the open area offers **Quick setup by tempo:
  Phrases**, the same card as before.
- **Quick pick floats clear of the blocks' top bars**, above the widget
  strip and every block (elements marked `data-diagram-top`), or below the
  selected layer when there is no room above.
- **Add layer has no Widget type field**: inside the Segments block it
  could only ever be Segments.
- **Help and Share name Save as.** Help's Keep step had said "save" where
  the File menu said Download or Save.
- **Share says what a first share misses**, when it applies: save first,
  so the online file has the latest changes; and readers need their own
  copy of an audio file, which stays on the analyst's computer. The example
  address uses this analysis's file name.
- **A missing audio file says so above the diagram**, with its own Locate,
  besides the play bar's (store/locateAudio.ts).
- **The start screen has no play bar**: with nothing loaded it showed a
  greyed play button, clock and Metronome. It stays mounted, hidden.

**Why.** Each one cost a newcomer a wrong click or a moment's doubt in the
first ten minutes, and none changes the file format.

## Four Default Calls (2026-12-02)

**Context.** Four small, undoable interface calls were open for the
maintainer, each with a leaning. On 2026-12-01 the maintainer approved a
rule for calls like these, default-and-tell: the leaning ships, he is told
what shipped, and he undoes any by saying so. Anything public, about what an
analysis means, or hard to undo stays a real decision.

**Decision.** The four leanings ship:

- **Five prominence steps have names:** Background, Low, Middle, High,
  Foreground, in the tool row, the Inspector and the right-click menu, as
  the three steps already were. Other counts stay numbered. `stepName` and
  `stepsNamed` in lib/streams.ts.
- **Quick pick shows only when asked.** Selecting spans shows nothing. **Q**
  brings Quick pick's row up for the selection (and puts it away again); a
  number key applies its option straight away and brings the row up too. A
  new selection, or leaving Segments, puts it away. The menu's choice of types, shapes or fills
  stays set, and nothing turns off on leaving Segments. "/" opens the full
  list while the row shows. The maintainer, 2026-11-30: it "pops up when I
  don't always want it".
- **A steady stretch's tempo can be typed.** In Normalize's tempo map, a
  steady stretch's tempo is a button: click it, type a tempo, Enter. The fit
  holds that tempo exactly and the ramps either side are fitted to meet it.
  The line reads "126 BPM yours", with **fitted** to go back to the tempo
  fitted from the marks; **Back to proposed** clears it with everything
  else. It is held as a bar length (`MapPiece.barSeconds`), so it means the
  same in any meter. Nothing is stored in the file. The maintainer,
  2026-11-30: the steady stretch read 125.99 BPM "but it obviously should be
  126".
- **What prominence means is settled** as the working text: how much a
  stream stands out, by its level and how much it draws the ear. The
  maintainer, 2026-11-29: prominence is "a mix of" attention and level.

**Why.** Each is the option the maintainer was already leaning toward, each
is undone by a small change, and none changes the file format. Quick pick
on request means nothing appears uninvited and nothing turns off behind the
analyst's back. A typed tempo is the last piece of a map the analyst sets
by hand, after corners on phrase lines.

## Moving Marks Earlier: One Layer, or From a Moment (2026-12-17)

*From the maintainer, after marking an analysis over Bluetooth headphones
(2026-11-26): "I am wondering if there is use in a file correction." Move
every mark earlier ("Listening Delay Is the Listener's") moved the whole
document; shifting one layer only, or everything after a moment, stayed
open.*

**Decision.** *Move marks earlier* in Document settings (Advanced) takes two
optional limits beside the amount:
- **Which:** every layer with the markers and the grid (as before), or one
  layer only. Point markers and the beat grid belong to no layer, so they
  stay put when one layer moves. Tempo layers aren't offered: they hold no
  times of their own. When a Segments layer moves, stream ends attached to
  its boundaries follow, as they do for any moved boundary ("Attached Stream
  Ends Follow").
- **From:** a time; only times at or after it move, for marks that went late
  part-way through (the headphones changed mid-session). A span that starts
  before the moment and ends after it gets a new end only.
- **Streams now move too.** The repair predated Streams and left their
  sections and keyframes where they were; it now moves them with everything
  else.
- It refuses, changing nothing, where a span or stream section would shrink
  below the shortest a span can be, or where a keyframe would pass one that
  stayed (only a shift from a moment can cause that). Still one undo step.

**Why.** Both limits answer how a late analysis happens in practice: one
layer marked on other headphones, or a session that switched part-way.
Refusing rather than reordering keeps the rule the first repair set: the
analyst's marks are never quietly lost or rearranged.

**Still open.** Suggesting the amount from re-taps (the median of how far
re-tapped boundaries moved) needs a record of re-taps that Strata doesn't
keep; the amount still starts from the headphone delay.

lib/listeningDelay.ts (`shiftTimes`); components/DocumentSettingsDialog.tsx
(`ShiftAllTimes`).

## One Ink and IBM Plex (2026-12-25)

*From the maintainer: the layout is right "because it's clean but it does
have a samey vibe", and "more can do with color around headings, borders, etc.
especially to give it weight". Of a first try that tinted every surface: "It
looks like it's splattered on". Of this one: "Let's keep graphite as the
default but maybe have some personalization options there. Keep IBM Plex as
default."*

**Decision.** The layout stays. What changes is the ink and the type:
- **One dark ink does one job.** It draws the app bar (solid, white on it),
  the text of headings, a rule above each heading, as a journal sets a table,
  and small marks: the playhead, the seek bar, the active layer's edge. Every
  other surface is white or a neutral grey. The slate-blue greys are gone.
- **The Inspector's groups are parted by rules**, not boxes on a tinted
  ground. This replaces that part of "The Controls Rebuilt".
- **IBM Plex Sans** replaces Inter, in the app and in exported figures.
- **The reader can change both**, in Document settings under *How Strata
  looks*: graphite or Oxford blue; IBM Plex, Commissioner or Inter. The choice
  is remembered in the browser and is never in the file. An export is always
  in IBM Plex and neutral ink, so two people exporting one file get the same
  figure. An embed keeps the defaults, since it sits in someone else's page.
- **The diagram's own inks go neutral** (labels #28282b, captions #626267),
  on screen and in exports alike. Colors stored in a file are untouched,
  a layer's default stroke included.

**Why.** White and grey let the analyst's span colors be the only colors on
the canvas, so the frame gets its weight from a dark ink rather than from
more color. Slate and Inter are also what most tools of this kind look like.
Oxford blue is a choice rather than the default because it sits closer to
the blue that marks a selected span.

**How it's built.** Tokens in `src/index.css`: `--head` is the ink, `--face`
the typeface, and `.app-bar` resets the tokens inside the bar, so its buttons
need no styles of their own. A new choice is a row in `src/lib/appearance.ts`
and a rule there. Google Fonts serves the faces, as it did Inter, and a
browser fetches only the one in use.

---

## A Measuring Ruler, Bracket Icons and a Flush Bar (2026-12-26)

*The maintainer asked to look at elements from existing apps "versus something
from scratch". Six were tried in the working editor; these three stayed.*

**Decision.**
- **The ruler is an engraved scale.** Ticks of two lengths hang from one
  solid line that ends where the track does, each labelled tick with its time
  under it (beside it at first; see "Paint, Select, Erase"). The fine ticks divide the interval evenly (5 seconds under
  30-second labels) and drop out when they would crowd. The playhead gets a
  solid head on the ruler, so it can't be taken for a boundary. (Changed the
  same day: "Paint, Select, Erase".)
- **The selection is measured.** In the editor, a dimension line under the
  ruler runs from the first selected span's start to the last one's end, with
  the length written into it. On a short span the length sits beside the line.
- **Bracket icons.** Split, Merge, Copy to layer and Group each show what they
  do to a bracket, in Strata's own bracket shape: solid for what is there,
  dashed for what the command makes or removes. The names stay. The
  Inspector's footer drops its button outlines.
- **The app bar's items have no outlines.** Share (Edit, in the reading view) is the one solid button.

**Why.** Each says something about time or form that a stock control can't.
The ideas come from TiLiA (the ruler's ticks, icons that picture form),
Perfetto (the dimension line) and IBM's Carbon (the bar). They are redrawn
here; no code or artwork was copied.

**Rejected.** *Inspector fields without boxes* (after Tropy), *a large clock
in the play bar* (after openDAW) and *span counts beside the layer names*
(after Praat): the maintainer tried them and didn't like them.

**Where.** `TimelineAxis`, with `fineTicks` and `measureLine` in
`lib/timeline.ts`; `SpanIcons`; `appBar.ts`. Reading and embeds select
nothing, so their ruler has no room set aside for the dimension line.

---

## Flat Tools and Square Corners (2026-12-26)

*The maintainer found the three details above weren't enough, and asked to
rethink where the zoom controls are. This carries the bar's language through
the rest of the editor.*

**Decision.**
- **Tool rows are plain words** on white: a ▾ on a menu, hairlines between
  groups, and a solid button for a tool in the hand. A key's name is a grey letter beside the word, without a box.
- **Small commands among the Inspector's fields are underlined words** (To
  end, Write commentary). Grey boxes are only ever fields, the two times
  included.
- **Blocks and the video are square**, with no frame or shadow on the video.
- **Checkboxes, radios and plain menus are drawn in the frame's ink**, not the
  browser's blue and heavy arrows.
- **In the commentary, the layer's name is regular grey** beside its span's
  bold label, which is what a reader looks for.
- **A time that would be cut off at the ruler's end moves in** to fit; its
  tick stays put.

**Why.** Three kinds of button sat side by side: plain words, outlined chips
and filled boxes. An outlined chip and a filled field also looked alike.

**Rejected.** *Zoom in the corner under the layer names:* the maintainer tried
it and it "feels like it's floating". *An overview strip* that shows the whole track
and is dragged to zoom: a second small diagram, and more to learn. *Drawing the
selection in the frame's ink:* a dark outline disappears against the brackets,
so the selection stays blue.

*Updated the same day:* buttons are softly rounded (the tools lost their grey
again in "Plain Words in the Bar"), and zoom is in
the play bar. See "Round Buttons, and What Sticks".

**Where.** `lib/toolRow.ts`, `quietClass` in `Field`, and the checkboxes and
menus in `src/index.css`.

---

## Round Buttons, and What Sticks (2026-12-26)

*From the maintainer, trying the preview: "I like more round buttons - not
fully ovular - but these are too square".*

**Decision, across the app.**
- **Buttons have soft corners** (6 px) on a light grey fill. Blocks, the video
  and the ruler stay square.
- **Zoom is in the play bar**, at its right end, in the editor and the reading
  view. An embed, a phone or a narrow window has no room for it there, so it
  keeps the row under the ruler.
- **The Inspector widens** by dragging its left edge, from 260 to 640 px. The
  arrow keys work on it too, and a double-click puts it back. The browser
  remembers the width.
- **Help is one column**, and What's new is its own page with every release.
- **Keys are written Ctrl and Alt**, and ⌘ and ⌥ only on a Mac
  (`lib/platform.ts`).
- **Inter is the default font**, on screen and in exports. IBM Plex and
  Commissioner are choices in Document settings. This changes "One Ink and
  IBM Plex": the maintainer compared the three in the running app.
- **A dialog's dimming stops exactly at the video.** The gap left round the
  video showed the page undimmed, as a bright frame. The video now slides
  sideways to the window's edge and never lands on the app bar.

**Decision, in Streams.**
- **Mark prominence in › Other stays.** Choosing it sets 7 steps at once, and
  a typed number saves on Enter or on leaving the field. Before, nothing was
  saved until a number was typed, so it went back to 3 or 5, and typing 10
  gave 11.
- **A prominence name in the tool row sets the selected sections.** With none
  selected it is still the brush. More than five steps are a menu.
- **Ramp ▾ is in the tool row**: from the playhead, from the last guide line,
  across the whole section, or none.
- **Several streams change together.** Shift-click names, then **Select
  sections** at the playhead, in the picked stretch, or all of them. The tool
  row, the keys (R included) and the Inspector then act on every one.
- **Add your own stream** is always at the foot of the picker, and asks for a
  name and what it is.

**Why.** Each was something the maintainer looked for and couldn't find, or
that undid itself. A ramp was only in the Inspector and the keyboard, one
section at a time, while a buildup usually ramps several parts at once.

**Where.** `ZoomControls` with `uiStore.zoomSlot`; `WidthHandle` in
`Inspector`; `HelpDialog`; `playerClearance.ts`; `RampMenu`, `PaintControls`
and `SelectSectionsMenu` in `StreamsBlock`; `StreamTermPicker`.

---

## Tools in the Name Bar (2026-12-26)

*From the maintainer, after a widget's ⋯ and its hide icon each jumped as they
were clicked: "I think there's a UX issue with having the things pop in and
out".*

**Decision.**
- **A block's tools sit in its name bar**, between the name and the hide icon,
  while it is the widget being edited. The bar is the same height without
  them, so switching widgets moves nothing.
- **Streams always shows its section strip** while you edit the file, for the
  same reason.
- **The hide icon and ⋯ act on a widget without editing it.**

**Why.** The tools had a row of their own, about 32 px tall, that came and
went as you clicked from block to block. Every block above it moved, the
button under the pointer included. One row also gives that height back to the
diagram.

**Rejected.** *A tool row on every block, always:* it keeps the layout still,
but costs a row per block and shows tools whose keys don't work ("UI Pass
After Streams"). *One tool row above all the blocks:* steady too, but it puts
the tools far from a block at the bottom of the stack.

**In a small window** the bar stays one line and its tools fold, in two
steps: first to shorter forms (Prominence ▾ for the row of names, "Guides"
without its layer), with the Preview and Editing tags left out, then all into
one **Tools ▾** menu. The bar measures its tools, so nothing depends on a
fixed width. At first they wrapped, and nine prominence steps ran under the
hide icon.

**Where.** `components/workArea/BlockBar.tsx`, `lib/startsEditing.ts`,
`WidgetTopBar`, `TempoBlock` and `StreamsBlock`.

---

## Paint, Select, Erase (2026-12-26)

*Its Streams half was replaced the same day by "Drag Selects, Then You Act":
the Eraser and the brush are gone, and a drag on blank space selects. What it
says of the playhead and the ruler stands.*

*From the maintainer, trying Streams: "There's no way to select with Streams
or stop painting. It just removes. I think maybe it should default to paint if
it's blank but if there is something there, default to select - maybe with an
eraser option?"*

**Decision.**
- **What is under the pointer decides.** A press on blank space adds. A press
  on a section selects: a click takes one, and a drag takes every section it
  crosses, down across rows too. Shift, Ctrl or ⌘ adds to what is selected.
- **Eraser** is a tool. A click takes a cell and a drag takes what it crosses,
  down across rows. Without guides, a click takes the whole section. Delete
  still removes the selected sections.
- **The brush paints blank space too.** From blank space, everything it
  crosses sounds at its level. From a section, only the sections it crosses
  change, so the gaps stay silent.
- **The chip naming the tool in hand is a button** that puts it down, as Esc
  does.
- **The playhead is one plain line**, 2 px, the same in every block and on the
  ruler. Its pointed head on the ruler sat on the times, and the line above it
  was fainter, so the two looked like different things.
- **The ruler's times sit under their ticks**, centered, and the playhead stops
  at the ticks. Beside the ticks, the times were in the playhead's way wherever
  it went, which the maintainer spotted as the cause.

**Why.** A drag from a section used to erase, and 3 px of movement made a
click a drag, so trying to select a section often removed it.

**Kept.** Without guides, a drag on a section still moves its strand, as there
is no other way to.

**Where.** `StreamsCanvas` (the `select` drag), `uiStore.streamPaint`
(`'erase'`), `StreamsBar` in `StreamsBlock`, and `Playhead`.

---

## Drag Selects, Then You Act (2026-12-26)

*From the maintainer: "There's still no select on Streams (like a click and
drag like Segments, but can cut across streams). I'd like it to select based
on guides?" Of three ways to do it, the maintainer chose this one.*

**Decision.**
- **A drag in Streams always selects**, whether it starts on blank space or on
  a section. It takes whole guide cells, down across as many streams as it
  crosses, and draws the block in the blue Segments uses. Without guides it
  takes the time crossed, snapped to moments. Shift-drag stretches the block.
- **Then you act on all of it.** 1 to 9, or a name in the bar, sets its
  prominence, and blank time in it starts to sound. R ramps it, S splits it,
  Delete clears it, and Ctrl+J merges its sections within each stream. A
  right-click on it offers the same.
- **A block cuts across sections.** Selecting cuts nothing. An action that
  changes part of a section cuts it at the block's edge first, so a buildup
  can be ramped out of a longer section in one step.
- **The block stays selected**, so actions follow one another: fill, then
  ramp. The Inspector shows the sections wholly inside it, and keeps up with
  Undo.
- **A single click still switches on a blank cell**, and still selects a
  section. With a block selected, a click on blank space only lets go of it,
  as a click away does in Segments.
- **The brush, the Eraser, "At a guide line I click" and Select sections are
  gone.** A right-click on a section splits it at the guide line nearest the
  pointer, and Split ▾ can cut at the ends of a block.
- **Alt-drag is the freehand one**: on blank space it draws a section off the
  guides' cells, and on a section it moves the strand, with guides or without.

**Why.** Each tool changed what a drag did, so you had to know which was in
hand before you touched anything, and the first drags from blank space
painted when they were meant to select. With one meaning for a drag, nothing
changes until you say so.

**A ramp could be flat** where what follows is just as prominent. *Changed the
same day:* a ramp now goes the way it is told ("Ramps Go Up or Down").

**Rejected.** *A Select tool beside the brush:* it keeps both, and keeps the
question of which one is on. *Shift-drag to select, plain drag to paint:*
quick once known, and nothing on screen says it.

**Where.** `lib/streamBlock.ts` (what each action does to a block),
`widgets/streams/actions.ts` (shared by the bar, the keys and the menus),
`StreamsCanvas` (the `select` drag), `uiStore.streamRange` and
`StreamBlockPanel`.

---

## Add, Change, View (2026-12-26)

*From the maintainer: "I think the edit menus for the widgets can be improved
from a UX perspective."*

**Decision.** Every widget's tools come in one order:
1. **What adds something**, on the left: + Stream; in Segments, Boundary,
   Marker and Add layer.
2. **What changes the selection**, after a hairline: in Streams, prominence,
   Ramp ▾ and Edit ▾ (Split, Merge, Group and Clear; each had its own button
   until "Plain Words in the Bar"); in Segments, Split, Merge and, with a
   bar layer, Bars.
3. **How the widget looks**, at the right end: Guides; Grid and Quick pick;
   Tempo's View and Scale.

The middle tools are always there, greyed until something they can act on is
selected, and a greyed one's tooltip says what it waits for. In the Tools
menu of a small window, the three parts are three rows.

**Why.** Tools appeared as you selected, pushing the ones beside them along,
and Segments' menus for adding, changing and looking were mixed together. In
fixed places, they can be found by where they are.

**Merge returns to Segments' bar.** It left when it was a button that did
nothing most of the time ("Tighter Diagram Chrome"). Greyed beside Split, in
the same place as in Streams, it is found by looking.

**Where.** `BlockBar` (`BlockTools`), `ChangeTools` in `StreamsBlock`,
`SelectionTools` in `DiagramControlBar`, `WidgetTopBar` and `TempoBlock`.

---

## Ramps Go Up or Down (2026-12-26)

*From the maintainer: "Selecting a span and clicking ramp has it go down -
you can't choose the direction."*

**Decision.** A ramp has a direction, chosen when it is made: **Up** (R) or
**Down** (Shift+R), in the bar's Ramp ▾, the Inspector and the right-click
menus. The same key again takes it away; the other one turns it round.
- **Where it runs to** is a choice, stored in the ramp's last keyframe. To
  begin with, it leads into what follows if that is the way chosen. If not, it
  goes to the foreground or the lowest step, or fades to silence before a gap.
  The Inspector's **Ends at** changes it.
- **When what follows is just as prominent,** the ramp arrives at it: a
  buildup before a drop at the same level starts in the background.
- **Touching sections, and a block, ramp as one** in each stream.
- **It keeps its end** when what follows is cut or moves. A ramp that led
  exactly into the next section follows that section's level, unless that
  would turn it round.

**Why.** A ramp always ran into what followed, so before silence it could
only fall, and beside an equal section it was flat. The analyst hears which
way it goes; what follows is only a good first guess at how far.

**The file format is unchanged.** The last keyframe could always hold any
level; the app used to overwrite it. Files made before keep the ends they have.

**Rejected.** *Asking for both levels each time:* most ramps want the first
guess. *Up on one press of R and Down on the next:* taking a ramp away would
be a third press, and nothing says where you are in the round.

**Where.** `rampEnds`, `rampRuns`, `rampDirection`, `fadesOut` in
`lib/streamSections.ts`; `ramp` and `toggleRamp` in
`widgets/streams/actions.ts`; `RampField` in `StreamSpanPanel`.

---

## Streams Stand on a Floor (2026-12-26)

*Replaced on 2026-12-29 by "Streams Is a Chart You Fill In": the band around
the middle of the row is back.*

*From the maintainer: "I also find the drawing to still be very confusing for
streams."*

**Decision.** Each strand stands on a line along the bottom of its row, as a
pale shape under a strong line. The line's height is prominence. A ramp
climbs or falls, and a fade out comes down to the floor. Dots on attached ends
show only on a selected section.

**Why.** A strand was thick or thin around its middle, so louder and quieter
were both a change of width, and a ramp was a wedge pointing left or right
that never went up or down. Standing on a floor, it reads as a level against
time. The dots at every end were marks for editing on parts nobody was
editing.

**Rejected.** *The same shape in full color:* it reads as well, but a few
foreground streams fill the block with color. *Blocks of one height, paler
when quieter:* calm, but three shades are hard to tell apart, and a ramp is a
blur with no clear start or end.

**Where.** `figure.tsx` and `levelHeight` in `theme.ts`, so the reading view,
embeds and exports draw the same.

---

## Plain Words in the Bar (2026-12-26)

*From the maintainer: "I don't like the buttons for everything. There was an
earlier sketch that had a nice balance to it and I think it went away when I
asked for more rounded shapes."*

**Decision.** The tools in a widget's bar are plain words again, as in "Flat
Tools and Square Corners", with no fill behind them. A soft grey shows under
the pointer, while a menu is open, and on the prominence the selection is at.
Buttons outside the bars keep their rounded corners.

In Streams, seven buttons become the prominence names and two menus:
**Ramp ▾** and **Edit ▾** (Split, Merge, Group and Clear, each with its key).
*Since 2026-12-29 Streams' bar has no tools at all ("Streams Is a Chart You
Fill In").*

**Why.** Asking for rounder shapes gave every word a grey button of its own,
and the bar turned into a row of boxes. The rounding belongs on what is
pressed or on.

**Where.** `TOOL` in `lib/toolRow.ts`; `ChangeTools`, `RampMenu` and
`EditMenu` in `StreamsBlock`.

---

## Streams Is a Chart You Fill In (2026-12-29)

*From the maintainer: "I'm actually wondering if we need to rethink this whole
thing now", and of the level line, "I liked what existed before". Then, trying
the chart: "this works really well for like a quick fill", with one worry,
timing finer than a bar. They chose the quick picker and the side panel
together, and asked for a free drag of where something comes in.*

**Decision.** Streams is a chart. Its rows are streams and its columns are
sections; a box is one stream in one column.
- **The columns follow the zoom:** the layer whose spans run nearest 15 seconds
  while the whole track shows, then finer layers, bars and beats, each once a typical
  column is wide enough to click. The block's ⋯ can fix them to one division,
  or to none. They replace the Guides menu.
- **A click fills a silent box** at the middle step and selects it. A click on
  a full one selects. A drag selects several; Shift stretches; Ctrl+click adds
  or drops one stream, so the kick and the hi-hat can change without the snare
  between them. A heading takes in every stream.
- **What to do with it is beside it:** the quick picker, a strip of small
  pictures of what the box would look like. The Inspector says the same in
  words, with the keys, the exact times and **Copy to every Drop**. The name
  bar holds no tools, and the right-click menu holds the rest.
- **An edge is placed freely.** It catches on a line only from 4 pixels away
  (Alt: never), says how far it is from the nearest beat or line, and moves in
  every selected stream that shares it. Holding still for half a second closes
  in until one pixel is 10 ms; letting go zooms back out. ← and → move a
  clicked edge 10 ms.
- **A box owns the edges near its lines.** An entrance 120 ms before the bar
  belongs to the box that starts there, so filling the box again leaves it
  where it is, and a copy is 120 ms early too.
- **Going inside** a box (double-click or Enter) fills the window with it, so
  its columns become the next finer ones. Esc comes back out.
- **The band is back** around the middle of the row, solid, thicker the more
  prominent.

**Why.** Most of what an analyst says about a stream is "on here, stronger
there", section by section, and a chart takes one click for each. The parts
that need milliseconds are few, and they are edges, so precision lives on the
edge: no mode to enter, and no field that has to be typed in. The bar's menus
put each choice a click away from the thing it changed, under a word instead of
a picture.

**What went.** The Guides menu, the section strip, and the prominence names,
Ramp ▾ and Edit ▾ in the bar. The amber mark for an end just off a line is gone
from Streams, where being just off the line is often the point; Segments keeps
it. A file that marks an end as short on purpose keeps the mark, and the
Inspector can take it off.

**The file format is unchanged.** Boxes are how sections are selected and
filled; the file still holds sections with their own times.

**Rejected.** *A level line standing on a floor:* read as a second graph above
the first. *The tools only in the Inspector, or only beside the selection:* the
first is a trip for every box, and the second has no room for names or times.
*Snapping edges to the grid with a key to turn it off:* it makes the exact
entrance the special case.

**Where.** `lib/streamChart.ts` (columns and names), `lib/streamBlock.ts` (what
is done to boxes, and their edges), `widgets/streams/` (`StreamsCanvas`,
`ChartHeader`, `QuickPicker`, `StreamPanel`, `ShapeArt`, `view.ts` for the
zooming, `actions.ts`, `keys.ts`), `uiStore` (`streamRange`, `streamEdge`,
`streamColumns`, `fitted`).

## Tools Reach Across Widgets (2026-12-29)

*From the maintainer, 2026-11-30: "flipping between the different widgets
(especially between streams and segments) is getting kinda annoying". Proposed
after the Streams rebuild and approved on 2026-12-18; carried over to the
Streams chart on 2026-12-29.*

**Decision.** This changes "The Widget You're Editing" (2026-11-29), where any
click in a block switched to it and the other widgets' keys stood down.
- **Selecting in Segments leaves Streams being edited.** A click on a Segments
  section, with Shift or ⌘ too, selects it, shows it in the Inspector and,
  paused, moves the playhead to it. The stream in hand, and a section started
  with B, carry on. A double-click on the section, or a click anywhere else in
  the block (its name, a layer's name, empty space, an edge), switches to
  Segments. As before, a click while it plays doesn't move the playhead.
- **A key Streams doesn't use goes on to Segments:** Q, /, =, and Enter when
  nothing is selected in Streams, with ⌘C and ⌘V as before. B, R, S, the arrows
  and Delete always belong to the block being edited; Delete with only a
  Segments section selected says so. 0 to 9 and ⌘J act on a selection in both
  blocks, so they go to the block that has one. A widget's key handler returns
  true for a key that is its own, and the key router passes on the rest.
- **Normalize is in Tempo's bar too.** Its effect shows in Tempo, but its only
  door was Segments' Bars menu. Both open one panel, on the same bars: the
  selected bars of the bar layer, or all of them. The panel sits under the
  block it was opened from and stays there while another block is clicked, so
  dragging a corner on the diagram doesn't close it.
- **An empty Pattern field waits behind Add a pattern** in the Streams
  Inspector. A pattern already set shows.

**Why.** Streams is drawn against the sections, so an analyst keeps looking
back at Segments; each look cost two clicks and sent the next B to the wrong
block. Keeping the keys that mark or remove with one visible owner means
reaching across can't edit the wrong analysis.

**Left out.** The approved set also numbered the prominence brush, shortened
the hint in Streams' bar and folded the section strip. The chart has none of
the three.

**Where.** `store/keyRouter.ts`; `uiStore` (`segmentsSelected`,
`normalizingIn`); `widgets/streams/keys.ts` and `StreamPanel.tsx`;
`SegmentLayers`, `WorkArea`, `QuickEntryBar` and `NormalizePanel`;
`lib/barTools.ts`; `TempoMenus` (`NormalizeButton`); `e2e/acrossWidgets.e2e.ts`.

---

## A Phone Turned Sideways (2026-12-30)

*From a check of reading and playing on a phone, which the maintainer ranked
above editing by touch.*

**Decision.** A phone turned sideways is still a phone: Strata reads and plays
there and doesn't edit. The reading view puts the video on the left, what's
playing and the diagram on the right, and the play bar under both, as the embed
does on a wide screen. Zoom sits in the play bar, which has the room. The
player is the same element either way up, so turning the phone never restarts
the video. A phone turned sideways is a screen worked by finger, 640 to 960px
wide and at most 500px high (`src/hooks/usePhone.ts`). A short window on a
computer and a tablet keep the full layout.

The seek bar also answers a finger's whole drag, and one that starts up to 12px
above or below the bar.
**Rejected.** *The stacked layout both ways up:* the video alone would fill a
screen that short. *Height alone as the test:* some browsers report a tablet as
short while its keyboard is open, and the editor would vanish as someone typed
a label.
**Why.** "Read and Play on a Phone" went by width, and a phone on its side is
wider than 640px. It got the computer's layout, where the video covered the
left half of the diagram, layer names and playhead included. The seek bar let
go partway through a drag, because the browser took the finger for a scroll.
**Files.** `src/hooks/usePhone.ts`; App; PlayerDock; SeekBar; `src/index.css`
(`.sideways-grid`); `e2e/phone.e2e.ts`.
