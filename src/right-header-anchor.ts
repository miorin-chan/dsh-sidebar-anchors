/**
 * Right-side collapsed-sidebar header coordination for DSH client plugins.
 *
 * Active conversations mount controls natively inside DSH's public
 * `conversation.session.header.utilities` list slot (ordered by `order`) and
 * gate visibility with `useSidebarCollapsed`. Blank Hero conversations omit
 * `headerUtilities`, so `useBlankHeaderAnchor` portals an ordered sibling into
 * `[data-conversation-header-corner]` before any non-anchor controls (such as
 * the right-sidebar toggle or other corner buttons) while leaving global panels
 * untouched.
 *
 * Host DOM markers verified against `@deepseek-ai/dsh-client-ui-layout` and
 * `@deepseek-ai/dsh-client-ui-conversation` (0.3.0-rc.4):
 * `[data-shell-overlay]`, `[data-sidebar-collapsed]`, `[data-rightbar-col]`,
 * `[data-slot="conversation.session.header.utilities"]`, and
 * `[data-conversation-header-corner]`.
 */

import { useLayoutEffect, useState, type RefObject } from 'react'
import type { MutationRecordLike } from './collapsed-anchor.js'

export interface BlankHeaderAnchorOptions {
  /** Sort order among blank-header right anchors (lower renders first). Default: 50. */
  readonly order?: number
  /** Optional marker attribute stamped on the created anchor span. */
  readonly attr?: string
  /** Optional DOM ref for scoping `ownerDocument` / frame lookup in multi-document shells. */
  readonly ref?: RefObject<HTMLElement | null>
}

const DATA_BLANK_ANCHOR = 'data-dsh-blank-header-anchor'
const DATA_ANCHOR_ORDER = 'data-dsh-collapsed-anchor-order'
const UTILITIES_SELECTOR = '[data-slot="conversation.session.header.utilities"]'
const CORNER_SELECTOR = '[data-conversation-header-corner]'
const RIGHTBAR_SELECTOR = '[data-rightbar-col]'
const NOISE_CONTAINER_SELECTOR = '[data-slot="conversation.chat.flow"], [data-slot="conversation.session"], [data-sidebar-scrollport]'
const HEADER_CHROME_SELECTOR = `${UTILITIES_SELECTOR}, ${CORNER_SELECTOR}, [data-slot="conversation.session.header"], [${DATA_BLANK_ANCHOR}]`

function isElementLike(node: unknown): node is {
  hasAttribute(name: string): boolean
  getAttribute?(name: string): string | null
  matches?(selector: string): boolean
  closest?(selector: string): unknown
  querySelector?(selector: string): unknown
} {
  return typeof node === 'object'
    && node !== null
    && typeof (node as { hasAttribute?: unknown }).hasAttribute === 'function'
}

function findAppFrame(ref?: RefObject<HTMLElement | null>): HTMLElement | null {
  const fromRef = ref?.current?.closest?.('[data-shell-overlay]')?.parentElement
  if (fromRef) return fromRef
  const owner = ref?.current?.ownerDocument ?? (typeof document !== 'undefined' ? document : undefined)
  return owner?.querySelector?.<HTMLElement>('[data-shell-overlay]')?.parentElement ?? null
}

function isInsideRightbar(ref?: RefObject<HTMLElement | null>): boolean {
  return ref?.current != null && ref.current.closest?.(RIGHTBAR_SELECTOR) !== null
}

function readSidebarCollapsed(ref?: RefObject<HTMLElement | null>): boolean {
  if (isInsideRightbar(ref)) return false
  const frame = findAppFrame(ref)
  if (frame !== null) return frame.hasAttribute('data-sidebar-collapsed')
  const owner = ref?.current?.ownerDocument ?? (typeof document !== 'undefined' ? document : undefined)
  return owner?.querySelector?.('[data-sidebar-collapsed]') !== null
}

function queryMainElement(frame: HTMLElement, selector: string): HTMLElement | null {
  const matches = frame.querySelectorAll?.<HTMLElement>(selector)
  if (!matches) return null
  for (let i = 0; i < matches.length; i += 1) {
    const el = matches[i]
    if (el !== undefined && el.closest?.(RIGHTBAR_SELECTOR) === null) return el
  }
  return null
}

function orderOfBlankAnchor(element: Element): number {
  const raw = element.getAttribute?.(DATA_ANCHOR_ORDER)
  if (raw !== null && raw !== undefined && raw !== '') {
    const parsed = Number(raw)
    if (Number.isFinite(parsed)) return parsed
  }
  return 50
}

function touchesBlankHeaderChrome(node: unknown, currentMount: unknown): boolean {
  if (!isElementLike(node)) return false
  if (node === currentMount) return true
  if (node.hasAttribute(DATA_BLANK_ANCHOR) || node.hasAttribute('data-conversation-header-corner')) return true
  if (node.matches?.(HEADER_CHROME_SELECTOR)) return true
  if (typeof node.closest === 'function' && node.closest(NOISE_CONTAINER_SELECTOR) !== null) return false
  return typeof node.querySelector === 'function' && node.querySelector(HEADER_CHROME_SELECTOR) !== null
}

/**
 * Filter frame MutationObserver records for blank-header right anchor resolution:
 * catches sidebar collapse toggles and conversation header mounts/unmounts while
 * ignoring streaming chat and sidebar-list churn.
 */
export function isRelevantBlankHeaderMutation(
  record: MutationRecordLike,
  frame: unknown,
  currentMount: unknown,
): boolean {
  if (record.type === 'attributes') {
    return record.target === frame && record.attributeName === 'data-sidebar-collapsed'
  }
  if (record.type !== 'childList') return false
  if (touchesBlankHeaderChrome(record.target, currentMount)) return true
  for (const list of [record.addedNodes, record.removedNodes]) {
    if (list === undefined) continue
    for (let i = 0; i < list.length; i += 1) {
      if (touchesBlankHeaderChrome(list[i], currentMount)) return true
    }
  }
  return false
}

