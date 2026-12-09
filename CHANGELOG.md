# Changelog

All notable changes to Crew are documented here. Crew is a macOS menu-bar app for
running and supervising multiple AI CLI agent sessions at a glance.

## 0.7.15 — 2026-12-09

### Fixed

- **Clicking outside sidebar search dismisses it.** A floating navigation pane
  retracts too, without stealing focus from the control you clicked. Pinned
  sidebars stay open, and moving the pointer away does not interrupt typing.
- **Loading a saved set no longer replaces an existing session.** Running
  agents keep their terminal, input, and shutdown ownership instead of becoming
  invisible background processes. Sleeping sessions keep their current notes
  and workspace memberships, including on repeated set launches.
- **Restart preserves conversation continuation.** Legacy Copilot sessions and
  resumed Claude sessions keep their continuation flags across repeated
  restarts instead of opening a new conversation.

### Changed

- **The sidebar toolbar keeps related controls together.** Focus/Grid and Sort
  sit on the left. Search leads the right-aligned action group, followed by
  Broadcast, Activity, Tracker, New Window, and Settings. On narrow sidebars,
  that action group wraps together onto a second right-aligned row.

## 0.7.14 — 2026-11-03

### Fixed

- **Copilot's "Allow All" mode no longer triggers a false approval request.**
  Crew also ignores ordinary output quoting that label. These false requests
  could repeatedly show and hide the approval bar, resizing the terminal and
  causing vertical flicker. Actual approval questions remain recognized.

### Added

- **Search the sidebar by session name, tag, folder, or agent preset.** The
  leftmost toolbar button opens the search field. Matching hidden sessions are
  revealed without changing your saved sidebar preferences.

### Changed

- **Flicker diagnostics identify the terminal text canvas separately from its
  overview ruler.** They distinguish CSS layout from drawing-buffer size and
  no longer infer a fit-loop cause from backing-buffer changes alone.

## 0.7.13 — 2026-10-21

### Fixed

- **Restart keeps your session in place.** The restarted session retains its
  conversation ID, workspace membership, tag, description, and roster position
  instead of appearing to disappear. Late output and exit notifications from
  the old process cannot change the replacement session.
- **Session errors now show the agent's last output.** The error card includes
  up to 12 recent non-blank lines alongside the exit code, so authentication
  failures and other explanations remain visible without searching scrollback.
  The buffer is bounded even when an agent prints no newlines, handles progress
  redraws across output chunks, and clears when the session restarts.

### Changed

- **Flicker diagnostics distinguish the first canvas from the window-wide
  total.** An unrelated canvas resize no longer automatically blames the
  terminal fit loop. This improves investigation; it is not a claim that the
  remaining flicker is fixed.

## 0.7.12 — 2026-10-08

### Fixed

- **The screen no longer jitters while a session waits for approval.** This is
  the one the last six fixes were aiming at, and this time it was measured
  before it was fixed rather than after.

  The frame-rate geometry census added in 0.7.11 caught it on its first
  capture. Every oscillation was height-only — the terminal's height moved, its
  width and the window and the display scale never did — and it happened about
  twice a second rather than every frame. A paint bug would have looked like
  hundreds per second and would not have cared which dimension it moved. A row
  count changing looks exactly like this.

  Crew treated any output from an agent as proof it was working. Copilot CLI
  and Claude Code draw a whole screen at a time and keep repainting it while an
  approval prompt sits there unanswered, so each repaint said "working", and
  Crew then noticed the same unanswered prompt a moment later and said "needs
  approval" again. That is the APPROVE/WORKING toggle in the nav, about once a
  second.

  It was not only a badge. The approval bar sits directly above the terminal,
  so every toggle took its height away from the terminal and gave it back, and
  the terminal recalculated how many rows fit each way. The grid gained and
  lost a row roughly twice a second, which is why the cursor dropped below the
  bottom edge of the pane and came back.

  A prompt that is still on the screen is still your turn, so output that
  leaves it showing no longer counts as the agent getting back to work. Nothing
  about answering changes: approving, denying or typing moves the session to
  working on the keystroke, as before.

## 0.7.11 — 2026-10-07

### Fixed

- **Links printed in a session are clickable, including ones that wrap.**
  Only two kinds of text were ever clickable: a hyperlink an agent explicitly
  marked as one, and a path to a file Crew can preview. A plain address printed
  as text was not, so whether a link worked came down to which CLI printed it,
  which is why it looked random. Any address is now a link. A link wide enough
  to wrap is one link across both rows rather than two halves that each match
  nothing — the case you hit most, because the links agents print are long.

  `http://localhost:5173` and `http://127.0.0.1:3000` are included. The obvious
  rule for recognising an address wants a dot in the host, which would have
  rejected exactly the links a dev server prints.

### Changed

- **The flicker census now measures geometry at frame rate.** The previous
  census ran through 36 minutes of live jitter and recorded four changes, two
  of them at startup. That is a real answer: nothing is mounting, remounting,
  swapping renderer, or moving between buffers while the screen jitters. It
  could not see the jitter itself for two reasons — it counts how many things
  exist, and a jitter is a thing that stays put and moves a few pixels; and
  four samples a second cannot see a wobble that happens sixty times a second,
  it just samples the same value twice and reads still. Counting now happens in
  the window at frame rate, and a value that comes back to where it was is told
  apart from one that moved and stayed. Diagnostic only, off unless
  `CREW_FLICKERLOG=1` is set. No fix yet — the measurement comes first.

## 0.7.10 — 2026-10-06

### Fixed

- **Stray colour codes like `2;164;117;249m` no longer appear mid-session.**
  Text that should have been an instruction to the terminal was being printed
  as characters instead. Two separate mechanisms did it, and both are fixed.

  A session you have not looked at in a while is rebuilt from a replay of its
  recent output. That replay is bounded at 64 KiB, and the bound has to fall
  somewhere — when it fell inside an escape sequence, the surviving half
  stopped being an instruction and became text. The same code already guarded
  this hazard for emoji and other surrogate pairs, but not for escapes.
  Whether a replay opens mid-sequence cannot be judged from what survived,
  because `2;145;152;161m` is also perfectly ordinary text, so it is now judged
  from what was discarded.

  The second mechanism needs no threshold at all. When a session is retired,
  a snapshot of the screen replaces the replay. A snapshot cannot contain a
  sequence the terminal has only half-consumed — that is parser state, not
  anything drawn on screen — so the first half was lost while its continuation
  waited in the replay, and the rebuilt session printed it. Crew now tracks the
  fragment the terminal is part-way through and hands it to the replacement, so
  the sequence completes instead of printing. Both terminal pools were affected.

### Added

- **Scroll and flicker diagnostics.** With `CREW_FLICKERLOG=1`, Crew's census
  now also records whether a pane is stuck in the alternate buffer (where there
  is no scrollback to scroll) and how many decoration rows are positioned to
  swallow wheel events. Reports that "scrolling stopped working" have at least
  three distinct causes, and this separates them from one capture rather than
  another round of fixing an unobserved cause.

## 0.7.9 — 2026-10-05

### Added

- **Pick a session's folder instead of typing it.** The working directory now
  has a native folder chooser, the projects you launch in most come back as
  one-click chips, and naming a session after a project you have used before
  fills the directory in for you. This was not a polish problem: there was no
  directory picker anywhere in Crew, so setting a working directory meant
  typing an absolute path into a bare text box, and the "recent directories"
  store had no code path that ever wrote to it, so it could never fill. An
  agent started in the wrong directory cannot see your code, which makes this
  the difference between a working session and a useless one.

