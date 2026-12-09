<script lang="ts">
  import { trackedPopover } from '@hamur/ui-behavior-tests/extend'
  import { Part, usePart } from '../../src/primitive-api'

  const part = usePart(trackedPopover, 'count', () => ({}))
</script>

<Part {part} tag="span" />
