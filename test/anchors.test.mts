import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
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

test('emitted declarations do not reference @deepseek-ai or Node ambient types', async () => {
  const dts = await readFile(new URL('../dist/index.d.ts', import.meta.url), 'utf8')
  const anchorDts = await readFile(new URL('../dist/collapsed-anchor.d.ts', import.meta.url), 'utf8')
  const footerDts = await readFile(new URL('../dist/footer-space.d.ts', import.meta.url), 'utf8')
  for (const content of [dts, anchorDts, footerDts]) {
    assert.doesNotMatch(content, /(?:from\s+['"]|reference\s+types=['"])@deepseek-ai\//)
    assert.doesNotMatch(content, /(?:from\s+['"]|reference\s+types=['"])node:/)
  }
})
