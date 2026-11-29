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

Some early entries cite working notes by path (`_private/…`). Those notes
aren't part of this repository.

*Seeded from the v0.1 vision document, May 2026.*

## Current rulings

**The file format**

- [A `.strata` file is plain JSON under its own extension.](#file-format)
- [A saved file is named `[title]_[artist].strata`, and exports start with the same name.](#files-named-by-title-and-artist-2026-11-28)
- [Times are seconds, stored as recording time; a source's `sourceOffset` converts them to player time at the player.](#source-references)
- [A span has a stable `id`, a display `label` and a `slug` for links; `label` and `type` are separate fields.](#span-data-model)
- [A slug is unique in the file, follows its label until the file is saved, and then stays fixed; opening a file fills in missing slugs.](#trust-and-format-integrity-round-1-2026-09-27)
- [Spans may overlap across layers, never within one; gaps within a layer are allowed.](#trust-and-format-integrity-round-1-2026-09-27)
- [Every layer is a typed envelope: the core schema fixes its frame, and the widget type defines its `data`.](#schema)
- [Point markers belong to the document, not to a layer.](#schema-finalization-phase-01)
- [`context` is optional: `recording` (studio) or `performance` (live).](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05)
- [`artist` is a list and may be empty; `derivativeOf` records a remix or cover; `notes` holds document-level text.](#schema-revision-phase-01--session-2)
- [Lyrics, annotation and notes are separate span fields; lyrics stay in the file.](#shared-links-treat-lyrics-like-any-other-view-2026-10-03)
- [`fileFormatVersion` changes only when the meaning of existing data changes; files upgrade on load, one step at a time, and are never downgraded.](#file-format-integrity-round-2-2026-09-27)
- [Format 2 removed `sharedTimePoints`, `hierarchicalEnforcement` and `confidence`.](#schema-review-three-fields-cut-2026-10-31)
- [The widget once called the form diagram is segmentation (`type: "segmentation"`, "Segments" on screen); format 3 renamed it.](#segments-not-form-diagram-2026-11-25)
- [The planned texture and timbre widget is called Streams.](#the-texture-widget-is-called-streams-2026-11-28)
- [Streams' design (`widgets/streams.md`): thickness is prominence, colour is depth, both stored 0–1 whatever the step count; optional groups; ends attach to moments or are left apart on purpose.](#streams-designed-2026-11-29)
- [Streams is built (format `type: "streams"`): depth is heard distance, both values take 3, 5 or custom steps, the guides start near phrase length, and stream spans take commentary.](#streams-built-2026-11-29)
- [A stream end on a Segments boundary moves with it, in the same undo step, unless another boundary stays there or the end was left short.](#attached-stream-ends-follow-2026-11-29)
- [Removing a widget or a stream that holds spans asks first, in a warning that counts what goes; commentary on removed spans stays on its stretch of time.](#a-warning-before-removing-analysis-2026-11-29)
- [A stream span moves whole by dragging it; a stream's type changes from its ⋯; names drag to reorder streams and groups.](#streams-moving-retyping-and-reordering-2026-11-29)
- [The JSON Schema is the published contract; `src/types/strata.ts` mirrors it, and a test checks what the app writes against it.](#file-format-integrity-round-2-2026-09-27)
- [Every document enters through one reader, which refuses what it can't interpret, names where, and keeps layers it can't draw.](#trust-and-format-integrity-round-1-2026-09-27)
- [Saved files record the app version that wrote them.](#file-format-integrity-round-2-2026-09-27)
- [Help shows the package version, raised for each named release, and the commit: "Strata 0.1.0 (b88f438)".](#stratas-version-in-help-2026-11-23)
- [A colour may be `"none"` (no colour) as well as `null` (use the layer default).](#color-picker--layer-defaults-phase-2x-2026-06-30)
- [A `.strata` file links to an MEI file only by sharing a `work` value.](#corpus-builder)

**How the diagram looks**

- [Light mode only, in Inter, sentence case.](#visual-design-phase-07-2026-06-20)
- [Layers pack flush at one bracket height; each layer measures one analytical level.](#visual-design-phase-07-2026-06-20)
- [A span is one path, drawn as an island a hair apart from its neighbours, with a flat top always.](#form-diagram-shape-model--adjoin-rework-2026-06-27)
- [Each end has a cap (rounded, square, angled, open or elision) and the line is solid or dashed; the drawing is a choice apart from the data.](#form-diagram-shape-model--adjoin-rework-2026-06-27)
- [Choosing a boundary type resets that end's cap; the caps stay in the open.](#elision-rendering--boundary-first-shape-control-2026-07-25)
- [An elision is drawn, never stored: the cap reaches 8px past the boundary, one end at a time, and the analyst picks which bracket sits on top.](#trust-and-format-integrity-round-1-2026-09-27)
- [Two open caps that meet join into one shape.](#paused-clicks-stay-paused-open-caps-fill-and-join-issue-links-2026-10-01)
- [Grouping is an ordinary span on a higher layer, not a construct of its own.](#form-diagram-shape-model--adjoin-rework-2026-06-27)
- [The label sits above the shape and the annotation inside, set per layer; text size is per layer (S, M, L).](#layer-text-size-2026-09-27)
- [The app places labels; an above label never truncates, and falls back to the short label, then to a hover card.](#hidden-labels-show-on-hover-and-selection-2026-10-02)
- [Inside text keeps clear of rounded and angled ends.](#inside-text-keeps-clear-of-rounded-and-angled-ends-2026-10-02)
- [A layer can draw thin bars instead of brackets (key areas).](#point-markers--redesign-2026-07-04)
- [Colour is per span, fill and stroke apart; the layer's default colours are editable.](#color-picker--layer-defaults-phase-2x-2026-06-30)
- [The palette offers muted shades first; Quick pick offers seven muted hues and a grey.](#quick-pick-colours-and-a-colour-blind-safe-switch-2026-10-24)
- [Text on a fill meets 4.5:1.](#muted-fills-same-label-same-fill-legible-text-on-any-fill-2026-10-24)
- [A colour-blind safe switch is the viewer's preference and never changes the file.](#quick-pick-colours-and-a-colour-blind-safe-switch-2026-10-24)
- [A span can carry one of four faint fill patterns.](#fill-patterns-2026-10-24)
- [The timeline stops at the track's end, with no shaded margin past it.](#the-timeline-stops-at-the-tracks-end-2026-11-25)

**Drawing and editing spans**

- [B places a boundary on the active layer, playing or paused; Space plays and pauses.](#space-plays-b-marks-a-boundary-2026-10-01)
- [B in an empty stretch fills both sides unless the layer turns that off; Shift+B ends the span there.](#b-in-an-empty-stretch-shiftb-fit-to-the-grid-2026-10-02)
- [You drag boundaries, never whole spans; a drag stops at the neighbour and at a width you can still see.](#phase-2-implementation-form-diagram--milestone-a)
- [Typed start and end times keep the layer tiled.](#trust-and-format-integrity-round-1-2026-09-27)
- [Shift-click selects a range, Ctrl-click toggles, and a drag draws a box, even from a span.](#phase-25-merge--interaction-completion-2026-06-30)
- [Several selected spans edit together in one undo step.](#merge-implementation-phase-25)
- [Merge joins consecutive spans in one layer, through a dialog only for real conflicts; the merged span records `mergedFrom`.](#merge)
- [Merge is on Ctrl+J, right-click and the Inspector.](#ui-review-fixes-and-tighter-chrome-2026-09-27)
- [Right-click holds every span operation.](#phase-25-merge--interaction-completion-2026-06-30)
- [Only Delete removes spans or a marker; Backspace doesn't.](#backspace-no-longer-deletes-spans-2026-10-24)
- [Arrow keys move the selection through spans and layers; Enter edits the label.](#keyboard-navigation-of-spans-2026-09-27)
- [Undo groups a whole gesture: one drag, one field's typing.](#trust-and-format-integrity-round-1-2026-09-27)
- [Ctrl/⌘+C and V copy parts of spans onto others, one onto many or run onto run.](#copy-and-paste-several-spans-2026-10-24)
- [Picking a type replaces a label only when the label came from a type.](#a-spans-label-follows-its-type-2026-10-01)
- [Quick pick offers types, shapes and fills on number keys above the selection.](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05)
- [On the bar layer, Quick pick's types are counts instead: 1–8, "=1" to elide one counted bar, None.](#ui-review-the-layer-menu-folds-quick-pick-counts-bars-2026-11-26)
- [One fill can reach every span with the same label, or a whole letter family.](#the-tracks-end-shows-quick-pick-closes-filling-a-letter-family-2026-11-05)
- [To end runs a span to the track's end.](#to-end-2026-10-24)
- [Inline label editing and Duplicate are dropped.](#improvement-backlog-batch-2-2026-07-03)

**Grouping and linked layers**

- [Group into… makes one span over the selection on another layer; Copy to layer… copies a span up or down.](#schema-review-three-fields-cut-2026-10-31)
- [The span on the higher layer is the parent (`parentId`); parent links record the hierarchy.](#group-spans-into-another-layer-2026-10-24)
- [Boundaries at the same moment in different layers move together, linked or not; Alt-drag moves one alone, and a locked layer stays put. An amber mark shows a boundary within half a second of a finer layer's line but not on it, and offers to move it there or line up the layer.](#shared-moments-move-together-2026-11-26)
- [The one-click actions never cut or replace a span.](#group-spans-into-another-layer-2026-10-24)
- [When a parent goes, its children follow or unlink.](#schema-review-three-fields-cut-2026-10-31)
- [Splitting a parent snaps to a child boundary within half a second, and each child joins the half holding most of it.](#splitting-a-parent-2026-10-31)
- [You choose what Copy to layer takes; lyrics, notes and commentary start unticked.](#choosing-what-copy-to-layer-takes-2026-10-31)
- [Hierarchical enforcement, if built, means cross-layer nesting, and stays off unless an analyst turns it on.](#phase-2-implementation-layer-management--24-part-2)

**The timeline, the beat grid and playback**

- [100% is a fixed 10 px a second; the timeline fits the window on every load.](#correctness-pass-post-phase-2-polish)
- [Zoom runs from the fit (or 100%) to 5000%, with its own scrollbar.](#timeline-zoom--scroll-phase-2-polish)
- [The view follows the playhead only while it plays.](#shared-timeline-axis-phase-16)
- [Clicking the ruler seeks; a paused click on a span seeks there; a double-click plays from it; a seek while paused stays paused.](#paused-clicks-stay-paused-open-caps-fill-and-join-issue-links-2026-10-01)
- [Key presses read the player's exact time.](#getting-around-the-timeline-2026-10-01)
- [The playhead and marks follow what is heard: a headphone delay, set per browser and never in the file, comes off while it plays, and the playhead never steps back as playback starts.](#listening-delay-is-the-listeners-2026-11-27)
- [The beat grid is a list of segments, each with one tempo and meter; beats are computed, and a stretch between segments is free.](#beat-grid-2026-09-29)
- [Bar numbers run on across a free stretch unless a segment sets its first bar.](#beat-grid-2026-09-29)
- [T taps the grid in, rounded to a whole BPM and reaching back to where the music starts; Shift+T stops it.](#tap-along-refinements-click-to-seek-a-visible-pause-2026-10-01)
- [Snapping is off by default and remembered per browser, never in the file.](#snapping-remembered-as-a-preference-2026-09-29)
- [The Grid menu shows what fits its state, and can start a grid by hand.](#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24)
- [The metronome clicks the grid and tunes it to a thousandth of a BPM.](#click-track-and-beat-matching-2026-10-24)
- [Quick setup by tempo fills a layer with a span every N bars.](#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24)
- [A span's length in bars can be stepped or typed, and later boundaries move with it.](#typed-phrase-lengths-quick-pick-fixes-and-drawn-shapes-2026-10-24)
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
- [The beat grid can be made from the bar layer, or from selected bars: a stretch per bar at its own tempo, equal tempos merged, replacing the grid only where the bars are.](#the-beat-grid-from-the-bars-2026-11-25)
- [Fit boundaries to the grid moves a layer's boundaries to bars or beats.](#b-in-an-empty-stretch-shiftb-fit-to-the-grid-2026-10-02)
- [Rewind goes to 0:00.](#player-chrome-phase-03)
- [The play bar's ⚙ holds speed (0.25–1.25× and a custom speed, 0.25× at the slowest on YouTube, 0.1× on an audio file), the headphone delay, changing the source and where the video sits; a speed other than 1× and a delay that's on show beside it. In an embed it holds only speed and delay.](#speed-and-delay-in-one-settings-menu-2026-11-27)
- [Shift+< and Shift+> step the speed by a quarter, as in YouTube; the metronome's bigger nudge is Alt/Option with , and . instead. An audio file can play with its pitch kept or, like tape, lowered.](#speed-keys-and-tape-style-slowing-2026-11-28)
- [The play bar's clock reads m:ss; editable times keep milliseconds.](#ui-review-fixes-and-tighter-chrome-2026-09-27)

**The player**

- [Local audio files play as well as YouTube, through one set of controls.](#source-linking-2026-07-02)
- [A YouTube link is pasted in any shape and stored in one form.](#source-linking-2026-07-02)
- [Relinking the same media keeps its offset; new media resets it.](#source-linking-2026-07-02)
- [Nothing is ever drawn over the YouTube player; dialogs and menus move clear of it.](#menus-keep-clear-of-the-player-2026-10-02)
- [The player is never hidden or under 200×200: it sits docked below the fold or as the corner mini player, which is where it starts.](#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24)

**Point markers and keys**

- [M or the Marker button places a marker at the playhead; markers drag and snap to boundaries.](#file-format-integrity-round-2-2026-09-27)
- [Markers sit in a band at the foot of the Segments block, which takes no space while there are none.](#marker-band-absent-events-and-the-diagram-control-bar-2026-07-24-cont)
- [Selecting a marker and selecting spans exclude each other.](#point-markers--implementation-2026-07-03)
- [A marker's `kind` picks which fields lead, and never restricts what it holds.](#point-markers--redesign-2026-07-04)
- [Built-in marker types (cadences, Sonata Theory, general events) ship in code.](#ui-copy-pass--point-marker-vocabulary-2026-07-24)
- [A caption reads `V:PAC`, joining key and type only when both are set; the key field is labelled "In key".](#ui-copy-pass--point-marker-vocabulary-2026-07-24)
- [An absent marker's caption is struck through.](#marker-band-absent-events-and-the-diagram-control-bar-2026-07-24-cont)
- [A document switch hides cadence captions.](#point-markers--redesign-2026-07-04)
- [The home key is a tonic and a mode from a vocabulary of modes; Major and Minor lead.](#point-markers--redesign-2026-07-04)
- [`keyArea` and `harmonicContext` hold Roman numerals; accidentals convert to Unicode by whole token.](#trust-and-format-integrity-round-1-2026-09-27)
- [A symbol palette inserts symbols into the free-text fields.](#symbol-palette-for-free-text-fields-2026-09-27)

**Vocabulary**

- [Built-in terms ship in code, grouped into libraries and optional packs; files store only ids.](#vocabulary-libraries-2026-10-01)
- [A term has one id and one meaning wherever it is listed; `broader` lets a query roll terms up.](#vocabulary-libraries-2026-10-01)
- [Letters are made, not listed: `a-section`, `a-prime`, `a-double-prime`, as queryable types.](#v1-feature-scope-phase-06)
- [A file can carry types of its own.](#v1-feature-scope-phase-06)
- [Packs import and export as `.vocab.json`; a clashing id is left out.](#vocabulary-packs-2026-10-01)
- [The Type picker leads with the layer's types in order of first appearance, then suggests from its library.](#the-type-picker-follows-the-layer-2026-10-01)
- [A layer can name its library (`Layer.library`).](#quick-entry-2026-10-02)
- [Packs switch on in the Libraries dialog.](#the-libraries-dialog-2026-10-01)
- [Adding a type of your own asks for a one-line definition, kept in its `description`; it can stay empty.](#a-definition-for-your-own-types-2026-11-28)
- [Only released libraries are offered: the beta releases General, Pop/Rock, EDM and Form letters; a file's hidden terms still show.](#a-smaller-first-vocabulary-2026-11-28)

**Commentary and lyrics**

- [Commentary anchors to a span or to a stretch of time, and survives merges and deletes.](#written-analysis-widget-2026-09-27)
- [Commentary is Markdown with `[[slug]]` links to spans and markers; raw HTML is never rendered.](#commentary-in-markdown-edited-in-place-2026-10-24)
- [You write commentary in one editor, above the diagram.](#one-commentary-editor-2026-11-05)
- [The stack shows each layer's span at the moment, top down.](#the-commentary-stack-2026-10-01)
- [A bare link shows the label; the link picker inserts `[[slug|Label]]`.](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05)
- [Hide commentary turns the layer off; a chip brings it back.](#hiding-commentary-2026-09-27)
- [Lyrics show by default, in the editor and the reading view.](#lyrics-show-in-the-editor-2026-10-24)

**The interface**

- [A click in a block makes it the widget being edited: its frame darkens, an Editing tag shows, and its keys work; other widgets' keys stand down.](#the-widget-youre-editing-2026-11-29)
- [The Inspector describes the selection; its footer keeps the span verbs everyone uses (Split, Merge, Copy, Paste, Delete).](#where-controls-live-2026-11-26)
- [Each block has two rows in edit mode, its name and view, then its tools; a tool row holds about six things, and more become named menus whose items say what they do and what they act on.](#where-controls-live-2026-11-26)
- [Big jobs open as a mode inside their block; `⋯` menus hold settings, never one-off jobs; nothing moves without a named new home.](#where-controls-live-2026-11-26)
- [The layer menu keeps what a layer is and does in view; how it looks (default colors, text size, thin bars, under the layer, show hypermeter) folds into Appearance, closed until opened and remembered.](#ui-review-the-layer-menu-folds-quick-pick-counts-bars-2026-11-26)
- [The Tempo block has a tool row while editing: View ▾ (as marked, smoothed, deviation, smoothing) and Scale ▾; a tempo row's `⋯` keeps its name and the layer it reads.](#tempo-gets-a-tool-row-2026-11-26)
- [The bar tools, Elide included, live in Segments' Bars menu, shown only once there is a bar layer; Tempo is offered, not added, when the bar layer's smoothed tempo ranges more than 4 BPM.](#the-bars-menu-waits-for-the-bar-layer-2026-11-26)
- [An ellipsis marks a menu item or tool that asks for something before it acts; buttons named for a place (Share, Export) and ▾ menus get none.](#where-controls-live-2026-11-26)
- [A menu row is a name; its header says once what it acts on; one hint line at the foot explains the highlighted row, or what to do first; a form's button names the outcome.](#menus-are-names-2026-11-26)
- [A change made from a menu shows on the diagram with a toast naming it, with Undo; menus don't report results in their own text.](#menus-are-names-2026-11-26)
- [First-run text shows keys rather than sentences about keys, names the outcome on its buttons, and puts examples in placeholders.](#first-run-text-2026-11-26)
- [Merge, however it's made, Split from the Inspector or the right-click menu, and Delete, from a button or the Delete key, confirm with a toast and Undo; a boundary placed with B doesn't.](#merge-split-and-delete-confirm-with-a-toast-2026-11-26)
- [The beat grid can be hidden without losing it (Grid menu, or Grid in the reading view's Show); snapping still works, and the choice is remembered in the browser.](#showing-and-hiding-the-grid-2026-11-26)
- [Normalize's Smooth keeps bars far off their neighbours (more than 25% off the running median of seven) as marked and smooths the runs between them.](#the-controls-rebuilt-2026-11-26)
- [Normalize offers Steady between ramps only when the bars have a steady stretch of 16 bars or more and, elsewhere, a tempo more than 4 BPM from it; its corners are proposals, moved a bar at a time.](#steady-between-ramps-2026-11-26)
- [R re-taps: the nearest boundary on the active layer moves to the average of its re-taps this session, the original mark set aside.](#re-tapping-boundaries-2026-11-26)
- [A tempo map is steady stretches and ramps at an even rate, a percent or a number of BPM a bar, fitted as one continuous line; the tempo widget shows it, and Steady between ramps fits the bars to it.](#the-tempo-map-2026-11-26)
- [The Inspector sits on a tinted ground, each section a white group; labels are in sentence case and fields are filled, not outlined; Merge is one menu.](#the-controls-rebuilt-2026-11-26)
- [The Inspector is a collapsible right-hand column that hosts the selected thing's editor; it starts collapsed and opens on a selection.](#app-shell--inspector-2026-06-27)
- [The span Inspector is one column of sections (Timing, Describe, Shape & color, More), each folding on its own.](#the-inspector-as-sections-zoom-in-the-reading-view-2026-11-05)
- [Timing lays out each end with its boundary type.](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05)
- [The diagram is anchored to the ruler at the bottom of the work area, with room above it.](#app-shell--inspector-2026-06-27)
- [Boundary and Marker sit in the diagram's top bar; there is no bottom strip.](#ui-review-fixes-and-tighter-chrome-2026-09-27)
- [A new analysis asks for title, artist, source, tempo and meter; the rest is under Advanced.](#a-shorter-new-analysis-dialog-darker-interface-greys-2026-10-24)
- [A new analysis starts with one layer, "Form", and a layer is always active.](#ui-review-fixes-and-tighter-chrome-2026-09-27)
- [The layer names collapse to a rail, size to fit, and a hidden layer gives up its row.](#layer-names-sized-to-fit-2026-11-06)
- [What every block shares sits on the ruler under them: the names' collapse in its left cell, zoom at its right end. A block's tool row shows only while it is the widget being edited; its bar keeps a hide icon and one ⋯.](#ui-pass-after-streams-2026-11-29)
- [Layers reorder by drag; a new layer goes on top.](#phase-2-implementation-layer-management--24-part-2)
- [The interface says "layers".](#levels-not-layers-in-the-interface-2026-10-01)
- [Every popover closes on a press outside it.](#typed-phrase-lengths-quick-pick-fixes-and-drawn-shapes-2026-10-24)
- [Text is at least 11px, muted text is #475569, and every field is named for screen readers.](#space-plays-b-marks-a-boundary-2026-10-01)
- [Help is a page over the whole window: the guide and every shortcut. The YouTube player leaves the page while it's open and comes back paused where it was; only Esc acts. Report an issue (in Help ▾) opens a prefilled form.](#help-is-a-page-2026-11-26)
- [The app's text: a person does things, in plain American English, with tooltips that are never the only route.](#people-do-things-in-stratas-text-2026-11-05)

**Reading, sharing, embedding and export**

- [The reading view lays an analysis out for reading, with editing off.](#the-reading-view-2026-10-01)
- [What the reading view shows is one View ▾ menu of checked rows, not a row of chips.](#reading-view-has-a-view-menu-2026-11-26)
- [On a phone Strata reads and plays: the reading view stacks, and editing waits for a wider screen.](#read-and-play-on-a-phone-2026-11-23)
- [While playing, the view follows a playhead that walks off it and shows where a seek lands, but leaves alone a view the reader scrolled away.](#following-the-playhead-2026-11-23)
- [A reader hides a layer in the reading view with the eye on its name; it changes the view, never the file.](#hiding-layers-in-the-reading-view-2026-11-23)
- [The app bar is File ▾, Undo and Redo, the analysis's title (it opens Document settings), then Reading view, Share and Help ▾; nothing folds.](#the-app-bar-2026-11-26)
- [You share an analysis as a link to its file (`?src=`); Strata reads GitHub, Dropbox, OneDrive and Google Drive links.](#share-from-the-toolbar-dropbox-and-onedrive-links-2026-10-02)
- [Strata stays link-only, with no hosted files and no general fetch proxy; its one server piece reads Drive files by id with a key held on the server.](#google-drive-links-through-a-drive-only-proxy-2026-11-28)
- [Shared links treat lyrics like any other view.](#shared-links-treat-lyrics-like-any-other-view-2026-10-03)
- [A page embeds Strata in an iframe (`?embed`), with a focus, layers and window messages.](#embedding-an-analysis-2026-10-03)
- [An embed shows zoom controls, opens a whole track at 100%, and shows layer names at 640px and wider.](#embed-layout-on-wide-screens-2026-11-06)
- [A `?new` link starts an analysis with its setup filled in; the tonic is passed as written.](#starting-an-analysis-from-a-link-2026-10-03)
- [A page that opens Strata on its file with `return=` gets the file back by window message when the analyst chooses Save to …; Strata holds no credential.](#saving-back-to-the-page-that-opened-strata-2026-11-27)
- [The figure exports as SVG and PNG from the editor's own drawing, with its own layer choice and spans cut at the range.](#export-choose-layers-cut-spans-at-the-range-2026-10-02)
- [Export has a checkbox per widget: the chosen ones stack over one time axis, or save as separate files that line up; the PDF is the stacked figure.](#several-widgets-in-one-figure-2026-11-28)
- [PDF goes through the browser's print dialog, with no library.](#save-as-pdf-through-the-print-dialog-2026-11-23)
- [The PDF can carry the range's commentary after the figure; the SVG and PNG stay figures.](#commentary-in-the-pdf-2026-11-23)
- [Commentary exports as one HTML page; Markdown is the second option.](#widgets)
- [Example analyses live in `public/demos/` under CC BY 4.0, and the first screen lists them.](#example-analyses-2026-10-02)
- [A demo corpus ships with the release.](#launch)

**Architecture, scope and process**

- [React, Vite and TypeScript, client-side, with no backend.](#tech-stack)
- [Zustand with zundo for state, the UI state outside undo.](#tech-stack)
- [Tailwind and shadcn/ui on Radix, never a hand-rolled primitive.](#phase-2-implementation-layer-management--24-part-2)
- [Files save in place where the browser allows, by download elsewhere, with a crash copy every 30 seconds.](#tech-stack)
- [A widget is a `WidgetDefinition` object whose render component never edits.](#widget-contract-phase-02)
- [The Segments block's figure is one pure component, shared by the editor, export and embed.](#render--edit-split-2026-09-27)
- [The time point pool is computed from the layers, never stored.](#schema-review-three-fields-cut-2026-10-31)
- [The energy contour, when built, uses control points with a 0–1 intensity and stored transitions.](#energy-contour-widget)
- [A sound-layers widget will name its rows from a shared list.](#sound-layers-come-from-a-shared-list-2026-10-01)
- [The playhead is the only thing that redraws every frame.](#trust-and-format-integrity-round-1-2026-09-27)
- [Merging into `main` is a release; an open tab keeps its version.](#releases-and-open-tabs-2026-10-02)
- [Tests run in Node unless a file needs a DOM; the audit runs weekly.](#faster-checks-tests-in-node-a-weekly-audit-2026-10-05)
- [Lint runs React's full hooks set; CI fails on a `TEMPORARY` marker.](#reacts-newer-checks-on-2026-10-16)
- [ESLint's tools need no minimatch override: since ESLint 10.15 and typescript-eslint 8.74 they ask for 11 themselves.](#lint-tools-use-a-patched-minimatch-2026-11-07)
- [The beta analyses one recording at a time; a Corpus Builder is planned for version 2, its backend still open.](#the-corpus-builder-is-planned-for-version-2-2026-10-31)
- [The Library may never be built.](#architecture-1)
- [Report-building across widgets waits for version 2.](#widgets)
- [Strata's public docs are written for analysts first.](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05)

---

## Find a decision

By area, in the order the entries were made:

**File format and schema:** [File Format](#file-format) · [Span Data Model](#span-data-model) · [File-Level Metadata](#file-level-metadata) · [Schema](#schema) · [Shared Time Point Pool](#shared-time-point-pool) · [Source References](#source-references) · [Schema Finalization (Phase 0.1)](#schema-finalization-phase-01) · [Schema Revision (Phase 0.1 — Session 2)](#schema-revision-phase-01--session-2) · [Schema Changes (Phase 2 prep, 2026-06-20)](#schema-changes-phase-2-prep-2026-06-20) · [Trust and Format Integrity, Round 1 (2026-09-27)](#trust-and-format-integrity-round-1-2026-09-27) · [File Format Integrity, Round 2 (2026-09-27)](#file-format-integrity-round-2-2026-09-27) · [Fill Patterns (2026-10-24)](#fill-patterns-2026-10-24) · [Schema Review: Three Fields Cut (2026-10-31)](#schema-review-three-fields-cut-2026-10-31) · [Public Docs for Analysts; American Spelling; "Live Performance" (2026-11-05)](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05) · [Strata's Version in Help (2026-11-23)](#stratas-version-in-help-2026-11-23) · [The Hypermeter Is Its Own Field (2026-11-26)](#the-hypermeter-is-its-own-field-2026-11-26) · [Files Named by Title and Artist (2026-11-28)](#files-named-by-title-and-artist-2026-11-28)

**Drawing and editing segments:** [Merge UX (Phase 0.5)](#merge-ux-phase-05) · [Hierarchical Enforcement](#hierarchical-enforcement) · [Form Diagram Editor — Interaction Model](#form-diagram-editor--interaction-model) · [Merge](#merge) · [Form Diagram Editor (Phase 0.4)](#form-diagram-editor-phase-04) · [Phase 2 Implementation (Form Diagram — Milestone A)](#phase-2-implementation-form-diagram--milestone-a) · [Merge Implementation (Phase 2.5)](#merge-implementation-phase-25) · [Form Diagram Shape Model — Adjoin Rework (2026-06-27)](#form-diagram-shape-model--adjoin-rework-2026-06-27) · [Label Collision Strategy (2026-06-27)](#label-collision-strategy-2026-06-27) · [Phase 2.5 Merge — Interaction Completion (2026-06-30)](#phase-25-merge--interaction-completion-2026-06-30) · [Elision Rendering & Boundary-First Shape Control (2026-07-25)](#elision-rendering--boundary-first-shape-control-2026-07-25) · [Keyboard Navigation of Spans (2026-09-27)](#keyboard-navigation-of-spans-2026-09-27) · [Space Plays, B Marks a Boundary (2026-10-01)](#space-plays-b-marks-a-boundary-2026-10-01) · [Paused Clicks Stay Paused; Open Caps Fill and Join; Issue Links (2026-10-01)](#paused-clicks-stay-paused-open-caps-fill-and-join-issue-links-2026-10-01) · [Quick Type (2026-10-01)](#quick-type-2026-10-01) · [Quick Entry (2026-10-02)](#quick-entry-2026-10-02) · [B in an Empty Stretch; Shift+B; Fit to the Grid (2026-10-02)](#b-in-an-empty-stretch-shiftb-fit-to-the-grid-2026-10-02) · [Hidden Labels Show on Hover and Selection (2026-10-02)](#hidden-labels-show-on-hover-and-selection-2026-10-02) · [Inside Text Keeps Clear of Rounded and Angled Ends (2026-10-02)](#inside-text-keeps-clear-of-rounded-and-angled-ends-2026-10-02) · [Quick Setup From the Tempo; a Plainer Grid Menu and Quick Pick (2026-10-24)](#quick-setup-from-the-tempo-a-plainer-grid-menu-and-quick-pick-2026-10-24) · [Typed Phrase Lengths; Quick Pick Fixes and Drawn Shapes (2026-10-24)](#typed-phrase-lengths-quick-pick-fixes-and-drawn-shapes-2026-10-24) · [Muted Fills; Same Label, Same Fill; Legible Text on Any Fill (2026-10-24)](#muted-fills-same-label-same-fill-legible-text-on-any-fill-2026-10-24) · [To End (2026-10-24)](#to-end-2026-10-24) · [Quick Pick Colours, and a Colour-Blind Safe Switch (2026-10-24)](#quick-pick-colours-and-a-colour-blind-safe-switch-2026-10-24) · [Fill Patterns (2026-10-24)](#fill-patterns-2026-10-24) · [Backspace No Longer Deletes Spans (2026-10-24)](#backspace-no-longer-deletes-spans-2026-10-24) · [Copy and Paste Between Spans (2026-10-24)](#copy-and-paste-between-spans-2026-10-24) · [Copy and Paste Several Spans (2026-10-24)](#copy-and-paste-several-spans-2026-10-24) · [Splitting a Parent (2026-10-31)](#splitting-a-parent-2026-10-31) · [The Track's End Shows; Quick Pick Closes; Filling a Letter Family (2026-11-05)](#the-tracks-end-shows-quick-pick-closes-filling-a-letter-family-2026-11-05) · [The Timeline Stops at the Track's End (2026-11-25)](#the-timeline-stops-at-the-tracks-end-2026-11-25)

**Layers:** [Phase 2 Implementation (Layer Management — 2.4 part 1)](#phase-2-implementation-layer-management--24-part-1) · [Phase 2 Implementation (Layer Management — 2.4 part 2)](#phase-2-implementation-layer-management--24-part-2) · [Color Picker & Layer Defaults (Phase 2.x, 2026-06-30)](#color-picker--layer-defaults-phase-2x-2026-06-30) · [Layer Text Size (2026-09-27)](#layer-text-size-2026-09-27) · [Levels, Not Layers, in the Interface (2026-10-01)](#levels-not-layers-in-the-interface-2026-10-01) · [Group Spans Into Another Layer (2026-10-24)](#group-spans-into-another-layer-2026-10-24) · [Schema Review: Three Fields Cut (2026-10-31)](#schema-review-three-fields-cut-2026-10-31) · [Choosing What Copy to Layer Takes (2026-10-31)](#choosing-what-copy-to-layer-takes-2026-10-31) · [Shared Moments Move Together (2026-11-26)](#shared-moments-move-together-2026-11-26)

**Timeline and beat grid:** [Timeline](#timeline) · [Shared Timeline Axis (Phase 1.6)](#shared-timeline-axis-phase-16) · [Timeline Zoom & Scroll (Phase 2 polish)](#timeline-zoom--scroll-phase-2-polish) · [Beat Grid (2026-09-29)](#beat-grid-2026-09-29) · [Snapping Remembered as a Preference (2026-09-29)](#snapping-remembered-as-a-preference-2026-09-29) · [Getting Around the Timeline (2026-10-01)](#getting-around-the-timeline-2026-10-01) · [Beat Grid Input: Tap Along (2026-10-01)](#beat-grid-input-tap-along-2026-10-01) · [Tap-Along Refinements, Click to Seek, a Visible Pause (2026-10-01)](#tap-along-refinements-click-to-seek-a-visible-pause-2026-10-01) · [Click Track and Beat Matching (2026-10-24)](#click-track-and-beat-matching-2026-10-24) · [Numbering Hypermeter (2026-11-20)](#numbering-hypermeter-2026-11-20) · [The Bar Layer (2026-11-25)](#the-bar-layer-2026-11-25) · [Bars From Phrases, Phrases From Bars (2026-11-25)](#bars-from-phrases-phrases-from-bars-2026-11-25) · [The Tempo Lane (2026-11-25)](#the-tempo-lane-2026-11-25) · [Tempo Becomes Its Own Widget (2026-11-25)](#tempo-becomes-its-own-widget-2026-11-25) · [Normalize (2026-11-25)](#normalize-2026-11-25) · [The Tempo Widget, Settled (2026-11-25)](#the-tempo-widget-settled-2026-11-25) · [Widgets as Blocks (2026-11-25)](#widgets-as-blocks-2026-11-25) · [Segments, Not Form Diagram (2026-11-25)](#segments-not-form-diagram-2026-11-25) · [The Beat Grid From the Bars (2026-11-25)](#the-beat-grid-from-the-bars-2026-11-25) · [The Bars Menu Waits for the Bar Layer (2026-11-26)](#the-bars-menu-waits-for-the-bar-layer-2026-11-26) · [The Hypermeter Is Its Own Field (2026-11-26)](#the-hypermeter-is-its-own-field-2026-11-26) · [Tempo Gets a Tool Row (2026-11-26)](#tempo-gets-a-tool-row-2026-11-26) · [A Strip Under the Layer (2026-11-26)](#a-strip-under-the-layer-2026-11-26) · [Steady Between Ramps (2026-11-26)](#steady-between-ramps-2026-11-26) · [The Tempo Map (2026-11-26)](#the-tempo-map-2026-11-26) · [Re-Tapping Boundaries (2026-11-26)](#re-tapping-boundaries-2026-11-26) · [The Texture Widget Is Called Streams (2026-11-28)](#the-texture-widget-is-called-streams-2026-11-28) · [Streams, Designed (2026-11-29)](#streams-designed-2026-11-29) · [Streams, Built (2026-11-29)](#streams-built-2026-11-29) · [The Widget You're Editing (2026-11-29)](#the-widget-youre-editing-2026-11-29) · [Attached Stream Ends Follow (2026-11-29)](#attached-stream-ends-follow-2026-11-29) · [UI Pass After Streams (2026-11-29)](#ui-pass-after-streams-2026-11-29) · [A Warning Before Removing Analysis (2026-11-29)](#a-warning-before-removing-analysis-2026-11-29) · [Streams: Moving, Retyping and Reordering (2026-11-29)](#streams-moving-retyping-and-reordering-2026-11-29)

**Point markers:** [Point Markers](#point-markers) · [Point Markers — Implementation (2026-07-03)](#point-markers--implementation-2026-07-03) · [Point Markers — Redesign (2026-07-04)](#point-markers--redesign-2026-07-04) · [Marker Band, Absent Events, and the Diagram Control Bar (2026-07-24, cont.)](#marker-band-absent-events-and-the-diagram-control-bar-2026-07-24-cont)

**Vocabulary and types:** [Vocabulary](#vocabulary) · [UI Copy Pass & Point Marker Vocabulary (2026-07-24)](#ui-copy-pass--point-marker-vocabulary-2026-07-24) · [Vocabulary Libraries (2026-10-01)](#vocabulary-libraries-2026-10-01) · [A Span's Label Follows Its Type (2026-10-01)](#a-spans-label-follows-its-type-2026-10-01) · [Vocabulary Packs (2026-10-01)](#vocabulary-packs-2026-10-01) · [The Libraries Dialog (2026-10-01)](#the-libraries-dialog-2026-10-01) · [The Type Picker Follows the Layer (2026-10-01)](#the-type-picker-follows-the-layer-2026-10-01) · [Sound Layers Come From a Shared List (2026-10-01)](#sound-layers-come-from-a-shared-list-2026-10-01) · [A Smaller First Vocabulary (2026-11-28)](#a-smaller-first-vocabulary-2026-11-28) · [A Definition for Your Own Types (2026-11-28)](#a-definition-for-your-own-types-2026-11-28)

**Commentary and lyrics:** [Written Analysis Widget (2026-09-27)](#written-analysis-widget-2026-09-27) · [Commentary Links to Point Markers (2026-09-27)](#commentary-links-to-point-markers-2026-09-27) · [Commentary on a Stretch of Time (2026-09-27)](#commentary-on-a-stretch-of-time-2026-09-27) · [Hiding Commentary (2026-09-27)](#hiding-commentary-2026-09-27) · [The Commentary Stack (2026-10-01)](#the-commentary-stack-2026-10-01) · [Lyrics Stay in the File; Shared Views Leave Them Out by Default (2026-10-01)](#lyrics-stay-in-the-file-shared-views-leave-them-out-by-default-2026-10-01) · [Shared Links Treat Lyrics Like Any Other View (2026-10-03)](#shared-links-treat-lyrics-like-any-other-view-2026-10-03) · [Lyrics Show in the Editor (2026-10-24)](#lyrics-show-in-the-editor-2026-10-24) · [Fixes From a Real Analysis: Stray Type List, Bar Over the Inspector, Untitled Spans (2026-10-24)](#fixes-from-a-real-analysis-stray-type-list-bar-over-the-inspector-untitled-spans-2026-10-24) · [Commentary in Markdown, Edited in Place (2026-10-24)](#commentary-in-markdown-edited-in-place-2026-10-24) · [One Commentary Editor (2026-11-05)](#one-commentary-editor-2026-11-05)

**The player and the source:** [Player Chrome (Phase 0.3)](#player-chrome-phase-03) · [Source Linking (2026-07-02)](#source-linking-2026-07-02) · [Video Curtain Covers Every Dialog (2026-09-27)](#video-curtain-covers-every-dialog-2026-09-27) · [Dialogs Stay Clear of the Player (2026-09-27)](#dialogs-stay-clear-of-the-player-2026-09-27) · [Video Below the Fold (2026-09-27)](#video-below-the-fold-2026-09-27) · [Menus Keep Clear of the Player (2026-10-02)](#menus-keep-clear-of-the-player-2026-10-02) · [Click Track and Beat Matching (2026-10-24)](#click-track-and-beat-matching-2026-10-24)

**Reading, sharing, embedding and export:** [Sharing](#sharing) · [Embeddable Viewer](#embeddable-viewer) · [Export (2026-09-27)](#export-2026-09-27) · [The Reading View (2026-10-01)](#the-reading-view-2026-10-01) · [Sharing by Link (2026-10-01)](#sharing-by-link-2026-10-01) · [Export: Choose Layers, Cut Spans at the Range (2026-10-02)](#export-choose-layers-cut-spans-at-the-range-2026-10-02) · [Share From the Toolbar; Dropbox and OneDrive Links (2026-10-02)](#share-from-the-toolbar-dropbox-and-onedrive-links-2026-10-02) · [Example Analyses (2026-10-02)](#example-analyses-2026-10-02) · [Embedding an Analysis (2026-10-03)](#embedding-an-analysis-2026-10-03) · [Starting an Analysis from a Link (2026-10-03)](#starting-an-analysis-from-a-link-2026-10-03) · [Embed Zoom (2026-11-06)](#embed-zoom-2026-11-06) · [Embed Layout on Wide Screens (2026-11-06)](#embed-layout-on-wide-screens-2026-11-06) · [Layer Names Sized to Fit (2026-11-06)](#layer-names-sized-to-fit-2026-11-06) · [Save as PDF Through the Print Dialog (2026-11-23)](#save-as-pdf-through-the-print-dialog-2026-11-23) · [Commentary in the PDF (2026-11-23)](#commentary-in-the-pdf-2026-11-23) · [Read and Play on a Phone (2026-11-23)](#read-and-play-on-a-phone-2026-11-23) · [Following the Playhead (2026-11-23)](#following-the-playhead-2026-11-23) · [Hiding Layers in the Reading View (2026-11-23)](#hiding-layers-in-the-reading-view-2026-11-23) · [The Toolbar Folds When Narrow (2026-11-23)](#the-toolbar-folds-when-narrow-2026-11-23) · [Link-Only Through the Beta (2026-11-23)](#link-only-through-the-beta-2026-11-23) · [Google Drive Links Through a Drive-Only Proxy (2026-11-28)](#google-drive-links-through-a-drive-only-proxy-2026-11-28) · [Reading View Has a View Menu (2026-11-26)](#reading-view-has-a-view-menu-2026-11-26) · [Saving Back to the Page That Opened Strata (2026-11-27)](#saving-back-to-the-page-that-opened-strata-2026-11-27) · [Several Widgets in One Figure (2026-11-28)](#several-widgets-in-one-figure-2026-11-28)

**The app shell, help and wording:** [Visual Design (Phase 0.7, 2026-06-20)](#visual-design-phase-07-2026-06-20) · [App Shell & Inspector (2026-06-27)](#app-shell--inspector-2026-06-27) · [Global Settings & Toolbar Cleanup (2026-06-30)](#global-settings--toolbar-cleanup-2026-06-30) · [Help and Beta Notice (2026-09-27)](#help-and-beta-notice-2026-09-27) · [Symbol Palette for Free-Text Fields (2026-09-27)](#symbol-palette-for-free-text-fields-2026-09-27) · [UI Copy Pass, Batch 3 (2026-09-27)](#ui-copy-pass-batch-3-2026-09-27) · [UI Review Fixes and Tighter Chrome (2026-09-27)](#ui-review-fixes-and-tighter-chrome-2026-09-27) · [The Span Inspector: a Header and Three Tabs (2026-10-01)](#the-span-inspector-a-header-and-three-tabs-2026-10-01) · [Inspector Tabs That Stand Out; Confidence Explained (2026-10-02)](#inspector-tabs-that-stand-out-confidence-explained-2026-10-02) · [How the App's Text Reads (2026-10-03)](#how-the-apps-text-reads-2026-10-03) · [Copy Pass, Second Round (2026-10-03)](#copy-pass-second-round-2026-10-03) · [A Shorter New Analysis Dialog; Darker Interface Greys (2026-10-24)](#a-shorter-new-analysis-dialog-darker-interface-greys-2026-10-24) · [People Do Things in Strata's Text (2026-11-05)](#people-do-things-in-stratas-text-2026-11-05) · [The Inspector as Sections; Zoom in the Reading View (2026-11-05)](#the-inspector-as-sections-zoom-in-the-reading-view-2026-11-05) · [Quick Pick Types on Typed Spans; Timing With Boundaries; Commentary Links (2026-11-05)](#quick-pick-types-on-typed-spans-timing-with-boundaries-commentary-links-2026-11-05) · [Public Docs for Analysts; American Spelling; "Live Performance" (2026-11-05)](#public-docs-for-analysts-american-spelling-live-performance-2026-11-05) · [Where Controls Live (2026-11-26)](#where-controls-live-2026-11-26) · [The Controls Rebuilt (2026-11-26)](#the-controls-rebuilt-2026-11-26) · [Menus Are Names (2026-11-26)](#menus-are-names-2026-11-26) · [The App Bar (2026-11-26)](#the-app-bar-2026-11-26) · [First-Run Text (2026-11-26)](#first-run-text-2026-11-26) · [Merge, Split and Delete Confirm With a Toast (2026-11-26)](#merge-split-and-delete-confirm-with-a-toast-2026-11-26) · [Showing and Hiding the Grid (2026-11-26)](#showing-and-hiding-the-grid-2026-11-26) · [The Bars Menu Waits for the Bar Layer (2026-11-26)](#the-bars-menu-waits-for-the-bar-layer-2026-11-26) · [Tempo Gets a Tool Row (2026-11-26)](#tempo-gets-a-tool-row-2026-11-26) · [UI Review: the Layer Menu Folds, Quick Pick Counts Bars (2026-11-26)](#ui-review-the-layer-menu-folds-quick-pick-counts-bars-2026-11-26) · [Help Is a Page (2026-11-26)](#help-is-a-page-2026-11-26)

**Architecture, scope and process:** [Architecture](#architecture) · [Widgets](#widgets) · [Architecture](#architecture-1) · [Launch](#launch) · [Corpus Builder](#corpus-builder) · [v1 Feature Scope (Phase 0.6)](#v1-feature-scope-phase-06) · [Energy Contour Widget](#energy-contour-widget) · [EDM as Origin — Product Claim Reframe](#edm-as-origin--product-claim-reframe) · [Tech Stack](#tech-stack) · [v1 Scope](#v1-scope) · [Widget Contract (Phase 0.2)](#widget-contract-phase-02) · [Correctness Pass (post-Phase 2 polish)](#correctness-pass-post-phase-2-polish) · [Improvement Backlog Batch 1 (2026-07-03)](#improvement-backlog-batch-1-2026-07-03) · [Improvement Backlog Batch 2 (2026-07-03)](#improvement-backlog-batch-2-2026-07-03) · [Render / Edit Split (2026-09-27)](#render--edit-split-2026-09-27) · [Large-Analysis Performance (2026-09-27)](#large-analysis-performance-2026-09-27) · [Safari and Firefox Read-Through (2026-09-27)](#safari-and-firefox-read-through-2026-09-27) · [Beta Launch Pass (2026-10-01)](#beta-launch-pass-2026-10-01) · [Releases and Open Tabs (2026-10-02)](#releases-and-open-tabs-2026-10-02) · [Faster Checks: Tests in Node, a Weekly Audit (2026-10-05)](#faster-checks-tests-in-node-a-weekly-audit-2026-10-05) · [Development Tools Upgraded (2026-10-07)](#development-tools-upgraded-2026-10-07) · [No Corpus Builder: Strata Stays a One-File Tool (2026-10-16)](#no-corpus-builder-strata-stays-a-one-file-tool-2026-10-16) · [React's Newer Checks On (2026-10-16)](#reacts-newer-checks-on-2026-10-16) · [The Corpus Builder Is Planned for Version 2 (2026-10-31)](#the-corpus-builder-is-planned-for-version-2-2026-10-31) · [Lint Tools Use a Patched minimatch (2026-11-07)](#lint-tools-use-a-patched-minimatch-2026-11-07)

---

## File Format

**Decision:** JSON, not XML.
**Rationale:** Web-native. Zero-friction in JavaScript/React. Human-readable. No parser library required. XML is the legacy desktop-app choice; JSON is correct for a web tool built in 2025+.

---

**Decision:** Custom file extension (`.strata`) wrapping plain JSON.
**Rationale:** Signals "this is an analysis file" rather than generic data. Contents are still plain JSON. Enables future versioning and association with the application.

---

**Decision:** Timestamps stored as seconds (float), not HH:MM:SS strings.
**Rationale:** Seconds is what the YouTube API provides and what arithmetic requires. Display formatting is a rendering concern, not a storage concern.

---

## Span Data Model

**Decision:** Span `id`, `label`, and `slug` are three separate fields.
**Rationale:** `id` is internal and stable (for references). `label` is display text (human-readable, can change). `slug` is the stable human-readable reference key (auto-generated from label, used for inter-widget imports, null until label is set).

---

**Decision:** Overlapping spans are valid data. Hierarchical constraints are a UI mode, not a data constraint.
**Rationale:** EDM and other repertoires require overlapping formal frameworks. Enforcing non-overlap in the data model would make the tool wrong for a significant scholarly use case. The "hierarchical mode" toggle applies the constraint at the editing UI level only.

---

**Decision:** `label` and `type` are separate fields on every span.
**Rationale:** `label` is free text (display). `type` is controlled vocabulary (corpus-queryable). A scholar can call a section "THE DROP" (label) while it is typed as "drop" (type). Cross-corpus comparison requires consistent types, not consistent labels.

---

## File-Level Metadata

**Decision:** `context` field (`recording` / `performance` / `remix`) drives UI progressive disclosure.
**Rationale:** A pop scholar should never see the composer field. A performance studies scholar needs it. One context choice at file creation collapses the metadata form appropriately. The underlying schema supports all contexts — the UI adapts.

---

## Architecture

**Decision:** Analysis Tool and Library are separate products. Build Analysis Tool first.
**Rationale:** Conflating them from the start will prevent v1 from shipping. The file format being open means the Library can be built later without requiring migration.

---

**Decision:** Build in React, client-side, no backend required for v1.
**Rationale:** Maximizes accessibility. No accounts, no server costs, no infrastructure to maintain. Scholars can use it immediately by opening a URL. The Library layer adds backend when ready.

---

## Widgets

**Decision:** Intensity graph is manually drawn, not computed from audio.
**Rationale:** Technically: automated waveform/spectrogram from YouTube is impossible due to browser cross-origin security. Philosophically: sonic intensity is interpretive, not purely acoustic. Manual drawing is epistemically correct for this kind of analysis.

---

**Decision:** The written analysis widget implements hierarchy through prose reference, not nested data constraints.
**Rationale:** Music theory prose *references* events and spans — it does not populate hierarchical schemas. Enforcing hierarchy in the data would be wrong for EDM analysis and unnecessarily rigid for classical analysis. Hierarchy emerges from the writing through live links to span IDs and point marker IDs. This is also the first concrete realization of inter-widget data sharing.

---

**Decision:** Multi-layer form diagrams and the written analysis widget are complementary solutions for different scholarly traditions, not competing ones.
**Rationale:** Multiple flat form diagram layers solve the EDM simultaneous-frameworks problem. The written analysis widget with prose references solves the classical hierarchy problem. Both can coexist in the same file. The architecture does not need to choose between them: an EDM file will typically have two or three form layers; a sonata form file will typically have one form layer plus a written analysis widget.

---

**Decision:** The widget contract includes an export format definition. Each widget declares supported formats and provides a function returning a blob for each.
**Rationale:** The nature of the data differs fundamentally across widget types. A unified cross-widget export format would produce mediocre results for all. The app export UI calls each widget's export function without knowing implementation details, keeping export logic with the widget that owns the data.

---

**Decision:** HTML is the default export format for the written analysis widget. Markdown is a secondary option for technical users.
**Rationale:** Most users lack markdown-aware applications and will see raw syntax rather than rendered output. HTML opens correctly in any browser with no user education required. PDF (from the rendered view) is a third option for handout use cases.

---

**Decision:** Layer visibility is view-state; export respects current visibility.
**Rationale:** Cleaner abstraction than a separate layer-selection step at export time. The visibility toggle has value in-app independent of export — hide one layer, keep another, export what's visible.
*Superseded 2026-10-02: the export dialog now chooses its own layers. See
"Export: Choose Layers, Cut Spans at the Range".*

---

**Decision:** Time-range export uses span-as-shortcut with adjustable handles.
**Rationale:** Clicking a span auto-populates a time-range selector with its start/end times; the analyst can drag handles to adjust for elisions, pickup bars, or surrounding context. The span is a suggestion, not a constraint. Handles formal ambiguity at boundaries gracefully.

---

**Decision:** Multi-widget export is deferred to v2. v1 encourages separate exports.
**Rationale:** Scope control. Composing outputs from multiple widgets into a single document requires a report-builder view. The value is real but not a v1 blocker — scholars can assemble outputs in other tools.

---

## Vocabulary

**Decision:** v1 ships with global built-in types only. Project-level custom types are v2. Community vocabularies are v3+.
**Rationale:** Scope control. The architecture supports all three from day one — the file stores a vocabulary reference. The UI only needs to implement the simplest level first.

---

**Decision:** Point markers use the same three-tier vocabulary system as spans (global built-in / project-level custom / community vocabularies).
**Rationale:** Theoretically precise analytical events — medial caesura, essential expositional closure — are as corpus-queryable as span types. They are *moments* rather than *durations*, which is why they belong in the point marker type vocabulary rather than the span type vocabulary. The vocabulary architecture is the same primitive; the container is different.

---

## Point Markers

**Decision:** "Expected event not present" must be representable in the data model.
**Rationale:** In frameworks like Hepokoski/Darcy, the *absence* of an expected event (e.g., a missing medial caesura) is analytically significant and triggers specific formal consequences. A data model that can only record events that occurred cannot fully support this analytical tradition. Exact implementation is TBD (boolean `absent` field on a point marker, or a layer-level list), but the concept must be present from v1.

---

## Sharing

**Decision:** The `.strata` file is the v1 sharing primitive. No URL-based encoding.
**Rationale:** URL encoding freezes the schema at the moment of implementation — any schema change or new field risks breaking all existing URLs. This is likely why BriFormer cannot evolve its format. Strata analyses will also be substantially larger than BriFormer files and will hit URL size limits quickly. URL-based sharing belongs to the Library phase, where analyses live on a server with real, stable URLs.
**Update:** This also applies to the embeddable viewer. The embed is file-referenced; no URL encoding of analysis data is used in the embed context. The Astro build system handles file resolution at build time.

---

## Timeline

**Decision:** The shared timeline axis implements DAW-style cursor following. When the playback cursor reaches ~80% of the visible area, the timeline scrolls to keep it in frame.
**Rationale:** BriFormer's primary UX failure: zoom in and the playback cursor leaves the visible area. DAW-style cursor following is standard in video editors and DAWs. This is core timeline axis behavior, not something individual widgets implement.

---

## Architecture

**Decision:** Analysis Tool and Library are separate products. Build Analysis Tool first.
**Rationale:** Conflating them from the start will prevent v1 from shipping. The file format being open means the Library can be built later without requiring migration.

**Update (session v0.3):** A third component — the Corpus Manager — sits between the Analysis Tool and the Library. The project now has three components: Analysis Tool (v1), Corpus Manager (v1 or v2), Library (may never be built). See below.

---

**Decision:** Build in React, client-side, no backend required for v1.
**Rationale:** Maximizes accessibility. No accounts, no server costs, no infrastructure to maintain. Scholars can use it immediately by opening a URL. The Library layer adds backend when ready.

---

**Decision:** The Corpus Manager is a distinct third component, sitting between the Analysis Tool and the Library.
**Rationale:** A local-first corpus management view — finding and presenting `.strata` files, grouping them into named projects, enabling lightweight filtering and counting — is architecturally distinct from the single-file Analysis Tool and from the server-backed Library. It may be implemented as a second mode of the Analysis Tool rather than a separate app, but the component boundary is clear.

---

**Decision:** The Library is explicitly deprioritized and may never be built.
**Rationale:** The Analysis Tool and Corpus Manager together constitute a complete and valuable scholarly tool. The Library requires user accounts, a backend, storage, and moderation — substantial engineering for a tool already useful without it.

---

## Schema

**Decision:** Widget extensibility uses a typed envelope pattern. The core schema enforces structure around every layer entry (id, type identifier, label, visibility, display order). The `data` field inside each layer entry is defined by the widget type, not the core schema.
**Rationale:** The core schema says "there is a data field and it is an object." The widget contract says "here is what that object contains." New widget types can be added without modifying the core schema, keeping the core stable while widget definitions evolve independently.
**Update:** The widget contract's render component is the shared primitive between the editor and the embeddable viewer. The viewer instantiates render components only. The editor wraps render components with edit components. This distinction must be maintained as a first-class architectural boundary in implementation.

---

## Launch

**Decision:** A demo corpus ships with the official Strata release.
**Rationale:** Adoption requires a lived demonstration of the corpus query value proposition — describing the feature is insufficient. The epistemic leap from "interesting tool" to "this changes what scholarship can do" happens through working examples on real music scholars recognize, not through feature descriptions. The demo corpus also positions the creator as the first scholar publishing with Strata, not just building it. The Anthemics EDM corpus is the natural seed for the EDM portion.

---

## Corpus Builder

**Decision:** The Corpus Builder is a separate companion application, not a mode of the Analysis Tool.
**Rationale:** Its scope — MEI support, Supabase backend, extensibility surface for external analysis tools — is architecturally distinct from the single-file Analysis Tool. A shared codebase is an open question, but the product boundary is clear.

*2026-10-16: marked superseded by "No Corpus Builder: Strata Stays a One-File Tool". That entry was withdrawn on 2026-10-31 ("The Corpus Builder Is Planned for Version 2"), so this one stands.*

---

**Decision (provisional — under debate):** The Corpus Builder uses Supabase as a personal backend. Each scholar's data lives in their own Supabase project, under their own keys.
**Rationale:** Scholars own their data. Technical collaborators can query the Supabase database directly. The extensibility surface is Supabase itself — external tools access it via API. No backend infrastructure cost for the tool's developer.
**Counter-argument:** A local-only approach (SQLite, no accounts, no internet dependency) is more consistent with the Analysis Tool's no-backend philosophy and imposes zero onboarding friction. A local-first with optional sync model may be the right resolution. See vision.md Section 9.3 for full tradeoff analysis. **Resolve before Corpus Builder development begins.**

*2026-10-16: marked superseded by "No Corpus Builder: Strata Stays a One-File Tool". That entry was withdrawn on 2026-10-31, so this one stands, still provisional.*

---

**Decision:** Linking between `.strata` and MEI files is manual, declared by the scholar, using the existing `work` field.
**Rationale:** Automatic span-level linking between clock-time (.strata) and score-time (MEI) requires a performance alignment map — technically hard and out of scope. Work-identity linking is sufficient for corpus grouping: a `.strata` file and an MEI file that both reference the same `work` value are associated. Human-declared, not computed.

---

*Add new decisions below this line as they are made during development.*

---

## v1 Feature Scope (Phase 0.6)

*Decisions made during the Phase 0.6 v1 feature scope session, conducted collaboratively with Devin Chaloux. Output: v1 Scope section of `_private/build-plan.md`.*

---

**Decision:** `Span.color` is replaced by two independent fields: `Span.fillColor: string | null` and `Span.strokeColor: string | null`. `Layer.colorDefault` is similarly replaced by `Layer.fillColorDefault: string` and `Layer.strokeColorDefault: string`.
**Rationale:** Form diagram spans are arcs and brackets — the fill (interior of the shape) and the stroke (the arc/bracket line) are visually and analytically independent. An analyst may want a light fill with a dark stroke, or a colored stroke with no fill. BriFormer exposes both controls; Strata must as well. Storing them as a single `color` field would force a coupled value that cannot represent this distinction. The change propagates to `src/types/strata.ts` and `schema/strata.schema.json` in Phase 2.

---

**Decision:** The color picker UI shows two labeled rows (Fill / Stroke), each with a curated swatch palette of 8–10 preset colors and a hex input fallback. A "layer default" option sets the field to null, restoring inheritance from the layer's default colors.
**Rationale:** BriFormer's color picker (a large named-color grid) was identified by Devin as poor UX. A small curated swatch palette covers the common cases with one click; the hex input handles custom colors. The "layer default" option makes it easy to clear a per-span override without knowing the layer's exact color value.

---

**Decision:** Per-span fill + stroke color override UI ships in v1. Layer reordering ships in v1 (dnd-kit sortable). `parentId` picker UI is v1.5 — the field is in the schema and displayed read-only in the Advanced section, but no span reference picker is built in v1.
**Rationale:** Color override and layer reordering are both low implementation cost relative to their workflow value. `parentId` picker requires a searchable span reference dropdown that is non-trivial to implement well; the field exists in the schema and can be set programmatically or via future UI without migration. Deferring the picker does not block any core analytical workflow.

---

**Decision:** Custom span type creation and custom point marker type creation are v1 requirements. The UI is a "Add type" flow in the vocabulary type picker, creating a project-level `VocabTerm` stored in `StrataDocument.vocabulary`.
**Rationale:** Classical and common-practice scholars require H&D-framework point marker types (MC, EEC, ESC) and custom formal section labels. Deferring custom types to v2 would make the tool unusable for this audience at launch. This was flagged in a prior session; Phase 0.6 confirms and extends it to span types as well.

---

**Decision:** The built-in vocabulary type picker groups terms by analytical tradition: General, Pop/Rock, EDM, Common Practice, Jazz, Form Letters. A document-level tradition preference controls which group expands by default.
**Rationale:** A flat list of 45+ terms is overwhelming when an analyst needs only 8. Grouping by tradition makes the picker navigable and surfaces the most relevant terms first. The tradition preference is set at document creation and can be changed in document settings; it affects the picker's default state only, never restricts which terms are available.
*Status, 2026-10-01:* built as libraries (see "Vocabulary Libraries"). There is no document-level tradition preference yet: every library starts collapsed under the file's own types, and search reaches all of them.

---

**Decision:** Form-letter span types (A, B, A', B'', etc.) are generated dynamically via a "Letter…" generator in the type picker rather than pre-defined in the built-in vocabulary.
**Rationale:** The number of possible letter-prime combinations is unbounded across analytical traditions and works. Pre-defining even A–F with double-prime variants would require 18+ entries, most of which any given analyst would never use. The dynamic generator lets the analyst specify the letter and prime count on demand; the resulting term is stored as a project-level custom type. `rotation` is the one pre-defined form-letter type because it is a named analytical concept (Hepokoski rotational analysis), not a positional label.

---

**Decision:** Letter-form labels (A-section, B-section, A', Rotation) are vocabulary span *types*, not annotation text. They are corpus-queryable.
**Rationale:** "How often does the B section of a ternary form contain a modulation?" and "How many rotations does this corpus average?" are real corpus questions. If these labels live only in the free-text annotation field, they are not queryable without string matching. Making them vocabulary types gives them the same corpus-query status as `chorus` or `exposition`. This is distinct from phrase-level letter labels (A, B, C for individual phrases within a period or sentence), which are work-specific annotations that go in `Span.annotation` as free text and are not corpus-queryable in a meaningful cross-work sense.

---

**Decision:** Vocabulary pack import (`.vocab.json`) is a v1 feature. Terms from an imported pack merge into `StrataDocument.vocabulary` with a `source` field recording pack provenance. The `.strata` file remains self-contained — no external dependency at open time.
**Rationale:** The vocabulary system is inherently community-driven; no single maintainer can anticipate every analytical tradition's term requirements. Making pack import available at v1 ensures the tool is not a dead end for traditions not covered by the starter set. File-based import requires no server, no accounts, and no infrastructure — it is as simple as opening a `.strata` file. In-app pack discovery (browsing, ratings, versioning) is the v3+ infrastructure layer; file import is the v1 foundation that makes community sharing possible immediately.

---

**Decision:** `PointMarker` gains an optional `harmonicContext: string | null` field. When set, the display format is `{harmonicContext}:{typeAbbreviation}` (e.g., `V:HC`, `I:PAC`, `bVI:IAC`).
**Rationale:** Key context for cadences — "this is a half cadence in the key of the dominant" — is analytically significant and corpus-queryable independently of the cadence type. Storing it as free-text in the label field (e.g., labeling the marker "V:HC") makes it display-only and not queryable. A dedicated `harmonicContext` field enables corpus queries like "all half cadences in the dominant" across a corpus. The field is optional and available on all point marker types, not only cadences, since key context may be relevant to other events (key changes, theme entries, etc.).

---

**Decision:** The built-in vocabulary starter set ships with 45 terms: 32 span types across General, EDM, Common Practice, and Jazz traditions; 13 point marker types across General, Cadences, and H&D groups. Full list in `_private/build-plan.md` under "v1 Scope."
**Rationale:** 45 terms is enough to cover immediate use cases across EDM, common-practice, and jazz scholarship without overwhelming the picker. Terms missing from the starter set are addressed via the "Add custom type" flow (v1) or vocabulary pack import (v1). The list will expand through stress-testing on real analyses; it is not intended to be comprehensive at launch.
*Status, 2026-10-01:* superseded by the proposed lists in "Vocabulary Libraries" (about 200 terms in built-in libraries and packs), pending Devin's review.

---

## Merge UX (Phase 0.5)

*Decisions made during the Phase 0.5 merge UX design session, conducted collaboratively with Devin Chaloux. Output: `_private/merge-ux-spec.md`.*

---

**Decision:** Multi-select uses three gestures: Shift+click for range selection (auto-fill), Ctrl+click for toggling individual spans, and context-sensitive box-drag on empty layer space for rectangle selection.
**Rationale:** Shift+click-to-range is the universal convention for contiguous selection (Finder, text editors, spreadsheets). Auto-filling spans between the first and last selected span is correct behavior — requiring the analyst to manually Ctrl+click every span in a run would be tedious and error-prone. Ctrl+click for non-contiguous multi-select is equally universal. Box-drag on empty space is context-sensitive: drag on a span body or boundary handle has its own meaning; drag on empty space unambiguously means "select what I'm drawing a rectangle around."

---

**Decision:** Cross-layer merge is not supported. Merge is always within a single layer.
**Rationale:** A merged span must live in exactly one layer. If two spans from different layers are merged, there is no unambiguous answer for which layer the result belongs to — a "choose layer" dialog would add friction without a compelling use case. Analysts wanting to consolidate across layers have the option of duplicating a span into one layer and then merging. Cross-layer merge may be reconsidered if a concrete user need emerges.

---

**Decision:** Merge is accessed via three points: a toolbar button in the primary app chrome, the Ctrl+J keyboard shortcut, and the right-click context menu. The metadata panel action strip also provides "Merge ←" and "→ Merge" buttons for single-span 2-span merge (mobile and discoverability path).
**Rationale:** The context menu alone is insufficient — it is not accessible on mobile and is not discoverable for new users. A persistent toolbar button is always visible; its disabled/enabled state communicates merge eligibility at a glance. The metadata panel action strip mirrors the context menu for single-span operations (per the Phase 0.4 principle that all structural operations must be reachable from both surfaces). Ctrl+J ("Join") is the keyboard shortcut: mnemonic, unused in the existing key map, and unambiguous on both platforms (Ctrl+M minimizes windows on Mac; M is taken by point marker placement).

---

**Decision:** Merge is only enabled when all selected spans are consecutive within the same layer. Non-consecutive Ctrl+click selections are valid multi-selections but merge is disabled for them.
**Rationale:** Merging non-consecutive spans would silently consume the spans between them — a destructive side effect not implied by the selection. The analyst who wants to merge a non-consecutive set must explicitly include the intermediate spans. This is enforced at the UI level (disabled button + tooltip); the merge logic itself only ever operates on a consecutive range.

---

**Decision:** The conflict dialog shows a read-only "Auto-resolved" section alongside the interactive conflict resolution fields.
**Rationale:** The analyst should see the full picture of what the merged span will contain — not just the fields they need to decide, but also the fields that were decided automatically and why. Hiding auto-resolved fields from the dialog would require a secondary "show more" step to audit. The read-only section is visually distinct (lower priority, lighter weight) so it does not compete with the interactive resolution fields.

---

**Decision:** The "Merge spans →" confirm button in the conflict dialog is disabled until all conflicting fields have a selection.
**Rationale:** Partial resolution would produce a span with null values in fields that had competing entries — silently discarding data. Requiring all radio groups to be resolved before confirming ensures the analyst has explicitly handled every conflict. The cost is that the analyst cannot "confirm and come back" — but the conflict dialog is scoped to only the fields with genuine conflicts, so the number of required choices is minimal.

---

**Decision:** Notes from all selected spans are concatenated with a `\n\n---\n\n` separator. No conflict dialog for notes regardless of content.
**Rationale:** Notes are additive records — both entries represent things the analyst observed and wrote down. There is no analytical basis for choosing one over the other. Concatenation preserves all information. The separator makes the boundary between the original notes legible in the merged record.

---

## Shared Time Point Pool

**Decision:** Time points are a document-level shared resource (the "shared time point pool"), not owned by any individual widget.
**Rationale:** If time points are widget-owned, every widget that needs to reference the same timestamp must either copy it (creating sync problems when boundaries move) or implement an inter-widget import mechanism (creating directional dependencies). A document-level pool that any widget can contribute to and read from eliminates both problems. It also makes the workflow order-agnostic: whether the analyst starts in the form diagram or the energy contour widget, all time points are immediately available everywhere. Informed by BriFormer's siloed architecture as a negative model — siloing is the failure mode this decision explicitly inverts.

---

## Energy Contour Widget

**Decision:** The energy contour widget is named "Energy Contour." Previous references to "Intensity Graph" or "Sonic Density Graph" are superseded.
**Rationale:** "Energy contour" has precedent in music theory discourse (melodic contour is a well-established concept; energy contour is its functional analog). It accurately describes what the widget tracks — the shape of energy over time — without implying acoustic measurement ("density") or conflating with loudness ("intensity"). "Sonic energy contour" is an acceptable long form.

---

**Decision:** The energy contour widget uses discretized control points, not a free-drawn continuous curve.
**Rationale:** A free-drawn curve is always unique — no two analysts will produce the same curve for the same track, and there is no basis for saying two curves are "the same" for corpus comparison purposes. A discretized profile built from control points at analyst-assigned intensity levels can be identical across two analyses, making cross-track comparison possible. Discretization forces the analyst to make interpretive claims ("this section is level 3") rather than impressionistic traces. This is the epistemological point of the widget: producing comparable, arguable, queryable analytical data rather than a visual impression.

---

**Decision:** Intensity is stored as a continuous float (0.0–1.0). Display divisions are a layer-level preference, not a data constraint.
**Rationale:** Storing intensity as a float means two analyses using different division counts (5 vs. 7) are still comparable at the data level — both map to the same underlying numeric space. Division count is a display and workflow preference. An analyst working with highly dynamic repertoire may need 7 divisions; a coarser analysis may only need 3. The data model does not change between these cases.

---

**Decision:** Transition type (gradual vs. step) between energy contour control points is analytical data, stored in the segment between control points, not a rendering preference.
**Rationale:** The distinction between a gradual energy increase (buildup) and an instantaneous energy change (drop hit, breakdown cutoff) is analytically significant and corpus-queryable. A corpus question like "in what percentage of tracks does the first peak arrive via a gradual transition?" requires this field to be stored as data. Treating it as a rendering choice (smooth curve vs. stepped line) would discard analytical information. This parallels the `confidence` field on spans — both encode interpretive claims as structured data rather than visual decoration.

---

**Decision:** The energy contour widget tracks function, not mechanism. Mechanism detail belongs in the instrumentation widget.
**Rationale:** The energy contour answers: what is energy doing? (Up, down, by how much, how fast.) The instrumentation widget answers: what specific elements and techniques produce that energy change? These are orthogonal questions. Smith's (2021, MTO 27.2) continuous process framework — tracking filter sweeps, pitch slides, snare rolls — is mechanism-level analysis and is more naturally captured in the instrumentation widget or in the `notes` field of a control point. The energy contour deliberately does not encode mechanism because doing so would couple the two layers unnecessarily and reduce the generalizability of the energy contour to non-EDM repertoires where the mechanisms differ.

---

**Decision:** The three core planned widgets — form diagram, energy contour, instrumentation/layer — are orthogonal analytical views, not redundant ones.
**Rationale:** Each answers a genuinely different question at a different level of abstraction. Form diagram: what are the formal sections and their types? Energy contour: what is the functional energy trajectory across those sections? Instrumentation layer: what specific elements and mechanisms produce that trajectory? These map to the scholarly lineage: Peres/Barna work at the form diagram level; the energy contour operationalizes functional energy analysis; Smith's continuous process framework works at the instrumentation level. A complete analysis file can use all three simultaneously without any layer's data being redundant with another's.

---

## Hierarchical Enforcement

**Decision:** The hierarchical enforcement toggle is opt-in, per-layer, buried in settings, and accompanied by a warning on activation.
**Rationale:** Strata's default — overlapping spans allowed — is itself a theoretical statement about the nature of musical form. Making hierarchy an opt-in constraint rather than the default makes that theoretical posture visible rather than silent. Analysts whose frameworks require hierarchical constraint (e.g., Schenkerian analysis) can enable it per layer. The warning on activation serves two purposes: it informs the analyst of what they are giving up, and it makes the tool's theoretical position legible as a design choice rather than a technical limitation. The toggle applies at the editing UI level only; the underlying data model does not change.

---

## EDM as Origin — Product Claim Reframe

**Decision:** EDM is the origin and stress test of Strata's architecture; layered time span analysis producing structured comparable data is the actual product.
**Rationale:** EDM's formal complexity — overlapping frameworks, energy-driven structure, non-hierarchical organization — pushed every design decision toward generality. The decision to allow overlapping spans, for example, was driven by EDM analysis but benefits classical scholars who want simultaneous Schenkerian and phrase-rhythm layers, jazz scholars tracking soloists and harmony simultaneously, and film music scholars mapping musical texture to narrative. If Strata had been designed primarily for common-practice repertoire, it would likely have shipped with hierarchical constraints baked in and been wrong for half the use cases. EDM forced the architecture to be correct. The broader music theory community is the actual audience.

---

## Embeddable Viewer

**Decision:** The `StrataViewer` render component is designed as a first-class artifact from day one, not a derivative of the editor.
**Rationale:** The editor and the embeddable viewer share the same render components for each widget — the editor adds an editing layer on top. Treating the viewer as primary keeps the render path clean and makes the embed a natural output rather than an afterthought. The widget contract's render component is the shared primitive.

---

**Decision:** The embeddable viewer is file-referenced, not inline-JSON. The `.strata` file is co-located with content and imported at build time.
*Superseded 2026-10-03 by "Embedding an Analysis": the embed is the app itself in an iframe, reading the file at view time.*
**Rationale:** Three options were considered: inline JSON in MDX (ugly, diffs badly), runtime URL fetch (adds network dependency), and co-located file imported at build time (Astro-idiomatic, enables static generation, clean git history). The third is correct for a scholarly writing workflow. Also means updating an analysis updates all embeds referencing it automatically on next build — no per-embed maintenance.

---

**Decision:** Widget filtering in the embed is an allowlist prop. The embed renders only the specified widget types from the file, ignoring all others.
**Rationale:** A full `.strata` file may contain many widget layers. An embed in a prose argument typically wants to surface one — e.g., only the form diagram. The allowlist approach is the minimal correct filter: no data is altered, just the render scope is narrowed.

---

**Decision:** Span focus in the embed is slug-based, not timestamp-based.
**Rationale:** The slug is already designed as the stable human-readable reference key for inter-widget linking. It is the right mechanism for content authoring — readable in MDX, stable unless explicitly changed, and tied to a meaningful analytical unit rather than an arbitrary time offset. The embed resolves the slug to the span's `startTime` and `endTime` at render time.

---

**Decision:** Span focus triggers four simultaneous behaviors: seek to `startTime`, zoom timeline to show the span with contextual padding, loop playback between `startTime` and `endTime` (default on), and visually highlight the focused span with surroundings dimmed.
**Rationale:** Each behavior serves the analytical argument: seek puts the reader at the right place; zoom shows the span in legible detail; loop enables repeated listening while reading; highlight directs visual attention. All four together make the embed feel like a live object in conversation with the prose, not a static figure.

---

**Decision:** Span-aware context is preferred over fixed-second context windows. When context is toggled on, the embed expands to show adjacent spans in the same layer rather than an arbitrary number of seconds.
**Rationale:** Adjacent spans are analytically meaningful — what comes before and after a span in the formal structure is part of the argument. A fixed-second window is arbitrary and may cut mid-span. Span-aware context is computable from `.strata` data already present: find the focused span, find its neighbors in the same layer, render those. A `contextWindow` measured in seconds is a fallback for edge cases only.

---

**Decision:** Loop and context are author-set defaults in the embed API. Reader-accessible toggles are deferred to v2.
**Rationale:** Author defaults let the embed serve the specific analytical argument being made — loop on for "listen to this section repeatedly," loop off for "hear how this transitions into the next section." Reader toggles are a quality-of-life improvement that adds UI complexity; valuable but not required for the core scholarly writing use case.

---

**Decision:** Inline span definition (defining a span entirely in the embed without a backing `.strata` file) is explicitly deferred to v2 and may never be built.
**Rationale:** Inline spans are not backed by structured scholarly data — they would be illustrative rather than analytical. The embed's value proposition is that it surfaces real analysis from a real file. Allowing inline spans blurs that line. If needed for illustrative purposes, a static SVG export is the correct tool.

---

## Form Diagram Editor — Interaction Model

**Decision:** Whole-span dragging is not implemented. Boundary dragging only.
**Rationale:** The correction use case — "I was a beat late hitting spacebar" — is served entirely by boundary dragging between adjacent spans. Whole-span dragging introduces cascade complexity (what happens to neighboring spans?) without a compelling correction use case that boundary drag doesn't cover. If an analyst needs to move a section, deleting and re-placing is the explicit action.

---

**Decision:** Boundary dragging hard-stops at adjacent boundaries. Spans have a minimum enforced width.
**Rationale:** Allowing a boundary to be dragged through an adjacent span would silently consume it, which could destroy work. Hard stop is the safe default. Span collapse is an explicit action (merge or delete), not a consequence of dragging. Minimum span width prevents accidental collapse to zero.

---

**Decision:** Spacebar places a boundary at current playback time. Arrow keys nudge the selected boundary by small increments. Both operate on the same selected boundary object.
**Rationale:** Spacebar-to-place is BriFormer's correct insight and is worth keeping. Arrow key nudge addresses the most common correction case (slightly mistimed placement) without drag complexity. Drag handles coarser correction. The interaction model is: place with spacebar, nudge with arrows, drag for larger adjustments. All three are available on a selected boundary.

---

## Merge

**Decision:** Merge is a v1 requirement, not a v1.5 deferral.
**Rationale:** Merge exists in comparable tools. Its absence will feel like a regression to analysts familiar with the space. The scholarly workflow genuinely requires it — analysts frequently place boundaries speculatively and then consolidate. Shipping v1 without merge sets a lower bar than the tools being replaced.

---

**Decision:** Merge uses a conflict-only dialog. Non-conflicting fields are resolved automatically before the dialog opens. The dialog surfaces only fields with genuinely competing values.
**Rationale:** A dialog for every merge regardless of conflict trains analysts to click through without reading. The correct design surfaces exactly the decisions that cannot be made automatically — no more, no less. This matches how the analyst thinks: "merge these two, and tell me if there's something I need to decide."

---

**Decision:** Merge field resolution rules (pre-dialog automatic resolutions):
- **Label:** one span has a label, the other does not → take the one that exists, no dialog. Both have different labels → dialog required.
- **Type:** both the same → take it, no dialog. Both different → dialog required.
- **Notes:** concatenate both with a separator, no dialog. Neither value is lost.
- **Confidence:** take the lower confidence of the two. A merged span inherits the uncertainty of its least certain component.
- **Color:** one has a per-span color override, the other does not → take the override, no dialog. Both have different color overrides → dialog required.
- **Time points of interest / point markers:** union of both sets, no dialog. Presence of a point marker is additive, not competing.
- **parentId:** if both point to the same parent → keep it. If different or conflicting → dialog required.
**Rationale:** These rules reflect the semantics of each field. Notes are additive; confidence is pessimistic; time points are additive; structural fields with genuine competing values require human judgment.

---

**Decision:** Multi-span merge (three or more consecutive spans) is supported via box-select or shift-click, applying the same conflict-only dialog logic.
**Rationale:** The analytical need exists — analysts may want to consolidate a run of provisional spans into a single confirmed section. The resolution logic is the same as two-span merge; the only difference is UI selection model. Design the selection model to support multi-select from the start.

---

**Decision:** A merged span receives a new auto-generated ID. The old IDs are recorded in a deprecation record on the merged span: `mergedFrom: [idA, idB]`.
**Rationale:** In v1, inter-widget references to span IDs are not yet built, so broken references are not yet a live problem. However, the deprecation record costs nothing to store now and makes future reference resolution possible without archaeology. When inter-widget data sharing is built, a reference to a deprecated ID can be resolved to the merge successor.

---

**Decision:** Merge UX requires a dedicated design session before implementation begins.
**Rationale:** The conflict-only dialog design, the multi-select UX, the deprecation record format, and edge cases (merging spans with different parents, merging across layers) have enough surface area to affect the span editor design generally. Resolve in a focused session before building the form diagram editor.

---

## Source References

**Decision:** `sourceOffset` is a field on the source reference object, not on the analysis document. It stores the offset in seconds between the recording's true start and the YouTube video's audio start.
**Rationale:** The offset is a property of a specific source reference (a YouTube video), not of the analysis. Span timestamps always store truth relative to the recording. When seeking to a span at 94.0s from a source with a 3.0s offset, the player seeks to 97.0s. Negative offsets are supported for cases where the YouTube video begins after the track's true start. Updating the offset corrects all seeking behavior without touching any span data.

---

**Decision:** YouTube link health is verified via the oEmbed endpoint (`https://www.youtube.com/oembed?url={videoUrl}`), no API key required. Verification is implemented as a scheduled GitHub Action.
**Rationale:** The oEmbed endpoint returns a failure for both deleted and private videos — the correct behavior, since both represent a broken embed regardless of cause. A weekly scheduled Action scanning all `.strata` files in the repo and opening an issue on failure provides passive monitoring with zero maintenance cost. The analyst is notified before a reader encounters a broken embed.

---

## Tech Stack

**Decision:** Vite + React 18 + TypeScript is the application stack.
**Rationale:** React is the right choice for a widget-based, timeline-driven UI. Vite over Next.js or CRA because the tool is a pure client-side SPA with no backend or SSR needs — no framework overhead. TypeScript is essential: the schema is the core invention, and TypeScript types are the living schema documentation. The widget contract is a TypeScript interface. AI-assisted development with typed code is significantly more reliable.

---

**Decision:** Zustand + zundo for state management, with undo/redo as a v1 requirement.
**Rationale:** Zustand handles the "whole document is the state" editing model cleanly without Redux boilerplate. zundo middleware wraps the document store to provide undo/redo via a history stack. UI state (selected span, zoom level, playback cursor) is in a separate store not subject to undo. This separation is critical: undoing a span placement should not undo a zoom or panel state change.

---

**Decision:** Tailwind CSS for styling; shadcn/ui for component primitives.
**Rationale:** Tailwind's utility approach is fast for prototyping and well-supported by AI tooling. shadcn/ui (built on Radix UI) provides accessible, unstyled primitives (dialogs, dropdowns, sheets) that the merge conflict dialog, layer settings panel, and metadata panels require. Components are copied into the repo rather than imported — no version lock-in, full customization.

---

**Decision:** pdf-lib for PDF export.
**Rationale:** Better TypeScript support than jsPDF. Sufficient for the form diagram export use case.

---

**Decision:** File I/O uses the File System Access API with a download fallback.
**Rationale:** File System Access API allows true "save in place" (overwriting the original file without a download prompt) in Chrome and Edge — the primary target browsers. Safari and Firefox, which lack reliable support, fall back to download-based save. Opening files uses `<input type="file">` everywhere as the universal fallback. The `.strata` file is the primary artifact; download-based save is a workable fallback for non-Chrome browsers. localStorage provides silent crash recovery (auto-save every 30 seconds) separate from the primary save mechanism.

---

**Decision:** Vercel for hosting; Vitest for testing.
**Rationale:** Vercel provides zero-config deployment for Vite/React with GitHub integration. Vitest pairs naturally with Vite and provides Jest-compatible syntax. Core test targets: schema validation, merge field resolution rules, slug generation, and file I/O roundtrip.

---

## v1 Scope

**Decision:** Classical scholars are in v1 scope. Custom project-level point marker types are a v1 requirement.
**Rationale:** Classical and common-practice scholarship is a first-class use case, not a later addition. Hepokoski/Darcy analysis requires custom point marker type terms (medial-caesura, EEC) that are not in the global built-in set. Deferring custom types to v2 would make the tool unusable for this audience at launch.

---

**Decision:** Global built-in types ship as a minimal starter set and expand through stress-testing. The list does not need to be finalized before coding begins.
**Rationale:** v1 is for the developer's own analytical use across multiple repertoires. The schema mechanism (vocabulary reference + type field) is what needs to be correct from day one. The actual built-in list is a content decision that improves iteratively through use. Locking it in upfront would be premature.

---

**Decision:** The `absent: boolean` field on point markers is included in the schema from day one. No v1 UI is built for it.
**Rationale:** Recording "this expected event was explicitly determined to be absent" is analytically important (Hepokoski/Darcy and similar frameworks). However, the UI complexity of surfacing this at v1 — and the risk of premature design — outweighs the benefit. The field in the schema costs nothing and prevents a migration when v2 adds it. The v1 proxy: query the corpus for layers with no point marker of the expected type. This covers the practical need without dedicated UI.

---

**Decision:** Energy contour widget is a fast follow after v1, not a v1 scope item.
**Rationale:** The form diagram is the data spine of the system — the widget all others reference. Getting it right and stress-tested first is the correct priority. The energy contour data model is fully designed (see decisions above) and can be implemented cleanly once the form diagram foundation is solid.

---

## Schema Finalization (Phase 0.1)

*Decisions made during the Phase 0.1 schema drafting session. Outputs: `schema/strata.schema.json`, `schema/strata.types.ts`, `schema/example.strata`.*

---

**Decision:** ~~Point markers are per-layer (stored inside `FormDiagramData`).~~ **Reversed — see below.**

**Decision:** Point markers are document-level (stored in `StrataDocument.pointMarkers`), not per-layer.
**Rationale:** A point marker like the medial caesura is an event in the recording — it happens at a specific timestamp in the music. It is not a property of any particular analytical layer. Making markers per-layer would require duplicating the same MC marker across any layer that "cares about" it, which creates sync problems and is semantically wrong: the MC doesn't belong to the form-diagram layer, it belongs to the piece. The `type` field already provides analytical framework context — a marker typed `"medial-caesura"` is unambiguously an H/D-framework event without needing layer ownership. The timeline ruler is a document-level element and naturally hosts document-level events. Frameworks are identified by vocabulary type, not by layer membership.

---

**Decision:** The `source` field is a structured `SourceReference` object, not top-level `youtubeUrl` and `localAudioRef` fields.
**Rationale:** The `sourceOffset` is a property of a specific source reference, not of the document (already decided). Making source a structured object rather than top-level fields makes that coupling unambiguous — the offset is always co-located with the URL or filename it modifies. A document with multiple sources in the future (e.g. YouTube primary + local fallback) can extend this structure naturally. The object also makes the type discriminant (`type: "youtube" | "local"`) explicit rather than implicit from which field is non-null.

---

**Decision:** `Span.label` is `string` (empty string allowed for new unlabeled spans). `Span.slug` is `string | null` (null until a label is set).
**Rationale:** Newly placed spans have no label. Storing an empty string is cleaner than null for a display field — it means "no label yet" without making every label read-site handle null. Slug is nullable because it is only generated from a label; a span with no label has no stable slug, and null is the honest representation of that state.

---

**Decision:** `VocabTerm.id` is constrained to lowercase alphanumeric and hyphens, starting with alphanumeric (`^[a-z0-9][a-z0-9-]*$`).
**Rationale:** Term IDs are stored as the `type` value in spans and point markers across many files. They must be stable, URI-safe, and filesystem-safe. The pattern enforces this at the schema level and prevents terms that would be difficult to use as keys in corpus queries or future community vocabulary filenames.

---

**Decision:** `SharedTimePoint` schema carries four fields: `id`, `timestamp`, `label?`, `sourceLayerId?`. No `type` field on the time point itself.
**Rationale:** The shared pool is a coordination layer, not an analytical layer. Time points in the pool are positional anchors — their analytical significance comes from the widget data that references them, not from metadata on the point itself. Adding a `type` field to time points would duplicate analytical meaning that already lives in the span or energy contour control point that generated the time point. Minimum viable pool entry: position and provenance. A `label` is allowed for human-readable context; `sourceLayerId` for provenance.

---

**Decision:** The layer type identifier for the form diagram widget is `"form-diagram"` (not `"form"`).
**Rationale:** `"form"` is ambiguous as a string value — it could plausibly mean the HTML form element type to a reader unfamiliar with the project, and it gives no indication of the display format. `"form-diagram"` is self-describing, matches the widget's name throughout the codebase, and follows the same pattern future types will use: `"energy-contour"`, `"instrumentation"`, `"written-analysis"`.

---

**Decision:** `Span.mergedFrom` has `minItems: 2` in the JSON Schema.
**Rationale:** A merge by definition requires at least two source spans. A `mergedFrom` array with one item would be either an error or a degenerate case (copying a span, not merging). Enforcing the minimum at the schema level makes the constraint explicit and catches bugs in the merge logic during validation.

---

## Schema Revision (Phase 0.1 — Session 2)

*Decisions made during an extended review of the initial schema draft. Applied across `schema/strata.schema.json`, `schema/strata.types.ts`, `schema/example.strata`, and `schema/strata-schema-reference.md`.*

---

**Decision:** `artist` is `string[]` (array), not `string`.
**Rationale:** Multi-artist tracks (`["The Chainsmokers", "Halsey"]`) cannot be cleanly represented as a single string without choosing an arbitrary delimiter. A comma-separated string is not queryable or filterable. An array is the correct type for a field with 1..N values, even when most tracks have exactly one.

---

**Decision:** `context` is optional (not required). `"remix"` removed from the `context` enum. Valid values: `"recording"`, `"performance"`, `null`.
**Rationale:** `"remix"` describes a *relationship to another work*, not the *nature of the artifact itself*. Recording/performance is the artifact dimension; derivative relationship is a separate dimension now captured by `derivativeOf`. Making `context` optional reduces friction for new file creation — analysts are encouraged but not required to set it before cross-corpus comparison.

---

**Decision:** `sourceTrack: string | null` replaced by `derivativeOf: { sourceTrack: string, relationship: string } | null`.
**Rationale:** A bare filename provides no information about *how* this track relates to the source. `derivativeOf` pairs the filename with a `relationship` field, making the connection queryable. Suggested relationship values: `"remix"`, `"cover"`, `"rerecording"`, `"arrangement"`. Free text is accepted — the list is not exhaustive. Null for original recordings.

---

**Decision:** `StrataDocument.notes: string | null` added.
**Rationale:** Analysts need a place for document-level overview text — methodological notes, analytical caveats, summary of findings — that is not timestamped or structured. Distinct from the Written Analysis widget (which is timestamped, structured prose tied to specific moments). The `notes` field is a simple free text field for orientation notes that apply to the file as a whole.

---

**Decision:** `bpm: number | null` and `timeSignature: { numerator: number, denominator: number } | null` added to `StrataDocument`.
**Rationale:** The BPM grid utility — which generates bar-level time points in the shared pool for span boundary snapping — requires BPM and time signature data. Storing these at the document level makes them available to all widgets and to the shared pool generation logic. Both are optional (null for tracks where not applicable or not set). The grid must also support manual correction at elision points (e.g., where bar numbering resets) — noted as a Phase 0.3/1.6 UX decision.

---

**Decision:** `Layer.description: string | null` added (optional).
**Rationale:** When a file contains multiple simultaneous analytical layers, the layer `label` (a short tab name) is insufficient to convey the analytical framework or purpose of each layer. `description` provides space for that context — e.g., `"Hepokoski/Darcy exposition analysis"` or `"Phrase-level hypermeter, 4-bar units"`. Distinct from `label`. Togglable visibility in the UI so it doesn't clutter the editing view.

---

**Decision:** `Span.label` is now optional (`string | null`), not required.
**Rationale:** Bar-level hypermeter spans (1, 2, 3, 4, repeating) and other structural spans where the `type` field carries all the analytical meaning do not need a label. Requiring a label forces analysts to enter meaningless text for these spans. Null is the honest representation of "this span has no name." The `type` field continues to carry the corpus-queryable meaning.

---

**Decision:** `Span.annotation: string | null` added (optional).
**Rationale:** Two kinds of text need to be associated with a span: (1) tooltip-only working notes (`notes`) and (2) analytical observations that should appear *on the diagram itself* (`annotation`). Without a separate field, analysts have no way to indicate diagram-level claims vs. working notes. `annotation` is displayed on the span body alongside the label; `notes` is tooltip-only. `annotation` also feeds into the Written Analysis widget when built, serving as the machine-readable bridge between diagram and prose.

---

**Decision:** `Span.lyrics: string | null` added (optional).
**Rationale:** Lyric text is analytically significant across multiple scholarly traditions (text-music relationships, prosody, syntax-form alignment). Storing lyrics on the span that contains them makes the field corpus-queryable and available to the Written Analysis widget. Not displayed on the form diagram by default. Distinct from `annotation` (which is analytical prose about the span) and `notes` (which is the analyst's working observation).

---

**Decision:** `Span.confidence` made optional (not required). Default implied: `"definite"`.
**Rationale:** Requiring the analyst to explicitly set `confidence = "definite"` on every span adds friction for rapid boundary placement without analytical benefit. The default is always `"definite"` — only `"approximate"` and `"speculative"` convey non-obvious information. Analysts should only set this field when they are consciously departing from the confident default.

---

**Decision:** `Span.startBoundaryType` and `Span.endBoundaryType` added. Type: `"definite" | "gradual" | "elided" | null` (optional).
**Rationale:** The *character* of a formal transition at a span boundary is analytically significant and corpus-queryable, and is distinct from the analyst's *confidence* about where the boundary falls. `"definite"` = hard, precise cut. `"gradual"` = processual transition (a buildup that gradually becomes the section). `"elided"` = the boundary is formally simultaneous with the adjacent span's boundary. Elision is encoded by two adjacent spans both marking their shared boundary as `"elided"` combined with overlapping timestamps; the renderer draws the elision visual when it detects this pattern. BriFormer conflates transition character with placement confidence into a single visual style — Strata separates them into orthogonal, independently queryable data fields.

---

**Decision:** `PointMarker.flagged`, `PointMarker.absent`, and `PointMarker.confidence` made optional (not required). Defaults: `false`, `false`, `"definite"`.
**Rationale:** Same reasoning as `Span.confidence` above. Requiring all three fields on every point marker creates friction for rapid placement (the most common point marker use case — "flag this moment, come back later"). Omitting the field is equivalent to the unambiguous default: not flagged, not absent, confident placement.

---

**Open notes (carry forward to Phase 0.6):**

- **Slug uniqueness:** Slugs are generated from labels and de-duplicated by chronological `startTime` order, not creation order. The embed API supports targeting spans by slug, UUID, or `startTime` — so unlabeled spans (no slug) are still navigable by timestamp.
- **BPM grid correction:** The BPM grid utility must support correction points where bar numbering resets (e.g., at formal elisions where bars 3|4 become bars 1|2 in the next hypermeter unit). This is a Phase 0.3/1.6 UX decision.
- **Built-in vocabulary starter set:** The global built-in type list (span types and point marker types) will be defined in Phase 0.6 after stress-testing across multiple analytical traditions. The schema mechanism is fixed; the content is a Phase 0.6 deliverable.

---

## Widget Contract (Phase 0.2)

*Decisions made during the Phase 0.2 widget contract design session. Output: `widgets/_contract.md` (new), `widgets/form-diagram.md` (new).*

---

**Decision:** The widget contract is expressed as a `WidgetDefinition<TData>` object, not a class interface.
**Rationale:** A plain object with typed fields is more idiomatic in React/TypeScript, simpler to tree-shake, and easier for future community widget authors to implement. The object is registered in a `Map<LayerType, WidgetDefinition<any>>` at application startup.

---

**Decision:** `WidgetRenderProps` and `WidgetEditProps` are distinct prop interfaces. `WidgetEditProps` extends `WidgetRenderProps` and adds mutation callbacks.
**Rationale:** The render component must be safe to use in the embeddable viewer, which means it cannot accept mutation callbacks or have side effects beyond rendering. Keeping the two prop sets distinct makes this constraint enforced by type rather than convention. The edit component inherits all render props and adds only what the editing layer needs.

---

**Decision:** Widgets wire to the document store through callbacks (`onDataChange`, `onSpanSelect`, `onSpanHover`, `onSeek`), not by importing the Zustand store directly.
**Rationale:** Store-agnostic widgets are independently testable and can be reused in contexts where the store is replaced or mocked. The editor shell provides the callbacks; the widget treats them as opaque function references. This also keeps third-party widgets decoupled from the internal state architecture.

---

**Decision:** `ViewState` is a dedicated interface carrying `zoom`, `scrollOffset`, and `viewportWidth`. The pixel position formula is documented on the interface.
**Rationale:** Three widgets in the planned roadmap all need to convert timestamps to pixel positions. Centralizing the formula in a documented interface — and passing `ViewState` uniformly to all widget components — prevents each widget from independently deriving (and potentially diverging on) the position calculation.

---

**Decision:** `contributeTimePoints` is a pure function on `WidgetDefinition`, not a callback from the edit component.
**Rationale:** A callback-based design would require the widget to explicitly notify the store every time a time point is added, moved, or removed — spreading pool-management logic throughout the widget's interaction code. A pure function that declares "given this data, here are my time points" lets the store compute and sync the pool on any data change, without the widget needing to know when or how synchronization happens. The pool always reflects the widget's current state.

---

**Decision:** BPM grid time points carry `sourceLayerId: null`. No widget's `contributeTimePoints` should return entries with `sourceLayerId: null`.
**Rationale:** The BPM grid utility is not a widget layer — it has no `id` in the layers array. Using `null` as a sentinel for "contributed by the BPM utility" keeps the ownership model unambiguous. The rule that widget `contributeTimePoints` functions must not return `null`-sourced entries prevents accidental clobbering of BPM grid entries.

---

**Decision:** `TimelinePresenceComponent` is a separate optional component (null if unused) that renders SVG elements directly onto the shared ruler.
**Rationale:** Timeline ruler content (span boundary ticks, energy control point markers) is contextually different from the widget's main panel content — it needs to render within the ruler's SVG coordinate system and respond to the same zoom/scroll state as the ruler itself. Separating it from the main widget panel keeps each component's rendering context clean.

---

**Decision:** Unknown widget types encountered in a loaded document render a labeled placeholder, not a crash.
**Rationale:** A document authored with a future widget type (e.g., an `"energy-contour"` layer in a file opened in a v1 build) should still load. The unknown layer's data is preserved in the document store unchanged; the UI shows a "widget type not supported in this version" placeholder. This is a forward-compatibility guarantee that costs almost nothing to implement and protects scholars' files across version boundaries.

---

**Decision:** `WidgetExporter.export` receives the full `StrataDocument` as a context argument alongside the specific `layer` and `data`.
**Rationale:** Exporting often requires document-level context: vocabulary terms (to display type labels in SVG), metadata (for PDF headers), and `duration` (to compute viewBox). Passing the full document keeps the export function signature simple and avoids threading individual fields through separately as the needs expand.

---

**Decision:** Form diagram `contributeTimePoints` IDs use the format `layerId:timestamp` (e.g., `"abc123:94.5"`).
**Rationale:** Point IDs must be stable across repeated calls for the same boundary so the store can correctly detect no-change vs. updated vs. new entries. Deriving the ID from the content (layer + timestamp) is deterministic and requires no additional state. When a boundary moves, the old ID disappears and the new one appears — the store treats this as a deletion and addition, which is correct.

---

**Decision:** The form diagram's `contributeTimePoints` deduplicates timestamps before returning — adjacent spans sharing a boundary contribute only one pool entry per timestamp, not two.
**Rationale:** A boundary shared between two consecutive spans is one moment in the music, not two. Contributing duplicate timestamps would create two pool entries for the same point, confusing snap logic (which would need to deduplicate on read) and inflating the pool unnecessarily. Deduplication at the source keeps the pool clean.

---

## Player Chrome (Phase 0.3)

*Decisions made during the Phase 0.3 player chrome design session. Output: `_private/player-chrome-spec.md`.*

---

**Decision:** The rewind button seeks to track start (0:00), not to the last-placed boundary.
**Rationale:** The correction use cases for slightly mistimed boundary placement are served by arrow-key nudge and boundary drag — not by rewind. A rewind that remembers the last placed boundary would be stateful and unpredictable, especially after the analyst has been navigating the timeline. Track-start rewind is universally expected behavior in any media player and is always the correct target.

---

**Decision:** Time display format is `M:SS.mmm` for tracks under one hour, `H:MM:SS.mmm` for tracks one hour or longer. Three decimal places of milliseconds are always shown.
**Rationale:** Arrow-key nudge moves a selected boundary by approximately one video frame (~0.033s). The analyst must be able to see that change reflected in the time display to confirm the nudge registered. Three decimal places provide that precision. `M:SS.mmm` is human-readable and maps to how analysts think about music time (minutes and seconds, not raw seconds). Tracks over one hour (operas, long film scores) require the hours field.

---

**Decision:** Playback rate selector offers four rates: 0.5×, 0.75×, 1×, 1.25×.
**Rationale:** The primary use case is slowing down for careful listening and precise boundary placement. 0.75× is the most-used slow speed — still intelligible, meaningfully slower. 0.5× handles very rapid passages. 1.25× supports quick review of familiar material without distortion. Rates above 1.25× introduce pitch artifacts that compromise analytical listening. 0.25× is rarely needed and distorts badly. The YouTube IFrame API supports all four of these rates for all videos.

---

**Decision:** The seek bar does not snap to shared time point pool entries during drag. Named pool entries (those with a `label` field) are shown as tick marks on the seek bar; BPM grid entries (sourceLayerId: null) are not shown on the seek bar.
**Rationale:** Drag-snapping on the seek bar fights the analyst when they want to land at an arbitrary position between pool entries — the most common seek target during initial listening. Tick marks provide navigation landmarks without imposing constraint. BPM grid entries are excluded from the seek bar because they are too dense at most zoom levels and would produce visual noise; they remain visible on the shared timeline axis where their density is managed by zoom.

---

**Decision:** `Space` places a form diagram boundary at the current playback time. `Space` is NOT a play/pause shortcut. `K` is play/pause.
**Rationale:** Space-to-place is BriFormer's correct insight — it is the primary capture gesture during a listening pass and must not be intercepted by the player chrome. `K` is consistent with YouTube's own keyboard shortcuts, which many analysts will already have internalized from years of using YouTube for music study.

---

**Decision:** The `requestAnimationFrame` polling loop runs continuously while the YouTube player is ready, regardless of whether playback is active.
**Rationale:** Pausing the rAF loop when paused would require a separate event path to handle externally-triggered seeks (e.g., clicking on the shared timeline axis). Running the loop continuously at one `getCurrentTime()` call per frame is negligible overhead and keeps the time display and playback cursor accurate from a single, simple code path.

---

**Decision:** YouTube's native player controls are disabled entirely (`playerVars.controls: 0`). The custom React chrome replaces all YouTube controls.
**Rationale:** Native YouTube controls and custom controls would duplicate functionality and conflict visually. The custom chrome gives full control over layout, styling, and interaction model — including the ability to suppress YouTube's default `Space` key handling, which would otherwise conflict with boundary placement.

---

**Decision:** When the video panel is "collapsed," the YouTube iframe remains in the DOM at its rendered size, clipped by a zero-height container with `overflow: hidden`. The iframe is never removed from the DOM or set to `display: none`.
**Rationale:** The YouTube IFrame API requires the iframe to be mounted and accessible to function. Removing it or hiding it via `display: none` would suspend the API, break the rAF polling loop, and require re-initialization on expand. CSS overflow clipping hides the video visually while keeping the API alive.

---

**Decision:** When the analyst changes the YouTube URL on an existing document, the player calls `player.cueVideoById(newVideoId)` (not `loadVideoById`).
**Rationale:** `loadVideoById` autoplays immediately. `cueVideoById` loads the video metadata without starting playback — consistent with the analyst's expectation that changing a URL is a document editing action, not a play action. Autoplay on URL change would be surprising and disruptive mid-session.

---

**Decision:** The video panel renders only when a YouTube URL is set on the document. When no URL is set, no video panel or iframe is rendered.
**Rationale:** Rendering an empty player state (placeholder iframe, disabled controls) when no URL is set adds visual weight without function. The transport bar is always visible but all controls are disabled when no URL is set. The video panel appears only when there is actually a video to show.

---

## Form Diagram Editor (Phase 0.4)

*Decisions made during the Phase 0.4 form diagram editor UX design session, conducted collaboratively with Devin Chaloux. An initial unilateral draft was produced and then superseded in full by a collaborative revision session on 2026-06-13. All decisions below reflect the collaborative session. Output: `_private/form-diagram-ux-spec.md` (revised), schema updates to `src/types/strata.ts` and `schema/strata.schema.json`.*

---

**Decision:** Form diagram spans are arcs and brackets, not rectangular bars. The shape model is composable: end cap geometry is driven by the existing `startBoundaryType`/`endBoundaryType` fields; top line style is a new per-span field `lineType: 'arc' | 'flat'` (default: `'arc'`).
**Rationale:** BriFormer's shape gallery offers pre-baked combinations with no semantic structure — picking "arc with diagonal start" conflates two independent analytical claims into an arbitrary visual choice. The composable model keeps each dimension semantically meaningful: `lineType` encodes the display style of the arch; `startBoundaryType`/`endBoundaryType` encode the analytical character of the formal transition (definite, gradual, elided). Both are independently corpus-queryable. Rectangular bars belong to the future instrumentation widget (DAW-style track visualization), not the form diagram. Confirmed during design session by reference to BriFormer screenshots showing bracket/arc notation on real analyses.

---

**Decision:** Shape type assignment is driven by layer-level defaults. New spans inherit the layer's default `lineType`. Post-hoc bulk adjustment (multi-select + apply in the metadata panel) is the primary shape refinement model. No per-span shape picker appears during the primary annotation workflow.
**Rationale:** Requiring analysts to select a shape for every span during placement is a BriFormer-class UX failure — it interrupts the live listening and annotation workflow. The fast path (Spacebar, Spacebar, Spacebar) must produce correctly shaped spans with zero configuration. Per-span shape deviation is an edge case handled in a second pass. Multi-select + bulk apply must be implemented in Phase 2 for this model to work; it is a load-bearing UX requirement.

---

**Decision:** Three semantic text zones exist for each span shape — above the shape (maps to `Span.label`), inside the shape (maps to `Span.annotation`), and below (maps to point marker labels; no span field in v1). Zone membership is determined by field semantics, not by shape type, span width, or available space.
**Rationale:** BriFormer conflates text position with text content — analysts choose a text zone the same way they choose a shape, with no structural meaning to the positioning choice. Strata's model makes position semantically mandatory: `label` (the section name) always renders above the arc peak; `annotation` (analytical detail — thematic IDs, bar numbers, brief observations such as "Anthem gradually emerges") always renders inside the shape body. Different scholarly traditions may use the zones differently, which is why layer-level rendering config overrides exist — but the field-to-zone mapping is the stable semantic layer that makes these choices corpus-queryable.

---

**Decision:** Text rendering within a layer is configurable via four layer-level fields added to a new `LayerRenderingConfig` object on `Layer`: `labelPosition` (`'above'` | `'inside'`), `labelJustification` (`'left'` | `'center'` | `'right'`), `annotationPosition` (`'above'` | `'inside'`), `annotationJustification` (`'left'` | `'center'` | `'right'`). Defaults: label above and centered; annotation inside and left-aligned. There are no per-span text rendering overrides in v1.
**Rationale:** Devin's workflow — section names centered above brackets, analytical text left-aligned inside the shape body — is the default, but it is not universal. Analysts using thematic letter labeling ("A", "B", "C") inside domes may want `labelPosition: 'inside'` and `labelJustification: 'center'`. A Schenkerian analyst may want annotations above the bracket. Layer-level config accommodates different scholarly practices without per-span configuration (which would produce inconsistent diagrams). The rendering config lives on the layer so every span inherits it with zero additional effort — the analyst configures the layer once, not each span.

---

**Decision:** Font size is a layer-level setting, not a per-span attribute. Per-span font size is not supported in v1. The exact API (enum vs. numeric scale) is deferred to Phase 0.7 visual design.
**Rationale:** BriFormer's central text UX failure is per-span manual font sizing, producing inconsistent sizes across the diagram — Devin reports "5 clicks in some cases" to resize a single span's text. Locking font size to the layer level prevents this class of inconsistency at the architectural level. The Phase 0.7 visual design session will define the exact mechanism; the constraint is that font size is uniform within a layer and set once, not per span.

---

**Decision:** The app shell layout is (top to bottom): above-ruler widget layers [track headers + span areas] → full-width timeline ruler → transport bar → optional below-ruler widget layers → video panel (collapsible).
**Rationale:** Form diagram arcs and brackets arch above the timeline ruler — their labels float above and their annotation text appears inside the shape body. The ruler is the temporal reference below the diagrams, not above them. This matches the orientation confirmed by Devin with reference to BriFormer (which he described as having the editing layer on top, ruler below). The transport bar sits between the ruler and the video panel. The video panel is at the bottom. The initial unilateral draft had this layout wrong (video top, ruler second, widget area below) and was corrected during collaborative review.

---

**Decision:** Each layer has a DAW-style track header cell to the left of its span content area. Headers form a left column that scrolls vertically with the layer stack. They are not a unified sidebar panel. A global collapse toggle collapses all headers simultaneously to a condensed state (~28px wide: color swatch + visibility toggle only). Per-row expand/collapse is not supported in v1.
**Rationale:** The standard DAW layout (Pro Tools, Logic, Ableton) places track headers to the left of track content with the same row height. This maintains spatial correspondence between header and content without separate scroll synchronization. Expanded headers show layer name, visibility toggle, and settings access. Condensed state provides the minimum needed to identify and toggle a layer when screen real estate is at a premium. Global collapse rather than per-row is simpler and sufficient — the use case for having some rows expanded and others condensed simultaneously is weak in v1.

---

**Decision:** The timeline ruler starts at the same horizontal position as the left edge of the span content area. The header column has a blank offset cell in the ruler row equal to the header width. This is a hard alignment invariant, not a stylistic choice.
**Rationale:** If the ruler started at the window's left edge (behind the track headers), a span beginning at 0:00 would appear shifted rightward from the ruler's 0:00 mark — the coordinate systems would be misaligned. Correct time reading from the diagram requires that span positions above the ruler align exactly with ruler tick marks below. The blank offset cell enforces this. Devin explicitly called this out during the design session when reviewing the initial mockup.

---

**Decision:** Widget position relative to the timeline ruler is a two-level setting: `defaultPosition: 'above' | 'below'` on the `WidgetDefinition` (widget contract, set by the widget type); optional `position: 'above' | 'below'` override on each `Layer` (set by the analyst per-layer in the layer settings popover). Absent a layer override, the widget's `defaultPosition` applies. Absent a widget default, `'above'` is assumed.
**Rationale:** Different widget types belong on different sides of the ruler by default. The form diagram belongs above (arcs arch above the time axis). A written analysis widget might belong below. The analyst should also be able to override per-layer for specialized workflows. Two-level configuration captures both the common case and the exception with minimal schema complexity. Adding `defaultPosition` to the widget contract and `position` to `Layer` both cost nothing now and prevent a migration later.

---

**Decision:** The metadata panel is a right sidebar (~280px) that appears when a span is selected. Architecturally it is a "detail panel with a position slot" — on wide viewports it mounts to the right; on narrow viewports (tablet/mobile) the same component renders as a bottom sheet. No redesign required for mobile adaptation, only a different mounting slot.
**Rationale:** Option A (right sidebar) was selected for sustained editing. Selecting a span and filling in label, type, annotation, boundary types, and lyrics is a multi-field workflow that benefits from a stable, predictable surface. Inline popovers compete visually with the diagram; a bottom drawer wastes vertical space on desktop. Mobile usability is a requirement (BriFormer works on mobile) and the "position slot" framing ensures mobile adaptation does not require a component rewrite.

---

**Decision:** Spacebar while playing places a span boundary at `currentTime` on the active layer, without pausing playback. Spacebar while paused starts playback. Both behaviors coexist on the same key without a mode switch. A small persistent context indicator in the transport bar shows the current Spacebar action.
**Rationale:** Spacebar-to-place (while playing, without pausing) is the correct capture gesture for live annotation: the analyst listens through the track and taps when a new section begins. Audio Timeliner's two-step workflow (Spacebar to mark → then draw bubble) was explicitly rejected by Devin. BriFormer improved this with direct placement; Strata improves further with no separate placement step. The dual behavior (place while playing, start-play while paused) requires UI acknowledgment: the context indicator ensures analysts always know what Space will do.
*Reversed 2026-10-01:* Space plays and pauses; B places a boundary. See "Space Plays, B Marks a Boundary".

---

**Decision:** All structural span operations (Split at playhead, Merge with previous/next, Duplicate, Delete) are available in both the right-click context menu and the metadata panel action strip. Neither location is optional in v1.
**Rationale:** Right-click-only is a discoverability problem on desktop and a complete blocker on mobile. The metadata panel action strip provides click/tap access to all structural operations, making them reachable on touch screens and for analysts who do not use right-click. Both surfaces must exist. Context menu = keyboard-free desktop shortcut. Action strip = the primary surface for mobile and for new users who haven't memorized right-click availability.

---

**Decision:** `M` places a point marker at the current playback time. A dedicated button in the transport bar provides the click/tap equivalent for mobile and discoverability.
**Rationale:** `M` is mnemonic (Marker), parallel to Spacebar for span boundaries, and unused in the player chrome keyboard map. The transport bar button follows BriFormer's pattern (which Devin confirmed has both `M` shortcut and a button) and is necessary for mobile usability. Placement in the transport bar is natural because point marker placement is a playback-time action — done while listening, like Spacebar for boundaries.

---

**Decision:** Inline label editing (double-click on span body) is implemented for desktop only. Mobile uses the metadata panel as the exclusive editing surface for labels in v1.
**Rationale:** Double-click on desktop is an unambiguous shortcut for the most common metadata edit. Single-click (select) and double-click (inline edit) are distinct with no ambiguity on a pointing device. Touch has no clean double-tap equivalent — it can trigger zoom or other system gestures. Long-press inline edit adds complexity for a convenience shortcut that is already handled by the metadata panel on touch. Mobile v1 uses the panel; inline editing on touch can be revisited in v2.

---

**Decision:** Layer drag-reorder is conditionally included in v1. Include if a lightweight implementation (e.g. dnd-kit sortable) is straightforward in Phase 2; defer to v1.5 if not. This is not a Phase 2 blocker.
**Rationale:** Layer reorder is quality-of-life, not core analytical requirement. The `displayOrder` field is in the schema from day one; adding reorder UI later requires no data migration. Forcing it into v1 risks delaying the form diagram widget for a non-essential feature.

---

**Decision:** Per-span color override UI, parent span picker, and custom span type creation are deferred to Phase 0.6 for final v1 scope decision. Fields are present in the schema and in the metadata panel's "Advanced" section but may ship without active UI interaction in v1.
**Rationale:** These are scope decisions that affect implementation time without affecting the core analytical workflow. The schema and panel layout accommodate them regardless of the scope decision. Phase 0.6 explicitly enumerates what ships in v1 vs. v1.5.

---

## Shared Timeline Axis (Phase 1.6)

*Decisions made during Phase 1.6 implementation. Output: `src/lib/timeline.ts`, `src/hooks/useTimeline.ts`, `src/components/TimelineAxis.tsx`.*

---

**Decision:** The SVG ruler pans via `position: absolute; left: -scrollOffset` CSS rather than the browser's native scroll mechanism. The container has `overflow: hidden`.
**Rationale:** Using `overflow: hidden` + CSS transform (or `left`) keeps scroll state entirely in the Zustand store (`scrollOffset`), which is the single source of truth. Using `overflow-x: auto` with `scrollLeft` would require synchronizing DOM scroll state with React state — two sources of truth that diverge under programmatic updates (DAW following, zoom re-centering). The CSS approach also prevents scroll events from propagating to the page, avoiding conflicts with the non-passive wheel handler.

---

**Decision:** The wheel event handler is attached via `addEventListener({ passive: false })` directly on the container ref, not via React's `onWheel` prop.
**Rationale:** React 17+ treats `onWheel` as a passive event listener by default. Passive listeners cannot call `preventDefault()`, which means the browser would still scroll the page on wheel events over the timeline. The non-passive direct attachment gives full control over scroll behavior. React's synthetic event system is bypassed for this specific case.

---

**Decision:** The `snap.current` ref pattern is used in both the wheel handler and the DAW cursor following effect. A mutable ref is updated synchronously on every render; event handlers and effects read from it rather than declaring reactive dependencies.
**Rationale:** Both callbacks need access to the latest `zoom`, `scrollOffset`, `pps`, `viewportWidth`, `duration`, and `totalWidth` without these values appearing as `useEffect` or `useCallback` dependencies. Declaring them as dependencies would either (a) re-attach the non-passive wheel listener on every store update, or (b) cause the DAW following to trigger on `scrollOffset` changes it just initiated, creating a render loop. The ref pattern gives correct behavior: always reads current values, never re-registers event handlers unnecessarily.

---

**Decision:** `MIN_ZOOM = 1`. At minimum zoom the entire track fits within the viewport width exactly, with `scrollOffset = 0`.
**Rationale:** Zoom-out below 1× would shrink the track to a fraction of the viewport, wasting space and making tick marks illegible. The track fitting the viewport exactly at 1× is a natural "overview" mode. Analysts zoom in for precision work and zoom out to return to the full-track view.

---

**Decision:** Tick interval is selected from a predefined table of 16 nice values (0.01s, 0.025s, 0.05s, 0.1s, 0.25s, 0.5s, 1s, 2s, 5s, 10s, 15s, 30s, 60s, 120s, 300s, 600s) with a minimum of 64px between ticks.
**Rationale:** Mathematical rounding to "nice" intervals (powers of 10 × [1, 2, 5]) would skip musically meaningful values like 15s (a common formal phrase length) and 0.25s (close to a quarter note at typical tempos). The explicit table covers the musically relevant density range. 64px minimum gives enough horizontal space for the widest label at 9px monospace font.

---

**Decision:** Tick label precision matches the active interval: M:SS for ≥1s intervals, M:SS.d for 0.1s intervals, M:SS.dd for 0.01s intervals, M:SS.ddd for sub-10ms. Integer arithmetic (via `Math.round(seconds * 1000)`) is used throughout to avoid floating-point label artifacts.
**Rationale:** Labels must reflect the precision the analyst is working at. Showing "0:30" at a 0.5s interval would be ambiguous (is the tick at exactly 30.0 or 30.5?). Showing "0:30.0" makes the precision explicit. Integer-millisecond arithmetic prevents labels like "0:29.999" from floating-point accumulation in the tick index multiplication.

---

**Decision:** The playback cursor renders as a DOM `<div>` element positioned on top of the SVG, not as an SVG element within the ruler.
**Rationale:** The SVG is translated via `left: -scrollOffset`, which would require the cursor to be positioned at `cursorPx + scrollOffset` in SVG coordinates to appear correctly. A DOM element positioned at `left: cursorPx` in the container's coordinate system is simpler and immune to the SVG transform. It also avoids re-rendering the SVG on every rAF frame (which only the cursor needs).

---

**Decision:** Cursor following only fires during active playback (`playbackState === 'playing'`). Off-screen left during playback snaps to 20%. Approaching or past the right edge during playback follows at 80%. No auto-scroll when paused.
**Rationale:** The YouTube IFrame API's `getCurrentTime()` returns the hover-preview position when the user mouses over the in-player seek bar, even when paused. Since the rAF loop calls `getCurrentTime()` on every frame, this produces spurious `currentTime` changes that would snap the ruler. Restricting following to `playbackState === 'playing'` eliminates the spurious snaps. The left-correction (20%) handles backward seek during active playback. When paused, the analyst pans the timeline manually.

---

## Schema Changes (Phase 2 prep, 2026-06-20)

**Decision:** Split `Span.color` → `Span.fillColor` + `Span.strokeColor`, and `Layer.colorDefault` → `Layer.fillColorDefault` + `Layer.strokeColorDefault`.
**Rationale:** Form-diagram shapes need independent fill and outline control. A bracket may be an unfilled outline (stroke only) or a filled bubble; per-span overrides must address each independently. Confirmed required by the visual-design work (open brackets = stroke, no fill).

---

**Decision:** Added `PointMarker.harmonicContext: string | null`.
**Rationale:** Cadence/point markers need Roman-numeral key context (`V:HC`, `I:PAC`) corpus-queryable independently of the cadence type. Surfaced directly by the "Parto parto" harmony layer during design.

---

**Decision:** Added `VocabTerm.kind: 'span' | 'point-marker'` and `VocabTerm.source?: string`.
**Rationale:** Vocabulary pack import (Phase 0.6) must route terms to the correct picker and record pack provenance. `kind` disambiguates; `source` records origin.

---

## Visual Design (Phase 0.7, 2026-06-20)

*Full spec: `_private/visual-design-spec.md`. Converged with Devin via live mockup
iteration. Supersedes the dark-mode assumption and amends the Phase 0.4 layout.*

**Decision:** Light mode only. White "paper" canvas; no dark mode, no theme toggle.
**Rationale:** Light-on-white is correct for printable analytical graphics — the export is the product. Dark backgrounds produce poor exports. Reverses earlier dark-theme scaffolding. The first Phase 2.1 build was rejected partly for being dark.

---

**Decision:** Typeface is Inter. Sentence case everywhere. Two weights only (400/500).
**Rationale:** Inter has excellent small-size legibility and clean numerals (timestamps, dense labels). Mono (the earlier choice) was wrong for labels.

---

**Decision:** Layers pack flush — they do not reserve exclusive horizontal bands. Labels render into the negative space (open interior) of the layer above; only ink-collision is constrained, handled locally. A **spacer** is the opt-in element that forces visible separation between independent (non-nested) layers.
**Rationale:** The DAW track-row model (implied by Phase 0.4) wasted vertical space and broke the dense, legible look. Brackets are open outlines with empty interiors, so labels can overlap a neighbor's *space* without overlapping its *ink*. Amends Phase 0.4's reserved-band assumption.

---

**Decision:** Hierarchy reads through stacking order + boundary alignment, never through bracket size or enclosure. Bracket height is uniform across all layers (default; per-layer height override available).
**Rationale:** Uniform height is the BriFormer quality cue. Depth is positional. Variable/enclosing heights (an interim mockup) were rejected on sight.

---

**Decision:** Layers are semantically homogeneous — each measures one analytical level (large-scale form / phrase grouping / material / harmony …).
**Rationale:** Strata's advantage over BriFormer's single-diagram model: a section can be top-level in one layer and have its own phrase reading in another without contradiction, and transitions/connectives live in the layer where they belong rather than being stranded.

---

**Decision:** Collision strategy is content-separation-across-widgets first, then local label handling.
**Rationale:** Most BriFormer collisions come from cramming non-form data (instrumentation) into the form diagram. In Strata that data is its own widget/layer, removing most collision pressure before any rendering logic runs.

---

**Decision:** Transport bar relocated to the bottom of the shell; the zoomable timeline ruler is the sole authoritative timeline. Form layers sit above the ruler. Amends Phase 0.4 (which placed transport between ruler and video).
**Rationale:** The transport's seek bar has its own scale that does not match the zoomable ruler; separating analytical timeline (top) from playback controls (bottom) removes the mismatch.

---

**Decision:** Font-size API is a layer-level `fontScale` enum (`sm`/`md`/`lg`); uniform within a layer, no per-span font size in v1.
**Rationale:** Resolves the Phase 0.4 deferral. Inverts BriFormer's per-element manual resizing (which produces inconsistent sizes).

---

**Decision:** Color is the analyst's choice (`fillColor`/`strokeColor`), not a fixed level convention; default rendering is neutral open brackets. The swatch is organized by hue family, each surfacing curated print-safe **deep/bright** shade pairs (so "similar but not the same" — A vs A′ — is expressible). Arbitrary hex remains available as the deliberate power-user path, not the default.
**Rationale:** Analysts assign color analytically (e.g. by phrase material). Constraining the surfaced swatches to vetted shades keeps exports printing well while still allowing related-but-distinct material to be shaded.

---

**Decision:** The canonical test/demo analysis is "Alive" by Krewella (`schema/alive.strata`).
**Rationale:** Devin's pick — clear enough to analyze and exercises the features he cares about (128-BPM grid, rotational form, an unquantized break where the grid drifts). Serves as the working fixture for the component rebuild.

---

## Phase 2 Implementation (Form Diagram — Milestone A)

*Decisions made while building the static render foundation, reviewed live with Devin against the BriFormer reference.*

---

**Decision:** The form-layer stack is **bottom-anchored on the timeline ruler** — the lowest layer sits flush against the ruler with no gap, and empty room for additional layers accumulates *above*. Widgets stack upward on the timeline (the ruler is the fixed reference line); the timestamped written-analysis widget is the exception and may render *below* the ruler since it does not track the timeline spatially.
**Rationale:** The earlier layout left dead space between the layers and the ruler. Anchoring the stack to the ruler makes the timeline the spatial anchor that everything else stacks against, which is the correct mental model for a reorderable widget system and matches how analysts read a diagram (detail nearest the time axis, broader frames above).

---

**Decision:** Confirmed model A for vertical packing (uniform-height, truly flush, hierarchy from aligned boundary tails forming continuous vertical lines) over model B (nested variable-height enclosure). BriFormer's apparent "enclosure" is model A with flush-aligned tails, not variable bracket heights.
**Rationale:** Reaffirms the Phase 0.7 uniform-height decision after a live comparison. Enclosure (variable heights) breaks down when frameworks overlap rather than nest cleanly — the EDM case — whereas aligned-tail flush stacking reads as hierarchy in the nesting case and stays correct under overlap.

---

**Decision:** Phrase / letter-material spans default to a **rounded bracket** (flat top, rounded corners, filled), not a dome. The dome (`lineType: 'arc'`) remains an opt-in shape the analyst can choose per span.
**Rationale:** Devin's call against the BriFormer reference — the workhorse phrase shape is a rounded bracket; the dome is a deliberate, occasional choice. Label placement (above / inside / none) likewise stays the analyst's choice via layer rendering config; the renderer imposes nothing.

---

**Decision (follow-ups, not yet implemented):** Two layer-level fields are implied by the specs but not yet in the schema types — a `fontScale` (`sm`/`md`/`lg`, Phase 0.7 §5) and a default `lineType` (Phase 0.4 "the layer's default line type"). Both are hard-defaulted in the renderer for now (`md`, `arc`) pending a small schema addition.
**Rationale:** Logged so the schema gap is tracked rather than silently carried; deferred to avoid a schema change mid-iteration.

---

**Decision:** Boundary-drag uses a **zoom-aware minimum width** — a neighbor span cannot be squeezed below a fixed on-screen pixel width (`MIN_BOUNDARY_DRAG_PX`, ~8px), converted to seconds at the current zoom. An absolute 0.25s data floor (`MIN_SPAN_WIDTH`) sits underneath.
**Rationale:** A fixed *time* floor (0.25s) is sub-pixel at low zoom, so a drag could shrink a span into something invisible and unselectable with no obvious recovery. Tying the floor to on-screen pixels means "you can only make a span as small as you can currently resolve" — to make a genuinely narrow span you must zoom in, where you can also see and grab it. This removes the unrecoverable-sliver trap at its root.

---

**Decision:** The metadata panel's time range is **numerically editable** (typed start/end timecodes, parsed and clamped) — the precise, by-value correction path. It edits the selected span's own times only (does not move neighbors).
**Rationale:** Pairs with drag (by-feel) as the exact-value complement, and is the always-available way to fix any selected span regardless of how it renders. Independent (non-rippling) editing is honest to the data model, where span start/end are independent and overlaps are valid.

---

**Decision:** **Arrow-key boundary nudge is deferred** (cut from v1 for now), and with it the "selected boundary" model it required.
**Rationale:** The correction space is already covered three ways — drag (coarse by-feel), zoom+drag (fine by-feel), and numeric entry (exact by-value). Nudge's only unique contribution was frame-precise by-feel adjustment without zooming or typing — a convenience, not a missing capability. Cutting it keeps the interaction model simpler (no second, boundary-level selection concept alongside span selection). Revisit only if real use reveals a gap.

---

## Phase 2 Implementation (Layer Management — 2.4 part 1)

*Decisions made while building the header column / layer management, reviewed live with Devin.*

---

**Decision:** Span **selection** renders as a light grey box fill on the span's own rectangle plus a blue outline (BriFormer convention), not a full-height time band and not an extra bracket-like outline.
**Rationale:** Reviewed against BriFormer directly. The grey fill is what makes it read as a selected *box* (an outline alone read as a competing bracket); the blue outline keeps it legible when the span already has a grey/colored fill. Hover is the same grey wash without the outline, so previewing reads differently from selecting.

---

**Decision:** The form diagram is a **bounded widget with a defined upper edge** (a widget top bar holding the collapse toggle and hidden-layer chips). The empty space above the widget belongs to *other* widgets that stack on the timeline — the form diagram does not claim it. The widget bottom-anchors as a compact block on the shared ruler. Extends the earlier bottom-anchored-stacking decision.
**Rationale:** Devin's correction — treating all the whitespace above the layers as "form-diagram space" was wrong; widgets stack on the timeline and each is bounded. Defining the widget's top edge makes the multi-widget layout legible and gives the collapse toggle / hidden-layer controls a natural home.

---

**Decision:** The layer-header column **collapses to a ~34px icon rail** (Phase 0.4 §2 condensed state) via a chevron toggle on the widget top bar. The rail shows one eye (visibility) per row; clicking the row sets the active layer; the accent bar marks active. **No color swatch in the rail** — color lives only in the Advanced section of the metadata panel.
**Rationale:** Reclaims horizontal working space. A color swatch in the header read as a stray "fill-color symbol" duplicating the Advanced control, so it was removed.

---

**Decision:** The collapsed rail reveals a layer's full name via a **hover-intent tooltip** (~400ms delay, dismiss on leave), popping out to the right — the icon-rail convention (VS Code / Slack). Not the native control title.
**Rationale:** The narrow rail truncates names; a deliberate hover reveal shows the full label without expanding, and the delay prevents it flashing as the cursor passes over.

---

**Decision:** Hiding a layer **reclaims its vertical slot entirely** (the diagram reads as a complete graphic, important for export); hidden layers surface as "show" chips in the widget top bar so they can be brought back.
**Rationale:** Devin's call — a hidden layer leaving an empty band would make an exported graphic look like it is missing something. The header column and canvas stay row-aligned because both iterate the visible layers; hidden layers move to the top bar rather than holding a slot.

---

## Phase 2 Implementation (Layer Management — 2.4 part 2)

*Decisions made while finishing layer management (rename, settings popover, add, reorder), reviewed live with Devin.*

---

**Decision:** **shadcn/ui (on Radix UI) is now the realized component foundation.** The first primitives were pulled in as editable `src/components/ui/` files (`button`, `popover`, `alert-dialog`, `switch`) styled to the Phase 0.7 light theme. Hand-rolling accessible popovers/dialogs is not the path.
**Rationale:** The Tech Stack decision always named shadcn/Radix; the project was scaffolded for it (the `cn` helper, the HSL token mappings, `tailwindcss-animate`) but components were never added. Devin's build philosophy — *do it correctly, not the quickest happy path* — settled it: Radix handles focus, Escape, click-outside, collision-aware positioning, and portal rendering (so popovers aren't clipped by `overflow:hidden`) far more correctly than a hand-rolled one-off, and every future dialog/dropdown/sheet reuses this foundation. Subsequent primitives are added per-feature.

---

**Decision (reversal):** ~~The hierarchical enforcement toggle prevents overlapping spans *within a single layer*~~ — **superseded.** Hierarchical enforcement means **cross-layer nesting**: a span must nest within the boundaries another layer has already established (it cannot cross a coarser layer's boundary). Layers order by size — **bottom = finest subdivisions, top = coarsest** (matching the macro-on-top render order). Formally, each layer's boundary set must be a **superset** of the layer above it; finer layers may subdivide further but must keep every boundary the coarser layer has. **Same-size spans are allowed** at every layer (nesting is inclusive — a child may equal its parent, e.g. the Alive breakdown coextensive across all three layers).
**Rationale:** Devin clarified the original spec wording (`vision.md` §4.6, the earlier Hierarchical Enforcement entry, and the `FormDiagramData.hierarchicalEnforcement` field comment) described a different, weaker constraint than intended. Cross-layer nesting is the standard "hierarchical" meaning and the one Devin wants. He also wants the strictness to *dissuade* use — off by default is the theoretical statement; the constraint, when on, is deliberately demanding.
**Consequences:** (1) The flag is **not per-layer** — a relationship between layers can't live on one layer's data. It is **scoped to the form-diagram widget type** (NOT document-level: the planned instrumentation widget is inherently non-hierarchical, so a document-wide flag would be wrong). Exact schema location is deferred to the dedicated build session. (2) The per-layer toggle built in 2.4 was **pulled** from the settings popover (it was misplaced and a no-op); the stale `FormDiagramData.hierarchicalEnforcement` field is left unused pending the rebuild. (3) `vision.md` §4.6 still carries the old wording and needs a reconciliation pass (flagged, not yet rewritten). Enforcement logic (boundary-superset validation on placement/drag) is its own future work item.

---

**Decision:** There is **no layer-level color default as a user feature.** Fill colors come *only* from per-span choices in the metadata panel's Advanced section. Unstyled spans render as **open brackets with no visible fill**; new layers default to white fill (reads as no-fill on the white canvas) with a neutral ink stroke — never a grey box.
**Rationale:** Devin's call, overriding the Phase 0.6 implication that a layer-wide color default would be a surfaced control. Analysts color per-bracket, not per-layer; a layer-paint control is a DAW affordance that doesn't fit this tool. The `fillColorDefault`/`strokeColorDefault` schema fields remain as the renderer's fallback, but are not exposed as an editable layer setting. The curated color **swatch picker** (Phase 0.6) lives in the per-span Advanced panel and is its own future session.

---

**Decision:** Layer **reorder** uses dnd-kit sortable on the expanded header rows (drag handle per row; collapsed rail is not draggable). The `reorderLayers` store action **permutes the existing `displayOrder` values** among the reordered layers (top gets the highest), leaving any layers not in the list — e.g. hidden ones — at their current `displayOrder`. New layers are created on top (max `displayOrder` + 1) and become the active layer.
**Rationale:** Reassigning the existing value set rather than renumbering from scratch keeps hidden layers anchored in the numeric order and makes the operation a single undoable store mutation. The header column and span canvas both sort by `displayOrder`, so reordering the headers moves the spans in lockstep automatically. Per Phase 0.4 §2, reorder was conditional on being lightweight — dnd-kit made it so.

---

## Merge Implementation (Phase 2.5)

*Decisions made during the Phase 2.5 merge build, conducted with Devin. Output:
`src/lib/mergeSpans.ts` (pure logic), `src/hooks/useMerge.ts`, `MergeConflictDialog`,
multi-select in `uiStore`, `updateSpans` bulk action, multi-mode `MetadataPanel`.
These extend the Phase 0.5 Merge UX spec and the Merge field rules above.*

---

**Decision:** Multi-select is a set of span ids (`uiStore.selectedSpanIds`), with
`selectSpan` (single/replace), `toggleSpan` (Ctrl/Cmd-click), `setSelection`
(shift-range / future box-drag), and `clearSelection`. Shift-range is computed in
the span click handler against the layer's startTime-sorted spans and **preserves
the original anchor** (`selectionAnchorId`) so successive shift-clicks extend from
the same pivot.
**Rationale:** A set is the minimal structure that serves both merge (consecutive
same-layer subset) and bulk edit (any subset, possibly cross-layer). Keeping the
pivot stable matches the universal range-select convention (Finder, spreadsheets).
Selection lives in the UI store, not the undo history — undoing a merge restores
the source spans but does not restore the prior selection (the merged id it held no
longer resolves, so the panel simply closes). This is consistent with the existing
selection/undo separation.

---

**Decision:** The single logged "color" merge rule applies **independently** to the
split `fillColor` and `strokeColor` fields: a lone override wins; two or more
distinct overrides conflict, with "layer default" (null) offered as an option when
any selected span has no override.
**Rationale:** The Phase 0.5 rule predates the Phase 0.6 color split. Each field is
visually and analytically independent (decisions.md, "Span Data Model"), so each
resolves on its own. No new rule — just the existing one applied twice.

---

**Decision:** `annotation` conflicts (dialog) when spans differ; `lyrics` and
`notes` concatenate with the `\n\n---\n\n` separator. `confidence` takes the lowest
of the selection. `startBoundaryType` = the first span's start face,
`endBoundaryType` = the last span's end face, `lineType` = the first span's. `slug`
is regenerated from the resolved label. `startTime`/`endTime` = min/max of the
selection; `mergedFrom` = all source ids in startTime order.
**Rationale:** Annotation renders on the diagram, so silently concatenating it could
clutter the figure — surfacing it for a deliberate choice is correct (Devin's call).
Lyrics and notes are additive records with no diagram footprint, so concatenation
loses nothing. Boundary faces and lineType take the outermost/first span's values
because the merged span's edges ARE the outer edges of the range. The "time points /
point markers union" rule from the Phase 0.5 spec is a **no-op in v1**: point markers
are document-level and spans carry no time-point field, so there is nothing to union.

---

**Decision:** Unlike color, a lone non-null `parentId` against a `null` **is** a
conflict (options: the parent, or "None"); only an all-equal set (including all-null)
auto-resolves.
**Rationale:** Matches the Phase 0.5 edge-case table. A parent reference is a
structural claim, not a style override — dropping or keeping it is a human decision,
not an automatic "the one that exists wins."

---

**Decision:** When 2+ spans are selected the metadata panel becomes a **bulk-edit**
panel: fields that sensibly apply across a selection stay editable and write to ALL
selected spans in one undo step (`label`, `type`, `confidence`, `fillColor`,
`strokeColor`, `startBoundaryType`, `endBoundaryType`, `lineType`, `annotation`,
`lyrics`). Per-span / positional fields are omitted (`startTime`, `endTime`, `slug`,
`notes`, `parentId`). A field whose value differs across the selection reads as
"Mixed" until set.
**Rationale:** Devin's workflow ask — quickly label a run of spans "Chorus", mark
them all approximate, or apply a boundary type — rather than a passive merge
launcher. `lyrics` is included because repeating sections (a recurring chorus) often
share lyric text. `notes` is excluded because it holds distinct per-span working
observations that a bulk overwrite would clobber. The bulk write is a single
`updateSpans` store mutation = one undo step.

---

**Decision:** Merge entry points shipped in this slice: the toolbar **Merge** button
(enabled by eligibility, tooltip carries the reason), **Ctrl+J**, and the
metadata-panel **Merge ← / → Merge** (single-span, merge with previous/next neighbor)
plus the **Merge N spans** button in the multi-select panel. **Box-drag
rectangle-select** and the **right-click context menu** from the Phase 0.5 spec are
deferred to a fast follow.
**Rationale:** Devin chose a core-first slice. Toolbar + Ctrl+J + panel buttons make
merge fully reachable (including a mobile/touch path via the panel) with a reviewable
diff; the two deferred items are net-new gesture/menu surfaces that, like the dnd-kit
drag, can't be verified in the headless preview and are better landed on their own.

---

**Decision:** The merge conflict dialog uses a new shadcn `Dialog` primitive over
`@radix-ui/react-dialog` (the plain, overlay-dismissible modal counterpart to the
existing `AlertDialog`). Conflict-only: it opens only when `resolveMerge` returns
conflicts; a clean merge commits immediately with no dialog. Confirm is disabled
until every conflict has a choice; Cancel/Escape/overlay/X all abandon with source
spans untouched.
**Rationale:** Matches the Phase 0.5 conflict-only design. AlertDialog is for
consequential confirms (delete); a merge the analyst initiated is a normal modal that
should be cheaply dismissible. `@radix-ui/react-dialog` was the one Radix primitive
not yet vendored.

---

## Timeline Zoom & Scroll (Phase 2 polish)

*Decisions made during the Phase 2 polish/zoom session (2026-06-25). Outputs:
`src/lib/timeline.ts`, `src/hooks/useTimeline.ts`, `src/components/TimelineAxis.tsx`,
`src/components/TimelineScrollbar.tsx` (new), `src/lib/formShape.ts`.*

---

**Decision:** "100%" is a fixed standard scale (`BASE_PPS` = 10 px/s), decoupled
from viewport width and track duration. "Fit to window" is a separate, explicit
control — no longer the meaning of 100%.
**Rationale:** Previously `zoom = 1` was defined as `pps = viewportWidth*zoom/duration`,
so 100% literally *was* fit-to-window — a long track and a short track both read as
"100%" at wildly different physical scales, and the same analysis looked different on
different screens. Making 100% a fixed px/second makes the scale meaningful and
stable across tracks and screens (the BriFormer-style working scale), and frees
fit-to-window to be its own action. `BASE_PPS` is the single lever for "how big is
100%". Pixel formula is now `px = timestamp * BASE_PPS * zoom - scrollOffset`.

---

**Decision:** On document load, the timeline auto-fits to the window once (keyed on
duration); window resizes do **not** re-fit (the analyst's zoom is preserved).
**Rationale:** Opening a file should show the whole track (the old load behavior),
but with 100% now a fixed scale the store's default zoom would open a long track
partway in. A one-time fit-on-load preserves the "see everything first" default while
keeping 100% reachable as a distinct, standard scale. *Open for Devin: whether the
persistent default working view should be fit or 100% — currently fit-on-load.*

---

**Decision:** Zoom is bounded dynamically: minimum = `min(fitZoom, 1)` (clamped to an
absolute 5% floor), maximum = 5000% (`ABS_MAX_ZOOM`).
**Rationale:** There is no point zooming out past "the whole track fits" (only dead
space), so a long track's floor is its fit zoom; a short track (fit > 100%) floors at
100% since zooming below that just shrinks a track that already fits. 5000% gives
frame-level headroom for boundary editing. All bounds live in `lib/timeline.ts` as
pure, unit-tested functions.

---

**Decision:** The timeline gets a custom horizontal scrollbar (thin draggable thumb
under the ruler), shown only when content overflows the viewport; its gutter is
always reserved so the ruler doesn't jump when overflow toggles.
**Rationale:** The timeline pans by writing `scrollOffset` (the SVG is translated
inside an overflow-hidden column), so there is no native scrollbar to inherit. Before
this, panning was wheel/trackpad-only with no visible affordance that more track
existed off-screen. The scrollbar geometry (`scrollbarMetrics`, `scrollOffsetFromThumbX`)
is pure and unit-tested; the component is a thin view over it. Clicking the track
pages by ~one viewport; the thumb has a minimum width so it stays grabbable when
deeply zoomed.

---

**Decision:** Form-layer row height bumped — `SHAPE_HEIGHT` 20→26, `LAYER_GAP` 2→3,
`STACK_TOP_PAD` 16→18.
**Rationale:** Closes the pending row-height task (open-questions.md): rows felt
condensed, and the taller pitch also gives the collapsed-rail hover bubble room to
clear the ruler. Proportions are preserved (uniform bracket height across layers);
this only increases the per-row drawing height — the documented lever.

---

## Correctness Pass (post-Phase 2 polish)

*Session 2026-06-25 (second). A targeted correctness/contract-accuracy pass over the
existing work — no new features. Outputs: `src/store/uiStore.ts`,
`widgets/_contract.md`, `widgets/form-diagram.md`, `src/store/documentStore.ts`,
`src/hooks/useTimeline.ts`, `src/test/documentStore.test.ts`.*

---

**Decision:** The documented `ViewState` pixel-position formula is corrected to match
the Phase 2 zoom rework everywhere it appears: `pps = BASE_PPS * zoom`,
`px = timestamp * pps - scrollOffset`, with `scrollOffset` in **pixels** (not seconds)
and `zoom = 1.0` the fixed standard scale (not "the whole track fits").
**Rationale:** The zoom rework (above) changed the formula to `px = timestamp *
BASE_PPS * zoom - scrollOffset`, but three docs still carried the pre-rework
`px = (timestamp / duration) * viewportWidth * zoom - scrollOffset` and mislabeled
`scrollOffset` as seconds: the `ViewState` JSDoc in `uiStore.ts`, the `ViewState`
block + prose in `widgets/_contract.md`, and the pixel-formula block in
`widgets/form-diagram.md`. `ViewState` exists precisely so every widget converts
timestamps the same way (see "ViewState is a dedicated interface…" above); a wrong
formula there would make any future widget author mis-place every element and
misread the units of `scrollOffset`. The runtime code was already correct — this is
a documentation/contract reconciliation only.

---

**Decision:** Auto-fit-on-load re-fits once per *document load* (keyed on a new
`DocumentState.loadId` counter), not once per distinct *duration*. This amends the
"auto-fits… once (keyed on duration)" decision above.
**Rationale:** Keying the fit on duration meant reloading the same document — the
Demo button, re-opening a file, restoring a crash session — or loading a different
track of identical length did **not** re-fit; the analyst's prior zoom/scroll stuck
on a freshly loaded document. The decision's intent was always "fit on load," and
duration was an incidental proxy that collides. `loadId` is a monotonic counter
bumped only by `loadDocument` (every load path funnels through it). It lives on the
store next to `document` but is excluded from undo history (`partialize` tracks
`document` only) and from dirty/save comparisons (`selectIsDirty` and `savedSnapshot`
are document-only), so it never pollutes the file or the undo stack. Verified
in-browser on the Alive fixture: set zoom to 100%, reload Demo → re-fits to 28%
(would have stayed 100% under the duration keying).

---

## Form Diagram Shape Model — Adjoin Rework (2026-06-27)

*Session 2026-06-27. An attempted "adjoin renderer" — decomposing each bracket into
separate fill / shared-vertical-boundary / top passes to stop adjacent dashed tails
double-stamping — was built and rejected on sight ("this looks awful"). A design pass
then re-examined BriFormer's bracket palette (Brian Jarvis's tool, the quality north
star) and reset the shape model. Outputs: this section; `widgets/form-diagram.md` §4;
pending implementation in `src/types/strata.ts`, `schema/strata.schema.json`,
`schema/alive.strata`, `src/lib/formShape.ts`, `src/components/FormLayers.tsx`.*

---

**Decision:** A span renders as ONE path (fill + stroke in a single path). The
decomposition into separate fill / shared-boundary-tail / top passes is rejected.
**Rationale:** Splitting the bracket created seams (corner-meets-vertical joins),
z-order juggling, and independent dash phases — fragile and ugly. Brian draws each
bracket as one path; the decomposition specifically manufactured the solid-corner-
meets-dashed-vertical seam he deliberately avoids. Reverses the in-progress adjoin-
decomposition approach (never merged).

---

**Decision:** Spans are drawn as discrete islands separated by a *miniscule* (~2px)
gap, not pixel-abutted at shared boundaries. Stored `startTime`/`endTime` remain
exact; the drawn shape insets within its time range.
**Rationale:** The gap is what makes BriFormer read clean — adjacent tails never
occupy the same pixels, so the double-stamp/collision problem disappears at the
source (it was the collision, not the data, that looked bad). This decouples the
*render* from pixel-exactness while keeping the *data* exact, so corpus queryability
is untouched. Amends the Phase 0.7 "hierarchy reads through boundary alignment /
continuous vertical lines" decisions (above): islands break those lines — hierarchy
now reads from the shapes themselves plus explicit grouping (below).

---

**Decision:** No domes / arcs, ever. The top line is always flat. `lineType:
'arc' | 'flat'` is retired (top is always flat).
**Rationale:** Devin's call — domes "look bad." The flat bracket with varied corner
styles is the workhorse and reads cleanest. Reverses the "spans are arcs and
brackets… `lineType` default `'arc'`" decision (Phase 0.4) and the "phrase spans
default to a rounded bracket; the dome remains opt-in" decision (Phase 2 Milestone A).

---

**Decision:** Visual style is an explicit analyst choice, decoupled from analytical
data. New presentation fields: `Span.startCap` / `Span.endCap` of type `CapStyle =
'rounded' | 'square' | 'angled' | 'open' | 'elision'` (default `'rounded'`, layer-
overridable), and `Span.lineStyle: 'solid' | 'dashed'` (default `'solid'`).
`confidence` and `startBoundaryType` / `endBoundaryType` remain as pure, queryable
DATA and NO LONGER drive rendering.
**Rationale:** The visual choice is itself an analytical act — the analyst is
communicating with it — and it is impossible to enumerate every case where a visual
decision equals a data decision. Decoupling lets them draw freely while we *nudge*
(ambiently — never an interrupting dialog) toward also recording the queryable data.
Reverses confidence→stroke (Phase 0.7 §6.1) and boundaryType→geometry (Phase 0.4).
**Back-compat:** when a visual field is absent the renderer derives a sensible default
from the data field (`definite`→`rounded`, `gradual`→`angled`, `elided`→`elision`),
so existing `.strata` files render correctly with no migration; `square` is reachable
only as an explicit visual choice (it has no data analog).

---

**Decision:** Stroke (solid / dashed) is whole-shape uniform; solid and dashed are
never mixed at a shared or adjoining edge. The dashed *vertical* is a standalone
boundary marker — its own construct — not a modifier on a bracket tail.
**Rationale:** Brian offers a standalone dashed vertical but never a bracket-with-
dashed-tail, because solid meeting dashed at a shared edge looks broken. One uniform-
stroke path per shape avoids it; "combining" spans into one visual unit is done by
adjacent shapes connecting end-to-end or by a grouping bracket, never by a colliding
mixed stroke.

---

**Decision:** Grouping ("additional groupings") is stored as an ordinary span on a
higher layer — a wide bracket spanning its children — not a new construct.
**Rationale:** Reuses the entire shape / label / color / interaction stack; cross-
layer overlap is already legal in Strata's model. A dedicated construct would only
buy auto-resize-to-children, which is not a v1 need.

---

**Decision:** The nudge toward recording analytical data is ambient, never an
interrupting dialog.
**Rationale:** A popup ("tag this approximate so it's queryable?") interrupts the
listening/annotation flow. The push to data is delivered through good defaults and by
making the queryable payoff visible where the analyst already looks, not via a prompt.

---

## App Shell & Inspector (2026-06-27)

*Session 2026-06-27 (same session as the shape rework). Triggered by the metadata
panel overlapping the media player after the content-sized shell landed. Outputs:
`src/App.tsx`, `src/components/Inspector.tsx` (new), `src/components/FormDiagram.tsx`,
`src/components/MetadataPanel.tsx`.*

---

**Decision:** The app uses a full-height shell with an app-level **Inspector** — a
persistent, collapsible right-hand column that pushes the diagram, transport, and
video to its left. This reverses the Phase-2 "content-sized shell, no dead space"
decision.
**Rationale:** The metadata panel had no height bound, so under the content-sized
shell it grew past the diagram and the media player overlapped it. A persistent
full-height inspector column gives the panel a real height to scroll within — the
overlap is fixed structurally rather than patched. It is also the conventional,
scalable layout as more widgets/panels arrive. Cost accepted: a short diagram now
leaves some empty space in the left column (see the bottom-anchor decision, which
turns that space into something purposeful).

**Decision:** The Inspector is a **context-dependent host slot**, not wired to the
form diagram. It owns the chrome (width, border, full height, internal scroll, a
single header with collapse + contextual title + deselect); the active widget
supplies only field content. v1 mounts the form-diagram's span `MetadataPanel`;
future widgets (energy contour, written analysis) mount their own edit UI here.
**Rationale:** Matches the widget-contract render/edit split already in the log — the
inspector is host chrome that hosts a widget's contextual editor. Keeping content
components header-less (chrome lives on the Inspector) is what removed the redundant
double-header. `MetadataPanel`'s two `<aside>` wrappers became plain content blocks.

**Decision:** The form diagram is **bottom-anchored** in the left work area; extra
vertical space accumulates **above** it (between the toolbar and the widgets), and
that space is reserved for additional widgets stacking upward.
**Rationale:** Keeps the widgets glued to the timeline ruler at any window height
(the concern with going full-height), and gives the blank space a purpose — it is the
multi-widget future, not dead space. Reaffirms the earlier "form-layer stack is
bottom-anchored on the ruler; empty room accumulates above" decision, now load-
bearing under the full-height shell. Vertical order of the left column, bottom→top:
transport + video, timeline ruler, widgets, blank.

**Decision:** Layout is designed as flex regions with relative behavior + internal
scroll, not pixel-pinned positions.
**Rationale:** Full-height means viewport height is a variable; the layout must adapt
across heights rather than assume a fixed frame.

---

## Label Collision Strategy (2026-06-27)

*Session 2026-06-27. The §7 "residual collision" pass for adjacent above-shape
labels. Outputs: `src/lib/formShape.ts` (new `layoutLayerLabels` + moved
justification helpers), `src/components/FormLayers.tsx`, `src/test/formShape.test.ts`.*

---

**Decision:** Residual label collisions are resolved by **neighbour-aware
truncation**, not vertical staggering or hover-only reveal. Each layer runs one
left-to-right layout pass (`layoutLayerLabels`); a label's horizontal "lane" is
bounded by the **midpoints between its own span center and its neighbours' centers**
(clamped to the track edges), and the label truncates with an ellipsis to fit that
lane. Where there is room the label is left whole — truncation engages only under
genuine pressure.
**Rationale:** The flush stack leaves almost no vertical room (a label sits in the
shallow negative space of the layer above), so vertical staggering would collide
with the layer above's ink. Horizontal is the only safe axis to give on. Truncation
is deterministic and reuses the existing pure `estimateTextWidth`/`truncateToWidth`
helpers. Because adjacent spans share an edge, a centered label always clears at
least its own span before reaching a neighbour's half of the shared midpoint, so two
centered labels can never overlap. Full text always survives in the `<title>`
tooltip and the Inspector, so abbreviation loses no information. This realizes the
§7 spec lever "abbreviation" over "stagger" / "hover-to-reveal."

**Decision:** Adjacent labels are separated by a fixed per-side `LABEL_GUTTER`
(4px), pulled inward from each shared lane midpoint.
**Rationale:** The text-width *estimate* is slightly under the *rendered* width for
heavily-truncated stubs (the ellipsis glyph runs wider than the average glyph
advance), so two labels meeting exactly at a midpoint kissed by ~4px in practice.
The gutter absorbs that estimate error and also reads better — neighbouring labels
should not touch. The own-span-width "guarantee" yields to the gutter for very
narrow spans (intended: those are exactly the labels that should abbreviate).

**Decision:** This pass is scoped to **within-layer** adjacent-label collisions.
Cross-layer label-on-label overlap is left for a follow-up.
**Rationale:** Within-layer adjacency is the dominant collision visible at fit (the
`Beat-match intr·Intro`, `Bui·Build` cases). Cross-layer overlap is rarer and is
partly intended by the negative-space model (a label overhangs *up* into the open
interior of the layer above, overlapping in space but not necessarily in ink).
Widening scope now would over-engineer; revisit if cross-layer ink collisions prove
to be a real problem on live data.

**Decision:** The pure justification helpers (`textX`, `edgeAwareJustification`, the
anchor map, `TEXT_PAD`) moved from `FormLayers.tsx` into `formShape.ts`.
**Rationale:** They are pure geometry/text helpers — the stated purpose of
`formShape.ts` — and relocating them lets the collision layout be a single pure,
unit-tested function rather than logic embedded in the React component. The component
now consumes a resolved `{text, justification}` per span and does no label fitting of
its own (for above-labels); inside-shape labels still fit to their own body.

---

## Phase 2.5 Merge — Interaction Completion (2026-06-30)

*Session 2026-06-30. Completed the three missing interaction pieces for the merge
feature (core logic, hooks, and dialog were already built). Outputs:
`src/App.tsx`, `src/components/FormLayers.tsx`,
`src/components/ui/context-menu.tsx` (new).*

---

**Decision:** Right-click context menu covers **all span operations** — Split at
playhead, Merge with previous, Merge with next, Duplicate, and Delete — not just
merge-related operations.
**Rationale:** Merge was the immediate need, but a context menu that appears only
for merge-related items creates an inconsistent surface: why does right-click
sometimes show merge options but never show delete or duplicate? Ripping off the
band-aid and putting all structural span operations in the menu makes right-click
a complete, predictable affordance. Mobile users are covered by the metadata
panel action strip (already built), so there is no mobile regression. Future span
operations have a natural home. The cost is implementing Duplicate early, but
that's a design discussion deferred to the next session.

---

**Decision:** `@radix-ui/react-context-menu` (Radix UI) is used for the context
menu, wrapped in a shadcn-style primitive (`src/components/ui/context-menu.tsx`).
**Rationale:** Consistent with the codebase's existing pattern — every interactive
primitive (dialog, popover, dropdown) uses Radix UI via shadcn wrappers. A
hand-rolled positioned-div context menu would bypass Radix's portal rendering,
positioning engine, Escape-to-close, focus management, and ARIA roles — trading
short-term convenience for long-term fragility. The correct primitive for
context menus is `@radix-ui/react-context-menu`; using it matches the
"do it correctly, not quickly" principle already established in the project.

---

**Decision:** `ContextMenuTrigger asChild` renders the trigger as the SVG `<g>`
element directly (no extra DOM wrapper in the SVG tree).
**Rationale:** SVG does not allow arbitrary HTML elements as children of `<g>`.
A wrapper `<div>` inside SVG would be invalid and would break the SVG layout.
Radix's `asChild` prop delegates the trigger's event handling to the child
element — here the span's `<g>` — so Radix correctly intercepts `contextmenu`
events on SVG elements without polluting the SVG tree.

---

**Decision:** Box-drag selection can be initiated by pressing down on a span body
and dragging (not just on empty space).
**Rationale:** Form diagram rows are typically fully covered by consecutive spans
with no empty space between them. A box-drag feature that requires empty space to
start is nearly unusable in practice — the primary use case (selecting two
adjacent spans to merge) requires dragging across spans. The fix: remove the
`stopPropagation` from the span's `onPointerDown`, pass `dragCommittedRef` to
`SpanShape`, and bail early in `handleClick` when a drag was committed (without
calling `stopPropagation` so the click bubbles to the container to reset the
ref). Short click → selects the span as before; drag past 4px threshold →
box-drag selection ignoring the span click.

---

**Decision:** Duplicate is removed from the context menu and metadata panel action strip. Not implemented in v1.
**Rationale:** The feature was added speculatively. The realistic use cases require design that isn't in place yet: cross-layer copy requires a layer picker; same-layer copy is invalid (overlapping spans within a single layer are not allowed); multi-span "copy the selection to the space immediately after" would require whole-span dragging, which is explicitly not implemented (boundary-only drag). The right design will emerge from real use of v1. Revisit in v1.5 or v2 with concrete use cases in hand.
**Deferred ideas:** (1) Cross-layer copy — select a span, copy it to a chosen layer as a starting point for a second analytical reading. Useful for e.g. the break/silence layer in EDM. (2) Multi-span duplicate-and-place — select a run of spans, duplicate the entire selection into the space immediately following it; requires whole-span drag or a snap-to-end placement mechanism not currently designed.

---

## Color Picker & Layer Defaults (Phase 2.x, 2026-06-30)

*Session 2026-06-30. Outputs: `src/components/ui/color-picker.tsx` (new),
`src/components/MetadataPanel.tsx`, `src/components/LayerSettingsPopover.tsx`.*

---

**Decision (reversal):** ~~Layer-level color defaults are not a user-facing feature~~ — **superseded.** `fillColorDefault` and `strokeColorDefault` are now editable in the layer settings popover (⋯ menu), under a "Default colors" section. Factory defaults: white fill (`#ffffff`), slate stroke (`#475569`).
**Rationale:** The 2026-06-22 rejection was motivated by not wanting a "paint the whole layer one color" command — that concern stands. What changed: the introduction of `"none"` as an explicit no-color per-span sentinel made the null-vs-none model require the layer default to be visible and editable. When a span's fill is `null` (inherit layer default), the analyst needs to know what they are inheriting and be able to change it. Without an editable layer default, the layer's floor color is invisible to the user. The distinction is still per-bracket control (per-span overrides), not per-layer painting.

---

**Decision:** `"none"` is the per-span sentinel for "explicitly no color," distinct from `null` ("inherit layer default").
**Rationale:** An analyst may want a span that shows no fill (just the bracket outline) without reverting to the layer default — for example, using "no fill" as a deliberate contrast against adjacent filled spans. `null` cannot serve this purpose because it already means "inherit the layer default," which may itself be a color. SVG natively understands `fill="none"` and `stroke="none"`, so no renderer changes were needed. `textOnFill("none", ink)` already returns the ink color (treats unparseable values as light), so label contrast also requires no changes.

---

**Decision:** The curated color picker shows 11 hue families × 2 shades = 22 swatches in a `grid-cols-11` grid. The 11th family ("neutral") is black (#000000) deep / white (#ffffff) bright. An inset `box-shadow` on all swatches makes white legible against the white popover background.
**Rationale:** Black and white are needed for high-contrast analysis choices (e.g., white fill on a busy score; black text-on-white spans). Adding them as a natural 11th family keeps the palette structure consistent rather than requiring a separate special-case row. The box-shadow approach avoids adding a visible border element that would create visual noise on dark swatches; the inset shadow is only perceptible on very light colors.

---

**Decision:** The `ColorPicker` component accepts a `nullLabel` prop that controls the label of the "reset to null" action button. Default: "Use layer default." Layer settings context uses "Reset to default."
**Rationale:** The per-span Advanced panel resets to `null` meaning "inherit from the layer" — "Use layer default" is the honest description. The layer settings popover resets to the factory default color — "Reset to default" is correct there. One component, two labels, no duplication.

---

## Global Settings & Toolbar Cleanup (2026-06-30)

*Session 2026-06-30. Outputs: `src/components/DocumentSettingsDialog.tsx` (new),
`src/App.tsx`, `src/components/Inspector.tsx`.*

---

**Decision:** Top-level `StrataDocument` metadata (title, artist, context, composer,
work, BPM, time signature, notes, project, analysis author, source sync offset) is
edited through a new `DocumentSettingsDialog`, opened from a "Document settings"
icon button in the main toolbar. Built on the existing `Dialog` primitive
(`src/components/ui/dialog.tsx`), not a new `Sheet`/panel primitive.
**Rationale:** This metadata had no editor at all. A modal dialog is the correct
weight for an occasional, whole-document settings action (vs. a persistent panel,
which would compete with the Inspector for screen real estate). Reusing the
existing shadcn `Dialog` over Radix matches the "use the proper primitive, don't
hand-roll" rule and required no new component. Read-only identity fields
(duration, source, created/updated, file format version) are shown in a quiet
footer rather than omitted, since they're useful context even though they aren't
edited here.

---

**Decision:** Main toolbar gets Undo/Redo icon buttons (new); the Merge button is
removed from the toolbar entirely; zoom controls stay where they already were
(`FormDiagram`'s widget-local top bar), not promoted to the main toolbar.
**Rationale:** Undo/redo previously existed only as keyboard shortcuts (Ctrl+Z /
Ctrl+Shift+Z) with no discoverable UI — that's a real gap for a primitive this
fundamental. Merge is span-specific, not document-global, and is already fully
covered by three other surfaces (Ctrl+J, the span right-click context menu, and
the metadata-panel action strip) — keeping it in the main toolbar was redundant
chrome that didn't belong at the document level. Zoom is inherently a property of
the form-diagram widget's timeline view, not the document, so it correctly stays
widget-local; promoting it to the main toolbar would misrepresent it as a
document-level setting and wouldn't generalize to other widgets with their own
zoom/view needs.

---

**Decision:** Selecting a span automatically expands the Inspector if it's
collapsed. The Inspector's deselect (X) button now both clears the selection and
collapses the panel, instead of leaving an empty, blank panel open.
**Rationale:** Restores prior behavior that had silently regressed — clicking a
span is supposed to surface its details without a separate manual expand step.
For the X button: a panel with nothing selected and nothing to show has no reason
to stay open: the prior behavior (deselect only) left a blank, purposeless panel
on screen, which is a clear UX defect under any standard "don't show empty state
chrome the user didn't ask for" heuristic. No global setting gates either
behavior — both are unconditional defaults.

---

**Investigation note:** A recurring dev-console warning (`Cannot update a
component (YouTubePlayer) while rendering a different component (FormLayers)`,
confirmed pre-existing and unrelated to this session's changes via a git
stash/pop A-B test) was investigated but not fixed. No synchronous
render-phase `setState` call was found anywhere in `FormLayers.tsx`,
`FormDiagram.tsx`, or `useYouTubePlayer.ts` — every store-setter call in the
YouTube player integration runs inside a `useEffect`, an async `.then()`, an
IFrame API callback (`postMessage`-driven, genuinely async), or a `rAF` loop.
The warning also did not reproduce across several fresh attempts with
`console.error` directly hooked. Most likely cause: `StrictMode` (enabled in
`src/main.tsx`) double-invoking renders/effects around the YouTube IFrame API's
async, imperative callback integration — a known class of dev-only false
positive for third-party API integrations, not expected in production builds.
Left as a known, non-blocking dev-mode artifact rather than chased further
without a reliable repro.

---

## Source Linking (2026-07-02)

*Session 2026-07-02. Outputs: `src/components/LinkSourceDialog.tsx` (new),
`src/components/PlayerDock.tsx` (new, replaces `YouTubePlayer.tsx`),
`src/hooks/useAudioPlayer.ts` (new), `src/hooks/useYouTubePlayer.ts`,
`src/lib/youtube.ts`, `src/components/DocumentSettingsDialog.tsx`,
`src/App.tsx`, `src/store/uiStore.ts`. This closes the MVP hard blocker: a
first-time user previously had no UI path to connect a video or audio source
without hand-editing the `.strata` JSON.*

---

**Decision:** Source linking lives in a reusable `SourceLinkForm`, hosted in two
places: a standalone `LinkSourceDialog` opened from the transport bar (a
prominent "Link video or audio…" button when the document has no playable
source; a compact link icon for swap once linked), and embedded as an editable
"Source" section inside `DocumentSettingsDialog`. The "New" action now creates
the blank document AND immediately opens the settings dialog in a "New
analysis" framing (same fields, setup copy) so naming the track and linking
media happen in one step.
**Rationale:** The transport bar is where the player lives — the natural place
to notice and fix a missing source. The settings dialog is the natural place to
audit and change document-level facts. One form, two hosts avoids divergence.
The new-analysis modal exists because dropping a first-time user into a dead
editor with a disabled transport was the discoverability failure at the heart
of the MVP gap (per Devin's direction this session).

---

**Decision:** YouTube linking is paste-to-detect — one input accepts any
YouTube URL shape (watch, shorts, embed, live, youtu.be, music/m subdomains,
protocol-less) or a bare 11-character video ID, validated live
(`parseYouTubeInput` in `lib/youtube.ts`, unit-tested). The stored URL is
normalized to the canonical `https://www.youtube.com/watch?v=<id>` form. No
explicit source-type selector is needed for detection; the YouTube/Audio choice
is a two-option segmented control, not a type dropdown.
**Rationale:** Analysts paste whatever share link they have. Making them
identify the URL shape is machine work. Canonical normalization keeps `.strata`
files consistent and diff-friendly regardless of what was pasted. Video IDs are
validated to the 11-char `[A-Za-z0-9_-]` shape so a malformed paste fails
visibly at link time, not silently at playback time.

---

**Decision:** Local audio file sources ship now (v1), not deferred. A second
playback engine (`useAudioPlayer`, HTML5 audio) mirrors the YouTube engine's
command surface (`play/pause/seek/setRate`); `PlayerDock` (replacing
`YouTubePlayer.tsx`) selects the engine from `doc.source.type` and is otherwise
source-agnostic, including engine-level keyboard shortcuts (K/J/L/Home) which
moved up from the YouTube hook to the dock. The picked `File` lives in the UI
store (runtime-only); the document stores only `source.filename` per schema.
Opening a `.strata` with a local source shows a "Locate {filename}…" transport
affordance to re-pick the file (browsers cannot reopen paths); the stored
filename follows whatever file the analyst explicitly picks.
**Rationale:** Devin's scope call this session — YouTube-only would have left
the second half of the source story (already in the schema as
`type: "local"`) unusable. The two-engine/one-command-surface architecture is
the same render/edit separation discipline as the widget contract: the
transport doesn't know what's playing.

---

**Decision:** Duration adoption: when media metadata reports a duration and
`doc.duration === 0` (a fresh analysis), the media's duration (in recording
time, offset-corrected) is adopted into the document, outside undo history
(zundo `pause()`/`resume()`). Swapping the source on a document whose duration
is already set never touches it.
**Rationale:** The timeline is driven by `doc.duration`; before this, a new
document had duration 0 and a permanently dead timeline — nothing ever wrote
the player's duration back to the document. Adoption is a system act, not an
analyst edit, so it doesn't belong on the undo stack. On swap, span timestamps
are recording-time truth and the recording's duration is a property of the
recording, not of whichever video currently represents it.

---

**Decision:** `sourceOffset` is now actually applied, at the engine boundary:
`seek(recording_time)` → player seeks to `recording_time + offset`; the
time-poll loop and duration reports subtract the offset on the way out. All
times crossing either engine's API are recording time; span data and the UI
store never see player time.
**Rationale:** Bug fix — the offset was editable in document settings but
applied nowhere, so editing it did nothing (found during this session's survey;
the schema comment `player_time = recording_time + sourceOffset` was the
documented intent all along). Converting at the engine boundary means exactly
two call sites per engine instead of offset-awareness spread through every
consumer.

---

**Decision:** Offset reset rule: relinking the SAME media (same video ID or
same filename) keeps the current `sourceOffset`; linking different media resets
it to 0. Unlink resets the source to the empty shape
(`{ type: "youtube", url: "", sourceOffset: 0 }`, matching
`createEmptyDocument`).
**Rationale:** The offset is a property of a specific source (existing
decision). Pasting a differently-shaped URL for the same video is a no-op on
the media, so the calibrated offset survives; a different video/file has its
own alignment and inheriting a stale offset would silently mis-seek every span.

---

**Decision (bug fixes surfaced by this feature):** (1) The YouTube player is
destroyed when the video is unlinked — previously the `YT.Player` instance
survived its container's unmount, so a re-link would have cued into a dead
iframe (unreachable before source linking existed; live the moment swap/unlink
shipped). (2) The J/K/L/Home shortcut handler now ignores modifier-key
combinations — previously Ctrl+J triggered both merge AND a 10-second
seek-back, since the player hook's handler never checked modifiers.
**Rationale:** Both found during the session survey; both in the blast radius
of this feature. Fixed at the source rather than worked around.

---

## Improvement Backlog Batch 1 (2026-07-03)

*Decisions made shipping improvement-backlog.md items #1, #2, #17.*

---

**Decision:** Video panel modal curtain — whenever a modal dialog is open
(document settings / new-analysis setup, link-source, the unsaved-changes
discard confirm, or the crash-recovery prompt) and a YouTube source is linked,
`PlayerDock` renders an opaque `bg-card` div over its video panel for the
duration.
**Rationale:** A linked YouTube iframe renders in its own GPU compositing
layer in most browsers, and that layer ignores a `Dialog` overlay's
`bg-black/50` dimming — the video visibly punches through on top of the
overlay instead of sitting behind it like the rest of the app, which reads as
broken and is distracting mid-setup. The iframe can't be unmounted to fix this
(it would kill the live `YT.Player` instance), so the fix covers it with a
normal DOM element local to the same stacking context as the iframe's
container — that curtain isn't subject to the compositing quirk, so it
reliably paints on top. Each dialog's open/closed boolean lives in `uiStore`
(`documentSettingsOpen`, `linkSourceOpen`, `unsavedGuardOpen`,
`recoveryModalOpen`) rather than as component-local state, specifically so
`PlayerDock` — which has no other reason to know about any of these dialogs —
can subscribe and react. Any future modal that can coexist with a linked video
should register itself the same way. Originally flagged in the backlog as
minor polish ("video appears behind the New modal"); investigation found it
was a real rendering bug, not a framing/copy issue.

---

**Decision:** New / Open / Demo route through a `guardDiscard` wrapper that
checks `isDirty` before running. When dirty, the action and a short label are
held in state and only executed if the analyst confirms an `AlertDialog`
("Discard unsaved changes?"). Clean documents — including the empty-state
case, where `isDirty` is always `false` — run immediately with no dialog.
**Rationale:** A single misclick previously discarded unsaved work with no
confirmation; the 30s localStorage crash-recovery autosave softens the cost
but doesn't prevent the surprise. Closes improvement-backlog #2.

---

**Decision:** The spacebar context indicator ("Space: boundary" while
playing, "Space: play" while paused) is shown in the transport bar whenever
the player is ready, per the Phase 0.4 §8 spec. The play/pause button also
shows the spinner (previously buffering-only) while `playerStatus === 'loading'`,
so a loading source reads as active rather than merely disabled, and the
playback-error indicator is now a proper icon+text chip instead of plain text.
**Rationale:** Closes improvement-backlog #1 and the remaining #17 items not
covered by the modal-curtain fix above.

---

## Improvement Backlog Batch 2 (2026-07-03)

*Decisions made shipping improvement-backlog.md items #3, #7, #8, #12, #14, #16.*

---

**Decision:** Inline span label editing (double-click on span body) and the
duplicate-span action are dropped from scope — not deferred, dropped.
**Rationale:** Devin's call. Inline editing: analysts are guided to the
metadata panel instead of a second edit surface. Duplicate: no concrete use
case has emerged to justify the design cost. Both should be removed from
`_private/form-diagram-ux-spec.md` (§6, §7) on the next spec-maintenance pass.

---

**Decision:** The active-layer indicator gets a full-row background tint
(`hsl(var(--primary) / 0.07)`) in addition to the existing 2.5px left accent
bar, in both the expanded header and the collapsed rail.
**Rationale:** Phase 0.4 §2 called the active-layer indicator "load-bearing,
not decorative" and specified "left accent bar, background tint, or similar"
— only the bar half of that was ever built. A 2.5px edge bar reads as
decorative in peripheral vision during fast spacebar-driven annotation; a
full-row tint is what actually answers "which layer am I about to place a
boundary in?" without requiring focused attention on the header column.

---

**Decision:** The zoom-control toggle button (bottom-right of the widget top
bar) is labeled with the state a click would switch TO, not the current
state: "100%" when the timeline is already at the fit-to-window zoom, "Fit"
otherwise. Fit-on-load remains the default (confirmed, unchanged).
**Rationale:** The button previously always read "Fit" regardless of state,
so clicking it while already fit was a no-op with no indication why. Standard
toggle-button convention (mute/unmute, play/pause) is to label the target
state, not the current one.

---

**Decision:** A quiet centered hint ("More analytical layers will stack here
as they're added") fills the leftover vertical space above the bottom-anchored
form-diagram widget, implemented as a `flex-1` sibling so it naturally
vanishes once a tall layer stack claims that room.
**Rationale:** With only one widget built, the ~60% of blank canvas above the
bounded widget read as unfinished rather than intentional. The hint is
disposable by construction — no visibility logic to maintain as more widgets
ship; it simply stops rendering when there's no space left for it to occupy.

---

**Decision:** Fixed a lane-bound geometry bug in `layoutLayerLabels`
(`lib/formShape.ts`) — a span's above-label lane is now floored to the span's
own physical footprint on each side, never narrower, regardless of how narrow
an adjacent neighbor is.
**Rationale:** The lane formula bounded each side by the midpoint to a
neighbor's *center*. When a neighbor span was abnormally narrow relative to
its siblings (e.g. a short "Break" span sitting between normal-width phrase
spans), that midpoint fell *inside* the surviving span's own boundary —
stealing lane space from a label that was never at risk of colliding with
anything (the narrow neighbor's own label was already guaranteed not to reach
that far, being too long to fit its own narrower span). Confirmed and fixed by
clamping: `leftBound = min(midpointBound, ownLeftEdge)`,
`rightBound = max(midpointBound, ownRightEdge)` — the midpoint can still
*grant* extra room when a neighbor is wider (that borrowing behavior, the
whole point of the neighbor-aware pass, is unchanged); it can no longer *take*
room away. Verified against the "Alive" fixture's Phrases layer, where two
single-character labels ("D", "E") were being silently suppressed next to the
narrow "Break" span — both now render correctly.

---

**Decision:** Above-shape labels are never algorithmically ellipsis-truncated.
Resolution order is: full `label` if it fits the lane → whole `shortLabel` if
it fits (a new optional `Span` field, analyst-authored, never itself
abbreviated further) → a small marker dot indicating a label exists but has no
room. `truncateToWidth`'s `MIN_STUB_WIDTH_PX` floor (added earlier this
session) is retained for the separate inside-shape truncation path only.
**Rationale:** Supersedes the initial improvement-backlog #12 approach (a
pixel-width floor on algorithmic truncation). That floor eliminated junk stubs
("Dr…", "Ver…") but couldn't fix the deeper problem: in a dense layer with
mixed label lengths, some spans show a letter and others show nothing, and the
pattern reads as arbitrary/broken regardless of where the truncation floor
sits — because it *is* arbitrary, being a function of neighbor geometry the
analyst has no control over. Handing abbreviation to the analyst (`shortLabel`)
turns an algorithmic guess into a deliberate authorial choice, which is more
consistent with how `label`/`type`/`slug` are already three deliberately
separate, analyst-controlled fields. The marker dot (rather than a silent gap)
signals "there's a label here, it just doesn't fit" instead of looking like a
rendering bug — chosen over a document-wide "whole labels only, nothing else"
policy because it preserves per-span nuance (a genuinely unlabeled span and a
label-that-doesn't-fit span now look different, which is real information).
`Span.shortLabel` participates in merge resolution the same way `annotation`
does: lone value wins, competing non-null values conflict.

---

**Decision:** The hidden-label marker dot's horizontal position is always the
span's base-justified position (`labelJust`, the layer's configured
justification before edge correction) — never the edge-re-anchored
justification (`effLabelJust`) used for actual label/shortLabel text.
**Rationale:** Bug found by Devin immediately after #12 shipped: edge
re-anchoring exists to keep long TEXT from overhanging past the first/last
span's track boundary, by flipping a centered label to left/right
justification near the edges. A 1.5px dot never overhangs regardless of
justification, so inheriting that correction just shifted it off-center for
no reason — it was reusing the text's computed x position wholesale instead
of computing its own.

---

## Point Markers — Implementation (2026-07-03)

*Build-plan 3.2. Backlog item #5. First widget-independent, document-level
timeline feature to ship — no layer/active-layer dependency, unlike spans.*

---

**Decision:** Point markers live in a dedicated **marker lane** — a distinct
14px strip on the shared ruler, directly below the time-tick row and above the
horizontal scrollbar. Clicking empty space in the lane places a marker at that
time; clicking an existing marker selects it instead of placing a new one.
**Rationale:** This answers the open design question from `docs/vision.md` §10
("which zone on the timeline triggers placement, vs. span boundary
placement?"). Point markers are document-level (not per-layer), so they can't
live in the form-diagram widget's per-layer rows — they need their own
always-visible zone on the shared ruler, parallel to how span boundary ticks
render in the ruler's tick row. A dedicated lane makes the distinction between
"placing a marker" and "placing a span boundary" spatially unambiguous: the
marker lane is a strip the analyst clicks directly; span boundaries are placed
via Spacebar, never by clicking the ruler.

---

**Decision:** `M` places a point marker at the current playhead, mirroring how
`Spacebar` places a span boundary. A transport-bar button ("Place a point
marker at the playhead") provides the same action for discoverability and
mobile/no-keyboard paths.
**Rationale:** Consistent with the existing capture-gesture model (Spacebar for
spans, `K`/`J`/`L`/`Home` for transport). Unlike Spacebar, `M` needs no active
layer — point markers are document-level, so the gesture works regardless of
which (or whether any) layer is active. The transport button exists for the
same reason the spacebar-context indicator and merge toolbar button exist:
keyboard-only affordances undercut discoverability and mobile use.

---

**Decision:** A newly placed marker is immediately selected, opening the
Inspector to its fields — same pattern as clicking a span.
**Rationale:** The placement gesture (click lane, or `M`) is a capture
action during active listening; the analyst's very next likely action is to
name or type the marker they just heard. Selecting immediately removes a step.

---

**Decision:** Point marker selection and span selection are **mutually
exclusive** — selecting one clears the other. The Inspector shows exactly one
contextual panel at a time (`Span` / `N spans` / `Marker`), never both.
**Rationale:** The Inspector's chrome (title, deselect button) assumes a
single selection concept. Two independent selections with no combined UI would
either require the Inspector to arbitrarily pick one to display (confusing —
which one?) or grow a tabbed/split interface disproportionate to two selection
kinds that are never edited together. Mutual exclusivity keeps the existing
single-panel Inspector correct with no new chrome.

---

**Decision:** The point marker Inspector panel ships the full build-plan 3.2
field set (timestamp, label, type, notes, flagged, confidence) plus
`harmonicContext` — brought forward from its "v1 feature, no dedicated UI yet"
status rather than deferred to a later pass.
**Rationale:** `harmonicContext` was already a confirmed v1 schema field (see
the Phase 0.6 "v1 Feature Scope" decision above) with no open design question
attached — it's a single optional text input, identical in weight to any other
field already in the panel. Deferring it would have meant a second edit to the
same panel for no scoping reason.

---

**Decision:** The point marker `type` field reuses the same minimal picker
pattern as the span `type` field: a plain `<select>` reading
`document.vocabulary.pointMarkerTypes`, with an escape hatch that preserves
and displays a `type` value not present in the current vocabulary list.
**Rationale:** Full vocabulary UI (tradition grouping, "Add custom type",
Letter… generator, pack import — backlog #6) is explicitly staged as its own,
larger task. `pointMarkerTypes` ships empty by default in v1 (same as
`spanTypes`), so today this picker mainly preserves whatever `type` value is
already on a loaded document. Building the full picker now would mean solving
#6 as a side effect of #5; reusing the existing span-type pattern keeps the
two tasks decoupled and gives point markers the same forward-compatible
escape hatch spans already have.

---

**Decision:** Marker visual treatment: a small rotated-square (diamond) glyph
in the marker lane — accent color by default, destructive/red when
`flagged: true`, with an accent ring when selected. No distinct glyph per
marker `type` in this pass.
**Rationale:** Flagged status ("come back to this") is the one binary,
at-a-glance-useful distinction available today without vocabulary-driven
iconography — most markers will have no `type` set until #6 ships a real
picker. Per-type glyphs are better designed once the vocabulary system (and
its icon/tradition metadata, if any) exists; adding ad hoc icons now would
need reworking once #6 lands.

---

## Point Markers — Redesign (2026-07-04)

*Revises "Point Markers — Implementation (2026-07-03)" the session after
Devin's first look at the shipped feature (screenshot comparison against a
BriFormer analysis graphic). Three things changed: marker placement UX, the
harmonic-context/key-area data model, and discoverability. Reached
collaboratively — see the session's design debate before any of this was
built. Schema grew substantially as a result.*

---

**Decision:** The marker lane moves to sit **above** the ruler's time-tick
row (still part of the ruler bar), not below it.
**Rationale:** Devin's direct correction on first look. "Above the timeline"
in the BriFormer reference reads as above the numeric ruler; the original
placement (below ticks, above the scrollbar) buried markers beneath the part
of the ruler analysts actually orient by.

---

**Decision (reverses part of the "v1 Scope" harmonicContext decision,
`docs/decisions.md` Phase 0.6):** `PointMarker.harmonicContext` is no longer
forced into the `{harmonicContext}:{typeAbbreviation}` concatenated display
string. It renders as its own free-standing text near the marker, independent
of `type`.
**Rationale:** The forced concatenation was the actual bug behind Devin's
"harmonic context is a complete miss" feedback — it assumed harmonic context
only ever accompanies a cadence type, and baked in one specific string
format. In practice an analyst may want a cadence type alone, a cadence type
plus context, or free-standing key/harmony text with no cadence type at all.
Decoupling the fields and their display serves all three without forcing a
format.

---

**Decision:** Introduce a document-level `homeKey: { tonic: string; mode:
string | null } | null`. `tonic` is free text (spelling is the analyst's
call); `mode` is a `VocabTerm` id resolved against a **new third vocabulary
tier**, `vocabulary.modes`, plus a built-in starter list shipped in code
(Major, Minor, Dorian, Phrygian, Lydian, Mixolydian, Locrian, Ionian,
Aeolian).
**Rationale:** Devin's ask was specifically for the *relationship* to the
home key (e.g. "vi") to be corpus-queryable, not necessarily the absolute key
name — but interpreting a Roman numeral at all requires knowing the tonic
and mode it's relative to, so `homeKey` has to exist. Reusing the vocabulary
mechanism already built for `spanTypes`/`pointMarkerTypes` — rather than a
hardcoded mode enum — is what makes this open-ended enough for Renaissance
modal scholarship (Dorian, Phrygian, ...) and the 8-mode/12-mode systems
Devin named, without hardcoding an exhaustive taxonomy the schema can't
anticipate. Same extensibility argument that justified project-level custom
span/point-marker types in the first place.

---

**Decision:** The mode picker leads with two large buttons, **Major** and
**Minor**, plus a quiet "More modes…" link that expands to the full list
(built-ins + `vocabulary.modes`, with the same preserve-unknown-value escape
hatch as the span/marker type pickers). Auto-expands if the current mode is
already something else.
**Rationale:** Devin's estimate — 90%+ of analyses will be major/minor —
argues for a one-click default path, with the long tail reachable but not
in the way. Mirrors the existing `Segmented` control pattern already used for
`context`/`confidence` elsewhere in the app.

---

**Decision:** `Span.keyArea: string | null` — free text, conventionally a
Roman numeral relative to `homeKey` (e.g. `vi`, `V/V`), corpus-queryable
independently of `label`/`type`/`annotation`.
**Rationale:** The BriFormer reference image Devin pointed to shows key text
("A major (I)", "F♯ minor (iii)") spanning an *entire formal section*, not
attached to a single instant — that's structurally a span-level property, not
a point marker. Putting it on `Span` (rather than trying to force it through
`PointMarker.harmonicContext`, the original — wrong — implementation) fixes
the root modeling error, not just the display bug. Follows the project's
established pattern of splitting queryable data from display text (label vs.
type vs. slug) rather than overloading an existing field.

---

**Decision:** `Layer.spanShape?: 'bracket' | 'bar'` — a per-layer rendering
style, not a new `LayerType`/widget. `'bar'` draws a thin flat rect (10px,
vs. 28px for brackets) instead of a bracket/arc shape; no caps, no tails.
Buried in the Layer Settings popover (not offered when first creating a
layer). The underlying data, and every existing interaction (spacebar
placement, boundary drag, merge, undo), is identical either way.
**Rationale:** Devin's proposal — key areas as "a separate kind of layer...
but a layer among the other span layers" — is still exactly `FormDiagramData`
/ `Span[]`; only the *rendering* differs. Modeling it as a whole second
widget type would have meant a second data payload, a second contract entry,
and duplicated interaction logic for no benefit, since the data underneath is
unchanged. A rendering-style flag on the existing layer type is the correct
level of abstraction, and reuses the layer's *existing* `visibility` toggle
for show/hide — no new visibility field needed (an earlier draft of this
plan proposed a `keyAreaVisible` `LayerRenderingConfig` field; superseded by
this, since a bar layer's visibility is already exactly `Layer.visibility`).
Bar height is a rendering choice only — "thinner shape," per Devin's
clarification, not a smaller layer-panel row *slot* (the header row height
still matches the body row height 1:1 for alignment; both simply consume
less space when the layer is bar-styled).

---

**Decision:** `stackHeight`/`shapeTopY` (formShape.ts) take the actual
`Layer[]` array and sum each layer's own `layerPitch` (bracket = 28+3px, bar
= 10+3px), rather than a layer count × one uniform pitch constant.
`layerIndexAtY` replaces the old fixed-pitch division for hit-testing which
layer row a y-coordinate falls in (box-drag start, boundary handle sizing).
**Rationale:** Necessary consequence of allowing per-layer variable height —
`LAYER_PITCH` as a single constant no longer describes every row. Header rows
(`SortableLayerHeaderRow`) now size from the same `layerPitch(layer)` call so
the header column and the canvas column stay row-aligned regardless of which
layers are bar-styled.

---

**Decision:** `PointMarker.kind?: 'cadence' | 'key-change' | 'tempo-change' |
'flag' | 'other'` — a soft UI preset. Picks which of [`type`,
`harmonicContext`, `flagged`, `confidence`] the Inspector panel leads with;
everything not led-with is still reachable under a "more fields" expander.
Never restricts what a marker can actually store.
**Rationale:** Devin proposed a "dropdown with options like key area,
cadence, flag/note" specifically so a marker could still "carry multiple
pieces of information if needed" — i.e. he explicitly did not want a hard
per-kind schema restriction. A soft preset satisfies both the tighter-UI want
and the multi-purpose-marker want simultaneously. `kind` is deliberately
independent of `type` (the vocabulary term) rather than derived from it,
since the vocabulary system has no tradition/grouping metadata yet (#6) to
derive a reliable mapping from — keeping `kind` a separate field decouples
this from that unbuilt system. `key-change` is a marker kind (an instant —
"the modulation happens here") distinct from `Span.keyArea` (a duration —
"this section is in vi"); both are useful and answer different questions.
`tempo-change` was added to the initially-proposed minimal set (cadence/
flag/other) at Devin's request, useful for pop-EDM tempo-shift analysis.

---

**Decision:** Placing a marker (lane click or `M` key) snaps to the nearest
existing span boundary or point marker within a small screen-pixel threshold
(`snapTime`, `lib/timeline.ts`, default 6px). Existing markers can also be
**dragged** along the lane to a new time, snapping the same way during the
drag. A pointerdown that doesn't move past a threshold is treated as a
click-to-select, not a drag.
**Rationale:** Devin's ask — placement should "allow for snapping to
timepoints already existing" — plus his choice (offered as an explicit
either/or) of doing *both* snap-on-placement and drag-to-reposition rather
than just one. Drag-to-reposition didn't exist before this session (markers
could only be moved via the numeric Timestamp field); it's new scope this
decision adds, not a fix to prior behavior.

---

**Decision:** `StrataDocument.showCadenceCaptions?: boolean` (omit/absent =
`true`) — a single document-wide switch for whether cadence-related marker
detail renders on the diagram, set in Document Settings.
**Rationale:** Devin: "whether or not to surface that information visibly
should be a choice too" — recording data and displaying it on the diagram
are separate decisions. Document-level rather than per-layer because point
markers are already a document-level concept (not owned by any layer) — see
the original point-marker schema decision. There is no per-layer surface a
marker-display toggle could sensibly live on.

---

## UI Copy Pass & Point Marker Vocabulary (2026-07-24)

*Two threads that turned out to be one. The copy audit (backlog #23) reached
the point-marker panel and found that its worst copy was describing a feature
that was never fully built — which is why the wording was unfixable in place.*

---

**Decision:** Six house rules govern user-facing copy.
1. Never explain the schema or the UI's own mechanics.
2. Examples belong in the placeholder.
3. Non-obvious domain facts and reassurance belong in a tooltip.
4. Inline helper text survives only when it carries an instruction that
   prevents an error.
5. One concept, one string.
6. Write sentences, not dash-spliced fragments ("X — Y").

**Rationale:** Devin's framing was "written like a technical writer would
write (not an AI)." The diagnosable pattern behind the verbose strings was
that they carried *rationale from this document* rather than *instructions for
the task* — e.g. "Point markers are document-level, not per-layer, so this is
a single switch for the whole file" on a toggle. Naming the pattern made most
of the audit mechanical rather than sixty separate debates. Rule 6 is Devin's
addition, and it invalidated several of the first-pass rewrites: the
appositive-dash splice is itself a strong AI tell.

---

**Decision:** `Field` (label + control + helper row) is one shared component
at `src/components/Field.tsx`, with an optional `tooltip` rendering an info
affordance beside the label. `inputClass` moves with it.

**Rationale:** It had been copy-pasted identically into `MetadataPanel`,
`PointMarkerPanel`, and `DocumentSettingsDialog` — the last of which carried
the comment "local copies of MetadataPanel's — small, not worth sharing." The
copies then drifted: `Span.keyArea` had three different helper strings in one
file. Rule 5 is unenforceable while the component that renders helper text
exists in triplicate. Tooltip support also had to be written once rather than
three times.

---

**Decision:** Tooltips are hover/focus only and may never be the sole route to
information needed to complete a task.

**Rationale:** Radix deliberately does not open tooltips on touch, and mobile
is on the roadmap (backlog #20). The trap in a verbosity pass is converting a
verbosity problem into a hidden-verbosity problem — the same prose, now behind
a hover. Most audited strings should be deleted, not relocated.

---

**Decision:** A built-in point marker type vocabulary ships in code
(`src/lib/pointMarkerTypes.ts`), mirroring `lib/modes.ts`: seven cadences
(PAC, IAC, HC, DC, EC, Phrygian half, Plagal), the three Hepokoski/Darcy
terms, and four general events. `label` is the form written on a diagram
("PAC"); `description` is the full name, and the picker composes "Perfect
authentic cadence (PAC)".

**Rationale:** Devin: "Cadence needs work — there are a bunch of different
cadences." The `kind: 'cadence'` preset existed with no cadence types behind
it, because no built-in point-marker vocabulary shipped anywhere and the
fixtures' `pointMarkerTypes` were empty. The full tradition-grouped picker
with custom types and pack import is still backlog #6; shipping the starter
set in code follows the precedent already set for modes and unblocks the
workflow without building #6. Grouping lives in the built-in list rather than
on `VocabTerm`, so the schema does not have to anticipate #6's final shape.
Phrygian and Plagal are additions to the Phase 0.6 starter set, from Devin.
The `flag` type ("!") from that set was dropped: `PointMarker.flagged` is
already a boolean field, so a `flag` *type* duplicates it.

---

**Decision (refines the 2026-07-04 harmonicContext reversal):** The
conventional `{key}:{type}` notation is restored, but **conditionally** — both
present renders `V:PAC`, a type alone renders `PAC`, a key alone renders `V`,
neither renders nothing. `formatMarkerCaption` (`lib/pointMarkerTypes.ts`) is
the only place the two are joined.

**Rationale:** Devin, revisiting his own "harmonic context is a complete miss"
feedback: "I was thinking V:PAC — like it is a PAC in the dominant key, but
it's written that way and not below it." Both earlier positions were half
right. The 07-04 fix correctly identified that the *unconditional* format was
the bug — it assumed a cadence type always accompanies a key — but it
over-corrected by removing the notation entirely, when the notation is simply
how theorists write it. Storing two queryable fields and rendering the
conventional string is the project's established split (label vs. type vs.
slug) applied to this case.

---

**Decision:** The UI label for `PointMarker.harmonicContext` is **"In key"**.
The schema field name is unchanged.

**Rationale:** Devin: "I'm not sure what I meant by 'harmonic context'." If
the author of the field cannot recall its meaning, the label has failed. What
it holds is the key an event lands in, as a Roman numeral relative to
`homeKey`. Renaming the schema field would break existing `.strata` files for
a cosmetic gain; the divergence is logged for a future migration.

---

**Decision:** Accidentals are transliterated to Unicode on input in the
Roman-numeral and tonic fields (`Span.keyArea`, `PointMarker.harmonicContext`,
`homeKey.tonic`): `bVI` becomes `♭VI`, `F#` becomes `F♯`. The **canonical
Unicode form is what gets stored.**

**Rationale:** Devin: "there's probably something that needs to be done about
making 'bVI' into '♭VI'." Storing one canonical form means a corpus query
never has to match two spellings of the same analytical claim, which is the
whole point of these fields being separate from free text. Accepting ASCII on
input keeps typing fast. The cost is marginally less typeable raw JSON, which
is the right trade for a format whose purpose is queryability. Deliberately
scoped to fields whose contents are known to be note names or Roman numerals —
it must never run over free text, where `b` is a letter. A symbol palette for
free-text fields is tracked separately (backlog #27).

---

**Decision:** Point markers move out of the timeline ruler and into the form
diagram as a bottom-anchored annotation band. This reverses the 2026-07-04
decision that placed the marker lane above the ruler's tick row.

**Rationale:** Devin asked for it on visual grounds ("I wanted it to be part
of the form diagram"), but the deciding argument is architectural: the ruler
is editor chrome, and `_private/open-questions.md` already requires that
export serialize the render path only. Markers in the ruler therefore sit
outside the export boundary and could never appear in an exported graphic —
while the whole point of a `V:PAC` caption is that it is part of the figure.
The 07-04 placement was not wrong for the reasons it was decided; the export
requirement simply outranks them. Implementation tracked as backlog #25.

---

**Decision:** Label *placement* is the application's job; label *content* is
the analyst's. No manual placement controls in v1.

**Rationale:** BriFormer offers a 3x3 grid of text boxes per marker plus
cardinal nudge arrows; Devin: "I freaking hate this setup... a pain in the
butt to actually work with." That grid exists because BriFormer has no layout
engine and outsources layout to the human — in the Mendelssohn reference, one
label ("marked diversion") is manually split across two cells purely to dodge
a neighbouring bracket. Strata already runs a neighbour-aware layout pass
(`layoutLayerLabels`), so importing that workaround would mean adopting a
manual solution to a solved problem. The precedent is `shortLabel`
(2026-07-03): when a label would not fit, the escape hatch was different
*content*, never analyst-supplied coordinates. Manual nudging returns in copy
mode (v2), where presentation is the explicit purpose.

---

**Fix:** Clicking an existing point marker created a duplicate at the same
timestamp. `beginMarkerDrag` called `stopPropagation()` on `pointerdown`,
which does not stop the subsequent `click` from reaching the lane's
place-marker handler, so selecting a marker also placed one. The lane now
defers to a pointerdown that landed on a marker.

**Rationale:** Recorded because the failure was invisible in the obvious way —
placement snaps to nearby markers, so the duplicate landed exactly on top of
the original, and the only symptom was an unexplained dirty-document flag.

---

## Marker Band, Absent Events, and the Diagram Control Bar (2026-07-24, cont.)

---

**Decision:** The marker band reserves no vertical space when a document has
no point markers.

**Rationale:** An empty band was originally kept as a click target for placing
a first marker. Devin's call: the space is better spent on a control bar, and
placement is still reachable from the `M` key and the transport button, so
nothing becomes unreachable. Exactly 24px is reclaimed (top gap + one row +
bottom gap).

---

**Decision:** `PointMarker.absent` gets a UI control, leading the panel on
`kind: 'cadence'`. Its caption renders struck through.

**Rationale:** The field has been in the schema since Phase 0.1 with no UI, on
the reasoning that surfacing it risked premature design. The BriFormer
Mendelssohn reference resolved that: a struck-through `CAD` is the conventional
notation for a cadence that was promised and evaded, so both the control and
its rendering have an established form to follow. It leads on a cadence because
the evaded cadence is the case the field exists for — an expected cadence that
does not arrive is the analytical claim, not a missing record. This also keeps
the strike **semantic** rather than a formatting toggle, so "how many evaded
cadences" stays a query rather than a search for styling (see the
per-label-typography split in open-questions.md).

---

**Decision:** A thin `DiagramControlBar` runs along the bottom of the form
diagram widget, carrying Boundary, Marker, and Merge, each labelled with its
keyboard shortcut and disabled when unavailable.

**Rationale:** Devin asked for "some kind of thin control bar to have the
shortcuts on" in the space the empty band gave up. It also closes a gap the
Phase 0.5 merge decisions had already specified but which was never built —
"a persistent toolbar button is always visible; its disabled/enabled state
communicates merge eligibility at a glance." Until now Ctrl+J, the context
menu, and the metadata panel were the only routes to merge, and none of them
answers "can I merge right now?" at a glance. The disabled state carries the
eligibility reason as its tooltip.

---

**Decision:** Spacebar's shortcut chip lives on the control bar's Boundary
button and is **live** — it appears only while playback is running. The
persistent `Space: boundary / Space: play` indicator is removed from the
transport bar.

**Rationale:** Space is context-dependent: it places a boundary while playing
*Superseded 2026-10-01:* the Boundary chip always reads B, and Space is labelled beside Play.
and starts playback while paused (Phase 0.4 §8). An earlier draft of this
decision excluded Space from the bar entirely, on the grounds that a fixed
label would be wrong half the time and the transport already carried a live
indicator. Devin's correction: that indicator sitting in the player chrome is
itself the problem the control bar is meant to solve. A live chip resolves both
concerns — it is never wrong, because it is present exactly when Space does
that job, and the shortcut now reads next to the operation it performs instead
of in the transport. Phase 0.4 §8's requirement that the current meaning of
Space always be visible is still satisfied, just in a better location.

---

**Decision:** The point-marker button is removed from the transport bar. Marker
placement is offered by the control bar and the `M` key only.

**Rationale:** The same consolidation, spotted by Devin immediately after the
Space one. Now that markers render inside the form diagram rather than in the
ruler, the controls that create them belong to the diagram too — a transport
button for a diagram operation was a leftover from when the marker lane lived
in the player chrome's neighbourhood. The `M` handler itself stays in
`PlayerDock` (it is a global shortcut and needs no active layer); only the
button moved.

The general principle these two share, worth applying to anything added later:
**a control belongs to the surface that owns the thing it acts on.** The
transport owns playback; the diagram owns spans, markers, and their structure.

---

**Fix:** Clicking a marker in the band cleared the span selection instead of
selecting the marker. The marker's `<g>` stopped `pointerdown`, but the `click`
still bubbled to the canvas container's clear-selection handler.

**Rationale:** Second instance of the same trap in one session (the first
produced duplicate markers in the ruler lane). The general rule for this
codebase: when a child element handles `pointerdown` and an ancestor handles
`click`, `stopPropagation` on the former does not protect against the latter —
both handlers need to agree, or the child must stop the click too.

---

**Fix:** A boxed cadence caption sat flush against the widget card's bottom
border and read as clipped. The band had a top gap but no bottom gap;
`BAND_BOTTOM_GAP` now gives it 5px of clearance.

---

## Elision Rendering & Boundary-First Shape Control (2026-07-25)

*Session 2026-07-25. Closes the standing "elision drawing needs work" instruction
(open-questions.md → "Faster bracket-shape assignment") and backlog #13. A
research pass on how elision is conventionally drawn preceded any code, per
Devin's standing instruction. Outputs: `src/lib/formShape.ts`,
`src/components/FormLayers.tsx`, `src/components/MetadataPanel.tsx`,
`src/test/formShape.test.ts`.*

---

**Decision:** An `elision` cap draws the *same* rounded corner as every other
cap, displaced **outward past the boundary** by `ELISION_EXTEND` (8px), so the
bracket physically overlaps its neighbour. This reverses the "lighter inner
overlap line" treatment from the Adjoin Rework.
**Rationale:** Devin's reference (BriFormer) does not introduce a new shape at an
elided boundary. It moves where the existing shape is drawn: *"there's a
difference in where the boundary is drawn. This is all from the same timepoint."*
The faint inner line read as decoration on an ordinary boundary rather than as an
overlap. Same shape vocabulary, displaced position, is both the smaller change
and the one that reads correctly.

---

**Decision:** The elision is **drawn, never stored**. The boundary remains a
single exact timepoint; `startTime`/`endTime` are untouched, and no span
overlaps another in the data.
**Rationale:** Devin's framing: the analyst still decides where the boundary is —
the question elision answers is whether it is a clean cut or whether the sections
meld. Elision is a claim *about* a boundary, not a duration. An earlier proposal
to give the overlap real duration (`spanA.endTime > spanB.startTime`) was
rejected on this basis. It would also have reopened the Phase 0.4 boundary-drag
hard-stop for no analytical gain. Exactly parallel to `ISLAND_INSET`: the render
decouples from pixel-exactness while the data stays exact.

---

**Decision:** Elision is **per-boundary, not reciprocal**. One span's elided cap
extends regardless of what its neighbour claims.
**Rationale:** Supersedes `_private/visual-design-spec.md` §4.2, which specified
"overlapping bracket drawn between reciprocal `elided` neighbors." Devin's own
analyses set elision on some layers and not others at the same timepoint, and
that difference down the stack is the point — a reciprocal gate would erase it.
It also matches the authoring model he described: one toggle on one side, nothing
else to change.

---

**Decision:** The extension is clamped to half the span's own width
(`ELISION_EXTEND_MAX_RATIO`), so it is a fixed 8px signal on any span wider than
~16px and scales down below that.
**Rationale:** Unclamped, a narrow span flings its tail clean past its neighbour
and lands somewhere meaningless (on the Alive fixture an 8.4px span reached 7px
beyond the neighbour's start). The extension is a signal, not a measurement, so a
fixed value is right in the normal case; the clamp only guards the degenerate one.

---

**Decision:** `startBoundaryType`/`endBoundaryType` become the **primary shape
control**. Choosing one clears any cap override on that side, so the drawing
follows the analytical claim. The per-side cap dropdowns move under an "Override
the drawing" disclosure.
**Rationale:** Realizes Devin's 2026-07-03 direction (backlog #13) to invert what
is surfaced first. The duplication he flagged — *"the start/end boundary toggles
and the start/end cap toggles are duplicative… I don't know what the purpose was
there?"* — was a residue, not a design: `boundaryType` drove rendering in Phase
0.4, the Adjoin Rework added caps *beside* it rather than replacing it, and the
panel then surfaced both as peers. The fields stay decoupled underneath, per the
Adjoin Rework, so "gradual but drawn square" remains expressible. Before this
change, setting a boundary type on a span with an explicit cap was a silent no-op.

---

**Reversed same session:** the "Override the drawing" disclosure is **out**; the
cap dropdowns stay in the open, above Stroke. Devin on seeing it: *"I really want
the options for the start/end cap to be what's surfaced."* The boundary→cap
driving is kept, which turns out to be the better arrangement anyway — picking a
boundary type visibly updates the cap dropdown, so the relationship between the
analytical claim and the drawing is legible instead of buried. Only the hiding
was wrong.

**Also noted:** the #13 note was misread. It reads "the drill-down (individual
Start/End boundary **+** Start/End cap dropdowns) is the primary UI" — Devin
counted *both* sets as the drill-down, and the thing he wanted surfaced first was
a **whole-bracket shape gallery** (rounded-both, angled pair, open-ended, applied
in one click). Promoting boundary type was not what he asked for. The gallery
remains unbuilt and is now its own backlog item.

---

**Decision:** `definite` is labelled **"Clean"** in the UI. The stored value is
unchanged.
**Rationale:** It is the word analysts reach for when asking whether a boundary
cuts or melds, and it stops the option list reading as a second Confidence
control. Follows the `harmonicContext` → "In key" precedent: the label serves the
analyst, the field name serves the schema, and the divergence is logged.

---

**Open — does `gradual` earn its keep?** Devin questioned whether the three-value
boundary vocabulary is analytically useful at all. Assessment: `elided` clearly
earns it (named concept with a literature, distinct visual consequence,
genuinely corpus-queryable). `definite` carries no information — it is the
documented default, the absence of a claim. `gradual` is the uncertain one: in
EDM a gradual transition usually *is* a span (a labelled Buildup), so marking the
boundary gradual can say the same thing twice. It earns its keep only where there
is no separate transitional section. Resolve empirically by annotating real
tracks, not by argument. Dropping it later is a one-line change to
`BOUNDARY_OPTS`.

---

## Trust and Format Integrity, Round 1 (2026-09-27)

*A whole-codebase evaluation found that the pure logic was sound and tested, but
that the interaction layer and the file-loading path, which the tests never
reached, carried bugs an analyst would hit in normal use. Each fix below was
reproduced in a browser first and verified there after.*

---

**Decision:** Spans within one layer never overlap. A layer is one reading of the
timeline, laid end to end; overlapping frameworks go on separate layers. This
retires the sub-row design in `widgets/form-diagram.md` §4.2, which was never built.
**Rationale:** Devin's call. Every gesture (spacebar, boundary drag, merge's
"consecutive" rule) already assumed a tiled layer, and the multi-layer model
already carries the "overlapping frameworks are valid" claim. The renderer drew a
within-layer overlap as two brackets on top of each other. The store now refuses
any write that would create one. The JSON Schema can't express the rule, so a file
that breaks it still opens, with a warning naming the layer, rather than being
refused or silently repaired.

---

**Decision:** Gaps within a layer are allowed, as the analyst's interpretive
choice. Placing a boundary inside a gap fills it with two spans, split at the
playhead.
**Rationale:** Devin: whether to leave gaps is the analyst's decision. Before this,
deleting a span left a hole that nothing could refill (spacebar in a gap did
nothing, and no gesture created a span from scratch). An empty layer is one gap
covering the whole track, so this is the rule the first spacebar press always
followed, generalized.

---

**Decision:** Numeric start/end entry keeps a layer tiled. If a neighbour touches
the edited edge, the shared boundary moves with it (as a drag would); if a gap
lies beyond it, the edge stops at the gap's far side.
**Rationale:** The old clamp only kept the span itself valid, so typing an earlier
start time could push a span over its neighbour — the one way the editor could
create a within-layer overlap.

---

**Decision:** A slug is unique across the document and stable once saved. Until
the document is saved, it follows its label. After a save it no longer changes on
rename, and the metadata panel offers an explicit "update slug to match the
label". Repeats get `-2`, `-3` in time order. Primes are spelled out (`A′` →
`a-prime`, `A″` → `a-double-prime`), matching the vocabulary's own ids.
**Rationale:** An embed names a span by slug, so the slug must not change under a
reference and must not be ambiguous. Before this it was regenerated on every label
keystroke (renaming "Drop" to "Drop 1" broke `focus="drop"`), two "Verse" spans
shared `verse`, a split copied its slug into the new half, and `A` and `A′` both
became `a`. A saved file is the only thing an embed can point at, which makes
"saved" the natural freezing point. A merge whose label came from one source keeps
that source's slug.

---

**Decision:** Undo groups continuous gestures. One boundary or marker drag is one
undo step; one text field's edits within a focus session are one step. Writes that
don't change the document (a save) are no step at all. Mechanism:
`src/store/history.ts`.
**Rationale:** zundo recorded every store write, so a 30px drag was 30 steps and
Ctrl+Z walked a boundary back a pixel at a time. Text fields are grouped by
observing the browser's `input` events rather than by each component opting in,
so every panel's fields behave the same without per-field wiring.

---

**Decision:** Every document enters the app through one reader
(`src/lib/documentLoad.ts`), whether from Open, the demo, or crash recovery. It
refuses what can't be interpreted, with a message naming the exact place (`"Sections",
span 1 ends at or before it starts`), and fills in anything the app assumes but an
older file may lack. Non-blocking problems come back as warnings shown on open.
A layer of a widget type this build can't draw is kept verbatim and saved back
unchanged. A render crash is caught by an error boundary that writes the document to
crash recovery first.
**Rationale:** The loader used to check four fields and cast the rest. A file
written before `vocabulary.modes` existed opened, then crashed the app to a blank
page when Document Settings opened; a malformed file blanked the page on open; and
open/save errors went only to the developer console. Refusing to drop unknown
layers matters for the widget roadmap: a file with an energy-contour layer must
survive a round trip through a build that can't draw one.

---

**Decision:** `Span.keyArea` and `PointMarker.harmonicContext` hold Roman numerals
relative to the home key; they are not free prose. Accidental conversion recognises
whole tokens only: flats before a numeral (`bVI` → `♭VI`, `bbVII` → `♭♭VII`) and a
note letter followed by flats (`Bb` → `B♭`, `eb` → `e♭`).
**Rationale:** Devin: these fields are Roman numerals because they are relative.
The old converter worked character by character, so a word typed into the field
was corrupted (`Subdominant` → `Su♭dominant`). Conversion still runs as the analyst
types, so a word that *begins* like a flat (`ab…`) is converted at its second
letter; accepted, because prose doesn't belong in these fields.

---

**Decision:** The YouTube player is never hidden or collapsed. "Hide video" is
replaced by a mini player: the same player, moved by CSS to the work area's
top-right corner at 356×200 (16:9 at the minimum height), over the empty canvas
above the bottom-anchored diagram. It may scroll out of view; it may never be
smaller than 200×200 or removed.
**Rationale:** YouTube's embed rules require the player to stay present at a
viewport of at least 200×200 (Devin, 2026-09-27); the old toggle collapsed it to
0px. Switching placement only changes CSS because moving an iframe in the DOM
reloads it and destroys the player.

---

**Decision:** The playback cursor is its own component (`Playhead`), and it is the
only thing that re-renders on every playback frame. Cursor-follow scrolling runs as
a store subscription; layer groups are memoized.
**Rationale:** The diagram, every span's context menu, the ruler and the Inspector
all subscribed to the playback time, so the whole diagram redrew about 60 times a
second during playback: ~9 fps on a 4×-throttled CPU with the three-layer demo, a
full 60 fps after. The core workflow is tapping boundaries while listening, where
stutter reads as imprecision.

---

**Decision:** The shape lab renders only in development builds, and CI fails on
any `TEMPORARY` marker in `src/`.
**Rationale:** The lab was marked as a merge blocker and merged anyway, because
nothing checked. The elision reach it exists to settle is still open (backlog), so
the lab stays available under `npm run dev`; its starting values are the hard-coded
defaults, so production draws identically without it.

---

**Decision:** Elision reach is 8px, confirmed by Devin in the shape lab
(2026-09-27). The lab is removed, and `buildShapePath` no longer takes
overrides for corner radius, elision reach or the narrow-span ratio.
**Rationale:** The lab existed only to settle these values against real spans;
corner (20) and ratio (0.3) were settled on 2026-07-25, and elision was the last.

---

**Decision:** Where an elision makes two brackets overlap, the analyst chooses
which one is drawn on top. `Span.endOnTop` (optional boolean) records it for the
boundary a span owns (its end): true means this span draws over the next one.
Absent means the next span is on top, which is how every existing file already
draws. The control appears in the metadata panel only at a boundary that
actually overlaps, labelled "On top at start / end"; the start control writes to
the previous span. A split resets the new inner cut (no elision cap, default
order); a merge keeps the last span's setting.
**Rationale:** Devin asked for it on seeing 8px elisions. It is a drawing choice
like the caps, so it is stored with the span and exported with the figure, and it
carries no analytical claim. It is per boundary rather than per span because one
span can elide at both ends and sit above one neighbour but below the other; since
the constraints only ever join neighbours, any combination can be drawn
(`spanDrawOrder`).

---

## File Format Integrity, Round 2 (2026-09-27)

**Decision:** File format versioning policy. Adding an optional field does not
change `fileFormatVersion`; older files lack it and the loader supplies the
default. A change that alters what existing data means, or that older files
can't be read under without transformation, bumps the version and adds one step
to `MIGRATIONS` in `src/lib/migrations.ts`. Documents are upgraded on load, one
step at a time. A file from a newer version opens with a warning and is never
downgraded.
**Rationale:** About six optional fields had been added under version 1 without
a rule, and a file written before `vocabulary.modes` existed crashed the app.
Bumping the version for every optional field would make every older file need a
migration for nothing; never bumping it would leave no way to change meaning
safely. Before beta testers start saving files, the rule has to exist.

---

**Decision:** `schema/strata.schema.json` is the published contract, and
`src/types/strata.ts` mirrors it. A test (`src/test/schemaConformance.test.ts`)
validates the bundled fixtures, a new document, and documents produced by real
edits (split, label, elision, numeric edge edit, markers, merge) against the
schema. The duplicate `schema/strata.types.ts` is removed.
**Rationale:** The format existed in four hand-maintained copies that had
drifted (the duplicate types file lacked `shortLabel`; nothing imported it).
Testing what the app *writes*, not only the fixtures, is what matters: the first
run of the test found that every new analysis was saved schema-invalid.

---

**Decision:** `artist` may be an empty list. The field stays required; the names
don't.
**Rationale:** New documents start with no artist, so every analysis saved
before the artist was entered failed the schema (`minItems: 1`). An analysis in
progress is a legitimate file.

---

**Decision:** Saved files record the app version that wrote them
(`strataVersion`, read from `package.json`) instead of a hard-coded `0.1.0`.
**Rationale:** When a problem turns up in a file later, the version that wrote
it is the first thing to know.

---

**Decision (reverses the 2026-07-24 click-to-place rule):** clicking the marker
band no longer places a point marker; it clears the selection, like empty canvas.
Markers are placed at the playhead with `M` or the control bar's Marker button,
and dragged afterwards if they need to move. Separately, a pointerdown outside
the diagram and the Inspector clears the selection, unless it lands on a control
or inside a dialog, popover or menu.
**Rationale:** Devin: click-to-create "was just creating too much trouble" — a
stray click wrote data. Placing with `M` lets the analyst keep listening and
mark by ear, which is the workflow the tool is built around; dragging covers
correction. Clicking away never cleared a selection before, because the only
handler was on the diagram's own container. The Inspector is excluded, or a
selected span couldn't be edited, and controls are excluded so using the
transport doesn't drop the selection.

---

## Render / Edit Split (2026-09-27)

**Decision:** The form diagram's drawing is a pure component,
`src/widgets/form-diagram/figure.tsx`: given layers, markers, a scale and a
colour theme, it returns SVG, reading no store and handling no events. The editor
(`components/FormLayers.tsx`) draws that figure and lays an invisible interaction
layer over it — click targets, boundary handles, marker drag targets, menus. The
one editor-only visual that belongs inside a span (the selection and hover
highlight) is passed in as a `SpanDecoration` component. Colours come from a
`FigureTheme`: CSS variables in the app, literal colours for export
(`widgets/form-diagram/theme.ts`).
**Rationale:** This is the widget contract's render/edit boundary, which until
now existed only in `widgets/_contract.md`. The same drawing now serves the
editor, SVG/PDF export and a future embed, so an exported figure can never drift
from what the analyst sees. Export also needs literal colours, because a
standalone SVG has no app stylesheet to resolve `var(--canvas)` against. One
behaviour change: text above a bracket is no longer part of its click target;
the bracket body is.

---

## Export (2026-09-27)

**Decision:** The form diagram exports as SVG (and PNG at 2× for slides) from the
toolbar's Export dialog. The range defaults to the selected spans when there are
any, otherwise the whole track, and can be set to custom times. Hidden layers are
left out. The figure is the same pure component the editor draws, rendered with
literal print colours, clipped to exactly the chosen range, with an optional
m:ss time axis and optional marker band. The preview in the dialog is the
exported SVG itself.
**Rationale:** Realises the export decisions from the vision (time range with
span-as-shortcut; visibility as the layer control). Rendering the editor's own
figure means an exported diagram can't drift from what the analyst sees. PDF is
deferred: pdf-lib can't draw SVG, so PDF needs either a rasteriser (losing vector
quality) or an SVG-to-PDF library, which is a dependency decision; SVG already
drops into every paper workflow and PNG covers slides.

---

## Written Analysis Widget (2026-09-27)

**Decision:** The written-analysis widget ships in v1 as commentary on spans.
Each span has one Commentary box in the Inspector; what's written there is
stored as a block in a `written-analysis` layer (created automatically on first
use) anchored to the span's id, and shows in the space above the diagram while
that span plays, or while it is selected and playback is paused. The text
format is deliberately tiny: blank lines for paragraphs, `**bold**`, `*italic*`,
and `[[slug]]` / `[[slug|text]]` links that select the span and move playback to
it. The whole commentary exports as one HTML page in time order, with the links
as in-page links.
**Rationale:** Realises the earlier decisions: hierarchy through prose
reference, not nested data; HTML as the default export. Anchoring by span id
means commentary follows a span through boundary drags and relabels; links use
the slug because it is readable in the prose and frozen once saved. The widget
has no timeline presence of its own, so the open area above the diagram is its
home rather than a new zone below the ruler.

**Decision:** Commentary survives edits elsewhere. When spans are merged, their
commentary moves to the merged span and is combined; when a span is deleted
(directly, or with its layer), its commentary becomes a block anchored to the
time range the span covered. Anchors are therefore either `{spanId}` or
`{start, end}`.
**Rationale:** An analyst's prose is the most expensive thing in the file to
recreate; a structural edit must never silently delete it. A time-range block
still surfaces at the right moment and can be re-attached by hand.

**Decision:** Opening a file fills in slugs for labelled spans that lack one
(unique, in time order), keeping every existing slug.
**Rationale:** Links need slugs, and files written before slugs were
generated (including the bundled demo) have labels but no slugs. Existing
slugs are never changed, so nothing an embed or a link already uses moves.

Not yet built: links to point markers (markers have no slug) and free
time-range commentary created from the UI (the format already allows it). The
Markdown export followed the same day; see widgets/written-analysis.md §5.

---

## Video Curtain Covers Every Dialog (2026-09-27)

**Decision:** Every modal dialog counts itself while open (a small
`CountsAsModal` inside the shared `DialogContent` and `AlertDialogContent`), and
the video curtain shows whenever the count is above zero. This replaces a
hand-kept list of open-dialog flags in `PlayerDock`.
**Rationale:** The list had fallen behind: the merge-conflict dialog and the
delete-layer confirm weren't on it, so a linked video showed through their
dimming. Counting in the shared components means a dialog added later is
covered without anyone remembering to wire it. Popovers and menus aren't
modal and don't count. Whether YouTube's rules allow covering the player at all
while a dialog is open is still an open question; this change only makes the
existing behaviour consistent.

---

## Help and Beta Notice (2026-09-27)

**Decision:** A "How Strata works" dialog holds a six-step guide and every
keyboard shortcut. It opens from a ? button in the toolbar, a "How it works"
link on the start screen, and the ? key. A small Beta badge sits beside the
name, and the dialog says to save often and links to GitHub issues.
**Rationale:** The editor's core gestures (Space to mark while listening, M for
markers, right-click to split) were discoverable only by reading the docs. One
dialog, reachable before any file is open, is the least a first-time beta user
needs. The shortcut list is written out by hand, so a change to a shortcut must
update `components/HelpDialog.tsx` too.

---

## Dialogs Stay Clear of the Player (2026-09-27)

**Decision (reverses the 2026-07-03 video panel modal curtain and "Video
Curtain Covers Every Dialog"):** nothing is ever drawn in front of the YouTube player. The
opaque curtain is removed. While a dialog is open, its dimming has a hole where
the player is, and the dialog sits centred in the largest free area around the
player (above a docked player, below the mini one), scrolling if it's taller
than that area. The player stacks above every menu, popover and dialog
(`z-[60]`), and stays clickable while a dialog is open.
**Rationale:** YouTube's Required Minimum Functionality (checked 2026-09-27;
page last updated 2026-09-14): "You must not display overlays, frames, or other
visual elements in front of any part of a YouTube embedded player, including
player controls. Similarly, you must not use overlays, frames or other visual
elements to obscure any part of an embedded player." The curtain was exactly
that, and a dialog's dimming is too. The Developer Policies also forbid playing
from a player "that is not displayed in the page", which a covered, playing
player comes close to. Stacking the player on top guarantees the rule for
menus and popovers without having to steer each one; placing dialogs clear of
it keeps them readable. Placement lives in `lib/playerClearance.ts`; the shared
dialog components apply it, so a new dialog complies without extra wiring.

---

## Layer Text Size (2026-09-27)

**Decision:** The layer-level `fontScale` (`sm` / `md` / `lg`, decided in the
visual design pass; see "Font-size API" above) is now in the schema, the types
and the renderer, with a Text size S / M / L control in layer settings. Absent
means `md`, so existing files draw exactly as before; an unrecognised value
also reads as `md`.
**Rationale:** The renderer already carried the three sizes but hard-coded
`md`. Export makes text size matter: a figure scaled down for a page or a slide
needs larger labels, and a dense phrase layer may want smaller ones. No format
version bump: a new optional field is additive under the versioning policy.

---

## Symbol Palette for Free-Text Fields (2026-09-27)

**Decision:** Span Label, Short label, Annotation, Notes and Commentary, and a
point marker's Label and Notes, have a ⇒ toggle beside the field name. It opens
a row of symbols (⇒ → ↑ ↓ ↗ ↘ ♭ ♯ ♮ ≈ ′) that insert at the cursor, or over the
selection. The buttons never take focus, so typing carries on and the edit
stays one undo step.
**Rationale:** Completes the second half of "Accidental Transliteration":
labels need `⇒` ("pres. ⇒ ant."), and prose fields can't transliterate, since
`b` is a letter there. The set is BriFormer's palette, which Devin asked for. A
toggle per field, rather than a global toolbar, keeps the Inspector quiet until
it's wanted.

---

## UI Copy Pass, Batch 3 (2026-09-27)

**Decision:** Document Settings and the smaller surfaces (layer settings, link
source, the layer header, zoom and locate-file controls) follow the six copy
rules. Helpers that explained the schema ("player_time = recording_time +
offset", "Point markers are document-level…") are gone or became tooltips;
dash-spliced strings are sentences; the home key's two fields sit under one
"Home key" heading as Tonic and Mode; "Source sync offset" is "Sync offset".
**Rationale:** Finishes backlog #23 under the rules in "UI Copy Pass & Point
Marker Vocabulary". Placeholders keep the "e.g." prefix used in batches 1–2 so
examples read the same everywhere (rule 5).

---

## Video Below the Fold (2026-09-27)

**Decision:** The page scrolls. The work area (commentary, diagram, then the
play bar) fills exactly one screen, and a docked video sits just below it at
480×270, out of view until the analyst scrolls or presses the play bar's
**Video** button, which scrolls there (and becomes **Back to diagram**). The
toolbar and Inspector stay pinned. The Video button's tooltip says why the
player can't be hidden. The corner mini player is unchanged and doesn't scroll.
With the video out of view, dialogs centre normally; "Dialogs Stay Clear of the
Player" applies only when some of it is on screen.
**Rationale:** Devin wanted the player "as unintrusive as possible". YouTube's
rules forbid covering, hiding or shrinking the player below 200×200, and
playing from a player not displayed in the page; they don't require it to be
in view (only autoplay has a visibility rule, and Strata doesn't autoplay). A
player scrolled past, like an embed in a blog post, is still on the page. So
the video gives up its screen space instead of competing with the diagram, and
it can be bigger at no cost: 480×270 is YouTube's recommended minimum for 16:9.
Pausing on dialogs, or turning them into pages, was considered and rejected:
the rule against covering applies whether the video plays or not.

---

## UI Review Fixes and Tighter Chrome (2026-09-27)

*From a UI/UX review of the beta build. Devin approved the list; each entry
below is one change and its reason.*

**Decision:** A new analysis starts with one empty form layer, "Form", and
whenever the document has form layers but none is active, the top one becomes
active (after New, Open, Demo, or deleting the active layer).
**Rationale:** Space places boundaries in the active layer. A new analysis had
no layers, and an opened file had none active, so the first Space did nothing
and the only clue was a tooltip on a greyed-out button.

**Decision:** Until a document has commentary, the open area above the diagram
names the next step: link a source, then press Space at each boundary, then
click a span to describe it.
**Rationale:** It used to say "Select a span and write in its Commentary box"
even when there were no spans.

**Decision:** New analysis asks for Title, Artist and Source, with the other
fields behind "More details" and a Start button (Done in Document settings).
Inside these dialogs, a recognised YouTube link links as soon as it's pasted,
and a chosen audio file as soon as it's chosen; the standalone Link source
dialog keeps its explicit button.
**Rationale:** Fifteen fields up front, and no button to finish. A pasted link
was lost if the dialog closed before "Link video" was clicked, even though it
said "Video found".

**Decision (reverses the Phase 0.5 persistent merge button):** Boundary and
Marker move into the widget's top bar beside Add layer, and the strip along the
bottom of the diagram is removed. Merge keeps Ctrl+J, the right-click menu and
the Inspector's "Merge N spans" button.
**Rationale:** The diagram carried four bars of chrome around its brackets,
and merge had four routes. The Inspector's button appears exactly when merging
is possible, which is the "state at a glance" the persistent button was for.

**Decision:** The zoom control reads "− 34% +" followed by a Fit / 100% pair
with the current one marked; the percentage is no longer a button.
**Rationale:** "34% + │ 100%" showed two percentages, the second one a button
labelled with the state a click would switch to.

**Decision:** The layer name column is 176px (was 140), wide enough for a
name like "Large-scale form".

**Decision:** The Inspector starts collapsed and opens on the first selection.
**Rationale:** Empty, it took 288px from the diagram.

**Decision:** A span's ends are one grid, rows Start and End, columns Boundary
and Cap; choosing a boundary still resets that end's cap. "Renders inside the
shape", "Not shown on the diagram" and "Corpus-queryable" are tooltips or
gone; "— none —" and "— mixed —" read None and Mixed. A greyed-out "Split at
playhead" says to move the playhead into the span first.
**Rationale:** Copy rules 1, 4 and 6; the four end dropdowns took four label
lines.

**Decision:** The play bar's clock reads m:ss; editable times keep
milliseconds. Hint text uses the muted ink (#64748b), which meets 4.5:1 on
white; the faint ink (2.6:1) had been used for sentences.

---

## Large-Analysis Performance (2026-09-27)

**Decision:** Two changes from a stress test of a 900-span, six-layer analysis
with 80 markers and commentary: (1) a span write returns every layer it didn't
change as the same object, so memoized layers skip re-rendering; (2) each layer
has one right-click menu, told which span was clicked when it opens, instead of
one menu component per span.
**Rationale:** Measured in the dev build, typing in a span's label took about
250 ms a keystroke, because every edit rebuilt all six layers and re-rendered
~900 menu components; after the fixes it takes about 22 ms. Playback and
boundary drags already held 60 fps and still do; loading the file paints in
about 0.4 s; saving serialises in about 2 ms. The production build is faster
than these dev numbers.

---

## Keyboard Navigation of Spans (2026-09-27)

**Decision:** With focus outside text fields, menus and dialogs, ← and → select
the previous and next span in the layer; ↑ and ↓ select the span in the layer
above or below that covers this one's middle (the nearest one if it falls in a
gap), skipping hidden and empty layers; Shift+← and Shift+→ extend the
selection within the layer from its anchor; Enter moves focus to the selected
span's Label field with its text selected. With nothing selected, an arrow
selects the first span of the active layer. A span navigated to off-screen is
scrolled into view. The logic is in `lib/spanNav.ts`.
**Rationale:** Selecting and describing spans needed a mouse. Arrow keys
follow the diagram's own geometry (time runs left to right, the layer stack
top to bottom), and Enter reaches the field an analyst edits most.

---

## Commentary Links to Point Markers (2026-09-27)

**Decision:** Point markers get an optional `slug`, generated from the label
and frozen once saved, in one namespace with span slugs; `[[slug]]` in
commentary links to either. Following a marker link selects the marker and
plays from its moment. A marker's slug shows, ready to copy, in its Inspector
panel. Opening a file fills in missing marker slugs after span slugs. In the
HTML and Markdown exports a marker link is plain text, since a marker has no
section of its own.
**Rationale:** The vision's classical case is prose that refers to events:
"the medial caesura at [[mc]]". One namespace keeps a link unambiguous with a
single syntax, and freezing on save keeps links working when a marker is
relabelled, as for spans. A new optional field, so no format version bump.

---

## Commentary on a Stretch of Time (2026-09-27)

**Decision:** With several spans selected, the Inspector shows a
"Commentary, m:ss–m:ss" box for the whole stretch they cover (earliest start to
latest end), stored as a time-range block; paused on that selection, the
reading panel shows it. Time-range blocks, including those left behind when a
span is deleted, can be edited or cleared in place from the reading panel.
**Rationale:** The format allowed range anchors from the start, but the only
way to make one was to delete a span, and then it couldn't be edited or
removed. Selecting spans is how analysts already say "this stretch", so it
defines the range without a new tool.

---

## Hiding Commentary (2026-09-27)

**Decision:** The reading panel has a "Hide commentary" button that turns the
commentary layer's visibility off; hidden, it appears in the diagram's
"Hidden:" chips, which bring it back. The commentary exports are unaffected.
**Rationale:** A row in the layer panel was the first idea, but the panel's
rows are the diagram's rows: a commentary row would cost a full row of height
for something that draws nothing on the timeline. The chips already are how a
hidden layer comes back, so the way back is the familiar one.

---

## Safari and Firefox Read-Through (2026-09-27)

**Decision:** Wheel deltas are converted to pixels (`lib/timeline.ts`,
`wheelPixels`) before panning or zooming the timeline, and a `.strata`
download is typed `application/octet-stream`.
**Rationale:** A read-through for cross-browser differences (no Safari or
Firefox was available to run). Firefox can report a mouse wheel's movement in
lines rather than pixels, so a notch panned the timeline about 3 px. Some
browsers append an extension matching a download's type, which could turn
`analysis.strata` into `analysis.strata.json`; a generic type leaves the name
alone. The rest checked out: file open and save fall back to a file input and
a download where the File System Access API is missing; the exported SVG
carries explicit width and height (Firefox draws a size-less SVG image at
zero for PNG export); no API newer than Safari 15.4 or Firefox 95 is used; the
dialog-dimming hole uses unprefixed `clip-path: polygon(evenodd, …)`, which
both support. Still to test by hand in both: playback, the video below the
fold, drag, and PNG export.

---

## Beat Grid (2026-09-29)

**Decision:** The beat grid is a list of segments on the document
(`beatGrid`). A segment starts on a downbeat and keeps one tempo and meter
until its own end, the next segment, or the end of the track; the time between
segments has no grid. Beats and bar lines are computed (`lib/beatGrid.ts`),
never stored. The analyst lays it down by ear while listening: G on a downbeat
starts a segment there (which also picks the grid up after a free passage, or
marks a tempo change or renumbering), Shift+G stops the one running, and T
tapped on each beat sets its tempo from a least-squares fit of the last eight
taps, measured in media time so it holds at slower playback speeds. The Grid
popover in the diagram's top bar lists the segments for editing.
**Rationale:** Devin's demo has a clean grid that falls apart in an unquantized
breakdown and returns after it, and classical tempo is rarely constant, so one
BPM for a whole piece can't work. YouTube gives no access to the audio, so
nothing can be detected from a waveform; laying the grid by ear matches how an
analyst hears it anyway. Storing segments instead of thousands of time points
keeps the file small and makes a correction a single edit.
**Supersedes:** the earlier plan for a "BPM grid utility" that wrote bar-level
time points into `sharedTimePoints` with `sourceLayerId: null` (entries above).
The `bpm` and `timeSignature` fields remain, as the defaults for a new segment.

**Decision:** Bar numbers continue across a free stretch; a segment's
`firstBar` overrides the count where the analyst wants (Devin, 2026-09-29). A
cut-short last bar counts, unless it is under a tenth of a bar.

**Decision:** Snapping to the grid is off by default, with Off / Beats / Bars
in the Grid popover; it is view state, not saved. When on, placements (Space,
M, the Boundary and Marker buttons) and drags inside a segment pull to the
nearest beat or bar, as in a DAW; free stretches don't snap.
**Rationale:** Devin: on by default would fight classical music, whose tempo
is not consistent. Tying snapping to a chosen vocabulary package was
considered and rejected, because choosing terminology is a different act from
wanting a grid.

**Decision:** Grid lines draw behind the diagram (bar lines, and beat lines
once they are at least 6 px apart), and the ruler gains a bar-number strip
where each segment shows as a band, so a free stretch reads as a gap. Both are
editor-only for now; exporting the grid is a later question.

---

## Snapping Remembered as a Preference (2026-09-29)

**Decision (amends "Beat Grid"):** The snap choice (Off / Beats / Bars) is the
analyst's own default: Off on a first visit, then whatever they last chose,
remembered in this browser for every file. It is still never written into the
`.strata` file.
**Rationale:** Devin: an app default rather than a per-visit setting. Analysts
of metrically regular music would otherwise switch snapping on in every
session; analysts of rubato music keep it off once and never think about it.
It is a way of working, not part of the analysis, so a collaborator opening
the same file keeps their own. It is per browser because Strata has no
accounts.

---

## The Commentary Stack (2026-10-01)

**Decision (replaces the one-block reading view):** The reading panel shows a
moment as a stack: in each visible layer from the top down, the span sounding
then, with its label, annotation and commentary, indented one step per level;
commentary on a stretch of time covering the moment comes first. Paused with
spans selected, the moment is where the selection begins. A remembered
Lyrics on/off toggle adds each span's lyrics.
**Rationale:** Devin wants the full context of a moment: a phrase's
annotation, the section's above it, the rotation's above that, all at once.
Showing one block at a time hid exactly the nesting a layered analysis
records. The selection's start (not its middle) is the moment because that is
where the selected passage begins: a rotation reads with what opens it.

---

## Getting Around the Timeline (2026-10-01)

**Decision:** Clicking the ruler moves the playhead there; double-clicking a
span or a marker plays from it.
**Rationale:** The only way to move playback was the video's own controls or
the seek bar, which Devin found annoying when moving between sections.

**Decision:** Space, M and tap-along read the player's exact time at the key
press, not the last frame's (up to ~16 ms old), and the local-audio player
listens for the media `playing` event.
**Rationale:** Marking and tapping by ear need the moment of the key press.
Without `playing`, a seek left local audio reporting "buffering" while it
played on, so Space and tap-along silently did nothing after any jump.

---

## Beat Grid Input: Tap Along (2026-10-01)

**Decision (amends "Beat Grid"):** The grid is laid with one key. T is
tap-along: tap on each beat while it plays, starting on a downbeat; from the
fourth tap the grid runs from the first tap at the tapped tempo, both fitted
by least squares over the whole run, and each further tap refines it (one
undo step per run). A run where the beat returns after a free passage picks
the grid up; a run inside an existing segment starts a new one there (a tempo
change); a run beginning on a segment's first downbeat refines that segment.
Shift+T stops the grid at the playhead. G and Shift+G are gone.
**Rationale:** Devin found G confusing: he expected a tap-to-metronome
feature, and G started a "new grid layer" instead. Tapping along is the
gesture musicians already know, and fitting the start as well as the tempo
means a slightly early or late first tap doesn't shift the whole grid.

---

## Tap-Along Refinements, Click to Seek, a Visible Pause (2026-10-01)

**Decision:** Tapped tempo rounds to a whole BPM, and the grid's start is
refitted to that tempo; a fractional tempo is typed in the Grid popover.
**Rationale:** Devin tapped Krewella's "Alive" (128 BPM) and got 128.4 and
128.6. Produced music is almost always at a whole BPM, so the rounded value
is the likeliest one. Rounding only lands right once the estimate is within
half a BPM, and every further tap in a run refines it, so tapping a few bars
longer settles it. No genre-based preference (such as even tempos) is applied.

**Decision:** A tapped grid reaches back by whole bars to where the music
plausibly starts: the latest section boundary before the taps, the end of the
grid before them, or the track's start, whichever is latest (a boundary
placed by ear may be up to a tenth of a bar late). Taps inside a running
segment still mark a tempo change there. The segment's start is editable in
the Grid popover.
**Rationale:** Devin: "if you play and then you start tapping on the 2nd bar
because you need a minute to adjust, it starts at that measure. I don't like
that." Using section boundaries as the floor keeps a breakdown marked as free
from being filled in again.

**Decision:** Paused, a single click on a span (or marker) also moves the
playhead to it; while playing, a click only selects. Double-click still plays
from it.
**Rationale:** Devin expected a click to bring the playhead to a section.
While listening, a click to edit shouldn't jump playback.

**Decision:** Play/pause is the one filled, larger control in the play bar.
**Rationale:** Devin couldn't readily see how to pause, partly because Space
places a boundary during playback rather than pausing.

---

## Vocabulary Libraries (2026-10-01)

**Decision:** The built-in vocabulary ships in code (`src/lib/vocabulary.ts`)
as terms grouped into libraries. Built-in libraries: General, Pop/Rock, Song
form, EDM, Common practice, Jazz, Form letters. Packs, switched on in the
picker and remembered in the browser: Caplin formal functions, Sonata Theory,
Schmalfeldt, Schenkerian, Pop/Rock extended, SRDC phrase functions, Rock
harmony, Hip-hop, Peres sonic functions, Trance, EDM-pop, DJ set, Production
mechanisms, Jazz: arranging & feel, Jazz: interaction & events. The terms are
the drafted proposals, built in so they can be tried while Devin reviews them;
any can still be renamed, redefined or dropped.
**Rationale:** Devin: "I don't necessarily want to have all this surfaced to
pick from", but the corpus needs consistent ids. A library only groups terms
for the picker; a term has one id and one definition wherever it is listed
(`breakdown` is in EDM and Pop/Rock), so a query never depends on which
library the analyst picked from, and a file never records the library.
Built-in terms aren't copied into files, as with the point-marker types and
modes before them; ids are what files store.

**Decision:** The Type picker shows a working set: the types this file already
uses (its letters as a row of chips), the letter maker, then each library as a
collapsed group. Typing searches every library, packs included whether or not
they are on, plus the file's own terms; a typed letter ("B′") offers that
letter; any other text can become a type of this file's own. Picking a type
for an unlabeled span also gives it the type's label. The point-marker Type
field uses the same picker.
**Rationale:** The old select listed only the file's own types, so the demo's
A, B, C′, F′ read as a list of examples with primes on some and not others.
Letters are made, not listed (as decided in Phase 0.6), so A, A′ and
A″ always share one id scheme (`a-section`, `a-prime`, `a-double-prime`).
Search across everything means a pack never hides a term, only declutters.

**Decision:** `VocabTerm` gains an optional `broader: string[]`: the more
general terms a term counts as in a query, as SKOS's `broader`. Built-in terms
carry theirs in code; a file's own terms can carry them in the file.
`typesUnder('transition')` returns `transition`, `caplin-transition` and
`hd-tr-zone`, so "all transitions" finds every framework's.
**Rationale:** Devin asked how someone who marks a Caplin transition could
later ask for all transitions. Keeping framework terms separate preserves what
each theory means; `broader` lets a query roll them up without merging them.
The links shipped (Caplin's and Sonata Theory's themes and transition to the
neutral terms, Osborn's riser to buildup, Covach's verse–chorus and AABA
subtypes, among others) are proposals: whether two terms are the same
concept is Devin's call, and the closing-section terms are left unlinked
because their definitions differ.

---

## Space Plays, B Marks a Boundary (2026-10-01)

**Decision:** Space plays and pauses (as K does). B places a boundary on the
active layer at the playhead, playing or paused. The key is written beside
the Play button ("Space") and on the Boundary button ("B"). The play button
goes back to the plain transport style.
**Rationale:** Reverses the Phase 0.4 choice that Space place a boundary while
playing and start playback while paused. Devin kept reaching for Space to
pause and placing a boundary instead: "I'm getting tripped up on space bar
being the boundary and to start the play." Space as play/pause matches every
other player. He asked for the *key* that pauses to be visible, not a bigger
button, so the label carries it.

**Decision:** The Type picker opens beside the Inspector and never runs taller
than the screen; its list scrolls inside it. "[none]" sits alone at the top,
in brackets, so clearing a type doesn't read as a term. The current type is
marked. The fixed A–H letter buttons are gone: the file's letters are chips,
a dashed chip offers the next letter after the highest one used, and any
letter A–Z with up to three primes is typed in the search box ("K", "B'").
**Rationale:** Opening below the field, the picker ran off the bottom of the
screen when a library was expanded. Phrase analysis can use many letters, and
eight buttons with a prime toggle capped the obvious path at H while taking
room; typing reaches all of them in two keystrokes.

**Decision:** Accessibility pass on text size and contrast. No interface text
is below 11px: the 9–10px labels, chips and hints are now 11px, 11px text is
12px, Inspector inputs are 13px, the commentary reading text 14px, and the
ruler's time and bar numbers are 10.5 and 10px. Two icon buttons drawn in the
faint ink (layer settings, drag handle) now use the muted ink, which meets
the 3:1 contrast for controls. The symbol-palette toggle reads "♭♯", spelled
out as "Insert symbol" while its field is in use.
**Rationale:** Devin found the text too small in places. The muted text color
(#64748b on white, 4.8:1) already passes AA; the faint one (#94a3b8, 2.6:1)
did not. The diagram's own text keeps its sizes, since they drive the
figure's layout and export; each layer's text size setting enlarges it. The
⇒ glyph on the palette toggle read as an arrow, not as "insert a symbol".

**Decision:** The Grid popover can lay a grid by hand: "Start at 0:00" or
"Start at playhead", then the tempo, meter and first bar are typed in the
segment table.
**Rationale:** Devin asked for a start-at-the-beginning option and a manual
route; tapping isn't always practical (a known tempo, or no time to tap).

---

## A Span's Label Follows Its Type (2026-10-01)

**Decision:** Picking a type replaces the span's label when the label is empty
or is still the label (or full name) of the type it had. A label the analyst
wrote is never replaced. The rule is `labelFollowsType` in
`src/lib/vocabulary.ts`; with several spans selected it applies to each.
**Rationale:** Devin found it annoying that changing Chorus to Verse left the
label reading "Chorus", and saw that always replacing it would be annoying the
other way. A label that came from the type carries no analyst intent, so it
can follow; one the analyst typed ("Verse 1", "THE DROP") does, so it stays.

---

## Vocabulary Packs (2026-10-01)

**Decision:** Pack import and export are built, in the `.vocab.json` format
the June build plan sketched, now with a JSON Schema
(`schema/strata-vocab.schema.json`) and an optional `strataVocabPack: 1`
marker. Importing copies the terms into the file with `source`
"{name} v{version}"; a term whose id is built in or already defined in the
file is left out and named; re-importing the same pack replaces its terms.
Imported terms appear as their own collapsed group in the Type picker.
Exporting writes the file's own types, without letters or other packs' terms.
Both live in the Libraries dialog ("More libraries…" at the foot of the Type
picker); see "The Libraries Dialog".
**Rationale:** Pack import was a v1 commitment (Phase 0.6) so the tool is not
a dead end for traditions the built-ins miss. Copying keeps the `.strata`
file self-contained. Refusing a clashing id keeps one id meaning one thing
inside a file, which corpus queries rely on. The criteria for promoting a pack
term to a built-in remain the maintainer's to write.

---

## Beta Launch Pass (2026-10-01)

**Decision:** Before the beta: the README lists what works now (B for
boundaries, the vocabulary and packs, the beat grid, the commentary stack,
local audio) and gains a five-step getting started; the in-app guide gains the
Type and Grid steps; every Inspector and dialog field is named for screen
readers by its visible label (`Field` links them); the YouTube link field has
a name of its own. Empty and error states were walked through: a first visit,
an unreadable file, a malformed YouTube link and a corrupt audio file each say
what went wrong in plain words.
**Rationale:** Devin asked for a beta launch pass. Fields named only by
placement were read by screen readers as unnamed edit boxes.

---

## The Libraries Dialog (2026-10-01)

**Decision:** Packs are switched on and off in a Libraries dialog, opened by
"More libraries…" at the foot of the Type picker, not in the picker itself.
Each pack is one row: a switch, its name, how many types it has, what it is
for, and its first few types by name, with the rest a click away. Below,
"Packs from a file" lists imported packs and holds Import, and Save your
types as a pack (shown only when the analysis has types of its own). The
import result is a line in the dialog, not a separate message.
**Rationale:** Devin found the packs panel in the picker too busy and unclear
about what turning a pack on adds. Twelve checkboxes, truncated descriptions
and two file buttons crowded a menu meant for choosing a type. Showing the
count and real type names answers "what does this add" before switching it on.

---

## Paused Clicks Stay Paused; Open Caps Fill and Join; Issue Links (2026-10-01)

**Decision:** A seek made while YouTube is not playing keeps it paused: the
player is paused after the seek, and if YouTube starts it anyway the state
handler pauses it again. Only play (Space, K, the button) or a double-click
starts playback.
**Rationale:** Devin: a click on a span started playback. YouTube's player
begins a video that hasn't yet played (unstarted or cued) when it is seeked,
so the click-to-move-the-playhead added the same day was starting playback.

**Decision:** A span with an open cap fills down to the baseline on the open
side (a closed fill path drawn under the open outline). Where two spans meet
and both caps at that boundary are open, both draw to the boundary itself, so
their tops and fills join into one; this is the one exception to drawing spans
as separate islands.
**Rationale:** The outline is an open path, and SVG closes an open path's fill
with a straight line back to its start, which cut diagonally from the top's
end to the opposite corner. Devin: two open spans "should draw across the gap
and connect".

**Decision:** "Report an issue" in the toolbar opens a GitHub issue form
(`.github/ISSUE_TEMPLATE/report.yml`) prefilled with the app version and the
browser. The Libraries dialog links to a vocabulary suggestion form
(`vocabulary.yml`), prefilled with the library when opened from one; the
dialog's full type lists are now one column.
**Rationale:** Devin asked for both. Issue forms keep reports structured, and
prefilling saves the reporter looking up what the maintainer needs first.

---

## The Type Picker Follows the Layer (2026-10-01)

**Decision:** Opened from a span, the Type picker leads with "In this layer":
the types the span's layer already uses, in the order they first sound
(Intro, Verse, Prechorus, Chorus …), then "Elsewhere in this file" in the same
order, then "Suggested from <library>": the unused types of the library the
layer seems to be drawing on (the one holding most of its types; the smaller
library on a tie; packs count whether or not they are on), eight at a time
with a link to the whole library. The next-letter chip shows only on a layer
that already uses letters. Point markers, which have no layer, use the file.
**Rationale:** Devin chose first-appearance order over A–Z ("a — order by
first appearance") and asked that a layer working in one library surface it,
or recommend from it. The guess is drawn from what the analyst has already
picked, so it never presumes a framework the layer hasn't used, and search
still reaches everything.

---

## Lyrics Stay in the File; Shared Views Leave Them Out by Default (2026-10-01)

**Decision:** A `.strata` file keeps its lyrics; nothing strips them on save or
download. When an analysis is shared publicly (a hosted reading view or link,
once those exist), lyrics are off by default, with a short note on why and a
switch to include them. Today's exports (figure, commentary page) contain no
lyrics, so nothing changes yet.
**Rationale:** Lyrics are someone else's copyrighted text, but an analysis
quoting them is arguably transformative, and analysts will want them in their
own files. Devin: "stripping them out when people will want them in the file is
a bit hostile." The decision to publish them belongs at the moment of public
sharing, so that is where the default and the warning sit.
*Superseded 2026-10-03 by "Shared Links Treat Lyrics Like Any Other View".*

## Sound Layers Come From a Shared List (2026-10-01)

**Decision:** The planned instrumentation/texture widget names each row from a
controlled list (drums, bass, lead, vocal …) with custom additions, like span
types, so rows compare across files. The list itself is a content decision
still to be proposed and reviewed; the widget's name is still open.
**Rationale:** Devin agreed that sound layers should be corpus-comparable in
the same way as span types.

---

## Quick Type (2026-10-01)

**Decision:** With spans selected in one level, a bar floats just above the
diagram, in line with the selection, offering types on number keys: on a
lettered level its letters and the next one (up to nine); otherwise six, the
level's own types in order of first appearance, then the unused types of the
library it draws on. 1–9 picks; "/" or More… opens the Inspector's full Type
list with search. A pick types every selected span in one undo step, and labels
follow the type as in the Inspector. The bar sits above the diagram rather than
over the levels so it never hides brackets or labels.
**Rationale:** Devin liked the sketch ("Love the quick type idea"): labelling a
piece one span at a time through the Inspector is the slowest part of a first
pass, and the level's likely types are known from what it already uses.

---

## Levels, Not Layers, in the Interface (2026-10-01)

**Decision:** The form diagram's rows are called **levels** in the interface
(Add a level, Hide level, Level settings, "In this level"). The file format
keeps `layers`, and so do the code and the specs, so no file changes.
**Rationale:** "Layers" is the broadest name for the planned instrumentation
*Reversed 2026-10-02:* Devin prefers to keep "layers" for the form diagram and will name the texture widget something else. The interface says "layer" again.
and texture widget, which Devin wants to call Layers. The form diagram's rows
are levels of form (large-scale form, sections, phrases), so the rename fits
them and frees the word. Agreed by Devin.

---

## The Span Inspector: a Header and Three Tabs (2026-10-01)

**Decision:** The single-span Inspector keeps a fixed header (where the span
is, with previous/next; the label as a large field; the Type; start, end,
length and bars when a grid covers it) above three tabs: **Describe**
(annotation, commentary, lyrics; key area first on a key-area level),
**Shape** (each end's shape as five pictures, elided either way; line; fill
and stroke; fills already used in the level), and **More** (short label, slug,
confidence, boundary types, key area, notes, parent, id). Split, Merge and
Delete sit in a footer that never scrolls away. The chosen tab is kept as the
selection moves. The multi-span panel is unchanged.
**Rationale:** Devin preferred the first Inspector sketch to the three
alternatives and asked for "some tabs within it ... to make it a simpler menu".
The boundary type (an analytical claim) stays in More, apart from the drawn
shape, as before; choosing a boundary type still resets that end's shape.

---

## The Reading View (2026-10-01)

**Decision:** "Reading view" in the toolbar lays the analysis out for reading:
the video large at top left, the commentary stack beside it in reading size,
the diagram below, and the play bar. The header shows the piece and Show chips
(Commentary, Form diagram, Lyrics), which change only this view, never the
file's own visibility. Editing is off: no Inspector, quick-type bar, level
controls, drags, right-click menu, B, M, T, undo or merge; clicking a span
still moves playback there. Edit or Esc returns. The same workspace is
restyled rather than replaced, so the YouTube player is never moved in the
page (which would reload it).
**Rationale:** Devin: "LOVE LOVE LOVE the reading view idea". It is the view
for teaching and for sharing, and the shareable link (next) opens in it.

---

## Sharing by Link (2026-10-01)

**Decision:** An analysis is shared as a link that carries the address of its
`.strata` file: `?src=<address>`. The analyst puts the saved file anywhere a
browser may read it (their own site, a GitHub repository or Gist; GitHub page
links are read as their raw file), pastes its address in Share… (reading
view), and copies the link. Opening the link fetches the file and shows it in
the reading view, with lyrics off for that visit (the reader can turn them on;
their own lyrics preference is not changed). "Edit a copy" leaves the reading
view; saving makes the reader's own file. The Share dialog notes when an
analysis has lyrics and offers a copy without them. Only http and https
addresses are followed.
**Rationale:** Devin's option 2 of the sharing options: links and embeds with
no Strata server to run, store or moderate. It applies the lyrics policy:
files keep lyrics, public views leave them out by default. A file host that
forbids other sites from reading files (no CORS) can't be used; the error
says so.

*Lyrics in shared links: superseded 2026-10-03, see "Shared Links Treat
Lyrics Like Any Other View".*
---

## Quick Entry (2026-10-02)

**Decision:** The quick-type bar becomes quick entry, with a switch in the
diagram's top bar: **Off, Type, Shape, Fill** (remembered in the browser).
Type offers the layer's own types, then its library's in the library's order;
a layer's library can be chosen on the bar or in Layer settings and is saved
as the new optional `Layer.library` (absent: guessed from the layer's types).
Other layers' types are left to the full Type list. In Type mode the bar
does not appear once every selected span has a type. Shape offers each end's
shape and the line; Fill offers the layer default and eight colours. The bar
stays inside the window, and its clicks no longer reach the diagram.
**Rationale:** Devin: the bar ran off screen at the left; More… closed it (its
click bubbled through the React portal to the diagram, which cleared the
selection); "How do I choose what kind of quick type options there are? This
initial list is not very helpful" (it mixed in other layers' types); it should
not appear on a span that already has a type; and quick entry for shapes and
colours would help on a first pass. `Layer.library` is a working preference,
not a constraint: any type can still be picked.

---

## Inspector Tabs That Stand Out; Confidence Explained (2026-10-02)

**Decision:** The Inspector's tabs are a segmented control (Describe, Shape &
color, More) rather than underlined text, and the middle tab names colour as
well as shape. The elided end's picture draws its neighbour's bracket too, so
the overlap shows. Confidence moves to the foot of More, with a tooltip saying
what it records (certainty about where the boundaries fall) and that it is not
drawn; the schema reference, which claimed confidence was drawn dashed or
faded, is corrected to match.
**Rationale:** Devin couldn't find the shape and colour pickers ("It feels very
hidden now. Make the tabs jump out"); the elided picture looked the same as
rounded; and "it's necessary to define what 'confidence' means ... I don't
suspect many people will use it."
Devin, later the same day: confidence is not to be drawn, and whether the
field earns its place at all is open (he leans towards cutting it).

---

## Menus Keep Clear of the Player (2026-10-02)

**Decision:** Every popover (Type list, Grid, layer settings, colour pickers
and the rest) measures itself when it opens and, if it would cross the
YouTube player, shifts by the smallest move left, right, up or down that
clears it and still fits the window (`nudgeClear` in lib/playerClearance.ts,
applied with the CSS `translate` property so Radix's own placement and
animation are untouched). Dialogs already keep clear by the same rule.
**Rationale:** The player must sit above everything (YouTube allows nothing in
front of it), so a menu opening over it was hidden behind it: Devin hit this
with the Grid menu. Moving the menu, not the player, keeps the rule without
hiding anything.

## B in an Empty Stretch; Shift+B; Fit to the Grid (2026-10-02)

**Decision:** B in an empty stretch still fills it on both sides by default,
but each layer can turn that off (`Layer.fillGaps: false`, "B fills empty
space on both sides" in layer settings): then a boundary there starts a span
that runs to the next boundary, and nothing is made behind it. Shift+B ends
the span under the playhead there, leaving the rest empty. Layer settings
also gain **Fit boundaries to the grid** (Bars or Beats), which moves every
boundary in the layer to its nearest bar or beat in one undo step and says how
many moved; a boundary that would collapse a span, or that sits in a free
stretch of the grid, stays where it is. Delete or Backspace removes the
selected spans (or marker) when no text field has the keyboard.
**Rationale:** Devin's first boundary in a new layer made a span from 0 he
didn't want: an introduction is often left out of the analysis, or a layer
covers only part of the piece. Keeping fill-both as the default keeps the
tiling habit for whole-piece layers; the switch is per layer because the
choice belongs to what the layer covers. Fit to the grid lets boundaries
placed by ear before the grid existed join it afterwards, rather than being
redone. The timeline scrollbar's grab area also grew to its full 16px track
height, with the visible thumb unchanged inside it.

## Hidden Labels Show on Hover and Selection (2026-10-02)

**Decision:** When neither a span's label nor its short label fits above it,
nothing is drawn there: the small dot that used to mark a hidden label is
gone. In the editor, hovering over the span or selecting it shows the full
label above it on a small outlined card, drawn over everything else. The native
tooltip and the Inspector still carry it too.
**Rationale:** Devin found the dots unclear: a row of them over short spans read
as notation rather than as "a label lives here". Showing the label where it
belongs, at the moment the analyst points at the span, answers the question the
dot only raised. Exports leave hidden labels out; a wider export fits more.

## Inside Text Keeps Clear of Rounded and Angled Ends (2026-10-02)

**Decision:** Text drawn inside a span (an inside label or annotation) is
padded on each side by how far that end's cap cuts in at the height of the
text (`capInsetAt` and `insideTextBox` in lib/formShape.ts): a rounded
corner's arc or an angled end's diagonal. Square and open ends need nothing
extra. Inside placement stays available, for graphic exports.
**Rationale:** Inside annotations ran into rounded and angled ends, because the
padding assumed square ones. Measuring the cap where the text actually sits
keeps the text as wide as it can be.

## Export: Choose Layers, Cut Spans at the Range (2026-10-02)

**Decision:** The export dialog has its own layer checkboxes, starting from
the visible layers each time it opens, so a layer can be left out of a figure
without hiding it in the editor (and a hidden one put in). Each chosen layer is
cut to the range before it is drawn: a layer with no span in the range is left
out instead of leaving an empty row, and a span crossing either edge is trimmed
there, its cut end drawn square and running a few pixels past the edge so the
line reads as continuing, with its label centred on the part that shows.
Dialogs that keep clear of the video now also follow it for their first frames
and on scroll, and choose the free area by their own size, so a wide dialog
such as Export no longer lands in a narrow strip beside the player.
**Rationale:** Devin's selected-range export showed an empty row and lost the
label of Rotation 1, which ran past the range: labels were laid out on the
whole track and then clipped. Cutting first means everything is laid out for
the figure actually drawn. Layer choice moved into the dialog because what goes
in a figure is a separate decision from what is useful on screen while editing.

## Share From the Toolbar; Dropbox and OneDrive Links (2026-10-02)

**Decision:** Share… sits in the editing toolbar as well as the reading view.
The Share dialog takes the share link a file service gives, and Strata reads
it as the file: a GitHub page link as its raw file, a Dropbox link from
Dropbox's direct-download host (`dl.dropboxusercontent.com`, which lets other
sites read files), and a OneDrive link through OneDrive's sharing API. The
shared link keeps the address the analyst pasted; the conversion happens when
the file is fetched, so a better route later improves old links too. Google
Drive links are recognised and declined with a plain message naming the
services that work. The dialog notes what each service needs ("Anyone with
the link").
**Rationale:** Devin asked for Share outside the reading view and for Google
Drive and OneDrive links, since that is where scholars keep files. Neither
Drive's nor OneDrive's ordinary download address lets another site read the
file, which a link-only design with no Strata server needs. Dropbox and
OneDrive have routes that allow it. Drive's only route is Google's Drive API
with an API key; Devin chose not to set one up, since hosting may be
rethought as a whole. OneDrive work and school accounts can block anonymous
reading, and the error says what to check.

---

## Example Analyses (2026-10-02)

**Decision:** The example analyses live in `public/demos/`, which the app serves
at `/demos/<file>`, and are listed in `src/lib/examples.ts`. The first screen
lists them under "Or explore an example", replacing the single demo button. An
example opens exactly as a shared link does, in the reading view with "Edit a
copy", and the address bar takes its link (`?src=` pointing at the file on
Strata's own address), so a website can link straight to an example too. The
toolbar's Demo button stays and opens the first example for editing. The
examples are licensed CC BY 4.0; the code stays MIT. "Alive" moved from
`schema/` to `public/demos/`, and the tests read it there.
**Rationale:** Devin wants a library of examples to share when Strata goes
public, starting with a conference audience. Keeping them in this repo rather
than a separate one means no second repository to manage, and the app serves
the files from its own address, so no other site has to allow cross-site
reading. The cost is that adding an example is a release. A separate repository
is worth it later if the analyses become a body of work people cite and fork,
rather than examples of the tool. CC BY 4.0 is Devin's choice: the usual
licence for scholarly material, which MIT, a software licence, is not. This is
the start of the demo corpus planned in `docs/vision.md` §1.5.

---

## Releases and Open Tabs (2026-10-02)

**Decision:** Merging into `main` is a release. A tab that is already open keeps
running the version it loaded, and gets the new one on its next reload. Its
work is protected as before (the 30-second recovery copy, the warning before
unloading with unsaved changes). The one part that can fail across a release
is the SVG export, whose renderer loads only when first used: the old tab asks
for a file the new release has replaced. That failure now shows "Strata has
been updated" with the fix (save, then reload) instead of an empty preview
(`src/lib/staleBuild.ts`).
**Rationale:** Devin asked what happens to someone using Strata when he pushes
an update. Each Vercel deployment is a complete, separate copy, so nothing
changes under an open tab except files it hasn't fetched yet. Vercel's skew
protection, which keeps old files available, is a paid-plan feature; a message
is enough for the one place that needs it. A release can be undone with
Vercel's Instant Rollback. The lasting risk is files saved by older versions,
which format versioning handles, not open tabs.

---

## How the App's Text Reads (2026-10-03)

**Decision:** The app's text is written like friendly technical
documentation: say what a control does or what to do next, in as few words as
that takes. One idea per sentence. No explaining how the code works ("span
timestamps always store recording time"), no reassurance the reader didn't ask
for, and no restating what the screen already shows. Help and tooltips name
the action ("Get a link to this analysis"), not the mechanism. A first pass
applied this across the help, dialogs, tooltips and messages.
**Rationale:** Devin found much of the text over-explained. Short text is
read; long text is skipped, and the one useful detail goes with it. Wording
that explains an analytical concept (confidence, absent events, keys of
point markers) was tightened without changing what it says; its meaning stays
Devin's call.

---

## Shared Links Treat Lyrics Like Any Other View (2026-10-03)

**Decision:** A shared link no longer hides lyrics for the visit: the Lyrics
switch follows the reader's own remembered choice, as everywhere else. The
Share dialog's lyrics note and its "Download a copy without lyrics" button are
gone. Files still keep their lyrics, and nothing else about the field changes.
**Rationale:** Devin judged the restriction more complex than it is worth
today. Strata hosts nothing: a shared file lives wherever the analyst put it,
so publishing it is the analyst's act. The question returns if Strata ever
hosts analyses, together with terms saying who owns them. The publish check
still flags lyrics in this repository's own files, such as the examples.

---

## Copy Pass, Second Round (2026-10-03)

**Decision:** Devin's answers to the first copy pass are applied: most edits
kept; two restored to the earlier wording (an absent event, the merge
dialog); the Reading view button's tooltip removed, since its label says it; his own
wording used where he gave it, including the confidence, In key and beta
lines. The point-marker note now says why a caption isn't drawn ("Hidden:
cadence marker captions are off in Document settings").
**Rationale:** The style in "How the App's Text Reads" stands; these are its
first corrections from Devin.

---

## Embedding an Analysis (2026-10-03)

**Decision:** A page embeds an analysis by putting Strata in an iframe at
`/?embed&src=<file URL>`, optionally with `focus=<span slug or m:ss-m:ss>` and
`layers=<label>,<label>`, and `bare` for a page that frames the embed with
its own title. Embed mode is read-only: the video, the diagram and
the play bar, with the title and an "Open in Strata" link above, and no
toolbar, Inspector or commentary panel. A focus zooms to the span with a
margin, dims the rest and loops it while playing; moving the playhead well
away releases the loop. The page drives the embed with window messages
(`strata:cue` with a focus, `strata:play`, `strata:pause`), and the embed
reports `strata:ready`, `strata:height`, `strata:playing` and
`strata:error`. On narrow screens the video sits above the diagram, the layer
names fold to a rail, a whole track opens at the 100% scale and scrolls
(following the playhead; a swipe holds that for four seconds); wider, the
video sits beside the diagram at YouTube's minimum height. The example
*Alive* now has its slugs saved in the file, since an embed points at them.
**Rationale:** This replaces the earlier plan of a viewer component imported
into the host site at build time ("Embeddable Viewer" above). That plan needed
the editor's render path split out first, and tied every host site's build to
Strata's code. An iframe needs neither, and a fix to Strata reaches every
embed at once. The old objection, a network fetch at view time, carries
little weight when the embed needs YouTube anyway. The costs are weight (each
embed loads the app) and look (Strata is light-only); a host page answers the
first by loading one player per page, on demand, and pointing at its parts
with cues. Slug-based focus, the margin around a focus and looping all carry
over from the earlier design.

*Updated 2026-11-06:* a whole track now opens at the 100% scale on every
width, and the embed shows the zoom controls. See "Embed Zoom" below.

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

## Starting an Analysis from a Link (2026-10-03)

**Decision.** An address with `?new` starts a new analysis with its setup
filled in, then opens the New analysis dialog to check it:

```
https://strata.devinchaloux.com/?new&title=Alive&artist=Krewella&video=<YouTube link>&bpm=128&key=A&mode=minor&author=<name>
```

`artist` may repeat, in order. `key` is the tonic as written (`F#` becomes
`F♯`); `mode` is one of Strata's built-in modes (`major`, `minor`, `dorian` …).
`author` fills the analysis author. Every field is optional, and one that
doesn't read (a video address that isn't YouTube, a tempo of 0) is left out
rather than refusing the link. When the link fills in a tempo, key or author,
the dialog opens with "More details" expanded, so what was filled in is seen
before Start (added 2026-10-03, after the first link hid them; since
2026-10-24 the section is "Advanced", and tempo sits outside it, so only a
key or author unfolds it). The address
loses its parameters once read, so reloading doesn't start a second analysis.

**Why.** A catalogue that already knows a recording (its title, artists,
video and tempo) shouldn't make the analyst type them again. The first is the
maintainer's own catalogue, whose track pages offer "New analysis".
Nothing leaves the browser: the link fills in a document that exists only
until the analyst saves it, as with any new analysis.

**The tonic is passed as written, never respelled.** Whether a key is F♯ or G♭
is the analyst's call, so a tool that knows only a pitch class should leave the
tonic out and let the analyst choose in the dialog.

## Faster Checks: Tests in Node, a Weekly Audit (2026-10-05)

**Decision.** Three changes to how the checks run; none changes what they
check.

- **Tests run in plain Node unless a file needs a browser.** Vitest's default
  environment is now `node`. A test file that needs a DOM (component tests,
  and the few logic tests that measure text or build SVG) says so on its first
  line: `// @vitest-environment jsdom`. Starting jsdom cost about a second per
  file, and most files are pure logic: the suite went from about 17s to 9s.
- **CI's install skips npm's security audit**, which took about a minute of
  every run while it worked through the dev tools' advisories. The audit runs
  weekly instead (`.github/workflows/audit.yml`), and fails only for a high or
  critical advisory in a dependency that reaches users; the full report,
  dev tools included, is printed beside it.
- **`schema.test.ts` is gone.** Its tests built an object and checked the
  values just written into it, so they could not fail. The type check is
  `tsc` in the build, and `schemaConformance.test.ts` checks real documents
  against the JSON Schema.

**Why.** A pull request waited on CI for nearly two minutes, most of it an
audit nobody read on every run. CI still runs on every push and again on the
pull request: the pull-request run is the required check, and it is the only
run a pull request from a fork gets.

## Development Tools Upgraded (2026-10-07)

**Decision.** The test, build and lint tools move up to their current major
versions: Vite 8, Vitest 5 and ESLint 10 (with typescript-eslint 8 and
eslint-plugin-react-hooks 7) and Tailwind 4.

- **ESLint's settings move to `eslint.config.js`**, the format ESLint 9 made
  the default and ESLint 10 requires. It checks the same files with the same
  rules as the old `.eslintrc.cjs`. ESLint's own recommended rules and the
  browser globals now come from two small packages, `@eslint/js` and
  `globals`, which used to ship inside ESLint.
- **The React hooks checks stay at the two the project has used all along**:
  the rules of hooks, and complete effect dependencies. Version 7 of the plugin
  recommends a dozen more, written for the React Compiler; two of them flag 22
  places in the editor (state set inside an effect, refs read during render).
  Each needs its own look, because the fix changes how the component behaves,
  so turning them on is separate work.
- **The Vitest UI is gone** (`@vitest/ui` and `npm run test:ui`). Nothing used
  it, and its server carried a critical advisory.
- **`vite.config.ts` type-checks** again: it takes `defineConfig` from
  `vitest/config`, which knows about its `test` block.
- **Tailwind's settings move into `src/index.css`** (`@theme`), the way
  Tailwind 4 is configured; `tailwind.config.js` is gone. The move was made
  with Tailwind's own upgrade tool, which also renamed the classes v4 renamed
  (`outline-none` is `outline-hidden`, for example). Tailwind's PostCSS
  plugin now ships as `@tailwindcss/postcss`, and `autoprefixer` is gone
  because Tailwind 4 adds vendor prefixes itself. `tailwindcss-animate`
  stays, loaded with `@plugin`.
- **The interface looks as it did, with three small exceptions.** A
  screenshot comparison of eleven views (the editor empty and with a
  document, a selected span, each dialog, the layer menu, reading view, the
  embed, a phone-width window) matched pixel for pixel, apart from these.
  Compatibility rules in `index.css` keep Tailwind 3's border color, button
  cursor and placeholder gray. What changed: native dropdowns lose the
  browser's gray fill and now match the text fields, and `space-y-*` puts
  its gap below each item instead of above, so "More modes…" in Document
  settings sits a few pixels lower and the layer menu is a few pixels
  shorter. Neither was worth CSS to undo.

**Why.** The old majors carried every advisory in the weekly audit's dev-tools
report. All of them were in tools that never reach the browser, but the
report is only useful while it stays short enough to read; after this
change it is empty.

---

## No Corpus Builder: Strata Stays a One-File Tool (2026-10-16)

*Withdrawn 2026-10-31 by "The Corpus Builder Is Planned for Version 2".*

**Decision.** The Corpus Builder, the companion app planned in the early
design sessions, won't be built. Strata stays what it is: a tool for
analysing one recording at a time, with everything about that analysis in
one portable `.strata` file. Gathering many analyses into a corpus, and
querying across them, is left to other tools.

- **This replaces the two "Corpus Builder" entries** under Architecture:
  the companion app itself, and its provisional choice of a personal
  Supabase backend. The question that entry left open, a shared codebase or
  a separate repository, closes with it.
- **What stays:** the file is still built for corpus work. Every analysis is
  structured data, the `work` field still links a `.strata` file to the
  piece it analyses, and `project` still tags files that belong together.
  Any tool that reads the format can use them; the schema reference says how.

**Why.** The corpus work the companion app was meant for is handled by other
tools, so Strata doesn't need to carry it. Without it, Strata keeps needing
no accounts and no backend: an analysis is a file anyone can open, share or
host.

---

## React's Newer Checks On (2026-10-16)

**Decision.** Lint runs the React hooks plugin's full recommended set, not just
the rules of hooks and complete effect dependencies. The two checks that
flagged code when the plugin was upgraded (see "Development Tools Upgraded")
are fixed in all 22 places, and lint now fails on a new one.

- **No ref written while rendering (9 places).** Each was a ref kept up to
  date with a value (the playback engine, the zoom and scroll, the source
  offset, the document for auto-save) so a timer or event handler could read
  the latest. The ref is now written in a layout effect, once React has
  committed the render. Every reader runs in an effect, a timer or an event,
  all of which come after it, so each still sees the value just drawn.
- **No state set inside an effect (13 places).** Most reset a dialog's or a
  field's local state when something changed: a dialog opening, the selected
  marker, a time value, the linked source, a type-picker request. Each now
  notices the change while rendering and sets the state then, which is
  React's documented pattern for this. It also removes a frame in which the
  old value showed. Two read something once at startup (crash recovery, a
  new-analysis link) and now use it as the state's starting value.
- **Behaviour is kept, first mount included.** Where the old effect did
  something on mount (opening the setup dialog from a new-analysis link,
  expanding the Inspector for a selection already made, honouring a
  type-picker request already made), the new code does too.

**Why.** The newer checks catch code that works today but is fragile under
React's concurrent rendering, where a render can be started and thrown away.
Fixing the 22 places once, and keeping the checks on, stops new ones arriving
unnoticed.

---

## A Shorter New Analysis Dialog; Darker Interface Greys (2026-10-24)

**Decision.** The New analysis dialog asks, in order, for Title, Artist,
Source, Tempo (BPM) and Time signature. Everything else (context, composer,
work, home key, cadence marker captions, notes, project, analysis author, sync
offset, and the read-only duration and dates) sits under a folded "Advanced"
section. Document settings is the same dialog with Advanced unfolded.

- **No lead sentence.** "Name the track and link its video or audio" is gone;
  "You can change any of this later" is a tooltip on the heading's info icon.
- **Tempo and meter come up front.** They are what a beat grid starts from, so
  setting them at the start makes drawing to the grid quicker. The tooltip on
  Tempo says so.
- **Context explains itself.** Its helper reads "For corpus analysis: a studio
  recording or a live performance."
- **The source form is one row.** A YouTube / Audio file switch sits beside
  the link field or file button, with a status line under it only when there
  is something to say. Inside the dialog, Unlink is a link at the end of that
  line; the standalone Link source dialog keeps its button row.
- **The source tooltip is rewritten** as "You can swap it any time; the
  analysis stays as it is.", and the Link source dialog's description matches.

**Decision.** The interface's muted text (labels, hints, inactive toggles) is
the secondary slate ink, #475569, instead of #64748b. Placeholders keep their
lighter grey so an empty field doesn't read as filled in. The diagram keeps
its own ink ramp, since it is also the exported figure.

**Why.** Devin started an analysis from scratch and found the dialog hard
going: too much text and space, and fields that matter later (author, notes,
sync offset) shown before the ones that help now. The grey text was too faint
to read comfortably. This amends the 2026-09-27 entries that put the other
fields behind "More details" and set hint text to #64748b.

---

## Quick Setup From the Tempo; a Plainer Grid Menu and Quick Pick (2026-10-24)

*From Devin starting an analysis of Krewella's "Alive" from scratch, with an
eye on demoing Strata to people seeing it for the first time.*

**Decision.** The video starts as the corner mini player, not docked below the
play bar. The dock button still moves it there.
**Why.** Seeing the video the moment an analysis starts confirms the right one
was linked; docked, it was out of view below the fold. This amends "Video
Below the Fold", which kept docked as the default.

**Decision.** While the source is linked and no layer has spans, a **Quick
setup by tempo…** button sits under the "Press Space to play" hint. It opens a
card in place: tempo (the document's, editable there), first downbeat (typed,
or Use playhead), and "a span every N bars". **Fill** starts a beat grid at
the first downbeat unless one covers it, then fills the active layer with a
span every N bars to where the grid stops, in one undo step. The spans are
left unlabelled and untyped.
**Why.** A track as regular as "Alive" has phrases of a known length, and
tapping B at each one through five minutes is slow and daunting for a newcomer
facing an empty diagram. Laying them out from the tempo gets an analyst most
of the way at once. Devin asked for a button rather than the whole card up
front, so the empty screen stays calm.

**Decision.** A selected span inside the grid shows its length in bars in the
Inspector, with − and + buttons that change it by one bar and move every later
boundary in the layer with it. The layer's end stays put: the last span
absorbs the change, and one pushed past the end is dropped.
**Why.** The next thing after a regular layout is the exception: a five-bar
phrase among four-bar ones. Moving one boundary by hand would leave every
later phrase out of step; moving them all with it keeps the regular pattern
after the exception.

**Decision.** The Grid menu shows what fits the state it's in. With no grid it
says what a grid is and offers to set one from the tempo and meter (the
document's, editable there) at the first downbeat, or to tap it in with T.
With a grid it shows "Snap boundaries to" (Off / Beats / Bars), the grid's rows
to edit, and, folded away, how to mark a tempo change or a passage with no
beat. Snapping isn't offered before there is a grid to snap to.
**Why.** Devin, coming back after two weeks: "even as a creator, I don't know
what this is supposed to be". The menu opened on snapping as if a grid
already existed, even when only a tempo had been set.

**Decision.** "Quick entry" and its Off / Type / Shape / Fill switch become a
**Quick pick** button showing the current choice. Its menu says what it does
(a row of choices appears above the spans you select; click one or press its
number) and describes each option. The setting and its storage are unchanged.
**Why.** The bare switch didn't say what it switched, so it meant nothing to a
new user.

**Decision.** The New analysis and Document settings dialog re-copies its
typed fields (artist, tempo, time signature, sync offset) from the document
only when it opens or when one of those values changes, not on every document
change.
**Why.** The media's length arrives a moment after a link is pasted or a file
chosen. That change used to reset the fields, wiping a tempo still being typed.

A guided walkthrough for first-time users is wanted too; it isn't part of
this change.

---

## Click Track and Beat Matching (2026-10-24)

**Decision.** A **Metronome** button in the play bar opens a panel with an
on/off switch and a volume slider. While on, it clicks every beat of the beat
grid over the video or audio, louder on downbeats. A free stretch is silent,
and tempo changes are followed. The volume is remembered in the browser; the
switch is not.

**Decision.** With a grid, the panel adjusts the grid row at the playhead
while it plays:
- **Tempo** in steps of 0.01 or 0.1 BPM, keeping the row's first downbeat in
  place, so the click drifts into or out of line further into the track.
- **Beat earlier / later** by 5 ms, moving the whole row, to line up the start.
- **Downbeat is here** sets the tempo so the downbeat nearest the playhead
  lands exactly on it. Paused on a downbeat two minutes in at 159 BPM, a 20 ms
  error in where it's paused moves the tempo by under 0.03 BPM.

Each has a key that works whenever the metronome is on: `[` `]` for tempo
(Shift for 0.1), `,` `.` for earlier and later (Shift for 25 ms), and `D` for
"downbeat is here". A run of adjustments with under 1.5 s between them is one
undo step. Tempos are kept to a thousandth of a BPM.

**Decision.** The click is scheduled on the Web Audio clock, a little ahead,
from a mapping of audio time to media time that is read from the player every
25 ms. A reading only eases the mapping, since YouTube reports its time in
steps; a jump of more than 0.15 s (a seek) or a change of speed resets it, and
a grid edit drops clicks already scheduled. In a headless test against an
audio file, clicks landed within 12 ms of the beat on the first beat and
within about 3 ms after that.
**Why.** The media can't be driven from the click, nor the click from the
media: a YouTube iframe gives no access to its audio. Scheduling ahead on the
audio clock is what keeps a click steady; following the player is what keeps
it in step after a seek.

**Why.** Devin: tracks made in a DAW have an exact tempo, sometimes a
fractional one (158.9 BPM), and a diagram's bar lines are only right if the
grid has it. Tap-along rounds to a whole BPM (see "Tap-Along Refinements"),
and the Grid menu's typed tempo can only be checked by eye. Hearing the click
against the track shows drift at once, and pinning a far downbeat turns that
into the exact tempo without trial and error. Not meant for freely timed
music, which has no grid to match.

**Decision.** Tap-along keeps rounding to a whole BPM; decimals come only
from the metronome's steps, "Downbeat is here", or typing one in the Grid menu.
**Why.** Devin: a tapped decimal goes off the rails easily. Taps by hand are
too uneven to place a tenth of a BPM, so the whole number is the steadier
starting point, and the metronome refines it.

---

## Typed Phrase Lengths; Quick Pick Fixes and Drawn Shapes (2026-10-24)

*From Devin's analysis of "Alive" after the quick setup merged.*

**Decision.** A span's Length in bars can be typed, not just stepped. Typing 2
makes the span exactly two bars and moves every later boundary by the
difference, as the − and + buttons do.
**Why.** "Alive" has a two-bar silence at 2:15, which put every phrase after it
out of step with a four-bar quick setup. Saying "this is 2 bars" fixes the
rest in one move.

**Decision.** The New analysis and Document settings dialog is wider (32rem),
and Advanced starts folded in both. It opens unfolded only when a link
filled in an advanced field, so that what was filled in is seen before Start.
**Why.** Devin found the dialog cramped, and wanted Advanced folded by default.

**Decision.** In Types mode, Quick pick shows its bar even when it has
nothing to offer yet, with "Choose a library…" and More….
**Why.** In a new file, with no types used and no library chosen, the bar had
nothing to show and so never appeared, and the library chooser lives in that
bar. Quick pick for types looked broken from the first span.

**Decision.** Quick pick's Shapes bar draws each option and groups them:
**Whole** (rounded, square, angled; keys 1–3), **Line** (solid, dashed; keys
4–5), then **Start** and **End** (all five end shapes each, by click). An
option already applied to every selected span is marked.
**Why.** Devin: the shapes should show what they look like, broken down by
whole shape or ends, plus the solid or dashed line. Named buttons ("Elided
start") had to be read and imagined. The ends go without number keys because
there are fifteen options and nine keys; the whole shape and line are the
common first pass.

**Decision.** Every popover closes on a press anywhere outside it, including
on the diagram. A press inside a panel opened from it (a colour picker, a
list) keeps it open; the trigger still toggles it.
**Why.** Radix leaves a popover open when the outside click is handled and
stopped, which every span does, so clicking the diagram never closed a menu.
Devin hit it with Quick pick; the Grid, Metronome and layer menus had it too.

---

## Group Spans Into Another Layer (2026-10-24)

**Decision.** Spans can be grouped into one span on another layer. With
several selected, **Group into…** in the Inspector lists the other form layers,
the one just above first, each with what grouping there would do ("fits", or
"replaces 2 spans, cuts 1 back"), plus a new layer just above. The new span is
blank, covers the whole selection, and is selected for labelling. With one
selected, **Copy up** copies it whole (label, type, look) to the layer just
above, or a new layer if there is none. Right-click offers both for the layer
above.
**Why.** Devin: building sections from phrases meant redrawing every
section boundary by hand on a second layer.

**Decision.** The one-click actions (Copy up, Group into the layer above)
never cut or replace spans. Where the layer above has one in the way they are
greyed out with the reason, and Group into… is the way to overwrite, with the
effect shown first.
**Why.** Copying up over an existing section silently cut it back in testing.

**Decision.** The grouped span becomes the **parent** of the spans it came
from, using the existing `parentId` field (Copy up: the original's parent is
the copy). A parent and its children move their shared boundaries together.
A drag, a typed time, Fit to the grid or a change of length in bars that
moves a boundary where a parent and child meet moves the boundary at the same
moment in the other layer, neighbours included, through any number of levels.
Inner boundaries of the children move alone, and split and merge leave links
alone. The Inspector shows the link ("Part of Verse in Sections", "Groups 4
spans in Phrases") with **Unlink**, which clears `parentId`. The read-only
"Parent" ID in the More tab is gone; the link line replaces it.
**Why.** Devin: "if it's intentionally grouped, if they make a small tweak to
one boundary they only want to do it once", with a way to break the link.
Reusing `parentId` instead of adding a field was Devin's choice: grouping
phrases into a section is the hierarchy that field was reserved for (see the
v1.5 picker entry above), and it adds nothing to the schema. The cost,
accepted: unlinking also drops the hierarchy claim.

The file format is unchanged; the schema reference now says what sets
`parentId` and what it does in the editor. Devin asked for a later review
of the schema, to check that recent quick edits haven't added anything
needlessly.

---

## Lyrics Show in the Editor (2026-10-24)

**Decision.** Lyrics are on by default, in the editor's commentary stack as in
the reading view; turning them off is still remembered in the browser. The
editor's Lyrics and Hide commentary buttons move from the top-right corner to
the top of the stack, and the stack keeps a right margin the width of the
corner mini player while it shows.
**Why.** Devin: lyrics need to show in the commentary view, not only the
reading view. They were off by default, and since the video became the corner
mini player by default (see "Quick Setup From the Tempo"), it sat over the
only button that turned them on. Nothing may be drawn over the player, so the
controls and text move out from under it instead.

---

## Muted Fills; Same Label, Same Fill; Legible Text on Any Fill (2026-10-24)

**Decision.** The colour palette gains a **muted** shade for each hue family,
offered first: the colour picker's top row, and Quick pick's eight fills
(blue, teal, green, amber, red, magenta, violet, slate). Deep and bright stay
in the picker for emphasis. Bright violet moves a step darker (#8b5cf6 to
#7c3aed) so text on it can reach 4.5:1. The palette lives in
`lib/palette.ts`, shared by the picker and Quick pick.
**Why.** Devin found Quick pick's fills samey (four of eight were blues and
greens), and asked whether a diagram's fills should be muted rather than
bold. Soft tints with well-separated hues read as categories in a figure
without fighting the brackets and labels. This amends the 2026-06 palette
entry, which offered deep and bright only.

**Decision.** Text on a filled span (an inside label or annotation) uses the
usual ink while it reaches 4.5:1 against the fill (WCAG AA), else a deeper
ink (slate 900) or white, whichever contrasts more. Contrast is measured
with WCAG relative luminance. Every palette colour now passes for both label
and annotation ink, tested in `src/test/palette.test.ts`.
**Why.** Devin: text over a darker fill needs an accessible colour. Deep
fills already got white, but a rough brightness threshold gave mid-tone
fills (bright cyan, teal, orange) white text at under 3:1.

**Decision.** With a span selected whose label other spans in the same layer
share, the Shape & color tab offers **Use this fill on all N “label” spans**,
one undo step. It is limited to the same layer, so a "Chorus" section and a
"Chorus" phrase stay independent.
**Why.** Devin asked for a way to colour every span with the same label alike.

**Decision.** Quick pick's Fills and Shapes rows end with **More…** (or "/"),
as Types already did. Fills opens the Inspector's Shape & color tab with the
Fill picker open; Shapes opens that tab.
**Why.** Devin wanted a way from the quick row to the fuller menu.

---

## To End (2026-10-24)

**Decision.** A span can be run to the end of the track in one step, removing
the spans after it in its layer: **To end** beside the End time in the
Inspector (shown unless the span already ends the track) and **Extend to the
end** on right-click. Removed spans' commentary survives, anchored to their
times.
**Why.** Devin: a quick setup by tempo lays phrases to the end of the track,
but a track whose ending isn't metered leaves extra phrases there, which had
to be deleted one by one before the last real one could be stretched out.

---

## Quick Pick Colours, and a Colour-Blind Safe Switch (2026-10-24)

**Decision (amends "Muted Fills" above, same day).** Quick pick's eight
fills are seven muted hues round the wheel and a warm grey: coral, orange,
yellow, green, seafoam, blue, violet and stone (option C of five compared).
The full picker's families are red, orange, yellow, green, seafoam, cyan,
blue, violet, magenta, slate and neutral, each muted, deep and bright;
teal and amber give way to seafoam and yellow (files that use them keep
them). The grey is for passages to keep quiet, so the colours keep their
meaning.
**Why.** Devin found the picker missing a seafoam green and a true yellow,
and wanted the quick palette thought through. Five options were compared on
a mock analysis with a colour-blindness preview; Devin chose C, and D for
the switch below.

**Decision.** A **Colour-blind safe colours** switch (Document settings, and
a chip in the reading view's header) draws each quick fill as its
counterpart in a colour-blind safe set: lighter tints of the Okabe–Ito
palette, slot for slot (coral → vermilion, seafoam → sky, stone → grey …,
option D). It changes what is drawn, not the file: the file keeps the quick
fill, so turning it off brings the colours back, and a file is never stuck
in one set. It is a viewer's preference, remembered in the browser. Quick
pick, the colour picker and the Inspector's swatches show the safe colours
while it is on, and an export made then uses them. Other colours are drawn
as they are.
**Why.** Muted colours lose most of their difference for the common kinds
of colour blindness: in the preview, coral, orange and green all became
similar tans. Devin asked to ship both sets with a switch that flips them.
A viewer's switch, not a document setting, because the reader who needs it
is often not the analyst who made the file.

Devin also raised a small set of muted fill patterns (hatching, dots) as a
second cue that doesn't rely on colour. That would add a field to the file
format, so it is proposed separately.

---

## Fixes From a Real Analysis: Stray Type List, Bar Over the Inspector, Untitled Spans (2026-10-24)

*Found by Devin working on "Scary Monsters and Nice Sprites".*

**Decision.** Quick pick's request to open the Type list (`/` or More… on
Types) is a one-shot flag the list takes up and clears, as the Fill picker's
request already was, and a change of selection drops any request not yet
taken up.
**Why.** The request was a counter, and the Type list opened whenever it
appeared with the counter above zero. After one use of `/`, it popped open on
every later mount (deselecting, then selecting a span) whatever Quick pick was
set to, which looked random.

**Decision.** The Quick pick row stays within the diagram's width; it no
longer runs over the Inspector beside it.
**Why.** For right-hand spans, the wide Shapes row was kept inside the
window, which put it over the Inspector's fields.

**Decision.** An unlabelled, untyped span has no heading in the commentary
stack (the layer name and times only) or in the commentary export (the time
only). "Untitled span" is gone.
**Why.** Devin: untitled spans should show nothing there.

---

## Fill Patterns (2026-10-24)

**Decision.** A span can carry a faint **fill pattern**: hatch, cross-hatch,
dots or horizontal lines (`Span.fillPattern`, optional; absent means none).
The marks are drawn in a darker shade of the fill as shown (about 40%
darker, at 70% opacity), so the texture stays tone-on-tone and follows the
colour-blind safe switch. A span with no colour gets the faint ink. The
pattern sits on the fill and under the outline, so no mark crosses the
bracket line. It is offered in the Inspector's Shape & color tab (one span or
several) and after the colours on Quick pick's Fills row, by click. Merging
keeps the first span's pattern, as for the line style.
**Why.** Devin: a small, muted set of patterns would help where colour
can't, and muted colours lose much of their difference for colour-blind
readers. Four patterns were Devin's choice over three, with marks in a darker
shade of the fill over faint ink.

A new optional field, so no format version bump (the versioning policy
above): the schema, `src/types/strata.ts` and the schema reference say what
it is. Older builds ignore it and draw the plain fill.

---

## Backspace No Longer Deletes Spans (2026-10-24)

**Decision (amends "B in an Empty Stretch; Shift+B; Fit to the Grid").** Only
the Delete key removes the selected spans or marker; Backspace does nothing
to them. The Delete button in the Inspector and on right-click are unchanged.
**Why.** Devin was erasing an annotation, a press landed outside the field,
and Backspace deleted the whole span. Backspace is the key for erasing text,
so it is pressed often near fields; Delete is a deliberate reach.

---

## Copy and Paste Between Spans (2026-10-24)

**Decision.** Ctrl/⌘+C copies the selected span; Ctrl/⌘+V pastes parts of
it onto every selected span, one undo step. By default the label and type
paste. The Inspector's **Paste** menu adds annotation, commentary, lyrics,
fill colour, pattern, and shape and line (caps, boundary types and line
style); the choice is remembered in the browser and the keys use it too. The
Inspector also has Copy and Paste buttons (Paste "onto all N" for several
spans). The clipboard is the app's own and lasts the visit. Text fields, and
selected page text, keep the usual copy and paste.
**Why.** Devin: copying labels and types between spans, with an easy way to
take more along, would save a lot of entry.

---

## Copy and Paste Several Spans (2026-10-24)

**Decision (amends "Copy and Paste Between Spans").** Copy takes every
selected span, in time order. One copied span still pastes onto any number
of selected spans; several paste onto the same number, paired in time order
whatever order they were picked in (first copied to first selected). A
different number is refused: Paste is greyed out and the Inspector says how
many to select. The Inspector's Copy reads "Copy N" for several.
**Why.** Devin wanted to copy a run of spans and paste it onto another run,
matching one for one, such as a repeated verse's phrase labels.

---

## Commentary in Markdown, Edited in Place (2026-10-24)

**Decision.** Commentary text is Markdown, rendered with **react-markdown**
(a new dependency, 10.1.0, approved by Devin): paragraphs, bold, italic,
code, headings, bulleted and numbered lists, quotes and web links, plus
Strata's own `[[slug]]` links, which become internal links. Text written
under the old format (bold, italic, `[[slug]]`) reads the same.
**Why a library.** Devin asked why not. A hand-written parser would get
Markdown's edge cases (nested lists, escaping, a `*` that isn't emphasis)
partly wrong; react-markdown renders straight to React elements and never
renders raw HTML, so shared files need no sanitiser. It adds about 39 KB
gzipped to the app (206 to 245 KB); the HTML export renders the same
Markdown through react-dom/server, loaded on demand as the figure export's is.

**Decision.** Only plain elements are drawn: raw HTML is never rendered, an
angle bracket outside code shows as typed, images are dropped and unsafe link
schemes are removed. Web links open in a new tab.
**Why.** Commentary arrives in files other people share. A shared file
shouldn't run anything, load anything from elsewhere, or silently lose text:
in testing, "Loud <and> proud." lost a word to the HTML rule.

**Decision.** Commentary is edited in place in the stack above the diagram
(editor only): Edit or Add commentary on hover, or a double-click, opens a
text box with a Markdown toolbar (bold, italic, code, heading, lists, quote,
a span and marker link picker, symbols) and Ctrl/⌘+B / I. While it is open
the stack holds at the moment editing began, so playback can't swap it away.
It edits the same text the Inspector shows. Passage commentary, which had its
own small text box, uses the same editor.
**Why.** Devin: commentary shouldn't be stuck in the Inspector. Writing
beside the music, where it will be read, is the natural place. Devin chose a
Markdown text box over WYSIWYG editing.

---

## Schema Review: Three Fields Cut (2026-10-31)

*From a review of the format after the late-October run of quick features,
which Devin asked for "to make sure that not too much was needlessly created".
The run added one field, `Span.fillPattern`, proposed on its own and kept.
Markdown commentary changed what `AnalysisBlock.text` holds without the format
files saying so; they do now.*

**Decision.** File format 2. Three fields are removed, and dropped from a
version-1 file when it is opened (`MIGRATIONS[1]` in `src/lib/migrations.ts`):
- **`sharedTimePoints`.** The app never wrote to it: `syncLayerTimePoints` had
  no caller and no widget had a `contributeTimePoints`. The bar-level points it
  was to hold were replaced by `beatGrid` (2026-09-29), and the boundary points
  are already in each layer's spans, so a stored copy could only fall out of
  step. The Shared Time Point Pool decision stands, recast: the pool is
  computed from the layers, never stored (`widgets/_contract.md` §1.3). Point
  markers now snap to the span boundaries of every visible layer, as their code
  comment always said; the seek bar's ticks for labelled pool points, of which
  there were none, are gone.
- **`FormDiagramData.hierarchicalEnforcement`.** Always false and never read.
  Since 2026-06-22 the feature, if built, is a rule across layers, so its
  setting won't live on one layer's data.
- **`confidence`** on spans and point markers. Devin: cut. It was not drawn or
  queried, and on 2026-10-02 he leaned towards cutting it. The demo's values
  (25 spans and a marker marked approximate) go when it is opened. Boundary
  types stay; they never depended on it.

An older build of Strata opens a version-2 file with its "newer version"
notice and fills in the fields it expects.

**Decision.** A colour may be `"none"` (span `fillColor` / `strokeColor`, layer
`fillColorDefault` / `strokeColorDefault`).
**Why.** The colour picker's No color has written `"none"` since 2026-06-30,
and the schema's hex pattern rejected it, so the app saved files its own schema
called invalid.

**Decision.** `Span.notes` is described as what it is: the analyst's working
note, shown only in the Inspector.
**Why.** All three format files called it "tooltip only"; there is no tooltip.

**Decision.** **Copy up becomes Copy to layer…**: any other form layer, above
or below, or a new layer just above or just below, with the same preview of
what it would replace or cut as Group into…. Right-click opens the same picker
in the Inspector. Of a span and its copy, the one on the **higher layer is the
parent**, so a copy made down is the original's child. The copy no longer
carries the original's `mergedFrom`.
**Why.** Devin needs a copy down too: "copy to layer and forget the
directionality". The parent rule follows the stack's order (top = coarsest,
`widgets/form-diagram.md` §5.4), so shared boundaries stay linked whichever way
the copy went. A copy isn't the product of a merge, so it can't claim one.

**Decision.** When a parent goes, its children follow. Merging a parent hands
its children to the merged span, found through its `mergedFrom`. Deleting it,
deleting its layer, or removing it with To end, a change of length in bars, or
Group or Copy to layer over it unlinks them (`repairParentLinks`,
`src/lib/linkedBoundaries.ts`).
**Why.** In testing, merging or deleting a section left every phrase in it
pointing at a span that no longer existed. A change of length in bars that
drops a span off the end of its layer now also keeps that span's commentary,
as every other removal already did.

Splitting a parent: see "Splitting a Parent" below.

**Decision.** The descriptions in the schema, the types and the reference are
rewritten against what the app does: commentary is Markdown; `bpm` and
`timeSignature` are the starting tempo and meter, which the grid's segments
take over once there is a grid (they stay: a tempo is needed before the first
downbeat is known); `Layer.position` is reserved; `rendering`, `derivativeOf`,
`project` and a vocabulary term's `color` are kept but nothing sets or draws
them yet; `absent` has its switch. Stale claims (the Corpus Builder, span-type
UI "in v2", arcs, a "BPM grid utility") are gone. The reference gains a Format
versions section.

Still open: whether to bring the two
bundled sample files (`public/demos/alive.strata`, `schema/example.strata`) up
to version 2, which they reach on opening anyway; and whether `position`,
`derivativeOf` and `project` stay.

---

## Splitting a Parent (2026-10-31)

**Decision.** Splitting a span that has children (B, the Boundary button,
Split, or Split at playhead):
- **Snaps to the children.** A split within half a second of a boundary
  between its children moves onto that boundary, so no child is left
  straddling the split. Further away, it stays where it was placed.
- **Children follow their place.** Each child then belongs to the half that
  holds most of it (the left half on a tie); the left half keeps the span's
  id, so the children under it are unchanged.

A span cut back or cut in two by Group or Copy to layer follows the same rule:
its children go to the piece that holds most of them, or are unlinked if no
piece is left over them. A span with no children splits exactly as before.
**Why.** Devin chose these from five options (children follow their place;
split the children too; snap to a child boundary; unlink all; refuse the
split). Before, every child stayed with the left half, so phrases under the
right half claimed a section that no longer covered them. Half a second is
about the slack in pressing B by ear; a split deliberately inside a phrase
still works, the phrase going with the larger part.

---

## Choosing What Copy to Layer Takes (2026-10-31)

**Decision.** Copy to layer… has a **What to copy** checklist under its list
of layers: label (with short label and link name), type, annotation, key
area, colours, pattern, shape and line (end shapes, boundary types, line,
drawing order), lyrics, notes and commentary. Lyrics, notes and commentary
start unticked; everything else starts ticked. The choice is remembered in the
browser, like the Paste menu's. A copy never takes the original's merge
record, and its parent link is set by the layer it goes to.
**Why.** Devin: what copies should be a choice, with lyrics and notes off by
default, since a copied span shows them a second time at the same moment. The
copy's parts follow the Paste menu's, so the two read alike.

---

## The Corpus Builder Is Planned for Version 2 (2026-10-31)

**Decision.** "No Corpus Builder: Strata Stays a One-File Tool" (2026-10-16) is
withdrawn. A Corpus Builder, for gathering many `.strata` analyses and asking
questions across them, is planned for **version 2**. The beta stays a
one-recording-at-a-time tool.
- **The earlier Corpus Builder entries stand** as recorded: the backend choice
  is still provisional, and whether it is a separate app or part of Strata is
  open until the work is taken up.
- **Nothing in the format changes.** `work` and `project` stay the fields a
  corpus groups files by, which is why the schema review kept them.
**Why.** Devin, 2026-10-31: "corpus builder is still planned but that's a v2
and I'm in beta". An unmerged entry of 2026-10-17 on another branch said the
same without a version; this one replaces it.

---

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

*From the maintainer: "We're going to run out of keys if we consider all
widgets so we need a functional 'I'm editing this widget' feature to give more
flexibility (and clearly showing it too!)"*

**Decision.** One widget at a time is **the widget being edited**
(`uiStore.activeWidget`). A click anywhere in a block makes it the one, and so
does selecting something in it. Its frame takes a 2 px outline in the ink
colour and an **Editing** tag beside its name; the others keep their plain
frame. The tag shows only when there is more than one block to tell apart.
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

