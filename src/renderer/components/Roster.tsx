import type React from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import type { SessionInfo, CharacterDef, Preset, CustomView, SessionPresentation } from '../../shared/types'
import { searchCustomViewSessions } from '../../shared/custom-views'
import { formatUsd, formatCredits, sessionUsd } from '../state-meta'
import { SessionCard } from './SessionCard'
import { GroupPicker } from './GroupPicker'
import { Icon } from './Icon'
import { ViewToggle } from './ViewToggle'
import { groupSessions, partitionHidden, isSessionHidden, type GroupMode } from '../grouping'
import { useGroupReorder } from '../useGroupReorder'
import { useCardDnd, mergeHeaderDnd } from '../useCardDnd'
import { AgentShelf } from './AgentShelf'
import type { Agent, AgentRun } from '../../shared/types'
import { useNowTick } from '../hooks'
import type { ViewMode, GridDensity } from '../hooks'

interface Props {
  roster: SessionInfo[]
  characters: CharacterDef[]
  presets: Preset[]
  selectedId: string | null
  viewMode: ViewMode
  onSetViewMode: (m: ViewMode) => void
  onGridRepeat: () => void
  gridDensity: GridDensity
  collapsed: boolean
  hoverExpand?: boolean
  onSetCollapsed: (v: boolean) => void
  navWidth: number
  onNavWidth: (w: number) => void
  groupMode: GroupMode
  presentation: SessionPresentation
  customViews: CustomView[]
  onChoosePresentation: (presentation: SessionPresentation) => void
  onCreateCustomView: (opener: HTMLElement | null) => void
  onEditCustomView: (id: string, opener: HTMLElement | null) => void
  collapsedGroups: Set<string>
  onToggleGroup: (name: string) => void
  /** Minimized session ids (hidden behind a per-bucket "show more"). */
  minimized: Set<string>
  onToggleMinimize: (id: string) => void
  /** Session ids explicitly revealed by the user; overrides stale-hiding so a
   * clicked session stays visible without needing "show more". */
  revealed: Set<string>
  groupOrder: string[]
  onReorderGroups: (names: string[]) => void
  onSelect: (id: string) => void
  onNew: () => void
  onReplayIntro?: () => void
  onOpenSettings: () => void
  onBroadcast: () => void
  onAnalytics: () => void
  onOpenTracker: () => void
  agents: Agent[]
  runs: Record<string, AgentRun>
  onInvokeAgent: (agentId: string) => void
  onAddAgent: () => void
  onEditAgent: (agentId: string) => void
  showSpend: boolean
  showCredits: boolean
  budgetUsd: number
  /** Cost mode from settings: 'auto' shows agent-reported dollars, 'manual'
   * estimates from credits at aicPerUsd. */
  costMode?: 'auto' | 'manual'
  /** Manual credits-per-USD rate (used when costMode is 'manual'). */
  aicPerUsd?: number
  /** Hours after which an unused session is hidden behind a per-group "show
   * more" in group (tag) sort. 0 = never hide. */
  staleHideHours: number
  onRestart: (id: string) => void
  onClose: (id: string) => void
  onReorder: (orderedIds: string[]) => void
  /** Reorder within the active custom view: move `dragId` to `targetId`'s slot. */
  onReorderCustomView: (viewId: string, dragId: string, targetId: string) => void
  onSetTag: (id: string, tag: string) => void
  /** Active workspace filter (null = All), shown as a clearable indicator. */
  activeWorkspace?: string | null
  /** Sessions the active workspace filter is hiding. Turns the header count into
   *  "1 OF 100" so a filtered roster is never mistaken for a lost one. */
  hiddenByWorkspace?: number
  onClearWorkspace?: () => void
}