- **Crew offers to resume instead of silently duplicating.** Starting a session
  that matches one you already have — same label, same folder, or both — now
  says so and offers to reopen the existing session with its conversation
  intact. Starting over throws that context away, so resume is the main action
  and `Create a new one anyway` is the alternative. The offer reopens the
  session even when it had aged out of the visible roster, which is exactly
  when you are most likely to forget it exists and start again from scratch.

- **A real archive for finished sessions.** `Archive Current Session` takes a
  session off the roster and out of launch restore while keeping its
  conversation; `Open Archive` lists what you have put away, with Restore and a
  permanent Delete. Crew already had something called archiving, but it only
  removed a session from every workspace and left it fully live — true of most
  of the roster — so this is a genuine lifecycle with an exit rather than a
  second way of hiding things. Delete is the only irreversible action in Crew
  and confirms first.

- **Opt-in usage insights, and a panel that shows them to you.** Crew can count
  how you work — sessions started, prompts submitted, which view you live in,
  time spent in a session, whether you took a resume offer — and show it back
  under `Your Usage`. Off by default and silent while off: until you switch it
  on it records nothing and does not even create the file. Counts and durations
  only, enforced by the format rather than promised: nothing in it accepts free
  text, so your prompts and terminal output cannot be recorded even by
  accident. Nothing is sent anywhere — there is no analytics dependency and no
  network call — and you can read the file at the path Crew shows you, or wipe
  it in one click. Wiping does not switch it off, and switching it off does not
  wipe it.

### Fixed

- **An archived session could come back from the dead.** Archiving added the
  session to the archive without removing it from the live list in the same
  write. The live list is rebuilt shortly afterwards, so this was invisible in
  normal use — but quitting Crew in between would restore the session on next
  launch while it also sat in the archive. Both lists are now written together.

### Changed

- The privacy policy and field guide now describe usage insights explicitly.
  Crew still never sends anything anywhere, and that claim was re-verified
  against the source, but "no usage tracking" was no longer precise once you
  could switch on a local counter, so the site says what is actually true.

## 0.7.8 — 2026-10-02

### Fixed

- **Dragging files into a session works again.** Crew paused background work by
  unmounting the whole terminal whenever no Crew window was focused. The file
  drop target lives inside that terminal — and you cannot drag a file out of
  Finder without Crew losing focus, so the drop target was guaranteed to be
  gone at the exact moment the drop landed. Dropping files could never work,
  rather than working intermittently. The terminal now stays mounted.

- **Scrolling back through a session is no longer undone.** The same pause also
  retired every pooled terminal, including the one on screen, and resuming
  rebuilds the buffer by replaying a scrollback snapshot — which discards the
  viewport position. For a menu-bar app that loses focus constantly, scrolling
  up and glancing anywhere else snapped the pane straight back to the bottom.
  Suspension now releases only terminals that are **not** attached to the
  document, so background sessions are still freed (which is where the cost
  was) while the pane you are working in survives untouched. Its output keeps
  flowing straight into it while you are away, rather than accruing in a tail
  that would have to be replayed into a parser that missed the first half. The
  one cost taken back is GPU memory: a grid of tiles now holds its WebGL
  contexts across blur instead of releasing them with the emulators.

- **The specialist agent output panel no longer fights you.** It forced the
  view to the tail on every streamed chunk, so scrolling back through a running
  agent's output was impossible. It now autoscrolls only while you are already
  parked at the bottom, matching the Transcript pane.

### Changed

- **The release-script tests no longer fail at random.** They shell out to bash,
  and the publication cases take ~2.8s each with a machine to themselves — but
  under the full suite's ten-way file parallelism the slowest stretches to
  **6.3s**, past vitest's 5000 ms default per-test timeout, with a second at
  5.2s. That is the reported "two failures in one run, then 34/34 green in
  isolation" exactly. Worse, `spawnSync` reports a killed process as
  `status: null`, so a starved run surfaced as an ordinary assertion mismatch
  and read as a script bug. Both budgets are now generous, named and explained,
  and every script spawn goes through one helper that raises a *timeout* error
  naming the budget. Six call sites that had no spawn timeout at all are covered
  too. Three consecutive full-suite runs: 1531/1531.

- **`node_modules` is no longer tracked by git, and worktrees have a script.**
  A full install is about a gigabyte and carries a downloaded Electron binary,
  so worktrees share one install through a symlink — but that symlink was
  *committed*, pointing at a path that was never populated. Every fresh worktree
  therefore failed with `vitest: command not found`, repointing it by hand left
  the tree dirty (which `publish.sh` refuses to release from), and `.gitignore`
  could not help because `node_modules/` with a trailing slash matches only a
  real directory. `npm run deps` now links a worktree at a complete install,
  and refuses to adopt one that has packages but no Electron binary — the state
  in which `npm test` passes and `npm start` dies with an opaque `ENOENT`.

### Fixed

- **Terminals opened before the web font loaded could keep the fallback's
  metrics.** xterm re-measures character size only when the grid actually
  changes size — its other re-measure paths require the cached size to be
  invalid (zero) or the device pixel ratio to change, and a pane that measured
  the fallback successfully has a perfectly valid size. So when a pane created
  before JetBrains Mono arrived re-fitted on `document.fonts.ready`, it computed
  rows and columns from stale metrics; if that proposal matched the size the
  grid already had — the steady state, once the initial fit converged — nothing
  re-measured and the pane stayed on the fallback's cell height until something
  else resized it. Both terminal paths now force a re-measure before re-fitting.
  It is gated twice: on the pane actually having opened on fallback metrics, and
  on the real font having since arrived, so once the font is cached — the common
  case after first run — it is a pure skip.

### Changed

- **The fit loop is now a single shared routine.** `TerminalView` and the xterm
  engine carried near-identical copies of the measure-resize-remeasure loop;
  both now call `runFitLoop`. Its structure makes "returns null when nothing was
  applied" a property of the shape rather than of a branch, and its comment
  corrects the old rationale: xterm sets the viewport scrollbar width once in its
  constructor and never re-measures it, so the second pass exists for the DOM
  renderer's rounding, not for the scrollbar.

## 0.7.7 — 2026-10-01

### Changed

- **Calm working animation is now on by default.** Each working session's mascot
  used to run a 1.5s bob-and-scale loop, independently phased, so a roster of
  many working sessions read as constant jitter rather than as a signal. The calm
  animation — a slow opacity pulse with no transform — is now the default, which
  also drops a `will-change: transform` compositor layer per working session.
  Existing installs are migrated once (`2026-10-calm-motion-default`); turning
  the lively animation back on in Settings sticks, because a migration is
  recorded and never re-runs.

### Fixed

- **Terminal text no longer jumps a row up and down while a pane sits still** —
  most visibly every time you clicked away from Crew and back. Crew caps a
  terminal's rows at `contentHeight / cellHeight`, and read that cell height
  from whichever renderer xterm had live. The two do not agree: the WebGL
  renderer reports `device.cell.height / dpr` exactly, while the DOM renderer
  rounds at the canvas and divides back out by the row count
  (`round(device.cell.height * rows / dpr) / rows`). So the divisor moved for
  two different reasons — macOS drops every WebGL context when the window is
  occluded, so each focus cycle swapped the renderer twice; and the DOM value
  depends on the row count it is being used to compute, which at some pane
  heights has no fixed point at all (a reading taken at 24 rows clamps to 25,
  and the reading taken at 25 rows clamps back to 24, forever). Each flip
  resized the PTY and made the agent redraw a row taller, then a row shorter.
  The clamp now divides by a renderer- and row-independent cell height.
  Measured scope: with JetBrains Mono loaded the numbers come out even and this
  could never happen; a pane whose cell size was measured before the webfont
  finished loading sits on the fallback metrics, where it can.

