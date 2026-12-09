import * as React from 'react'
import { Composite } from '@hamur/ui-react/composite'
import { play } from '../play'

export default function CompositeExample() {
  const [last, setLast] = React.useState('nothing yet')
  return (
    <div className="stack">
      <Composite.Root
        className="toolbar"
        role="toolbar"
        aria-label="Text formatting"
        orientation="horizontal"
        enableHomeAndEndKeys
        {...play('Root')}
      >
        <Composite.Item
          className="toolbar-button"
          render={<button type="button" />}
          onClick={() => setLast('Bold')}
          {...play('Item')}
        >
          Bold
        </Composite.Item>
        <Composite.Item
          className="toolbar-button"
          render={<button type="button" />}
          onClick={() => setLast('Italic')}
          {...play('Item')}
        >
          Italic
        </Composite.Item>
        <Composite.Item
          className="toolbar-button"
          render={<button type="button" />}
          onClick={() => setLast('Underline')}
          {...play('Item')}
        >
          Underline
        </Composite.Item>
        <Composite.Item
          className="toolbar-button"
          render={<button type="button" />}
          disabled
          {...play('Item')}
        >
          Strike
        </Composite.Item>
        <Composite.Item
          className="input toolbar-input"
          render={<input />}
          aria-label="Font size"
          defaultValue="14"
          {...play('Item')}
        />
      </Composite.Root>
      <p className="muted">Last pressed: {last}</p>
    </div>
  )
}
