import { Button } from '@hamur/ui/solid/button'
import {
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
} from '@hamur/ui/solid/floating-panel'

export default function FloatingPanelDemo() {
  return (
    <FloatingPanel defaultSize={{ width: 320, height: 240 }}>
      <FloatingPanelTrigger render={(props) => <Button variant="outline" {...props} />}>
        Open layers
      </FloatingPanelTrigger>
      <FloatingPanelPortal>
        <FloatingPanelPopup>
          <FloatingPanelDragHandle>
            <FloatingPanelTitle>Layers</FloatingPanelTitle>
            <FloatingPanelMinimize />
            <FloatingPanelMaximize />
            <FloatingPanelClose />
          </FloatingPanelDragHandle>
          <FloatingPanelBody>
            <FloatingPanelDescription>
              Drag the title bar or use the arrow keys to move the panel.
            </FloatingPanelDescription>
          </FloatingPanelBody>
          <FloatingPanelResizeHandle position="bottom-right" />
        </FloatingPanelPopup>
      </FloatingPanelPortal>
    </FloatingPanel>
  )
}