## 0.7.6 — 2026-10-01

### Fixed

- Every visible terminal going black when the Crew window lost focus, and coming
  back mispainted. macOS drops GPU contexts for an occluded window — across the
  whole renderer at once, which is why it was never one pane but all of them.
  xterm's WebGL renderer answers that loss by asking the browser to restore the
  context and waiting three seconds before giving up, and a lost context paints
  nothing, so every accelerated pane went black for those three seconds on each
  click away. Crew now drops to the DOM renderer the instant the context goes,
  rather than waiting to find out whether it comes back: correct text beats a
  GPU round-trip.
  Acceleration is not given up for good: a demoted terminal takes its context
  back the next time the window comes to the front, so a click away no longer
  costs GPU rendering for the rest of the run.
- Terminal text stranded in a narrow column of a much wider pane, with the
  agent's status line and rules stopping well short of the right edge. A pane
  measured while the layout was still settling committed that wrong-but-plausible
  width to the PTY, and nothing ever revisited it: panes re-fit when their size
  changes, and this one's size never changed again, so the agent drew to the
  wrong width for the rest of the run. Crew now re-measures a pane whenever its
  own layout transition ends and whenever the window comes back to the front —
  moments when layout has settled — and forwards the result only when it
  actually differs. Output drawn before the correction keeps its old shape in
  the scrollback; **Repair session rendering** in the command palette still
  forces a full redraw.

### Added

- **Calm working animation** (Settings). The working mascot bobs up and down to
  mark a live session, which reads as flicker once a dozen sessions are working
  at once and a dozen bobs run out of phase. Turning this on keeps the working
  signal but carries it with the slow opacity breathe instead of movement.

### Changed

- **Conductor UI no longer appears in workspaces that have no conductor.** Its
  empty state — a bar offering "New conducted workspace…" — used to float over
  every ordinary workspace, which put conductor controls in front of people who
  were not using one and made "which workspace would this even belong to" an
  open question. Whether a workspace is conducted is now decided once, when it
  is created, and a standard workspace shows none of it.
- **Choosing a conducted workspace moved into the add-workspace flow**, which is
  where choosing a kind of workspace belongs. Naming a workspace and pressing
  Add now asks whether it is standard or conducted; conducted also asks where
  the repository is and what the work actually is, then opens straight into a
  session named "<Workspace> - Conductor" carrying that brief. Loading a plan
  and composing a roster by hand are still there, now inside the conducted
  workspace they apply to.

### Fixed

- A new conducted workspace dropped you into its conductor with no conductor
  panel. Opening the new session only ever *cleared* the workspace filter, so
  the workspace that had just been created was never the active one — and
  conductor UI appears only inside an active conducted workspace. Creating one
  now makes it active and selects its conductor directly, by the id the session
  it created came back with rather than by hunting for it in a roster this
  window has not been sent yet.
- Typing a workspace name that already exists no longer throws away the whole
  form. A duplicate (or blank) name is refused before the dialog opens, the
  dialog's name can be corrected in place, and a name refused while the form was
  being filled in leaves the repository path and the brief exactly where they
  were.
- A conductor that fails to start is now reported. The failure used to be an
  unobserved promise rejection, leaving a conducted workspace with no conductor
  and no explanation.
- A composer, a loaded plan or a plan-load error could outlive the workspace it
  was opened in: switching workspaces from the app menu works while a modal is
  open. All three are now dropped the moment the active workspace stops being a
  conducted one, and main refuses to compose a run for a workspace that was
  never created as conducted — so lanes and worktrees can no longer be bound to
  a workspace that renders no conductor at all.
- A conductor with no repository path no longer starts in the home directory,
  where it would read the wrong tree and plan work nobody asked for. Like an
  unknown agent, it is now refused outright.
- Workspaces you had already made conducted keep their conductor. They were
  conducted through the entry point that shipped in 0.7.5, which set no flag on
  the workspace — so once the flag became the only thing that shows conductor
  UI, they would have gone quiet: no panel, no plan loader, no Compose, while
  their lanes and worktrees stayed on disk and were rebuilt on every launch. A
  saved conductor is what makes a workspace conducted, so any workspace holding
  one is marked as such on first launch, before any window asks for the
  workspace list. A workspace with no conductor is left alone, and a launch
  with nothing to restore writes nothing.
- A composer or a loaded plan could compose its work into the wrong workspace.
  Change Workspace works while a modal is open, and the workspace was only
  named when you pressed Compose — so a roster written for one conducted
  workspace went to whichever conducted workspace was active by then, creating
  real worktrees and real agent sessions somewhere you were not looking.
  Dropping a plan file had the same back door: the model catalogue it waits for
  is fetched out of process, and the plan dialog could open after you had moved
  on. Conductor modals now belong to the workspace they were opened in — any
  change of workspace closes them, work that resolves afterwards is discarded,
  and neither modal is mounted outside a conducted workspace. The check a
  loaded plan makes when it resolves reads the workspace that is live at that
  moment, not the one its own closure started with — comparing the latter with
  itself always agreed, so a plan dropped in one conducted workspace could
  still open over another.

## 0.7.5 — 2026-09-30

### Fixed

- A supervised command could hang forever instead of timing out, whenever
  something it had started outlived it and kept the output pipes open. The
  supervisor waited for those pipes to close, so the timeout it was supposed to
  enforce never arrived. It now stops waiting a short interval after the command
  itself has exited, while still following live output for as long as it keeps
  coming.
- The working signal disappearing under macOS Reduce Motion. The mascot is the
  only at-a-glance status indicator in the collapsed nav rail, and the blanket
  reduced-motion rule suppressed its animation outright — so a working session
  became indistinguishable from an idle one. That rule caught two opacity-only
  animations reduced motion has no quarrel with. Only the working animation
  actually moves; it is now the only one suppressed, falling back to the slow
  opacity breathe rather than to nothing.

### Internal

- **Conductor** — infrastructure for running several agent lanes against one
  repository and integrating their work through a shared `crew/integration`
  branch, published as a fail-closed transaction: merge, run tests, journal,
  then compare-and-swap the integration ref. Lanes live in worktrees Crew
  derives under its own application-support directory; nothing is written to
  your repository. **Off by default** and reachable only through an explicit
  per-workspace opt-in, so this release changes no existing behaviour.

## 0.7.4 — 2026-09-25

### Fixed

- Session panes showing duplicated, overlapping rows — a line the agent had
  already replaced left on screen while its replacement was drawn again lower
  down. To bound memory, Crew retires the emulator of a session nobody is
  watching and replays a snapshot when it comes back; that snapshot was plain
  text, which cannot restore a terminal. Losing the cursor position meant the
  agent's next repaint (`ESC[1A`, erase, rewrite) landed on the wrong row. The
  snapshot is now a real escape-sequence serialization, preserving cursor
  position, colours and alternate-buffer state. This is the third and
  structural cause behind the pane rendering reports, after the ordering fixes
  in 0.7.1 and 0.7.3.

- The focus/grid view toggle summoning the collapsed nav. The hover-to-float
  rail arms its dwell timer on the whole nav panel, toolbar included, so
  reaching for the toggle slid the nav open over the content the click was
  meant to reveal. The toolbar is now a no-float zone, and using the toggle
  retracts a rail that is already floating.

## 0.7.3 — 2026-09-24

### Added

- **Repair session rendering** (⌘K palette). Re-syncs every running agent to the
  real size of its pane and makes it redraw, then clears the mangled scrollback
  it drew earlier. For sessions already damaged by the sizing bug below, which
  correcting the spawn size cannot retroactively fix.

### Fixed

