import { createComponent, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  searchFieldInputPrimitive,
  searchFieldInputTags,
  searchFieldPrimitive,
} from '@hamur/ui-dom/search-field'
import type { SearchFieldInputType } from '@hamur/ui-core'
import type { FieldControlProps, FieldControlState } from '../field/FieldControl'
import type { RenderProp } from '../internals/Element'
import { createParts, invoke, useRootInstance, useSelect } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'

const InputRoot = createParts(searchFieldInputPrimitive, searchFieldInputTags, formControl).Root

/**
 * The search input, a native input that works with [Field](https://base-ui.com/react/components/field)
 * as `Input` does. Its value is the Root's.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export function SearchFieldInput(props: SearchFieldInputProps): JSX.Element {
  const root = useRootInstance(searchFieldPrimitive, 'SearchField')
  const shown = useSelect(root, (state) => state.composingValue ?? state.value)
  // A change the Root does not keep leaves the `value` attribute as it was, which Solid does not
  // write again: the input shows the Root's text again, as a controlled input does.
  const showText = (name: 'onInput' | 'onChange') => (event: Event) => {
    invoke((props as Record<string, unknown>)[name], event)
    const input = event.currentTarget as HTMLInputElement
    queueMicrotask(() => {
      if (input.value !== shown()) input.value = shown()
    })
  }
  // The value, disabled and read-only come from the Root and the Field.
  return createComponent(
    InputRoot,
    merge(
      omit(
        props as Record<string, unknown>,
        'value',
        'defaultValue',
        'onValueChange',
        'disabled',
        'readOnly',
      ),
      { root, onInput: showText('onInput'), onChange: showText('onChange') },
    ) as never,
  )
}

export interface SearchFieldInputState extends FieldControlState {
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the application is loading results.
   */
  loading: boolean
}

export interface SearchFieldInputProps extends Omit<
  FieldControlProps,
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'disabled'
  | 'readOnly'
  | 'inputMode'
  | 'enterKeyHint'
  | 'inputmode'
  | 'enterkeyhint'
  | 'autocomplete'
  | 'autocapitalize'
  | 'autocorrect'
  | 'spellcheck'
  | 'dirname'
  | 'className'
  | 'style'
  | 'render'
> {
  className?: ((state: SearchFieldInputState) => string | undefined) | undefined
  style?:
    | Record<string, unknown>
    | string
    | ((state: SearchFieldInputState) => Record<string, unknown> | string | undefined)
    | undefined
  render?: RenderProp<SearchFieldInputState> | undefined
  /**
   * The input's type. `'text'` gets `role="searchbox"`; `'search'` has that role natively and
   * draws the browser's own clear control unless CSS hides it.
   * @default 'text'
   */
  type?: SearchFieldInputType | undefined
  /**
   * The virtual keyboard to show.
   * @default 'search'
   */
  inputMode?: string | undefined
  /**
   * The label of the virtual keyboard's Enter key. Use `'done'` for a field that only filters.
   * @default 'search'
   */
  enterKeyHint?: string | undefined
  /**
   * The `autocomplete` token list. Use `'on'` to restore the browser's history of searches.
   * @default 'off'
   */
  autoComplete?: string | undefined
  /**
   * The `autocapitalize` hint for virtual keyboards.
   * @default 'off'
   */
  autoCapitalize?: string | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: boolean | 'true' | 'false' | undefined
  /**
   * The name under which the form submits the text direction of the value.
   */
  dirName?: string | undefined
}

export namespace SearchFieldInput {
  export type Props = SearchFieldInputProps
  export type State = SearchFieldInputState
}
