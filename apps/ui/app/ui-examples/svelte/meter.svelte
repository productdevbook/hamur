<script lang="ts">
  import { Meter, MeterLabel, MeterValue } from '#lib/components/ui/meter/index.js'
</script>

<Meter value={24} class="w-56">
  <MeterLabel>Storage Used</MeterLabel>
  <MeterValue />
</Meter>