- Agent panes still rendering wrapped and fragmented after 0.7.1. Opening a pane
  woke the session *before* reporting how wide the pane was, so a restored
  session's agent spawned at the 100×30 default and learned the real width a
  frame later, after it had already drawn its first layout. Panes now measure,
  report, then wake. 0.7.1 only covered sessions started from an already-open
  pane; every session restored from disk took the broken path.
- Pane size is saved across restarts. It was never persisted, so every relaunch
  reset every session to the built-in default no matter what its pane had
  reported before.

### Changed
- **Clicking a session in the sidebar now pulls it into the grid's left column.**
  It previously scrolled the smallest distance that put any part of the tile on
  screen, so a click often nudged the grid a few pixels and left the session at
  the far edge. A deliberate navigation — the sidebar, the command palette, an
  external jump — now aligns the tile to the left edge; clicking a tile directly
  still only moves as far as it must, so the layout never yanks under the cursor.

## 0.7.2 — 2026-09-23

### Added
- **Custom views can be reordered directly in the sidebar.** Dragging a session
  in a custom view now edits that view's own order rather than the global
  session order every other view shares. In a "ranked first, then all sessions"
  view, dragging an unranked session into the list pins it.
- **Custom views can group by recent activity.** A per-view "Group by" control
  in the view editor switches between the hand-picked list order and the same
  recency buckets the built-in "By recent" view uses. Existing views are
  unaffected and keep their list order.

### Fixed
- **The view menu no longer opens off the edge of the window.** The menu is
  anchored to a button at the left of the sidebar toolbar and grew leftward, so
  the extra width of the "Edit view" button pushed it past the window edge —
  which happened precisely when a custom view was active, because that is when
  the button appears. The menu now flips to open rightward when it would
  overflow, the same way it already flipped upward near the bottom of the
  screen, and a long view name can no longer widen it without bound.
- **Clicking a session in the sidebar now navigates the same way as everywhere
  else.** The sidebar was the only place that merely selected a session instead
  of going to it, so it alone could leave a workspace or custom-view filter
  applied that hides what you just clicked.
- **Agent panes no longer show stray escape codes or a stuck drag overlay.** A
  pane whose size collapses to zero while still laid out reported a plausible
  but wrong size to the terminal process, which then drew cursor-positioning
  codes as visible text. Sizes that cannot be real are no longer forwarded, and
  a repeated resize now settles instead of drifting a few columns wide.
  Separately, dragging something that is not a file over a pane and releasing it
  left that pane tinted and unresponsive until restart.

### Changed
- **The autopilot mascot's glow costs about a quarter of what it did.** The glow
  was a per-frame filter applied to an animating element; it is now painted
  behind the mascot, which measured 8.2% of a frame instead of 32.3%. The
  working/idle distinction the glow carries is preserved.

## 0.7.1 — 2026-09-21

### Fixed
- **Agent panes no longer render wrapped, fragmented, half-blank output.** The
  terminal process was always started at a fixed 100×30 while the pane it draws
  into is whatever the window fitted — commonly around 160 columns. An agent
  writing a 160-column layout into a grid it believed was 100 wide left
  durations stranded in the middle of the pane, status lines piling up as
  repeated prefixes instead of overwriting themselves, and long lines wrapping
  early with most of the pane blank. Sessions now start at the size of the pane
  they belong to. A pane reports its size as soon as it appears, which for a
  session started from an already-open pane happened before the process existed;
  that report is no longer discarded.

### Changed
- **Crew skips render work for session cards that are off screen.**
- **Saving the roster is roughly three times faster.** The rotated backup copies
  are no longer flushed to disk individually; the live store still is, so a
  power loss cannot lose committed work.
- **The idle terminal pool is retired 30 seconds after the engine is toggled,**
  with scrollback preserved and replayed, instead of being held for the whole
  session.
- **Character art is smaller.** Per-character precision, gated on a pixel
  comparison, removes 13% of the art path data with no visible change.

## 0.7.0 — 2026-09-17

### Added
- **Named Custom Views organize sessions into a personal ranked queue.** Search
  the full roster in a two-column organizer, drag sessions directly into rank,
  and choose whether a view shows only ranked work or ranked work followed by
  every remaining session. Views persist across relaunches, keep missing-session
  placeholders recoverable, and stay consistent across multiple Crew windows.

### Changed
- **Crew becomes inexpensive when every window is in the background.** Live
  sessions and needs-you detection continue, while terminal emulators, preview
  and transcript polling, elapsed-time clocks, and decorative motion pause.
  Returning to Crew rebuilds only the visible terminal and replays its bounded
  recent output.
- **New Copilot sessions no longer depend on model discovery.** When the CLI
  cannot provide a model catalog, Crew hides the Model field and launches
  without `--model`, allowing Copilot CLI to choose its native default.

### Fixed
- **Needs-you alerts no longer build unbounded notification stacks.** Crew
  batches sessions that finish together, announces each session once until you
  interact with it, and replaces its previous native notification. This
  prevents repeated macOS notification summarization from pinning `suggestd`.
  Native notifications already delivered before this fix may still require
  manual clearing in Notification Center.
- **Crew windows stay on connected monitors.** Reopening or summoning Crew
  preserves a window's saved position on any display that is still attached,
  and recenters it on the primary display only when its old monitor is gone.
- **Background polling recovers after transient failures.** Synchronous and
  asynchronous refresh errors no longer leave preview or transcript polling
  permanently stuck, and inactive renderers no longer create a terminal before
  receiving their initial activity state.
- **Custom View editing is reliable under fast keyboard and multi-window use.**
  Escape closes the organizer even before initial focus settles, save results
  cannot resurrect a concurrently deleted view, and the picker exposes its edit
  action with correct menu semantics.

## 0.6.0 — 2026-09-11

### Added
- **Choose a Copilot model when creating a session.** The dropdown reads models
  from the installed CLI and defaults to GPT-6 Astra. The working directory is
  visible and starts from the selected session's directory.
- **Brief-backed sessions load context automatically.** The context-loading
  prompt is submitted through Copilot's native startup flag, not delayed typing.

### Changed
- **Auto restore prefers the original conversation.** Provider event-log bytes
  are no longer treated as the model's context-window capacity. Native resume
  also respects model changes made later through `/model`.
- **Saved rosters are restored in one batch.** Startup no longer repeatedly
  publishes partial rosters or rotates backups for every restored session.

### Fixed
- **Autopilot icons reflect saved and newly enabled modes.** Detection reads the
  existing mode, retains split event records, and clears the indicator when the
  process exits. Workspace Manager cards now display the pilot artwork too.
- **Failed saves no longer truncate the last good roster.** Atomic replacement,
  file flushing, Unix directory flushing, validated backup recovery, and visible
  storage warnings protect saved data. Unrecoverable stores are not overwritten.
- **Transcript capture retries failed and partial writes without duplication.**
  Terminal output is paused while capture is blocked and resumes after recovery.
- **Context recovery keeps the right conversation.** ID-less legacy sessions
  retain native continuation; switching an unstarted brief session to Transcript
  resumes its source; retrying a failed launch preserves its recovery IDs.
- **Workspace shortcuts follow the current filter.** The transcript composer
  records submitted prompts, and terminal replay stays bounded even for oversized
  output chunks.
- **Preview navigation stays inside the local-app boundary.** Browser and asset
  opening failures are surfaced rather than disappearing.
- **Windows model discovery supports npm command shims.**
- **macOS updates select the correct Apple Silicon or Intel download.** The
  installer verifies the release version, signing team, notarization, and active
  native binaries before quitting Crew. Replacement is staged beside the old app
  and rolled back if launch cannot be confirmed; session data is never deleted.
