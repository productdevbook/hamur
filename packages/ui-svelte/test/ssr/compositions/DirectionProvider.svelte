<script lang="ts">
  import { DirectionProvider } from '../../../src/direction-provider'
  import { Toolbar } from '../../../src/toolbar'
</script>

<DirectionProvider direction="rtl">
  <Toolbar.Root>
    <Toolbar.Button>One</Toolbar.Button>
    <Toolbar.Button>Two</Toolbar.Button>
  </Toolbar.Root>
</DirectionProvider>
