<script lang="ts">
  import { Button } from '@hamur/ui/svelte/button/index.js'

  const looks = [
    ['default', 'Send invite'],
    ['outline', 'Export'],
    ['secondary', 'Save draft'],
    ['ghost', 'Cancel'],
    ['destructive', 'Remove'],
    ['link', 'Read more'],
  ] as const
  const sizes = ['xs', 'sm', 'default', 'lg'] as const
  const icons = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const
  let pressed = $state('Nothing pressed yet')
</script>

{#snippet plus()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
{/snippet}

<div class="grid w-full gap-4">
  <div class="overflow-x-auto p-1">
    <table class="mx-auto text-sm">
      <thead>
        <tr>
          <td></td>
          {#each looks as [variant] (variant)}
            <th scope="col" class="px-3 py-1 font-medium text-muted-foreground">{variant}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each sizes as size (size)}
          <tr>
            <th scope="row" class="px-3 font-medium text-muted-foreground">{size}</th>
            {#each looks as [variant, text] (variant)}
              <td class="px-3 py-2 text-center">
                <Button {variant} {size} onclick={() => (pressed = `${text}, ${variant}, ${size}`)}>
                  {text}
                </Button>
              </td>
            {/each}
          </tr>
        {/each}
        <tr>
          <th scope="row" class="px-3 font-medium text-muted-foreground">icon</th>
          {#each looks as [variant] (variant)}
            <td class="px-3 py-2 text-center">
              <Button
                {variant}
                size="icon"
                aria-label={`Add, ${variant}`}
                onclick={() => (pressed = `Add, ${variant}, icon`)}
              >
                {@render plus()}
              </Button>
            </td>
          {/each}
        </tr>
      </tbody>
    </table>
  </div>
  <div class="flex flex-wrap items-center justify-center gap-3">
    {#each icons as size (size)}
      <Button
        variant="outline"
        {size}
        aria-label={`Add, ${size}`}
        onclick={() => (pressed = `Add, outline, ${size}`)}
      >
        {@render plus()}
      </Button>
    {/each}
    <Button disabled>Disabled</Button>
    <p role="status" class="min-w-52 text-sm font-medium">{pressed}</p>
  </div>
</div>
