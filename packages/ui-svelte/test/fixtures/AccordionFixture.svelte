<script lang="ts">
  import { Accordion } from '../../src/accordion'

  let {
    values = ['one', 'two', 'three'],
    disabledValue,
    panelStyle,
    onItemOpenChange,
    ...props
  }: {
    values?: string[]
    disabledValue?: string
    panelStyle?: string
    onItemOpenChange?: (open: boolean, details: any) => void
    [key: string]: unknown
  } = $props()
</script>

<button type="button" data-testid="before">Before</button>
<Accordion.Root data-testid="root" {...props}>
  {#each values as value (value)}
    <Accordion.Item
      {value}
      disabled={value === disabledValue}
      onOpenChange={onItemOpenChange}
      data-testid={`item-${value}`}
    >
      <Accordion.Header data-testid={`header-${value}`}>
        <Accordion.Trigger data-testid={`trigger-${value}`}>Trigger {value}</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel data-testid={`panel-${value}`} style={panelStyle}>
        Panel {value}
      </Accordion.Panel>
    </Accordion.Item>
  {/each}
</Accordion.Root>
<button type="button" data-testid="after">After</button>
