import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { Tabs } from '@base-ui/react/tabs'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByTestId('root')
const tabs = () => screen.getAllByRole('tab')

function Parts() {
  return (
    <React.Fragment>
      <Tabs.List>
        <Tabs.Tab value="a">a</Tabs.Tab>
        <Tabs.Tab value="b">b</Tabs.Tab>
        <Tabs.Tab value="c">c</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="a">A</Tabs.Panel>
      <Tabs.Panel value="b">B</Tabs.Panel>
      <Tabs.Panel value="c">C</Tabs.Panel>
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState('a')
  return (
    <Tabs.Root
      data-testid="root"
      value={value}
      valueChangeAction={async (next: string) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Parts />
    </Tabs.Root>
  )
}

describeActionContract({
  title: '<Tabs.Root /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <Tabs.Root data-testid="root" defaultValue="a" {...props}>
      <Parts />
    </Tabs.Root>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: tabs,
  root,
  shown: () =>
    tabs()
      .filter((tab) => tab.getAttribute('aria-selected') === 'true')
      .map((tab) => tab.textContent)
      .join(','),
  presses: [1, 2, 0],
  values: ['b', 'c', 'a'],
  shownAfter: ['b', 'c', 'a'],
  initial: 'a',
})
