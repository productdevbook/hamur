import { expect, it } from 'vitest'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../react/tabs.tsx'
import { slot } from '../react/parts.tsx'
import { render } from '../react/render.tsx'
import './forced-colors.ts'

it.each(['default', 'line'] as const)('marks the active %s tab in forced colors', async (variant) => {
  await render(
    <Tabs defaultValue="account">
      <TabsList variant={variant}>
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account">Account settings</TabsContent>
      <TabsContent value="password">Password settings</TabsContent>
    </Tabs>,
  )
  const active = slot('tabs-trigger')!
  expect(active.getAttribute('aria-selected')).toBe('true')
  const paint = (node: Element) => {
    const style = getComputedStyle(node)
    const after = getComputedStyle(node, '::after')
    const canvas = getComputedStyle(document.body).backgroundColor
    const background = style.backgroundColor === 'rgba(0, 0, 0, 0)' ? canvas : style.backgroundColor
    return [
      style.color,
      style.outline,
      style.borderColor,
      style.textDecoration,
      background,
      after.opacity === '0' ? canvas : after.backgroundColor,
    ]
  }
  expect(paint(active)).not.toEqual(paint(active.nextElementSibling!))
})
