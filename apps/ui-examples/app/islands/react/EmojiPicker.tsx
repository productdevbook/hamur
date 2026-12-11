import * as React from 'react'
import { addRecent } from '@hamur/ui-core'
import { EmojiPicker } from '@hamur/ui-react/emoji-picker'
import { emojiData } from '../../assets/emoji-picker-data'
import { play } from './_play'

const categories = [
  ['smileys', 'Smileys'],
  ['people', 'People'],
  ['food', 'Food'],
  ['flags', 'Flags'],
  ['custom', 'Custom'],
]
const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

export default function EmojiPickerExample() {
  const [recent, setRecent] = React.useState<string[]>([])
  const [last, setLast] = React.useState('none')
  return (
    <div className="stack">
      <EmojiPicker.Root
        className="emoji-picker"
        data={emojiData}
        recent={recent}
        {...play('Root', {
          onEmojiSelect: (emoji: { name: string; value: string }) => {
            setLast(emoji.name)
            setRecent((list) => addRecent(list, emoji.value, 16))
          },
        })}
      >
        <div className="emoji-picker-bar">
          <EmojiPicker.Search className="emoji-picker-search" {...play('Search')} />
          <EmojiPicker.SearchClear className="emoji-picker-clear" {...play('SearchClear')}>
            Clear
          </EmojiPicker.SearchClear>
        </div>
        <EmojiPicker.Categories className="emoji-picker-categories" {...play('Categories')}>
          {categories.map(([value, label]) => (
            <EmojiPicker.Category
              key={value}
              value={value}
              className="emoji-picker-category"
              {...play('Category')}
            >
              {label}
            </EmojiPicker.Category>
          ))}
        </EmojiPicker.Categories>
        <EmojiPicker.Viewport className="emoji-picker-viewport" {...play('Viewport')}>
          <EmojiPicker.Loading className="emoji-picker-note" {...play('Loading')}>
            Loading emoji
          </EmojiPicker.Loading>
          <EmojiPicker.Error className="emoji-picker-note" {...play('Error')}>
            Emoji could not be loaded
          </EmojiPicker.Error>
          <EmojiPicker.Empty className="emoji-picker-note" {...play('Empty')}>
            No emoji found
          </EmojiPicker.Empty>
          <EmojiPicker.List className="emoji-picker-list" {...play('List')}>
            {({ groups }) =>
              groups.map((group) => (
                <EmojiPicker.Group
                  key={group.id}
                  group={group}
                  className="emoji-picker-group"
                  {...play('Group')}
                >
                  <EmojiPicker.GroupLabel
                    group={group}
                    className="emoji-picker-group-label"
                    {...play('GroupLabel')}
                  />
                  {group.rows.map((row) => (
                    <EmojiPicker.Row
                      key={row.index}
                      row={row}
                      className="emoji-picker-row"
                      {...play('Row')}
                    >
                      {row.cells.map((cell) => (
                        <EmojiPicker.Item
                          key={cell.key}
                          cell={cell}
                          className="emoji-picker-item"
                          {...play('Item')}
                        />
                      ))}
                    </EmojiPicker.Row>
                  ))}
                </EmojiPicker.Group>
              ))
            }
          </EmojiPicker.List>
        </EmojiPicker.Viewport>
        <div className="emoji-picker-footer">
          <EmojiPicker.ActiveEmoji className="emoji-picker-active" {...play('ActiveEmoji')} />
          <EmojiPicker.SkinTone className="emoji-picker-tones" {...play('SkinTone')}>
            {tones.map((value) => (
              <EmojiPicker.SkinToneItem
                key={value}
                value={value}
                className="emoji-picker-tone"
                {...play('SkinToneItem')}
              />
            ))}
          </EmojiPicker.SkinTone>
        </div>
      </EmojiPicker.Root>
      <p className="muted">
        Last emoji: <span id="emoji-picker-last">{last}</span>
      </p>
    </div>
  )
}