- **Releases stay drafts until every platform is ready.** Signing rejects stale
  or mismatched bundles, and publication verifies all downloads and stable aliases.

### Preservation limits
- The lossless session vault remains planned, not implemented. Buffered changes
  cannot survive a forced exit before successful storage, and same-disk backups
  do not replace an independent backup of provider history and attachments.

## 0.5.14 — 2026-09-10

### Added
- **Agents can be opened and read from the shelf.** Hovering an agent in the
  Agents shelf now reveals a pencil; clicking it opens that agent so you can
  read its prompt and edit it, instead of only being able to run it. Built-in
  agents were previously read-only in the editor with every field greyed out —
  their fields are now editable and saving forks them into your own copy, so
  the shipped agent is still preserved.

### Changed
- **Agent names are sized like session names.** They were 12.5px against the
  roster's 16px, which made a specialist read as a footnote rather than a peer
  of the sessions above it.
- **The transcript parser ignores the `model.*` event family.** An undeclared
  internal trace added in CLI 1.0.81-8; `model.messages_snapshot` repeats the
  entire conversation on one line, so skipping it early is free speed.

### Fixed
- **A failed tool run shows what went wrong again.** Copilot CLI puts a failure's
  message in a sibling `error` field, not in `result` — Crew only read `result`,
  so every failed run rendered as a red block with nothing in it. In one real
  session on this machine that was 214 of 1,795 runs, silently blank: precisely
  the runs worth reading. Now 0.
- **Edits render as a diff, not a wall of file.** A tool result carries both the
  model-facing `content` and a `detailedContent` meant for display; for an edit
  the first is the entire new file and the second is the diff. Crew showed the
  former. 371 blocks in one session were a full-file dump where a diff belonged.
