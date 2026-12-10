// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { placeAfterPortalNode, placeTriggerGuardAfterPortalNode } from '../src/popups/portalOwner'

function setup(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.replaceChildren(root)
  const get = (id: string) => root.querySelector(`#${id}`)!
  const order = () => Array.from(root.children, (child) => child.id)
  return { root, get, order }
}

const GUARDS =
  '<span id="before" data-base-ui-focus-guard data-type="outside"></span>' +
  '<span id="owner" aria-owns="portal"></span>' +
  '<span id="after" data-base-ui-focus-guard data-type="outside"></span>'

describe('placeAfterPortalNode', () => {
  it('moves the guards after the portal node when nothing rendered follows them', () => {
    const { get, order } = setup(
      `<button id="trigger"></button>${GUARDS}<div id="portal" data-base-ui-portal></div>`,
    )
    placeAfterPortalNode(get('portal'), [get('before'), get('owner'), get('after')])
    expect(order()).toEqual(['trigger', 'portal', 'before', 'owner', 'after'])
  })

  it('keeps the guards before the next rendered element, as React inserts them there', () => {
    const { get, order } = setup(
      `${GUARDS}<input id="input"><div id="portal" data-base-ui-portal></div>`,
    )
    placeAfterPortalNode(get('portal'), [get('before'), get('owner'), get('after')])
    expect(order()).toEqual(['before', 'owner', 'after', 'input', 'portal'])
  })

  it('keeps the guards before rendered text, but not before comments or blank text', () => {
    const { get, order } = setup(
      `${GUARDS}<!--anchor--> \n<div id="portal" data-base-ui-portal></div>`,
    )
    placeAfterPortalNode(get('portal'), [get('before'), get('owner'), get('after')])
    expect(order()).toEqual(['portal', 'before', 'owner', 'after'])

    const text = setup(`${GUARDS}Label<div id="portal" data-base-ui-portal></div>`)
    placeAfterPortalNode(text.get('portal'), [
      text.get('before'),
      text.get('owner'),
      text.get('after'),
    ])
    expect(text.order()).toEqual(['before', 'owner', 'after', 'portal'])
  })

  it('passes over another portal node and inserts before the next rendered element', () => {
    const { get, order } = setup(
      `${GUARDS}<div id="other" data-base-ui-portal></div><input id="input"><div id="portal" data-base-ui-portal></div>`,
    )
    placeAfterPortalNode(get('portal'), [get('before'), get('owner'), get('after')])
    expect(order()).toEqual(['other', 'before', 'owner', 'after', 'input', 'portal'])
  })

  it('restores the order of guards before the next rendered element', () => {
    const { get, order } = setup(
      `<span id="after" data-base-ui-focus-guard data-type="outside"></span><span id="before" data-base-ui-focus-guard data-type="outside"></span><input id="input"><div id="portal" data-base-ui-portal></div>`,
    )
    placeAfterPortalNode(get('portal'), [get('before'), null, get('after')])
    expect(order()).toEqual(['before', 'after', 'input', 'portal'])
  })
})

describe('placeTriggerGuardAfterPortalNode', () => {
  it('moves the guard after the portal node when nothing rendered follows it', () => {
    const { get, order } = setup(
      `<button id="trigger"></button><span id="guard" data-base-ui-focus-guard></span>${GUARDS}<div id="portal" data-base-ui-portal><div id="popup"></div></div>`,
    )
    placeTriggerGuardAfterPortalNode(get('guard'), get('portal').querySelector('#popup'))
    expect(order()).toEqual(['trigger', 'before', 'owner', 'after', 'portal', 'guard'])
    placeAfterPortalNode(get('portal'), [get('before'), get('owner'), get('after')])
    expect(order()).toEqual(['trigger', 'portal', 'guard', 'before', 'owner', 'after'])
  })

  it('keeps the guard before the next rendered element', () => {
    const { get, order } = setup(
      `<button id="trigger"></button><span id="guard" data-base-ui-focus-guard></span><input id="input"><div id="portal" data-base-ui-portal><div id="popup"></div></div>`,
    )
    placeTriggerGuardAfterPortalNode(get('guard'), get('portal').querySelector('#popup'))
    expect(order()).toEqual(['trigger', 'guard', 'input', 'portal'])
  })
})
