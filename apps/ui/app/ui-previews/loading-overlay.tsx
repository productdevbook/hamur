import {
  LoadingOverlay,
  LoadingOverlayContent,
  LoadingOverlayOverlay,
} from '@hamur/ui/react/loading-overlay'

export default function LoadingOverlayDemo() {
  return (
    <LoadingOverlay loading className="w-64 max-w-full border" delay={0}>
      <LoadingOverlayContent className="space-y-2 p-4">
        <h3 className="font-medium">Weekly report</h3>
        <p className="text-sm">Orders and returns</p>
      </LoadingOverlayContent>
      <LoadingOverlayOverlay>Updating report</LoadingOverlayOverlay>
    </LoadingOverlay>
  )
}