- **A corrupt line no longer takes the rest of the transcript with it.** Copilot
  CLI opens, appends and closes the log per event with no serialisation, so
  records get concatenated onto one line, cut in half, or written with raw
  unescaped newlines (copilot-cli#4098, #2649, #2012). Crew parsed strictly per
  line and dropped whatever it could not read — including, sometimes, the good
  event that followed. It now recovers concatenated and split records, repairs
  raw control characters, and confines an unreadable record to itself.
- **A standing approval reads as "always" instead of "once".** The resolution was
  matched against the word "always", which the CLI never writes — its vocabulary
  is `approved-for-location`. Every session-wide grant was mislabelled.
- **A chunked answer is one message again.** Long replies can arrive split across
  records sharing a `messageId`; they were drawn as a run of fragments.
- **Briefs are refreshed for the sessions you actually use.** `handoff.mjs` ranked
  and filtered on `sessions.updated_at`, which Copilot CLI writes once at
  creation and never bumps (copilot-cli#2192, open since March, reproduced here:
  26 of 26 recent sessions stale, one by 13 days). `--days 7` found 9 sessions
  where it should have found 14 — and the 5 it skipped included the two most
  active on the machine. Recency now comes from the newest turn. Sessions whose
  `cwd` the CLI left NULL (copilot-cli#2655) are no longer dropped either.
- **A handoff keeps its original conversation link across every restart.** A
  fresh successor previously retained the old conversation for one launch, then
  discarded that lineage on the next asleep restore. Saved sets dropped it too.
  Crew now persists both the current agent session and its handoff source until
  a later conversation genuinely supersedes it.
- **Refreshing one handoff no longer deletes all the others.** The documented
  single-session and `--days` commands built a partial result, then treated it
  as the complete roster and removed every brief outside that scope. Cleanup and
  index replacement now run only for an unfiltered full rebuild.
- **Built-in agents are protected below the UI.** Saving edits still forks a
  built-in into a custom agent, and now the shared persistence path also refuses
  to overwrite or delete the shipped original.

## 0.5.13 — 2026-08-26

### Added
- **Restored context now adapts to the length of the conversation.** A new
  "Auto" mode — the default — replays the whole transcript while a session's
  history is short and only falls back to the summary once it has genuinely
  outgrown the context window (2 MB of agent log; the median session is 0.1 MB,
  so nearly everything comes back in full). Transcript and Brief remain
  available if you want the old all-or-nothing behaviour. Stores set to Brief
  are moved to Auto once, because always-Brief was costing short sessions their
  real history too.

### Changed
- **Handoff briefs carry far more of the conversation.** They were built from a
  single checkpoint field and the user's half of the last six exchanges. They now
  reproduce every checkpoint field Copilot writes — what was done, technical
  details, key files, next steps and how the work got here — and quote both sides
  of the closing exchanges, weighted so the newest turns are near-verbatim.
  Typical brief: ~930 tokens, up from ~370; the richest ~9.5k, against hundreds
  of thousands for a replay.
- **Trimmed the workspace-filter notice back to the count.** The sidebar no
  longer carries a "Show all sessions" button or a line about hidden sessions —
  the header count reading "1 OF 100" is enough to show a filter is on, and the
  ✕ on the workspace chip and File ▸ Change Workspace ▸ All Sessions already
  turn it off.

## 0.5.11 — 2026-08-26

### Fixed
- **A workspace filter could hide 99 of your 100 sessions without saying so.**
  The sidebar simply read "1 SESSION" — a roster that looks present, just wrong,
  which is the one case the empty-state message never covered. The count now
  reads "1 OF 100" whenever a workspace is filtering, and the sidebar says how
  many sessions that workspace is hiding, with one click to show them all.

## 0.5.10 — 2026-08-26

### Fixed
- **"No sessions yet" when a workspace filter was hiding all of them.** With a
  workspace open that contained none of your sessions, the sidebar reported an
  empty roster — indistinguishable from Crew having lost your work. It now names
  the workspace responsible and offers a "Show all sessions" way out.
- **Resuming a saved set appeared to do nothing.** Resumed sessions joined no
  workspace, so under an active filter they landed somewhere you weren't looking:
  the click worked, the sessions were real, and none of them were on screen. A
  resumed set now joins the workspace you're viewing, exactly as a new session
  does.
- **Resuming a set no longer boots every agent at once.** A set can be dozens of
  sessions; starting them together was the same storm that restoring a roster
  used to cause. Sets now come back asleep and start as you open them.

## 0.5.9 — 2026-08-26

### Fixed
- **The flicker: a workspace with nothing in it made Crew fight itself until it
  ran out of memory.** Which session is selected was decided in two places at
  once — one restored a selection from your whole roster whenever none was set,
  the other cleared any selection the workspace filter hid. If the workspace you
  had open contained none of your sessions, neither could ever be satisfied, so
  they undid each other as fast as the app could redraw. The window pinned a CPU
  core, stopped responding, and after a few minutes exhausted its memory and was
  restarted — which repaints everything, and is exactly what the flickering was.
  Selecting a session is now decided in one place, by one rule: it is always a
  session you can actually see. An empty workspace now simply says so.
- **Sessions no longer all restart at once when Crew opens.** Reviving a whole
  roster meant every agent booting and replaying its conversation simultaneously.
  Your sessions now come back instantly — every one of them, in the right group,
  with its label and character — and each agent starts when you open or type into
  that session. Launch is immediate whatever the size of your roster, and idle
  sessions cost nothing.
- **Output from a busy agent no longer arrives one keystroke at a time.** A
  terminal can produce output far faster than it can be drawn, and every burst
  was being sent to the display the instant it arrived. Output is now gathered
  per session and delivered 25 times a second. A single session that floods is
  capped, keeping the newest output and marking in the transcript that earlier
  output was trimmed.

### Added
- A diagnostic memory census, off unless `CREW_MEMLOG=1` is set, recording what
  the window is holding to `crew-crash.log`. When a display runs out of memory
  there is nothing left to inspect afterwards, and remote debugging is blocked on
  some machines.

## 0.5.8 — 2026-08-26

### Fixed
- **A grid of sessions gave every tile its own terminal emulator.** 0.5.7 bounded
  the pool but exempted terminals that were on screen, and the grid mounts one
  per tile — so on a large roster the cap never applied and the renderer still
  climbed past 5 GB at 500% CPU. Tiles now mount a real emulator only when they
  are at the viewport; the rest show the last lines of output as inert text. The
  session keeps running and its output keeps accruing — only the emulator is
  withheld, and it appears as soon as the tile scrolls into view.

## 0.5.7 — 2026-08-26

### Fixed
- **The flicker: the renderer was running out of memory and being restarted.**
  Crew pooled one live terminal emulator per session and never released it. That
  is fine for a handful of sessions, but agent sessions stream output even when
  idle — spinners, progress bars, TUI repaints — so on a large roster dozens of
  emulators kept parsing and buffering output for panes nobody was watching. The
  renderer climbed past 4.7 GB and Blink aborted it with `Oilpan: Large
  allocation ... out of memory`; each rebuild of the dead renderer repainted the
  entire window, which is what the flicker was. It got worse the longer Crew ran
  and cleared on restart, exactly as reported.

  Both terminal pools are now bounded. Past the cap a session goes *dormant*: it
  keeps its OSC parse state, semantic blocks, typed transcript and a 64 KB tail
  of recent output, but owns no emulator until you open it, at which point the
  tail is replayed so it opens with context rather than a blank screen. Nothing
  is dropped and no history restarts — only scrollback older than the tail is
  lost for sessions you never looked at. Retirement is by least-recently-*viewed*
  (never by output, or a noisy background session would outrank the one you just
  left), and a terminal that is on screen is never retired.
- **Inline-image storage was unbounded per terminal.** The image addon reserves
  128 MB of decoded bitmaps by default, for every terminal; now 8 MB, which still
  comfortably holds the plots and screenshots agents actually emit.

## 0.5.6 — 2026-08-26

### Fixed
- **Batched restore could prune the roster it was still restoring.** 0.5.5 began
  re-launching saved sessions in batches, but `persistSessions()` saves the live
  session map — and a queued session isn't in it yet. Because a save fires on
  nearly every event, a 63-session roster was rewritten to 16 within seconds of
  launch, deleting the rest permanently. Queued sessions are now persisted
  alongside live ones until they spawn, closing a session that hasn't spawned
  yet removes it from the queue instead of resurrecting it on the next save, and
  a quit mid-restore keeps the whole roster.

## 0.5.5 — 2026-08-26

### Fixed
- **Window-wide flicker on startup with a large roster: every saved session was
  re-launched in one tick.** `restore()` spawned a PTY for every persisted
  session in a single synchronous loop. Each one immediately streams its agent's
  boot output into its own terminal engine, so a 63-session roster put 63
  terminals' worth of output on the renderer in the same frame — measured at
  534% CPU and 4.9 GB resident, which flickers the whole window until it catches
  up. This is why the flicker got worse as the roster grew. Crew now restores in
  batches of 4 with a short gap, returning the first batch immediately and
  filling the rest in via roster events; queued batches are cancelled on quit so
  shutdown never spawns agents into a closing app, and one session that fails to
  restore no longer strands the ones queued behind it.

## 0.5.4 — 2026-08-26

### Added
- **Dated store snapshots, so a pruned roster is recoverable days later.** The
  roster is the only record of which agent conversation each session maps to,
  and it was protected by nothing but a `.bak`/`.bak2` pair rotated on *every*
  save. Because the store is rewritten on nearly every event, a bug that dropped
  sessions destroyed all three copies within seconds — which is exactly what
  happened to a 63-session roster that came back as 12, with every backup
  already overwritten. Crew now writes a dated snapshot of the roster it loaded,
  at most once a day, keeping the last 14 in `backups/` beside the store. The
  snapshot is taken at startup before anything can overwrite it, and an empty
  roster is never snapshotted — otherwise the damage would spend a retention
  slot that should hold the last good copy.

## 0.5.3 — 2026-08-26

### Fixed
- **Render flicker that got worse the longer Crew ran: WebGL context
  exhaustion.** The enhanced terminal (Settings → Beta Enhanced Terminal
  Interface) took a WebGL context on a terminal's first mount and never gave it
  back. Pooled terminals live for a session's whole lifetime, so the number of
  live contexts grew with every session ever viewed. Chromium caps active WebGL
  contexts per renderer at 16 and **force-loses the oldest** past that — so each
  newly shown terminal knocked out another pane's renderer and made it repaint,
  as a flash somewhere the user wasn't even looking. That is why it worsened as
  a roster was worked through, and why restarting the app cleared it. Crew now
  enforces its own budget of 8 contexts, reclaims them from off-screen terminals
  (invisible — they aren't painting), and leaves a newly shown terminal on the
  DOM renderer rather than evicting a visible one. Releasing a context also
  calls `WEBGL_lose_context`: disposing the addon drops the canvas, but the GL
  context itself lingers until the browser collects it, and Chromium counts
  those against the cap — so a burst of mounts (opening grid view over a big
  roster) could still overshoot. A GPU-initiated context loss now returns its
  slot to the budget instead of leaking it.

  Verified end-to-end in a real renderer (`test/e2e/webgl-budget.verify.mjs`):
  walking a 24-session roster made Chromium force-lose a context **8 times**
  before the fix, and **0 times** after.
- **Flicker / unusable window: process-table exhaustion.** `resolveGithubUrl`
  shelled out to `git remote get-url origin` on every call, and `GithubButton`
  re-resolves on every mount *and* every `window.focus`. Across a restored
  roster this reached ~2,000 concurrent `git` processes and hit the per-user
  limit (`kern.maxprocperuid`), so new spawns failed with
  `fork: Resource temporarily unavailable`. Measured 772 -> 5,496 processes in
  40 seconds. Remotes are now memoised with a 30s TTL and concurrent callers
  are de-duplicated onto a single in-flight lookup, so a burst of 200 callers
  performs exactly one spawn.

## 0.5.2 — 2026-08-26

**Sessions too large to replay can now come back.**

### Added — handoff briefs and "brief" restored-context mode
- Resuming replays the whole `events.jsonl`. A 0.5 MB history costs well over a
  million tokens, and a multi-megabyte one exceeds any context window — so a
  long-running session quietly becomes unresumable, however healthy it looks.
- `npm run handoff` rebuilds every session into a ~1–2k token brief under
  `~/.crew/handoffs`, from data Copilot already keeps on disk: its own
  compaction checkpoints, the files touched, the commits made, and the user's
  last instructions. Reading the local session store costs **no tokens**.
- New **Settings → Restored context**. *Transcript* is the old behaviour.
  *Brief* starts a fresh conversation and types in a pointer to that session's
  brief instead — the only way an oversized session returns at all, and it
  leaves the context window free for actual work.
- The primer is typed but **never submitted**, so restoring a large roster costs
  nothing until you engage with a session.
- `scripts/com.crew.handoff.plist` keeps briefs fresh on a 30-minute timer.

### Fixed — a relaunch could orphan a conversation
- Turning conversation resume off dropped the stored `agentSessionId`, and the
  next save overwrote it with a freshly minted one — silently cutting the link
  to a real conversation that still existed on disk.
- A known conversation id is now always preserved: as `agentSessionId` when
  reattaching, or as `priorSessionId` when a fresh agent supersedes it. A
  transcript can no longer be orphaned by relaunching.

## 0.5.1 — 2026-08-25

**Fix: a crashing agent could permanently delete its own session.**

### Fixed — session loss when agents die
- Crew saved only sessions that were still **active**, and it re-saved on every
  process exit. So when an agent died, its session was erased from the saved
  roster — permanently, with no way back.
- This turned a passing outage into real data loss. An expired MCP OAuth token
  started returning 401 to every Copilot launch; each restored agent died on
  startup, and each death rewrote the roster without it. A 46-session roster
  shrank to 12 over a few relaunches, and the spawn/die/respawn churn showed up
  as a flickering window.
- Status is temporary; being on the roster is not. Crew now saves every session
  it's tracking, whatever state it's in. Closing a session still removes it — 
  that path was always separate.

### Fixed — the roster is now backed up
- `crew-store.json` is the only record of which conversation each session belongs
  to, and it's rewritten constantly. It now rotates to `.bak` and `.bak2` on each
  save.
- If the file is ever unreadable, Crew recovers from the most recent good backup
  instead of quietly starting with an empty roster.

## 0.5.0 — 2026-08-18

**Manage workspaces, on-call specialist agents, and App-pane fixes.**

### New — Workspace Manager
- Workspaces are now a first-class way to organize your crew at a macro level.
  **File › Workspaces…** (⌘⇧W) opens a full-screen board — one lane per workspace
  plus a pinned **Archived** lane — where you drag sessions between workspaces.
- Dragging **adds** a session to a workspace (it stays wherever it was); hold
  ⌘/⌥ to **move** it, or drop it on **Archived** to remove it from all. It's the
  same live session shown in many places — organizing never starts or stops an
  agent.
- Create / rename / describe / reorder / delete workspaces (deleting archives its
  sessions, never closes them), and give each session an inline **name +
  description**. Under the hood workspaces became first-class entities with a
  one-time migration from the old name-based tags.

### New — Specialist agents
- A shelf of reusable **agents** (UX Critique, Code Review, Security Review, Doc
  Writer…) now sits at the bottom of the nav. Point one at a session and Crew
  runs it **headless/one-shot** in that session's folder and reports back — like
  a skill, but with its own brain — while you keep working.
- A streaming **result panel** lets you **Copy**, **Insert into session**, or
  **Save to Assets** (a markdown note that shows up in the Assets pane; markdown
  is now a previewable asset type). Specialists are **read-first** by default and
  never touch your live session; a write-capable agent is clearly flagged.
- Bring your own: add a custom specialist (name, icon, base model, persona) or
  duplicate a built-in.

### Fixes
- The **App** pane is now purely a viewer of the dev server *you* start in the
  terminal. Removed the "Launch app" button — Crew no longer starts servers for
  you, which also removes a case where launching in a non-web folder could serve
  that directory's file listing.
- The **App** tab now appears only once Crew detects a real local dev-server URL,
  and switching to (or creating) a session with no app no longer strands you in
  an empty App view.
- Minimized-list sessions: the status dot no longer covers the animal mascot.
- Hardening: the built-in static-server path binds to loopback only and requires
  a real `index.html`.

## 0.4.6 — 2026-08-08

**See the app you're building — a new "App" pane.**

- Each session now has an **App** tab next to Terminal/Transcript that renders
  the web app that session is building, live, inside Crew. Crew watches the
  session's output for a local dev-server URL (Vite, Next, CRA, and friends) and
  lights up the tab automatically when it sees one.
- The pane has a thin toolbar — **Reload**, the current URL, **Stop** (for dev
  servers Crew started), and **Open in browser**. If a server isn't running yet
  but the working directory can start one, the pane offers a one-click
  **Launch app**.
- Safe by construction: the embedded view only ever loads a local (loopback)
  dev server — never an arbitrary site — runs with node integration disabled in
  an isolated session, and sends any pop-out links to your default browser.

## 0.4.5 — 2026-07-31

**In-app update notifications.**

- Crew now tells you when a newer signed build is available — a subtle,
  dismissible toast with a one-click **Download**. It checks GitHub Releases in
  the background (shortly after launch, then periodically); dismissing remembers
  that version so it won't nag, while a later release still shows. No more
  manually checking for updates.

## 0.4.4 — 2026-07-30

**A large-input safety warning, reliability fixes, and Activity chart filtering.**

### New — large-input warning
- A maroon footer bar now appears below the terminal when the unsent input for a
  session exceeds a configurable token estimate (default **100,000**;
  Settings ▸ **Large-input warning (tokens)**, 0 = off). It catches the classic
  "paste a big blob to rehydrate a conversation" case before you submit a huge
  send. The terminal shrinks slightly to make room.

### Fixes
- **Stopping a dev server can no longer take the whole app down.** A launcher
  edge case could signal Crew's own process group (killing the app and every
  session) when a spawned dev server had no pid; now guarded.
- **The default terminal no longer throws on every submit.** The legacy engine
  was missing an xterm flag, so pressing Enter raised an internal error and the
  input-row highlight didn't paint. Fixed.
- **Modal buttons stay reachable.** A tall New Session dialog (with "Advanced"
  open) or a short window could push Launch/Cancel off-screen; modals now scroll
  with a pinned action bar.
- **A corrupt settings file is preserved, not overwritten** — it's moved aside to
  a timestamped backup so nothing is silently lost.

### Project Tracker
- The **Activity** chart can now be **filtered by project** (All + per-project).
- Reliability + polish on the tracker's top controls.

### Under the hood
- Trimmed unused webfonts; hardened the transcript poller; expanded automated
  end-to-end coverage across the full session lifecycle.

## 0.4.3 — 2026-07-29

**Project Tracker absorbs Activity & Spend; a refined grid Transcript toggle.**

### Project Tracker
- **Merged Activity & Spend into the tracker.** The separate "Activity & spend"
  dialog is gone; its Spend table and token-usage/commit **Activity** feed now
  live inside the Project Tracker, reached through two top-level sections:
  - **Activity** — Past Week, Spend, and Activity (token usage + recent commits).
  - **Planning** — the live project index (All + per-tag groups) with each
    project's open tasks and proposed next steps.
- **Two toolbar buttons, one feature:** the chart icon deep-links to the tracker's
  **Activity** section and the clipboard icon to its **Planning** section (the
  command palette exposes both as "Activity & spend" and "Project tracker").

### Grid
- The per-tile **Transcript toggle** gets a purpose-built "rail-and-blocks" icon
  (filled bars off the timeline, open rings), with crisper rendering at small sizes.

## 0.4.2 — 2026-07-29

**Transcript view upgrades, plus two UI fixes.**

### Transcript (Beta Enhanced Terminal)
- A **prompt composer** — message the agent directly from the Transcript pane.
- **Thinking blocks** now render with a brain icon and a 2-line clamp with
  show more / less.
- Fixed the inline-image **lightbox** (it never opened — z-index was too low).
- Quieter under the hood: version-token polling replaces idle IPC chatter.

### Fixes
- **Project Tracker:** the masthead controls (Auto / Refresh / ✕) now stay
  pinned for the *entire* scroll — previously the close button could scroll out
  of reach near the bottom of a long list.
- **Activity ▸ Spend:** the "Manual — spend calculated from…" description no
  longer clips the tops of letters.

## 0.4.1 — 2026-07-29

**Token analytics, a two-column Settings, and Project Tracker polish.**

### Activity view — token usage over time
- The Activity tab now charts **token use over time** with a **1h / 24h / 7d /
  30d / 1y** toggle and appropriately-sized buckets (5-minute, hourly, daily,
  daily, monthly).
- A **project-intensity** ranking shows where those tokens went — by git repo,
  falling back to the session — with a headline total, credits (AIU), and the
  peak bucket for the selected range.
- All read-only from your local Copilot CLI history; nothing leaves your machine.

### Project Tracker
- The **Past Week** tab now shows **total tokens** (input + output) per project
  and per session, and ranks the projects strip by token intensity.
- The masthead controls (Auto / Refresh / ✕) are now **pinned while you scroll**,
  so the close button is always reachable.

### Settings
- The settings list now flows into **two columns** in a wider modal (with a
  single-column + scroll fallback on narrow or short windows) so nothing runs
  off the bottom of the screen.

### Refinements
- Clicking a session in the nav now **reveals and selects** it; the stale-hide
  default was raised to 72h.
- Transcript view polish: centered pane toggle, amber user cards, and
  click-to-zoom images.

## 0.4.0 — 2026-07-28

**Beta Enhanced Terminal engine, a typed Transcript view, plus Project Tracker refinements.**

### Enhanced Terminal (Beta)
- A new Crew-owned terminal engine behind **Settings ▸ "Beta: Enhanced Terminal
  Interface"** (off by default, app-wide): GPU (WebGL) rendering, Unicode 11
  widths, and inline images (Sixel / iTerm2). Toggle it off to return to the
  classic terminal instantly.
- **Highlighted input rows** (light-yellow row + amber left bar) for every
  command you run, an **overview-ruler map** in the scrollbar gutter (yellow =
  your prompts, green/red = exit code), and **jump-to-prompt** navigation
  (`⌘↑` / `⌘↓`).
- Optional **zsh / bash shell integration** (OSC 133) for exact per-command
  marks. Highlights are purely visual — they never intercept clicks, text
  selection, or scrolling.

### Transcript view
- A typed, block-based **read layer** over a session — user / agent / thinking /
  tool run / diff / plan / decision / permission / error / image — on the
  Obsidian hairline rail. Switch **Terminal ⇄ Transcript** from the session
  header; the raw terminal stays the source of truth.

### Session spend
- Per-session cost gains an **Auto / Manual** mode.

### Project Tracker
- **Rebuilt each project card around three clearer bands.** A promoted
  **Recently shipped** band (a one-line "what's been checked in" summary — commits
  this week, unpushed/uncommitted, clean-tree state — plus the latest commits
  inline) now answers "what did I ship" at a glance, instead of hiding history
  behind a collapse.
- **"Open tasks" are now only real, verifiable work** — the agent's live session
  todos plus items from dedicated task files (TODO/STATUS/ROADMAP…). The old
  scrape of bullets from *any* README/SPEC prose is gone, so tasks no longer look
  fake. The section (and the "N open" pill / Open-tasks stat) only appears when
  tasks actually exist — no empty-state filler.
- **New "Proposed next steps"** — a few clearly-labelled, repo-signal-derived
  suggestions (commit/push, add tests, add a remote, deploy, tag a release,
  resolve TODO/FIXME markers, revisit if stale…), shown secondary to and separate
  from real tasks so they never masquerade as one.
- Masthead swaps the low-signal **Groups** count for **Shipped · 7d**; the row
  pill surfaces uncommitted work when a project has no open tasks.

## 0.3.1 — 2026-07-24

**Windows support, Intel Mac support, plus tracker and terminal refinements.**

### macOS — now Intel too
- In addition to Apple Silicon, Crew now ships a **native Intel (x86_64)** build
  for Intel Macs (e.g. 2018–2020 models). Both are Developer ID **signed +
  notarized**. Download `Crew-AppleSilicon.zip` or `Crew-Intel.zip` (the site
  links both) — unzip and drag Crew to Applications.

### Windows
- Crew now runs on **Windows** (x64). Sessions spawn PowerShell, the tray shows a
  visible icon with a status tooltip, the window uses a native frame, and paths
  resolve from your user profile. Shipped as an **NSIS installer + portable zip**,
  built in CI on a Windows runner. Windows builds are **unsigned for now**, so
  SmartScreen shows a "More info → Run anyway" prompt until code signing lands.

### Project Tracker
- Pulls each project's **live tasks from its agent session's todo list**, in
  addition to TODO/STATUS/ROADMAP files.
- **Removed the canned "Suggestions."** The tracker now shows only tasks it
  actually finds — with a clear empty state when there are none — instead of
  repeating generic advice across every project.

### Sessions
- **Links in the terminal open in your default browser** instead of a new in-app
  window.
- **Left/Right arrows edit the prompt** when a terminal is focused (rather than
  paging the grid).
- The **Skills** floaty is back on grid-view session tiles, and the skills picker
  **color-codes skills by how often you use them** (heat dots + legend).
- Nav cards use an on-brand focus ring instead of the native macOS one.

### Notes
- macOS builds remain **signed with Developer ID and notarized by Apple**.
- Windows code signing (Azure Trusted Signing) is planned for a future release.

## 0.3.0 — 2026-07-21

**The mission-control dashboard.** This milestone turns Crew from a session
switcher into a live command center for everything you're building.

### Installing — signed & notarized
- Releases are now **signed with Developer ID and notarized by Apple** (and
  stapled), so downloads open with **no Gatekeeper warning** and are not removed by
  Microsoft Defender on managed Macs.
- One-command installer: `curl -fsSL https://github.com/alexselig/crew/releases/latest/download/install.sh | bash`.
- Signing/notarization is reproducible via `scripts/sign-notarize.sh`; see
  `MACOS-SIGNING.md`.

### Project Tracker
- A full-screen **Project Index** that indexes the working directories of your
  open sessions, derived live from disk on every open — no database, nothing to
  sync.
- Per project: recency **status** dot, **version** (package.json → git tag →
  commit count), framework, branch, commit count, uncommitted/ahead, **GitHub**
  and **live** links, **next steps** parsed from your TODO/STATUS/ROADMAP files
  (source-tagged), up to 5 priority-ranked **suggestions**, and a collapsible
  **commit + CHANGELOG history**. The "N open" pill is your open-task count.
- **Launch local** — start a project's dev server on a free port and open the
  localhost link right from the card (with Stop / external-server adoption).
- Editorial design: bundled Instrument Serif + Space Grotesk, espresso/cream/gold
  theme, an Auto/Refresh masthead, and section blurbs — grouped by your session
  tags. Launch it from the clipboard icon in the nav toolbar or the grid title
  bar; projects with open tasks expand by default.

### Activity & spend
- Split into two tabs — **Spend** (per-session waiting time, cost, credits) and
  **Activity**, which shows your recent **git commits** (with messages; releases
  highlighted) instead of low-signal state churn. Commit data is cached and
  revalidated by HEAD so re-opening doesn't re-scan git.

### Sessions & navigation
- **Focus is never lost on re-bucketing:** prompting an idle session (which jumps
  it to a fresher recency bucket) or re-tagging it now keeps that session
  scrolled into view, in both the grid and the nav.
- **Restore on open:** selecting a minimized session — in the nav *or* by
  clicking/expanding its grid tile — un-minimizes it instead of leaving it hidden
  behind "show more".
- Cleaner grid "show more" (line-art mascots, no circular chips) and a new
  clipboard-check tracker icon.

## Earlier (0.2.x highlights)

- **0.2.39** — Project Tracker rebuilt to match the design spec (bundled fonts,
  full data model, Launch-local); Activity feed shows commits only.
- **0.2.38** — Rich live Project Tracker detail; Activity/Spend tabs; commit cache.
- **0.2.36** — First Project Tracker; restore a minimized session from the nav;
  Activity & spend modal scrolls instead of running off-screen; straight nav drag
  drop-line.
- **0.2.35** — Categorized/searchable Skills picker; grid "show more" card; group
  ordering fix; command-palette icons; live HTML asset thumbnails.
- **0.2.3x** — New Session dialog polish; always-default workspace with a Change
  link; chip restyle; per-bucket "show more" with minimize.
