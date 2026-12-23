import * as React from 'react'
import { TokenField } from '@hamur/ui-react/token-field'
import { play } from './_play'

type Segment =
  | { type: 'text'; text: string }
  | { type: 'token'; text: string; kind?: string | undefined; value?: unknown }

const tokenize = (text: string): Segment[] =>
  text
    .split(/(?<=^|\s)(#[\p{L}\p{N}_-]+)/u)
    .map((part, index) =>
      index % 2 ? { type: 'token', text: part, kind: 'tag' } : { type: 'text', text: part },
    )

const tagsOf = (value: readonly Segment[]) =>
  value
    .filter((segment) => segment.type === 'token')
    .map((segment) => segment.text)
    .join(' ')

export default function TokenFieldTokenizeExample() {
  const [tags, setTags] = React.useState('')
  return (
    <TokenField.Root
      placeholder="Write a note with #tags"
      multiline
      tokenize={tokenize}
      {...play('Root', { onValueChange: (value: Segment[]) => setTags(tagsOf(value)) })}
    >
      <div className="field">
        <span className="select-label">Note</span>
        <TokenField.Input
          className="token-field"
          aria-label="Note"
          {...play('Input')}
        />
        <p className="muted">Tags: {tags || 'none'}</p>
      </div>
    </TokenField.Root>
  )
}
