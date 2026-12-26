import { afterEach, expect, it } from 'vitest'
import { Repeater, RepeaterItem, RepeaterList, RepeaterAdd } from '../../react/repeater.tsx'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

it('styles rows created by the add button', async () => {
  await render(
    <Repeater defaultValue={[{ id: 'a' }]} createItem={() => ({ id: 'b' })}>
      <RepeaterList>{(item) => <RepeaterItem value={item}>{item.id}</RepeaterItem>}</RepeaterList>
      <RepeaterAdd>Add</RepeaterAdd>
    </Repeater>,
  )
  expect(slot('repeater-item')!.classList.contains('border')).toBe(true)
  await interact(() => slot('repeater-add')!.click())
  expect(slot('repeater-list')!.querySelectorAll('[data-slot="repeater-item"]')).toHaveLength(2)
})
