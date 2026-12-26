import {
  LoadingOverlay,
  LoadingOverlayContent,
  LoadingOverlayOverlay,
} from '@hamur/ui/solid/loading-overlay'

export default function LoadingOverlayDemo() {
  return (
    <LoadingOverlay loading class="w-64 max-w-full border" delay={0}>
      <LoadingOverlayContent class="space-y-2 p-4">
        <h3 class="font-medium">Weekly report</h3>
        <p class="text-sm">Orders and returns</p>
      </LoadingOverlayContent>
      <LoadingOverlayOverlay>Updating report</LoadingOverlayOverlay>
    </LoadingOverlay>
  )
}
