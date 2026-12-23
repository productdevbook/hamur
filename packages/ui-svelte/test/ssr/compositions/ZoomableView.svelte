<script lang="ts">
  import { ZoomableView } from '../../../src/zoomable-view'
</script>

<ZoomableView.Root defaultZoom={2}>
  <ZoomableView.Viewport>
    <ZoomableView.Content>Map of the valley</ZoomableView.Content>
  </ZoomableView.Viewport>
  <ZoomableView.ZoomIn>+</ZoomableView.ZoomIn>
  <ZoomableView.ZoomOut>-</ZoomableView.ZoomOut>
  <ZoomableView.Reset>Fit</ZoomableView.Reset>
  <ZoomableView.Pan direction="up">Up</ZoomableView.Pan>
  <ZoomableView.Value />
</ZoomableView.Root>
