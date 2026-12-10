import { For, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { TagsInput } from '../src/tags-input'

const MISMATCH = 'The <TagsInput.Tag> elements do not match `value`'

function mismatchWarnings(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls
    .map((call) => String(call[0]))
    .filter((message) => message.includes(MISMATCH))
}

// The part check runs a task after the commit that mounted the parts.
const settle = async () => {
  await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('TagsInput', () => {
  beforeEach(() => {
    reset()
  })

  // The Clear part reads the tags while the new Tag is registered but not yet in the document.
  it('does not warn that the Tags do not match a controlled value after a tag is added', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const [value, setValue] = createSignal(['react'])
    const { getByRole, getAllByRole } = render(() => (
      <TagsInput.Root value={value()} onValueChange={(next) => setValue(next)}>
        <TagsInput.List aria-label="Topics">
          <For each={value()}>
            {(tag) => (
              <TagsInput.Tag value={tag}>
                <TagsInput.TagContent>
                  <TagsInput.TagText />
                </TagsInput.TagContent>
              </TagsInput.Tag>
            )}
          </For>
        </TagsInput.List>
        <TagsInput.Input />
        <TagsInput.Clear aria-label="Remove all" />
      </TagsInput.Root>
    ))
    flush()
    await settle()

    const input = getByRole('textbox') as HTMLInputElement
    input.value = 'vue,'
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
    flush()
    await settle()

    expect(value()).toEqual(['react', 'vue'])
    expect(getAllByRole('row').map((row) => row.textContent)).toEqual(['react', 'vue'])
    const warnings = mismatchWarnings(warnSpy)
    warnSpy.mockRestore()
    expect(warnings).toEqual([])
  })

  it('warns when the Tags are rendered in another order than the value', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <TagsInput.Root value={['react', 'vue']}>
        <TagsInput.List aria-label="Topics">
          <For each={['vue', 'react']}>
            {(tag) => (
              <TagsInput.Tag value={tag}>
                <TagsInput.TagContent>
                  <TagsInput.TagText />
                </TagsInput.TagContent>
              </TagsInput.Tag>
            )}
          </For>
        </TagsInput.List>
        <TagsInput.Input />
      </TagsInput.Root>
    ))
    flush()
    await settle()

    const warnings = mismatchWarnings(warnSpy)
    warnSpy.mockRestore()
    expect(warnings).toHaveLength(1)
  })
})
