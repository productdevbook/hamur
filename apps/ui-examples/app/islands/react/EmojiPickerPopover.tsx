import * as React from 'react'
import { EmojiPicker } from '@hamur/ui-react/emoji-picker'
import { Popover } from '@hamur/ui-react/popover'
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
  const [open, setOpen] = React.useState(false)
  const [chosen, setChosen] = React.useState('')
  return (
    <Popover.Root open={open} onOpenChange={setOpen} {...play('Root')}>
      <Popover.Trigger className="button" {...play('Trigger')}>
        {chosen || 'Add a reaction'}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8}>
          <Popover.Popup className="popover emoji-picker-popup" aria-label="Reaction">
            <EmojiPicker.Root
              className="emoji-picker"
              data={loadEmoji}
              columns={6}
              onEmojiSelect={(emoji) => {
                setChosen(emoji.emoji)
                setOpen(false)
              }}
            >
              <EmojiPicker.Search className="emoji-picker-search" />
              <EmojiPicker.Viewport className="emoji-picker-viewport">
                <EmojiPicker.Empty className="emoji-picker-note">No emoji found</EmojiPicker.Empty>
                <EmojiPicker.List className="emoji-picker-list">
                  {({ groups }) =>
                    groups.map((group) => (
                      <EmojiPicker.Group key={group.id} group={group} className="emoji-picker-group">
                        <EmojiPicker.GroupLabel group={group} className="emoji-picker-group-label" />
                        {group.rows.map((row) => (
                          <EmojiPicker.Row key={row.index} row={row} className="emoji-picker-row">
                            {row.cells.map((cell) => (
                              <EmojiPicker.Item
                                key={cell.key}
                                cell={cell}
                                className="emoji-picker-item"
                              />
                            ))}
                          </EmojiPicker.Row>
                        ))}
                      </EmojiPicker.Group>
                    ))
                  }
                </EmojiPicker.List>
              </EmojiPicker.Viewport>
            </EmojiPicker.Root>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
