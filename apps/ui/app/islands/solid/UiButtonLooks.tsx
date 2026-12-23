import { Button } from '@hamur/ui/solid/button'
import { For, createSignal } from 'solid-js'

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

function Plus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export default function ButtonLooks() {
  const [pressed, setPressed] = createSignal('Nothing pressed yet')
  return (
    <div class="grid w-full gap-4">
      <div class="overflow-x-auto p-1">
        <table class="mx-auto text-sm">
          <thead>
            <tr>
              <td />
              <For each={looks}>
                {([variant]) => (
                  <th scope="col" class="px-3 py-1 font-medium text-muted-foreground">
                    {variant}
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={sizes}>
              {(size) => (
                <tr>
                  <th scope="row" class="px-3 font-medium text-muted-foreground">
                    {size}
                  </th>
                  <For each={looks}>
                    {([variant, text]) => (
                      <td class="px-3 py-2 text-center">
                        <Button
                          variant={variant}
                          size={size}
                          onClick={() => setPressed(`${text}, ${variant}, ${size}`)}
                        >
                          {text}
                        </Button>
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
            <tr>
              <th scope="row" class="px-3 font-medium text-muted-foreground">
                icon
              </th>
              <For each={looks}>
                {([variant]) => (
                  <td class="px-3 py-2 text-center">
                    <Button
                      variant={variant}
                      size="icon"
                      aria-label={`Add, ${variant}`}
                      onClick={() => setPressed(`Add, ${variant}, icon`)}
                    >
                      <Plus />
                    </Button>
                  </td>
                )}
              </For>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <For each={icons}>
          {(size) => (
            <Button
              variant="outline"
              size={size}
              aria-label={`Add, ${size}`}
              onClick={() => setPressed(`Add, outline, ${size}`)}
            >
              <Plus />
            </Button>
          )}
        </For>
        <Button disabled>Disabled</Button>
        <p role="status" class="min-w-52 text-sm font-medium">
          {pressed()}
        </p>
      </div>
    </div>
  )
}
