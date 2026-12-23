<script lang="ts">
  import { RollingNumber } from '../../../src/rolling-number'
</script>

<p><RollingNumber value={1234.5} locale="en-US" format={{ style: 'currency', currency: 'USD' }} announce /></p>
