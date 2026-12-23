<script lang="ts">
  import { Log } from '../../../src/log'
</script>

<Log.Root>
  <Log.Viewport aria-label="Build output" renderBeforeHydration>
    <Log.Content>
      <Log.Item>Installing</Log.Item>
      <Log.Item>Compiling</Log.Item>
      <Log.Item pending>Testing</Log.Item>
    </Log.Content>
  </Log.Viewport>
  <Log.JumpToEnd />
  <Log.Status />
</Log.Root>
