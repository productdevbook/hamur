import { For, createSignal } from 'solid-js'
import { AgentAvatar } from '@hamur/ui-solid/agent-avatar'
import { play } from './_play'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarCustomExample() {
  const [state, setState] = createSignal('thinking')
  return (
    <div class="stack">
      <div class="agent-avatar-row">
        <figure class="agent-avatar-card">
          <AgentAvatar.Root
            class="agent-avatar agent-avatar-custom agent-avatar-custom-cat"
            state={state()}
            name="Cat"
            announce={false}
            {...play('Root')}
          >
            <svg class="agent-avatar-custom-picture" viewBox="0 0 100 100" aria-hidden="true">
              <g class="agent-avatar-custom-cat-tail">
                <path d="M70 86 Q94 84 90 62 Q88 52 80 54" />
                <path d="M70 86 Q94 84 90 62 Q88 52 80 54" />
              </g>
              <ellipse class="agent-avatar-custom-cat-fur" cx="50" cy="82" rx="26" ry="14" />
              <path
                class="agent-avatar-custom-cat-fur agent-avatar-custom-cat-ear"
                d="M28 38 L26 10 L46 26 Z"
              />
              <path
                class="agent-avatar-custom-cat-fur agent-avatar-custom-cat-ear"
                d="M72 38 L74 10 L54 26 Z"
              />
              <circle class="agent-avatar-custom-cat-fur" cx="50" cy="46" r="25" />
              <g class="agent-avatar-custom-cat-eyes">
                <ellipse cx="40" cy="44" rx="3.5" ry="5" />
                <ellipse cx="60" cy="44" rx="3.5" ry="5" />
              </g>
              <path
                class="agent-avatar-custom-cat-closed"
                d="M35 45 Q40 49 45 45 M55 45 Q60 49 65 45"
              />
              <path
                class="agent-avatar-custom-cat-happy"
                d="M35 46 Q40 40 45 46 M55 46 Q60 40 65 46"
              />
              <path class="agent-avatar-custom-cat-nose" d="M47 52 H53 L50 55 Z" />
              <path class="agent-avatar-custom-cat-mouth" d="M44 57 Q47 60 50 56 Q53 60 56 57" />
              <ellipse class="agent-avatar-custom-cat-open" cx="50" cy="60" rx="4" ry="3.5" />
              <path
                class="agent-avatar-custom-cat-whiskers"
                d="M24 50 L36 53 M24 57 L36 57 M76 50 L64 53 M76 57 L64 57"
              />
              <path class="agent-avatar-custom-cat-z" d="M76 6 H86 L76 16 H86" />
            </svg>
          </AgentAvatar.Root>
          <figcaption class="muted">Cat</figcaption>
        </figure>
        <figure class="agent-avatar-card">
          <AgentAvatar.Root
            class="agent-avatar agent-avatar-custom agent-avatar-custom-lamp"
            state={state()}
            name="Lamp"
            announce={false}
            {...play('Root')}
          >
            <svg class="agent-avatar-custom-picture" viewBox="0 0 100 100" aria-hidden="true">
              <circle class="agent-avatar-custom-lamp-glow" cx="50" cy="38" r="36" />
              <path
                class="agent-avatar-custom-lamp-rays"
                d="M21 38 H13 M23 49 L16 52 M30 18 L24 12 M50 9 V1 M70 18 L76 12 M77 49 L84 52 M79 38 H87"
              />
              <path
                class="agent-avatar-custom-lamp-bulb"
                d="M50 14 A24 24 0 0 1 64 57.5 Q61 61 61 66 H39 Q39 61 36 57.5 A24 24 0 0 1 50 14 Z"
              />
              <path
                class="agent-avatar-custom-lamp-filament"
                d="M43 64 V52 L46 40 L50 50 L54 40 L57 52 V64"
              />
              <g class="agent-avatar-custom-lamp-base">
                <rect x="38" y="66" width="24" height="6" rx="2" />
                <rect x="39" y="72" width="22" height="6" rx="2" />
                <path d="M43 78 H57 L54 84 H46 Z" />
              </g>
            </svg>
          </AgentAvatar.Root>
          <figcaption class="muted">Lamp</figcaption>
        </figure>
        <figure class="agent-avatar-card">
          <AgentAvatar.Root
            class="agent-avatar agent-avatar-custom agent-avatar-custom-voice"
            state={state()}
            name="Voice"
            announce={false}
            {...play('Root')}
          >
            <svg class="agent-avatar-custom-picture" viewBox="0 0 100 100" aria-hidden="true">
              <rect
                class="agent-avatar-custom-voice-tile"
                x="4"
                y="4"
                width="92"
                height="92"
                rx="26"
              />
              <g class="agent-avatar-custom-voice-bars">
                <rect x="22" y="20" width="8" height="60" rx="4" />
                <rect x="34" y="20" width="8" height="60" rx="4" />
                <rect x="46" y="20" width="8" height="60" rx="4" />
                <rect x="58" y="20" width="8" height="60" rx="4" />
                <rect x="70" y="20" width="8" height="60" rx="4" />
              </g>
              <circle class="agent-avatar-custom-voice-dot" cx="26" cy="50" r="5" />
              <path class="agent-avatar-custom-voice-check" d="M30 52 L44 66 L70 36" />
              <path class="agent-avatar-custom-voice-cross" d="M34 34 L66 66 M66 34 L34 66" />
            </svg>
          </AgentAvatar.Root>
          <figcaption class="muted">Voice</figcaption>
        </figure>
      </div>
      <div class="agent-avatar-buttons">
        <For each={states}>
          {(next) => (
            <button
              type="button"
              class="button"
              aria-pressed={state() === next ? 'true' : 'false'}
              onClick={() => setState(next)}
            >
              {next}
            </button>
          )}
        </For>
      </div>
    </div>
  )
}
