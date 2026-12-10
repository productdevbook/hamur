import { Splitter } from '../../../../../src/splitter'

export function App() {
  return (
    <Splitter.Root>
      <Splitter.Panel value="sidebar" defaultSize={35} minSize={30} collapsible collapsedSize={14}>
        <nav>
          <a href="#inbox">Inbox</a>
        </nav>
      </Splitter.Panel>
      <Splitter.Separator />
      <Splitter.Panel value="main" minSize={40}>
        <p>Main</p>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
