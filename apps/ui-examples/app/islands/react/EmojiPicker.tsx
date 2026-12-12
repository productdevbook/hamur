import * as React from 'react'
import { addRecent } from '@hamur/ui-core'
import { EmojiPicker } from '@hamur/ui-react/emoji-picker'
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

const categories = Object.entries(labels)

const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

export default function EmojiPickerExample() {
  const [recent, setRecent] = React.useState<string[]>([])
  const [last, setLast] = React.useState('none')
  return (
    <div className="stack">
      <EmojiPicker.Root
        className="emoji-picker"
        data={loadEmoji}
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
