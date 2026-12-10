<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'
  import { Toolbar } from '../../src/toolbar'

  let {
    groupDisabled = false,
    disabledButton = false,
    focusableWhenDisabled,
    ...props
  }: {
    groupDisabled?: boolean
    /** Disables the second button on its own. */
    disabledButton?: boolean
    focusableWhenDisabled?: boolean
    [key: string]: unknown
  } = $props()
</script>

<button type="button" data-testid="before">Before</button>
<Toolbar.Root data-testid="root" {...props}>
  <Toolbar.Button data-testid="one">One</Toolbar.Button>
  <Toolbar.Button data-testid="two" disabled={disabledButton} {focusableWhenDisabled}>
    Two
  </Toolbar.Button>
  <Toolbar.Separator data-testid="separator" />
  <Toolbar.Group data-testid="group" disabled={groupDisabled}>
    <Toolbar.Button data-testid="three">Three</Toolbar.Button>
    <Toolbar.Input data-testid="input" defaultValue="hello" />
  </Toolbar.Group>
  <Toolbar.Link data-testid="link" href="https://base-ui.com">Link</Toolbar.Link>
  <ToggleGroup data-testid="toggles">
    <Toggle value="a" data-testid="toggle-a">A</Toggle>
    <Toggle value="b" data-testid="toggle-b">B</Toggle>
  </ToggleGroup>
</Toolbar.Root>
<button type="button" data-testid="after">After</button>
