/**
 * Adaptive anchor resolution and cooperative CSS-variable coordination for
 * collapsed-sidebar controls across DSH layouts:
 * - `header-seat`: inserted inside `[data-shell-leading]` (macOS Desktop & narrow drawers),
 *   maintaining `--dsh-frame-leading-clearance`.
 * - `windows-caption`: fixed in the Windows custom caption row (`html[data-windows-titlebar]`),
 *   maintaining `--dsh-windows-menu-start`.
 * - `rail`: inserted in the 56 px Web collapsed rail below the native New Session row
 *   after the expanded sidebar scrollport finishes unmounting.
 *
 * Host DOM markers verified against `@deepseek-ai/dsh-client-ui-layout` and
 * `@deepseek-ai/dsh-client-ui-sidebar` (0.2.2-rc.5 & 0.2.3-alpha.4):
 * `[data-shell-overlay]`, `[data-sidebar-collapsed]`, `[data-shell-leading]`,
 * `[data-sidebar-toggle]`, `[data-sidebar-scrollport]`, `[data-sidebar-list-area]`,
 * `--dsh-frame-leading-clearance`, and `--dsh-windows-menu-start`.
 */

import { useLayoutEffect, useState, type RefObject } from 'react'

export type AnchorLayoutMode = 'header-seat' | 'windows-caption' | 'rail'

export interface CollapsedAnchor {
  readonly mode: AnchorLayoutMode
  readonly target: HTMLElement
}

export interface MutationRecordLike {
  readonly type: 'attributes' | 'childList' | 'characterData'
  readonly target: unknown
  readonly attributeName?: string | null
  readonly addedNodes?: ArrayLike<unknown>
  readonly removedNodes?: ArrayLike<unknown>
}

export interface CollapsedAnchorOptions {
  /** Sort order in `header-seat` and `rail` layouts (lower renders first). Default: 50. */
  readonly order?: number
  /** Optional sort order override for `windows-caption` layout. Defaults to `order`. */
  readonly windowsOrder?: number
  /** Custom marker attribute stamped on the `header-seat` mount element. */
  readonly mountAttr?: string
  /** Custom marker attribute stamped on the `windows-caption` mount element. */
  readonly windowsAttr?: string
  /** Custom marker attribute stamped on the `rail` mount element. */
  readonly railAttr?: string
  /** Optional extra CSS selector ignored during MutationObserver filtering. */
  readonly extraExcludeSelector?: string
}

const DATA_ANCHOR_ROLE = 'data-dsh-collapsed-anchor'
const DATA_ANCHOR_ORDER = 'data-dsh-collapsed-anchor-order'

const DEFAULT_MOUNT_ATTR = 'data-dsh-collapsed-anchor-mount'
const DEFAULT_WINDOWS_ATTR = 'data-dsh-collapsed-anchor-windows'
const DEFAULT_RAIL_ATTR = 'data-dsh-collapsed-anchor-rail'

const LEGACY_ACP_MOUNT = 'data-dsh-acp-collapsed-new-mount'
const LEGACY_ACP_WINDOWS = 'data-dsh-acp-collapsed-new-windows'
const LEGACY_ACP_RAIL = 'data-dsh-acp-collapsed-new-rail'
const LEGACY_STATUS_MOUNT = 'data-dsh-collapsed-sidebar-status-mount'
const LEGACY_STATUS_WINDOWS = 'data-dsh-collapsed-sidebar-status-windows'
const LEGACY_STATUS_RAIL = 'data-dsh-collapsed-sidebar-status-rail'

const HEADER_SEAT_SIBLING_SELECTOR =
  `:scope > [${DATA_ANCHOR_ROLE}="header-seat"], :scope > [${LEGACY_ACP_MOUNT}], :scope > [${LEGACY_STATUS_MOUNT}]`
const WINDOWS_SIBLING_SELECTOR =
  `[${DATA_ANCHOR_ROLE}="windows-caption"], [${LEGACY_ACP_WINDOWS}], [${LEGACY_STATUS_WINDOWS}]`
