import { ElementRef, computed, effect, inject, untracked } from '@angular/core'
import type { Provider } from '@angular/core'
import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import {
  createSpotlightCommandOptions,
  spotlightCommandPrimitive,
  spotlightPrimitive,
} from '@hamur/ui-dom/spotlight'
import {
  injectComboboxEmpty,
  injectComboboxGroup,
  injectComboboxInput,
  injectComboboxItem,
  injectComboboxList,
  injectKindRoot,
  provideComboboxRoot,
} from '../combobox/comboboxParts'
import { replaceChildNodes } from '../internals/dom'
import { createBaseUiId } from '../internals/ids'
import { useInitialLiveRegionTextMutation } from '../internals/liveRegion'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, providePrimitive, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectPopupPart } from '../internals/primitive-popup'

type Owner = { [member: string]: any }
type Props = Record<string, any>

const OUTSIDE =
  'Base UI: SpotlightRootContext is missing. Spotlight parts must be placed within <Spotlight.Root>.'

/** A Trigger outside the Root and with no handle throws Spotlight's error, not the Dialog family's. */
export function injectSpotlightTriggerCheck(owner: Owner) {
  const root = inject(tokenOf(spotlightPrimitive), { optional: true })
  return () => {
    if (!root && !owner.handle()) {
      throw new Error(
        'Base UI: <Spotlight.Trigger> must be used within <Spotlight.Root> or provided with a handle.',
      )
    }
  }
}

/** A part below the Popup outside it throws Spotlight's error, not the Combobox family's. */
export function injectSpotlightCommandPart(_owner?: Owner): PartHooks {
  if (!inject(tokenOf(spotlightCommandPrimitive), { optional: true })) throw new Error(OUTSIDE)
  return {}
}

export function injectSpotlightInput(owner: Owner): PartHooks {
  injectSpotlightCommandPart()
  return injectComboboxInput(owner)
}

export function injectSpotlightList(owner: Owner): PartHooks {
  injectSpotlightCommandPart()
  return injectComboboxList(owner)
}

export function injectSpotlightGroup(owner: Owner): PartHooks {
  injectSpotlightCommandPart()
  return injectComboboxGroup(owner)
}

export function injectSpotlightItem(owner: Owner): PartHooks {
  injectSpotlightCommandPart()
  return injectComboboxItem(owner)
}

export function injectSpotlightEmpty(owner: Owner): PartHooks {
  injectSpotlightCommandPart()
  return injectComboboxEmpty(owner)
}

/** The command instance's root, which the Popup makes: its token and the Combobox family's context. */
export const provideSpotlightCommand: Provider[] = [
  providePrimitive(spotlightCommandPrimitive),
  ...provideComboboxRoot,
]

/** The Root's query is a controlled option the next change detection pass writes: until then the value a change set counts. */
export function injectSpotlightRoot(owner: Owner): PartHooks {
  const optimistic = injectOptimistic(injectRoot(spotlightPrimitive), owner, 'value')
  return { options: () => ({ ...optimistic(), itemToStringValue: owner.itemToStringValue() }) }
}

/**
 * The command instance lives in the Popup: its options are dom's `createSpotlightCommandOptions`
 * of the Root's instance, given to a root the Popup makes as an Autocomplete root's hook does.
 */
export function injectSpotlightPopup(_owner?: Owner): PartHooks {
  const dialog = injectRoot(spotlightPrimitive)
  let select: ReturnType<typeof createSpotlightCommandOptions> | undefined
  const selected = derived(dialog, (instance, tracker) => {
    select ??= createSpotlightCommandOptions(instance)
    const { state, options } = instance.view(tracker) as unknown as {
      state: Props
      options: Props
    }
    return select(state, options)
  })
  const command = computed(() => selected().value)
  const id = createBaseUiId()
  const owner = {
    id: () => id,
    name: () => undefined,
    disabled: () => false,
    inputRef: () => undefined,
    value: () => command().value as string,
    valueChange: {
      emit: ({ value, details }: { value: string; details: unknown }) =>
        command().onValueChange(value, details),
    },
  }
  injectPopupPart(
    spotlightCommandPrimitive,
    null,
    owner,
    injectKindRoot(
      owner,
      autocompleteKind,
      () => {
        const { value, onValueChange, ...rest } = command()
        return { ...rest, itemToStringLabel: rest.itemToStringValue }
      },
      () => undefined,
      false,
      true,
    ),
  )
  return {}
}

/** The children are in the Status only while the query has settled. */
export function injectSpotlightStatus(owner: Owner): PartHooks {
  injectSpotlightCommandPart()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let saved: Node[] | undefined
  effect(() => {
    const settled = Boolean(owner.state().settled)
    untracked(() => {
      saved ??= Array.from(host.childNodes)
      if (settled) {
        if (host.childNodes.length === 0) replaceChildNodes(host, ...saved)
      } else {
        replaceChildNodes(host)
      }
    })
  })
  useInitialLiveRegionTextMutation(host)
  return {}
}
