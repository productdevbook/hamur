import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
import type { JSX } from '@solidjs/web'
import { For, Show } from 'solid-js'

function Icon(props: { children: JSX.Element }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  )
}

// Functions, so each item renders its own icon.
const icons: Record<string, () => JSX.Element> = {
  Calendar: () => (
    <Icon>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </Icon>
  ),
  'Search Emoji': () => (
    <Icon>
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" x2="9.01" y1="9" y2="9" />
      <line x1="15" x2="15.01" y1="9" y2="9" />
    </Icon>
  ),
  Calculator: () => (
    <Icon>
      <rect width="16" height="20" x="4" y="2" rx="2" />
      <line x1="8" x2="16" y1="6" y2="6" />
      <line x1="16" x2="16" y1="14" y2="18" />
      <path d="M16 10h.01" />
      <path d="M12 10h.01" />
      <path d="M8 10h.01" />
      <path d="M12 14h.01" />
      <path d="M8 14h.01" />
      <path d="M12 18h.01" />
      <path d="M8 18h.01" />
    </Icon>
  ),
  Profile: () => (
    <Icon>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </Icon>
  ),
  Billing: () => (
    <Icon>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </Icon>
  ),
  Settings: () => (
    <Icon>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  ),
}

const shortcuts: Record<string, string> = { Profile: '⌘P', Billing: '⌘B', Settings: '⌘S' }

const groups = [
  { value: 'Suggestions', items: ['Calendar', 'Search Emoji', 'Calculator'] },
  { value: 'Settings', items: ['Profile', 'Billing', 'Settings'] },
]

export default function CommandDemo() {
  return (
    <Command items={groups} class="rounded-lg border shadow-md md:min-w-[450px]">
      <CommandInput placeholder="Type a command or search..." aria-label="Command" />
      <CommandEmpty>No results found.</CommandEmpty>
      <CommandList>
        {(group: (typeof groups)[number], index: number) => (
          <>
            <Show when={index > 0}>
              <CommandSeparator />
            </Show>
            <CommandGroup items={group.items} heading={group.value}>
              <For each={group.items}>
                {(item) => (
                  <CommandItem value={item} disabled={item === 'Calculator'}>
                    {icons[item]()}
                    <span>{item}</span>
                    <Show when={shortcuts[item]}>
                      <CommandShortcut>{shortcuts[item]}</CommandShortcut>
                    </Show>
                  </CommandItem>
                )}
              </For>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </Command>
  )
}