const RAIL_SIBLING_SELECTOR =
  `:scope > [${DATA_ANCHOR_ROLE}="rail"], :scope > [${LEGACY_ACP_RAIL}], :scope > [${LEGACY_STATUS_RAIL}]`

const CHROME_ATTRS = [
  'data-shell-leading',
  'data-sidebar-scrollport',
  'data-sidebar-toggle',
  'data-sidebar-list-area',
  'data-sidebar-workspace-header',
  DATA_ANCHOR_ROLE,
  LEGACY_ACP_MOUNT,
  LEGACY_ACP_WINDOWS,
  LEGACY_ACP_RAIL,
  LEGACY_STATUS_MOUNT,
  LEGACY_STATUS_WINDOWS,
  LEGACY_STATUS_RAIL,
] as const

const CHROME_SELECTOR = CHROME_ATTRS.map(attr => `[${attr}]`).join(', ')

function isElementLike(node: unknown): node is {
  hasAttribute(name: string): boolean
  getAttribute?(name: string): string | null
  closest?(selector: string): unknown
  querySelector?(selector: string): unknown
} {
  return typeof node === 'object'
    && node !== null
    && typeof (node as { hasAttribute?: unknown }).hasAttribute === 'function'
}

function orderOfAnchor(element: Element, mode: AnchorLayoutMode): number {
  const raw = element.getAttribute?.(DATA_ANCHOR_ORDER)
  if (raw !== null && raw !== undefined && raw !== '') {
    const parsed = Number(raw)
    if (Number.isFinite(parsed)) return parsed
  }
  if (mode === 'windows-caption') {
    if (element.hasAttribute?.(LEGACY_STATUS_WINDOWS)) return 20
    if (element.hasAttribute?.(LEGACY_ACP_WINDOWS)) return 30
  } else {
    if (element.hasAttribute?.(LEGACY_ACP_MOUNT) || element.hasAttribute?.(LEGACY_ACP_RAIL)) return 10
    if (element.hasAttribute?.(LEGACY_STATUS_MOUNT) || element.hasAttribute?.(LEGACY_STATUS_RAIL)) return 20
  }
  return 50
}

function touchesSidebarChrome(
  node: unknown,
  currentSeat: unknown,
  currentMount: unknown,
  excludeSelector: string,
): boolean {
  if (!isElementLike(node)) return false
  if (node === currentSeat || node === currentMount) return true
  for (const attr of CHROME_ATTRS) {
    if (node.hasAttribute(attr)) return true
  }
  if (typeof node.closest === 'function' && node.closest(excludeSelector) !== null) {
    return false
  }
  return typeof node.querySelector === 'function' && node.querySelector(CHROME_SELECTOR) !== null
}

/**
 * Filter full-frame MutationObserver records so streaming conversation updates
 * never force synchronous layout reads while collapsed sidebar chrome changes
 * still trigger anchor resolution.
 */
export function isRelevantFrameMutation(
  record: MutationRecordLike,
  frame: unknown,
  currentSeat: unknown,
  currentMount: unknown,
  extraExcludeSelector?: string,
): boolean {
  if (record.target === frame) return true
  if (record.type === 'attributes') {
    if (record.target === currentSeat) return true
    if (record.attributeName === 'data-sidebar-scrollport') return true
    if (!isElementLike(record.target)) return false
    return record.target.hasAttribute('data-shell-leading')
      || record.target.hasAttribute('data-sidebar-collapsed')
      || record.target.hasAttribute('data-sidebar-scrollport')
  }
  if (record.type === 'childList') {
    const excludeSelector = extraExcludeSelector
      ? `[data-conversation-session], [data-slot^="conversation."], ${extraExcludeSelector}`
      : '[data-conversation-session], [data-slot^="conversation."]'
    if (touchesSidebarChrome(record.target, currentSeat, currentMount, excludeSelector)) return true
    const lists = [record.addedNodes, record.removedNodes]
    for (const list of lists) {
      if (list === undefined) continue
      for (let i = 0; i < list.length; i += 1) {
        if (touchesSidebarChrome(list[i], currentSeat, currentMount, excludeSelector)) return true
      }
    }
  }
  return false
}

