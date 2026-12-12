import { createSignal, For } from 'solid-js'
import { EmojiPicker } from '@hamur/ui-solid/emoji-picker'
import { Popover } from '@hamur/ui-solid/popover'
import { play } from './_play'

const labels: Record<string, string> = {
  'smileys-emotion': 'Smileys',
  'people-body': 'People',
  'animals-nature': 'Animals',
  'food-drink': 'Food',
  'travel-places': 'Travel',
  activities: 'Activities',
  objects: 'Objects',
  symbols: 'Symbols',
  flags: 'Flags',
  custom: 'Custom',
}

const partyParrot = {
  id: 'party-parrot',
  name: 'party parrot',
  tags: ['party', 'bird'],
  group: 'custom',
  version: 1,
  src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 22 22%22%3E%3Ccircle cx=%2211%22 cy=%2211%22 r=%2210%22 fill=%22%2322c55e%22/%3E%3C/svg%3E',
}

const loadEmoji = () =>
  import('@hamur/emoji-data/en').then(({ default: data }) => ({
    ...data,
    groups: [
      ...data.groups.map((group) => ({ ...group, label: labels[group.id] ?? group.label })),
      { id: 'custom', label: 'Custom' },
    ],
    emojis: [...data.emojis, partyParrot],
  }))

export default function EmojiPickerPopoverExample() {
  const [open, setOpen] = createSignal(false)
  const [chosen, setChosen] = createSignal('')
  return (
    <Popover.Root open={open()} onOpenChange={(next) => setOpen(next)} {...play('Root')}>
      <Popover.Trigger class="button" {...play('Trigger')}>
        {chosen() || 'Add a reaction'}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8}>
          <Popover.Popup class="popover emoji-picker-popup" aria-label="Reaction">
            <EmojiPicker.Root
              class="emoji-picker"
              data={loadEmoji}
              columns={6}
              onEmojiSelect={(emoji) => {
                setChosen(emoji.emoji)
                setOpen(false)
              }}
            >
              <EmojiPicker.Search class="emoji-picker-search" />
              <EmojiPicker.Viewport class="emoji-picker-viewport">
                <EmojiPicker.Empty class="emoji-picker-note">No emoji found</EmojiPicker.Empty>
                <EmojiPicker.List class="emoji-picker-list">
                  {(list) => (
                    <For each={list.groups} keyed={(group) => group.id}>
                      {(group) => (
                        <EmojiPicker.Group group={group()} class="emoji-picker-group">
                          <EmojiPicker.GroupLabel
                            group={group()}
                            class="emoji-picker-group-label"
                          />
                          <For each={group().rows} keyed={(row) => row.index}>
                            {(row) => (
                              <EmojiPicker.Row row={row()} class="emoji-picker-row">
                                <For each={row().cells} keyed={(cell) => cell.key}>
                                  {(cell) => (
                                    <EmojiPicker.Item cell={cell()} class="emoji-picker-item" />
                                  )}
                                </For>
                              </EmojiPicker.Row>
                            )}
                          </For>
                        </EmojiPicker.Group>
                      )}
                    </For>
                  )}
                </EmojiPicker.List>
              </EmojiPicker.Viewport>
            </EmojiPicker.Root>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