/**
 * Find the child inside `[data-conversation-header-corner]` before which a blank-header
 * anchor with `myOrder` should be inserted: ordered ascending among peer anchors and
 * always preceding any non-anchor controls (such as the right-sidebar toggle or note entry).
 */
export function findBlankCornerInsertionTarget(
  corner: HTMLElement,
  myOrder: number,
  currentMount: HTMLElement | null,
): Element | null {
  for (const child of corner.children ?? []) {
    if (child === currentMount) continue
    if (!child.hasAttribute?.(DATA_BLANK_ANCHOR)) return child
    if (orderOfBlankAnchor(child) > myOrder) return child
  }
  return null
}

function mutationObserverOf(frame: HTMLElement): typeof MutationObserver | undefined {
  return frame.ownerDocument?.defaultView?.MutationObserver
    ?? (typeof MutationObserver === 'function' ? MutationObserver : undefined)
}

/**
 * Observe whether the host `AppFrame` currently has its left sidebar collapsed
 * (`[data-sidebar-collapsed]`). Watches only the frame's own attribute (no subtree).
 * Returns `false` when `ref` sits inside an embedded right-sidebar conversation.
 */
export function useSidebarCollapsed(ref?: RefObject<HTMLElement | null>): boolean {
  const [collapsed, setCollapsed] = useState<boolean>(() => readSidebarCollapsed(ref))

  useLayoutEffect(() => {
    const sync = (): void => {
      const next = readSidebarCollapsed(ref)
      setCollapsed(prev => (prev === next ? prev : next))
    }
    sync()
    const frame = isInsideRightbar(ref) ? null : findAppFrame(ref)
    const Observer = frame === null ? undefined : mutationObserverOf(frame)
    if (frame === null || Observer === undefined) return
    const observer = new Observer(sync)
    observer.observe(frame, { attributes: true, attributeFilter: ['data-sidebar-collapsed'] })
    return () => { observer.disconnect() }
  }, [ref])

  return collapsed
}

/**
 * Resolve an ordered right-side anchor element on blank Hero conversation headers
 * (`hideChrome = true`, where `conversation.session.header.utilities` is absent and
 * `[data-conversation-header-corner]` is present) while the left sidebar is collapsed.
 *
 * Returns `null` on active conversations (use `conversation.session.header.utilities`),
 * on global panels (Plugins / Schedules / ACP), when the left sidebar is expanded, or
 * when `active` is `false`.
 */
export function useBlankHeaderAnchor(
  active: boolean,
  options?: BlankHeaderAnchorOptions,
): HTMLElement | null {
  const order = options?.order ?? 50
  const attr = options?.attr
  const ref = options?.ref
  const [target, setTarget] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const frame = findAppFrame(ref)
    if (frame === null || !active) {
      setTarget(prev => (prev === null ? prev : null))
      return
    }

    const doc = frame.ownerDocument
    let currentMount: HTMLElement | null = null
    let rafId: number | undefined

    const cleanup = (): void => {
      currentMount?.remove()
      currentMount = null
    }

    const resolve = (): void => {
      if (
        !frame.hasAttribute('data-sidebar-collapsed')
        || queryMainElement(frame, UTILITIES_SELECTOR) !== null
      ) {
        cleanup()
        setTarget(prev => (prev === null ? prev : null))
        return
      }

      const corner = queryMainElement(frame, CORNER_SELECTOR)
      if (corner === null) {
        cleanup()
        setTarget(prev => (prev === null ? prev : null))
        return
      }

      const beforeEl = findBlankCornerInsertionTarget(corner, order, currentMount)
      if (currentMount !== null && currentMount.parentElement === corner) {
        if (currentMount.nextElementSibling !== beforeEl && typeof corner.insertBefore === 'function') {
          corner.insertBefore(currentMount, beforeEl)
        }
        return
      }

      cleanup()
      const mount = doc.createElement('span')
      mount.setAttribute(DATA_BLANK_ANCHOR, '')
      mount.setAttribute(DATA_ANCHOR_ORDER, String(order))
      if (attr) mount.setAttribute(attr, '')
      mount.style.display = 'inline-flex'
      mount.style.alignItems = 'center'
      mount.style.flex = 'none'
      mount.style.marginInlineEnd = '8px'
      // Keep interactive controls clickable inside macOS hiddenInset drag headers.
      mount.style.setProperty('-webkit-app-region', 'no-drag')
      if (typeof corner.insertBefore === 'function') {
        corner.insertBefore(mount, beforeEl)
      } else {
        corner.appendChild(mount)
      }
      currentMount = mount
      setTarget(mount)
    }

    const schedule = (): void => {
      if (rafId !== undefined) return
      const raf = doc.defaultView?.requestAnimationFrame
      if (typeof raf !== 'function') {
        resolve()
        return
      }
      rafId = raf(() => {
        rafId = undefined
        resolve()
      })
    }

    resolve()

    const Observer = mutationObserverOf(frame)
    const observer = Observer !== undefined
      ? new Observer(records => {
          if (records.some(record => isRelevantBlankHeaderMutation(record, frame, currentMount))) schedule()
        })
      : undefined
    observer?.observe(frame, {
      attributes: true,
      attributeFilter: ['data-sidebar-collapsed'],
      childList: true,
      subtree: true,
    })

    return () => {
      if (rafId !== undefined) doc.defaultView?.cancelAnimationFrame?.(rafId)
      observer?.disconnect()
      cleanup()
      setTarget(null)
    }
  }, [active, order, attr, ref])

  return target
}