function findHeaderSeatInsertionTarget(
  leadingSeat: HTMLElement,
  myOrder: number,
  currentMount: HTMLElement | null,
): Element | null {
  const siblings = [...(leadingSeat.querySelectorAll?.(HEADER_SEAT_SIBLING_SELECTOR) ?? [])]
  for (const sibling of siblings) {
    if (sibling === currentMount) continue
    if (orderOfAnchor(sibling, 'header-seat') > myOrder) return sibling
  }
  return null
}

function findRailInsertionAnchor(
  sidebarRoot: HTMLElement,
  logoRow: HTMLElement,
  myOrder: number,
  currentMount: HTMLElement | null,
): Element | null {
  const siblings = [...(sidebarRoot.querySelectorAll?.(RAIL_SIBLING_SELECTOR) ?? [])]
  for (const sibling of siblings) {
    if (sibling === currentMount) continue
    if (orderOfAnchor(sibling, 'rail') > myOrder) return sibling
  }

  const children = [...(sidebarRoot.children ?? [])]
  const scrollRegion = children.find(child =>
    child !== currentMount
    && !child.hasAttribute?.(DATA_ANCHOR_ROLE)
    && child.querySelector?.('[data-sidebar-list-area], [data-sidebar-workspace-header], nav') !== null,
  )
  if (scrollRegion !== undefined) return scrollRegion

  const afterLogo = logoRow.nextElementSibling
  if (
    afterLogo !== null
    && afterLogo !== currentMount
    && !afterLogo.hasAttribute?.(DATA_ANCHOR_ROLE)
    && afterLogo.querySelector?.('button') !== null
    && afterLogo.querySelector?.('[data-sidebar-settings]') === null
  ) {
    return afterLogo.nextElementSibling
  }
  return logoRow.nextElementSibling
}

function findWindowsSiblings(
  frame: HTMLElement,
  currentMount: HTMLElement | null,
): HTMLElement[] {
  return [...(frame.querySelectorAll?.<HTMLElement>(WINDOWS_SIBLING_SELECTOR) ?? [])]
    .filter(el => el !== currentMount && (currentMount === null || !currentMount.contains?.(el)))
}

function measureWindowsLeft(
  frame: HTMLElement,
  currentMount: HTMLElement | null,
  myWindowsOrder: number,
): number {
  const frameRect = frame.getBoundingClientRect()
  const nativeControls = [...(frame.querySelectorAll?.<HTMLElement>('[data-sidebar-toggle], button[aria-keyshortcuts]') ?? [])]
  const precedingSiblings = findWindowsSiblings(frame, currentMount)
    .filter(el => orderOfAnchor(el, 'windows-caption') < myWindowsOrder)
  const controls = [...nativeControls, ...precedingSiblings].filter(el => {
    if (el === currentMount) return false
    if (currentMount !== null && typeof currentMount.contains === 'function' && currentMount.contains(el)) return false
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && rect.top - frameRect.top < 56
  })
  if (controls.length === 0) return 84
  const rightmost = Math.max(...controls.map(el => el.getBoundingClientRect().right))
  return Math.max(84, Math.ceil(rightmost - frameRect.left + 8))
}

