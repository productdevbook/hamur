import {
  Spotlight,
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightCollection,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
} from '@hamur/ui/react/spotlight'

interface Command {
  label: string
  shortcut?: string
}

const commands: Command[] = [
  { label: 'Go to Dashboard', shortcut: 'G D' },
  { label: 'Go to Projects', shortcut: 'G P' },
  { label: 'Go to Settings', shortcut: 'G S' },
  { label: 'Create project', shortcut: 'C' },
  { label: 'Invite teammate' },
  { label: 'Toggle theme' },
]

export default function SpotlightDemo() {
  return (
    <Spotlight items={commands} hotkey="Mod+K">
      <SpotlightTrigger>
        Search commands
        <kbd className="ms-2 rounded border px-1.5 text-xs text-muted-foreground">Ctrl K</kbd>
      </SpotlightTrigger>
      <SpotlightPortal>
        <SpotlightBackdrop />
        <SpotlightViewport>
          <SpotlightPopup>
            <SpotlightTitle>Command palette</SpotlightTitle>
            <SpotlightDescription>
              Type to filter, then press Enter to run a command.
            </SpotlightDescription>
            <SpotlightInput aria-label="Search commands" placeholder="Type a command" />
            <SpotlightEmpty>No commands found.</SpotlightEmpty>
            <SpotlightList>
              <SpotlightCollection>
                {(command: Command) => (
                  <SpotlightItem key={command.label} value={command}>
                    {command.label}
                    {command.shortcut && (
                      <span className="ms-auto text-xs tracking-widest text-muted-foreground">
                        {command.shortcut}
                      </span>
                    )}
                  </SpotlightItem>
                )}
              </SpotlightCollection>
            </SpotlightList>
            <SpotlightClose />
          </SpotlightPopup>
        </SpotlightViewport>
      </SpotlightPortal>
    </Spotlight>
  )
}
