/**
 * Adaptive vertical-space observer for expandable sections registered into
 * DSH's `sidebar.footer.action` slot.
 *
 * Measures remaining vertical height in the left sidebar above the footer and
 * settings area without counting the section's own current height, writes a
 * CSS custom property capping list height, and disables expansion when space
 * falls below a single row label so the footer settings control stays visible.
 */

export interface SidebarFooterSpaceOptions {
  /** CSS custom property written on `section` (for example `--acp-sidebar-list-limit`). */
  readonly limitProperty: string
  /** Selector for the section's disclosure header inside `section`. */
  readonly headerSelector: string
  /** Selector for the scrollable list body inside `section` (for focus preservation when clipped). */
  readonly listSelector: string
  /** Minimum height in pixels reserved for one visible list row when space allows. */
  readonly rowHeight: number
  /** Minimum clearance in pixels below which the list collapses to 0 and reports clipped. Default: 23. */
  readonly labelBottom?: number
}

type MeasureChild = (child: HTMLElement, style: CSSStyleDeclaration) => number | undefined

function* flowChildren(parent: HTMLElement, observed: Set<Element>): Generator<[HTMLElement, CSSStyleDeclaration]> {
  for (const child of parent.children) {
    if (!(child instanceof HTMLElement) || child.tagName === 'STYLE') continue
    const style = getComputedStyle(child)
    if (style.display === 'contents') {
      yield* flowChildren(child, observed)
    } else if (style.position !== 'absolute' && style.position !== 'fixed') {
      observed.add(child)
      if (style.display !== 'none') yield [child, style]
    }
  }
}

function contentBlockSize(parent: HTMLElement, observed: Set<Element>, measureChild?: MeasureChild): number {
  const top = parent.getBoundingClientRect().top - parent.scrollTop
  let end = 0
  let offset = 0
  for (const [child, style] of flowChildren(parent, observed)) {
    const rect = child.getBoundingClientRect()
    const height = measureChild?.(child, style) ?? rect.height
    end = Math.max(end, rect.top - top + offset + height + (Number.parseFloat(style.marginBlockEnd) || 0))
    offset += height - rect.height
  }
  const style = getComputedStyle(parent)
  return end + Number.parseFloat(style.paddingBlockEnd) + Number.parseFloat(style.borderBlockEndWidth)
}

function navigationBlockSize(scrollport: HTMLElement, observed: Set<Element>): number {
  const outlet = scrollport.querySelector<HTMLElement>('[data-slot="sidebar.workspaces"]')
  const sessions = outlet?.querySelector<HTMLElement>('[data-sidebar-list-area]')
  const workspace = sessions?.parentElement
  const region = outlet?.parentElement
  if (!workspace || !region) return contentBlockSize(scrollport, observed)
  observed.add(workspace)

  const measurePane: MeasureChild = (child, style) => {
    if (child === sessions || style.overflowY === 'auto' || style.overflowY === 'scroll') {
      return contentBlockSize(child, observed)
    }
    if (style.display === 'flex' && style.flexDirection === 'column' && Number(style.flexGrow) > 0) {
      return contentBlockSize(child, observed, measurePane)
    }
    return undefined
  }

  return contentBlockSize(scrollport, observed, child => (child === region
    ? workspace.getBoundingClientRect().top - region.getBoundingClientRect().top
      + contentBlockSize(workspace, observed, measurePane)
    : undefined))
}

/** Observe available sidebar vertical space and cap `options.limitProperty`. */
export function observeSidebarFooterSpace(
  section: HTMLElement,
  setClipped: (clipped: boolean) => void,
  options: SidebarFooterSpaceOptions,
): (() => void) | undefined {
  if (
    typeof ResizeObserver === 'undefined'
    || typeof MutationObserver === 'undefined'
    || typeof getComputedStyle !== 'function'
    || typeof requestAnimationFrame !== 'function'
  ) {
    return undefined
  }

  const labelBottom = options.labelBottom ?? 23
  const outlet = section.closest?.('[data-slot="sidebar.footer.action"]')
  const foot = outlet?.parentElement?.parentElement
  const column = foot?.parentElement
  const scrollport = column?.querySelector<HTMLElement>('[data-sidebar-scrollport]')
  const header = section.querySelector<HTMLElement>(options.headerSelector)
  if (!foot || !column || !scrollport || !header) return undefined

  let frame: number | undefined
  let clipped = false
  let observed = new Set<Element>()
  const sizes = new ResizeObserver(schedule)
  const contents = new MutationObserver(schedule)
  contents.observe(scrollport, { childList: true, subtree: true })

  const measure = (): void => {
    frame = undefined
    const next = new Set<Element>([column, foot, section, scrollport, header])
    const navigation = navigationBlockSize(scrollport, next)
    for (const element of observed) if (!next.has(element)) sizes.unobserve(element)
    for (const element of next) if (!observed.has(element)) sizes.observe(element)
    observed = next

    const paddingEnd = Number.parseFloat(getComputedStyle(column).paddingBlockEnd) || 0
    const bottom = column.getBoundingClientRect().top + column.clientTop + column.clientHeight - paddingEnd
    const otherFooter = foot.getBoundingClientRect().height - section.getBoundingClientRect().height
    const available = Math.max(
      0,
      bottom - scrollport.getBoundingClientRect().top - otherFooter - header.getBoundingClientRect().height,
    )
    const minimum = Math.min(options.rowHeight, available / 2)
    const limit = Math.floor(Math.max(available - Math.max(0, navigation), minimum))
    const nextClipped = limit < labelBottom
    if (nextClipped !== clipped) {
      if (nextClipped && section.querySelector(options.listSelector)?.contains(document.activeElement)) {
        header.querySelector('button')?.focus({ preventScroll: true })
      }
      clipped = nextClipped
      setClipped(clipped)
    }
    section.style.setProperty(options.limitProperty, `${clipped ? 0 : limit}px`)
  }

  function schedule(): void {
    if (frame === undefined) frame = requestAnimationFrame(measure)
  }

  measure()
  return () => {
    if (frame !== undefined) cancelAnimationFrame(frame)
    contents.disconnect()
    sizes.disconnect()
    section.style.removeProperty(options.limitProperty)
  }
}