export function useCollapsedAnchor(
  overlayRef: RefObject<HTMLElement | null>,
  active: boolean,
  options?: CollapsedAnchorOptions,
): CollapsedAnchor | null {
  const order = options?.order ?? 50
  const windowsOrder = options?.windowsOrder ?? order
  const mountAttr = options?.mountAttr ?? DEFAULT_MOUNT_ATTR
  const windowsAttr = options?.windowsAttr ?? DEFAULT_WINDOWS_ATTR
  const railAttr = options?.railAttr ?? DEFAULT_RAIL_ATTR
  const extraExcludeSelector = options?.extraExcludeSelector

  const [anchor, setAnchor] = useState<CollapsedAnchor | null>(null)

  useLayoutEffect(() => {
    const marker = overlayRef.current
    const frame = marker?.closest?.('[data-shell-overlay]')?.parentElement ?? null
    if (frame === null || !active) {
      setAnchor(prev => (prev === null ? prev : null))
      return
    }

    const doc = frame.ownerDocument
    const rootEl = doc.documentElement
    let currentMount: HTMLElement | null = null
    let currentMode: AnchorLayoutMode | null = null
    let currentSeat: HTMLElement | null = null
    let observedWinSiblings = new Set<HTMLElement>()
    let seatObserver: ResizeObserver | undefined
    let windowsObserver: ResizeObserver | undefined
    let savedLeadingClearance: string | undefined
    let savedWindowsMenuStart: string | undefined
    let lastWrittenLeadingClearance: string | undefined
    let lastWrittenWindowsMenuStart: string | undefined
    let rafId: number | undefined
    let pendingResolve = false

    const hasRemainingHeaderSiblings = (seat: HTMLElement | null): boolean => {
      if (seat === null || !seat.isConnected) return false
      const siblings = [...(seat.querySelectorAll?.(HEADER_SEAT_SIBLING_SELECTOR) ?? [])]
      return siblings.some(el => el !== currentMount)
    }

    const restoreLeadingClearance = (wasSeat: HTMLElement | null): void => {
      if (wasSeat !== null && hasRemainingHeaderSiblings(wasSeat)) {
        const frameRect = frame.getBoundingClientRect()
        const remRect = wasSeat.getBoundingClientRect()
        if (remRect.width > 0) {
          const clearance = Math.ceil(remRect.right - frameRect.left + 8)
          if (clearance > 0) {
            const value = `${clearance}px`
            frame.style.setProperty('--dsh-frame-leading-clearance', value)
            lastWrittenLeadingClearance = value
            savedLeadingClearance = undefined
            return
          }
        }
      }
      if (savedLeadingClearance !== undefined) {
        if (savedLeadingClearance !== '') {
          frame.style.setProperty('--dsh-frame-leading-clearance', savedLeadingClearance)
        } else {
          frame.style.removeProperty('--dsh-frame-leading-clearance')
        }
        lastWrittenLeadingClearance = undefined
        savedLeadingClearance = undefined
      }
    }

    const restoreWindowsMenuStart = (): void => {
      const remaining = findWindowsSiblings(frame, currentMount)
      const rightmost = remaining
        .map(el => el.getBoundingClientRect())
        .filter(rect => rect.width > 0)
        .reduce((max, rect) => Math.max(max, rect.right), 0)
      if (rightmost > 0) {
        const value = `${Math.ceil(rightmost + 8)}px`
        rootEl.style.setProperty('--dsh-windows-menu-start', value)
        lastWrittenWindowsMenuStart = value
        savedWindowsMenuStart = undefined
        return
      }
      if (savedWindowsMenuStart !== undefined) {
        if (savedWindowsMenuStart !== '') {
          rootEl.style.setProperty('--dsh-windows-menu-start', savedWindowsMenuStart)
        } else {
          rootEl.style.removeProperty('--dsh-windows-menu-start')
        }
        lastWrittenWindowsMenuStart = undefined
        savedWindowsMenuStart = undefined
      }
    }

    const cleanupMount = (): void => {
      seatObserver?.disconnect()
      seatObserver = undefined
      windowsObserver?.disconnect()
      windowsObserver = undefined
      observedWinSiblings.clear()
      const wasSeat = currentSeat
      const wasMode = currentMode
      currentSeat = null
      currentMount?.remove()
      currentMount = null
      currentMode = null
      if (wasMode === 'header-seat') {
        restoreLeadingClearance(wasSeat)
      } else if (wasMode === 'windows-caption') {
        restoreWindowsMenuStart()
      }
    }

    const syncLeadingClearance = (): void => {
      if (currentMode !== 'header-seat' || currentSeat === null || !currentSeat.isConnected) return
      const frameRect = frame.getBoundingClientRect()
      const seatRect = currentSeat.getBoundingClientRect()
      if (seatRect.width <= 0) return
      const clearance = Math.ceil(seatRect.right - frameRect.left + 8)
      if (clearance > 0) {
        if (savedLeadingClearance === undefined) {
          const hasSibling = hasRemainingHeaderSiblings(currentSeat)
          const existing = frame.style.getPropertyValue('--dsh-frame-leading-clearance')
          savedLeadingClearance = hasSibling || (lastWrittenLeadingClearance !== undefined && existing === lastWrittenLeadingClearance)
            ? ''
            : existing
        }
        const value = `${clearance}px`
        frame.style.setProperty('--dsh-frame-leading-clearance', value)
        lastWrittenLeadingClearance = value
      }
    }

    const syncWindowsMenuStart = (): void => {
      if (currentMode !== 'windows-caption' || currentMount === null || !currentMount.isConnected) return
      const left = measureWindowsLeft(frame, currentMount, windowsOrder)
      currentMount.style.left = `${left}px`
      const siblings = findWindowsSiblings(frame, currentMount)
      const allRects = [currentMount, ...siblings]
        .map(el => el.getBoundingClientRect())
        .filter(rect => rect.width > 0)
      if (allRects.length > 0) {
        if (savedWindowsMenuStart === undefined) {
          const existing = rootEl.style.getPropertyValue('--dsh-windows-menu-start')
          savedWindowsMenuStart = siblings.length > 0 || (lastWrittenWindowsMenuStart !== undefined && existing === lastWrittenWindowsMenuStart)
            ? ''
            : existing
        }
        const rightmost = Math.max(...allRects.map(rect => rect.right))
        const value = `${Math.ceil(rightmost + 8)}px`
        rootEl.style.setProperty('--dsh-windows-menu-start', value)
        lastWrittenWindowsMenuStart = value
      }
    }

    const syncObservedWindowsSiblings = (): void => {
      if (windowsObserver === undefined) return
      const next = new Set(findWindowsSiblings(frame, currentMount))
      for (const el of observedWinSiblings) {
        if (!next.has(el)) windowsObserver.unobserve(el)
      }
      for (const el of next) {
        if (!observedWinSiblings.has(el)) windowsObserver.observe(el)
      }
      observedWinSiblings = next
    }

    const resolve = (): void => {
      const collapsed = frame.hasAttribute('data-sidebar-collapsed')
      if (!collapsed) {
        cleanupMount()
        setAnchor(prev => (prev === null ? prev : null))
        return
      }

      const leadingSeat = frame.querySelector<HTMLElement>(':scope > [data-shell-leading]')
      if (leadingSeat !== null && !leadingSeat.hasAttribute('inert')) {
        const beforeEl = findHeaderSeatInsertionTarget(leadingSeat, order, currentMount)
        if (currentMode === 'header-seat' && currentMount !== null && currentMount.parentElement === leadingSeat) {
          if (
            beforeEl !== null
            && currentMount.nextElementSibling !== beforeEl
            && typeof leadingSeat.insertBefore === 'function'
          ) {
            leadingSeat.insertBefore(currentMount, beforeEl)
          }
          syncLeadingClearance()
          return
        }
        cleanupMount()
        const mount = doc.createElement('span')
        mount.setAttribute(DATA_ANCHOR_ROLE, 'header-seat')
        mount.setAttribute(DATA_ANCHOR_ORDER, String(order))
        mount.setAttribute(mountAttr, '')
        if (beforeEl !== null && typeof leadingSeat.insertBefore === 'function') {
          leadingSeat.insertBefore(mount, beforeEl)
        } else {
          leadingSeat.appendChild(mount)
        }
        currentMount = mount
        currentMode = 'header-seat'
        currentSeat = leadingSeat
        if (typeof ResizeObserver === 'function') {
          seatObserver = new ResizeObserver(syncLeadingClearance)
          seatObserver.observe(leadingSeat)
          seatObserver.observe(mount)
        }
        syncLeadingClearance()
        setAnchor({ mode: 'header-seat', target: mount })
        return
      }

      if (rootEl.hasAttribute('data-windows-titlebar')) {
        if (currentMode === 'windows-caption' && currentMount !== null && currentMount.parentElement === frame) {
          syncObservedWindowsSiblings()
          syncWindowsMenuStart()
          return
        }
        cleanupMount()
        const mount = doc.createElement('span')
        mount.setAttribute(DATA_ANCHOR_ROLE, 'windows-caption')
        mount.setAttribute(DATA_ANCHOR_ORDER, String(windowsOrder))
        mount.setAttribute(windowsAttr, '')
        frame.appendChild(mount)
        currentMount = mount
        currentMode = 'windows-caption'
        if (typeof ResizeObserver === 'function') {
          windowsObserver = new ResizeObserver(syncWindowsMenuStart)
          windowsObserver.observe(mount)
          syncObservedWindowsSiblings()
        }
        syncWindowsMenuStart()
        setAnchor({ mode: 'windows-caption', target: mount })
        return
      }

      // Wait until wide sidebar content unmounts so rail mounts do not flash during the 150ms fade.
      if ((frame.querySelector?.('[data-sidebar-scrollport]') ?? null) !== null) {
        cleanupMount()
        setAnchor(prev => (prev === null ? prev : null))
        return
      }

      const toggleButton = frame.querySelector?.<HTMLElement>('[data-sidebar-toggle]') ?? null
      const logoRow = toggleButton?.parentElement ?? null
      const sidebarRoot = logoRow?.parentElement ?? null
      if (logoRow === null || sidebarRoot === null) {
        cleanupMount()
        setAnchor(prev => (prev === null ? prev : null))
        return
      }

      const insertBeforeEl = findRailInsertionAnchor(sidebarRoot, logoRow, order, currentMount)
      if (currentMode === 'rail' && currentMount !== null && currentMount.parentElement === sidebarRoot) {
        if (
          insertBeforeEl !== null
          && insertBeforeEl !== currentMount
          && currentMount.nextElementSibling !== insertBeforeEl
        ) {
          sidebarRoot.insertBefore(currentMount, insertBeforeEl)
        }
        return
      }

      cleanupMount()
      const mount = doc.createElement('div')
      mount.setAttribute(DATA_ANCHOR_ROLE, 'rail')
      mount.setAttribute(DATA_ANCHOR_ORDER, String(order))
      mount.setAttribute(railAttr, '')
      sidebarRoot.insertBefore(mount, insertBeforeEl)
      currentMount = mount
      currentMode = 'rail'
      setAnchor({ mode: 'rail', target: mount })
    }

    const scheduleResolve = (): void => {
      if (pendingResolve) return
      pendingResolve = true
      const schedule = doc.defaultView?.requestAnimationFrame
      if (typeof schedule === 'function') {
        const id = schedule(() => {
          pendingResolve = false
          rafId = undefined
          resolve()
        })
        if (pendingResolve) rafId = id
      } else {
        pendingResolve = false
        resolve()
      }
    }

    resolve()

    const frameObserver = typeof MutationObserver === 'function'
      ? new MutationObserver(records => {
          if (records.some(record => isRelevantFrameMutation(record, frame, currentSeat, currentMount, extraExcludeSelector))) {
            scheduleResolve()
          }
        })
      : undefined
    frameObserver?.observe(frame, {
      attributes: true,
      attributeFilter: ['data-sidebar-collapsed', 'data-sidebar-drawer', 'data-sidebar-scrollport', 'inert'],
      childList: true,
      subtree: true,
    })

    const rootObserver = typeof MutationObserver === 'function'
      ? new MutationObserver(scheduleResolve)
      : undefined
    rootObserver?.observe(rootEl, {
      attributes: true,
      attributeFilter: ['data-fullscreen', 'data-platform', 'data-windows-titlebar'],
    })

    const onResize = (): void => {
      syncLeadingClearance()
      syncWindowsMenuStart()
    }
    doc.defaultView?.addEventListener('resize', onResize)

    return () => {
      pendingResolve = false
      if (rafId !== undefined) {
        doc.defaultView?.cancelAnimationFrame?.(rafId)
        rafId = undefined
      }
      doc.defaultView?.removeEventListener('resize', onResize)
      frameObserver?.disconnect()
      rootObserver?.disconnect()
      cleanupMount()
      setAnchor(null)
    }
  }, [overlayRef, active, order, windowsOrder, mountAttr, windowsAttr, railAttr, extraExcludeSelector])

  return anchor
}