export function Roster(props: Props): JSX.Element {
  const {
    roster,
    characters,
    presets,
    selectedId,
    viewMode,
    onSetViewMode,
    onGridRepeat,
    gridDensity,
    collapsed,
    hoverExpand,
    onSetCollapsed,
    navWidth,
    onNavWidth,
    groupMode,
    presentation,
    customViews,
    onChoosePresentation,
    onCreateCustomView,
    onEditCustomView,
    collapsedGroups,
    onToggleGroup,
    minimized,
    onToggleMinimize,
    revealed,
    groupOrder,
    onReorderGroups,
    onSelect,
    onNew,
    onReplayIntro,
    onOpenSettings,
    onBroadcast,
    onAnalytics,
    onOpenTracker,
    agents,
    runs,
    onInvokeAgent,
    onAddAgent,
    onEditAgent,
    showSpend,
    showCredits,
    budgetUsd,
    costMode = 'auto',
    aicPerUsd = 100,
    staleHideHours,
    onRestart,
    onClose,
    onReorder,
    onReorderCustomView,
    onSetTag,
    activeWorkspace,
    hiddenByWorkspace = 0,
    onClearWorkspace
  } = props

  const totalUsd = roster.reduce((sum, s) => sum + sessionUsd(s, costMode, aicPerUsd), 0)
  const totalCredits = roster.reduce((sum, s) => sum + (s.creditsUsed || 0), 0)
  const overBudget = budgetUsd > 0 && totalUsd >= budgetUsd
  const charById = (id: string): CharacterDef | undefined => characters.find((c) => c.id === id)
  const presetName = (id: string | null): string =>
    id ? presets.find((p) => p.id === id)?.name ?? 'custom' : 'custom'

  function onResizeDown(e: React.PointerEvent): void {
    e.preventDefault()
    const startX = e.clientX
    const startW = navWidth
    const move = (ev: PointerEvent): void => onNavWidth(startW + (ev.clientX - startX))
    const up = (): void => {
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', up)
      document.body.style.cursor = ''
    }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
    document.body.style.cursor = 'col-resize'
  }

  const [navHover, setNavHover] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchId = useId()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const searchButtonRef = useRef<HTMLButtonElement>(null)
  const searching = searchQuery.trim().length > 0
  const filteredRoster = searching
    ? searchCustomViewSessions({
        sessions: roster,
        query: searchQuery,
        workspaces: [],
        presetNames: new Map(presets.map((p) => [p.id, p.name]))
      })
    : roster
  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])
  // Per-group "show more": group names whose stale (unused) sessions are revealed.
  const [expandedStale, setExpandedStale] = useState<Set<string>>(() => new Set())
  function toggleStale(name: string): void {
    setExpandedStale((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>()
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>()
  const asideRef = useRef<HTMLElement>(null)
  // When the nav is manually collapsed (focus view), hovering the session list
  // floats it open as an overlay; leaving collapses it. `railed` = compact rail.
  const canFloat = collapsed && (hoverExpand ?? false)
  const railed = collapsed && !(canFloat && (navHover || searchOpen))
  useEffect(
    () => () => {
      clearTimeout(hoverTimer.current)
      clearTimeout(leaveTimer.current)
    },
    []
  )
  function startFloat(): void {
    if (canFloat) hoverTimer.current = setTimeout(() => setNavHover(true), 300)
  }
  function onRailEnter(): void {
    clearTimeout(leaveTimer.current)
    startFloat()
  }
  function onRailLeave(): void {
    clearTimeout(hoverTimer.current)
    // Grace period so moving the cursor toward an edge control doesn't collapse
    // the panel out from under the click.
    leaveTimer.current = setTimeout(() => setNavHover(false), 220)
  }
  // The collapsed-rail controls (expand / new session) and the toolbar (view
  // toggle) are no-float zones: while the cursor is over them the panel must not
  // float open, otherwise the hover swaps the button out from under the click —
  // and summons the nav over the very content the click was meant to reveal.
  function onNoFloatEnter(): void {
    clearTimeout(hoverTimer.current)
  }
  function onNoFloatLeave(e: React.MouseEvent): void {
    const aside = (e.currentTarget as HTMLElement).closest('.roster')
    // Re-arm the float only when moving deeper into the rail (the session list);
    // if the cursor is leaving the rail entirely, onRailLeave handles collapse.
    if (aside && e.relatedTarget instanceof Node && aside.contains(e.relatedTarget)) {
      startFloat()
    }
  }
  // Switching view is a layout command, not a request to browse sessions, so an
  // already-floated rail retracts: the whole point of the click is to see the
  // view change behind it.
  function closeFloat(): void {
    clearTimeout(hoverTimer.current)
    clearTimeout(leaveTimer.current)
    setNavHover(false)
  }
  function closeSearch(restoreFocus = true): void {
    setSearchQuery('')
    setSearchOpen(false)
    if (canFloat) closeFloat()
    if (restoreFocus) searchButtonRef.current?.focus()
  }
  function toggleSearch(): void {
    if (searchOpen) {
      closeSearch()
      return
    }
    if (collapsed && !canFloat) onSetCollapsed(false)
    setSearchOpen(true)
  }
  useEffect(() => {
    if (!searchOpen) return
    function onOutsidePointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && !asideRef.current?.contains(event.target)) {
        closeSearch(false)
      }
    }
    document.addEventListener('pointerdown', onOutsidePointerDown, true)
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown, true)
  }, [searchOpen, canFloat])
  // Grouping applies in both the expanded nav and the collapsed rail — same
  // session order AND group headers — so the two views stay aligned. The rail
  // just renders each header compactly (truncated title + underline; the count
  // and chevron are hidden via CSS).
  //
  // A custom view carries its own `groupBy`: 'none' keeps the hand-picked order,
  // 'recent' reuses the built-in recency buckets unchanged so the group names
  // match "By recent" exactly.
  const activeCustomView =
    presentation.kind === 'custom'
      ? (customViews.find((v) => v.id === presentation.viewId) ?? null)
      : null
  const customGroupBy = activeCustomView?.groupBy ?? 'none'
  const effectiveGroupMode: GroupMode =
    presentation.kind === 'custom' ? (customGroupBy === 'recent' ? 'recent' : 'none') : groupMode
  const applyGrouping = effectiveGroupMode !== 'none'
  useNowTick(applyGrouping && effectiveGroupMode === 'recent')
  // Hand-reordering a custom view edits the view's item order, not the global
  // roster order every other view shares — so it reports the move and App
  // persists it. It is off while the view is grouped, because the buckets come
  // from lastPromptAt and would silently discard the drop.
  const customReorder = activeCustomView != null && !railed && !searching && customGroupBy === 'none'
  const dnd = useCardDnd(
    roster,
    railed || searching ? 'disabled' : presentation.kind === 'custom' ? (customReorder ? 'none' : 'disabled') : groupMode,
    onReorder,
    onSetTag,
    customReorder && activeCustomView
      ? (dragId, targetId) => onReorderCustomView(activeCustomView.id, dragId, targetId)
      : undefined
  )

  function renderCard(s: SessionInfo): JSX.Element {
    const h = dnd.cardHandlers(s)
    return (
      <SessionCard
        key={s.id}
        session={s}
        character={charById(s.characterId)}
        presetName={presetName(s.presetId)}
        selected={s.id === selectedId}
        compact={railed}
        showSpend={showSpend}
        showCredits={showCredits}
        costMode={costMode}
        aicPerUsd={aicPerUsd}
        draggable={h != null}
        isDragging={dnd.draggingId === s.id}
        isDragOver={dnd.overId === s.id && dnd.draggingId !== s.id}
        onSelect={() => onSelect(s.id)}
        onRestart={() => onRestart(s.id)}
        onClose={() => onClose(s.id)}
        onMinimize={() => onToggleMinimize(s.id)}
        minimized={minimized.has(s.id)}
        onDragStart={h?.onDragStart}
        onDragOver={h?.onDragOver}
        onDrop={h?.onDrop}
        onDragEnd={h?.onDragEnd}
      />
    )
  }

  const groups = applyGrouping ? groupSessions(filteredRoster, effectiveGroupMode, groupOrder) : []
  const gdnd = useGroupReorder(
    groups.map((g) => g.name),
    onReorderGroups
  )

  // The group/bucket the selected session currently lives in. When it changes
  // (re-tag or recency re-bucket), re-scroll the selected card into view in the
  // nav so a moved session never gets abandoned off-screen.
  const selectedGroupKey = !selectedId
    ? null
    : applyGrouping
      ? (groups.find((g) => g.items.some((s) => s.id === selectedId))?.name ?? null)
      : '__all__'
  useEffect(() => {
    if (!selectedId || dnd.draggingId) return
    const el = asideRef.current?.querySelector(`[data-session-id="${CSS.escape(selectedId)}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [selectedId, selectedGroupKey, dnd.draggingId])

  // Hiding + per-bucket "show more" apply in both the expanded nav and the
  // compact rail (kept in sync). A session is hidden when it's been manually
  // minimized, or — in group (tag) sort — unused past staleHideHours, unless the
  // user has explicitly revealed it (clicking/restoring), which keeps it in the
  // visible list. In the rail the "show more" collapses to a compact "+N" chip.
  const staleCutoff = Date.now() - staleHideHours * 60 * 60 * 1000
  const isHidden = (s: SessionInfo): boolean =>
    isSessionHidden(s, { minimized, revealed, groupMode: effectiveGroupMode, staleHideHours, staleCutoff })
  function renderBucket(items: SessionInfo[], key: string): React.ReactNode {
    if (searching) return items.map(renderCard)
    const { visible, hidden } = partitionHidden(items, isHidden)
    const open = expandedStale.has(key)
    return (
      <>
        {visible.map(renderCard)}
        {open && hidden.map(renderCard)}
        {hidden.length > 0 &&
          (railed ? (
            <button
              type="button"
              className={`group__showmore group__showmore--rail ${open ? 'is-open' : ''}`}
              title={open ? 'Show fewer sessions' : `Show ${hidden.length} more`}
              aria-label={open ? 'Show fewer sessions' : `Show ${hidden.length} more`}
              onClick={() => toggleStale(key)}
            >
              <Icon name="chevron-down" size={16} />
            </button>
          ) : (
            <button type="button" className="group__showmore" onClick={() => toggleStale(key)}>
              {open ? 'Show less' : `Show ${hidden.length} more`}
            </button>
          ))}
      </>
    )
  }

  return (
    <aside
      ref={asideRef}
      className={`roster ${railed ? 'roster--collapsed' : ''} ${canFloat ? 'roster--float' : ''} ${
        canFloat && (navHover || searchOpen) ? 'is-expanded' : ''
      }`}
      onMouseEnter={onRailEnter}
      onMouseLeave={onRailLeave}
    >
      <div className="roster__header">
        {railed ? (
          <div className="roster__collapsed-head" onMouseEnter={onNoFloatEnter} onMouseLeave={onNoFloatLeave}>
            {viewMode === 'single' ? (
              <button
                type="button"
                className="icon-btn roster__expand"
                title="Expand sidebar"
                onClick={() => onSetCollapsed(false)}
              >
                <Icon name="chevron-right" />
              </button>
            ) : (
              // Grid view has no expand control; reserve its space so the "+" tile
              // sits where the floated new-session button does (no jump on hover).
              <span className="roster__expand-spacer" aria-hidden="true" />
            )}
            <button
              type="button"
              className="btn btn--newsession roster__new-tile"
              title="New session"
              onClick={onNew}
            >
              ＋
            </button>
          </div>
        ) : (
          <>
            <div className="roster__titlebar">
              <button
                type="button"
                className="roster__wordmark"
                title="Replay intro"
                onClick={onReplayIntro}
              >
                Crew
              </button>
              <div className="roster__titlebar-right">
                <span
                  className="roster__count"
                  title={
                    hiddenByWorkspace > 0
                      ? `${hiddenByWorkspace} more outside “${activeWorkspace}”`
                      : undefined
                  }
                >
                  {hiddenByWorkspace > 0
                    ? `${roster.length} OF ${roster.length + hiddenByWorkspace}`
                    : `${roster.length} ${roster.length === 1 ? 'SESSION' : 'SESSIONS'}`}
                </span>
                {viewMode === 'single' && (
                  <button
                    type="button"
                    className="icon-btn roster__collapse"
                    title={collapsed ? 'Keep sidebar open' : 'Collapse sidebar'}
                    onClick={() => onSetCollapsed(!collapsed)}
                  >
                    <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} />
                  </button>
                )}
              </div>
            </div>

            {activeWorkspace && (
              <div className="roster__workspace" title="Active workspace filter">
                <span className="roster__workspace-name">▚ {activeWorkspace}</span>
                {onClearWorkspace && (
                  <button
                    type="button"
                    className="roster__workspace-clear"
                    title="Show all sessions"
                    onClick={onClearWorkspace}
                  >
                    ✕
                  </button>
                )}
              </div>
            )}

            <button type="button" className="btn btn--newsession" onClick={onNew}>
              ＋ New Session
            </button>
          </>
        )}
      </div>

      <div className="roster__list">
        {searching && filteredRoster.length === 0 ? (
          <div className="roster__empty">No matching sessions.</div>
        ) : roster.length === 0 ? (
          !railed && (
            // "No sessions yet" is a lie when a workspace filter is hiding a
            // roster full of them — and it reads as Crew having lost the lot.
            // Say which filter is responsible, and offer the way out.
            <div className="roster__empty">
              {activeWorkspace ? `No sessions in “${activeWorkspace}”.` : 'No sessions yet.'}
            </div>
          )
        ) : applyGrouping ? (
          groups.map((g) => (
            <div className="group" key={g.name}>
              <button
                type="button"
                className={`group__header ${g.kind === 'needs' ? 'group__header--needs' : ''} ${gdnd.dragging === g.name ? 'is-dragging' : ''} ${(gdnd.overName === g.name && gdnd.dragging !== g.name) || dnd.overGroup === g.name ? 'is-drag-over' : ''}`}
                onClick={() => {
                  if (!searching) onToggleGroup(g.name)
                }}
                aria-expanded={searching || !collapsedGroups.has(g.name)}
                aria-disabled={searching || undefined}
                title={searching ? 'Matching sessions' : groupMode === 'tag' ? 'Drag to reorder groups · drop a session here to move it' : 'Drag to reorder groups'}
                {...(searching ? {} : mergeHeaderDnd(gdnd.handlers(g.name), dnd, g.name))}
              >
                <span className="group__name">{g.name}</span>
                <span className="group__count">{g.items.length}</span>
                <span className="group__toggle" aria-hidden="true">
                  <Icon name={!searching && collapsedGroups.has(g.name) ? 'chevron-right' : 'chevron-down'} size={13} />
                </span>
              </button>
              {(searching || !collapsedGroups.has(g.name)) && renderBucket(g.items, g.name)}
            </div>
          ))
        ) : (
          renderBucket(filteredRoster, '__all__')
        )}

        {!searching && <AgentShelf agents={agents} runs={runs} railed={railed} onInvoke={onInvokeAgent} onAddAgent={onAddAgent} onEditAgent={onEditAgent} />}
      </div>

      {searchOpen && !railed && (
        <div className="roster__search">
          <div className="roster__search-field">
            <Icon name="search" size={15} />
            <input
              ref={searchInputRef}
              id={searchId}
              type="search"
              aria-label="Search sessions"
              placeholder="Search sessions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  closeSearch()
                }
              }}
            />
            {searchQuery ? (
              <button
                type="button"
                className="roster__search-clear"
                aria-label="Clear search"
                title="Clear search"
                onClick={() => {
                  setSearchQuery('')
                  searchInputRef.current?.focus()
                }}
              >
                <Icon name="x" size={14} />
              </button>
            ) : (
              <span className="roster__search-hint" aria-hidden="true">esc</span>
            )}
          </div>
          <div className="roster__search-count" role="status" aria-live="polite">
            {searching
              ? `${filteredRoster.length} of ${roster.length} sessions`
              : 'Search names, tags and paths'}
          </div>
        </div>
      )}
      <div className="roster__toolbar" onMouseEnter={onNoFloatEnter} onMouseLeave={onNoFloatLeave}>
        <div className="roster__views">
          <ViewToggle
            mode={viewMode}
            density={gridDensity}
            onChange={(m) => {
              closeFloat()
              onSetViewMode(m)
            }}
            onGridRepeat={() => {
              closeFloat()
              onGridRepeat()
            }}
          />
          {!railed && (
            <GroupPicker
              presentation={presentation}
              customViews={customViews}
              onChoose={onChoosePresentation}
              onCreateCustomView={onCreateCustomView}
              onEditCustomView={onEditCustomView}
            />
          )}
        </div>
        <div className="roster__tools">
          <button
            ref={searchButtonRef}
            type="button"
            className={`icon-btn ${searchOpen ? 'is-active' : ''}`}
            aria-label="Search sessions"
            title="Search sessions"
            aria-expanded={searchOpen}
            aria-controls={searchOpen ? searchId : undefined}
            onClick={toggleSearch}
          >
            <Icon name="search" />
          </button>
          {!railed && (
            <>
              <button type="button" className="icon-btn" title="Broadcast a prompt" onClick={onBroadcast}>
                <Icon name="broadcast" />
              </button>
              <button type="button" className="icon-btn" title="Activity & spend" onClick={onAnalytics}>
                <Icon name="chart" />
              </button>
              <button type="button" className="icon-btn" title="Project tracker" onClick={onOpenTracker}>
                <Icon name="tracker" />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="New window (⇧⌘N)"
                onClick={() => void window.crew.openWindow()}
              >
                <Icon name="windows" />
              </button>
              <button type="button" className="icon-btn" title="Settings" onClick={onOpenSettings}>
                <Icon name="settings" />
              </button>
            </>
          )}
        </div>
      </div>

      {roster.length > 0 && (showSpend || showCredits) && (
        <div
          className={`roster__footer ${overBudget ? 'is-over-budget' : ''}`}
          title={budgetUsd > 0 ? `Budget ${formatUsd(budgetUsd)}` : 'Totals across sessions'}
        >
          {!railed && (
            <span className="roster__footer-label">{overBudget ? '⚠ Over budget' : 'Total'}</span>
          )}
          <span className="roster__footer-total">
            {showSpend && <span>{formatUsd(totalUsd)}</span>}
            {showSpend && showCredits && <span className="roster__footer-sep"> · </span>}
            {showCredits && <span>{formatCredits(totalCredits)} cr</span>}
          </span>
        </div>
      )}

      {!railed && (
        <div className="roster__resize" onPointerDown={onResizeDown} title="Drag to resize" />
      )}
    </aside>
  )
}
