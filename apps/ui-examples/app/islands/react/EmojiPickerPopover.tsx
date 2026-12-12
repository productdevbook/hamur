import * as React from 'react'
import { EmojiPicker } from '@hamur/ui-react/emoji-picker'
import { Popover } from '@hamur/ui-react/popover'
import { loadEmojiData } from '../../assets/emoji-data'
import { play } from './_play'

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
              data={loadEmojiData}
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
