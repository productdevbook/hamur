import { Splitter } from '@hamur/ui-react/splitter'

export default function SplitterThreeExample() {
  return (
    <Splitter.Root className="splitter">
      <Splitter.Panel
        value="inbox"
        aria-labelledby="splitter-three-inbox"
        defaultSize={25}
        minSize={20}
        maxSize={40}
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <h3 id="splitter-three-inbox" className="splitter-pane-title">
            Inbox
          </h3>
          <p className="muted">20% to 40%</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator className="splitter-separator" />
      <Splitter.Panel
        value="message"
        aria-labelledby="splitter-three-message"
        minSize={30}
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <h3 id="splitter-three-message" className="splitter-pane-title">
            Message
          </h3>
          <p className="muted">At least 30%</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator className="splitter-separator" />
      <Splitter.Panel
        value="details"
        aria-labelledby="splitter-three-details"
        defaultSize={25}
        minSize={15}
        maxSize={30}
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <h3 id="splitter-three-details" className="splitter-pane-title">
            Details
          </h3>
          <p className="muted">15% to 30%</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
