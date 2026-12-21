import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  findBlankCornerInsertionTarget,
  isRelevantBlankHeaderMutation,
  isRelevantFrameMutation,
  observeSidebarFooterSpace,
  type MutationRecordLike,
} from '../dist/index.js'

function fakeElement(
  attrs: Record<string, string> = {},
  opts: { readonly inConversation?: boolean; readonly inAcpBody?: boolean; readonly hasChromeDescendant?: boolean } = {},
) {
  return {
    hasAttribute: (name: string) => name in attrs,
    getAttribute: (name: string) => (name in attrs ? attrs[name]! : null),
    closest: (selector: string) => {
      if (opts.inConversation && selector.includes('conversation')) return {}
      if (opts.inAcpBody && selector.includes('.acp-body')) return {}
      return null
    },
    querySelector: () => (opts.hasChromeDescendant ? {} : null),
  }
}

test('isRelevantFrameMutation ignores streaming conversation and custom excluded updates while catching chrome changes', () => {
  const frame = fakeElement({ 'data-sidebar-collapsed': 'true' })
  const seat = fakeElement({ 'data-shell-leading': '' })
  const mount = fakeElement({ 'data-dsh-collapsed-anchor': 'header-seat' })
  const chatBubble = fakeElement({}, { inConversation: true })
  const acpNode = fakeElement({}, { inAcpBody: true })

  const ignoredChat: MutationRecordLike = {
    type: 'childList',
    target: chatBubble,
    addedNodes: [fakeElement({}, { inConversation: true })],
  }
  assert.equal(isRelevantFrameMutation(ignoredChat, frame, seat, mount), false)

  const ignoredAcp: MutationRecordLike = {
    type: 'childList',
    target: acpNode,
    addedNodes: [fakeElement({}, { inAcpBody: true })],
  }
  assert.equal(isRelevantFrameMutation(ignoredAcp, frame, seat, mount, '.acp-body'), false)

  assert.equal(isRelevantFrameMutation({ type: 'attributes', target: frame }, frame, seat, mount), true)
  assert.equal(isRelevantFrameMutation({ type: 'attributes', target: seat }, frame, seat, mount), true)
  assert.equal(
    isRelevantFrameMutation({ type: 'attributes', target: fakeElement(), attributeName: 'data-sidebar-scrollport' }, frame, seat, mount),
    true,
  )
  assert.equal(
    isRelevantFrameMutation(
      { type: 'childList', target: fakeElement(), addedNodes: [fakeElement({ 'data-dsh-collapsed-anchor': 'header-seat' })] },
      frame,
      seat,
      mount,
    ),
    true,
  )
})

test('observeSidebarFooterSpace returns undefined safely in non-DOM Node environment', () => {
  const dispose = observeSidebarFooterSpace({} as HTMLElement, () => {}, {
    limitProperty: '--test-limit',
    headerSelector: '.header',
    listSelector: '.list',
    rowHeight: 32,
  })
  assert.equal(dispose, undefined)
})

test('findBlankCornerInsertionTarget orders blank-header anchors ascending before non-anchor corner controls', () => {
  const anchorHub = fakeElement({ 'data-dsh-blank-header-anchor': '', 'data-dsh-collapsed-anchor-order': '-80' })
  const anchorWatched = fakeElement({ 'data-dsh-blank-header-anchor': '', 'data-dsh-collapsed-anchor-order': '-60' })
  const expandSlot = fakeElement({ 'data-slot': 'conversation.session.header.corner' })
  const noteBtn = fakeElement({ class: 'dsh-an-headerBtn' })
  const corner = { children: [anchorHub, anchorWatched, expandSlot, noteBtn] } as unknown as HTMLElement

  assert.equal(findBlankCornerInsertionTarget(corner, -90, null), anchorHub)
  assert.equal(findBlankCornerInsertionTarget(corner, -70, null), anchorWatched)
  assert.equal(findBlankCornerInsertionTarget(corner, -50, null), expandSlot)
  assert.equal(findBlankCornerInsertionTarget(corner, -60, anchorWatched as unknown as HTMLElement), expandSlot)

  const emptyCorner = { children: [] } as unknown as HTMLElement
  assert.equal(findBlankCornerInsertionTarget(emptyCorner, -70, null), null)
})

test('isRelevantBlankHeaderMutation ignores streaming chat noise while catching collapse and header mounts', () => {
  const frame = fakeElement({ 'data-sidebar-collapsed': '' })
  const mount = fakeElement({ 'data-dsh-blank-header-anchor': '' })
  const chatNode = {
    hasAttribute: () => false,
    matches: () => false,
    closest: (selector: string) => (selector.includes('conversation.chat.flow') ? {} : null),
    querySelector: () => null,
  }
  const headerCorner = {
    hasAttribute: (name: string) => name === 'data-conversation-header-corner',
    matches: () => false,
    closest: () => null,
    querySelector: () => null,
  }
  const utilities = {
    hasAttribute: () => false,
    matches: (selector: string) => selector.includes('conversation.session.header.utilities'),
    closest: () => null,
    querySelector: () => null,
  }

  assert.equal(isRelevantBlankHeaderMutation({ type: 'attributes', target: frame, attributeName: 'data-sidebar-collapsed' }, frame, mount), true)
  assert.equal(isRelevantBlankHeaderMutation({ type: 'attributes', target: frame, attributeName: 'data-dragging' }, frame, mount), false)
  assert.equal(isRelevantBlankHeaderMutation({ type: 'childList', target: chatNode, addedNodes: [chatNode] }, frame, mount), false)
  assert.equal(isRelevantBlankHeaderMutation({ type: 'childList', target: fakeElement(), addedNodes: [headerCorner] }, frame, mount), true)
  assert.equal(isRelevantBlankHeaderMutation({ type: 'childList', target: fakeElement(), removedNodes: [utilities] }, frame, mount), true)
})

test('emitted declarations do not reference @deepseek-ai or Node ambient types', async () => {
  const dts = await readFile(new URL('../dist/index.d.ts', import.meta.url), 'utf8')
  const anchorDts = await readFile(new URL('../dist/collapsed-anchor.d.ts', import.meta.url), 'utf8')
  const footerDts = await readFile(new URL('../dist/footer-space.d.ts', import.meta.url), 'utf8')
  const rightDts = await readFile(new URL('../dist/right-header-anchor.d.ts', import.meta.url), 'utf8')
  for (const content of [dts, anchorDts, footerDts, rightDts]) {
    assert.doesNotMatch(content, /(?:from\s+['"]|reference\s+types=['"])@deepseek-ai\//)
    assert.doesNotMatch(content, /(?:from\s+['"]|reference\s+types=['"])node:/)
  }
})
