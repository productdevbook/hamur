/**
 * Writes a component's parts from its primitive's descriptors, one output per framework
 * (02 · Generic renderers, The generator).
 *
 *   bun scripts/ui/gen-parts.ts <id> --framework svelte [--check]
 *   bun scripts/ui/gen-parts.ts --check            every target of every framework
 *
 * The script writes only mapping (props, inputs, outputs, the template), never subscription
 * logic. `--check` exits 1 when a generated file differs from what the descriptors give; it is the
 * `check` row `gen-parts/check` of `test-all`. A framework is one module in `scripts/ui/gen-parts/`
 * exporting `generate(spec)`, registered in `FRAMEWORKS` with where its files go.
 *
 * A target `<id>` is a component whose primitive module is `packages/ui-core/src/<id>/primitive.ts`
 * (or `packages/ui-dom/src/<id>/primitive.ts`), exporting `primitive` and `tags`, the element each
 * slot renders as; or one of the built-in targets below, which the renderers' tests and the size
 * stage render.
 */
import { packageDir } from './lib/layout'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { format } from 'oxfmt'
import type { Primitive } from '../../packages/ui-core/src/primitive/index'
import { generateAngular } from './gen-parts/angular'
import { generateSvelte } from './gen-parts/svelte'
import { MANIFEST_SCHEMA, generateWeb } from './gen-parts/web'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

export interface PartsSpec {
  primitive: Primitive
  /** The element each slot renders as. */
  tags: Record<string, string>
  /** Where the generated files import the primitive's module from, relative to their folder. */
  primitiveImport: string
  /** The primitive's export, when its module does not call it `primitive`. */
  primitiveExport?: string | undefined
  /** The framework's `internals` folder, relative to the generated files. */
  internals: string
  /**
   * Where the component's hand-written public types are, relative to the generated files: a part
   * is typed `<Component><Part>Props` from there. Until BN-445 generates the types, the docs check
   * reads them.
   */
  types?: string | undefined
  /**
   * Svelte: `generics` is the root component's `generics` attribute (the typed props take its first
   * name as their argument); `hooks` per slot is a hook the part calls: the root's is `(instance,
   * uid, options, () => rest)` and its result is the part's rest props; another slot's is
   * `(() => slotProps, () => rest)` and its result is `{ slot, rest }`, the getters `usePart` takes.
   * `content` per slot is a component (`from` relative to the generated files) the part renders as
   * its children, given the author's `children` snippet as its `children` prop. `exports` are
   * lines appended to `index.parts.ts` (a type the namespace has beside the parts). `rtl` gives
   * the root's `renderer` option the direction provider's `rtl`; `sync` writes the options into the
   * instance right after a change callback, so a second event before the next flush sees the value. `hidden` lists the slots another
   * part renders (a thumb's input): generated, not exported from the namespace. A keyed slot's
   * hook also gets the part's `$props.id()` as a third argument. A slot prop that is `internal` is
   * not a prop of the part: its hook returns it in the slot's props. A popup root with a `root`
   * slot renders its element: its hook returns `{ tag }`. A popup `positioner` hook is
   * `(slotProps, rest, options)` and returns the part (a positioner whose node the root owns).
   */
  svelte?:
    | {
        generics?: string
        hooks?: Record<string, { from: string; name: string }>
        content?: Record<string, { from: string; name: string; props?: string[] }>
        exports?: string[]
        rtl?: boolean
        /** The hook of a root with no element also gets `() => rest`. */
        providerRest?: boolean
        sync?: boolean
        hidden?: string[]
        /** The public component name when it is not the primitive's name in Pascal case (`OTPField`). */
        component?: string
        /** A slot's public part name when it is not the slot's (`control` is `Input`). */
        names?: Record<string, string>
        /**
         * A function (`from` relative to the generated files) every part but the root calls first,
         * a Trigger with `() => handle`: it throws the component's own error outside its root.
         */
        guard?: { from: string; name: string }
        /**
         * A function (`from` relative to the generated files) the root calls first with its
         * `$props.id()`: it returns a getter of the options the renderer fills from its contexts
         * (the primitive's `internal` options), which the root adds to its own.
         */
        before?: {
          from: string
          name: string
          authored?: boolean
          overrides?: string[]
          /** The function also gets `() => rest` last, for what the root's options read from its other props. */
          rest?: boolean
        }
        /** Internal slot props of the root that the author sets as attributes: read from the root's rest props. */
        slotFromRest?: string[]
        /** Internal boolean slot props of the root that say whether the author named it (`aria-label` or `aria-labelledby` in its rest props). */
        slotNamed?: string[]
        /** Slots whose hook also gets the part's `$props.id()` (a part with no `key` prop that names its id). */
        uid?: string[]
        /** Props of a popup root that are not options: the root's hook reads them (`inputRef`). */
        rootProps?: string[]
        /**
         * Whether a popup root with a `root` slot takes its rest props from its hook's `rest()`
         * (`{ tag, rest }`): its Field side, with `content.root` around its children.
         */
        rootRest?: boolean
        /**
         * Options of a popup root the renderer supplies (a menu's `filter` and its parent link):
         * `keys` are not props of the root. The function (`from` relative to the generated files)
         * is called with the root's options and returns a getter of what the popup layer adds.
         */
        rootOptions?: { from: string; name: string; keys: string[] }
        /** Slot props of a popup part the part does not take (the primitive's, which the public type leaves out). */
        omit?: Record<string, string[]>
        /** A component the root renders before its part (a `<style>` beside it). */
        preface?: { from: string; name: string }
        /**
         * A component the root renders after its part, given `{ instance, uid, options }` and, for
         * a root with a part, `rest` (the hidden inputs of a control whose primitive declares no
         * `hiddenInput` capability).
         */
        after?: { from: string; name: string }
        /**
         * A function (`from` relative to the generated files) called first with `$props.id()` and
         * `() => rest`: it returns a getter of the root's `renderer` option, in place of `{ flushSync }`.
         */
        renderer?: { from: string; name: string }
        /** `false`: the root takes no `inputRef` for its hidden input. */
        inputRef?: false
        /** Slots whose hook returns a `ref` the part calls with its element (the hook acts on it before the DOM changes). */
        elements?: string[]
        /** The root binds to its element in an effect, after the attachments of the parts inside it (a controller that measures them). */
        bindLast?: boolean
        /** The root's parts hear of a commit as soon as what they read changes, or (`'event'`) as an event ends (`commitEagerly`). */
        eager?: boolean | 'event'
        /** The root's options are typed `any`: its generic callbacks take `Value`, the primitive's take `unknown`. */
        anyOptions?: boolean
        /** The root's props are typed beside `Record<string, any>`: a prop its public type does not declare reads as `any` (a calendar of one unit has no `view`). */
        anyProps?: boolean
        /** Props the root part adds to its element (`from` relative to the generated files). */
        rootProps?: { from: string; name: string }
        /** Slots a hand-written part renders: nothing is generated for them. */
        skip?: string[]
        /**
         * Functions the root exports, each calling the primitive's `api` method it maps to (a dotted
         * path is followed); an object types the function (`params`, `args` it passes, `returns`).
         */
        methods?: Record<
          string,
          string | { api: string; params: string; args: string; returns: string }
        >
        /**
         * The public name of the root of a primitive with no root slot (`Provider`): its file, its
         * export and its `<Component><name>Props` type. The root's hook gets `(instance, options)`.
         */
        root?: string
        /**
         * Slot props a hooked part's hook supplies: they are not props of the part, and the part
         * takes no `SlotPropsOf` intersection (its types declare the props it has).
         */
        supplied?: string[]
        /**
         * Slots whose hook gets the part's `children` in its rest props and returns `present`: the
         * part renders only while it is true (a Title with nothing to show).
         */
        gated?: string[]
        /** Slots whose hook also returns the element's `tag` (Pagination's controls: a link or a button). */
        tagged?: string[]
        /**
         * Types each part's `ref` by the element its tag renders (`HTMLElementTagNameMap`), so
         * `bind:ref` to a variable of that type needs no cast. Binding is invariant: it narrows
         * the part for consumers that bind an `HTMLElement | null`, so a component sets it only
         * where its parts were typed by element before the generator. A list narrows only the
         * parts of those slots.
         */
        typedRef?: boolean | string[]
        /** The root's `ref` is typed by its element, beside a `typedRef` list of other slots. */
        typedRoot?: boolean
        /** A slot's `ref` type when it is not its tag's element (an Input that may be a `<textarea>`). */
        refTypes?: Record<string, string>
        /** The `portal` slot is a popup Portal (a primitive with no `popup` capability); its hook, if any, runs first. */
        portal?: boolean
        /** A popup root with no `root` slot: its hook returns `args`, what the children snippet receives in place of `{ payload }`. */
        args?: boolean
      }
    | undefined
  /**
   * Angular: per slot, the public class, selector and `exportAs` when they are not
   * `<Component><Part>`; `hooks` names a function (`from` is relative to the generated files) that
   * the part calls with its owner in its injection context and passes to `injectPart`; `members`
   * maps a member name to a key of the slot's state, emitted as a computed signal read of it (a
   * public member that shipped before the generator); `getters` maps a member name to a function
   * that is called in the field initializer and returns the getter of a member read lazily (the
   * instance is made from inputs bound after the part is created), with its `type`; `injected` maps a member name to a function
   * (`from` relative to the generated files) called in the field initializer and kept as the
   * member; `types` replaces the type of an input (a public type that shipped before the
   * generator); `host` is static attributes the element has
   * unless the template writes them; `skip` leaves a slot out (another part's hook renders it);
   * `own` names slot props the hook fills, which get no input; `alsoSelectedBy` adds attribute
   * selectors (a wrapping part's parts); an `inputs` entry's `alias` is its template name;
   * `providers` are names (`from` relative to the generated files) added to the directive's
   * `providers`, a `spread` entry being called with that argument list and spread in; `extends`
   * is the class the part extends (`from` relative to the generated files); `payloads` renames the
   * first member of a callback's output (`values` for a form's `onFormSubmit`). A descriptor with
   * `internal` is no input and no output.
   */
  angular?:
    | Record<
        string,
        {
          class?: string
          /** The class's type parameters (`Value = any`). */
          generics?: string
          selector?: string
          exportAs?: string
          autoFocus?: boolean
          hooks?: { from: string; name: string }
          /** The slot's state type, when the primitive's typing of its slots does not give it (a behavior's slot). */
          state?: string
          /** A function called in the field initializer that names the slot the part renders (an `a` Trigger is a link). */
          slot?: { from: string; name: string }
          members?: Record<string, string>
          host?: Record<string, string>
          injected?: Record<
            string,
            { from: string; name: string; owner?: boolean; arg?: string; doc?: string }
          >
          getters?: Record<string, { from: string; name: string; type: string }>
          types?: Record<string, string>
          inputs?: Record<
            string,
            {
              type: string
              initial: string
              doc?: string
              required?: boolean
              alias?: string
              transform?: { from: string; name: string; input: string }
            }
          >
          transforms?: Record<
            string,
            { from: string; name: string; input: string; type: string; initial?: string }
          >
          afterContent?: { from: string; name: string }
          /**
           * A function the field initializer calls with the part; `ngOnInit` calls what it returns
           * before the part's own check (a Trigger's error naming the component, not its family).
           */
          check?: { from: string; name: string }
          linked?: Record<string, string>
          skip?: boolean
          own?: string[]
          alsoSelectedBy?: string[]
          providers?: { from: string; name: string; spread?: string }[]
          extends?: { from: string; name: string }
          payloads?: Record<string, string>
          /** Options of the root that its hook supplies: they get no input. */
          skipOptions?: string[]
          /**
           * The options and inputs a Root shares with its family, declared with the host once, on an
           * abstract class this file declares (`declare`) or on the one it `extends`.
           */
          shared?: {
            options: string[]
            inputs?: Record<
              string,
              {
                type: string
                initial: string
                doc?: string
                alias?: string
                transform?: { from: string; name: string; input: string }
              }
            >
            declare?: string
          }
          /** Outputs the part's hook feeds, by name, with the payload type. */
          outputs?: Record<string, string>
          /** Attributes written from the part's own value: a binding of the template does not replace them. */
          unbound?: string[]
          /** Attributes the part's own member writes (Angular turns an `[attr.src]` of `undefined` on an `img` into `src=""`): no host binding. */
          written?: string[]
        }
      >
    | undefined
  /** Web: the module, relative to the package, whose import defines the elements (the manifest's `path`). */
  web?:
    | {
        module: string
        /** Per part, a slot it renders inside its element (`PartHooks.inner`): no element of its own. */
        inner?: Readonly<Record<string, string>> | undefined
        /** Slots that render no element: a hidden input the root keeps out of the document. */
        hidden?: readonly string[] | undefined
        /** Slots whose elements are the author's native ones, marked by `data-slot`, which the root binds. */
        native?: readonly string[] | undefined
        /** The root's element name and the one its parts' names start with, when the primitive's name is not them. */
        names?: { readonly root: string; readonly parts: string } | undefined
        /** The slot the root element renders when the primitive has no `root` slot. */
        rootSlot?: string | undefined
      }
    | undefined
}

interface Target {
  primitive: Primitive
  tags: Record<string, string>
  /** Per framework: the output folder and the paths the files import from. */
  /** The primitive's export, when its module does not call it `primitive`. */
  primitiveExport?: string | undefined
  outputs: Record<
    string,
    {
      dir: string
      primitiveImport: string
      internals: string
      types?: string | undefined
      /** Web: the module that defines the elements, relative to the package. */
      module?: string | undefined
    }
  >
}

const FRAMEWORKS: Record<string, (spec: PartsSpec) => Record<string, string>> = {
  angular: generateAngular,
  svelte: generateSvelte,
  web: generateWeb,
}

const BUILT_IN = ['conformance', 'floor'] as const
/** The components whose parts are generated; `--check` covers them with the built-in targets. */
const COMPONENTS = [
  'switch',
  'popover',
  'popconfirm',
  'truncated-text',
  'separator',
  'button',
  'presence',
  'input',
  'toggle',
  'avatar',
  'progress',
  'meter',
  'collapsible',
  'direction-provider',
  'csp-provider',
  'slider',
  'checkbox',
  'checkbox-group',
  'slider',
  'field',
  'fieldset',
  'form',
  'radio',
  'toggle-group',
  'radio-group',
  'listbox',
  'select',
  'toolbar',
  'tabs',
  'accordion',
  'accordion-item',
  'scroll-area',
  'number-field',
  'otp-field',
  'tooltip',
  'tooltip-provider',
  'preview-card',
  'dialog',
  'alert-dialog',
  'drawer',
  'drawer-provider',
  'toast',
  'listbox',
  'select',
  'combobox',
  'autocomplete',
  'menu',
  'context-menu',
  'menubar',
  'navigation-menu',
  'combobox',
  'autocomplete',
  'password-input',
  'password-input-input',
  'search-field',
  'search-field-input',
  'masked-input',
  'currency-input',
  'phone-input',
  'textarea-autosize',
  'editable',
  'rating',
  'rating-display',
  'visually-hidden',
  'skip-nav-link',
  'live-announcer',
  'clipboard',
  'qr-code',
  'agent-avatar',
  'progress-group',
  'progress-group-item',
  'meter-group',
  'meter-group-item',
  'breadcrumb',
  'pagination',
  'segment-group',
  'segment-group-item',
  'timer',
  'overflow-list',
  'stepper',
  'focus-trap',
  'composite',
  'splitter',
  'floating-panel',
  'carousel',
  'marquee',
  'angle-slider',
  'color-swatch',
  'color-swatch-picker',
  'tag-group',
  'tags-input',
  'signature-pad',
  'color-picker',
  'color-picker-area',
  'color-picker-channel-slider',
  'color-picker-wheel',
  'color-picker-input',
  'file-upload',
  'mention-input',
  'token-field',
  'date-field',
  'time-field',
  'duration-field',
  'date-time-field',
  'month-field',
  'year-field',
  'calendar',
  'range-calendar',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'date-picker',
  'date-range-picker',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'time-picker',
  'time-range-picker',
  'week-calendar',
  'week-picker',
  'image-cropper',
  'infinite-scroll',
  'virtualizer',
  'sortable-list',
  'grid-list',
  'emoji-picker',
  'tree',
  'tree-group',
  'json-tree-view',
  'json-tree-view-group',
  'tree-select',
  'tree-select-group',
  'cascader',
  'scheduler',
  'transfer-list',
  'transfer-list-list',
  'data-table',
  'treegrid',
  'tour',
  'media-player',
  'spotlight',
  'spotlight-command',
  'sidebar',
  'sidebar-group',
  'sidebar-menu-item',
  'lightbox',
  'calendar-heatmap',
  'availability-grid',
  'prompt-input',
  'prompt-input-input',
  'image-compare',
  'bottom-navigation',
  'bottom-navigation-item',
  'section-nav',
  'section-nav-item',
  'table-of-contents',
  'table-of-contents-item',
  'sticky',
  'header',
  'header-row',
  'announcement-banner',
  'announcement-banner-item',
  'drill-down-menu',
  'drill-down-menu-level',
  'log',
  'link-card',
  'wheel-picker',
  'wheel-picker-column',
  'loading-overlay',
  'alphabet-index',
  'citation',
  'save-bar',
  'repeater',
  'voice-recorder',
  'search-highlight',
  'inline-completion',
  'inline-completion-input',
  'reasoning-disclosure',
  'rolling-number',
  'message-thread',
  'message-thread-message',
  'message-thread-branches',
  'payment-card',
  'payment-card-number',
  'payment-card-expiry',
  'payment-card-cvc',
  'camera-capture',
  'stories',
  'swipe-actions',
  'animated-image',
  'list-detail',
  'zoomable-view',
] as const

/**
 * Ids of `COMPONENTS` a framework's lane has not moved yet: their parts are not generated or
 * checked for that framework. The lane that generates them deletes its entry; an entry whose
 * output already exists fails `--check` as stale.
 */
/** The components `packages/ui-web/src/<id>/index.ts` defines (BN-554's first wave on). */
const WEB_COMPONENTS: readonly string[] = [
  'separator',
  'button',
  'toggle',
  'meter',
  'progress',
  'csp-provider',
  'direction-provider',
  // BN-555, the popups on the `popup` capability.
  'popover',
  'popconfirm',
  'truncated-text',
  'tooltip',
  'tooltip-provider',
  'preview-card',
  'dialog',
  'alert-dialog',
  'drawer',
  'drawer-provider',
  'toast',
  // BN-557, the lists.
  'listbox',
  'select',
  'combobox',
  'autocomplete',
  // BN-557, the menus.
  'menu',
  'context-menu',
  'menubar',
  'navigation-menu',
  'spotlight',
  'spotlight-command',
  'input',
  'avatar',
  'switch',
  'checkbox',
  'checkbox-group',
  'radio',
  'radio-group',
  'field',
  'fieldset',
  'form',
  'number-field',
  'slider',
  'collapsible',
  'otp-field',
  'toggle-group',
  'toolbar',
  'tabs',
  'accordion',
  'accordion-item',
  'scroll-area',
  // BN-704, the rest.
  'visually-hidden',
  'skip-nav-link',
  'presence',
  'live-announcer',
  'clipboard',
  'focus-trap',
  'composite',
  'qr-code',
  'agent-avatar',
  // BN-704, the navigation lane.
  'progress-group',
  'progress-group-item',
  'meter-group',
  'meter-group-item',
  'breadcrumb',
  'pagination',
  'segment-group',
  'segment-group-item',
  'stepper',
  'timer',
  'overflow-list',
  // BN-704, the rest: the layout lane.
  'splitter',
  'floating-panel',
  'carousel',
  'marquee',
  'tour',
  'media-player',
  // BN-705, the inputs: the text lane.
  'password-input',
  'password-input-input',
  'search-field',
  'search-field-input',
  'masked-input',
  'currency-input',
  'phone-input',
  'textarea-autosize',
  'editable',
  // BN-705, the inputs: the color lane.
  'rating',
  'rating-display',
  'angle-slider',
  'color-swatch',
  'color-swatch-picker',
  'color-picker',
  'color-picker-area',
  'color-picker-channel-slider',
  'color-picker-wheel',
  'color-picker-input',
  // BN-705, the inputs: the collections lane.
  'tag-group',
  'tags-input',
  'mention-input',
  'token-field',
  'signature-pad',
  'file-upload',
  'image-cropper',
  // BN-706, the date components: the fields lane.
  'date-field',
  'date-time-field',
  'time-field',
  'duration-field',
  'month-field',
  'year-field',
  // BN-706, the date components: the calendars lane.
  'calendar',
  'range-calendar',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'week-calendar',
  // BN-706, the date components: the pickers lane.
  'date-picker',
  'date-range-picker',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'time-picker',
  'time-range-picker',
  'week-picker',
  'scheduler',
  // BN-707, the lists and trees: the lists lane.
  'virtualizer',
  'infinite-scroll',
  'sortable-list',
  'grid-list',
  'emoji-picker',
  'transfer-list',
  'transfer-list-list',
  'data-table',
  'treegrid',
  // BN-707, the lists and trees: the trees lane.
  'tree',
  'tree-group',
  'tree-select',
  'tree-select-group',
  'cascader',
  'json-tree-view',
  'json-tree-view-group',
  'sidebar',
  'sidebar-group',
  'sidebar-menu-item',
  'lightbox',
  'calendar-heatmap',
  'availability-grid',
  'prompt-input',
  'prompt-input-input',
  'image-compare',
  'bottom-navigation',
  'bottom-navigation-item',
  'section-nav',
  'section-nav-item',
  'table-of-contents',
  'table-of-contents-item',
  'sticky',
  'header',
  'header-row',
  'announcement-banner',
  'announcement-banner-item',
  'drill-down-menu',
  'drill-down-menu-level',
  'log',
  'link-card',
  'wheel-picker',
  'wheel-picker-column',
  'loading-overlay',
  'alphabet-index',
  'citation',
  'save-bar',
  'repeater',
  'voice-recorder',
  'search-highlight',
  'inline-completion',
  'inline-completion-input',
  'reasoning-disclosure',
  'rolling-number',
  'message-thread',
  'message-thread-message',
  'message-thread-branches',
  'payment-card',
  'payment-card-number',
  'payment-card-expiry',
  'payment-card-cvc',
  'camera-capture',
  'stories',
  'swipe-actions',
  'animated-image',
  'list-detail',
  'zoomable-view',
]

/** The slots a web part renders inside its element (`PartHooks.inner`), by component and part. */
const WEB_INNER: Record<string, Readonly<Record<string, string>>> = {
  slider: { thumb: 'input' },
  'qr-code': { frame: 'pattern' },
  'angle-slider': { thumb: 'input' },
  'image-compare': { handle: 'input' },
}

/** A calendar's inputs and entries: its form value, through the root. */
const CALENDAR_HIDDEN = ['hiddenInput', 'endInput', 'entry']

/** The slots whose input a web root keeps out of the document (a form value): no element of their own. */
const WEB_HIDDEN: Record<string, readonly string[]> = {
  'wheel-picker-column': ['hiddenInput'],
  select: ['input'],
  'masked-input': ['input'],
  'currency-input': ['input'],
  'phone-input': ['valueInput', 'countryInput'],
  editable: ['hiddenInput', 'nameInput'],
  combobox: ['hiddenInput'],
  autocomplete: ['hiddenInput'],
  'spotlight-command': ['hiddenInput'],
  rating: ['input'],
  'color-swatch-picker': ['input'],
  'color-picker': ['hiddenInput'],
  'tags-input': ['hiddenInput', 'nameInput'],
  'mention-input': ['hiddenInput'],
  'token-field': ['hiddenInput'],
  'signature-pad': ['hiddenInput'],
  'availability-grid': ['hiddenInput'],
  'emoji-picker': ['input'],
  'image-cropper': ['hiddenInput'],
  'date-field': ['hiddenInput'],
  'date-time-field': ['hiddenInput'],
  'time-field': ['hiddenInput'],
  'duration-field': ['hiddenInput'],
  'month-field': ['hiddenInput'],
  'year-field': ['hiddenInput'],
  calendar: CALENDAR_HIDDEN,
  'range-calendar': CALENDAR_HIDDEN,
  'month-calendar': CALENDAR_HIDDEN,
  'month-range-calendar': CALENDAR_HIDDEN,
  'year-calendar': CALENDAR_HIDDEN,
  'year-range-calendar': CALENDAR_HIDDEN,
  'week-calendar': ['hiddenInput'],
  'date-range-picker': ['hiddenInput'],
  'month-range-picker': ['hiddenInput'],
  'year-range-picker': ['hiddenInput'],
  'time-range-picker': ['hiddenInput'],
  'week-picker': ['hiddenInput'],
}

/**
 * The slots whose element is the author's native one, marked with its `data-slot`, which the root
 * binds: the HTML parser moves a custom element out of a `<table>`.
 */
const WEB_NATIVE: Record<string, readonly string[]> = {
  'availability-grid': ['dayButton', 'timeButton'],
  'rolling-number': ['value', 'display', 'number', 'text', 'digit', 'glyph', 'status'],
  'animated-image': ['picture', 'source'],
  virtualizer: ['padding'],
  'data-table': [
    'caption',
    'header',
    'body',
    'footer',
    'row',
    'columnHeader',
    'rowHeader',
    'cell',
    'empty',
  ],
  treegrid: [
    'caption',
    'header',
    'body',
    'footer',
    'row',
    'columnHeader',
    'rowHeader',
    'cell',
    'empty',
  ],
}

/** The slot a web root renders when its primitive has no `root` slot. */
const WEB_ROOT_SLOT: Record<string, string> = {
  presence: 'presence',
  'tree-group': 'panel',
  'tree-select-group': 'panel',
  'json-tree-view-group': 'panel',
}

/** The element names of a web component whose primitive keeps another component's name. */
const WEB_NAMES: Record<string, { root: string; parts: string }> = {
  'wheel-picker-column': { root: 'hamur-wheel-picker-column', parts: 'hamur-wheel-picker' },
  'spotlight-command': { root: 'hamur-spotlight-command', parts: 'hamur-spotlight' },
  'transfer-list-list': { root: 'hamur-transfer-list-list', parts: 'hamur-transfer-list' },
  'tree-select-group': { root: 'hamur-tree-select-group', parts: 'hamur-tree-select-group' },
  'announcement-banner-item': {
    root: 'hamur-announcement-banner-item',
    parts: 'hamur-announcement-banner',
  },
  'table-of-contents-item': {
    root: 'hamur-table-of-contents-item',
    parts: 'hamur-table-of-contents',
  },
  'bottom-navigation-item': {
    root: 'hamur-bottom-navigation-item',
    parts: 'hamur-bottom-navigation',
  },
  'message-thread-message': {
    root: 'hamur-message-thread-message',
    parts: 'hamur-message-thread',
  },
  'message-thread-branches': {
    root: 'hamur-message-thread-branches',
    parts: 'hamur-message-thread-branch',
  },
  'drill-down-menu-level': {
    root: 'hamur-drill-down-menu-level',
    parts: 'hamur-drill-down-menu',
  },
  'section-nav-item': { root: 'hamur-section-nav-item', parts: 'hamur-section-nav' },
}

const PENDING: Record<string, readonly string[]> = {
  // M15 (decision 92): the web package's components arrive with BN-554 to BN-558; the ids of
  // `WEB_COMPONENTS` have theirs.
  web: COMPONENTS.filter((id) => !WEB_COMPONENTS.includes(id)),
}

/** A Combobox part that an Autocomplete takes too: it also answers to `hamurAutocomplete<Part>`. */
const shared = <T extends object = object>(part: string, rest?: T) => ({
  alsoSelectedBy: [`hamurAutocomplete${part}`],
  exportAs: `hamurCombobox${part}, hamurAutocomplete${part}`,
  ...(rest as T),
})
/** A Combobox part that a Phone Input takes too: it also answers to `hamurPhoneInput<Part>`. */
const withPhoneInput = <T extends object>(
  part: string,
  entry: T & { alsoSelectedBy?: string[]; exportAs?: string },
  own = part,
) => ({
  ...entry,
  alsoSelectedBy: [...(entry.alsoSelectedBy ?? []), `hamurPhoneInput${part}`],
  exportAs: `${entry.exportAs ?? `hamurCombobox${own}`}, hamurPhoneInput${part}`,
})
/** A Combobox part that a Mention Input and a Token Field take too, beside the Autocomplete: it also answers to their selectors. */
const sharedWithMentionInput = <T extends object = object>(part: string, rest?: T) => ({
  alsoSelectedBy: [
    `hamurAutocomplete${part}`,
    `hamurMentionInput${part}`,
    `hamurTokenField${part}`,
  ],
  exportAs: `hamurCombobox${part}, hamurAutocomplete${part}, hamurMentionInput${part}, hamurTokenField${part}`,
  ...(rest as T),
})
const comboboxHook = (name: string, from = '../comboboxParts') => ({ from, name })
const fromCombobox = (name: string) => comboboxHook(name, '../../combobox')
const COMBOBOX_ROOT_INPUTS = {
  inputRef: { type: 'RefInput<HTMLInputElement>', initial: 'undefined' },
  isItemEqualToValue: {
    type: '((itemValue: any, value: any) => boolean) | undefined',
    initial: 'undefined',
  },
  isItemDisabled: {
    type: '((itemValue: any, index: number) => boolean) | undefined',
    initial: 'undefined',
    doc: 'Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).',
  },
}
const ID_INPUT = { id: { type: 'string | undefined', initial: 'undefined' } }

/** Svelte's per-component data (`PartsSpec.svelte`). */
/** The calendar hooks (`calendar/calendarParts.svelte.ts`), shared by the six calendars. */
const CALENDAR_PARTS = '../../calendar/calendarParts.svelte'
const calendarHook = (name: string) => ({ from: CALENDAR_PARTS, name })
const CALENDAR_LABEL = { from: '../../calendar/CalendarLabel.svelte', name: 'CalendarLabel' }
const CALENDAR_GRID_CONTENT = {
  from: '../../calendar/CalendarGridContent.svelte',
  name: 'CalendarGridContent',
  props: ['offset'],
}
/** What every calendar's Root does: the Field link, the instance for the shared parts, the inputs after it. */
const CALENDAR_ROOT = {
  anyOptions: true,
  anyProps: true,
  before: { from: CALENDAR_PARTS, name: 'useCalendarRootOptions', authored: true, rest: true },
  after: { from: '../../calendar/CalendarAfter.svelte', name: 'CalendarAfter' },
  hooks: { root: calendarHook('useCalendarRoot') },
}
const CALENDAR_ROOT_TYPES = [
  'RootProps',
  'RootState',
  'RootChangeEventReason',
  'RootChangeEventDetails',
  'RootVisibleMonthChangeEventReason',
  'RootVisibleMonthChangeEventDetails',
  'RootViewChangeEventReason',
  'RootViewChangeEventDetails',
]
const CALENDAR_MONTH_ROOT_TYPES = [
  'RootState',
  'RootChangeEventReason',
  'RootChangeEventDetails',
  'RootViewChangeEventReason',
  'RootViewChangeEventDetails',
  'RootVisibleYearChangeEventReason',
  'RootVisibleYearChangeEventDetails',
]
const CALENDAR_YEAR_ROOT_TYPES = [
  'RootState',
  'RootChangeEventReason',
  'RootChangeEventDetails',
  'RootVisibleYearChangeEventReason',
  'RootVisibleYearChangeEventDetails',
]
const CALENDAR_BUTTON_TYPES = [
  'PrevButtonProps',
  'PrevButtonState',
  'NextButtonProps',
  'NextButtonState',
  'HeadingProps',
]
const CALENDAR_PART_TYPES = [
  ...CALENDAR_BUTTON_TYPES,
  'ViewTriggerProps',
  'ViewTriggerState',
  'MonthGridProps',
  'MonthGridState',
  'MonthGridData',
  'YearGridProps',
  'YearGridState',
  'YearGridData',
  'GridBodyProps',
  'GridRowProps',
  'CellProps',
  'CellState',
  'MonthProps',
  'MonthState',
  'YearProps',
  'YearState',
]
const CALENDAR_PART_TYPES_OF = {
  month: CALENDAR_PART_TYPES.filter((name) => !name.startsWith('Day')),
  year: [
    ...CALENDAR_BUTTON_TYPES,
    'YearGridProps',
    'YearGridState',
    'YearGridData',
    'GridBodyProps',
    'GridRowProps',
    'CellProps',
    'CellState',
    'YearProps',
    'YearState',
  ],
}
const calendarTypes = (prefix: string, names: string[]) =>
  `export type { ${names.map((name) => prefix + name).join(', ')} } from '../types'`
/** A calendar other than Calendar: its Root, and the parts of Calendar's namespace it shares. */
const calendarRoot = (prefix: string, types: string[], parts: string[]) => ({
  ...CALENDAR_ROOT,
  skip: [
    'prevButton',
    'nextButton',
    'heading',
    'viewTrigger',
    'grid',
    'monthGrid',
    'yearGrid',
    'gridHeader',
    'headerCell',
    'gridBody',
    'gridRow',
    'cell',
    'day',
    'month',
    'year',
    'hiddenInput',
    'endInput',
    'entry',
    'status',
  ],
  exports: [
    `export { ${parts.join(', ')} } from '../../calendar/parts/index.parts'`,
    calendarTypes(prefix, types),
  ],
})

/** The hooks of the six pickers' Roots (`date-picker/pickerParts.svelte.ts`). */
const PICKER_PARTS = '../../date-picker/pickerParts.svelte'
/** A picker's generated Root, the Popover's Root around it is the hand-written one; `skip` the parts another picker's namespace renders. */
const pickerRoot = (skip: string[]) => ({
  typedRef: true,
  anyOptions: true,
  anyProps: true,
  skip,
  before: { from: PICKER_PARTS, name: 'usePickerRootOptions', authored: true, rest: true },
  hooks: { root: { from: PICKER_PARTS, name: 'usePickerRoot' } },
})
const PICKER_OWN = ['preset', 'control', 'hiddenInput', 'separator', 'clear']
/** A time picker's own parts: written by hand, as they render their options. */
const TIME_PICKER_OWN = ['list', 'option', 'columns', 'column', 'columnLabel']
/** The hooks of AvailabilityGrid's parts (`availability-grid/availabilityGridParts.svelte.ts`). */
const AVAILABILITY_GRID_PARTS = '../availabilityGridParts.svelte'
const AVAILABILITY_GRID_HEADER_BUTTON = {
  from: '../AvailabilityGridHeaderButton.svelte',
  name: 'AvailabilityGridHeaderButton',
}

/** The hooks of CalendarHeatmap's parts (`calendar-heatmap/calendarHeatmapParts.svelte.ts`). */
const CALENDAR_HEATMAP_PARTS = '../calendarHeatmapParts.svelte'
/** The default text of a MonthHeader, a WeekdayHeader and a LegendItem. */
const CALENDAR_HEATMAP_TEXT = {
  from: '../CalendarHeatmapText.svelte',
  name: 'CalendarHeatmapText',
}

/** The hooks of WeekCalendar's parts (`week-calendar/weekCalendarParts.svelte.ts`). */
const WEEK_CALENDAR_PARTS = '../../week-calendar/weekCalendarParts.svelte'
const weekCalendarHook = (name: string) => ({ from: WEEK_CALENDAR_PARTS, name })

/** The hooks of Scheduler's parts (`scheduler/schedulerParts.svelte.ts`). */
const schedulerHook = (name: string) => ({ from: '../schedulerParts.svelte', name })

const SVELTE_PARTS: Record<string, NonNullable<PartsSpec['svelte']>> = {
  citation: {
    rootOptions: { from: '../citationParts.svelte', name: 'useCitationRootOptions', keys: [] },
    skip: ['trigger'],
    hooks: {
      noteRef: { from: '../citationParts.svelte', name: 'useCitationNoteRef' },
      page: { from: '../citationParts.svelte', name: 'useCitationPage' },
      previous: { from: '../citationParts.svelte', name: 'useCitationPager' },
      next: { from: '../citationParts.svelte', name: 'useCitationPager' },
      listItem: { from: '../citationParts.svelte', name: 'useCitationListItem' },
      backLink: { from: '../citationParts.svelte', name: 'useCitationBackLink' },
    },
    content: {
      noteRef: {
        from: '../CitationNoteRefText.svelte',
        name: 'CitationNoteRefText',
        props: ['source'],
      },
      title: { from: '../CitationTitleText.svelte', name: 'CitationTitleText' },
      listLink: { from: '../CitationListLinkText.svelte', name: 'CitationListLinkText' },
      backLink: {
        from: '../CitationBackLinkText.svelte',
        name: 'CitationBackLinkText',
        props: ['reference'],
      },
    },
    exports: ["export { default as Trigger } from '../CitationTrigger.svelte'"],
  },
  'payment-card': {
    content: {
      brand: { from: '../PaymentCardBrandContent.svelte', name: 'PaymentCardBrandContent' },
    },
  },
  'payment-card-number': {
    component: 'PaymentCard',
    root: 'Number',
    typedRef: true,
    before: {
      from: '../paymentCardParts.svelte',
      name: 'usePaymentCardInputRoot',
      authored: true,
    },
    hooks: { root: { from: '../paymentCardParts.svelte', name: 'usePaymentCardInput' } },
  },
  'payment-card-expiry': {
    component: 'PaymentCard',
    root: 'Expiry',
    typedRef: true,
    before: {
      from: '../paymentCardParts.svelte',
      name: 'usePaymentCardInputRoot',
      authored: true,
    },
    hooks: { root: { from: '../paymentCardParts.svelte', name: 'usePaymentCardInput' } },
  },
  'payment-card-cvc': {
    component: 'PaymentCard',
    root: 'Cvc',
    typedRef: true,
    before: {
      from: '../paymentCardParts.svelte',
      name: 'usePaymentCardInputRoot',
      authored: true,
    },
    hooks: { root: { from: '../paymentCardParts.svelte', name: 'usePaymentCardInput' } },
  },
  'animated-image': {
    typedRef: true,
    hidden: ['picture', 'source', 'image'],
    hooks: {
      playControl: { from: '../animatedImageParts.svelte', name: 'useAnimatedImagePlayControl' },
      source: { from: '../animatedImageParts.svelte', name: 'useAnimatedImageSource' },
      image: { from: '../animatedImageParts.svelte', name: 'useAnimatedImageImage' },
    },
    exports: ["export { default as Image } from '../AnimatedImageImage.svelte'"],
  },
  'visually-hidden': {},
  'zoomable-view': {
    typedRef: true,
    skip: ['instructions', 'status'],
    hooks: { viewport: { from: '../zoomableViewParts.svelte', name: 'useZoomableViewViewport' } },
    content: {
      root: { from: '../ZoomableViewRootContent.svelte', name: 'ZoomableViewRootContent' },
      value: { from: '../ZoomableViewValueText.svelte', name: 'ZoomableViewValueText' },
    },
    exports: [
      "export type { ZoomableViewRootProps, ZoomableViewRootState, ZoomableViewRootActions, ZoomableViewViewportProps, ZoomableViewViewportState, ZoomableViewContentProps, ZoomableViewContentState, ZoomableViewZoomInProps, ZoomableViewZoomInState, ZoomableViewZoomOutProps, ZoomableViewZoomOutState, ZoomableViewResetProps, ZoomableViewResetState, ZoomableViewPanProps, ZoomableViewPanState, ZoomableViewValueProps, ZoomableViewValueState, ZoomableViewDirection, ZoomableViewLabels, ZoomableViewOffset, ZoomableViewWheelZoom, ZoomableViewZoomChangeEventReason, ZoomableViewZoomChangeEventDetails, ZoomableViewPanChangeEventReason, ZoomableViewPanChangeEventDetails } from '../types'",
    ],
  },
  sticky: {
    typedRef: true,
    preface: { from: '../StickyStyle.svelte', name: 'StickyStyle' },
  },
  header: {
    typedRef: true,
    preface: { from: '../HeaderStyle.svelte', name: 'HeaderStyle' },
  },
  'header-row': { component: 'Header', root: 'Row', names: { root: 'Row' }, typedRef: true },
  'link-card': { rootProps: { from: '../linkCardParts.svelte', name: 'HELD' } },
  'alphabet-index': {
    typedRef: true,
    hooks: { list: { from: '../alphabetIndexParts.svelte', name: 'useAlphabetIndexList' } },
    content: {
      bubble: { from: '../AlphabetIndexBubbleText.svelte', name: 'AlphabetIndexBubbleText' },
    },
    exports: [
      "export type { AlphabetIndexRootProps, AlphabetIndexRootState, AlphabetIndexRootActions, AlphabetIndexRootValueChangeEventReason, AlphabetIndexRootValueChangeEventDetails, AlphabetIndexLabels } from '../types'",
      "export type { AlphabetIndexSectionProps, AlphabetIndexSectionState, AlphabetIndexListProps, AlphabetIndexListState } from '../types'",
      "export type { AlphabetIndexItemProps, AlphabetIndexItemState, AlphabetIndexBubbleProps, AlphabetIndexBubbleState } from '../types'",
    ],
  },
  'swipe-actions': {
    supplied: ['key'],
    hooks: {
      actions: { from: '../swipeActionsParts.svelte', name: 'useSwipeActionsKeyed' },
      action: { from: '../swipeActionsParts.svelte', name: 'useSwipeActionsKeyed' },
      trigger: { from: '../swipeActionsParts.svelte', name: 'useSwipeActionsKeyed' },
    },
    exports: [
      "export type { SwipeActionsRootProps, SwipeActionsRootState, SwipeActionsRootActions, SwipeActionsRootChangeEventReason, SwipeActionsRootChangeEventDetails } from '../types'",
      "export type { SwipeActionsContentProps, SwipeActionsContentState, SwipeActionsActionsProps, SwipeActionsActionsState, SwipeActionsActionProps, SwipeActionsActionState, SwipeActionsTriggerProps, SwipeActionsTriggerState } from '../types'",
    ],
  },
  'list-detail': { typedRef: true },
  'loading-overlay': {
    typedRef: true,
    skip: ['status'],
    before: { from: '../loadingOverlayParts.svelte', name: 'useLoadingOverlayRootOptions' },
    content: {
      root: { from: '../LoadingOverlayRootContent.svelte', name: 'LoadingOverlayRootContent' },
    },
    exports: [
      "export type { LoadingOverlayRootProps, LoadingOverlayRootState, LoadingOverlayContentProps, LoadingOverlayContentState, LoadingOverlayOverlayProps, LoadingOverlayOverlayState, LoadingOverlayBlockedChangeEventDetails, LoadingOverlayBlockedChangeEventReason, LoadingOverlayLabels } from '../types'",
    ],
  },
  'save-bar': {
    typedRef: ['status', 'save', 'discard'],
    skip: ['bar'],
    before: { from: '../saveBarParts.svelte', name: 'useSaveBarRootOptions', rest: true },
    hooks: { root: { from: '../saveBarParts.svelte', name: 'useSaveBarRoot' } },
    providerRest: true,
    exports: [
      "export { default as Bar } from '../SaveBarBar.svelte'",
      "export type { SaveBarRootProps, SaveBarBarProps, SaveBarBarState, SaveBarStatusProps, SaveBarStatusState, SaveBarSaveProps, SaveBarSaveState, SaveBarDiscardProps, SaveBarDiscardState } from '../types'",
      "export type { SaveBarRootActions, SaveBarRootChangeEventReason, SaveBarRootSaveResult, SaveBarRootSaveEventDetails, SaveBarRootActionEventDetails, SaveBarRootDirtyChangeEventDetails } from '../types'",
    ],
  },
  'search-highlight': {
    typedRef: true,
    skip: ['status'],
    hooks: {
      previous: { from: '../searchHighlightParts.svelte', name: 'useSearchHighlightStep' },
      next: { from: '../searchHighlightParts.svelte', name: 'useSearchHighlightStep' },
    },
    content: {
      root: {
        from: '../SearchHighlightRootContent.svelte',
        name: 'SearchHighlightRootContent',
      },
      count: {
        from: '../SearchHighlightCountContent.svelte',
        name: 'SearchHighlightCountContent',
      },
    },
    exports: [
      "export { default as Search } from '../SearchHighlightSearch.svelte'",
      "export type { SearchHighlightRootProps, SearchHighlightRootState, SearchHighlightRootActions, SearchHighlightRootQueryChangeEventDetails, SearchHighlightRootIndexChangeEventDetails, SearchHighlightRootCountChangeEventDetails, SearchHighlightSearchProps, SearchHighlightSearchState, SearchHighlightContentProps, SearchHighlightContentState, SearchHighlightCountProps, SearchHighlightCountState, SearchHighlightPreviousProps, SearchHighlightPreviousState, SearchHighlightNextProps, SearchHighlightNextState, SearchHighlightLabels, SearchHighlightSource } from '../types'",
    ],
  },
  'rolling-number': {
    typedRef: true,
    skip: ['value', 'display', 'number', 'text', 'digit', 'glyph', 'status'],
    content: {
      root: { from: '../RollingNumberRootContent.svelte', name: 'RollingNumberRootContent' },
    },
    exports: [
      "export type { RollingNumberProps, RollingNumberState, RollingNumberDirection, RollingNumberTrend } from '../types'",
    ],
  },
  'skip-nav-link': {
    typedRef: true,
    hooks: { root: { from: '../skipNavLinkParts.svelte', name: 'useSkipNavLinkRoot' } },
  },
  'camera-capture': {
    typedRef: [
      'video',
      'preview',
      'startTrigger',
      'captureTrigger',
      'retakeTrigger',
      'confirmTrigger',
      'stopTrigger',
      'deviceSelect',
    ],
    hidden: ['status'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    hooks: {
      video: { from: '../../clipboard/labelled', name: 'useLabelled' },
      startTrigger: { from: '../cameraCaptureParts.svelte', name: 'useCameraCaptureTrigger' },
      captureTrigger: { from: '../cameraCaptureParts.svelte', name: 'useCameraCaptureTrigger' },
      retakeTrigger: { from: '../cameraCaptureParts.svelte', name: 'useCameraCaptureTrigger' },
      confirmTrigger: { from: '../cameraCaptureParts.svelte', name: 'useCameraCaptureTrigger' },
      stopTrigger: { from: '../cameraCaptureParts.svelte', name: 'useCameraCaptureTrigger' },
      deviceSelect: { from: '../../clipboard/labelled', name: 'useLabelled' },
    },
    content: {
      root: { from: '../CameraCaptureRootContent.svelte', name: 'CameraCaptureRootContent' },
      deviceSelect: {
        from: '../CameraCaptureDeviceOptions.svelte',
        name: 'CameraCaptureDeviceOptions',
      },
      errorMessage: { from: '../CameraCaptureErrorText.svelte', name: 'CameraCaptureErrorText' },
    },
  },
  clipboard: {
    typedRef: ['trigger', 'input', 'label'],
    hidden: ['status'],
    hooks: { trigger: { from: '../labelled', name: 'useLabelled' } },
    content: {
      root: { from: '../ClipboardRootContent.svelte', name: 'ClipboardRootContent' },
      value: { from: '../ClipboardValueText.svelte', name: 'ClipboardValueText' },
    },
  },
  'agent-avatar': {
    typedRef: ['face'],
    hidden: ['status'],
    content: { root: { from: '../AgentAvatarRootContent.svelte', name: 'AgentAvatarRootContent' } },
  },
  'qr-code': {
    typedRef: ['downloadTrigger'],
    skip: ['pattern'],
    hooks: {
      frame: { from: '../../clipboard/labelled', name: 'useLabelled' },
      downloadTrigger: { from: '../../clipboard/labelled', name: 'useLabelled' },
    },
    exports: ["export { default as Pattern } from '../QrCodePattern.svelte'"],
  },
  breadcrumb: {
    typedRef: true,
    slotFromRest: ['aria-label', 'aria-labelledby'],
    hooks: {
      list: { from: '../breadcrumbParts.svelte', name: 'useBreadcrumbPart' },
      item: { from: '../breadcrumbParts.svelte', name: 'useBreadcrumbPart' },
      link: { from: '../breadcrumbParts.svelte', name: 'useBreadcrumbPart' },
      page: { from: '../breadcrumbParts.svelte', name: 'useBreadcrumbPart' },
      separator: { from: '../breadcrumbParts.svelte', name: 'useBreadcrumbPart' },
      ellipsis: { from: '../breadcrumbParts.svelte', name: 'useBreadcrumbPart' },
    },
    content: {
      separator: { from: '../BreadcrumbSeparatorText.svelte', name: 'BreadcrumbSeparatorText' },
      ellipsis: { from: '../BreadcrumbEllipsisText.svelte', name: 'BreadcrumbEllipsisText' },
    },
    exports: ["export { default as Collection } from '../BreadcrumbCollection.svelte'"],
  },
  pagination: {
    typedRef: ['ellipsis', 'value', 'status', 'pageSize'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    tagged: ['item', 'first', 'previous', 'next', 'last'],
    hooks: {
      root: { from: '../paginationParts.svelte', name: 'usePaginationRoot' },
      item: { from: '../paginationParts.svelte', name: 'usePaginationControl' },
      first: { from: '../paginationParts.svelte', name: 'usePaginationControl' },
      previous: { from: '../paginationParts.svelte', name: 'usePaginationControl' },
      next: { from: '../paginationParts.svelte', name: 'usePaginationControl' },
      last: { from: '../paginationParts.svelte', name: 'usePaginationControl' },
      ellipsis: { from: '../paginationParts.svelte', name: 'usePaginationEllipsis' },
      pageSize: { from: '../paginationParts.svelte', name: 'usePaginationLabelled' },
    },
    content: {
      ellipsis: { from: '../PaginationEllipsisText.svelte', name: 'PaginationEllipsisText' },
      value: { from: '../PaginationValueText.svelte', name: 'PaginationValueText' },
      pageSize: {
        from: '../PaginationPageSizeOptions.svelte',
        name: 'PaginationPageSizeOptions',
        props: ['options'],
      },
    },
    exports: ["export { default as Collection } from '../PaginationCollection.svelte'"],
  },
  'segment-group': {
    generics: 'Value',
    before: { from: '../segmentGroupParts.svelte', name: 'useSegmentGroupFlags', authored: true },
    hooks: { root: { from: '../segmentGroupParts.svelte', name: 'useSegmentGroup' } },
    skip: ['indicator'],
    exports: ["export { default as Indicator } from '../SegmentGroupIndicator.svelte'"],
  },
  'segment-group-item': {
    component: 'SegmentGroup',
    root: 'Item',
    names: { root: 'Item' },
    generics: 'Value',
    hooks: { root: { from: '../segmentGroupParts.svelte', name: 'useSegmentGroupItem' } },
  },
  'meter-group': {
    content: { value: { from: '../MeterGroupValueText.svelte', name: 'MeterGroupValueText' } },
  },
  'meter-group-item': {
    component: 'MeterGroup',
    root: 'Item',
    names: { root: 'Item', label: 'ItemLabel', value: 'ItemValue' },
    before: { from: '../meterGroupParts.svelte', name: 'useMeterGroupItem' },
    content: {
      root: { from: '../../internals/RangePresentation.svelte', name: 'RangePresentation' },
      value: { from: '../MeterGroupItemValueText.svelte', name: 'MeterGroupItemValueText' },
    },
  },
  'progress-group': {
    content: {
      value: { from: '../ProgressGroupValueText.svelte', name: 'ProgressGroupValueText' },
    },
  },
  sidebar: {
    content: {
      root: { from: '../SidebarRootContent.svelte', name: 'SidebarRootContent' },
    },
  },
  'availability-grid': {
    skip: ['dayButton', 'timeButton', 'hiddenInput', 'status'],
    before: { from: AVAILABILITY_GRID_PARTS, name: 'useAvailabilityGridRootOptions' },
    hooks: {
      root: { from: AVAILABILITY_GRID_PARTS, name: 'useAvailabilityGridRoot' },
      ...Object.fromEntries(
        ['gridHeader', 'gridBody', 'gridRow', 'dayHeader', 'timeHeader', 'cell', 'legendItem'].map(
          (slot) => [slot, { from: AVAILABILITY_GRID_PARTS, name: 'useAvailabilityGridKeyed' }],
        ),
      ),
    },
    content: {
      root: {
        from: '../AvailabilityGridRootContent.svelte',
        name: 'AvailabilityGridRootContent',
      },
      grid: {
        from: '../AvailabilityGridGridContent.svelte',
        name: 'AvailabilityGridGridContent',
      },
      dayHeader: { ...AVAILABILITY_GRID_HEADER_BUTTON, props: ['day'] },
      timeHeader: { ...AVAILABILITY_GRID_HEADER_BUTTON, props: ['time'] },
      activeCell: {
        from: '../AvailabilityGridActiveCellContent.svelte',
        name: 'AvailabilityGridActiveCellContent',
      },
      legendItem: {
        from: '../AvailabilityGridLegendText.svelte',
        name: 'AvailabilityGridLegendText',
        props: ['level'],
      },
    },
  },
  'calendar-heatmap': {
    skip: ['status'],
    before: { from: CALENDAR_HEATMAP_PARTS, name: 'useCalendarHeatmapRootOptions' },
    hooks: Object.fromEntries(
      [
        'gridHeader',
        'gridBody',
        'gridRow',
        'monthHeader',
        'weekdayHeader',
        'cell',
        'legendItem',
      ].map((slot) => [slot, { from: CALENDAR_HEATMAP_PARTS, name: 'useCalendarHeatmapKeyed' }]),
    ),
    content: {
      root: {
        from: '../CalendarHeatmapRootContent.svelte',
        name: 'CalendarHeatmapRootContent',
      },
      grid: {
        from: '../CalendarHeatmapGridContent.svelte',
        name: 'CalendarHeatmapGridContent',
      },
      monthHeader: { ...CALENDAR_HEATMAP_TEXT, props: ['month'] },
      weekdayHeader: { ...CALENDAR_HEATMAP_TEXT, props: ['weekday'] },
      legendItem: { ...CALENDAR_HEATMAP_TEXT, props: ['level'] },
      activeDay: {
        from: '../CalendarHeatmapActiveDayContent.svelte',
        name: 'CalendarHeatmapActiveDayContent',
      },
    },
  },
  'prompt-input': {
    skip: ['keyHint', 'status'],
    typedRef: ['submit'],
    hooks: { submit: { from: '../promptInputParts.svelte', name: 'usePromptInputSubmit' } },
    content: {
      root: { from: '../PromptInputRootContent.svelte', name: 'PromptInputRootContent' },
    },
  },
  'prompt-input-input': {
    component: 'PromptInput',
    root: 'Input',
    sync: true,
    typedRef: true,
    before: {
      from: '../promptInputParts.svelte',
      name: 'usePromptInputInputOptions',
      authored: true,
      rest: true,
    },
    hooks: { root: { from: '../promptInputParts.svelte', name: 'usePromptInputInput' } },
    after: { from: '../PromptInputKeyHint.svelte', name: 'PromptInputKeyHint' },
  },
  lightbox: {
    skip: ['viewport'],
    content: { value: { from: '../LightboxValueContent.svelte', name: 'LightboxValueContent' } },
    exports: ["export { default as Viewport } from '../LightboxViewport.svelte'"],
  },
  'sidebar-group': {
    component: 'Sidebar',
    root: 'Group',
    names: {
      root: 'Group',
      label: 'GroupLabel',
      trigger: 'GroupTrigger',
      content: 'GroupContent',
      action: 'GroupAction',
    },
    before: { from: '../sidebarParts.svelte', name: 'useSidebarSection' },
  },
  'sidebar-menu-item': {
    component: 'Sidebar',
    root: 'MenuItem',
    names: {
      root: 'MenuItem',
      button: 'MenuButton',
      label: 'MenuLabel',
      badge: 'MenuBadge',
      action: 'MenuAction',
    },
    before: { from: '../sidebarParts.svelte', name: 'useSidebarSection' },
  },
  'wheel-picker': {
    typedRef: true,
    supplied: ['key'],
    hooks: {
      columnLabel: {
        from: '../wheelPickerParts.svelte',
        name: 'useWheelPickerColumnLabel',
      },
    },
    exports: [
      "export { default as Column } from '../WheelPickerColumn.svelte'",
      "export { default as Item } from '../WheelPickerItem.svelte'",
      "export type { WheelPickerRootProps, WheelPickerRootState, WheelPickerRootActions, WheelPickerColumnLabelProps, WheelPickerColumnLabelState, WheelPickerIndicatorProps, WheelPickerIndicatorState } from '../types'",
      "export type { WheelPickerColumnProps, WheelPickerColumnState, WheelPickerColumnChangeEventReason, WheelPickerColumnChangeEventDetails, WheelPickerItemProps, WheelPickerItemState } from '../types'",
    ],
  },
  'inline-completion': {
    typedRef: ['accept'],
    skip: ['keyHint', 'status', 'ghost'],
    hooks: {
      accept: { from: '../inlineCompletionParts.svelte', name: 'useInlineCompletionAccept' },
    },
    content: {
      root: {
        from: '../InlineCompletionRootContent.svelte',
        name: 'InlineCompletionRootContent',
      },
    },
    exports: ["export { default as Ghost } from '../InlineCompletionGhost.svelte'"],
  },
  'inline-completion-input': {
    component: 'InlineCompletion',
    root: 'Input',
    sync: true,
    typedRef: true,
    before: {
      from: '../inlineCompletionParts.svelte',
      name: 'useInlineCompletionInputOptions',
      authored: true,
      rest: true,
    },
    hooks: {
      root: { from: '../inlineCompletionParts.svelte', name: 'useInlineCompletionInput' },
    },
    after: { from: '../InlineCompletionKeyHint.svelte', name: 'InlineCompletionKeyHint' },
  },
  'announcement-banner': {
    content: {
      root: {
        from: '../AnnouncementBannerRootContent.svelte',
        name: 'AnnouncementBannerRootContent',
      },
    },
  },
  'announcement-banner-item': {
    component: 'AnnouncementBanner',
    root: 'Item',
    names: { root: 'Item' },
    before: { from: '../announcementBannerParts.svelte', name: 'useAnnouncementBannerItem' },
  },
  log: {
    typedRef: ['jumpToEnd'],
    skip: ['viewport'],
    supplied: ['key'],
    before: { from: '../logParts.svelte', name: 'useLogRootOptions' },
    hooks: { item: { from: '../logParts.svelte', name: 'useLogItem' } },
    content: { jumpToEnd: { from: '../LogJumpText.svelte', name: 'LogJumpText' } },
    exports: [
      "export { default as Viewport } from '../LogViewport.svelte'",
      "export type { LogRootProps, LogRootState, LogRootActions, LogRootFollowingChangeEventReason, LogRootFollowingChangeEventDetails } from '../types'",
      "export type { LogViewportProps, LogViewportState, LogContentProps, LogContentState, LogItemProps, LogItemState } from '../types'",
      "export type { LogJumpToEndProps, LogJumpToEndState, LogStatusProps, LogStatusState } from '../types'",
    ],
  },
  repeater: {
    generics: 'Item',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['instructions', 'atMin', 'atMax', 'status'],
    before: { from: '../repeaterParts.svelte', name: 'useRepeaterRootOptions' },
    hooks: {
      root: { from: '../repeaterParts.svelte', name: 'useRepeaterRoot' },
      item: { from: '../repeaterParts.svelte', name: 'useRepeaterItem' },
      remove: { from: '../repeaterParts.svelte', name: 'useRepeaterItemPart' },
      handle: { from: '../repeaterParts.svelte', name: 'useRepeaterItemPart' },
      moveButton: { from: '../repeaterParts.svelte', name: 'useRepeaterItemPart' },
    },
    content: {
      root: { from: '../RepeaterRootContent.svelte', name: 'RepeaterRootContent' },
      list: { from: '../RepeaterListContent.svelte', name: 'RepeaterListContent' },
    },
    exports: [
      "export type { RepeaterRootProps, RepeaterRootState, RepeaterRootActions, RepeaterRootLabels, RepeaterRootChangeEventReason, RepeaterRootChangeEventCustomProperties, RepeaterRootChangeEventDetails } from '../types'",
      "export type { RepeaterListProps, RepeaterListState, RepeaterItemProps, RepeaterItemState, RepeaterAddProps, RepeaterAddState, RepeaterUndoProps, RepeaterUndoState } from '../types'",
      "export type { RepeaterRemoveProps, RepeaterRemoveState, RepeaterHandleProps, RepeaterHandleState, RepeaterMoveButtonProps, RepeaterMoveButtonState } from '../types'",
    ],
  },
  'message-thread': {
    typedRef: ['jumpToEnd'],
    skip: ['viewport'],
    supplied: ['key'],
    hooks: {
      dateSeparator: {
        from: '../messageThreadParts.svelte',
        name: 'useMessageThreadDateSeparator',
      },
    },
    content: {
      dateSeparator: {
        from: '../MessageThreadDateText.svelte',
        name: 'MessageThreadDateText',
        props: ['date', 'format'],
      },
      unreadMarker: {
        from: '../MessageThreadUnreadText.svelte',
        name: 'MessageThreadUnreadText',
      },
      jumpToEnd: { from: '../MessageThreadJumpText.svelte', name: 'MessageThreadJumpText' },
    },
    exports: [
      "export { default as Viewport } from '../MessageThreadViewport.svelte'",
      "export type { MessageThreadRootProps, MessageThreadRootState, MessageThreadRootActions, MessageThreadRootFollowingChangeEventReason, MessageThreadRootFollowingChangeEventDetails } from '../types'",
      "export type { MessageThreadViewportProps, MessageThreadViewportState, MessageThreadContentProps, MessageThreadContentState, MessageThreadDateSeparatorProps, MessageThreadDateSeparatorState } from '../types'",
      "export type { MessageThreadUnreadMarkerProps, MessageThreadUnreadMarkerState, MessageThreadJumpToEndProps, MessageThreadJumpToEndState, MessageThreadStatusProps, MessageThreadStatusState } from '../types'",
    ],
  },
  'message-thread-message': {
    component: 'MessageThread',
    root: 'Message',
    names: { root: 'Message' },
    before: { from: '../messageThreadParts.svelte', name: 'useMessageThreadMessage' },
    content: {
      time: {
        from: '../MessageThreadTimeText.svelte',
        name: 'MessageThreadTimeText',
        props: ['date', 'format'],
      },
    },
  },
  'message-thread-branches': {
    component: 'MessageThread',
    root: 'Branches',
    names: {
      root: 'Branches',
      previous: 'BranchPrevious',
      next: 'BranchNext',
      count: 'BranchCount',
    },
    before: { from: '../messageThreadParts.svelte', name: 'useMessageThreadBranches' },
    content: {
      count: { from: '../MessageThreadCountText.svelte', name: 'MessageThreadCountText' },
    },
  },
  'table-of-contents': {
    slotFromRest: ['aria-label', 'aria-labelledby'],
  },
  'table-of-contents-item': {
    component: 'TableOfContents',
    root: 'Item',
    names: { root: 'Item' },
    before: { from: '../tableOfContentsParts.svelte', name: 'useTableOfContentsItem' },
  },
  'bottom-navigation-item': {
    component: 'BottomNavigation',
    root: 'Item',
    names: { root: 'Item' },
  },
  'drill-down-menu-level': {
    component: 'DrillDownMenu',
    root: 'Level',
    names: { root: 'Level' },
    before: { from: '../drillDownMenuParts.svelte', name: 'useDrillDownMenuLevel' },
  },
  'section-nav': {
    skip: ['indicator'],
    exports: ["export { default as Indicator } from '../SectionNavIndicator.svelte'"],
  },
  'section-nav-item': { component: 'SectionNav', root: 'Item', names: { root: 'Item' } },
  'progress-group-item': {
    component: 'ProgressGroup',
    root: 'Item',
    names: { root: 'Item', label: 'ItemLabel', value: 'ItemValue' },
    before: { from: '../progressGroupParts.svelte', name: 'useProgressGroupItem' },
    content: {
      root: { from: '../../internals/RangePresentation.svelte', name: 'RangePresentation' },
      value: { from: '../ProgressGroupItemValueText.svelte', name: 'ProgressGroupItemValueText' },
    },
  },
  'live-announcer': {
    skip: ['polite', 'assertive'],
    content: { root: { from: '../LiveAnnouncerContent.svelte', name: 'LiveAnnouncerContent' } },
  },
  checkbox: {
    hooks: { root: { from: '../checkboxParts.svelte', name: 'useCheckboxRoot' } },
    exports: [
      "export type { CheckboxRootProps, CheckboxRootState, CheckboxRootChangeEventReason, CheckboxRootChangeEventDetails } from '../types'",
      "export type { CheckboxIndicatorProps, CheckboxIndicatorState } from '../types'",
    ],
  },
  'checkbox-group': {
    hooks: { root: { from: '../checkboxGroupParts.svelte', name: 'useCheckboxGroup' } },
  },
  'reasoning-disclosure': {
    typedRef: true,
    hooks: {
      panel: { from: '../reasoningDisclosureParts.svelte', name: 'useReasoningDisclosurePanel' },
    },
    content: {
      time: { from: '../ReasoningDisclosureTimeText.svelte', name: 'ReasoningDisclosureTimeText' },
    },
    exports: [
      "export type { ReasoningDisclosureRootProps, ReasoningDisclosureRootState, ReasoningDisclosureRootOpenChangeEventReason, ReasoningDisclosureRootOpenChangeEventDetails, ReasoningDisclosureRootDurationChangeEventDetails } from '../types'",
      "export type { ReasoningDisclosureTriggerProps, ReasoningDisclosureTriggerState, ReasoningDisclosureTimeProps, ReasoningDisclosureTimeState, ReasoningDisclosurePanelProps, ReasoningDisclosurePanelState, ReasoningDisclosureViewportProps, ReasoningDisclosureViewportState, ReasoningDisclosureStatusProps, ReasoningDisclosureStatusState } from '../types'",
    ],
  },
  collapsible: {
    hooks: { panel: { from: '../collapsibleParts.svelte', name: 'useCollapsiblePanel' } },
    exports: [
      "export type { CollapsibleRootProps, CollapsibleRootState, CollapsibleRootChangeEventDetails, CollapsibleRootChangeEventReason } from '../types'",
      "export type { CollapsibleTriggerProps, CollapsibleTriggerState, CollapsiblePanelProps, CollapsiblePanelState } from '../types'",
    ],
  },
  progress: {
    exports: ["export type { ProgressStatus as Status } from '../types'"],
    content: {
      root: { from: '../../internals/RangePresentation.svelte', name: 'RangePresentation' },
      value: { from: '../ProgressValueText.svelte', name: 'ProgressValueText' },
    },
  },
  meter: {
    content: {
      root: { from: '../../internals/RangePresentation.svelte', name: 'RangePresentation' },
      value: { from: '../MeterValueText.svelte', name: 'MeterValueText' },
    },
  },
  avatar: {
    hooks: {
      image: { from: '../avatarParts.svelte', name: 'useAvatarImage' },
      fallback: { from: '../avatarParts.svelte', name: 'useAvatarFallback' },
    },
  },
  toggle: {
    generics: 'Value extends string = string',
    hooks: { root: { from: '../toggleParent.svelte', name: 'useToggleParent' } },
  },
  'toggle-group': {
    generics: 'Value extends string = string',
    hooks: { root: { from: '../toggleGroupParts.svelte', name: 'useToggleGroup' } },
  },
  toolbar: {
    supplied: ['key', 'groupDisabled'],
    hooks: {
      root: { from: '../toolbarParts.svelte', name: 'useToolbarRoot' },
      group: { from: '../toolbarParts.svelte', name: 'useToolbarGroup' },
      button: { from: '../toolbarParts.svelte', name: 'useToolbarButton' },
      input: { from: '../toolbarParts.svelte', name: 'useToolbarItem' },
      link: { from: '../toolbarParts.svelte', name: 'useToolbarItem' },
    },
    exports: ["export type { ToolbarRootOrientation as Orientation } from '../types'"],
  },
  'scroll-area': {
    before: { from: '../scrollAreaParts.svelte', name: 'useScrollAreaRoot' },
    renderer: { from: '../scrollAreaParts.svelte', name: 'useScrollAreaRenderer' },
    preface: { from: '../ScrollAreaStyle.svelte', name: 'ScrollAreaStyle' },
    hooks: {
      viewport: { from: '../scrollAreaParts.svelte', name: 'useScrollAreaViewport' },
      content: { from: '../scrollAreaParts.svelte', name: 'useScrollAreaContent' },
      scrollbar: { from: '../scrollAreaParts.svelte', name: 'useScrollAreaScrollbar' },
      thumb: { from: '../scrollAreaParts.svelte', name: 'useScrollAreaThumb' },
    },
  },
  accordion: { generics: 'Value = any' },
  'accordion-item': {
    component: 'Accordion',
    root: 'Item',
    names: { root: 'Item' },
    before: {
      from: '../accordionParts.svelte',
      name: 'useAccordionItem',
      authored: true,
      overrides: ['value'],
    },
    uid: ['trigger'],
    hooks: {
      header: { from: '../accordionParts.svelte', name: 'useAccordionHeader' },
      trigger: { from: '../accordionParts.svelte', name: 'useAccordionTrigger' },
      panel: { from: '../accordionParts.svelte', name: 'useAccordionPanel' },
    },
  },
  tabs: {
    supplied: ['key', 'id'],
    skip: ['indicator'],
    hooks: {
      root: { from: '../tabsParts.svelte', name: 'useTabsRoot' },
      list: { from: '../tabsParts.svelte', name: 'useTabsList' },
      tab: { from: '../tabsParts.svelte', name: 'useTabsTab' },
      panel: { from: '../tabsParts.svelte', name: 'useTabsPanel' },
    },
    exports: [
      "export { default as Indicator } from '../TabsIndicator.svelte'",
      "export type { TabsRootOrientation as Orientation } from '../types'",
    ],
  },
  'radio-group': {
    generics: 'Value',
    hooks: { root: { from: '../radioGroupParts.svelte', name: 'useRadioGroup' } },
  },
  listbox: {
    generics: 'Value',
    uid: ['itemIndicator', 'groupLabel'],
    after: { from: '../ListboxInputs.svelte', name: 'ListboxInputs' },
    hooks: {
      root: { from: '../listboxParts.svelte', name: 'useListboxRoot' },
      item: { from: '../listboxParts.svelte', name: 'useListboxItem' },
      itemIndicator: { from: '../listboxParts.svelte', name: 'useListboxItemIndicator' },
      group: { from: '../listboxParts.svelte', name: 'useListboxGroup' },
      groupLabel: { from: '../listboxParts.svelte', name: 'useListboxGroupLabel' },
    },
    content: {
      itemIndicator: { from: '../../internals/IndicatorContent.svelte', name: 'IndicatorContent' },
    },
    exports: [
      "export type { ListboxRootProps, ListboxRootState, ListboxChangeEventReason, ListboxChangeEventDetails } from '../types'",
      "export type { ListboxItemProps, ListboxItemState, ListboxItemIndicatorProps, ListboxItemIndicatorState, ListboxItemTextProps } from '../types'",
      "export type { ListboxEmptyProps, ListboxGroupProps, ListboxGroupLabelProps, ListboxSeparatorProps, ListboxSeparatorState } from '../types'",
    ],
  },
  combobox: {
    skip: ['trigger', 'value', 'label', 'separator', 'input', 'hiddenInput'],
    rootProps: ['id', 'name', 'inputRef'],
    rootOptions: {
      from: '../comboboxParts.svelte',
      name: 'useComboboxRootOptions',
      keys: ['id', 'name'],
    },
    after: { from: '../ComboboxInputs.svelte', name: 'ComboboxInputs' },
    hooks: {
      root: { from: '../comboboxParts.svelte', name: 'useComboboxRoot' },
      item: { from: '../comboboxParts.svelte', name: 'useComboboxItem' },
      itemIndicator: { from: '../comboboxParts.svelte', name: 'useComboboxItemIndicator' },
      group: { from: '../comboboxParts.svelte', name: 'useComboboxGroup' },
      groupLabel: { from: '../comboboxParts.svelte', name: 'useComboboxGroupLabel' },
      row: { from: '../comboboxParts.svelte', name: 'useComboboxRow' },
      chip: { from: '../comboboxParts.svelte', name: 'useComboboxChip' },
      chipRemove: { from: '../comboboxParts.svelte', name: 'useComboboxChipRemove' },
      clear: { from: '../comboboxParts.svelte', name: 'useComboboxClear' },
      status: { from: '../comboboxParts.svelte', name: 'useComboboxStatus' },
      empty: { from: '../comboboxParts.svelte', name: 'useComboboxEmpty' },
    },
    content: {
      icon: { from: '../ComboboxIconContent.svelte', name: 'ComboboxIconContent' },
      clear: { from: '../ComboboxClearContent.svelte', name: 'ComboboxClearContent' },
      itemIndicator: { from: '../../internals/IndicatorContent.svelte', name: 'IndicatorContent' },
    },
    exports: [
      "export { default as Label } from '../ComboboxLabel.svelte'",
      "export { default as Value } from '../ComboboxValue.svelte'",
      "export { default as Input } from '../ComboboxInput.svelte'",
      "export { default as Trigger } from '../ComboboxTrigger.svelte'",
      "export { default as Collection } from '../ComboboxCollectionView.svelte'",
      "export { default as Separator } from '../ComboboxSeparator.svelte'",
      "export { useComboboxFilter as useFilter, useFilteredItems, createComboboxItems as createItems } from '../filter'",
      "export type { ComboboxRootProps, ComboboxRootActions, ComboboxLabelProps, ComboboxValueProps, ComboboxInputProps, ComboboxInputState } from '../types'",
      "export type { ComboboxInputGroupProps, ComboboxInputGroupState, ComboboxTriggerProps, ComboboxTriggerState, ComboboxListProps, ComboboxListState } from '../types'",
      "export type { ComboboxStatusProps, ComboboxPortalProps, ComboboxBackdropProps, ComboboxBackdropState, ComboboxPositionerProps, ComboboxPositionerState } from '../types'",
      "export type { ComboboxPopupProps, ComboboxPopupState, ComboboxArrowProps, ComboboxArrowState, ComboboxIconProps, ComboboxGroupProps, ComboboxGroupLabelProps } from '../types'",
      "export type { ComboboxItemProps, ComboboxItemState, ComboboxItemIndicatorProps, ComboboxItemIndicatorState, ComboboxChipsProps, ComboboxChipProps, ComboboxChipState } from '../types'",
      "export type { ComboboxChipRemoveProps, ComboboxChipRemoveState, ComboboxRowProps, ComboboxCollectionProps, ComboboxEmptyProps, ComboboxClearProps, ComboboxClearState } from '../types'",
      "export type { ComboboxSeparatorProps, ComboboxSeparatorState, ComboboxChangeEventDetails, ComboboxHighlightEventDetails, ComboboxOpenChangeEventDetails } from '../types'",
      "export type { UseComboboxFilterOptions } from '../filter'",
    ],
  },
  autocomplete: {
    // The parts are the Combobox's (one family): the namespace exports them under the Autocomplete names.
    skip: [
      'trigger',
      'value',
      'label',
      'separator',
      'input',
      'hiddenInput',
      'inputGroup',
      'clear',
      'status',
      'empty',
      'icon',
      'portal',
      'backdrop',
      'positioner',
      'popup',
      'list',
      'item',
      'group',
      'groupLabel',
      'row',
      'arrow',
    ],
    rootProps: ['id', 'name', 'inputRef'],
    rootOptions: {
      from: '../autocompleteParts.svelte',
      name: 'useAutocompleteRootOptions',
      keys: ['id', 'name'],
    },
    after: { from: '../../combobox/ComboboxInputs.svelte', name: 'ComboboxInputs' },
    hooks: { root: { from: '../autocompleteParts.svelte', name: 'useAutocompleteRoot' } },
    exports: [
      "export { default as Value } from '../AutocompleteValue.svelte'",
      "export { default as Input } from '../../combobox/ComboboxInput.svelte'",
      "export { default as InputGroup } from '../../combobox/parts/ComboboxInputGroup.svelte'",
      "export { default as Trigger } from '../../combobox/ComboboxTrigger.svelte'",
      "export { default as Icon } from '../../combobox/parts/ComboboxIcon.svelte'",
      "export { default as Clear } from '../../combobox/parts/ComboboxClear.svelte'",
      "export { default as List } from '../../combobox/parts/ComboboxList.svelte'",
      "export { default as Status } from '../../combobox/parts/ComboboxStatus.svelte'",
      "export { default as Portal } from '../../combobox/parts/ComboboxPortal.svelte'",
      "export { default as Backdrop } from '../../combobox/parts/ComboboxBackdrop.svelte'",
      "export { default as Positioner } from '../../combobox/parts/ComboboxPositioner.svelte'",
      "export { default as Popup } from '../../combobox/parts/ComboboxPopup.svelte'",
      "export { default as Arrow } from '../../combobox/parts/ComboboxArrow.svelte'",
      "export { default as Group } from '../../combobox/parts/ComboboxGroup.svelte'",
      "export { default as GroupLabel } from '../../combobox/parts/ComboboxGroupLabel.svelte'",
      "export { default as Item } from '../../combobox/parts/ComboboxItem.svelte'",
      "export { default as Row } from '../../combobox/parts/ComboboxRow.svelte'",
      "export { default as Collection } from '../../combobox/ComboboxCollectionView.svelte'",
      "export { default as Empty } from '../../combobox/parts/ComboboxEmpty.svelte'",
      "export { default as Separator } from '../../combobox/ComboboxSeparator.svelte'",
      "export { useComboboxFilter as useFilter, useFilteredItems } from '../../combobox/filter'",
      "export type { AutocompleteRootProps, AutocompleteValueProps, AutocompleteTriggerProps, AutocompleteTriggerState, AutocompleteInputProps, AutocompleteInputState } from '../types'",
      "export type { AutocompleteInputGroupProps, AutocompleteInputGroupState, AutocompleteIconProps, AutocompleteClearProps, AutocompleteClearState, AutocompleteListProps, AutocompleteListState } from '../types'",
      "export type { AutocompleteStatusProps, AutocompletePortalProps, AutocompleteBackdropProps, AutocompleteBackdropState, AutocompletePositionerProps, AutocompletePositionerState } from '../types'",
      "export type { AutocompletePopupProps, AutocompletePopupState, AutocompleteArrowProps, AutocompleteArrowState, AutocompleteGroupProps, AutocompleteGroupLabelProps } from '../types'",
      "export type { AutocompleteItemProps, AutocompleteItemState, AutocompleteRowProps, AutocompleteCollectionProps, AutocompleteEmptyProps } from '../types'",
      "export type { AutocompleteSeparatorProps, AutocompleteSeparatorState, AutocompleteChangeEventDetails, AutocompleteHighlightEventDetails, AutocompleteOpenChangeEventDetails } from '../types'",
    ],
  },
  'mention-input': {
    // The parts are the Combobox's family on the Mention Input's own text field: the Input, the
    // Positioner (aligned to the start) and the Separator are hand-written.
    skip: [
      'input',
      'positioner',
      'separator',
      'status',
      'trigger',
      'inputGroup',
      'clear',
      'label',
      'icon',
      'backdrop',
      'value',
      'hiddenInput',
    ],
    rootProps: ['id', 'name', 'inputRef'],
    rootOptions: {
      from: '../mentionInputParts.svelte',
      name: 'useMentionInputRootOptions',
      keys: ['id', 'name'],
    },
    after: { from: '../MentionInputAfter.svelte', name: 'MentionInputAfter' },
    hooks: {
      root: { from: '../mentionInputParts.svelte', name: 'useMentionInputRoot' },
      item: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxItem' },
      group: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxGroup' },
      groupLabel: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxGroupLabel' },
      row: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxRow' },
      empty: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxEmpty' },
    },
    exports: [
      "export { default as Input } from '../MentionInputInput.svelte'",
      "export { default as Positioner } from '../MentionInputPositioner.svelte'",
      "export { default as Separator } from '../MentionInputSeparator.svelte'",
      "export { default as Collection } from '../../combobox/ComboboxCollectionView.svelte'",
      "export type { MentionInputRootProps, MentionInputRootState, MentionInputRootActions, MentionInputRootChangeEventReason, MentionInputRootChangeEventDetails, MentionInputRootOpenChangeEventDetails } from '../types'",
      "export type { MentionInputRootInsertEventDetails, MentionInputRootHighlightEventDetails, MentionInputInputProps, MentionInputInputState, MentionInputPortalProps, MentionInputPortalState } from '../types'",
      "export type { MentionInputPositionerProps, MentionInputPositionerState, MentionInputPopupProps, MentionInputPopupState, MentionInputArrowProps, MentionInputArrowState } from '../types'",
      "export type { MentionInputListProps, MentionInputListState, MentionInputItemProps, MentionInputItemState, MentionInputEmptyProps, MentionInputEmptyState } from '../types'",
      "export type { MentionInputGroupProps, MentionInputGroupState, MentionInputGroupLabelProps, MentionInputGroupLabelState, MentionInputRowProps, MentionInputRowState } from '../types'",
      "export type { MentionInputSeparatorProps, MentionInputSeparatorState } from '../types'",
      "export type { ComboboxCollectionProps as MentionInputCollectionProps } from '../../combobox/types'",
    ],
  },
  'token-field': {
    // The parts are the Combobox's family on the Token Field's own editing host: the Input, the
    // Positioner (aligned to the start) and the Separator are hand-written.
    skip: [
      'input',
      'positioner',
      'separator',
      'status',
      'tokenStatus',
      'trigger',
      'inputGroup',
      'clear',
      'label',
      'icon',
      'backdrop',
      'value',
      'hiddenInput',
    ],
    rootProps: ['id', 'name'],
    rootOptions: {
      from: '../tokenFieldParts.svelte',
      name: 'useTokenFieldRootOptions',
      keys: ['id', 'name'],
    },
    after: { from: '../TokenFieldAfter.svelte', name: 'TokenFieldAfter' },
    hooks: {
      root: { from: '../tokenFieldParts.svelte', name: 'useTokenFieldRoot' },
      item: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxItem' },
      group: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxGroup' },
      groupLabel: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxGroupLabel' },
      row: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxRow' },
      empty: { from: '../../combobox/comboboxParts.svelte', name: 'useComboboxEmpty' },
    },
    exports: [
      "export { default as Input } from '../TokenFieldInput.svelte'",
      "export { default as Positioner } from '../TokenFieldPositioner.svelte'",
      "export { default as Separator } from '../TokenFieldSeparator.svelte'",
      "export { default as Collection } from '../../combobox/ComboboxCollectionView.svelte'",
      "export type { TokenFieldRootProps, TokenFieldRootState, TokenFieldRootActions, TokenFieldRootChangeEventReason, TokenFieldRootChangeEventDetails, TokenFieldRootOpenChangeEventDetails } from '../types'",
      "export type { TokenFieldRootInsertEventDetails, TokenFieldRootSubmitEventDetails, TokenFieldRootHighlightEventDetails, TokenFieldInputProps, TokenFieldInputState, TokenFieldPortalProps, TokenFieldPortalState } from '../types'",
      "export type { TokenFieldPositionerProps, TokenFieldPositionerState, TokenFieldPopupProps, TokenFieldPopupState, TokenFieldArrowProps, TokenFieldArrowState } from '../types'",
      "export type { TokenFieldListProps, TokenFieldListState, TokenFieldItemProps, TokenFieldItemState, TokenFieldEmptyProps, TokenFieldEmptyState } from '../types'",
      "export type { TokenFieldGroupProps, TokenFieldGroupState, TokenFieldGroupLabelProps, TokenFieldGroupLabelState, TokenFieldRowProps, TokenFieldRowState } from '../types'",
      "export type { TokenFieldSeparatorProps, TokenFieldSeparatorState } from '../types'",
      "export type { ComboboxCollectionProps as TokenFieldCollectionProps } from '../../combobox/types'",
    ],
  },
  'phone-input': {
    // The number's parts and the Trigger are its own; the picker's are the Combobox's, which find
    // the Root by the family they share.
    rootRest: true,
    names: { control: 'Input' },
    skip: [
      'input',
      'icon',
      'status',
      'empty',
      'portal',
      'positioner',
      'popup',
      'list',
      'item',
      'itemIndicator',
      'group',
      'groupLabel',
      'separator',
      'valueInput',
      'countryInput',
    ],
    uid: ['control'],
    rootProps: ['inputRef'],
    rootOptions: {
      from: '../phoneInputParts.svelte',
      name: 'usePhoneInputRootOptions',
      keys: [],
    },
    hooks: {
      root: { from: '../phoneInputParts.svelte', name: 'usePhoneInputRoot' },
      trigger: { from: '../phoneInputParts.svelte', name: 'usePhoneInputTrigger' },
      control: { from: '../phoneInputParts.svelte', name: 'usePhoneInputInput' },
      value: { from: '../phoneInputParts.svelte', name: 'usePhoneInputValue' },
      flag: { from: '../phoneInputParts.svelte', name: 'usePhoneInputFlag' },
      callingCode: { from: '../phoneInputParts.svelte', name: 'usePhoneInputCallingCode' },
    },
    content: {
      root: { from: '../PhoneInputRootContent.svelte', name: 'PhoneInputRootContent' },
      value: {
        from: '../PhoneInputValueContent.svelte',
        name: 'PhoneInputValueContent',
        props: ['placeholder'],
      },
      flag: { from: '../PhoneInputFlagContent.svelte', name: 'PhoneInputFlagContent' },
      callingCode: {
        from: '../PhoneInputCallingCodeContent.svelte',
        name: 'PhoneInputCallingCodeContent',
      },
    },
    exports: [
      "export { default as Icon } from '../../combobox/parts/ComboboxIcon.svelte'",
      "export { default as Portal } from '../../combobox/parts/ComboboxPortal.svelte'",
      "export { default as Positioner } from '../../combobox/parts/ComboboxPositioner.svelte'",
      "export { default as Popup } from '../../combobox/parts/ComboboxPopup.svelte'",
      "export { default as Search } from '../../combobox/ComboboxInput.svelte'",
      "export { default as List } from '../../combobox/parts/ComboboxList.svelte'",
      "export { default as Group } from '../../combobox/parts/ComboboxGroup.svelte'",
      "export { default as GroupLabel } from '../../combobox/parts/ComboboxGroupLabel.svelte'",
      "export { default as Separator } from '../../combobox/ComboboxSeparator.svelte'",
      "export { default as Item } from '../../combobox/parts/ComboboxItem.svelte'",
      "export { default as ItemIndicator } from '../../combobox/parts/ComboboxItemIndicator.svelte'",
      "export { default as Empty } from '../../combobox/parts/ComboboxEmpty.svelte'",
      "export { default as Status } from '../../combobox/parts/ComboboxStatus.svelte'",
      "export type { PhoneInputRootProps, PhoneInputRootState, PhoneInputRootChangeEventReason, PhoneInputRootChangeEventDetails, PhoneInputRootCountryChangeEventReason, PhoneInputRootCountryChangeEventDetails } from '../types'",
      "export type { PhoneInputRootInvalidEventReason, PhoneInputRootInvalidEventDetails, PhoneInputTriggerProps, PhoneInputTriggerState, PhoneInputInputProps, PhoneInputInputState } from '../types'",
      "export type { PhoneInputValueProps, PhoneInputValueState, PhoneInputFlagProps, PhoneInputFlagState, PhoneInputCallingCodeProps, PhoneInputCallingCodeState } from '../types'",
    ],
  },
  select: {
    skip: ['trigger', 'value', 'label', 'separator', 'input'],
    hidden: ['scrollUpArrow', 'scrollDownArrow'],
    uid: ['itemIndicator', 'groupLabel'],
    rootProps: ['inputRef'],
    after: { from: '../SelectInputs.svelte', name: 'SelectInputs' },
    hooks: {
      root: { from: '../selectParts.svelte', name: 'useSelectRoot' },
      item: { from: '../selectParts.svelte', name: 'useSelectItem' },
      itemText: { from: '../selectParts.svelte', name: 'useSelectItemText' },
      itemIndicator: { from: '../selectParts.svelte', name: 'useSelectItemIndicator' },
      group: { from: '../selectParts.svelte', name: 'useSelectGroup' },
      groupLabel: { from: '../selectParts.svelte', name: 'useSelectGroupLabel' },
      scrollUpArrow: { from: '../selectParts.svelte', name: 'useSelectScrollArrow' },
      scrollDownArrow: { from: '../selectParts.svelte', name: 'useSelectScrollArrow' },
    },
    content: {
      icon: { from: '../SelectIconContent.svelte', name: 'SelectIconContent' },
      itemIndicator: { from: '../../internals/IndicatorContent.svelte', name: 'IndicatorContent' },
      scrollUpArrow: {
        from: '../SelectScrollArrowContent.svelte',
        name: 'SelectScrollArrowContent',
      },
      scrollDownArrow: {
        from: '../SelectScrollArrowContent.svelte',
        name: 'SelectScrollArrowContent',
      },
    },
    exports: [
      "export { default as Label } from '../SelectLabel.svelte'",
      "export { default as Trigger } from '../SelectTrigger.svelte'",
      "export { default as Value } from '../SelectValue.svelte'",
      "export { default as ScrollDownArrow } from '../SelectScrollDownArrow.svelte'",
      "export { default as ScrollUpArrow } from '../SelectScrollUpArrow.svelte'",
      "export { default as Separator } from '../SelectSeparator.svelte'",
      "export type { SelectRootProps, SelectRootActions, SelectChangeEventDetails, SelectOpenChangeEventDetails } from '../types'",
      "export type { SelectLabelProps, SelectTriggerProps, SelectTriggerState, SelectValueProps, SelectValueState, SelectIconProps, SelectIconState } from '../types'",
      "export type { SelectPortalProps, SelectBackdropProps, SelectBackdropState, SelectPositionerProps, SelectPositionerState, SelectPopupProps, SelectPopupState } from '../types'",
      "export type { SelectListProps, SelectItemProps, SelectItemState, SelectItemIndicatorProps, SelectItemIndicatorState, SelectItemTextProps } from '../types'",
      "export type { SelectArrowProps, SelectArrowState, SelectScrollArrowProps, SelectScrollArrowState, SelectGroupProps, SelectGroupLabelProps } from '../types'",
      "export type { SelectSeparatorProps, SelectSeparatorState } from '../types'",
    ],
  },
  menu: {
    uid: ['checkboxItemIndicator', 'radioItemIndicator'],
    omit: { popup: ['initialFocus'] },
    typedRef: ['linkItem', 'backdrop', 'input', 'clear'],
    skip: ['trigger', 'group', 'groupLabel', 'radioGroup', 'submenuTrigger'],
    rootOptions: { from: '../menuParts.svelte', name: 'useMenuRootOptions', keys: ['filter'] },
    hooks: {
      popup: { from: '../menuParts.svelte', name: 'useMenuPopup' },
      list: { from: '../menuParts.svelte', name: 'useMenuList' },
      item: { from: '../menuParts.svelte', name: 'useMenuItem' },
      linkItem: { from: '../menuParts.svelte', name: 'useMenuLinkItem' },
      checkboxItem: { from: '../menuParts.svelte', name: 'useMenuCheckboxItem' },
      radioItem: { from: '../menuParts.svelte', name: 'useMenuRadioItem' },
      checkboxItemIndicator: { from: '../menuParts.svelte', name: 'useMenuCheckboxItemIndicator' },
      radioItemIndicator: { from: '../menuParts.svelte', name: 'useMenuRadioItemIndicator' },
      input: { from: '../menuParts.svelte', name: 'useMenuInput' },
      clear: { from: '../menuParts.svelte', name: 'useMenuClear' },
      empty: { from: '../menuParts.svelte', name: 'useMenuEmpty' },
    },
    exports: [
      "export { default as Trigger } from '../MenuTrigger.svelte'",
      "export { default as SubmenuRoot } from '../MenuSubmenuRoot.svelte'",
      "export { default as SubmenuTrigger } from '../MenuSubmenuTrigger.svelte'",
      "export { default as Group } from '../MenuGroup.svelte'",
      "export { default as GroupLabel } from '../MenuGroupLabel.svelte'",
      "export { default as RadioGroup } from '../MenuRadioGroup.svelte'",
      "export { default as FilterProvider } from '../MenuFilterProvider.svelte'",
      "export { default as Separator } from '../MenuSeparator.svelte'",
    ],
  },
  'context-menu': {
    skip: [
      'trigger',
      'portal',
      'positioner',
      'popup',
      'arrow',
      'backdrop',
      'viewport',
      'item',
      'linkItem',
      'checkboxItem',
      'checkboxItemIndicator',
      'radioGroup',
      'radioItem',
      'radioItemIndicator',
      'group',
      'groupLabel',
      'submenuTrigger',
      'list',
      'input',
      'clear',
      'empty',
    ],
    rootOptions: {
      from: '../../menu/menuParts.svelte',
      name: 'useContextMenuRootOptions',
      keys: ['filter', 'handle', 'triggerId', 'defaultTriggerId', 'modal', 'closeParentOnEsc'],
    },
    exports: [
      "export { default as Trigger } from '../ContextMenuTrigger.svelte'",
      "export { Portal, Positioner, Popup, Arrow, Backdrop } from '../../menu/parts/index.parts'",
      "export { Group, GroupLabel, Item, LinkItem } from '../../menu/parts/index.parts'",
      "export { CheckboxItem, CheckboxItemIndicator } from '../../menu/parts/index.parts'",
      "export { RadioGroup, RadioItem, RadioItemIndicator } from '../../menu/parts/index.parts'",
      "export { SubmenuRoot, SubmenuTrigger, Separator } from '../../menu/parts/index.parts'",
    ],
  },
  slider: {
    generics: 'Value extends number | readonly number[]',
    rtl: true,
    sync: true,
    hidden: ['input'],
    hooks: {
      label: { from: '../sliderParts.svelte', name: 'useSliderLabel' },
      thumb: { from: '../sliderParts.svelte', name: 'useSliderThumb' },
    },
    content: {
      value: { from: '../SliderValueText.svelte', name: 'SliderValueText' },
      thumb: { from: '../SliderThumbContent.svelte', name: 'SliderThumbContent' },
    },
    exports: [
      "export type { SliderRootProps, SliderRootState, SliderRootChangeEventDetails, SliderRootChangeEventReason, SliderRootChangeEventCustomProperties, SliderRootCommitEventDetails, SliderRootCommitEventReason } from '../types'",
      "export type { SliderLabelProps, SliderLabelState, SliderValueProps, SliderValueState, SliderControlProps, SliderControlState } from '../types'",
      "export type { SliderTrackProps, SliderTrackState, SliderThumbProps, SliderThumbState, SliderIndicatorProps, SliderIndicatorState, ThumbMetadata } from '../types'",
    ],
  },
  field: {
    before: { from: '../fieldParts.svelte', name: 'useFieldOptions' },
    methods: { runValidation: 'validate' },
    hooks: {
      root: { from: '../fieldParts.svelte', name: 'useFieldRoot' },
      label: { from: '../fieldParts.svelte', name: 'useFieldLabel' },
      description: { from: '../fieldParts.svelte', name: 'useFieldDescription' },
      error: { from: '../fieldParts.svelte', name: 'useFieldError' },
      item: { from: '../fieldParts.svelte', name: 'useFieldItemPart' },
    },
    content: { error: { from: '../FieldErrorContent.svelte', name: 'FieldErrorContent' } },
    exports: [
      "export { default as Validity } from '../FieldValidity.svelte'",
      "export { default as Control } from '../../input/parts/InputRoot.svelte'",
      "export type { FieldRootActions, FieldRootProps, FieldItemProps, FieldLabelProps, FieldDescriptionProps, FieldErrorProps, FieldErrorState } from '../types'",
      "export type { FieldValidityProps, FieldValidityState, FieldControlProps, FieldControlChangeEventDetails } from '../types'",
    ],
  },
  fieldset: {
    before: { from: '../fieldsetParts.svelte', name: 'useFieldsetOptions' },
    hooks: { root: { from: '../fieldsetParts.svelte', name: 'useFieldsetRoot' } },
    exports: [
      "export type { FieldsetRootProps, FieldsetRootState, FieldsetLegendProps } from '../types'",
    ],
  },
  form: {
    methods: { validate: 'validate' },
    hooks: { root: { from: '../formParts.svelte', name: 'useFormRoot' } },
  },
  menubar: {
    typedRef: true,
    hooks: { root: { from: '../menubarParts.svelte', name: 'useMenubarRoot' } },
  },
  'navigation-menu': {
    supplied: ['key'],
    typedRef: true,
    skip: ['trigger', 'content', 'viewport'],
    rootOptions: {
      from: '../navigationMenuParts.svelte',
      name: 'useNavigationMenuRootOptions',
      keys: [],
    },
    hooks: {
      root: { from: '../navigationMenuParts.svelte', name: 'useNavigationMenuRoot' },
      list: { from: '../navigationMenuParts.svelte', name: 'useNavigationMenuList' },
      item: { from: '../navigationMenuParts.svelte', name: 'useNavigationMenuItem' },
      icon: { from: '../navigationMenuParts.svelte', name: 'useNavigationMenuIcon' },
      positioner: { from: '../navigationMenuParts.svelte', name: 'useNavigationMenuPositioner' },
      arrow: { from: '../navigationMenuParts.svelte', name: 'useNavigationMenuArrow' },
    },
    content: {
      icon: { from: '../NavigationMenuIconContent.svelte', name: 'NavigationMenuIconContent' },
    },
    exports: [
      "export { default as Trigger } from '../NavigationMenuTrigger.svelte'",
      "export { default as Content } from '../NavigationMenuContent.svelte'",
      "export { default as Viewport } from '../NavigationMenuViewport.svelte'",
      "export type { NavigationMenuRootProps, NavigationMenuRootState, NavigationMenuRootActions, NavigationMenuChangeEventDetails } from '../types'",
      "export type { NavigationMenuListProps, NavigationMenuListState, NavigationMenuItemProps, NavigationMenuItemState } from '../types'",
      "export type { NavigationMenuContentProps, NavigationMenuContentState, NavigationMenuTriggerProps, NavigationMenuTriggerState } from '../types'",
      "export type { NavigationMenuPortalProps, NavigationMenuPositionerProps, NavigationMenuPositionerState } from '../types'",
      "export type { NavigationMenuViewportProps, NavigationMenuViewportState, NavigationMenuBackdropProps, NavigationMenuBackdropState } from '../types'",
      "export type { NavigationMenuPopupProps, NavigationMenuPopupState, NavigationMenuArrowProps, NavigationMenuArrowState } from '../types'",
      "export type { NavigationMenuLinkProps, NavigationMenuLinkState, NavigationMenuIconProps, NavigationMenuIconState } from '../types'",
    ],
  },
  'otp-field': {
    component: 'OTPField',
    sync: true,
    eager: 'event',
    names: { slot: 'Input' },
    inputRef: false,
    renderer: { from: '../otpFieldParts.svelte', name: 'useOTPFieldRenderer' },
    hooks: { slot: { from: '../otpFieldParts.svelte', name: 'useOTPFieldInput' } },
    exports: [
      "export { Root as Separator } from '../../separator/parts/index.parts'",
      "export type { OTPFieldRootProps, OTPFieldRootState, OTPFieldRootChangeEventDetails, OTPFieldRootChangeEventReason, OTPFieldRootInvalidEventDetails, OTPFieldRootInvalidEventReason } from '../types'",
      "export type { OTPFieldRootCompleteEventDetails, OTPFieldRootCompleteEventReason, OTPFieldInputProps, OTPFieldInputState, OTPFieldSeparatorProps, OTPValidationType } from '../types'",
    ],
  },
  'password-input': {
    before: { from: '../passwordInputParts.svelte', name: 'usePasswordInputRoot' },
    typedRef: ['indicator'],
    hooks: { toggle: { from: '../passwordInputParts.svelte', name: 'usePasswordInputToggle' } },
  },
  'password-input-input': {
    component: 'PasswordInput',
    root: 'Input',
    typedRef: true,
    before: { from: '../passwordInputParts.svelte', name: 'usePasswordInputInputRoot' },
    hooks: { root: { from: '../passwordInputParts.svelte', name: 'usePasswordInputInput' } },
  },
  'search-field': {
    before: { from: '../searchFieldParts.svelte', name: 'useSearchFieldRoot' },
    typedRef: ['icon'],
    hooks: { clear: { from: '../searchFieldParts.svelte', name: 'useSearchFieldClear' } },
  },
  'search-field-input': {
    component: 'SearchField',
    root: 'Input',
    typedRef: true,
    before: { from: '../searchFieldParts.svelte', name: 'useSearchFieldInputRoot' },
    hooks: { root: { from: '../searchFieldParts.svelte', name: 'useSearchFieldInput' } },
  },
  'masked-input': {
    names: { control: 'Input' },
    skip: ['input'],
    uid: ['control'],
    typedRef: ['control', 'guide'],
    before: {
      from: '../maskedInputParts.svelte',
      name: 'useMaskedInputRootOptions',
      authored: true,
    },
    hooks: {
      root: { from: '../maskedInputParts.svelte', name: 'useMaskedInputRoot' },
      control: { from: '../maskedInputParts.svelte', name: 'useMaskedInputInput' },
    },
    content: {
      root: { from: '../MaskedInputRootContent.svelte', name: 'MaskedInputRootContent' },
      guide: { from: '../MaskedInputGuideContent.svelte', name: 'MaskedInputGuideContent' },
    },
  },
  'currency-input': {
    names: { control: 'Input' },
    skip: ['input'],
    uid: ['control'],
    typedRef: ['control', 'symbol'],
    before: {
      from: '../currencyInputParts.svelte',
      name: 'useCurrencyInputRootOptions',
      authored: true,
    },
    hooks: {
      root: { from: '../currencyInputParts.svelte', name: 'useCurrencyInputRoot' },
      control: { from: '../currencyInputParts.svelte', name: 'useCurrencyInputInput' },
      symbol: { from: '../currencyInputParts.svelte', name: 'useCurrencyInputSymbol' },
    },
    content: {
      root: { from: '../CurrencyInputRootContent.svelte', name: 'CurrencyInputRootContent' },
      symbol: { from: '../CurrencyInputSymbolContent.svelte', name: 'CurrencyInputSymbolContent' },
    },
  },
  editable: {
    sync: true,
    typedRef: ['root', 'input', 'editTrigger', 'submitTrigger', 'cancelTrigger'],
    refTypes: { input: 'HTMLInputElement | HTMLTextAreaElement' },
    skip: ['hiddenInput', 'nameInput', 'status'],
    uid: ['preview', 'input', 'editTrigger', 'submitTrigger', 'cancelTrigger'],
    before: { from: '../editableParts.svelte', name: 'useEditableRootOptions' },
    after: { from: '../EditableStatus.svelte', name: 'EditableStatus' },
    hooks: {
      root: { from: '../editableParts.svelte', name: 'useEditableRoot' },
      preview: { from: '../editableParts.svelte', name: 'useEditablePreview' },
      input: { from: '../editableParts.svelte', name: 'useEditableInput' },
      editTrigger: { from: '../editableParts.svelte', name: 'useEditableTrigger' },
      submitTrigger: { from: '../editableParts.svelte', name: 'useEditableTrigger' },
      cancelTrigger: { from: '../editableParts.svelte', name: 'useEditableTrigger' },
    },
    content: {
      root: { from: '../EditableRootContent.svelte', name: 'EditableRootContent' },
      preview: { from: '../EditablePreviewContent.svelte', name: 'EditablePreviewContent' },
    },
    exports: [
      "export type { EditableRootProps, EditableRootState, EditableRootActions, EditableRootChangeEventReason, EditableRootChangeEventDetails, EditableRootInputValueChangeEventReason, EditableRootInputValueChangeEventDetails } from '../types'",
      "export type { EditableRootEditingChangeEventReason, EditableRootEditingChangeEventDetails, EditableRootLabels, EditablePreviewProps, EditablePreviewState, EditableInputProps, EditableInputState } from '../types'",
      "export type { EditableEditTriggerProps, EditableEditTriggerState, EditableSubmitTriggerProps, EditableSubmitTriggerState, EditableCancelTriggerProps, EditableCancelTriggerState } from '../types'",
    ],
  },
  'overflow-list': {
    supplied: ['key'],
    hooks: {
      root: { from: '../overflowListParts.svelte', name: 'useOverflowListRoot' },
      item: { from: '../overflowListParts.svelte', name: 'useOverflowListItem' },
      indicator: { from: '../overflowListParts.svelte', name: 'useOverflowListIndicator' },
    },
    content: {
      root: { from: '../OverflowListRootContent.svelte', name: 'OverflowListRootContent' },
      indicator: {
        from: '../OverflowListIndicatorContent.svelte',
        name: 'OverflowListIndicatorContent',
      },
    },
    exports: ["export { default as HiddenItems } from '../OverflowListHiddenItems.svelte'"],
  },
  timer: {
    hidden: ['status', 'valueSpoken', 'valueDrawn'],
    before: { from: '../timerParts.svelte', name: 'useTimerRootOptions' },
    hooks: {
      root: { from: '../timerParts.svelte', name: 'useTimerRoot' },
      label: { from: '../timerParts.svelte', name: 'useTimerLabel' },
      value: { from: '../timerParts.svelte', name: 'useTimerValue' },
      segment: { from: '../timerParts.svelte', name: 'useTimerText' },
      segmentLabel: { from: '../timerParts.svelte', name: 'useTimerText' },
      separator: { from: '../timerParts.svelte', name: 'useTimerText' },
      trigger: { from: '../timerParts.svelte', name: 'useTimerTrigger' },
    },
    content: {
      root: { from: '../TimerRootContent.svelte', name: 'TimerRootContent' },
      value: { from: '../TimerValueContent.svelte', name: 'TimerValueContent' },
      segment: { from: '../TimerSegmentContent.svelte', name: 'TimerSegmentContent' },
      segmentLabel: {
        from: '../TimerSegmentLabelContent.svelte',
        name: 'TimerSegmentLabelContent',
      },
      separator: { from: '../TimerSeparatorContent.svelte', name: 'TimerSeparatorContent' },
    },
  },
  stepper: {
    sync: true,
    typedRef: ['list', 'item', 'indicator', 'title', 'description', 'next', 'previous', 'value'],
    skip: ['status'],
    hidden: ['trigger', 'link', 'titleState'],
    supplied: ['key', 'item'],
    uid: ['item', 'link', 'indicator', 'title', 'titleState', 'description', 'separator', 'panel'],
    before: { from: '../stepperParts.svelte', name: 'useStepperRootOptions' },
    after: { from: '../StepperStatus.svelte', name: 'StepperStatus' },
    hooks: {
      root: { from: '../stepperParts.svelte', name: 'useStepperRoot' },
      list: { from: '../stepperParts.svelte', name: 'useStepperList' },
      item: { from: '../stepperParts.svelte', name: 'useStepperItem' },
      trigger: { from: '../stepperParts.svelte', name: 'useStepperTrigger' },
      link: { from: '../stepperParts.svelte', name: 'useStepperTrigger' },
      indicator: { from: '../stepperParts.svelte', name: 'useStepperIndicator' },
      title: { from: '../stepperParts.svelte', name: 'useStepperTitle' },
      titleState: { from: '../stepperParts.svelte', name: 'useStepperKeyed' },
      description: { from: '../stepperParts.svelte', name: 'useStepperDescription' },
      separator: { from: '../stepperParts.svelte', name: 'useStepperSeparator' },
      panel: { from: '../stepperParts.svelte', name: 'useStepperPanel' },
    },
    content: {
      title: { from: '../StepperTitleContent.svelte', name: 'StepperTitleContent' },
      indicator: { from: '../StepperIndicatorContent.svelte', name: 'StepperIndicatorContent' },
      value: { from: '../StepperValueContent.svelte', name: 'StepperValueContent' },
    },
    exports: ["export { default as Trigger } from '../StepperTrigger.svelte'"],
  },
  'focus-trap': {
    typedRef: true,
    hidden: ['beforeGuard', 'afterGuard'],
    content: { root: { from: '../FocusTrapContent.svelte', name: 'FocusTrapContent' } },
  },
  composite: {
    generics: 'Metadata = unknown',
    typedRef: true,
    supplied: ['key', 'guess'],
    hooks: {
      root: { from: '../compositeParts.svelte', name: 'useCompositeRoot' },
      item: { from: '../compositeParts.svelte', name: 'useCompositeItem' },
    },
  },
  splitter: {
    typedRef: true,
    supplied: ['key'],
    before: { from: '../splitterParts.svelte', name: 'useSplitterRootOptions' },
    hooks: {
      root: { from: '../splitterParts.svelte', name: 'useSplitterRoot' },
      panel: { from: '../splitterParts.svelte', name: 'useSplitterPanel' },
      separator: { from: '../splitterParts.svelte', name: 'useSplitterSeparator' },
    },
  },
  'floating-panel': {
    typedRef: ['body', 'dragHandle', 'resizeHandle', 'maximize', 'minimize'],
    skip: ['backdrop', 'viewport'],
    supplied: ['key'],
    hooks: {
      popup: { from: '../floatingPanelParts.svelte', name: 'useFloatingPanelPopup' },
      body: { from: '../floatingPanelParts.svelte', name: 'useFloatingPanelPart' },
      dragHandle: { from: '../floatingPanelParts.svelte', name: 'useFloatingPanelPart' },
      resizeHandle: { from: '../floatingPanelParts.svelte', name: 'useFloatingPanelPart' },
      maximize: { from: '../floatingPanelParts.svelte', name: 'useFloatingPanelToggle' },
      minimize: { from: '../floatingPanelParts.svelte', name: 'useFloatingPanelToggle' },
    },
    exports: [
      "export { FloatingPanelHandle as Handle, createFloatingPanelHandle as createHandle } from '@hamur/ui-dom/floating-panel'",
    ],
  },
  'color-swatch': {
    typedRef: true,
    slotFromRest: ['aria-label', 'aria-labelledby'],
    before: {
      from: '../colorSwatchParts.svelte',
      name: 'useColorSwatchRootOptions',
      authored: true,
    },
  },
  'color-swatch-picker': {
    sync: true,
    typedRoot: true,
    tagged: ['item'],
    before: {
      from: '../colorSwatchPickerParts.svelte',
      name: 'useColorSwatchPickerRootOptions',
      authored: true,
    },
    skip: ['input'],
    after: { from: '../ColorSwatchPickerHiddenInput.svelte', name: 'ColorSwatchPickerHiddenInput' },
    hooks: {
      root: { from: '../colorSwatchPickerParts.svelte', name: 'useColorSwatchPickerRoot' },
      item: { from: '../colorSwatchPickerParts.svelte', name: 'useColorSwatchPickerItem' },
    },
  },
  'angle-slider': {
    sync: true,
    typedRef: ['value'],
    hidden: ['input'],
    hooks: {
      label: { from: '../angleSliderParts.svelte', name: 'useAngleSliderLabel' },
      thumb: { from: '../angleSliderParts.svelte', name: 'useAngleSliderThumb' },
      input: { from: '../angleSliderParts.svelte', name: 'useAngleSliderInput' },
    },
    content: {
      value: { from: '../AngleSliderValueContent.svelte', name: 'AngleSliderValueContent' },
      thumb: { from: '../AngleSliderThumbContent.svelte', name: 'AngleSliderThumbContent' },
    },
    exports: [
      "export type { AngleSliderRootProps, AngleSliderRootState, AngleSliderRootChangeEventDetails, AngleSliderRootChangeEventReason, AngleSliderRootCommitEventDetails, AngleSliderRootCommitEventReason } from '../types'",
      "export type { AngleSliderLabelProps, AngleSliderLabelState, AngleSliderControlProps, AngleSliderControlState, AngleSliderIndicatorProps, AngleSliderIndicatorState } from '../types'",
      "export type { AngleSliderMarkerProps, AngleSliderMarkerState, AngleSliderThumbProps, AngleSliderThumbState, AngleSliderValueProps, AngleSliderValueState } from '../types'",
    ],
  },
  stories: {
    exports: [
      "export type { StoriesRootProps, StoriesRootState, StoriesRootChangeEventReason, StoriesRootChangeEventDetails, StoriesRootPlayingChangeEventReason, StoriesRootPlayingChangeEventDetails, StoriesRootMutedChangeEventReason, StoriesRootMutedChangeEventDetails, StoriesRootItemSeenEventDetails, StoriesRootCompleteEventReason, StoriesRootCompleteEventDetails, StoriesRootStartReachedEventReason, StoriesRootStartReachedEventDetails, StoriesRootActions, StoriesRootLabels } from '../types'",
      "export type { StoriesProgressProps, StoriesProgressState, StoriesProgressSegmentProps, StoriesProgressSegmentState, StoriesAutoplayControlProps, StoriesAutoplayControlState, StoriesMuteButtonProps, StoriesMuteButtonState, StoriesViewportProps, StoriesViewportState, StoriesItemProps, StoriesItemState, StoriesPreviousProps, StoriesPreviousState, StoriesNextProps, StoriesNextState } from '../types'",
    ],
  },
  'image-compare': {
    sync: true,
    hidden: ['input'],
    before: {
      from: '../imageCompareParts.svelte',
      name: 'useImageCompareRootOptions',
      authored: true,
    },
    hooks: {
      root: { from: '../imageCompareParts.svelte', name: 'useImageCompareRoot' },
      handle: { from: '../imageCompareParts.svelte', name: 'useImageCompareHandle' },
      input: { from: '../imageCompareParts.svelte', name: 'useImageCompareInput' },
    },
    content: {
      handle: { from: '../ImageCompareHandleContent.svelte', name: 'ImageCompareHandleContent' },
    },
    exports: [
      "export type { ImageCompareRootProps, ImageCompareRootState, ImageCompareRootChangeEventDetails, ImageCompareRootChangeEventReason, ImageCompareRootCommitEventDetails, ImageCompareRootCommitEventReason } from '../types'",
      "export type { ImageCompareBeforeProps, ImageCompareBeforeState, ImageCompareAfterProps, ImageCompareAfterState, ImageCompareDividerProps, ImageCompareDividerState, ImageCompareHandleProps, ImageCompareHandleState } from '../types'",
    ],
  },
  rating: {
    sync: true,
    typedRef: ['item', 'value', 'clear'],
    before: {
      from: '../ratingParts.svelte',
      name: 'useRatingRootOptions',
      authored: true,
      overrides: ['locale'],
    },
    skip: ['input'],
    after: { from: '../RatingHiddenInput.svelte', name: 'RatingHiddenInput' },
    hooks: {
      root: { from: '../ratingParts.svelte', name: 'useRatingRoot' },
      item: { from: '../ratingParts.svelte', name: 'useRatingItem' },
      clear: { from: '../ratingParts.svelte', name: 'useRatingClear' },
    },
    content: { value: { from: '../RatingValueContent.svelte', name: 'RatingValueContent' } },
  },
  'rating-display': {
    before: {
      from: '../ratingDisplayParts.svelte',
      name: 'useRatingDisplayRootOptions',
      authored: true,
      overrides: ['locale'],
    },
    slotFromRest: ['aria-label', 'aria-labelledby'],
    typedRef: ['item'],
  },
  'textarea-autosize': {
    sync: true,
    typedRef: true,
    before: {
      from: '../textareaAutosizeParts.svelte',
      name: 'useTextareaAutosizeOptions',
      authored: true,
      rest: true,
    },
    hooks: {
      root: { from: '../textareaAutosizeParts.svelte', name: 'useTextareaAutosize' },
    },
  },
  'number-field': {
    sync: true,
    eager: true,
    names: { control: 'Input' },
    skip: ['scrubAreaCursor'],
    hooks: { scrubArea: { from: '../numberFieldParts.svelte', name: 'useNumberFieldScrubArea' } },
    exports: [
      "export { default as ScrubAreaCursor } from '../NumberFieldScrubAreaCursor.svelte'",
      "export type { NumberFieldRootProps, NumberFieldRootState, NumberFieldRootChangeEventDetails, NumberFieldRootChangeEventReason, NumberFieldRootCommitEventDetails, NumberFieldRootCommitEventReason } from '../types'",
      "export type { NumberFieldGroupProps, NumberFieldGroupState, NumberFieldIncrementProps, NumberFieldIncrementState, NumberFieldDecrementProps, NumberFieldDecrementState } from '../types'",
      "export type { NumberFieldInputProps, NumberFieldInputState, NumberFieldScrubAreaProps, NumberFieldScrubAreaState, NumberFieldScrubAreaCursorProps, NumberFieldScrubAreaCursorState } from '../types'",
    ],
  },
  radio: {
    generics: 'Value',
    hooks: { root: { from: '../radioParent.svelte', name: 'useRadioParent' } },
    exports: [
      "export type { RadioRootProps, RadioRootState, RadioIndicatorProps, RadioIndicatorState } from '../types'",
    ],
  },
  tooltip: {
    hooks: { trigger: { from: '../tooltipParts.svelte', name: 'useTooltipProvider' } },
    exports: ["export { default as Provider } from '../provider/TooltipProviderRoot.svelte'"],
  },
  'tooltip-provider': { component: 'TooltipProvider' },
  'truncated-text': {
    hooks: { text: { from: '../truncatedTextParts.svelte', name: 'useTruncatedTextText' } },
    content: {
      text: {
        from: '../TruncatedTextTextContent.svelte',
        name: 'TruncatedTextTextContent',
        props: ['text'],
      },
      popup: { from: '../TruncatedTextPopupContent.svelte', name: 'TruncatedTextPopupContent' },
    },
  },
  drawer: {
    hooks: { swipeArea: { from: '../drawerParts.svelte', name: 'useDrawerSwipeArea' } },
    exports: [
      "export { default as Provider } from '../provider/DrawerProviderRoot.svelte'",
      "export { default as Indent } from '../provider/DrawerProviderIndent.svelte'",
      "export { default as IndentBackground } from '../provider/DrawerProviderIndentBackground.svelte'",
      "export { default as VirtualKeyboardProvider } from '../DrawerVirtualKeyboardProvider.svelte'",
    ],
  },
  'drawer-provider': {
    hooks: {
      indent: { from: '../drawerParts.svelte', name: 'useDrawerIndent' },
      indentBackground: { from: '../drawerParts.svelte', name: 'useDrawerIndent' },
    },
  },
  toast: {
    root: 'Provider',
    typedRef: true,
    names: { toast: 'Root' },
    supplied: ['key', 'nodeId', 'parentId', 'toast'],
    portal: true,
    gated: ['title', 'description', 'action'],
    skip: ['viewport'],
    hidden: ['guard', 'announcer'],
    hooks: {
      root: { from: '../toastParts.svelte', name: 'useToastProvider' },
      portal: { from: '../toastParts.svelte', name: 'useToastPortal' },
      toast: { from: '../toastParts.svelte', name: 'useToastRoot' },
      content: { from: '../toastParts.svelte', name: 'useToastPart' },
      title: { from: '../toastParts.svelte', name: 'useToastTitle' },
      description: { from: '../toastParts.svelte', name: 'useToastDescription' },
      action: { from: '../toastParts.svelte', name: 'useToastAction' },
      close: { from: '../toastParts.svelte', name: 'useToastPart' },
      positioner: { from: '../toastParts.svelte', name: 'useToastPositioner' },
      arrow: { from: '../toastParts.svelte', name: 'useToastArrow' },
    },
    content: {
      title: { from: '../ToastLabelContent.svelte', name: 'ToastLabelContent' },
      description: { from: '../ToastLabelContent.svelte', name: 'ToastLabelContent' },
      action: { from: '../ToastLabelContent.svelte', name: 'ToastLabelContent' },
    },
    exports: ["export { default as Viewport } from '../ToastViewport.svelte'"],
  },
  carousel: {
    rtl: true,
    typedRef: true,
    skip: ['viewport'],
    supplied: ['key'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    hooks: {
      root: { from: '../carouselParts.svelte', name: 'useCarouselRoot' },
      slide: { from: '../carouselParts.svelte', name: 'useCarouselSlide' },
      previous: { from: '../carouselParts.svelte', name: 'useCarouselNamed' },
      next: { from: '../carouselParts.svelte', name: 'useCarouselNamed' },
      autoplayControl: { from: '../carouselParts.svelte', name: 'useCarouselNamed' },
      tabList: { from: '../carouselParts.svelte', name: 'useCarouselLabelled' },
      tab: { from: '../carouselParts.svelte', name: 'useCarouselNamed' },
    },
    content: {
      tabList: { from: '../CarouselTabListContent.svelte', name: 'CarouselTabListContent' },
      value: { from: '../CarouselValueContent.svelte', name: 'CarouselValueContent' },
    },
    exports: ["export { default as Viewport } from '../CarouselViewport.svelte'"],
  },
  marquee: {
    rtl: true,
    typedRef: true,
    skip: ['content'],
    supplied: ['text'],
    before: { from: '../marqueeParts.svelte', name: 'useMarqueeRootOptions' },
    hooks: {
      root: { from: '../marqueeParts.svelte', name: 'useMarqueeRoot' },
      viewport: { from: '../marqueeParts.svelte', name: 'useMarqueePart' },
      playControl: { from: '../marqueeParts.svelte', name: 'useMarqueePlayControl' },
    },
    preface: { from: '../MarqueeStyle.svelte', name: 'MarqueeStyle' },
    exports: ["export { default as Content } from '../MarqueeContent.svelte'"],
  },
  'tag-group': {
    generics: 'Value',
    anyOptions: true,
    typedRef: true,
    skip: ['status'],
    supplied: ['key', 'tag'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    before: { from: '../tagGroupParts.svelte', name: 'useTagGroupRootOptions' },
    after: { from: '../../internals/tag-list/TagListStatus.svelte', name: 'TagListStatus' },
    hooks: {
      root: { from: '../tagGroupParts.svelte', name: 'useTagGroupRoot' },
      tag: { from: '../tagGroupParts.svelte', name: 'useTagGroupTag' },
      tagContent: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagListPart' },
      tagText: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagListPart' },
      tagRemove: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagListRemove' },
    },
    content: {
      tagText: { from: '../../internals/tag-list/TagTextContent.svelte', name: 'TagTextContent' },
    },
    exports: [
      "export type { TagGroupRootProps, TagGroupRootState, TagGroupRootChangeEventReason, TagGroupRootChangeEventDetails, TagGroupRootRemoveEventReason, TagGroupRootRemoveEventDetails, TagGroupRootItemMoveEventReason, TagGroupRootItemMoveEventDetails, TagGroupRootLabels } from '../types'",
      "export type { TagGroupTagProps, TagGroupTagState, TagGroupTagActionDetails, TagGroupTagContentProps, TagGroupTagContentState, TagGroupTagTextProps, TagGroupTagTextState } from '../types'",
      "export type { TagGroupTagRemoveProps, TagGroupTagRemoveState, TagGroupEmptyProps, TagGroupEmptyState } from '../types'",
    ],
  },
  'tags-input': {
    typedRef: true,
    skip: ['input', 'count', 'hiddenInput', 'nameInput', 'status'],
    supplied: ['key', 'tag'],
    before: { from: '../tagsInputParts.svelte', name: 'useTagsInputRootOptions' },
    after: { from: '../../internals/tag-list/TagListStatus.svelte', name: 'TagListStatus' },
    hooks: {
      root: { from: '../tagsInputParts.svelte', name: 'useTagsInputRoot' },
      list: { from: '../tagsInputParts.svelte', name: 'useTagsInputList' },
      tag: { from: '../tagsInputParts.svelte', name: 'useTagsInputTag' },
      tagContent: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagListPart' },
      tagText: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagListPart' },
      tagRemove: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagListRemove' },
      tagEditInput: { from: '../../internals/tag-list/tagParts.svelte', name: 'useTagEditInput' },
    },
    content: {
      root: { from: '../TagsInputRootContent.svelte', name: 'TagsInputRootContent' },
      tagText: { from: '../../internals/tag-list/TagTextContent.svelte', name: 'TagTextContent' },
    },
    exports: [
      "export { default as Input } from '../TagsInputInput.svelte'",
      "export type { TagsInputRootProps, TagsInputRootState, TagsInputRootActions, TagsInputRootChangeEventReason, TagsInputRootChangeEventDetails, TagsInputRootInputValueChangeEventReason, TagsInputRootInputValueChangeEventDetails } from '../types'",
      "export type { TagsInputRootRejectEventReason, TagsInputRootRejectEventDetails, TagsInputRootLabels, TagsInputRootRejection, TagsInputRootValidate, TagsInputListProps, TagsInputListState } from '../types'",
      "export type { TagsInputTagProps, TagsInputTagState, TagsInputTagContentProps, TagsInputTagContentState, TagsInputTagTextProps, TagsInputTagTextState } from '../types'",
      "export type { TagsInputTagRemoveProps, TagsInputTagRemoveState, TagsInputTagEditInputProps, TagsInputTagEditInputState, TagsInputInputProps, TagsInputInputState, TagsInputClearProps, TagsInputClearState } from '../types'",
    ],
  },
  'signature-pad': {
    typedRoot: true,
    typedRef: ['control', 'guide', 'clear', 'undo', 'redo'],
    skip: ['stateText', 'hiddenInput', 'status'],
    before: { from: '../signaturePadParts.svelte', name: 'useSignaturePadRootOptions' },
    after: { from: '../../internals/tag-list/TagListStatus.svelte', name: 'TagListStatus' },
    hooks: {
      root: { from: '../signaturePadParts.svelte', name: 'useSignaturePadRoot' },
      control: { from: '../signaturePadParts.svelte', name: 'useSignaturePadPart' },
      strokes: { from: '../signaturePadParts.svelte', name: 'useSignaturePadPart' },
      guide: { from: '../signaturePadParts.svelte', name: 'useSignaturePadPart' },
      clear: { from: '../signaturePadParts.svelte', name: 'useSignaturePadPart' },
      undo: { from: '../signaturePadParts.svelte', name: 'useSignaturePadPart' },
      redo: { from: '../signaturePadParts.svelte', name: 'useSignaturePadPart' },
    },
    content: {
      root: { from: '../SignaturePadRootContent.svelte', name: 'SignaturePadRootContent' },
      control: { from: '../SignaturePadControlContent.svelte', name: 'SignaturePadControlContent' },
      strokes: { from: '../SignaturePadStrokesContent.svelte', name: 'SignaturePadStrokesContent' },
    },
  },
  'voice-recorder': {
    typedRef: true,
    typedRoot: true,
    refTypes: { waveform: 'SVGElement' },
    hidden: ['timeSpoken', 'timeDrawn'],
    skip: ['input'],
    hooks: {
      root: { from: '../voiceRecorderParts.svelte', name: 'useVoiceRecorderRoot' },
      trigger: { from: '../voiceRecorderParts.svelte', name: 'useVoiceRecorderButton' },
      pause: { from: '../voiceRecorderParts.svelte', name: 'useVoiceRecorderButton' },
      cancel: { from: '../voiceRecorderParts.svelte', name: 'useVoiceRecorderButton' },
    },
    content: {
      root: { from: '../VoiceRecorderRootContent.svelte', name: 'VoiceRecorderRootContent' },
      time: {
        from: '../VoiceRecorderTimeContent.svelte',
        name: 'VoiceRecorderTimeContent',
        props: ['type'],
      },
      waveform: {
        from: '../VoiceRecorderWaveformContent.svelte',
        name: 'VoiceRecorderWaveformContent',
      },
      error: { from: '../VoiceRecorderErrorContent.svelte', name: 'VoiceRecorderErrorContent' },
    },
  },
  'color-picker': {
    typedRef: true,
    before: {
      from: '../colorPickerParts.svelte',
      name: 'useColorPickerRootOptions',
      authored: true,
      rest: true,
    },
    after: { from: '../ColorPickerHiddenInput.svelte', name: 'ColorPickerHiddenInput' },
    hooks: {
      root: { from: '../colorPickerParts.svelte', name: 'useColorPickerRoot' },
      eyeDropper: { from: '../colorPickerParts.svelte', name: 'useColorPickerEyeDropper' },
    },
    content: {
      value: {
        from: '../ColorPickerValueContent.svelte',
        name: 'ColorPickerValueContent',
        props: ['format'],
      },
    },
  },
  'color-picker-area': {
    component: 'ColorPicker',
    root: 'Area',
    names: { root: 'Area', thumb: 'AreaThumb', inputX: 'AreaInputX', inputY: 'AreaInputY' },
    typedRef: true,
    uid: ['thumb'],
    hidden: ['inputX', 'inputY'],
    before: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeOptions' },
    hooks: {
      thumb: { from: '../colorPickerParts.svelte', name: 'useColorPickerAreaThumb' },
      inputX: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeInput' },
      inputY: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeInput' },
    },
    content: {
      thumb: { from: '../ColorPickerAreaThumbContent.svelte', name: 'ColorPickerAreaThumbContent' },
    },
  },
  'color-picker-channel-slider': {
    component: 'ColorPicker',
    root: 'ChannelSlider',
    names: { root: 'ChannelSlider', thumb: 'ChannelSliderThumb', input: 'ChannelSliderInput' },
    typedRef: true,
    uid: ['thumb'],
    hidden: ['input'],
    before: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeOptions' },
    hooks: {
      thumb: { from: '../colorPickerParts.svelte', name: 'useColorPickerSliderThumb' },
      input: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeInput' },
    },
    content: {
      thumb: {
        from: '../ColorPickerChannelSliderThumbContent.svelte',
        name: 'ColorPickerChannelSliderThumbContent',
      },
    },
  },
  'color-picker-wheel': {
    component: 'ColorPicker',
    root: 'Wheel',
    names: { root: 'Wheel', thumb: 'WheelThumb', input: 'WheelInput' },
    typedRef: true,
    uid: ['thumb'],
    hidden: ['input'],
    before: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeOptions' },
    hooks: {
      thumb: { from: '../colorPickerParts.svelte', name: 'useColorPickerWheelThumb' },
      input: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeInput' },
    },
    content: {
      thumb: {
        from: '../ColorPickerWheelThumbContent.svelte',
        name: 'ColorPickerWheelThumbContent',
      },
    },
  },
  'color-picker-input': {
    component: 'ColorPicker',
    root: 'Input',
    names: { root: 'Input' },
    typedRef: true,
    slotNamed: ['named'],
    before: { from: '../colorPickerParts.svelte', name: 'useColorPickerScopeOptions' },
  },
  'date-field': {
    typedRoot: true,
    anyOptions: true,
    typedRef: ['input', 'clear'],
    skip: ['valueText', 'hiddenInput', 'segment'],
    before: {
      from: '../../date-field/segmentFieldParts.svelte',
      name: 'useDateFieldRootOptions',
      rest: true,
    },
    after: { from: '../../date-field/SegmentFieldAfter.svelte', name: 'SegmentFieldAfter' },
    hooks: {
      root: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldRoot' },
      input: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldPart' },
      clear: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldPart' },
    },
    content: {
      input: {
        from: '../../date-field/DateFieldInputContent.svelte',
        name: 'DateFieldInputContent',
      },
    },
    exports: [
      "export { default as Segment } from '../DateFieldSegment.svelte'",
      "export type { DateFieldRootProps, DateFieldRootState, DateFieldRootChangeEventReason, DateFieldRootChangeEventDetails } from '../types'",
      "export type { DateFieldParts, DateFieldInputProps, DateFieldInputState, DateFieldInputData, DateFieldSegmentProps, DateFieldSegmentState, DateFieldClearProps, DateFieldClearState } from '../types'",
    ],
  },
  'time-field': {
    typedRoot: true,
    anyOptions: true,
    skip: ['valueText', 'hiddenInput', 'input', 'segment', 'clear'],
    before: {
      from: '../../date-field/segmentFieldParts.svelte',
      name: 'useTimeFieldRootOptions',
      rest: true,
    },
    after: { from: '../../date-field/SegmentFieldAfter.svelte', name: 'SegmentFieldAfter' },
    hooks: {
      root: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldRoot' },
    },
    exports: [
      "export { Input, Segment, Clear } from '../../date-field/parts/index.parts'",
      "export type { TimeFieldRootProps, TimeFieldRootState, TimeFieldRootChangeEventReason, TimeFieldRootChangeEventDetails } from '../types'",
    ],
  },
  'duration-field': {
    typedRoot: true,
    anyOptions: true,
    skip: ['valueText', 'hiddenInput', 'input', 'segment', 'clear'],
    before: {
      from: '../../date-field/segmentFieldParts.svelte',
      name: 'useDurationFieldRootOptions',
      rest: true,
    },
    after: { from: '../../date-field/SegmentFieldAfter.svelte', name: 'SegmentFieldAfter' },
    hooks: {
      root: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldRoot' },
    },
    exports: [
      "export { Input, Segment, Clear } from '../../date-field/parts/index.parts'",
      "export type { DurationFieldRootProps, DurationFieldRootState, DurationFieldRootChangeEventReason, DurationFieldRootChangeEventDetails } from '../types'",
    ],
  },
  'date-time-field': {
    typedRoot: true,
    anyOptions: true,
    skip: ['valueText', 'hiddenInput', 'input', 'segment', 'clear'],
    before: {
      from: '../../date-field/segmentFieldParts.svelte',
      name: 'useDateTimeFieldRootOptions',
      rest: true,
    },
    after: { from: '../../date-field/SegmentFieldAfter.svelte', name: 'SegmentFieldAfter' },
    hooks: {
      root: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldRoot' },
    },
    exports: [
      "export { Input, Segment, Clear } from '../../date-field/parts/index.parts'",
      "export type { DateTimeFieldRootProps, DateTimeFieldRootState, DateTimeFieldRootChangeEventReason, DateTimeFieldRootChangeEventDetails } from '../types'",
    ],
  },
  'month-field': {
    typedRoot: true,
    anyOptions: true,
    skip: ['valueText', 'hiddenInput', 'input', 'segment', 'clear'],
    before: {
      from: '../../date-field/segmentFieldParts.svelte',
      name: 'useMonthFieldRootOptions',
      authored: true,
      rest: true,
    },
    after: { from: '../../date-field/SegmentFieldAfter.svelte', name: 'SegmentFieldAfter' },
    hooks: {
      root: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldRoot' },
    },
    exports: [
      "export { Input, Segment, Clear } from '../../date-field/parts/index.parts'",
      "export type { MonthFieldRootProps, MonthFieldRootState, MonthFieldRootChangeEventReason, MonthFieldRootChangeEventDetails } from '../types'",
    ],
  },
  'year-field': {
    typedRoot: true,
    anyOptions: true,
    skip: ['valueText', 'hiddenInput', 'input', 'segment', 'clear'],
    before: {
      from: '../../date-field/segmentFieldParts.svelte',
      name: 'useYearFieldRootOptions',
      authored: true,
      rest: true,
    },
    after: { from: '../../date-field/SegmentFieldAfter.svelte', name: 'SegmentFieldAfter' },
    hooks: {
      root: { from: '../../date-field/segmentFieldParts.svelte', name: 'useSegmentFieldRoot' },
    },
    exports: [
      "export { Input, Segment, Clear } from '../../date-field/parts/index.parts'",
      "export type { YearFieldRootProps, YearFieldRootState, YearFieldRootChangeEventReason, YearFieldRootChangeEventDetails } from '../types'",
    ],
  },
  calendar: {
    ...CALENDAR_ROOT,
    typedRef: ['viewTrigger'],
    skip: ['hiddenInput', 'endInput', 'entry', 'status', 'gridHeader', 'gridBody', 'gridRow'],
    hooks: {
      ...CALENDAR_ROOT.hooks,
      prevButton: calendarHook('useCalendarPart'),
      nextButton: calendarHook('useCalendarPart'),
      viewTrigger: calendarHook('useCalendarPart'),
      heading: calendarHook('useCalendarHeading'),
      grid: calendarHook('useCalendarGrid'),
      monthGrid: calendarHook('useCalendarMonthGrid'),
      yearGrid: calendarHook('useCalendarYearGrid'),
      headerCell: calendarHook('useCalendarHeaderCell'),
      cell: calendarHook('useCalendarCell'),
      day: calendarHook('useCalendarDay'),
      month: calendarHook('useCalendarMonth'),
      year: calendarHook('useCalendarYear'),
    },
    content: {
      heading: CALENDAR_LABEL,
      headerCell: CALENDAR_LABEL,
      day: CALENDAR_LABEL,
      month: CALENDAR_LABEL,
      year: CALENDAR_LABEL,
      grid: CALENDAR_GRID_CONTENT,
      monthGrid: CALENDAR_GRID_CONTENT,
      yearGrid: CALENDAR_GRID_CONTENT,
    },
    exports: [
      "export { default as GridHeader } from '../CalendarGridHeader.svelte'",
      "export { default as GridBody } from '../CalendarGridBody.svelte'",
      "export { default as GridRow } from '../CalendarGridRow.svelte'",
      "export { getCalendarMonthOptions as getMonthOptions, getCalendarYearOptions as getYearOptions } from '@hamur/ui-core'",
      calendarTypes('Calendar', [
        ...CALENDAR_ROOT_TYPES,
        ...CALENDAR_PART_TYPES,
        'GridHeaderProps',
        'HeaderCellProps',
        'GridProps',
        'GridState',
        'GridData',
        'DayProps',
        'DayState',
      ]),
    ],
  },
  'range-calendar': calendarRoot('RangeCalendar', CALENDAR_ROOT_TYPES, [
    'PrevButton',
    'NextButton',
    'Heading',
    'ViewTrigger',
    'Grid',
    'MonthGrid',
    'YearGrid',
    'GridHeader',
    'HeaderCell',
    'GridBody',
    'GridRow',
    'Cell',
    'Day',
    'Month',
    'Year',
  ]),
  'month-calendar': calendarRoot(
    'MonthCalendar',
    ['RootProps', 'RootBaseProps', ...CALENDAR_MONTH_ROOT_TYPES, ...CALENDAR_PART_TYPES_OF.month],
    [
      'PrevButton',
      'NextButton',
      'Heading',
      'ViewTrigger',
      'MonthGrid',
      'YearGrid',
      'GridBody',
      'GridRow',
      'Cell',
      'Month',
      'Year',
    ],
  ),
  'month-range-calendar': calendarRoot(
    'MonthRangeCalendar',
    ['RootProps', ...CALENDAR_MONTH_ROOT_TYPES, ...CALENDAR_PART_TYPES_OF.month],
    [
      'PrevButton',
      'NextButton',
      'Heading',
      'ViewTrigger',
      'MonthGrid',
      'YearGrid',
      'GridBody',
      'GridRow',
      'Cell',
      'Month',
      'Year',
    ],
  ),
  'year-calendar': calendarRoot(
    'YearCalendar',
    ['RootProps', 'RootBaseProps', ...CALENDAR_YEAR_ROOT_TYPES, ...CALENDAR_PART_TYPES_OF.year],
    ['PrevButton', 'NextButton', 'Heading', 'YearGrid', 'GridBody', 'GridRow', 'Cell', 'Year'],
  ),
  'year-range-calendar': calendarRoot(
    'YearRangeCalendar',
    ['RootProps', ...CALENDAR_YEAR_ROOT_TYPES, ...CALENDAR_PART_TYPES_OF.year],
    ['PrevButton', 'NextButton', 'Heading', 'YearGrid', 'GridBody', 'GridRow', 'Cell', 'Year'],
  ),
  'date-picker': pickerRoot(PICKER_OWN.filter((slot) => slot !== 'preset')),
  'date-range-picker': pickerRoot(['preset', 'control', 'hiddenInput']),
  'month-picker': pickerRoot(PICKER_OWN),
  'month-range-picker': pickerRoot(PICKER_OWN),
  'year-picker': pickerRoot(PICKER_OWN),
  'year-range-picker': pickerRoot(PICKER_OWN),
  'time-picker': pickerRoot([...PICKER_OWN, ...TIME_PICKER_OWN]),
  'time-range-picker': pickerRoot([...PICKER_OWN, ...TIME_PICKER_OWN]),
  'week-calendar': {
    typedRef: true,
    anyOptions: true,
    skip: ['hiddenInput', 'status', 'gridHeader', 'gridBody', 'gridRow'],
    before: { from: WEEK_CALENDAR_PARTS, name: 'useWeekCalendarRootOptions', rest: true },
    after: { from: '../../week-calendar/WeekCalendarAfter.svelte', name: 'WeekCalendarAfter' },
    hooks: {
      root: weekCalendarHook('useWeekCalendarRoot'),
      heading: weekCalendarHook('useWeekCalendarHeading'),
      grid: weekCalendarHook('useWeekCalendarGrid'),
      headerCell: weekCalendarHook('useWeekCalendarHeaderCell'),
      row: weekCalendarHook('useWeekCalendarRow'),
      weekNumber: weekCalendarHook('useWeekCalendarWeekNumber'),
      cell: weekCalendarHook('useWeekCalendarCell'),
      day: weekCalendarHook('useWeekCalendarDay'),
    },
    content: {
      root: {
        from: '../../week-calendar/WeekCalendarRootContent.svelte',
        name: 'WeekCalendarRootContent',
      },
      heading: CALENDAR_LABEL,
      headerCell: CALENDAR_LABEL,
      weekNumber: CALENDAR_LABEL,
      day: CALENDAR_LABEL,
      grid: {
        from: '../../week-calendar/WeekCalendarGridContent.svelte',
        name: 'WeekCalendarGridContent',
      },
    },
    exports: [
      "export { default as GridHeader } from '../WeekCalendarGridHeader.svelte'",
      "export { default as GridBody } from '../WeekCalendarGridBody.svelte'",
      "export { default as GridRow } from '../WeekCalendarGridRow.svelte'",
      "export { ISO_WEEK_RULE, formatWeekString, getWeekOfDate, getWeekRule, getWeekStart, getWeeksInWeekYear, parseWeekString } from '@hamur/ui-core'",
      "export type { WeekCalendarRootProps, WeekCalendarRootSharedProps, WeekCalendarRootState, WeekCalendarRootChangeEventReason, WeekCalendarRootChangeEventDetails, WeekCalendarRootVisibleMonthChangeEventReason, WeekCalendarRootVisibleMonthChangeEventDetails } from '../types'",
      "export type { WeekCalendarPrevButtonProps, WeekCalendarPrevButtonState, WeekCalendarNextButtonProps, WeekCalendarNextButtonState, WeekCalendarHeadingProps, WeekCalendarGridProps, WeekCalendarGridState, WeekCalendarGridData } from '../types'",
      "export type { WeekCalendarWeekNumberHeaderCellProps, WeekCalendarHeaderCellProps, WeekCalendarRowProps, WeekCalendarRowState, WeekCalendarWeekNumberProps, WeekCalendarWeekNumberState, WeekCalendarCellProps, WeekCalendarCellState, WeekCalendarDayProps, WeekCalendarDayState } from '../types'",
      "export type { CalendarGridHeaderProps as WeekCalendarGridHeaderProps, CalendarGridRowProps as WeekCalendarGridRowProps, CalendarGridBodyProps as WeekCalendarGridBodyProps } from '../../calendar/types'",
      "export type { Week, WeekRule, WeekRuleName, WeekCalendarGridWeek, WeekCalendarLabels } from '@hamur/ui-core'",
    ],
  },
  'week-picker': {
    typedRef: true,
    anyOptions: true,
    anyProps: true,
    skip: ['hiddenInput'],
    before: {
      from: '../../week-picker/weekPickerParts.svelte',
      name: 'useWeekPickerRootOptions',
      rest: true,
    },
    hooks: {
      root: { from: '../../week-picker/weekPickerParts.svelte', name: 'useWeekPickerRoot' },
    },
    content: {
      value: {
        from: '../../week-picker/WeekPickerValueContent.svelte',
        name: 'WeekPickerValueContent',
        props: ['placeholder'],
      },
    },
  },
  'file-upload': {
    typedRef: true,
    skip: ['input', 'status'],
    supplied: ['key'],
    before: {
      from: '../fileUploadParts.svelte',
      name: 'useFileUploadRootOptions',
      authored: true,
    },
    hooks: {
      root: { from: '../fileUploadParts.svelte', name: 'useFileUploadRoot' },
      dropzone: { from: '../fileUploadParts.svelte', name: 'useFileUploadDropzone' },
      trigger: { from: '../fileUploadParts.svelte', name: 'useFileUploadTrigger' },
      list: { from: '../fileUploadParts.svelte', name: 'useFileUploadList' },
      item: { from: '../fileUploadParts.svelte', name: 'useFileUploadItem' },
      itemPreview: { from: '../fileUploadParts.svelte', name: 'useFileUploadItemPreview' },
      itemName: { from: '../fileUploadParts.svelte', name: 'useFileUploadItemPart' },
      itemSize: { from: '../fileUploadParts.svelte', name: 'useFileUploadItemPart' },
      itemError: { from: '../fileUploadParts.svelte', name: 'useFileUploadItemPart' },
      itemRemove: { from: '../fileUploadParts.svelte', name: 'useFileUploadItemRemove' },
      clear: { from: '../fileUploadParts.svelte', name: 'useFileUploadClear' },
    },
    content: {
      root: { from: '../FileUploadRootContent.svelte', name: 'FileUploadRootContent' },
      list: {
        from: '../FileUploadListContent.svelte',
        name: 'FileUploadListContent',
        props: ['rejected'],
      },
      itemName: { from: '../FileUploadItemNameContent.svelte', name: 'FileUploadItemNameContent' },
      itemSize: { from: '../FileUploadItemSizeContent.svelte', name: 'FileUploadItemSizeContent' },
      itemError: {
        from: '../FileUploadItemErrorContent.svelte',
        name: 'FileUploadItemErrorContent',
      },
    },
    exports: [
      "export type { FileUploadRootProps, FileUploadRootState, FileUploadRootChangeEventReason, FileUploadRootChangeEventDetails, FileUploadRootRejectEventReason, FileUploadRootRejectEventDetails } from '../types'",
      "export type { FileUploadRootLabels, FileUploadRootRejection, FileUploadRootValidate, FileUploadDropzoneProps, FileUploadDropzoneState, FileUploadTriggerProps, FileUploadTriggerState } from '../types'",
      "export type { FileUploadListProps, FileUploadListState, FileUploadItemProps, FileUploadItemState, FileUploadItemPreviewProps, FileUploadItemPreviewState } from '../types'",
      "export type { FileUploadItemNameProps, FileUploadItemNameState, FileUploadItemSizeProps, FileUploadItemSizeState, FileUploadItemErrorProps, FileUploadItemErrorState } from '../types'",
      "export type { FileUploadItemRemoveProps, FileUploadItemRemoveState, FileUploadClearProps, FileUploadClearState } from '../types'",
    ],
  },
  'image-cropper': {
    typedRoot: true,
    typedRef: true,
    skip: ['hiddenInput', 'instructions'],
    slotFromRest: ['aria-labelledby'],
    before: {
      from: '../imageCropperParts.svelte',
      name: 'useImageCropperRootOptions',
      authored: true,
    },
    after: { from: '../ImageCropperHiddenInput.svelte', name: 'ImageCropperHiddenInput' },
    hooks: { root: { from: '../imageCropperParts.svelte', name: 'useImageCropperRoot' } },
    content: {
      area: { from: '../ImageCropperAreaContent.svelte', name: 'ImageCropperAreaContent' },
    },
    exports: [
      "export type { ImageCropperRootProps, ImageCropperRootState, ImageCropperRootLabels, ImageCropperRootActions, ImageCropperRootChangeEventReason, ImageCropperRootChangeEventDetails, ImageCropperRootCommitEventDetails } from '../types'",
      "export type { ImageCropperRootZoomChangeEventDetails, ImageCropperRootRotationChangeEventDetails, ImageCropperRootFlipChangeEventDetails, ImageCropperViewportProps, ImageCropperViewportState } from '../types'",
      "export type { ImageCropperImageProps, ImageCropperImageState, ImageCropperAreaProps, ImageCropperAreaState, ImageCropperHandleProps, ImageCropperHandleState } from '../types'",
      "export type { ImageCropperGridProps, ImageCropperGridState, ImageCropperStatusProps, ImageCropperStatusState } from '../types'",
    ],
  },
  'sortable-list': {
    generics: 'Item',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['instructions', 'status'],
    before: { from: '../sortableListParts.svelte', name: 'useSortableListRootOptions' },
    hooks: {
      root: { from: '../sortableListParts.svelte', name: 'useSortableListRoot' },
      item: { from: '../sortableListParts.svelte', name: 'useSortableListItem' },
      handle: { from: '../sortableListParts.svelte', name: 'useSortableListItemPart' },
      moveButton: { from: '../sortableListParts.svelte', name: 'useSortableListItemPart' },
    },
    content: {
      root: { from: '../SortableListRootContent.svelte', name: 'SortableListRootContent' },
      list: { from: '../SortableListListContent.svelte', name: 'SortableListListContent' },
    },
    exports: [
      "export type { SortableListRootProps, SortableListRootState, SortableListRootActions, SortableListRootLabels, SortableListRootChangeEventReason, SortableListRootChangeEventCustomProperties, SortableListRootChangeEventDetails } from '../types'",
      "export type { SortableListListProps, SortableListListState, SortableListItemProps, SortableListItemState, SortableListHandleProps, SortableListHandleState, SortableListMoveButtonProps, SortableListMoveButtonState } from '../types'",
    ],
  },
  'emoji-picker': {
    typedRef: true,
    typedRoot: true,
    anyOptions: true,
    skip: ['status', 'list', 'group', 'groupLabel', 'row', 'item'],
    before: {
      from: '../emojiPickerParts.svelte',
      name: 'useEmojiPickerRootOptions',
      authored: true,
    },
    after: { from: '../../internals/tag-list/TagListStatus.svelte', name: 'TagListStatus' },
    hooks: {
      root: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerRoot' },
      search: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerNamed' },
      searchClear: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerNamed' },
      categories: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerNamed' },
      category: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerKeyedNamed' },
      skinTone: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerNamed' },
      skinToneItem: { from: '../emojiPickerParts.svelte', name: 'useEmojiPickerKeyedNamed' },
    },
    exports: [
      "export { default as List } from '../EmojiPickerList.svelte'",
      "export { default as Group } from '../EmojiPickerGroup.svelte'",
      "export { default as GroupLabel } from '../EmojiPickerGroupLabel.svelte'",
      "export { default as Row } from '../EmojiPickerRow.svelte'",
      "export { default as Item } from '../EmojiPickerItem.svelte'",
      "export type { EmojiPickerRootProps, EmojiPickerRootState, EmojiPickerListProps, EmojiPickerGroupProps, EmojiPickerGroupLabelProps, EmojiPickerRowProps, EmojiPickerItemProps } from '../types'",
    ],
  },
  'grid-list': {
    generics: 'Value',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['status'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    before: { from: '../gridListParts.svelte', name: 'useGridListRootOptions' },
    after: { from: '../../internals/tag-list/TagListStatus.svelte', name: 'TagListStatus' },
    hooks: {
      root: { from: '../gridListParts.svelte', name: 'useGridListRoot' },
      item: { from: '../gridListParts.svelte', name: 'useGridListItem' },
      itemContent: { from: '../gridListParts.svelte', name: 'useGridListItemPart' },
      itemText: { from: '../gridListParts.svelte', name: 'useGridListItemPart' },
      itemDescription: { from: '../gridListParts.svelte', name: 'useGridListItemPart' },
      itemIndicator: { from: '../gridListParts.svelte', name: 'useGridListItemIndicator' },
      itemHandle: { from: '../gridListParts.svelte', name: 'useGridListItemPart' },
      group: { from: '../gridListParts.svelte', name: 'useGridListGroup' },
      groupLabel: { from: '../gridListParts.svelte', name: 'useGridListGroupLabel' },
    },
    exports: [
      "export type { GridListRootProps, GridListRootState, GridListRootActions, GridListRootChangeEventReason, GridListRootChangeEventDetails, GridListRootItemMoveEventReason, GridListRootItemMoveEventDetails, GridListRootHighlightEventDetails } from '../types'",
      "export type { GridListItemProps, GridListItemState, GridListItemActionDetails, GridListItemContentProps, GridListItemContentState, GridListItemTextProps, GridListItemTextState } from '../types'",
      "export type { GridListItemDescriptionProps, GridListItemDescriptionState, GridListItemIndicatorProps, GridListItemIndicatorState, GridListItemHandleProps, GridListItemHandleState } from '../types'",
      "export type { GridListGroupProps, GridListGroupState, GridListGroupLabelProps, GridListGroupLabelState, GridListEmptyProps, GridListEmptyState } from '../types'",
    ],
  },
  tree: {
    generics: 'Value',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['status'],
    before: { from: '../treeParts.svelte', name: 'useTreeRootOptions' },
    after: { from: '../TreeRootAfter.svelte', name: 'TreeRootAfter' },
    hooks: {
      root: { from: '../treeParts.svelte', name: 'useTreeRoot' },
      item: { from: '../treeParts.svelte', name: 'useTreeItem' },
      itemContent: { from: '../treeParts.svelte', name: 'useTreeItemPart' },
      itemText: { from: '../treeParts.svelte', name: 'useTreeItemPart' },
      itemToggle: { from: '../treeParts.svelte', name: 'useTreeItemPart' },
      itemIndicator: { from: '../treeParts.svelte', name: 'useTreeItemIndicator' },
    },
    exports: [
      "export { default as Group } from '../TreeGroup.svelte'",
      "export type { TreeRootProps, TreeRootState, TreeRootActions, TreeRootChangeEventReason, TreeRootChangeEventDetails, TreeRootExpandedChangeEventReason, TreeRootExpandedChangeEventDetails } from '../types'",
      "export type { TreeRootItemMoveEventReason, TreeRootItemMoveEventDetails, TreeRootHighlightEventDetails, TreeItemProps, TreeItemState, TreeItemContentProps, TreeItemContentState } from '../types'",
      "export type { TreeItemToggleProps, TreeItemToggleState, TreeItemIndicatorProps, TreeItemIndicatorState, TreeItemTextProps, TreeItemTextState } from '../types'",
      "export type { TreeGroupProps, TreeGroupState, TreeEmptyProps, TreeEmptyState } from '../types'",
    ],
  },
  'data-table': {
    generics: 'Value',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['status'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    before: { from: '../dataTableParts.svelte', name: 'useDataTableRootOptions' },
    after: { from: '../DataTableStatus.svelte', name: 'DataTableStatus' },
    hooks: {
      root: { from: '../dataTableParts.svelte', name: 'useDataTableRoot' },
      caption: { from: '../dataTableParts.svelte', name: 'useDataTableKeyed' },
      header: { from: '../dataTableParts.svelte', name: 'useDataTableHeader' },
      body: { from: '../dataTableParts.svelte', name: 'useDataTableBody' },
      footer: { from: '../dataTableParts.svelte', name: 'useDataTableFooter' },
      row: { from: '../dataTableParts.svelte', name: 'useDataTableRow' },
      columnHeader: { from: '../dataTableParts.svelte', name: 'useDataTableColumnHeader' },
      rowHeader: { from: '../dataTableParts.svelte', name: 'useDataTableRowHeader' },
      cell: { from: '../dataTableParts.svelte', name: 'useDataTableCell' },
      sortTrigger: { from: '../dataTableParts.svelte', name: 'useDataTableSortTrigger' },
      sortIndicator: { from: '../dataTableParts.svelte', name: 'useDataTableSortIndicator' },
      rowCheckbox: { from: '../dataTableParts.svelte', name: 'useDataTableRowCheckbox' },
      selectAllCheckbox: {
        from: '../dataTableParts.svelte',
        name: 'useDataTableSelectAllCheckbox',
      },
      checkboxIndicator: {
        from: '../dataTableParts.svelte',
        name: 'useDataTableCheckboxIndicator',
      },
      empty: { from: '../dataTableParts.svelte', name: 'useDataTableEmpty' },
    },
    exports: [
      "export type { DataTableRootProps, DataTableRootState, DataTableRootChangeEventReason, DataTableRootChangeEventDetails, DataTableRootSortChangeEventReason, DataTableRootSortChangeEventDetails } from '../types'",
      "export type { DataTableRootHighlightEventDetails, DataTableCaptionProps, DataTableCaptionState, DataTableHeaderProps, DataTableHeaderState, DataTableBodyProps, DataTableBodyState } from '../types'",
      "export type { DataTableFooterProps, DataTableFooterState, DataTableRowProps, DataTableRowState, DataTableRowActionDetails, DataTableColumnHeaderProps, DataTableColumnHeaderState } from '../types'",
      "export type { DataTableRowHeaderProps, DataTableRowHeaderState, DataTableCellProps, DataTableCellState, DataTableSortTriggerProps, DataTableSortTriggerState } from '../types'",
      "export type { DataTableSortIndicatorProps, DataTableSortIndicatorState, DataTableCheckboxState, DataTableRowCheckboxProps, DataTableRowCheckboxState } from '../types'",
      "export type { DataTableSelectAllCheckboxProps, DataTableSelectAllCheckboxState, DataTableCheckboxIndicatorProps, DataTableCheckboxIndicatorState, DataTableEmptyProps, DataTableEmptyState } from '../types'",
    ],
  },
  treegrid: {
    generics: 'Item',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['status'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    before: { from: '../treegridParts.svelte', name: 'useTreegridRootOptions' },
    after: { from: '../TreegridStatus.svelte', name: 'TreegridStatus' },
    hooks: {
      root: { from: '../treegridParts.svelte', name: 'useTreegridRoot' },
      caption: { from: '../treegridParts.svelte', name: 'useTreegridKeyed' },
      header: { from: '../treegridParts.svelte', name: 'useTreegridHeader' },
      body: { from: '../treegridParts.svelte', name: 'useTreegridBody' },
      footer: { from: '../treegridParts.svelte', name: 'useTreegridFooter' },
      row: { from: '../treegridParts.svelte', name: 'useTreegridRow' },
      columnHeader: { from: '../treegridParts.svelte', name: 'useTreegridColumnHeader' },
      rowHeader: { from: '../treegridParts.svelte', name: 'useTreegridRowHeader' },
      cell: { from: '../treegridParts.svelte', name: 'useTreegridCell' },
      rowToggle: { from: '../treegridParts.svelte', name: 'useTreegridRowToggle' },
      sortTrigger: { from: '../treegridParts.svelte', name: 'useTreegridSortTrigger' },
      sortIndicator: { from: '../treegridParts.svelte', name: 'useTreegridSortIndicator' },
      rowCheckbox: { from: '../treegridParts.svelte', name: 'useTreegridRowCheckbox' },
      selectAllCheckbox: {
        from: '../treegridParts.svelte',
        name: 'useTreegridSelectAllCheckbox',
      },
      checkboxIndicator: {
        from: '../treegridParts.svelte',
        name: 'useTreegridCheckboxIndicator',
      },
      empty: { from: '../treegridParts.svelte', name: 'useTreegridEmpty' },
    },
    content: {
      body: { from: '../TreegridBodyContent.svelte', name: 'TreegridBodyContent' },
    },
    exports: [
      "export type { TreegridRootProps, TreegridRootState, TreegridRootChangeEventReason, TreegridRootChangeEventDetails, TreegridRootExpandedChangeEventReason, TreegridRootExpandedChangeEventDetails } from '../types'",
      "export type { TreegridRootSortChangeEventReason, TreegridRootSortChangeEventDetails, TreegridRootHighlightEventDetails, TreegridCaptionProps, TreegridCaptionState, TreegridHeaderProps, TreegridHeaderState } from '../types'",
      "export type { TreegridBodyProps, TreegridBodyState, TreegridFooterProps, TreegridFooterState, TreegridRowProps, TreegridRowState, TreegridRowActionDetails } from '../types'",
      "export type { TreegridColumnHeaderProps, TreegridColumnHeaderState, TreegridRowHeaderProps, TreegridRowHeaderState, TreegridCellProps, TreegridCellState } from '../types'",
      "export type { TreegridRowToggleProps, TreegridRowToggleState, TreegridSortTriggerProps, TreegridSortTriggerState, TreegridSortIndicatorProps, TreegridSortIndicatorState } from '../types'",
      "export type { TreegridCheckboxState, TreegridRowCheckboxProps, TreegridRowCheckboxState, TreegridSelectAllCheckboxProps, TreegridSelectAllCheckboxState } from '../types'",
      "export type { TreegridCheckboxIndicatorProps, TreegridCheckboxIndicatorState, TreegridEmptyProps, TreegridEmptyState } from '../types'",
    ],
  },
  'transfer-list': {
    generics: 'Item',
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['status'],
    uid: ['source', 'target'],
    before: {
      from: '../transferListParts.svelte',
      name: 'useTransferListRootOptions',
      authored: true,
    },
    hooks: {
      root: { from: '../transferListParts.svelte', name: 'useTransferListRoot' },
      source: { from: '../transferListParts.svelte', name: 'useTransferListSource' },
      target: { from: '../transferListParts.svelte', name: 'useTransferListTarget' },
      label: { from: '../transferListParts.svelte', name: 'useTransferListLabel' },
      filter: { from: '../transferListParts.svelte', name: 'useTransferListFilter' },
      empty: { from: '../transferListParts.svelte', name: 'useTransferListEmpty' },
      action: { from: '../transferListParts.svelte', name: 'useTransferListAction' },
    },
    content: {
      root: { from: '../TransferListRootContent.svelte', name: 'TransferListRootContent' },
    },
    exports: [
      "export { default as List } from '../TransferListList.svelte'",
      "export { default as Item } from '../TransferListItem.svelte'",
      "export { default as ItemText } from '../TransferListItemText.svelte'",
      "export { default as ItemIndicator } from '../TransferListItemIndicator.svelte'",
      "export type { TransferListRootProps, TransferListRootState, TransferListRootActions, TransferListRootLabels, TransferListRootChangeEventReason } from '../types'",
      "export type { TransferListRootChangeEventCustomProperties, TransferListRootChangeEventDetails, TransferListSourceProps, TransferListSourceState, TransferListTargetProps, TransferListTargetState } from '../types'",
      "export type { TransferListLabelProps, TransferListLabelState, TransferListFilterProps, TransferListFilterState, TransferListFilterChangeEventReason, TransferListFilterChangeEventDetails } from '../types'",
      "export type { TransferListListProps, TransferListListState, TransferListListChangeEventDetails, TransferListItemProps, TransferListItemState, TransferListItemTextProps, TransferListItemTextState } from '../types'",
      "export type { TransferListItemIndicatorProps, TransferListItemIndicatorState, TransferListEmptyProps, TransferListEmptyState, TransferListActionProps, TransferListActionState } from '../types'",
    ],
  },
  tour: {
    typedRef: [
      'trigger',
      'backdrop',
      'spotlight',
      'positioner',
      'popup',
      'arrow',
      'progress',
      'previous',
      'next',
      'skip',
      'close',
    ],
    args: true,
    hooks: {
      root: { from: '../tourParts.svelte', name: 'useTourRoot' },
    },
    content: {
      progress: { from: '../TourProgressText.svelte', name: 'TourProgressText' },
      previous: { from: '../TourPreviousText.svelte', name: 'TourPreviousText' },
      next: { from: '../TourNextText.svelte', name: 'TourNextText' },
      skip: { from: '../TourSkipText.svelte', name: 'TourSkipText' },
      close: { from: '../TourCloseText.svelte', name: 'TourCloseText' },
    },
    exports: [
      "export { TourHandle as Handle, createTourHandle as createHandle } from '@hamur/ui-dom/tour-primitive'",
      "export type { TourRootProps, TourRootActions, TourChildRenderArgs, TourTriggerProps, TourTriggerState, TourPortalProps, TourBackdropProps, TourBackdropState, TourSpotlightProps, TourSpotlightState } from '../types'",
      "export type { TourPositionerProps, TourPositionerState, TourPopupProps, TourPopupState, TourArrowProps, TourArrowState, TourTitleProps, TourDescriptionProps, TourProgressProps, TourProgressState } from '../types'",
      "export type { TourPreviousProps, TourPreviousState, TourNextProps, TourNextState, TourSkipProps, TourCloseProps, TourChangeEventDetails, TourStepChangeEventDetails } from '../types'",
      "export type { TourStep, TourTarget, TourStepInitialFocus, TourLabels, TourMissingTarget, TourSpotlightRadius } from '../types'",
    ],
  },
  spotlight: {
    // The Popup renders its children inside the command instance's Root (`SpotlightCommand`); the
    // parts below the Popup are the Combobox's (one family) and the two Spotlight adds.
    content: { popup: { from: '../SpotlightCommand.svelte', name: 'SpotlightCommand' } },
    guard: { from: '../spotlightParts.svelte', name: 'useSpotlightRoot' },
    exports: [
      "export { default as Input } from '../SpotlightInput.svelte'",
      "export { default as List } from '../SpotlightList.svelte'",
      "export { default as Group } from '../SpotlightGroup.svelte'",
      "export { default as GroupLabel } from '../SpotlightGroupLabel.svelte'",
      "export { default as Collection } from '../SpotlightCollection.svelte'",
      "export { default as Item } from '../SpotlightItem.svelte'",
      "export { default as Separator } from '../../combobox/ComboboxSeparator.svelte'",
      "export { default as Empty } from '../SpotlightEmpty.svelte'",
      "export { default as Status } from '../SpotlightStatus.svelte'",
    ],
  },
  'media-player': {
    typedRef: true,
    typedRoot: true,
    refTypes: { media: 'HTMLMediaElement' },
    hidden: ['timeSpoken', 'timeDrawn', 'status'],
    slotFromRest: ['aria-label', 'aria-labelledby'],
    before: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerRootOptions' },
    hooks: {
      root: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerRoot' },
      media: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerMedia' },
      controls: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerControls' },
      playButton: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerPlayButton' },
      seekButton: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerSeekButton' },
      muteButton: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerMuteButton' },
      captionsButton: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerCaptionsButton' },
      pictureInPictureButton: {
        from: '../mediaPlayerParts.svelte',
        name: 'useMediaPlayerPictureInPictureButton',
      },
      fullscreenButton: {
        from: '../mediaPlayerParts.svelte',
        name: 'useMediaPlayerFullscreenButton',
      },
      seekBuffered: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerSeekBuffered' },
      time: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerTime' },
      error: { from: '../mediaPlayerParts.svelte', name: 'useMediaPlayerError' },
    },
    content: {
      root: { from: '../MediaPlayerRootContent.svelte', name: 'MediaPlayerRootContent' },
      time: {
        from: '../MediaPlayerTimeContent.svelte',
        name: 'MediaPlayerTimeContent',
        props: ['type'],
      },
      error: { from: '../MediaPlayerErrorContent.svelte', name: 'MediaPlayerErrorContent' },
    },
    exports: [
      "export { default as Seek } from '../MediaPlayerSeek.svelte'",
      "export { default as SeekControl } from '../../slider/parts/SliderControl.svelte'",
      "export { default as SeekTrack } from '../../slider/parts/SliderTrack.svelte'",
      "export { default as SeekIndicator } from '../../slider/parts/SliderIndicator.svelte'",
      "export { default as SeekThumb } from '../MediaPlayerSeekThumb.svelte'",
      "export { default as Volume } from '../MediaPlayerVolume.svelte'",
      "export { default as VolumeControl } from '../../slider/parts/SliderControl.svelte'",
      "export { default as VolumeTrack } from '../../slider/parts/SliderTrack.svelte'",
      "export { default as VolumeIndicator } from '../../slider/parts/SliderIndicator.svelte'",
      "export { default as VolumeThumb } from '../MediaPlayerVolumeThumb.svelte'",
    ],
  },
  'tree-select': {
    generics: 'Value',
    anyOptions: true,
    typedRef: true,
    skip: ['tree', 'treeStatus', 'item', 'itemContent', 'itemText', 'itemToggle', 'itemIndicator'],
    before: { from: '../treeSelectParts.svelte', name: 'useTreeSelectRootOptions', rest: true },
    hooks: {
      root: { from: '../treeSelectParts.svelte', name: 'useTreeSelectRoot' },
      clear: { from: '../treeSelectParts.svelte', name: 'useTreeSelectClear' },
    },
    content: {
      value: {
        from: '../TreeSelectValueContent.svelte',
        name: 'TreeSelectValueContent',
        props: ['placeholder'],
      },
      icon: { from: '../TreeSelectIconContent.svelte', name: 'TreeSelectIconContent' },
    },
  },
  cascader: {
    generics: 'Value',
    anyOptions: true,
    typedRef: true,
    skip: ['columns', 'columnsStatus', 'status'],
    uid: ['label', 'value'],
    before: { from: '../cascaderParts.svelte', name: 'useCascaderRootOptions', rest: true },
    hooks: {
      root: { from: '../cascaderParts.svelte', name: 'useCascaderRoot' },
      label: { from: '../cascaderParts.svelte', name: 'useCascaderLabel' },
      value: { from: '../cascaderParts.svelte', name: 'useCascaderValue' },
      clear: { from: '../cascaderParts.svelte', name: 'useCascaderClear' },
      input: { from: '../cascaderParts.svelte', name: 'useCascaderInput' },
      column: { from: '../cascaderParts.svelte', name: 'useCascaderColumn' },
      item: { from: '../cascaderParts.svelte', name: 'useCascaderItem' },
      itemText: { from: '../cascaderParts.svelte', name: 'useCascaderItemPart' },
      itemIndicator: { from: '../cascaderParts.svelte', name: 'useCascaderItemPart' },
      itemIcon: { from: '../cascaderParts.svelte', name: 'useCascaderItemPart' },
    },
    content: {
      value: {
        from: '../CascaderValueContent.svelte',
        name: 'CascaderValueContent',
        props: ['placeholder'],
      },
      icon: { from: '../CascaderIconContent.svelte', name: 'CascaderIconContent' },
      column: {
        from: '../CascaderColumnContent.svelte',
        name: 'CascaderColumnContent',
        props: ['column'],
      },
      itemText: { from: '../CascaderItemTextContent.svelte', name: 'CascaderItemTextContent' },
      itemIcon: { from: '../CascaderItemIconContent.svelte', name: 'CascaderItemIconContent' },
    },
  },
  scheduler: {
    anyOptions: true,
    typedRef: true,
    skip: ['status', 'grid', 'agenda'],
    uid: ['heading'],
    before: { from: '../schedulerParts.svelte', name: 'useSchedulerRootOptions', rest: true },
    hooks: {
      root: schedulerHook('useSchedulerRoot'),
      heading: schedulerHook('useSchedulerHeading'),
      prevButton: schedulerHook('useSchedulerPrevButton'),
      nextButton: schedulerHook('useSchedulerNextButton'),
      todayButton: schedulerHook('useSchedulerTodayButton'),
      gridHeader: schedulerHook('useSchedulerGridHeader'),
      gridBody: schedulerHook('useSchedulerGridBody'),
      gridRow: schedulerHook('useSchedulerGridRow'),
      headerCell: schedulerHook('useSchedulerHeaderCell'),
      rowHeader: schedulerHook('useSchedulerRowHeader'),
      slot: schedulerHook('useSchedulerSlot'),
      event: schedulerHook('useSchedulerEvent'),
      moveHandle: schedulerHook('useSchedulerMoveHandle'),
      resizeHandle: schedulerHook('useSchedulerResizeHandle'),
      placeholder: schedulerHook('useSchedulerPlaceholder'),
      nowIndicator: schedulerHook('useSchedulerNowIndicator'),
      moreButton: schedulerHook('useSchedulerMoreButton'),
      agendaDay: schedulerHook('useSchedulerAgendaDay'),
      agendaHeading: schedulerHook('useSchedulerAgendaHeading'),
      empty: schedulerHook('useSchedulerEmpty'),
    },
    content: {
      root: { from: '../SchedulerRootContent.svelte', name: 'SchedulerRootContent' },
      heading: { from: '../SchedulerHeadingContent.svelte', name: 'SchedulerHeadingContent' },
      headerCell: {
        from: '../SchedulerHeaderCellContent.svelte',
        name: 'SchedulerHeaderCellContent',
        props: ['date', 'weekday'],
      },
      rowHeader: {
        from: '../SchedulerRowHeaderContent.svelte',
        name: 'SchedulerRowHeaderContent',
        props: ['time'],
      },
      agendaHeading: {
        from: '../SchedulerAgendaHeadingContent.svelte',
        name: 'SchedulerAgendaHeadingContent',
      },
    },
  },
  'json-tree-view': {
    anyOptions: true,
    typedRef: true,
    typedRoot: true,
    skip: ['status', 'descriptions'],
    supplied: ['key', 'row'],
    hidden: ['empty'],
    gated: ['item'],
    before: {
      from: '../jsonTreeViewParts.svelte',
      name: 'useJsonTreeViewRootOptions',
      rest: true,
    },
    after: { from: '../JsonTreeViewRootAfter.svelte', name: 'JsonTreeViewRootAfter' },
    hooks: {
      root: { from: '../jsonTreeViewParts.svelte', name: 'useJsonTreeViewRoot' },
      item: { from: '../jsonTreeViewParts.svelte', name: 'useJsonTreeViewItem' },
      itemContent: { from: '../../tree/treeParts.svelte', name: 'useTreeItemPart' },
      itemToggle: { from: '../../tree/treeParts.svelte', name: 'useTreeItemPart' },
      key: { from: '../../tree/treeParts.svelte', name: 'useTreeItemPart' },
      value: { from: '../../tree/treeParts.svelte', name: 'useTreeItemPart' },
      count: { from: '../../tree/treeParts.svelte', name: 'useTreeItemPart' },
    },
    content: {
      root: { from: '../JsonTreeViewRootContent.svelte', name: 'JsonTreeViewRootContent' },
      item: { from: '../JsonTreeViewChildren.svelte', name: 'JsonTreeViewChildren' },
      key: { from: '../JsonTreeViewKeyContent.svelte', name: 'JsonTreeViewKeyContent' },
      value: { from: '../JsonTreeViewValueContent.svelte', name: 'JsonTreeViewValueContent' },
      count: { from: '../JsonTreeViewCountContent.svelte', name: 'JsonTreeViewCountContent' },
    },
    exports: [
      "export { default as Group } from '../JsonTreeViewGroup.svelte'",
      "export type { JsonTreeViewRootProps, JsonTreeViewRootState, JsonTreeViewRootLabels, JsonTreeViewExpandedChangeEventDetails } from '../types'",
      "export type { JsonTreeViewItemProps, JsonTreeViewItemState, JsonTreeViewKeyProps, JsonTreeViewKeyState, JsonTreeViewValueProps, JsonTreeViewValueState } from '../types'",
      "export type { JsonTreeViewCountProps, JsonTreeViewCountState, JsonTreeViewGroupProps, JsonTreeViewGroupState } from '../types'",
      "export type { JsonTreeViewItemContentProps, JsonTreeViewItemContentState, JsonTreeViewItemToggleProps, JsonTreeViewItemToggleState } from '../types'",
    ],
  },
  'infinite-scroll': {
    typedRef: ['trigger'],
    skip: ['status'],
    hooks: {
      root: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollRoot' },
      article: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollArticle' },
      sentinel: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollSentinel' },
      trigger: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollSidePart' },
      loading: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollSidePart' },
      error: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollSidePart' },
      end: { from: '../infiniteScrollParts.svelte', name: 'useInfiniteScrollSidePart' },
    },
    content: {
      root: { from: '../InfiniteScrollRootContent.svelte', name: 'InfiniteScrollRootContent' },
    },
    exports: [
      "export type { InfiniteScrollRootProps, InfiniteScrollRootState, InfiniteScrollRootActions, InfiniteScrollRootLabels, InfiniteScrollRootLoadEventDetails, InfiniteScrollRootLoadEventReason } from '../types'",
      "export type { InfiniteScrollFeedProps, InfiniteScrollFeedState, InfiniteScrollArticleProps, InfiniteScrollArticleState, InfiniteScrollSentinelProps, InfiniteScrollSentinelState } from '../types'",
      "export type { InfiniteScrollTriggerProps, InfiniteScrollTriggerState, InfiniteScrollLoadingProps, InfiniteScrollLoadingState, InfiniteScrollErrorProps, InfiniteScrollErrorState, InfiniteScrollEndProps, InfiniteScrollEndState } from '../types'",
    ],
  },
  virtualizer: {
    generics: 'Item',
    anyOptions: true,
    bindLast: true,
    skip: ['spacer', 'window', 'row', 'group', 'trailing', 'padding'],
    tagged: ['root'],
    before: { from: '../virtualizerParts.svelte', name: 'useVirtualizerRootOptions' },
    preface: { from: '../VirtualizerPaddingBefore.svelte', name: 'VirtualizerPaddingBefore' },
    after: { from: '../VirtualizerPaddingAfter.svelte', name: 'VirtualizerPaddingAfter' },
    hooks: { root: { from: '../virtualizerParts.svelte', name: 'useVirtualizerRoot' } },
    content: {
      root: {
        from: '../VirtualizerRootContent.svelte',
        name: 'VirtualizerRootContent',
        props: ['groupHeader', 'trailing'],
      },
    },
    methods: {
      scrollToIndex: {
        api: 'controller.actions.scrollToIndex',
        params: "index: number, scroll?: import('@hamur/ui-core').VirtualizerScrollToIndexOptions",
        args: 'index, scroll',
        returns: 'void',
      },
      getItemMetrics: {
        api: 'controller.actions.getItemMetrics',
        params: 'index: number',
        args: 'index',
        returns: "import('@hamur/ui-core').VirtualizerItemMetrics | null",
      },
      getIndexAtOffset: {
        api: 'controller.actions.getIndexAtOffset',
        params: 'offset: number',
        args: 'offset',
        returns: 'number | null',
      },
      remeasure: {
        api: 'controller.actions.remeasure',
        params: '',
        args: '',
        returns: 'void',
      },
      getSnapshot: {
        api: 'controller.actions.getSnapshot',
        params: '',
        args: '',
        returns: "import('@hamur/ui-core').VirtualizerSnapshot",
      },
    },
  },
  'alert-dialog': {
    skip: ['portal', 'popup', 'backdrop', 'viewport', 'title', 'description', 'close'],
    exports: [
      "export { Portal, Popup, Backdrop, Viewport, Title, Description, Close } from '../../dialog/parts/index.parts'",
    ],
  },
}

const optionalNumberTransform = {
  from: '../../internals/defaultInputs',
  name: 'optionalNumber',
  input: 'unknown',
  type: 'number | undefined',
  initial: 'undefined',
}

const paginationTransform = (name: string, type: string, initial?: string) => ({
  from: '../paginationParts',
  name,
  input: 'unknown',
  type,
  ...(initial ? { initial } : {}),
})

/** First, Previous, Next and Last: a control that stays focusable while disabled unless told otherwise. */
const paginationEdge = (hook: string) => ({
  hooks: { from: '../paginationParts', name: hook },
  transforms: {
    nativeButton: paginationTransform('toNativeButton', 'boolean'),
    focusableWhenDisabled: paginationTransform('toFocusableWhenDisabled', 'boolean'),
  },
})

/** The tag parts Tag Group and Tags Input share (`internals/tagParts.ts`). */
const TAG_PARTS = '../../internals/tagParts'
const trueBoolean = {
  from: TAG_PARTS,
  name: 'toTrueBoolean',
  input: 'unknown',
  type: 'boolean',
}
const TREE_OPTIONAL_BOOLEAN = {
  from: '../treeParts',
  name: 'toOptionalBoolean',
  input: 'unknown',
  type: 'boolean | undefined',
  initial: 'undefined',
}
const JSON_CONTEXT = (key: string) => ({
  from: '../jsonTreeViewParts',
  name: 'fromContext',
  owner: true,
  arg: `'${key}'`,
})
const TAG_PROVIDER = [{ from: TAG_PARTS, name: 'provideTagPart' }]
/** A button's own name, which the template binds under the attribute's name (`[aria-label]`). */
const ARIA_NAME_INPUTS = {
  ariaLabel: { type: 'string | undefined', initial: 'undefined', alias: 'aria-label' },
  ariaLabelledBy: { type: 'string | undefined', initial: 'undefined', alias: 'aria-labelledby' },
}

const OPTIONAL_NUMBER = {
  from: '../colorPickerParts',
  name: 'toOptionalNumber',
  input: 'unknown',
  type: 'number | undefined',
} as const
const ARIA_VALUE_TEXT = {
  type: "((channel: import('@hamur/ui-core').ColorChannel, color: import('@hamur/ui-core').WorkingColor) => string) | undefined",
  initial: 'undefined',
  doc: 'Replaces the value text: `channel` is the channel, `color` the working color.',
} as const
/** The hooks of FileUpload's parts (`file-upload/fileUploadParts.ts`). */
const FILE_UPLOAD_PARTS = '../fileUploadParts'
const fileUploadHook = (name: string) => ({ from: FILE_UPLOAD_PARTS, name })
const imageCropperNumber = (name: string, type = 'number', initial?: string) => ({
  from: '../imageCropperParts',
  name,
  input: 'unknown',
  type,
  ...(initial ? { initial } : {}),
})
const infiniteScrollNumber = (name: string) => ({
  from: '../infiniteScrollParts',
  name,
  input: 'unknown',
  type: 'number',
})
const virtualizerNumber = (name: string) => ({
  from: '../virtualizerParts',
  name,
  input: 'unknown',
  type: 'number',
})
const mentionInputHook = (name: string) => ({ from: '../mentionInputParts', name })
const tokenFieldHook = (name: string) => ({ from: '../tokenFieldParts', name })
const phoneInputHook = (name: string) => ({ from: '../phoneInputParts', name })
const defaultTrueBoolean = {
  from: '../../internals/defaultInputs',
  name: 'toTrueBoolean',
  input: 'unknown',
  type: 'boolean',
}

/** The hooks of the segment fields' parts (`date-field/segmentFieldParts.ts`), shared by the five fields. */
const SEGMENT_FIELD_PARTS = '../../date-field/segmentFieldParts'
/** DateField's own parts import them from inside their package entry point, the others from DateField's. */
const SEGMENT_FIELD_OWN = '../segmentFieldParts'
const segmentHook = (name: string, from = SEGMENT_FIELD_PARTS) => ({ from, name })
const coreType = (name: string) => `import('@hamur/ui-core').${name}`
const segmentTransform = (from: string, name: string, type: string, input = 'unknown') => ({
  from,
  name,
  input,
  type,
})
/** The selectors of the parts the pickers' controls give the same Input, Segment and Clear. */
const PICKER_SELECTORS = {
  input: [
    'hamurDatePickerInput',
    'hamurMonthPickerInput',
    'hamurYearPickerInput',
    'hamurTimePickerInput',
  ],
  segment: [
    'hamurDatePickerSegment',
    'hamurDateRangePickerSegment',
    'hamurMonthPickerSegment',
    'hamurMonthRangePickerSegment',
    'hamurYearPickerSegment',
    'hamurYearRangePickerSegment',
    'hamurTimePickerSegment',
    'hamurTimeRangePickerSegment',
  ],
  clear: [
    'hamurDatePickerClear',
    'hamurMonthPickerClear',
    'hamurYearPickerClear',
    'hamurTimePickerClear',
  ],
}

/** The options every segment field's Root has, declared once on `SegmentFieldRootBase`. */
const SEGMENT_FIELD_SHARED = [
  'locale',
  'forceLeadingZeros',
  'placeholderValue',
  'today',
  'timeZone',
  'autoAdvance',
  'segmentRole',
  'labels',
  'disabled',
  'readOnly',
  'required',
  'invalid',
  'name',
  'form',
  'onIncompleteChange',
]

/**
 * The Root of one of the segment fields: the kind's own options on the Root, the shared ones on
 * `SegmentFieldRootBase`, which DateField's parts declare and the other fields' Roots extend.
 */
function segmentFieldRoot(
  hook: string,
  from: string,
  kind: {
    value: string
    limit: string
    predicate?: { name: string; arg: string }
    step?: boolean
    time?: boolean
    autoComplete?: boolean
  },
) {
  const declares = from === SEGMENT_FIELD_OWN
  const transforms: Record<string, ReturnType<typeof segmentTransform>> = declares
    ? {
        forceLeadingZeros: segmentTransform(from, 'toOptionalBoolean', 'boolean | undefined'),
        locale: segmentTransform(from, 'toLocale', 'string', 'string | undefined'),
        autoAdvance: segmentTransform(from, 'toAutoAdvance', 'boolean'),
        segmentRole: segmentTransform(
          from,
          'toSegmentRole',
          coreType('DateFieldSegmentRole'),
          `${coreType('DateFieldSegmentRole')} | undefined`,
        ),
      }
    : {}
  if (kind.step) transforms.step = segmentTransform(from, 'toOptionalNumber', 'number | undefined')
  if (kind.time) transforms.hourCycle = segmentTransform(from, 'toHourCycle', '12 | 24 | undefined')
  if (kind.autoComplete) {
    transforms.autoComplete = segmentTransform(
      from,
      'toAutoComplete',
      "'off' | 'bday' | 'cc-exp'",
      "'off' | 'bday' | 'cc-exp' | undefined",
    )
  }
  return {
    hooks: segmentHook(hook, from),
    ...(!declares && { extends: segmentHook('SegmentFieldRootBase', '../../date-field/parts') }),
    providers: [{ ...segmentHook('provideSegmentFieldRoot', from), spread: 'PRIMITIVE' }],
    types: {
      value: `${kind.value === 'string' ? 'string' : coreType(kind.value)} | null`,
      defaultValue: `${kind.value === 'string' ? 'string' : coreType(kind.value)} | null`,
      min: kind.limit,
      max: kind.limit,
      ...(declares && { today: coreType('DateString') }),
    },
    transforms,
    shared: {
      options: SEGMENT_FIELD_SHARED,
      ...(declares && {
        declare: 'SegmentFieldRootBase',
        inputs: {
          ...ID_INPUT,
          inputRef: {
            type: 'RefInput<HTMLInputElement>',
            initial: 'undefined',
            doc: 'Receives the hidden input element.',
          },
          isFocusInside: {
            type: '((element: Element | null) => boolean) | undefined',
            initial: 'undefined',
            doc: "Whether an element focus moves to still counts as inside the field, so leaving for it neither touches nor validates the field (a picker's popup).",
          },
        },
      }),
    },
    inputs: {
      ariaLabelledBy: {
        type: 'string | undefined',
        initial: 'undefined',
        alias: 'aria-labelledby',
      },
      ...(kind.predicate && {
        [kind.predicate.name]: {
          type: `((value: ${coreType(kind.predicate.arg)}) => boolean) | undefined`,
          initial: 'undefined',
          doc: `Whether a ${kind.predicate.arg === 'DateString' ? 'date' : kind.predicate.arg === 'MonthString' ? 'month' : 'year'} cannot be chosen. A value for which it returns \`true\` is invalid.`,
        },
      }),
    },
  }
}

const SEGMENT_FIELD_LIMIT = `${coreType('DateString')} | ${coreType('MonthString')} | ${coreType('YearString')}`
const SEGMENT_FIELD_SKIPPED = {
  input: { skip: true },
  segment: { skip: true },
  clear: { skip: true },
  valueText: { skip: true },
  hiddenInput: { skip: true },
}

/** The hooks of the calendars' parts (`calendar/calendarParts.ts`), shared by the six calendars. */
const NG_CALENDAR_PARTS = '../../calendar/calendarParts'
/** Calendar's own parts import them from inside their package entry point, the others from Calendar's. */
const CALENDAR_OWN = '../calendarParts'
const ngCalendarHook = (name: string, from = CALENDAR_OWN) => ({ from, name })
const CALENDAR_FAMILIES = [
  'Calendar',
  'RangeCalendar',
  'MonthCalendar',
  'MonthRangeCalendar',
  'YearCalendar',
  'YearRangeCalendar',
]
/** The selectors a part has beside `hamurCalendar<Part>`: its namespaces' (`hamurRangeCalendar<Part>`, ...). */
const calendarFamilies = (part: string, count = CALENDAR_FAMILIES.length) =>
  CALENDAR_FAMILIES.slice(1, count).map((family) => `hamur${family}${part}`)

/** The options every calendar Root has, declared once on `CalendarRootBase`. */
const CALENDAR_SHARED = [
  'value',
  'disabled',
  'readOnly',
  'required',
  'name',
  'form',
  'locale',
  'timeZone',
  'disallowEmptySelection',
  'maxSelected',
  'labels',
  'onHighlightChange',
]
/** The options of the calendars' primitive that are inputs or outputs of some Root. */
const CALENDAR_OPTIONS = [
  ...CALENDAR_SHARED,
  'view',
  'multiple',
  'min',
  'max',
  'isDateUnavailable',
  'isDateDisabled',
  'isMonthUnavailable',
  'isMonthDisabled',
  'isYearUnavailable',
  'isYearDisabled',
  'firstDayOfWeek',
  'visibleMonth',
  'defaultVisibleMonth',
  'onVisibleMonthChange',
  'visibleMonths',
  'pageBehavior',
  'fixedWeeks',
  'today',
  'highlightedDate',
  'highlightedMonth',
  'highlightedYear',
  'views',
  'columns',
  'yearsPerPage',
  'visibleYear',
  'defaultVisibleYear',
  'onVisibleYearChange',
  'visibleYears',
]
/** What each unit's Roots add to the shared options. */
const CALENDAR_UNIT_OPTIONS: Record<'day' | 'month' | 'year', string[]> = {
  day: [
    'view',
    'min',
    'max',
    'isDateUnavailable',
    'isDateDisabled',
    'firstDayOfWeek',
    'visibleMonth',
    'defaultVisibleMonth',
    'onVisibleMonthChange',
    'visibleMonths',
    'pageBehavior',
    'fixedWeeks',
    'today',
    'highlightedDate',
    'views',
    'columns',
    'yearsPerPage',
  ],
  month: [
    'view',
    'min',
    'max',
    'isMonthUnavailable',
    'isMonthDisabled',
    'visibleYear',
    'defaultVisibleYear',
    'onVisibleYearChange',
    'visibleYears',
    'pageBehavior',
    'today',
    'highlightedMonth',
    'views',
    'columns',
    'yearsPerPage',
  ],
  year: [
    'min',
    'max',
    'isYearUnavailable',
    'isYearDisabled',
    'visibleYear',
    'defaultVisibleYear',
    'onVisibleYearChange',
    'today',
    'highlightedYear',
    'columns',
    'yearsPerPage',
  ],
}

/**
 * The Root of one of the six calendars: the unit's options on the Root, the shared ones on
 * `CalendarRootBase`, which Calendar's parts declare and the other Roots extend. A Root has the
 * inputs and outputs it had before the primitive: the options of another unit are left out.
 */
function angularCalendarRoot(
  hook: string,
  unit: 'day' | 'month' | 'year',
  multiple: boolean,
  declares = false,
) {
  const from = declares ? CALENDAR_OWN : NG_CALENDAR_PARTS
  const own = [...CALENDAR_UNIT_OPTIONS[unit], ...(multiple ? ['multiple'] : [])]
  const date = coreType('DateString')
  const month = coreType('MonthString')
  const year = coreType('YearString')
  const limit = unit === 'day' ? date : `${date} | ${month} | ${year}`
  const today = unit === 'day' ? date : unit === 'month' ? `${date} | ${month}` : limit
  return {
    hooks: ngCalendarHook(hook, from),
    ...(!declares && { extends: ngCalendarHook('CalendarRootBase', '../../calendar/parts') }),
    providers: [{ ...ngCalendarHook('provideCalendarRoot', from), spread: 'PRIMITIVE' }],
    skipOptions: CALENDAR_OPTIONS.filter(
      (key) => !CALENDAR_SHARED.includes(key) && !own.includes(key),
    ),
    payloads: { view: 'value' },
    inputs: calendarPredicates(unit),
    types: {
      value: 'any',
      defaultValue: 'any',
      onHighlightChange: 'any',
      min: limit,
      max: limit,
      today,
      ...(unit === 'month' && {
        view: "'month' | 'year'",
        defaultView: "'month' | 'year'",
        views: "readonly ('month' | 'year')[]",
      }),
      visibleMonth: `${month} | ${date} | null`,
      defaultVisibleMonth: `${month} | ${date}`,
      visibleYear: `${year} | null`,
      defaultVisibleYear: year,
      highlightedDate: `${date} | null`,
      highlightedMonth: `${month} | null`,
      highlightedYear: `${year} | null`,
    },
    shared: {
      options: CALENDAR_SHARED,
      ...(declares && {
        declare: 'CalendarRootBase',
        inputs: {
          ...ID_INPUT,
          inputRef: {
            type: 'RefInput<HTMLInputElement>',
            initial: 'undefined',
            doc: 'Receives the hidden input element.',
          },
        },
      }),
    },
  }
}

/** The predicates a unit's Roots take as inputs (callbacks of the primitive, which are not outputs here). */
function calendarPredicates(unit: 'day' | 'month' | 'year') {
  const type = unit === 'day' ? 'DateString' : unit === 'month' ? 'MonthString' : 'YearString'
  const name = unit === 'day' ? 'Date' : unit === 'month' ? 'Month' : 'Year'
  const word = unit === 'day' ? 'date' : unit
  const arg = coreType(type)
  return {
    [`is${name}Unavailable`]: {
      type: `((${word}: ${arg}, anchor: ${arg} | null) => boolean) | undefined`,
      initial: 'undefined',
      doc: `Whether a ${word} can be focused but not chosen. In a range calendar, \`anchor\` is the start of the range that waits for its end (\`null\` when there is none).`,
    },
    [`is${name}Disabled`]: {
      type: `((${word}: ${arg}) => boolean) | undefined`,
      initial: 'undefined',
      doc: `Whether a ${word} is disabled: navigation skips it and it cannot be chosen.`,
    },
  }
}

const CALENDAR_RENDERED = {
  hiddenInput: { skip: true },
  endInput: { skip: true },
  entry: { skip: true },
  status: { skip: true },
}
const CALENDAR_SKIPPED = {
  prevButton: { skip: true },
  nextButton: { skip: true },
  heading: { skip: true },
  viewTrigger: { skip: true },
  grid: { skip: true },
  monthGrid: { skip: true },
  yearGrid: { skip: true },
  gridHeader: { skip: true },
  headerCell: { skip: true },
  gridBody: { skip: true },
  gridRow: { skip: true },
  cell: { skip: true },
  day: { skip: true },
  month: { skip: true },
  year: { skip: true },
  ...CALENDAR_RENDERED,
}

/** The members of a grid part that read its data: the old directives' signals. */
const calendarGridField = (name: string, key: string) => ({
  from: CALENDAR_OWN,
  name,
  owner: true,
  arg: `'${key}'`,
})

/** The hooks of the six pickers (`date-picker/pickerParts.ts`). */
const NG_PICKER_PARTS = '../../date-picker/pickerParts'
const NG_PICKER_OWN = '../pickerParts'
const ngPickerHook = (name: string, from = NG_PICKER_PARTS) => ({ from, name })
const PICKER_ROOT_BASE = { from: '../../date-picker/PickerRoot', name: 'PickerRootBase' }
const PICKER_PREDICATES = [
  'isDateUnavailable',
  'isDateDisabled',
  'isMonthUnavailable',
  'isMonthDisabled',
  'isYearUnavailable',
  'isYearDisabled',
]
/** The options of the picker primitive that are inputs or outputs of some Root. */
const PICKER_OPTIONS = [
  'value',
  'view',
  'closeOnSelect',
  'min',
  'max',
  ...PICKER_PREDICATES,
  'locale',
  'firstDayOfWeek',
  'visibleMonth',
  'onVisibleMonthChange',
  'visibleMonths',
  'pageBehavior',
  'fixedWeeks',
  'today',
  'timeZone',
  'labels',
  'forceLeadingZeros',
  'placeholderValue',
  'autoAdvance',
  'segmentRole',
  'autoComplete',
  'onIncompleteChange',
  'disabled',
  'readOnly',
  'required',
  'invalid',
  'name',
  'form',
  'views',
  'columns',
  'yearsPerPage',
  'visibleYear',
  'defaultVisibleYear',
  'onVisibleYearChange',
  'visibleYears',
  'step',
  'isTimeUnavailable',
  'hourCycle',
  'granularity',
  'now',
  'overnight',
]
const PICKER_SHARED = [
  'value',
  'closeOnSelect',
  'locale',
  'timeZone',
  'labels',
  'forceLeadingZeros',
  'placeholderValue',
  'autoAdvance',
  'segmentRole',
  'onIncompleteChange',
  'disabled',
  'readOnly',
  'required',
  'invalid',
  'name',
  'form',
]
const PICKER_UNIT_OPTIONS: Record<'day' | 'month' | 'year' | 'time', string[]> = {
  day: [
    'view',
    'min',
    'max',
    'isDateUnavailable',
    'isDateDisabled',
    'firstDayOfWeek',
    'visibleMonth',
    'onVisibleMonthChange',
    'visibleMonths',
    'pageBehavior',
    'fixedWeeks',
    'today',
    'views',
    'columns',
    'yearsPerPage',
  ],
  month: [
    'view',
    'min',
    'max',
    'isMonthUnavailable',
    'isMonthDisabled',
    'visibleYear',
    'defaultVisibleYear',
    'onVisibleYearChange',
    'visibleYears',
    'pageBehavior',
    'today',
    'views',
    'columns',
    'yearsPerPage',
  ],
  year: [
    'min',
    'max',
    'isYearUnavailable',
    'isYearDisabled',
    'visibleYear',
    'defaultVisibleYear',
    'onVisibleYearChange',
    'today',
    'columns',
    'yearsPerPage',
  ],
  time: ['min', 'max', 'step', 'isTimeUnavailable', 'hourCycle', 'granularity', 'now', 'overnight'],
}

/** The Root of one of the six pickers: no element; the Popover's root and the primitive's options. */
function angularPickerRoot(
  hook: string,
  unit: 'day' | 'month' | 'year' | 'time',
  rootClass: string,
  single: boolean,
  inEntry = false,
) {
  // DatePicker's own parts import its files from inside their entry point, the others' from DatePicker's.
  const from = inEntry ? NG_PICKER_OWN : NG_PICKER_PARTS
  const own = [...PICKER_UNIT_OPTIONS[unit], ...(single ? ['autoComplete'] : [])]
  if (unit === 'time') return angularTimePickerRoot(hook, rootClass, own)
  const date = coreType('DateString')
  const month = coreType('MonthString')
  const year = coreType('YearString')
  const limit = unit === 'day' ? date : `${date} | ${month} | ${year}`
  const today = unit === 'day' ? date : `${date} | ${month}`
  const autoComplete = unit === 'day' ? "'off' | 'bday'" : coreType('DateFieldAutoComplete')
  return {
    hooks: ngPickerHook(hook, from),
    extends: inEntry ? { ...PICKER_ROOT_BASE, from: '../PickerRoot' } : PICKER_ROOT_BASE,
    providers: [
      { from: '../../internals/pickerPopover', name: 'providePopoverRoot' },
      { ...ngPickerHook('providePickerRoot', from), spread: 'PRIMITIVE' },
    ],
    exportAs: `hamur${rootClass}`,
    skipOptions: [
      ...PICKER_OPTIONS.filter((key) => !PICKER_SHARED.includes(key) && !own.includes(key)),
      ...(unit === 'year' ? ['defaultView'] : []),
    ],
    payloads: { view: 'value' },
    inputs: {
      ...calendarPredicates(unit),
      inputRef: {
        type: 'RefInput<HTMLInputElement>',
        initial: 'undefined',
        doc: 'Receives the hidden input of the field (of the start input of a range).',
      },
    },
    types: {
      value: 'any',
      defaultValue: 'any',
      min: limit,
      max: limit,
      today,
      ...(unit === 'month' && {
        view: "'month' | 'year'",
        defaultView: "'month' | 'year'",
        views: "readonly ('month' | 'year')[]",
      }),
      visibleMonth: `${month} | ${date} | null`,
      visibleYear: `${year} | null`,
      defaultVisibleYear: year,
      autoComplete,
    },
  }
}

/** The Root of TimePicker or TimeRangePicker: the pickers' Root, with a time's options and no calendar. */
function angularTimePickerRoot(hook: string, rootClass: string, own: string[]) {
  const time = coreType('TimeString')
  return {
    hooks: ngPickerHook(hook),
    extends: PICKER_ROOT_BASE,
    providers: [
      { from: '../../internals/pickerPopover', name: 'providePopoverRoot' },
      { ...ngPickerHook('providePickerRoot'), spread: 'PRIMITIVE' },
    ],
    exportAs: `hamur${rootClass}`,
    skipOptions: PICKER_OPTIONS.filter(
      (key) => (!PICKER_SHARED.includes(key) || key === 'timeZone') && !own.includes(key),
    ),
    inputs: {
      isTimeUnavailable: {
        type: `((time: ${time}) => boolean) | undefined`,
        initial: 'undefined',
        doc: 'Whether a time cannot be chosen: its option is unavailable and a typed one is invalid.',
      },
      inputRef: {
        type: 'RefInput<HTMLInputElement>',
        initial: 'undefined',
        doc: 'Receives the hidden input of the field (of the start input of a range).',
      },
    },
    types: {
      value: 'any',
      defaultValue: 'any',
      min: time,
      max: time,
      now: time,
    },
  }
}

const PICKER_SKIP_RANGE = {
  hiddenInput: { skip: true },
  control: { skip: true },
  separator: { skip: true },
  clear: { skip: true },
}
const PICKER_RENDERED = { ...PICKER_SKIP_RANGE, preset: { skip: true } }
const TIME_PICKER_RENDERED = {
  list: { skip: true },
  option: { skip: true },
  columns: { skip: true },
  column: { skip: true },
  columnLabel: { skip: true },
}
const ngTimePickerHook = (name: string) => ({ from: '../timePickerParts', name })
const TIME_PICKER_PARTS = {
  list: { hooks: ngTimePickerHook('injectTimePickerPart') },
  option: {
    hooks: ngTimePickerHook('injectTimePickerOption'),
    inputs: {
      option: {
        type: "import('@hamur/ui-dom/time-picker-primitive').TimePickerOptionView | undefined",
        initial: 'undefined',
        doc: 'The option to render, from the options template of the List or a Column.',
      },
    },
  },
  columns: { hooks: ngTimePickerHook('injectTimePickerPart') },
  column: { hooks: ngTimePickerHook('injectTimePickerPart') },
  columnLabel: { hooks: ngTimePickerHook('injectTimePickerPart') },
}
const pickerFamilies = (part: string, names: string[]) => names.map((name) => `hamur${name}${part}`)

/** The hooks of the week calendar and the week picker (`week-calendar/weekCalendarParts.ts`, `week-picker/weekPickerParts.ts`). */
const ngWeekHook = (name: string) => ({ from: '../weekCalendarParts', name })
const ngWeekPickerHook = (name: string) => ({ from: '../weekPickerParts', name })
const weekGridField = (key: string) => ({
  from: '../weekCalendarParts',
  name: 'injectWeekCalendarGridField',
  owner: true,
  arg: `'${key}'`,
})
const WEEK_INPUT_REF = {
  type: 'RefInput<HTMLInputElement>',
  initial: 'undefined',
  doc: 'Receives the hidden input element.',
}
const WEEK_SHARED = [
  'value',
  'min',
  'max',
  'name',
  'form',
  'disabled',
  'readOnly',
  'required',
  'locale',
  'weekRule',
  'firstDayOfWeek',
  'minimalDays',
  'visibleMonth',
  'onVisibleMonthChange',
  'fixedWeeks',
  'today',
  'timeZone',
  'highlightedWeek',
  'onHighlightChange',
  'disallowEmptySelection',
  'labels',
]
const WEEK_PREDICATES = {
  isWeekDisabled: {
    type: `((week: ${coreType('Week')}) => boolean) | undefined`,
    initial: 'undefined',
    doc: 'Whether a week is disabled: navigation skips it and it cannot be chosen.',
  },
  isWeekUnavailable: {
    type: `((week: ${coreType('Week')}) => boolean) | undefined`,
    initial: 'undefined',
    doc: 'Whether a week can be focused but not chosen.',
  },
}

const ngHeatmapHook = (name: string) => ({ from: '../calendarHeatmapParts', name })
const ngAvailabilityHook = (name: string) => ({ from: '../availabilityGridParts', name })
const TOUR_PARTS = '../tourParts'
const MEDIA_PLAYER_PARTS = '../mediaPlayerParts'
const VOICE_RECORDER_PARTS = '../voiceRecorderParts'
const voiceRecorderButton = (name: string) => ({
  hooks: { from: VOICE_RECORDER_PARTS, name },
  inputs: ARIA_NAME_INPUTS,
  transforms: { nativeButton: defaultTrueBoolean, focusableWhenDisabled: defaultTrueBoolean },
})
const SPOTLIGHT_PARTS = '../spotlightParts'
const SPOTLIGHT_COMBOBOX = '../../combobox/comboboxParts'
const mediaPlayerNumber = (name: string) => ({
  from: MEDIA_PLAYER_PARTS,
  name,
  input: 'unknown',
  type: 'number',
})
/** A Media Player button: the hook names it, passes its text and warns when its element is not a button. */
const mediaPlayerButton = (name: string) => ({
  hooks: { from: MEDIA_PLAYER_PARTS, name },
  inputs: ARIA_NAME_INPUTS,
  transforms: { nativeButton: defaultTrueBoolean, focusableWhenDisabled: defaultTrueBoolean },
})

/** Angular names a component shipped before the generator, by component and slot (a public API stays). */
const ANGULAR_NAMES: Record<
  string,
  Record<
    string,
    {
      class?: string
      generics?: string
      selector?: string
      exportAs?: string
      autoFocus?: boolean
      hooks?: { from: string; name: string }
      state?: string
      slot?: { from: string; name: string }
      members?: Record<string, string>
      host?: Record<string, string>
      injected?: Record<
        string,
        { from: string; name: string; owner?: boolean; arg?: string; doc?: string }
      >
      getters?: Record<string, { from: string; name: string; type: string }>
      types?: Record<string, string>
      inputs?: Record<
        string,
        {
          type: string
          initial: string
          doc?: string
          required?: boolean
          alias?: string
          transform?: { from: string; name: string; input: string }
        }
      >
      transforms?: Record<
        string,
        { from: string; name: string; input: string; type: string; initial?: string }
      >
      afterContent?: { from: string; name: string }
      linked?: Record<string, string>
      skip?: boolean
      own?: string[]
      alsoSelectedBy?: string[]
      providers?: { from: string; name: string }[]
      payloads?: Record<string, string>
      unbound?: string[]
      written?: string[]
      skipOptions?: string[]
      outputs?: Record<string, string>
      extends?: { from: string; name: string }
      shared?: {
        options: string[]
        inputs?: Record<string, { type: string; initial: string; doc?: string }>
        declare?: string
      }
    }
  >
> = {
  'payment-card': {
    brand: { hooks: { from: '../paymentCardParts', name: 'injectPaymentCardBrand' } },
  },
  'payment-card-number': {
    root: {
      class: 'PaymentCardNumber',
      selector: 'input[hamurPaymentCardNumber]',
      exportAs: 'hamurPaymentCardNumber',
      hooks: { from: '../paymentCardParts', name: 'injectPaymentCardNumber' },
      host: { '[attr.value]': "part.attr('value')" },
      payloads: { onValueComplete: 'value' },
    },
  },
  'payment-card-expiry': {
    root: {
      class: 'PaymentCardExpiry',
      selector: 'input[hamurPaymentCardExpiry]',
      exportAs: 'hamurPaymentCardExpiry',
      hooks: { from: '../paymentCardParts', name: 'injectPaymentCardExpiry' },
      host: { '[attr.value]': "part.attr('value')" },
      payloads: { onValueComplete: 'value' },
    },
  },
  'payment-card-cvc': {
    root: {
      class: 'PaymentCardCvc',
      selector: 'input[hamurPaymentCardCvc]',
      exportAs: 'hamurPaymentCardCvc',
      hooks: { from: '../paymentCardParts', name: 'injectPaymentCardCvc' },
      host: { '[attr.value]': "part.attr('value')" },
      payloads: { onValueComplete: 'value' },
    },
  },
  tooltip: {
    trigger: {
      hooks: { from: '../tooltipParts', name: 'injectTooltipTrigger' },
      transforms: {
        delay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        closeDelay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  'truncated-text': {
    root: {
      types: {
        onTruncatedChange: "import('../types').TruncatedTextTruncatedChangeEvent",
      },
    },
    text: {
      hooks: { from: '../truncatedTextParts', name: 'injectTruncatedTextText' },
      afterContent: { from: '../truncatedTextParts', name: 'readTruncatedTextContent' },
    },
    popup: {
      hooks: { from: '../truncatedTextParts', name: 'injectTruncatedTextPopup' },
      afterContent: { from: '../truncatedTextParts', name: 'readTruncatedTextContent' },
    },
  },
  'tooltip-provider': {
    root: {
      class: 'TooltipProvider',
      selector: 'hamurTooltipProvider',
      exportAs: 'hamurTooltipProvider',
      hooks: { from: '../tooltipParts', name: 'injectTooltipProvider' },
      injected: {
        ɵdefaultInputs: {
          from: '../tooltipParts',
          name: 'injectTooltipProviderDefaults',
          owner: true,
        },
      },
      transforms: {
        delay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        closeDelay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  citation: {
    root: {
      hooks: { from: '../citationParts', name: 'injectCitationRoot' },
      types: { onNavigate: "{ value: import('@hamur/ui-core').CitationNavigateDetails }" },
    },
    trigger: {
      hooks: { from: '../citationParts', name: 'injectCitationTrigger' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      transforms: {
        delay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        closeDelay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    noteRef: {
      hooks: { from: '../citationParts', name: 'injectCitationNoteRef' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    title: { hooks: { from: '../citationParts', name: 'injectCitationTitle' } },
    previous: { hooks: { from: '../citationParts', name: 'injectCitationPager' } },
    next: { hooks: { from: '../citationParts', name: 'injectCitationPager' } },
    listLink: { hooks: { from: '../citationParts', name: 'injectCitationListLink' } },
    listItem: {
      hooks: { from: '../citationParts', name: 'injectCitationListItem' },
      providers: [{ from: '../citationParts', name: 'CITATION_SOURCE_PROVIDER' }],
    },
    backLink: { hooks: { from: '../citationParts', name: 'injectCitationBackLink' } },
  },
  'preview-card': {
    trigger: {
      transforms: {
        delay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        closeDelay: {
          from: '../../internals/defaultInputs',
          name: 'optionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  dialog: {
    trigger: {
      alsoSelectedBy: ['hamurAlertDialogTrigger'],
      exportAs: 'hamurDialogTrigger, hamurAlertDialogTrigger',
    },
    portal: {
      alsoSelectedBy: ['hamurAlertDialogPortal'],
      exportAs: 'hamurDialogPortal, hamurAlertDialogPortal',
    },
    popup: {
      alsoSelectedBy: ['hamurAlertDialogPopup'],
      exportAs: 'hamurDialogPopup, hamurAlertDialogPopup',
    },
    backdrop: {
      alsoSelectedBy: ['hamurAlertDialogBackdrop'],
      exportAs: 'hamurDialogBackdrop, hamurAlertDialogBackdrop',
    },
    viewport: {
      alsoSelectedBy: ['hamurAlertDialogViewport'],
      exportAs: 'hamurDialogViewport, hamurAlertDialogViewport',
    },
    title: {
      alsoSelectedBy: ['hamurAlertDialogTitle'],
      exportAs: 'hamurDialogTitle, hamurAlertDialogTitle',
    },
    description: {
      alsoSelectedBy: ['hamurAlertDialogDescription'],
      exportAs: 'hamurDialogDescription, hamurAlertDialogDescription',
    },
    close: {
      alsoSelectedBy: ['hamurAlertDialogClose'],
      exportAs: 'hamurDialogClose, hamurAlertDialogClose',
    },
  },
  drawer: {
    root: {
      hooks: { from: '../drawerParts', name: 'injectDrawerRoot' },
      payloads: { onSnapPointChange: 'snapPoint' },
    },
  },
  'drawer-provider': {
    root: {
      class: 'DrawerProvider',
      selector: 'hamurDrawerProvider',
      exportAs: 'hamurDrawerProvider',
    },
    indent: {
      class: 'DrawerIndent',
      selector: 'hamurDrawerIndent',
      exportAs: 'hamurDrawerIndent',
      hooks: { from: '../drawerParts', name: 'injectDrawerIndent' },
    },
    indentBackground: {
      class: 'DrawerIndentBackground',
      selector: 'hamurDrawerIndentBackground',
      exportAs: 'hamurDrawerIndentBackground',
      hooks: { from: '../drawerParts', name: 'injectDrawerIndent' },
    },
  },
  toast: {
    root: {
      class: 'ToastProvider',
      selector: 'hamurToastProvider',
      exportAs: 'hamurToastProvider',
      hooks: { from: '../toastParts', name: 'injectToastProvider' },
      injected: {
        ɵdefaultInputs: { from: '../toastParts', name: 'injectToastProviderDefaults', owner: true },
        store: { from: '../toastParts', name: 'injectToastStore' },
      },
      transforms: { timeout: optionalNumberTransform, limit: optionalNumberTransform },
    },
    viewport: { hooks: { from: '../toastParts', name: 'injectToastViewport' } },
    guard: { skip: true },
    announcer: { skip: true },
    portal: { skip: true },
    toast: {
      class: 'ToastRoot',
      selector: 'hamurToastRoot',
      exportAs: 'hamurToastRoot',
      own: ['key', 'toast'],
      inputs: {
        toast: { type: "import('../types').ToastObject<any>", initial: '', required: true },
      },
      providers: [{ from: '../toastParts', name: 'provideToastScope' }],
      hooks: { from: '../toastParts', name: 'injectToastRoot' },
    },
    content: {
      own: ['key', 'toast'],
      hooks: { from: '../toastParts', name: 'injectToastPart' },
    },
    title: {
      own: ['key', 'toast'],
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      hooks: { from: '../toastParts', name: 'injectToastTitle' },
    },
    description: {
      own: ['key', 'toast'],
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      hooks: { from: '../toastParts', name: 'injectToastDescription' },
    },
    action: {
      own: ['key', 'toast'],
      hooks: { from: '../toastParts', name: 'injectToastAction' },
    },
    close: {
      own: ['key', 'toast'],
      hooks: { from: '../toastParts', name: 'injectToastPart' },
    },
    positioner: {
      own: ['key', 'toast', 'nodeId', 'parentId'],
      inputs: {
        toast: { type: "import('../types').ToastObject<any> | undefined", initial: 'undefined' },
      },
      providers: [{ from: '../toastParts', name: 'provideToastPositionerScope' }],
      hooks: { from: '../toastParts', name: 'injectToastPositioner' },
    },
    arrow: {
      own: ['key', 'toast'],
      hooks: { from: '../toastParts', name: 'injectToastArrow' },
    },
  },
  'focus-trap': {
    root: {
      class: 'FocusTrap',
      selector: 'hamurFocusTrap',
      exportAs: 'hamurFocusTrap',
      hooks: { from: '../focusTrapParts', name: 'injectFocusTrap' },
      members: { isActive: 'active' },
      getters: {
        controller: {
          from: '../focusTrapParts',
          name: 'injectFocusTrapController',
          type: "import('@hamur/ui-dom').FocusTrapController",
        },
      },
      types: {
        inside: "import('../types').FocusTrapInside",
        initialFocus: "import('../types').FocusTrapFocusOption",
        finalFocus: "import('../types').FocusTrapFocusOption",
      },
      transforms: {
        defaultActive: {
          from: '../focusTrapParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        modal: {
          from: '../focusTrapParts',
          name: 'toModal',
          input: 'unknown',
          type: 'boolean',
        },
      },
    },
    beforeGuard: { skip: true },
    afterGuard: { skip: true },
  },
  composite: {
    root: {
      generics: 'Metadata = unknown',
      hooks: { from: '../compositeParts', name: 'injectCompositeRoot' },
      providers: [
        { from: '../compositeParts', name: 'provideCompositeList' },
        { from: '../compositeParts', name: 'provideCompositeContext' },
      ],
      skipOptions: ['onLoop'],
      inputs: {
        onLoop: {
          type: '((event: KeyboardEvent, prevIndex: number, nextIndex: number) => number) | undefined',
          initial: 'undefined',
          doc: 'Called when focus wraps, with the index it leaves and the index it would land on. Returns the index to land on.',
        },
      },
      payloads: { onHighlightedIndexChange: 'index' },
      types: {
        orientation: "import('@hamur/ui-core').CompositeOrientation",
        onMapChange: "Map<Element, import('@hamur/ui-core').CompositeMapEntry<Metadata>>",
      },
      members: { resolvedOrientation: 'orientation' },
    },
    item: {
      hooks: { from: '../compositeParts', name: 'injectCompositeItem' },
      unbound: ['tabindex'],
    },
  },
  splitter: {
    root: {
      hooks: { from: '../splitterParts', name: 'injectSplitterRoot' },
      outputs: { valueChange: "import('../index').SplitterValueChangeEvent" },
      providers: [{ from: '../splitterParts', name: 'provideSplitterPanels' }],
      transforms: {
        orientation: {
          from: '../splitterParts',
          name: 'toOrientation',
          input: "'horizontal' | 'vertical' | undefined",
          type: "'horizontal' | 'vertical'",
        },
        step: {
          from: '../splitterParts',
          name: 'toStep',
          input: 'unknown',
          type: 'number | string',
        },
        largeStep: {
          from: '../splitterParts',
          name: 'toLargeStep',
          input: 'unknown',
          type: 'number | string',
        },
      },
    },
    panel: {
      hooks: { from: '../splitterParts', name: 'injectSplitterPanel' },
      host: { '[attr.id]': 'part.id()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      transforms: {
        defaultSize: {
          from: '../splitterParts',
          name: 'toSize',
          input: "import('@hamur/ui-core').SplitterSize | '' | null | undefined",
          type: "NonNullable<SlotPropsOf<typeof PRIMITIVE, 'panel'>['defaultSize']> | undefined",
          initial: 'undefined',
        },
        minSize: {
          from: '../splitterParts',
          name: 'toSize',
          input: "import('@hamur/ui-core').SplitterSize | '' | null | undefined",
          type: "NonNullable<SlotPropsOf<typeof PRIMITIVE, 'panel'>['minSize']> | undefined",
          initial: 'undefined',
        },
        maxSize: {
          from: '../splitterParts',
          name: 'toSize',
          input: "import('@hamur/ui-core').SplitterSize | '' | null | undefined",
          type: "NonNullable<SlotPropsOf<typeof PRIMITIVE, 'panel'>['maxSize']> | undefined",
          initial: 'undefined',
        },
        collapsedSize: {
          from: '../splitterParts',
          name: 'toSize',
          input: "import('@hamur/ui-core').SplitterSize | '' | null | undefined",
          type: "NonNullable<SlotPropsOf<typeof PRIMITIVE, 'panel'>['collapsedSize']> | undefined",
          initial: 'undefined',
        },
        collapseThreshold: {
          from: '../splitterParts',
          name: 'toSize',
          input: "import('@hamur/ui-core').SplitterSize | '' | null | undefined",
          type: "NonNullable<SlotPropsOf<typeof PRIMITIVE, 'panel'>['collapseThreshold']> | undefined",
          initial: 'undefined',
        },
        resizeBehavior: {
          from: '../splitterParts',
          name: 'toResizeBehavior',
          input: "'preserve-relative-size' | 'preserve-pixel-size' | undefined",
          type: "'preserve-relative-size' | 'preserve-pixel-size'",
        },
      },
    },
    separator: {
      hooks: { from: '../splitterParts', name: 'injectSplitterSeparator' },
      inputs: {
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string) | undefined',
          initial: 'undefined',
          doc: 'The `aria-valuetext`, from the formatted size and the size in percent.',
        },
      },
      transforms: {
        primaryPanel: {
          from: '../splitterParts',
          name: 'toPrimaryPanel',
          input: "'before' | 'after' | undefined",
          type: "'before' | 'after'",
        },
      },
    },
  },
  'floating-panel': {
    root: {
      hooks: { from: '../floatingPanelParts', name: 'injectFloatingPanelRoot' },
      skipOptions: [
        'onPositionChange',
        'onPositionCommitted',
        'onSizeChange',
        'onSizeCommitted',
        'onStageChange',
      ],
      outputs: {
        positionChange: "import('../types').FloatingPanelPositionChangeEvent",
        positionCommitted: "import('../types').FloatingPanelPositionChangeEvent",
        sizeChange: "import('../types').FloatingPanelSizeChangeEvent",
        sizeCommitted: "import('../types').FloatingPanelSizeChangeEvent",
        stageChange: "import('../types').FloatingPanelStageChangeEvent",
      },
      types: { boundary: "import('../types').FloatingPanelBoundaryInput" },
    },
    popup: { hooks: { from: '../floatingPanelParts', name: 'injectFloatingPanelPopup' } },
    backdrop: { skip: true },
    viewport: { skip: true },
    maximize: { hooks: { from: '../floatingPanelParts', name: 'injectFloatingPanelToggle' } },
    minimize: { hooks: { from: '../floatingPanelParts', name: 'injectFloatingPanelToggle' } },
  },
  'alert-dialog': {
    trigger: { skip: true },
    portal: { skip: true },
    popup: { skip: true },
    backdrop: { skip: true },
    viewport: { skip: true },
    title: { skip: true },
    description: { skip: true },
    close: { skip: true },
  },
  'visually-hidden': {
    root: {
      class: 'VisuallyHidden',
      selector: 'hamurVisuallyHidden',
      exportAs: 'hamurVisuallyHidden',
    },
  },
  'skip-nav-link': {
    root: {
      class: 'SkipNavLink',
      selector: 'hamurSkipNavLink',
      exportAs: 'hamurSkipNavLink',
      hooks: { from: '../skipNavLinkParts', name: 'injectSkipNavLink' },
      unbound: ['href'],
      transforms: {
        targetId: {
          from: '../skipNavLinkParts',
          name: 'toTargetId',
          input: 'string | undefined',
          type: 'string',
        },
      },
    },
  },
  'alphabet-index': {
    root: { types: { value: 'string | null', defaultValue: 'string | null' } },
    item: { hooks: { from: '../alphabetIndexParts', name: 'injectAlphabetIndexItem' } },
    list: { hooks: { from: '../alphabetIndexParts', name: 'injectAlphabetIndexList' } },
    bubble: { hooks: { from: '../alphabetIndexParts', name: 'injectAlphabetIndexBubble' } },
  },
  sticky: {
    root: {
      class: 'Sticky',
      selector: 'hamurSticky',
      exportAs: 'hamurSticky',
      hooks: { from: '../stickyParts', name: 'injectSticky' },
      // `null` is reveal mode with no target yet; the generator's type drops it.
      types: { revealTarget: "import('@hamur/ui-dom/sticky').StickyRevealTarget | undefined" },
    },
  },
  'save-bar': {
    root: {
      hooks: { from: '../saveBarParts', name: 'injectSaveBarRoot' },
      exportAs: 'hamurSaveBarRoot',
      injected: { actions: { from: '../saveBarParts', name: 'injectSaveBarActions' } },
      transforms: { guard: defaultTrueBoolean },
      payloads: { onDirtyChange: 'dirty' },
      types: { onDiscard: "import('@hamur/ui-core').SaveBarActionEventDetails" },
      inputs: {
        onActionError: {
          type: "((error: unknown, details: import('@hamur/ui-core').SaveBarSaveEventDetails) => void) | undefined",
          initial: 'undefined',
          doc: 'Called when `saveAction` throws or rejects. Without it the error is reported to the page.',
        },
        actionsRef: {
          type: "RefInput<import('@hamur/ui-core').SaveBarActions>",
          initial: 'undefined',
          doc: 'A ref to imperative actions: `save`, `discard`, `check`, `commit` and `isDirty`.',
        },
      },
    },
    bar: { hooks: { from: '../saveBarParts', name: 'injectSaveBarBar' } },
    save: { transforms: { nativeButton: defaultTrueBoolean } },
    discard: { transforms: { nativeButton: defaultTrueBoolean } },
  },
  'animated-image': {
    root: {
      transforms: {
        playing: {
          from: '../animatedImageParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultPlaying: {
          from: '../animatedImageParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    playControl: {
      hooks: { from: '../animatedImageParts', name: 'injectAnimatedImagePlayControl' },
    },
    source: {
      inputs: { stillSrc: { type: 'string | undefined', initial: 'undefined' } },
    },
    image: {
      hooks: { from: '../animatedImageParts', name: 'injectAnimatedImageImage' },
      inputs: {
        srcSet: { type: 'string | undefined', initial: 'undefined', alias: 'srcset' },
        sizes: { type: 'string | undefined', initial: 'undefined' },
      },
    },
  },
  'loading-overlay': {
    root: {
      hooks: { from: '../loadingOverlayParts', name: 'injectLoadingOverlayRoot' },
      afterContent: { from: '../loadingOverlayParts', name: 'appendLoadingOverlayStatus' },
    },
    status: { skip: true },
  },
  'search-highlight': {
    root: {
      hooks: { from: '../searchHighlightParts', name: 'injectSearchHighlightRoot' },
      types: { onReveal: '{ value: Element }' },
      afterContent: { from: '../searchHighlightParts', name: 'appendSearchHighlightStatus' },
    },
    count: {
      hooks: { from: '../searchHighlightParts', name: 'injectSearchHighlightCount' },
      inputs: {
        children: {
          type: "((state: import('@hamur/ui-core').SearchHighlightState) => unknown) | undefined",
          initial: 'undefined',
          doc: 'A function of the state whose result is the text. In a template, read `state()` instead.',
        },
      },
    },
    previous: { hooks: { from: '../searchHighlightParts', name: 'injectSearchHighlightStep' } },
    next: { hooks: { from: '../searchHighlightParts', name: 'injectSearchHighlightStep' } },
    status: { skip: true },
  },
  header: {
    root: {
      class: 'HeaderRoot',
      selector: 'header[hamurHeader]',
      exportAs: 'hamurHeader',
      hooks: { from: '../headerParts', name: 'injectHeader' },
    },
  },
  'header-row': {
    root: { class: 'HeaderRow', selector: 'hamurHeaderRow', exportAs: 'hamurHeaderRow' },
  },
  'inline-completion': {
    root: {
      hooks: { from: '../inlineCompletionParts', name: 'injectInlineCompletionRoot' },
      providers: [{ from: '../inlineCompletionParts', name: 'provideCompletionRoot' }],
      skipOptions: ['onAccept', 'onDismiss'],
      inputs: {
        onAccept: {
          type: "NonNullable<Options['onAccept']> | undefined",
          initial: 'undefined',
          doc: 'Called before accepted text is inserted. Call `eventDetails.cancel()` to insert nothing.',
        },
        onDismiss: {
          type: "NonNullable<Options['onDismiss']> | undefined",
          initial: 'undefined',
          doc: 'Called when the suggestion is dismissed with Escape or `dismiss()`.',
        },
      },
    },
    accept: { hooks: { from: '../inlineCompletionParts', name: 'injectInlineCompletionAccept' } },
    keyHint: { skip: true },
    status: { skip: true },
  },
  'inline-completion-input': {
    root: {
      class: 'InlineCompletionInput',
      selector: 'textarea[hamurInlineCompletionInput], input[hamurInlineCompletionInput]',
      exportAs: 'hamurInlineCompletionInput',
      autoFocus: true,
      hooks: { from: '../inlineCompletionParts', name: 'injectInlineCompletionInput' },
      skipOptions: ['actionsRef'],
      types: { onHeightChange: 'number' },
      host: { '[attr.rows]': 'ownRows()' },
      injected: {
        ownRows: {
          from: '../inlineCompletionParts',
          name: 'injectInlineCompletionRows',
          owner: true,
        },
        updateHeight: {
          from: '../../textarea-autosize/textareaAutosizeParts',
          name: 'injectUpdateHeight',
          owner: true,
        },
      },
    },
  },
  'live-announcer': {
    root: {
      class: 'LiveAnnouncer',
      selector: 'hamurLiveAnnouncer',
      exportAs: 'hamurLiveAnnouncer',
      hooks: { from: '../liveAnnouncerParts', name: 'injectLiveAnnouncer' },
    },
    polite: { skip: true },
    assertive: { skip: true },
  },
  'camera-capture': {
    root: {
      types: { onDetect: "{ value: Parameters<NonNullable<Options['onDetect']>>[0] }" },
      hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureRoot' },
      afterContent: { from: '../cameraCaptureParts', name: 'appendCameraCaptureStatus' },
      transforms: {
        mirror: {
          from: '../cameraCaptureParts',
          name: 'toMirror',
          input: 'unknown',
          type: "import('@hamur/ui-core').CameraCaptureMirror",
        },
      },
    },
    video: { hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureVideo' } },
    startTrigger: { hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureTrigger' } },
    captureTrigger: {
      hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureTrigger' },
    },
    retakeTrigger: { hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureTrigger' } },
    confirmTrigger: {
      hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureTrigger' },
    },
    stopTrigger: { hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureTrigger' } },
    deviceSelect: {
      hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureDeviceSelect' },
    },
    errorMessage: {
      hooks: { from: '../cameraCaptureParts', name: 'injectCameraCaptureErrorMessage' },
    },
    status: { skip: true },
  },
  clipboard: {
    root: {
      hooks: { from: '../clipboardParts', name: 'injectClipboardRoot' },
      afterContent: { from: '../clipboardParts', name: 'appendClipboardStatus' },
      transforms: {
        timeout: {
          from: '../clipboardParts',
          name: 'toTimeout',
          input: 'number | string | null | undefined',
          type: 'number',
        },
      },
    },
    value: { hooks: { from: '../clipboardParts', name: 'injectClipboardValue' } },
    trigger: { hooks: { from: '../clipboardParts', name: 'injectClipboardTrigger' } },
    indicator: { hooks: { from: '../clipboardParts', name: 'injectClipboardIndicator' } },
    status: { skip: true },
  },
  'agent-avatar': {
    root: {
      hooks: { from: '../agentAvatarParts', name: 'injectAgentAvatarRoot' },
      afterContent: { from: '../agentAvatarParts', name: 'appendAgentAvatarStatus' },
    },
    status: { skip: true },
  },
  'qr-code': {
    root: {
      transforms: {
        boostErrorCorrection: {
          from: '../qrCodeParts',
          name: 'toBoost',
          input: 'unknown',
          type: 'boolean',
        },
        errorCorrection: {
          from: '../qrCodeParts',
          name: 'toErrorCorrection',
          input: "import('@hamur/ui-core').QrCodeErrorCorrection | undefined",
          type: "import('@hamur/ui-core').QrCodeErrorCorrection",
        },
        quietZone: {
          from: '../qrCodeParts',
          name: 'toQuietZone',
          input: 'number | string | null | undefined',
          type: 'number',
        },
        minVersion: {
          from: '../qrCodeParts',
          name: 'toMinVersion',
          input: 'number | string | null | undefined',
          type: 'number',
        },
      },
    },
    frame: {
      hooks: { from: '../qrCodeParts', name: 'injectQrCodeFrame' },
      inputs: {
        ariaLabel: { type: 'string | undefined', initial: 'undefined', alias: 'aria-label' },
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
      },
    },
    pattern: { hooks: { from: '../qrCodeParts', name: 'injectQrCodePattern' } },
    downloadTrigger: {
      hooks: { from: '../qrCodeParts', name: 'injectQrCodeDownloadTrigger' },
      inputs: {
        ariaLabel: { type: 'string | undefined', initial: 'undefined', alias: 'aria-label' },
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
      },
      transforms: {
        fileName: {
          from: '../qrCodeParts',
          name: 'toFileName',
          input: 'string | null | undefined',
          type: 'string',
        },
        type: {
          from: '../qrCodeParts',
          name: 'toDownloadType',
          input: "import('@hamur/ui-dom').QrCodeDownloadType | null | undefined",
          type: "import('@hamur/ui-dom').QrCodeDownloadType",
        },
        scale: {
          from: '../qrCodeParts',
          name: 'toScale',
          input: 'number | string | null | undefined',
          type: 'number',
        },
      },
    },
  },
  'meter-group': {
    root: {
      class: 'MeterGroupRoot',
      hooks: { from: '../meterGroupParts', name: 'injectMeterGroupRoot' },
      injected: {
        formatLocale: {
          from: '../meterGroupParts',
          name: 'injectMeterGroupFormatLocale',
          owner: true,
        },
      },
      linked: { labelId: 'aria-labelledby' },
      inputs: {
        getAriaValueText: {
          type: "import('@hamur/ui-core').MeterGroupGetAriaValueText | undefined",
          initial: 'undefined',
          doc: "Returns an item's `aria-valuetext` from its formatted value, its entry in `value` and its index.",
        },
      },
      transforms: {
        max: { from: '../meterGroupParts', name: 'toMax', input: 'unknown', type: 'number' },
      },
    },
    value: {
      hooks: { from: '../meterGroupParts', name: 'injectMeterGroupValue' },
      inputs: {
        children: {
          type: '((formattedValue: string, value: number) => string | null | undefined) | null',
          initial: 'null',
          doc: 'A function that returns the text to show from the formatted total and the total.',
        },
      },
    },
    indicator: {
      transforms: {
        index: {
          from: '../meterGroupParts',
          name: 'toIndex',
          input: 'number | string',
          type: 'number',
        },
      },
    },
  },
  'meter-group-item': {
    root: {
      class: 'MeterGroupItem',
      selector: 'hamurMeterGroupItem',
      exportAs: 'hamurMeterGroupItem',
      hooks: { from: '../meterGroupParts', name: 'injectMeterGroupItem' },
      providers: [{ from: '../meterGroupParts', name: 'provideItemMeter' }],
      afterContent: { from: '../../internals/range', name: 'appendPresentationText' },
      transforms: {
        index: {
          from: '../meterGroupParts',
          name: 'toIndex',
          input: 'number | string',
          type: 'number',
        },
      },
    },
    label: { exportAs: 'hamurMeterLabel' },
    value: {
      exportAs: 'hamurMeterValue',
      hooks: { from: '../meterGroupParts', name: 'injectMeterGroupItemValue' },
      inputs: {
        children: {
          type: '((formattedValue: string, value: number) => string | null | undefined) | null',
          initial: 'null',
          doc: 'A function that returns the text to show from the formatted value and the raw value.',
        },
      },
    },
  },
  breadcrumb: {
    root: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbRoot' } },
    list: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbPart' } },
    item: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbPart' } },
    link: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbPart' } },
    page: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbPart' } },
    separator: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbSeparator' } },
    ellipsis: { hooks: { from: '../breadcrumbParts', name: 'injectBreadcrumbEllipsis' } },
  },
  'segment-group': {
    root: {
      hooks: { from: '../segmentGroupParts', name: 'injectSegmentGroupRoot' },
      types: {
        value: 'any',
        defaultValue: 'any',
        inputRef: 'RefInput<HTMLInputElement>',
        orientation: "'horizontal' | 'vertical'",
      },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined', doc: "The group's `id`." },
      },
    },
    indicator: {
      hooks: { from: '../segmentGroupParts', name: 'injectSegmentGroupIndicator' },
      state: "import('../segmentGroupParts').SegmentGroupIndicatorState",
    },
  },
  'segment-group-item': {
    root: {
      class: 'SegmentGroupItem',
      selector: 'hamurSegmentGroupItem',
      exportAs: 'hamurSegmentGroupItem',
      hooks: { from: '../segmentGroupParts', name: 'injectSegmentGroupItem' },
      providers: [{ from: '../segmentGroupParts', name: 'provideSegmentGroupItemLabelable' }],
      transforms: {
        disabled: {
          from: '../../radio/radioParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
        readOnly: {
          from: '../../radio/radioParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
        required: {
          from: '../../radio/radioParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
      },
    },
    indicator: { skip: true },
  },
  pagination: {
    root: {
      hooks: { from: '../paginationParts', name: 'injectPaginationRoot' },
      injected: { model: { from: '../paginationParts', name: 'injectPaginationModel' } },
      types: { focusMode: "'tab' | 'roving'", orientation: "'horizontal' | 'vertical'" },
      inputs: {
        getPageHref: {
          type: '((page: number) => string) | undefined',
          initial: 'undefined',
          doc: 'Builds the `href` of a page. When given, every control is a link: apply the control parts to an `a`; otherwise to a `button`.',
        },
      },
      transforms: {
        value: paginationTransform('toOptionalNumber', 'number | undefined', 'undefined'),
        defaultValue: paginationTransform('toOptionalNumber', 'number | undefined', 'undefined'),
        pageSize: paginationTransform('toOptionalNumber', 'number | undefined', 'undefined'),
        defaultPageSize: paginationTransform('toOptionalNumber', 'number | undefined', 'undefined'),
        totalPages: paginationTransform('toOptionalNumber', 'number | undefined', 'undefined'),
        itemCount: paginationTransform('toOptionalNumber', 'number | undefined', 'undefined'),
        siblingCount: paginationTransform('toSiblingCount', 'number'),
        boundaryCount: paginationTransform('toBoundaryCount', 'number'),
        fixedItems: paginationTransform('toFixedItems', 'boolean'),
        hasNextPage: paginationTransform('toHasNextPage', 'boolean'),
        loopFocus: paginationTransform('toLoopFocus', 'boolean'),
      },
    },
    item: {
      hooks: { from: '../paginationParts', name: 'injectPaginationItem' },
      transforms: {
        value: paginationTransform('toPage', 'number'),
        nativeButton: paginationTransform('toNativeButton', 'boolean'),
      },
    },
    first: paginationEdge('injectPaginationFirst'),
    previous: paginationEdge('injectPaginationPrevious'),
    next: paginationEdge('injectPaginationNext'),
    last: paginationEdge('injectPaginationLast'),
    ellipsis: { hooks: { from: '../paginationParts', name: 'injectPaginationEllipsis' } },
    value: {
      hooks: { from: '../paginationParts', name: 'injectPaginationValue' },
      injected: {
        values: { from: '../paginationParts', name: 'injectPaginationValues', owner: true },
      },
      inputs: {
        children: {
          type: "((values: ReturnType<typeof import('@hamur/ui-core').getPaginationValues>) => unknown) | undefined",
          initial: 'undefined',
          doc: 'A function of the page, the number of pages, the page size and the item range whose result is the text. In a template, read `values()` instead.',
        },
      },
    },
    pageSize: { hooks: { from: '../paginationParts', name: 'injectPaginationPageSize' } },
  },
  'progress-group': {
    root: {
      class: 'ProgressGroupRoot',
      hooks: { from: '../progressGroupParts', name: 'injectProgressGroupRoot' },
      injected: {
        formatLocale: {
          from: '../progressGroupParts',
          name: 'injectProgressGroupFormatLocale',
          owner: true,
        },
      },
      linked: { labelId: 'aria-labelledby' },
      inputs: {
        getAriaValueText: {
          type: "import('@hamur/ui-core').ProgressGroupGetAriaValueText | undefined",
          initial: 'undefined',
          doc: "Returns an item's `aria-valuetext` from its formatted value, its entry in `value` and its index.",
        },
      },
      transforms: {
        value: {
          from: '../progressGroupParts',
          name: 'toValue',
          input: 'readonly number[] | null | undefined',
          type: 'readonly number[] | null',
        },
        max: { from: '../progressGroupParts', name: 'toMax', input: 'unknown', type: 'number' },
      },
    },
    value: {
      hooks: { from: '../progressGroupParts', name: 'injectProgressGroupValue' },
      inputs: {
        children: {
          type: '((formattedValue: string | null, value: number | null) => string | null | undefined) | null',
          initial: 'null',
          doc: 'A function that returns the text to show from the formatted total and the total.',
        },
      },
    },
    indicator: {
      transforms: {
        index: {
          from: '../progressGroupParts',
          name: 'toIndex',
          input: 'number | string',
          type: 'number',
        },
      },
    },
  },
  'availability-grid': {
    root: {
      hooks: ngAvailabilityHook('injectAvailabilityGridRoot'),
      afterContent: ngAvailabilityHook('appendAvailabilityGridTail'),
      types: {
        value: `readonly ${coreType('AvailabilityRange')}[]`,
        defaultValue: `readonly ${coreType('AvailabilityRange')}[]`,
        days: `readonly ${coreType('AvailabilityDay')}[] | undefined`,
        responses: `readonly ${coreType('AvailabilityResponse')}[] | undefined`,
        labels: `Partial<${coreType('AvailabilityGridLabels')}> | undefined`,
      },
      inputs: {
        isSlotUnavailable: {
          type: `((day: ${coreType('AvailabilityDay')}, time: string) => boolean) | undefined`,
          initial: 'undefined',
          doc: 'Whether the slot of a day that starts at a time cannot be painted.',
        },
        getLevel: {
          type: `((count: number, scale: { max: number; levels: number }) => number) | undefined`,
          initial: 'undefined',
          doc: 'Maps how many are free to a level, replacing the linear mapping.',
        },
      },
    },
    grid: {
      hooks: ngAvailabilityHook('injectAvailabilityGridGrid'),
      injected: {
        layout: {
          ...ngAvailabilityHook('injectAvailabilityGridLayout'),
          owner: true,
          doc: 'The layout of the grid: `days` and `rows`.',
        },
      },
      inputs: {
        children: {
          type: `((layout: ${coreType('AvailabilityGridLayout')}) => unknown) | undefined`,
          initial: 'undefined',
          doc: "A function of the layout whose result is rendered as the grid's content (the children function of the other adapters). In a template, use the directive's `layout` signal instead.",
        },
      },
    },
    gridHeader: { hooks: ngAvailabilityHook('injectAvailabilityGridKeyed') },
    gridBody: { hooks: ngAvailabilityHook('injectAvailabilityGridKeyed') },
    gridRow: { hooks: ngAvailabilityHook('injectAvailabilityGridKeyed') },
    dayHeader: {
      hooks: ngAvailabilityHook('injectAvailabilityGridDayHeader'),
      afterContent: ngAvailabilityHook('appendAvailabilityGridHeaderButton'),
    },
    timeHeader: {
      hooks: ngAvailabilityHook('injectAvailabilityGridTimeHeader'),
      afterContent: ngAvailabilityHook('appendAvailabilityGridHeaderButton'),
    },
    cell: { hooks: ngAvailabilityHook('injectAvailabilityGridKeyed') },
    legendItem: { hooks: ngAvailabilityHook('injectAvailabilityGridLegendItem') },
    activeCell: {
      hooks: ngAvailabilityHook('injectAvailabilityGridActiveCell'),
      injected: {
        cell: {
          ...ngAvailabilityHook('injectAvailabilityGridActiveCellData'),
          owner: true,
          doc: 'The slot shown, or `null` while no slot is hovered or focused.',
        },
      },
      inputs: {
        children: {
          type: `((cell: ${coreType('AvailabilityActiveCell')} | null) => unknown) | undefined`,
          initial: 'undefined',
          doc: "A function of the slot whose result is the content (the children function of the other adapters). In a template, use the directive's `cell` signal instead.",
        },
      },
    },
    dayButton: { skip: true },
    timeButton: { skip: true },
    hiddenInput: { skip: true },
    status: { skip: true },
  },
  'calendar-heatmap': {
    root: {
      hooks: ngHeatmapHook('injectCalendarHeatmapRoot'),
      payloads: { onHighlightChange: 'value' },
      types: {
        value: `${coreType('DateString')} | ${coreType('DateRange')} | null`,
        defaultValue: `${coreType('DateString')} | ${coreType('DateRange')} | null`,
        data: coreType('CalendarHeatmapData'),
        labels: `Partial<${coreType('CalendarHeatmapLabels')}> | undefined`,
        highlightedDate: 'string | null | undefined',
        onHighlightChange: `${coreType('DateString')} | null`,
      },
      inputs: {
        getLevel: {
          type: `${coreType('CalendarHeatmapGetLevel')} | undefined`,
          initial: 'undefined',
          doc: "Maps a day's value to its level, replacing the linear mapping to the largest value.",
        },
        getAriaValueText: {
          type: `${coreType('CalendarHeatmapGetAriaValueText')} | undefined`,
          initial: 'undefined',
          doc: "The text of a day's value in its name. The value in the locale's format when not given.",
        },
      },
    },
    grid: {
      hooks: ngHeatmapHook('injectCalendarHeatmapGrid'),
      injected: {
        layout: {
          ...ngHeatmapHook('injectCalendarHeatmapLayout'),
          owner: true,
          doc: "The layout of the grid: `weeks`, `months`, `weekdays` and the body's `rows`.",
        },
      },
      inputs: {
        children: {
          type: `((layout: ${coreType('CalendarHeatmapLayout')}) => unknown) | undefined`,
          initial: 'undefined',
          doc: "A function of the layout whose result is rendered as the grid's content (the children function of the other adapters). In a template, use the directive's `layout` signal instead.",
        },
      },
    },
    gridHeader: { hooks: ngHeatmapHook('injectCalendarHeatmapKeyed') },
    gridBody: { hooks: ngHeatmapHook('injectCalendarHeatmapKeyed') },
    gridRow: { hooks: ngHeatmapHook('injectCalendarHeatmapKeyed') },
    cornerCell: { hooks: ngHeatmapHook('injectCalendarHeatmapKeyed') },
    cell: { hooks: ngHeatmapHook('injectCalendarHeatmapKeyed') },
    monthHeader: { hooks: ngHeatmapHook('injectCalendarHeatmapMonthHeader') },
    weekdayHeader: { hooks: ngHeatmapHook('injectCalendarHeatmapWeekdayHeader') },
    legendItem: { hooks: ngHeatmapHook('injectCalendarHeatmapLegendItem') },
    activeDay: {
      hooks: ngHeatmapHook('injectCalendarHeatmapActiveDay'),
      injected: {
        day: {
          ...ngHeatmapHook('injectCalendarHeatmapActiveDayData'),
          owner: true,
          doc: 'The day shown: its `date`, `value`, `level` and `text`, or `null` while no day is hovered or focused.',
        },
      },
      inputs: {
        children: {
          type: `((day: ${coreType('CalendarHeatmapActiveDay')} | null) => unknown) | undefined`,
          initial: 'undefined',
          doc: "A function of the day whose result is the content (the children function of the other adapters). In a template, use the directive's `day` signal instead.",
        },
      },
    },
    status: { skip: true },
  },
  lightbox: {
    root: {
      payloads: { onValueChangeComplete: 'value' },
      types: { onValueChangeComplete: 'number' },
    },
    value: {
      hooks: { from: '../lightboxParts', name: 'injectLightboxValue' },
    },
    viewport: {
      injected: {
        window: {
          from: '../lightboxParts',
          name: 'injectLightboxWindow',
          doc: 'The indexes of the items the Viewport keeps, the current one and `preload` on each side, in the order they sit.',
        },
      },
    },
  },
  sidebar: {
    root: {
      class: 'SidebarRoot',
      selector: 'hamurSidebarRoot',
      exportAs: 'hamurSidebarRoot',
      types: { drawerQuery: 'string | null', shortcut: 'string | null' },
      hooks: { from: '../sidebarParts', name: 'injectSidebarRoot' },
      afterContent: { from: '../sidebarParts', name: 'appendSidebarScript' },
      transforms: {
        defaultOpen: {
          from: '../sidebarParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  'sidebar-group': {
    root: {
      class: 'SidebarGroup',
      selector: 'hamurSidebarGroup',
      exportAs: 'hamurSidebarGroup',
      hooks: { from: '../sidebarParts', name: 'injectSidebarSection' },
      transforms: {
        defaultOpen: {
          from: '../sidebarParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  'sidebar-menu-item': {
    root: {
      class: 'SidebarMenuItem',
      selector: 'hamurSidebarMenuItem',
      exportAs: 'hamurSidebarMenuItem',
      hooks: { from: '../sidebarParts', name: 'injectSidebarSection' },
    },
    button: {
      class: 'SidebarMenuButton',
      selector: 'hamurSidebarMenuButton',
      exportAs: 'hamurSidebarMenuButton',
    },
    label: {
      class: 'SidebarMenuLabel',
      selector: 'hamurSidebarMenuLabel',
      exportAs: 'hamurSidebarMenuLabel',
    },
    badge: {
      class: 'SidebarMenuBadge',
      selector: 'hamurSidebarMenuBadge',
      exportAs: 'hamurSidebarMenuBadge',
    },
    action: {
      class: 'SidebarMenuAction',
      selector: 'hamurSidebarMenuAction',
      exportAs: 'hamurSidebarMenuAction',
    },
    submenuTrigger: {
      class: 'SidebarSubmenuTrigger',
      selector: 'hamurSidebarSubmenuTrigger',
      exportAs: 'hamurSidebarSubmenuTrigger',
    },
    submenu: {
      class: 'SidebarSubmenu',
      selector: 'hamurSidebarSubmenu',
      exportAs: 'hamurSidebarSubmenu',
    },
  },
  'announcement-banner': {
    root: {
      class: 'AnnouncementBannerRoot',
      selector: 'hamurAnnouncementBannerRoot',
      exportAs: 'hamurAnnouncementBannerRoot',
      types: { storageKey: 'string | null' },
      hooks: { from: '../announcementBannerParts', name: 'injectAnnouncementBannerRoot' },
      afterContent: { from: '../announcementBannerParts', name: 'appendAnnouncementBannerScript' },
    },
  },
  'announcement-banner-item': {
    root: {
      class: 'AnnouncementBannerItem',
      selector: 'hamurAnnouncementBannerItem',
      exportAs: 'hamurAnnouncementBannerItem',
      hooks: { from: '../announcementBannerParts', name: 'injectAnnouncementBannerItem' },
    },
    close: {
      class: 'AnnouncementBannerClose',
      selector: 'hamurAnnouncementBannerClose',
      exportAs: 'hamurAnnouncementBannerClose',
    },
  },
  'table-of-contents': {
    root: {
      class: 'TableOfContentsRoot',
      selector: 'hamurTableOfContentsRoot',
      exportAs: 'hamurTableOfContentsRoot',
      hooks: { from: '../tableOfContentsParts', name: 'injectTableOfContentsRoot' },
    },
  },
  'table-of-contents-item': {
    root: {
      class: 'TableOfContentsItem',
      selector: 'hamurTableOfContentsItem',
      exportAs: 'hamurTableOfContentsItem',
      hooks: { from: '../tableOfContentsParts', name: 'injectTableOfContentsItem' },
    },
    link: {
      class: 'TableOfContentsLink',
      selector: 'hamurTableOfContentsLink',
      exportAs: 'hamurTableOfContentsLink',
    },
  },
  'drill-down-menu': {
    root: {
      payloads: { onPathChangeComplete: 'path' },
      types: { onPathChangeComplete: 'string[]' },
    },
  },
  'drill-down-menu-level': {
    root: {
      class: 'DrillDownMenuLevel',
      selector: 'hamurDrillDownMenuLevel',
      exportAs: 'hamurDrillDownMenuLevel',
      hooks: { from: '../drillDownMenuParts', name: 'injectDrillDownMenuLevel' },
    },
    back: {
      class: 'DrillDownMenuBack',
      selector: 'hamurDrillDownMenuBack',
      exportAs: 'hamurDrillDownMenuBack',
    },
    title: {
      class: 'DrillDownMenuTitle',
      selector: 'hamurDrillDownMenuTitle',
      exportAs: 'hamurDrillDownMenuTitle',
    },
    list: {
      class: 'DrillDownMenuList',
      selector: 'hamurDrillDownMenuList',
      exportAs: 'hamurDrillDownMenuList',
    },
    item: {
      class: 'DrillDownMenuItem',
      selector: 'hamurDrillDownMenuItem',
      exportAs: 'hamurDrillDownMenuItem',
    },
    link: {
      class: 'DrillDownMenuLink',
      selector: 'hamurDrillDownMenuLink',
      exportAs: 'hamurDrillDownMenuLink',
    },
    trigger: {
      class: 'DrillDownMenuTrigger',
      selector: 'hamurDrillDownMenuTrigger',
      exportAs: 'hamurDrillDownMenuTrigger',
    },
  },
  'bottom-navigation-item': {
    root: {
      class: 'BottomNavigationItem',
      selector: 'hamurBottomNavigationItem',
      exportAs: 'hamurBottomNavigationItem',
    },
    link: {
      class: 'BottomNavigationLink',
      selector: 'hamurBottomNavigationLink',
      exportAs: 'hamurBottomNavigationLink',
    },
    icon: {
      class: 'BottomNavigationIcon',
      selector: 'hamurBottomNavigationIcon',
      exportAs: 'hamurBottomNavigationIcon',
    },
    label: {
      class: 'BottomNavigationLabel',
      selector: 'hamurBottomNavigationLabel',
      exportAs: 'hamurBottomNavigationLabel',
    },
    badge: {
      class: 'BottomNavigationBadge',
      selector: 'hamurBottomNavigationBadge',
      exportAs: 'hamurBottomNavigationBadge',
    },
  },
  'section-nav': {
    indicator: {
      hooks: { from: '../sectionNavParts', name: 'injectSectionNavIndicator' },
    },
  },
  'section-nav-item': {
    root: {
      class: 'SectionNavItem',
      selector: 'hamurSectionNavItem',
      exportAs: 'hamurSectionNavItem',
    },
    link: {
      class: 'SectionNavLink',
      selector: 'hamurSectionNavLink',
      exportAs: 'hamurSectionNavLink',
    },
  },
  'progress-group-item': {
    root: {
      class: 'ProgressGroupItem',
      selector: 'hamurProgressGroupItem',
      exportAs: 'hamurProgressGroupItem',
      hooks: { from: '../progressGroupParts', name: 'injectProgressGroupItem' },
      providers: [{ from: '../progressGroupParts', name: 'provideItemProgress' }],
      afterContent: { from: '../../internals/range', name: 'appendPresentationText' },
      transforms: {
        index: {
          from: '../progressGroupParts',
          name: 'toIndex',
          input: 'number | string',
          type: 'number',
        },
      },
    },
    label: { exportAs: 'hamurProgressLabel' },
    value: {
      exportAs: 'hamurProgressValue',
      hooks: { from: '../progressGroupParts', name: 'injectProgressGroupItemValue' },
      inputs: {
        children: {
          type: '((formattedValue: string | null, value: number | null) => string | null | undefined) | null',
          initial: 'null',
          doc: 'A function that returns the text to show from the formatted value and the raw value.',
        },
      },
    },
  },
  separator: {
    root: { class: 'Separator', selector: 'hamurSeparator', exportAs: 'hamurSeparator' },
  },
  button: { root: { class: 'Button', selector: 'hamurButton', exportAs: 'hamurButton' } },
  input: {
    root: { class: 'Input', selector: 'hamurInput', exportAs: 'hamurInput', autoFocus: true },
  },
  'password-input': {
    root: {
      hooks: { from: '../passwordInputParts', name: 'injectPasswordInputRoot' },
      providers: [{ from: '../../internals/labelable', name: 'provideScopedLabelable' }],
    },
    input: { skip: true },
    toggle: { hooks: { from: '../passwordInputParts', name: 'injectPasswordInputToggle' } },
  },
  'password-input-input': {
    root: {
      class: 'PasswordInputInput',
      selector: 'hamurPasswordInputInput',
      exportAs: 'hamurPasswordInputInput',
      autoFocus: true,
      hooks: { from: '../passwordInputParts', name: 'injectPasswordInputInput' },
      skipOptions: ['autoComplete', 'autoCapitalize', 'spellCheck'],
    },
  },
  'search-field': {
    root: {
      hooks: { from: '../searchFieldParts', name: 'injectSearchFieldRoot' },
      providers: [{ from: '../../internals/labelable', name: 'provideScopedLabelable' }],
      skipOptions: ['onSearch'],
      inputs: {
        onSearch: {
          type: "NonNullable<Options['onSearch']> | undefined",
          initial: 'undefined',
          doc: 'Called when Enter is pressed in the input, also with an empty value. Given, Enter does not submit a surrounding form.',
        },
      },
    },
    input: { skip: true },
    clear: { hooks: { from: '../searchFieldParts', name: 'injectSearchFieldClear' } },
  },
  'search-field-input': {
    root: {
      class: 'SearchFieldInput',
      selector: 'hamurSearchFieldInput',
      exportAs: 'hamurSearchFieldInput',
      autoFocus: true,
      hooks: { from: '../searchFieldParts', name: 'injectSearchFieldInput' },
      skipOptions: [
        'inputMode',
        'enterKeyHint',
        'autoComplete',
        'autoCapitalize',
        'autoCorrect',
        'spellCheck',
        'dirName',
      ],
    },
  },
  'prompt-input': {
    root: {
      hooks: { from: '../promptInputParts', name: 'injectPromptInputRoot' },
      skipOptions: ['onSubmit', 'onStop'],
      inputs: {
        onSubmit: {
          type: "NonNullable<Options['onSubmit']> | undefined",
          initial: 'undefined',
          doc: 'Called when a message is sent, with its text and files. Call `eventDetails.cancel()` to keep the draft.',
        },
        onStop: {
          type: "NonNullable<Options['onStop']> | undefined",
          initial: 'undefined',
          doc: 'Called when the reply is stopped. Without it, the Submit stops only a pending `submitAction`.',
        },
      },
    },
    submit: { hooks: { from: '../promptInputParts', name: 'injectPromptInputSubmit' } },
    keyHint: { skip: true },
    status: { skip: true },
  },
  'prompt-input-input': {
    root: {
      class: 'PromptInputInput',
      selector: 'textarea[hamurPromptInputInput]',
      exportAs: 'hamurPromptInputInput',
      autoFocus: true,
      hooks: { from: '../promptInputParts', name: 'injectPromptInputInput' },
      skipOptions: ['actionsRef'],
      types: { onHeightChange: 'number' },
      host: { '[attr.rows]': 'ownRows()' },
      injected: {
        ownRows: {
          from: '../../textarea-autosize/textareaAutosizeParts',
          name: 'injectOwnRows',
          owner: true,
        },
        updateHeight: {
          from: '../../textarea-autosize/textareaAutosizeParts',
          name: 'injectUpdateHeight',
          owner: true,
        },
      },
    },
  },
  'masked-input': {
    root: {
      hooks: { from: '../maskedInputParts', name: 'injectMaskedInputRoot' },
      outputs: { valueChange: "import('../index').MaskedInputValueChangeEvent" },
      providers: [{ from: '../../internals/labelable', name: 'provideScopedLabelable' }],
      afterContent: { from: '../../internals/slotInput', name: 'appendSlotInput' },
      payloads: { onValueComplete: 'value' },
      inputs: {
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input that holds the form value.',
        },
      },
    },
    control: {
      class: 'MaskedInputInput',
      selector: 'input[hamurMaskedInputInput]',
      exportAs: 'hamurMaskedInputInput',
      hooks: { from: '../maskedInputParts', name: 'injectMaskedInputInput' },
      host: { '[attr.value]': "part.attr('value')" },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined' },
        value: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        defaultValue: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        name: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        required: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        disabled: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        pattern: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        minLength: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        maxLength: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
      },
    },
    guide: {
      hooks: { from: '../maskedInputParts', name: 'injectMaskedInputGuide' },
      members: { typed: 'typed', remaining: 'remaining' },
    },
    input: { skip: true },
  },
  'currency-input': {
    root: {
      hooks: { from: '../currencyInputParts', name: 'injectCurrencyInputRoot' },
      types: { value: 'string | null', defaultValue: 'string | null' },
      providers: [{ from: '../../internals/labelable', name: 'provideScopedLabelable' }],
      afterContent: { from: '../../internals/slotInput', name: 'appendSlotInput' },
      inputs: {
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input that holds the form value.',
        },
      },
    },
    control: {
      class: 'CurrencyInputInput',
      selector: 'input[hamurCurrencyInputInput]',
      exportAs: 'hamurCurrencyInputInput',
      hooks: { from: '../currencyInputParts', name: 'injectCurrencyInputInput' },
      host: { '[attr.value]': "part.attr('value')" },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined' },
        type: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        value: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        defaultValue: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        name: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        required: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        disabled: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        min: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        max: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        step: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        pattern: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        minLength: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
        maxLength: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A Root prop: warned about, never written to the element.',
        },
      },
    },
    symbol: {
      hooks: { from: '../currencyInputParts', name: 'injectCurrencyInputSymbol' },
      afterContent: { from: '../currencyInputParts', name: 'appendSymbolText' },
      members: { symbol: 'symbol', side: 'side' },
    },
    input: { skip: true },
  },
  'textarea-autosize': {
    root: {
      class: 'TextareaAutosize',
      selector: 'textarea[hamurTextareaAutosize]',
      exportAs: 'hamurTextareaAutosize',
      autoFocus: true,
      hooks: { from: '../textareaAutosizeParts', name: 'injectTextareaAutosize' },
      skipOptions: ['actionsRef'],
      types: { onHeightChange: 'number' },
      host: { '[attr.rows]': 'ownRows()' },
      injected: {
        ownRows: { from: '../textareaAutosizeParts', name: 'injectOwnRows', owner: true },
        updateHeight: {
          from: '../textareaAutosizeParts',
          name: 'injectUpdateHeight',
          owner: true,
        },
      },
    },
  },
  'rating-display': {
    root: {
      hooks: { from: '../ratingDisplayParts', name: 'injectRatingDisplayRoot' },
      transforms: {
        value: {
          from: '../ratingDisplayParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    item: {
      transforms: {
        index: {
          from: '../ratingDisplayParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  rating: {
    root: {
      hooks: { from: '../ratingParts', name: 'injectRatingRoot' },
      afterContent: { from: '../../internals/slotInput', name: 'insertSlotInputAfter' },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined', doc: "The group's `id`." },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input element.',
        },
      },
      transforms: {
        value: {
          from: '../ratingParts',
          name: 'toNullableNumber',
          input: 'unknown',
          type: 'number | null | undefined',
          initial: 'undefined',
        },
        defaultValue: {
          from: '../ratingParts',
          name: 'toNullableNumber',
          input: 'unknown',
          type: 'number | null | undefined',
          initial: 'undefined',
        },
        min: {
          from: '../ratingParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    item: {
      hooks: { from: '../ratingParts', name: 'injectRatingItem' },
      transforms: {
        value: {
          from: '../ratingParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    value: {
      hooks: { from: '../ratingParts', name: 'injectRatingValue' },
      inputs: {
        children: {
          type: '((value: number | null, previewValue: number | null) => unknown) | undefined',
          initial: 'undefined',
          doc: "A function of the value and the hover preview (each `null` when there is none) whose result is the text (upstream's children function).",
        },
      },
    },
    clear: { hooks: { from: '../ratingParts', name: 'injectRatingClear' } },
    input: { skip: true },
  },
  editable: {
    root: {
      hooks: { from: '../editableParts', name: 'injectEditableRoot' },
      afterContent: { from: '../editableParts', name: 'appendEditableInputs' },
      payloads: { inputValue: 'value' },
      skipOptions: ['defaultInputValue'],
    },
    preview: { hooks: { from: '../editableParts', name: 'injectEditablePreview' } },
    input: {
      hooks: { from: '../editableParts', name: 'injectEditableInput' },
      host: { '[attr.id]': 'part.id()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    editTrigger: { hooks: { from: '../editableParts', name: 'injectEditableTrigger' } },
    submitTrigger: { hooks: { from: '../editableParts', name: 'injectEditableTrigger' } },
    cancelTrigger: { hooks: { from: '../editableParts', name: 'injectEditableTrigger' } },
    hiddenInput: { skip: true },
    nameInput: { skip: true },
    status: { skip: true },
  },
  toggle: {
    root: {
      class: 'Toggle',
      selector: 'hamurToggle',
      exportAs: 'hamurToggle',
      hooks: { from: '../toggleParent', name: 'injectToggleParent' },
      members: { isPressed: 'pressed', isDisabled: 'disabled' },
    },
  },
  'toggle-group': {
    root: {
      class: 'ToggleGroup',
      selector: 'hamurToggleGroup',
      exportAs: 'hamurToggleGroup',
      hooks: { from: '../toggleGroupParts', name: 'injectToggleGroup' },
      members: { isDisabled: 'disabled' },
      injected: { context: { from: '../toggleGroupParts', name: 'injectToggleGroupContext' } },
    },
  },
  accordion: {
    root: {
      generics: 'Value = any',
      hooks: { from: '../accordionParts', name: 'injectAccordionRoot' },
      providers: [{ from: '../accordionParts', name: 'provideAccordionRootContext' }],
      types: {
        value: "import('@hamur/ui-core').AccordionValue<Value>",
        defaultValue: "import('@hamur/ui-core').AccordionValue<Value>",
      },
      transforms: {
        keepMounted: {
          from: '../accordionParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        loopFocus: {
          from: '../accordionParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
      injected: {
        context: { from: '../accordionParts', name: 'injectAccordionRootValue' },
        currentValue: { from: '../accordionParts', name: 'injectAccordionCurrentValue' },
      },
    },
  },
  'accordion-item': {
    root: {
      class: 'AccordionItem',
      selector: 'hamurAccordionItem',
      exportAs: 'hamurAccordionItem',
      hooks: { from: '../accordionParts', name: 'injectAccordionItem' },
      providers: [{ from: '../accordionParts', name: 'provideAccordionItemContext' }],
      payloads: { onOpenChange: 'open' },
      types: { value: 'any' },
      members: { isOpen: 'open', isDisabled: 'disabled' },
      injected: {
        context: { from: '../accordionParts', name: 'injectAccordionItemValue' },
        itemValue: { from: '../accordionParts', name: 'injectItemValue', owner: true },
        itemState: { from: '../accordionParts', name: 'injectItemState', owner: true },
        mounted: { from: '../accordionParts', name: 'injectItemMounted', owner: true },
        transitionStatus: { from: '../accordionParts', name: 'injectItemTransitionStatus' },
        handleTrigger: { from: '../accordionParts', name: 'callItemApi', arg: "'toggle'" },
        setOpen: { from: '../accordionParts', name: 'callItemApi', arg: "'setOpen'" },
        setMounted: { from: '../accordionParts', name: 'callItemApi', arg: "'setMounted'" },
        onOpenChange: { from: '../accordionParts', name: 'injectItemOpenChange', owner: true },
        defaultPanelId: { from: '../accordionParts', name: 'injectDefaultPanelId' },
        panelId: { from: '../accordionParts', name: 'injectPanelId', owner: true },
        setPanelIdState: { from: '../accordionParts', name: 'injectSetPanelIdState' },
        triggerId: { from: '../accordionParts', name: 'injectItemTriggerId' },
      },
    },
    header: {
      class: 'AccordionHeader',
      selector: 'hamurAccordionHeader',
      exportAs: 'hamurAccordionHeader',
      hooks: { from: '../accordionParts', name: 'injectAccordionItemPart' },
    },
    trigger: {
      class: 'AccordionTrigger',
      selector: 'hamurAccordionTrigger',
      exportAs: 'hamurAccordionTrigger',
      hooks: { from: '../accordionParts', name: 'injectAccordionItemPart' },
      members: { isDisabled: 'disabled' },
      transforms: {
        disabled: {
          from: '../accordionParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
        id: {
          from: '../accordionParts',
          name: 'toId',
          input: 'string | undefined',
          type: 'string | undefined',
          initial: 'undefined',
        },
      },
    },
    panel: {
      class: 'AccordionPanel',
      selector: 'hamurAccordionPanel',
      exportAs: 'hamurAccordionPanel',
      hooks: { from: '../accordionParts', name: 'injectAccordionPanel' },
      transforms: {
        hiddenUntilFound: {
          from: '../accordionParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        keepMounted: {
          from: '../accordionParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        id: {
          from: '../accordionParts',
          name: 'toId',
          input: 'string | undefined',
          type: 'string | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  'scroll-area': {
    root: {
      hooks: { from: '../scrollAreaParts', name: 'injectScrollAreaRoot' },
      providers: [{ from: '../scrollAreaParts', name: 'provideScrollAreaRootContext' }],
      injected: { context: { from: '../scrollAreaParts', name: 'injectScrollAreaRootValue' } },
    },
    viewport: {
      hooks: { from: '../scrollAreaParts', name: 'injectScrollAreaViewport' },
      providers: [{ from: '../scrollAreaParts', name: 'provideScrollAreaViewportContext' }],
      injected: {
        context: { from: '../scrollAreaParts', name: 'injectScrollAreaViewportValue' },
      },
    },
    content: { hooks: { from: '../scrollAreaParts', name: 'injectScrollAreaContent' } },
    scrollbar: {
      hooks: { from: '../scrollAreaParts', name: 'injectScrollAreaScrollbar' },
      providers: [{ from: '../scrollAreaParts', name: 'provideScrollAreaScrollbarContext' }],
      injected: {
        context: { from: '../scrollAreaParts', name: 'injectScrollAreaScrollbarValue' },
      },
    },
    thumb: { hooks: { from: '../scrollAreaParts', name: 'injectScrollAreaThumb' } },
  },
  tabs: {
    root: {
      hooks: { from: '../tabsParts', name: 'injectTabsRoot' },
      providers: [
        { from: '../tabsParts', name: 'provideTabsRootContext' },
        { from: '../tabsParts', name: 'provideTabsComposite' },
      ],
      members: { tabActivationDirection: 'tabActivationDirection' },
      types: { value: 'any', defaultValue: 'any' },
      injected: {
        context: { from: '../tabsParts', name: 'injectTabsRootValue' },
        currentValue: { from: '../tabsParts', name: 'injectTabsCurrentValue' },
        getTabElementBySelectedValue: { from: '../tabsParts', name: 'injectTabElementGetter' },
      },
    },
    list: {
      hooks: { from: '../tabsParts', name: 'injectTabsList' },
      providers: [{ from: '../tabsParts', name: 'provideTabsListContext' }],
      injected: { context: { from: '../tabsParts', name: 'injectTabsListValue' } },
    },
    tab: {
      hooks: { from: '../tabsParts', name: 'injectTabsTab' },
      host: { '[attr.id]': 'part.id()' },
      members: { active: 'active' },
      injected: { tabId: { from: '../tabsParts', name: 'injectTabId', owner: true } },
      transforms: {
        disabled: {
          from: '../tabsParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
      },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    panel: {
      hooks: { from: '../tabsParts', name: 'injectTabsItem' },
      host: { '[attr.id]': 'part.id()' },
    },
    indicator: { hooks: { from: '../tabsParts', name: 'injectTabsIndicator' } },
  },
  toolbar: {
    root: {
      hooks: { from: '../toolbarParts', name: 'injectToolbarRoot' },
      providers: [
        { from: '../toolbarParts', name: 'provideToolbarContext' },
        { from: '../toolbarParts', name: 'provideToolbarComposite' },
      ],
      injected: { context: { from: '../toolbarParts', name: 'injectToolbarRootValue' } },
      transforms: {
        disabled: {
          from: '../toolbarParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
      },
    },
    group: {
      hooks: { from: '../toolbarParts', name: 'injectToolbarGroup' },
      providers: [{ from: '../toolbarParts', name: 'provideToolbarGroup' }],
      members: { isDisabled: 'disabled' },
      injected: { context: { from: '../toolbarParts', name: 'injectToolbarGroupValue' } },
    },
    button: {
      hooks: { from: '../toolbarParts', name: 'injectToolbarButton' },
      members: { isDisabled: 'disabled' },
    },
    input: {
      hooks: { from: '../toolbarParts', name: 'injectToolbarItem' },
      members: { isDisabled: 'disabled' },
    },
    link: { hooks: { from: '../toolbarParts', name: 'injectToolbarItem' } },
  },
  menubar: {
    root: {
      class: 'Menubar',
      selector: 'hamurMenubar',
      exportAs: 'hamurMenubar',
      hooks: { from: '../menubarParts', name: 'injectMenubarRoot' },
      providers: [
        { from: '../menubarParts', name: 'provideMenubarContext' },
        { from: '../menubarParts', name: 'provideMenubarTree' },
        { from: '../menubarParts', name: 'provideMenubarNode' },
        { from: '../menubarParts', name: 'provideMenubarList' },
        { from: '../menubarParts', name: 'provideMenubarComposite' },
      ],
      injected: {
        context: { from: '../menubarParts', name: 'injectMenubarContextValue' },
        tree: { from: '../menubarParts', name: 'injectMenubarTree' },
      },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined', doc: "The menubar's `id`." },
      },
    },
  },
  'radio-group': {
    root: {
      class: 'RadioGroup',
      selector: 'hamurRadioGroup',
      exportAs: 'hamurRadioGroup',
      hooks: { from: '../radioGroupParts', name: 'injectRadioGroup' },
      types: { value: 'any', defaultValue: 'any', inputRef: 'RefInput<HTMLInputElement>' },
      injected: { context: { from: '../radioGroupParts', name: 'injectRadioGroupContext' } },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined', doc: "The group's `id`." },
      },
    },
  },
  progress: {
    root: {
      hooks: { from: '../progressParts', name: 'injectProgressRoot' },
      injected: {
        formatLocale: { from: '../progressParts', name: 'injectProgressFormatLocale', owner: true },
        values: { from: '../progressParts', name: 'injectProgressValues', owner: true },
      },
      linked: { labelId: 'aria-labelledby' },
      afterContent: { from: '../../internals/range', name: 'appendPresentationText' },
      inputs: {
        getAriaValueText: {
          type: '((formattedValue: string, value: number | null) => string) | undefined',
          initial: 'undefined',
          doc: 'Returns the `aria-valuetext` for the formatted value and the raw value.',
        },
      },
      transforms: {
        value: {
          from: '../progressParts',
          name: 'toValue',
          input: 'number | string | null | undefined',
          type: 'number | null',
        },
        min: { from: '../progressParts', name: 'toMin', input: 'unknown', type: 'number' },
        max: { from: '../progressParts', name: 'toMax', input: 'unknown', type: 'number' },
      },
    },
    value: {
      hooks: { from: '../progressParts', name: 'injectProgressValue' },
      inputs: {
        children: {
          type: '((formattedValue: string | null, value: number | null) => string | null | undefined) | null',
          initial: 'null',
          doc: "A function that returns the text to show from the formatted value (`'indeterminate'` while there is no value) and the raw value. Upstream takes it as the element's children.",
        },
      },
    },
  },
  meter: {
    root: {
      hooks: { from: '../meterParts', name: 'injectMeterRoot' },
      injected: {
        formatLocale: { from: '../meterParts', name: 'injectMeterFormatLocale', owner: true },
        values: { from: '../meterParts', name: 'injectMeterValues', owner: true },
      },
      linked: { labelId: 'aria-labelledby' },
      afterContent: { from: '../../internals/range', name: 'appendPresentationText' },
      inputs: {
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string) | undefined',
          initial: 'undefined',
          doc: 'Returns the `aria-valuetext` for the formatted value and the raw value.',
        },
      },
      transforms: {
        value: {
          from: '../meterParts',
          name: 'toValue',
          input: 'number | string | null | undefined',
          type: 'number',
        },
        min: { from: '../meterParts', name: 'toMin', input: 'unknown', type: 'number' },
        max: { from: '../meterParts', name: 'toMax', input: 'unknown', type: 'number' },
      },
    },
    value: {
      hooks: { from: '../meterParts', name: 'injectMeterValue' },
      inputs: {
        children: {
          type: '((formattedValue: string, value: number) => string | null | undefined) | null',
          initial: 'null',
          doc: "A function that returns the text to show from the formatted value and the raw value. Upstream takes it as the element's children.",
        },
      },
    },
  },
  collapsible: {
    root: {
      hooks: { from: '../collapsibleParts', name: 'injectCollapsibleRoot' },
      members: { isOpen: 'open', isDisabled: 'disabled', transitionStatus: 'transitionStatus' },
      injected: {
        ɵdefaultInputs: { from: '../collapsibleParts', name: 'injectDefaults', owner: true },
        mounted: { from: '../collapsibleParts', name: 'injectMounted', owner: true },
        handleTrigger: { from: '../collapsibleParts', name: 'callApi', arg: "'toggle'" },
        setOpen: { from: '../collapsibleParts', name: 'callApi', arg: "'setOpen'" },
        setMounted: { from: '../collapsibleParts', name: 'callApi', arg: "'setMounted'" },
        onOpenChange: { from: '../collapsibleParts', name: 'injectOpenChange', owner: true },
        defaultPanelId: { from: '../collapsibleParts', name: 'injectDefaultPanelId' },
        panelId: { from: '../collapsibleParts', name: 'injectPanelId', owner: true },
        setPanelIdState: { from: '../collapsibleParts', name: 'injectSetPanelIdState' },
      },
      transforms: {
        defaultOpen: {
          from: '../collapsibleParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
        },
      },
    },
    trigger: {
      transforms: {
        disabled: {
          from: '../collapsibleParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    panel: {
      hooks: { from: '../collapsibleParts', name: 'injectCollapsiblePanel' },
      transforms: {
        hiddenUntilFound: {
          from: '../collapsibleParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        keepMounted: {
          from: '../collapsibleParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        id: {
          from: '../collapsibleParts',
          name: 'toId',
          input: 'string | undefined',
          type: 'string | undefined',
        },
      },
    },
  },
  avatar: {
    root: {
      members: { imageLoadingStatus: 'imageLoadingStatus' },
      injected: { setImageLoadingStatus: { from: '../avatarParts', name: 'injectSetStatus' } },
    },
    image: {
      hooks: { from: '../avatarParts', name: 'injectAvatarImage' },
      members: { imageLoadingStatus: 'imageLoadingStatus' },
      host: { alt: '' },
      types: { crossOrigin: 'string | null' },
    },
    fallback: { hooks: { from: '../avatarParts', name: 'injectAvatarFallback' } },
  },
  'direction-provider': {
    root: {
      class: 'DirectionProvider',
      selector: 'hamurDirectionProvider',
      exportAs: 'hamurDirectionProvider',
      types: { direction: "'ltr' | 'rtl'" },
    },
  },
  'csp-provider': {
    root: {
      class: 'CSPProvider',
      selector: 'hamurCSPProvider',
      exportAs: 'hamurCSPProvider',
    },
  },
  checkbox: {
    root: {
      hooks: { from: '../checkboxParts', name: 'injectCheckboxRoot' },
      members: { isChecked: 'checked', isDisabled: 'disabled', isIndeterminate: 'indeterminate' },
    },
  },
  'checkbox-group': {
    root: {
      class: 'CheckboxGroup',
      selector: 'hamurCheckboxGroup',
      exportAs: 'hamurCheckboxGroup',
      hooks: { from: '../checkboxGroupParts', name: 'injectCheckboxGroup' },
      members: { isDisabled: 'disabled' },
      injected: {
        context: { from: '../checkboxGroupParts', name: 'injectCheckboxGroupContext', owner: true },
      },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined', doc: "The group's `id`." },
      },
    },
  },
  slider: {
    root: {
      hooks: { from: '../sliderParts', name: 'injectSliderRoot' },
      members: { isDisabled: 'disabled' },
      inputs: {
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
      },
      injected: { ɵdefaultInputs: { from: '../sliderParts', name: 'injectDefaults', owner: true } },
      transforms: {
        min: { from: '../sliderParts', name: 'toMin', input: 'unknown', type: 'number' },
        max: { from: '../sliderParts', name: 'toMax', input: 'unknown', type: 'number' },
        step: { from: '../sliderParts', name: 'toStep', input: 'unknown', type: 'number' },
        largeStep: {
          from: '../sliderParts',
          name: 'toLargeStep',
          input: 'unknown',
          type: 'number',
        },
        minStepsBetweenValues: {
          from: '../sliderParts',
          name: 'toMinSteps',
          input: 'unknown',
          type: 'number',
        },
        thumbAlignment: {
          from: '../sliderParts',
          name: 'toAlignment',
          input: 'unknown',
          type: "'center' | 'edge' | 'edge-client-only' | undefined",
          initial: 'undefined',
        },
      },
    },
    value: {
      hooks: { from: '../sliderParts', name: 'injectSliderValue' },
      inputs: {
        children: {
          type: '((formattedValues: readonly string[], values: readonly number[]) => string | null | undefined) | null',
          initial: 'null',
          doc: 'A function that returns the text to show from the formatted values and the raw values.',
        },
        ariaLive: { type: 'string', initial: "'off'", alias: 'aria-live' },
      },
    },
    thumb: {
      hooks: { from: '../sliderParts', name: 'injectSliderThumb' },
      afterContent: { from: '../sliderParts', name: 'appendThumbInput' },
      own: ['key'],
      transforms: {
        index: {
          from: '../sliderParts',
          name: 'toIndex',
          input: 'number | string | null | undefined',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
      inputs: {
        ariaLabel: { type: 'string | undefined', initial: 'undefined', alias: 'aria-label' },
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
        ariaDescribedBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-describedby',
        },
        ariaValueText: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-valuetext',
        },
        getAriaLabel: {
          type: '((index: number) => string) | null | undefined',
          initial: 'undefined',
          doc: 'A function which returns a string value for the `aria-label` of the input.',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number, index: number) => string) | null | undefined',
          initial: 'undefined',
          doc: 'A function which returns a string value for the `aria-valuetext` of the input.',
        },
        id: { type: 'string | undefined', initial: 'undefined' },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the nested input element.',
        },
        tabIndex: {
          type: 'number | undefined',
          initial: 'undefined',
          transform: {
            from: '../sliderParts',
            name: 'toIndex',
            input: 'number | string | null | undefined',
          },
        },
      },
    },
    label: { hooks: { from: '../sliderParts', name: 'injectSliderLabel' } },
    input: { skip: true },
    track: {
      alsoSelectedBy: ['hamurMediaPlayerSeekTrack', 'hamurMediaPlayerVolumeTrack'],
    },
    control: {
      alsoSelectedBy: ['hamurMediaPlayerSeekControl', 'hamurMediaPlayerVolumeControl'],
    },
    indicator: {
      alsoSelectedBy: ['hamurMediaPlayerSeekIndicator', 'hamurMediaPlayerVolumeIndicator'],
    },
  },
  field: {
    root: {
      hooks: { from: '../fieldParts', name: 'injectFieldRoot' },
      providers: [{ from: '../fieldParts', name: 'provideFieldRoot' }],
      injected: {
        context: { from: '../fieldParts', name: 'injectFieldContextOf' },
        runValidation: { from: '../fieldParts', name: 'injectRunValidation' },
      },
      transforms: {
        invalid: {
          from: '../fieldParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        dirty: {
          from: '../fieldParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        touched: {
          from: '../fieldParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
      inputs: {
        validate: {
          type: "NonNullable<Options['validate']> | undefined",
          initial: 'undefined',
          doc: 'A function for custom validation.',
        },
        actionsRef: {
          type: 'RefInput<{ validate(): void }>',
          initial: 'undefined',
          doc: "Receives `{ validate }`, upstream's `actionsRef`.",
        },
      },
    },
    label: { hooks: { from: '../fieldParts', name: 'injectFieldLabel' } },
    description: { hooks: { from: '../fieldParts', name: 'injectFieldDescription' } },
    error: { hooks: { from: '../fieldParts', name: 'injectFieldError' } },
    item: {
      hooks: { from: '../fieldParts', name: 'injectFieldItem' },
      providers: [{ from: '../fieldParts', name: 'provideFieldItem' }],
      members: { isDisabled: 'disabled' },
    },
  },
  fieldset: {
    root: {
      hooks: { from: '../fieldsetParts', name: 'injectFieldsetRoot' },
      members: { isDisabled: 'disabled' },
      injected: { legendId: { from: '../fieldsetParts', name: 'injectLegendId' } },
    },
  },
  form: {
    root: {
      selector: 'hamurForm',
      exportAs: 'hamurForm',
      hooks: { from: '../formParts', name: 'injectFormRoot' },
      providers: [{ from: '../formParts', name: 'provideFormContext' }],
      payloads: { onFormSubmit: 'values' },
      injected: { validate: { from: '../formParts', name: 'injectValidate' } },
      inputs: {
        noValidate: {
          type: 'boolean',
          initial: 'true',
          transform: { from: '../formParts', name: 'toNoValidate', input: 'unknown' },
        },
        actionsRef: {
          type: 'RefInput<{ validate(fieldName?: string): void }>',
          initial: 'undefined',
          doc: "Receives `{ validate }`, upstream's `actionsRef`.",
        },
      },
    },
  },
  radio: {
    root: {
      hooks: { from: '../radioParts', name: 'injectRadioRoot' },
      members: { isChecked: 'checked', isDisabled: 'disabled' },
      transforms: {
        disabled: {
          from: '../radioParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
        readOnly: {
          from: '../radioParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
        required: {
          from: '../radioParts',
          name: 'toBoolean',
          input: 'unknown',
          type: 'boolean',
          initial: 'false',
        },
      },
    },
  },
  'number-field': {
    root: {
      hooks: { from: '../numberFieldParts', name: 'injectNumberFieldRoot' },
      transforms: {
        min: {
          from: '../numberFieldParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        max: {
          from: '../numberFieldParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        step: {
          from: '../numberFieldParts',
          name: 'toStep',
          input: 'unknown',
          type: "number | 'any'",
        },
        smallStep: {
          from: '../numberFieldParts',
          name: 'toSmallStep',
          input: 'unknown',
          type: 'number',
        },
        largeStep: {
          from: '../numberFieldParts',
          name: 'toLargeStep',
          input: 'unknown',
          type: 'number',
        },
      },
    },
    control: {
      class: 'NumberFieldInput',
      selector: 'hamurNumberFieldInput',
      exportAs: 'hamurNumberFieldInput',
      hooks: { from: '../numberFieldParts', name: 'injectNumberFieldInput' },
    },
    scrubArea: {
      providers: [{ from: '../numberFieldParts', name: 'provideScrubArea' }],
      transforms: {
        pixelSensitivity: {
          from: '../numberFieldParts',
          name: 'toPixelSensitivity',
          input: 'unknown',
          type: 'number',
        },
        teleportDistance: {
          from: '../numberFieldParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    scrubAreaCursor: {
      hooks: { from: '../numberFieldParts', name: 'injectScrubAreaCursor' },
    },
  },
  'otp-field': {
    root: {
      class: 'OTPFieldRoot',
      selector: 'hamurOtpFieldRoot',
      exportAs: 'hamurOtpFieldRoot',
      hooks: { from: '../otpFieldParts', name: 'injectOtpFieldRoot' },
      providers: [{ from: '../otpFieldParts', name: 'provideOtpList' }],
      payloads: { onValueComplete: 'value' },
      own: ['inputRef'],
      injected: { list: { from: '../otpFieldParts', name: 'injectOtpList' } },
      transforms: {
        length: { from: '../otpFieldParts', name: 'toLength', input: 'unknown', type: 'number' },
      },
      inputs: {
        normalizeValue: {
          type: '((value: string) => string) | undefined',
          initial: 'undefined',
          doc: 'Function that normalizes the OTP value after whitespace and `validationType` filtering.',
        },
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
      },
    },
    slot: {
      class: 'OTPFieldInput',
      selector: 'hamurOtpFieldInput',
      exportAs: 'hamurOtpFieldInput',
      hooks: { from: '../otpFieldParts', name: 'injectOtpFieldInput' },
      inputs: {
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
      },
    },
  },
  listbox: {
    root: {
      hooks: { from: '../listboxParts', name: 'injectListboxRoot' },
      providers: [
        { from: '../listboxParts', name: 'provideListboxVirtualizerHost' },
        { from: '../listboxParts', name: 'provideListboxContext' },
      ],
      members: { empty: 'empty' },
      injected: { context: { from: '../listboxParts', name: 'injectListboxContextValue' } },
      getters: {
        controller: {
          from: '../listboxParts',
          name: 'injectListboxController',
          type: "import('@hamur/ui-dom/listbox').ListboxController",
        },
      },
      types: {
        value: 'any',
        defaultValue: 'any',
        highlightedValue: 'any',
        items: 'readonly any[]',
        inputRef: 'RefInput<HTMLInputElement>',
        onHighlightChange: 'any',
      },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined' },
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if an item value matches the current value.',
        },
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an object item value to the string a form submits.',
        },
        itemToStringLabel: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an object item to the text typeahead matches. Only used with `virtualized`.',
        },
        isItemDisabled: {
          type: '((itemValue: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item that is not mounted is disabled. Only used with `virtualized`.',
        },
      },
    },
    item: {
      hooks: { from: '../listboxParts', name: 'injectListboxItem' },
      providers: [{ from: '../listboxParts', name: 'provideListboxItemContext' }],
      host: { '[attr.id]': 'id()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      injected: { context: { from: '../listboxParts', name: 'injectListboxItemContextValue' } },
    },
    itemIndicator: {
      hooks: { from: '../listboxParts', name: 'injectListboxItemIndicator' },
      afterContent: { from: '../listboxParts', name: 'appendCheckMark' },
      transforms: {
        keepMounted: {
          from: '../listboxParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    group: {
      hooks: { from: '../listboxParts', name: 'injectListboxGroup' },
      providers: [{ from: '../listboxParts', name: 'provideListboxGroupContext' }],
      injected: { context: { from: '../listboxParts', name: 'injectListboxGroupContextValue' } },
    },
    groupLabel: {
      host: { '[attr.id]': 'resolvedId()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      injected: {
        resolvedId: { from: '../listboxParts', name: 'injectListboxGroupLabelId', owner: true },
      },
    },
  },
  select: {
    root: {
      hooks: { from: '../selectParts', name: 'injectSelectRoot' },
      providers: [{ from: '../selectParts', name: 'provideSelectRoot' }],
      injected: {
        currentValue: { from: '../selectParts', name: 'injectSelectCurrentValue', owner: true },
        context: { from: '../selectParts', name: 'injectSelectRootContextValue' },
      },
      types: {
        value: 'any',
        defaultValue: 'any',
        items: "import('../types').SelectItems",
        actionsRef: "{ current: import('../types').SelectRootActions | null }",
      },
      inputs: {
        inputRef: { type: 'RefInput<HTMLInputElement>', initial: 'undefined' },
        itemToStringLabel: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
        },
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
        },
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
        },
        isItemDisabled: {
          type: '((itemValue: any, index: number) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).',
        },
      },
    },
    trigger: {
      hooks: { from: '../selectParts', name: 'injectSelectTrigger' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    value: {
      hooks: { from: '../selectParts', name: 'injectSelectValue' },
      inputs: {
        children: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'A function that returns content to format the selected value, or the content itself.',
        },
        placeholder: {
          type: 'unknown',
          initial: 'undefined',
          doc: 'The placeholder to display when no value is selected.',
        },
      },
    },
    icon: { afterContent: { from: '../selectParts', name: 'appendIconMark' } },
    separator: { skip: true },
    itemText: { hooks: { from: '../selectParts', name: 'injectSelectItemText' } },
    label: { hooks: { from: '../selectParts', name: 'injectSelectLabel' } },
    item: {
      hooks: { from: '../selectParts', name: 'injectSelectItem' },
      providers: [{ from: '../selectParts', name: 'provideSelectItemContext' }],
      injected: { context: { from: '../selectParts', name: 'injectSelectItemContextValue' } },
    },
    itemIndicator: {
      hooks: { from: '../selectParts', name: 'injectSelectItemIndicator' },
      afterContent: { from: '../selectParts', name: 'appendCheckMark' },
      transforms: {
        keepMounted: {
          from: '../selectParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    group: {
      hooks: { from: '../selectParts', name: 'injectSelectGroup' },
      providers: [{ from: '../selectParts', name: 'provideSelectGroupContext' }],
      injected: { context: { from: '../selectParts', name: 'injectSelectGroupContextValue' } },
    },
    groupLabel: {
      host: { '[attr.id]': 'resolvedId()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      injected: {
        resolvedId: { from: '../selectParts', name: 'injectSelectGroupLabelId', owner: true },
      },
    },
    scrollUpArrow: {
      class: 'SelectScrollUpArrow',
      selector: 'hamurSelectScrollUpArrow',
      exportAs: 'hamurSelectScrollUpArrow',
      hooks: { from: '../selectParts', name: 'injectSelectScrollArrow' },
      afterContent: { from: '../selectParts', name: 'appendUpArrowMark' },
      transforms: {
        keepMounted: {
          from: '../selectParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    scrollDownArrow: {
      class: 'SelectScrollDownArrow',
      selector: 'hamurSelectScrollDownArrow',
      exportAs: 'hamurSelectScrollDownArrow',
      hooks: { from: '../selectParts', name: 'injectSelectScrollArrow' },
      afterContent: { from: '../selectParts', name: 'appendDownArrowMark' },
      transforms: {
        keepMounted: {
          from: '../selectParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    input: { skip: true },
  },
  combobox: {
    root: {
      hooks: comboboxHook('injectComboboxRoot'),
      providers: [comboboxHook('provideComboboxRoot')],
      types: {
        value: 'any',
        defaultValue: 'any',
        items: 'any',
        filteredItems: 'readonly any[]',
        filter: '((item: any, query: string, toString?: any) => boolean) | null',
        actionsRef: "{ current: import('../types').ComboboxRootActions | null }",
      },
      payloads: { inputValue: 'value' },
      transforms: {
        autoHighlight: {
          ...comboboxHook('toAutoHighlight'),
          input: 'unknown',
          type: "boolean | 'always' | 'input-change'",
        },
      },
      inputs: {
        ...COMBOBOX_ROOT_INPUTS,
        itemToStringLabel: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
        },
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
        },
      },
    },
    input: withPhoneInput(
      'Search',
      shared('Input', { hooks: comboboxHook('injectComboboxInput'), inputs: ID_INPUT }),
      'Input',
    ),
    trigger: shared('Trigger', {
      hooks: comboboxHook('injectComboboxTrigger'),
      inputs: ID_INPUT,
      host: { '[attr.id]': 'part.id()' },
    }),
    inputGroup: shared('InputGroup'),
    clear: shared('Clear', {
      hooks: comboboxHook('injectComboboxClear'),
      afterContent: comboboxHook('appendClearMark'),
    }),
    status: withPhoneInput(
      'Status',
      shared('Status', { hooks: comboboxHook('injectComboboxStatus') }),
    ),
    empty: withPhoneInput(
      'Empty',
      sharedWithMentionInput('Empty', { hooks: comboboxHook('injectComboboxEmpty') }),
    ),
    label: { hooks: comboboxHook('injectComboboxLabel') },
    icon: withPhoneInput('Icon', shared('Icon', { afterContent: comboboxHook('appendIconMark') })),
    portal: withPhoneInput('Portal', sharedWithMentionInput('Portal')),
    backdrop: shared('Backdrop'),
    positioner: withPhoneInput('Positioner', shared('Positioner')),
    popup: withPhoneInput('Popup', sharedWithMentionInput('Popup')),
    arrow: sharedWithMentionInput('Arrow'),
    list: withPhoneInput(
      'List',
      sharedWithMentionInput('List', {
        hooks: comboboxHook('injectComboboxList'),
        inputs: { children: { type: 'unknown', initial: 'undefined' } },
      }),
    ),
    item: withPhoneInput(
      'Item',
      sharedWithMentionInput('Item', {
        hooks: comboboxHook('injectComboboxItem'),
        providers: [comboboxHook('provideComboboxItemContext')],
        host: {
          '[attr.aria-posinset]': "part.attr('aria-posinset')",
          '[attr.aria-setsize]': "part.attr('aria-setsize')",
          '[attr.data-region]': "part.attr('data-region')",
        },
        inputs: { index: { type: 'number | undefined', initial: 'undefined' } },
      }),
    ),
    itemIndicator: withPhoneInput('ItemIndicator', {
      hooks: comboboxHook('injectComboboxItemIndicator'),
      afterContent: comboboxHook('appendCheckMark'),
    }),
    group: withPhoneInput(
      'Group',
      sharedWithMentionInput('Group', {
        hooks: comboboxHook('injectComboboxGroup'),
        providers: [comboboxHook('provideComboboxGroupContext')],
        inputs: { items: { type: 'readonly any[] | undefined', initial: 'undefined' } },
      }),
    ),
    groupLabel: withPhoneInput(
      'GroupLabel',
      sharedWithMentionInput('GroupLabel', {
        host: { '[attr.id]': 'resolvedId()' },
        inputs: ID_INPUT,
        injected: { resolvedId: { ...comboboxHook('injectComboboxGroupLabelId'), owner: true } },
      }),
    ),
    row: sharedWithMentionInput('Row', { providers: [comboboxHook('provideComboboxRowContext')] }),
    separator: { skip: true },
    hiddenInput: { skip: true },
    value: { skip: true },
    chip: { providers: [comboboxHook('provideComboboxChipContext')], own: ['disabled'] },
    chipRemove: { hooks: comboboxHook('injectComboboxChipRemove') },
  },
  autocomplete: {
    root: {
      hooks: fromCombobox('injectAutocompleteRoot'),
      providers: [fromCombobox('provideComboboxRoot')],
      injected: {
        ɵdefaultInputs: { ...fromCombobox('injectAutocompleteDefaultInputs'), owner: true },
      },
      types: {
        value: 'any',
        defaultValue: 'any',
        items: 'any',
        filteredItems: 'readonly any[]',
        filter: '((item: any, query: string, toString?: any) => boolean) | null',
        actionsRef: "{ current: import('../types').AutocompleteRootActions | null }",
      },
      transforms: {
        inline: {
          ...fromCombobox('toOptionalBoolean'),
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        autoHighlight: {
          ...fromCombobox('toOptionalAutoHighlight'),
          input: 'unknown',
          type: "boolean | 'always' | undefined",
          initial: 'undefined',
        },
      },
      skipOptions: ['autoComplete', 'isItemEqualToValue'],
      inputs: {
        inputRef: COMBOBOX_ROOT_INPUTS.inputRef,
        isItemDisabled: COMBOBOX_ROOT_INPUTS.isItemDisabled,
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
        },
      },
    },
    value: { skip: true },
    input: { skip: true },
    trigger: { skip: true },
    inputGroup: { skip: true },
    clear: { skip: true },
    status: { skip: true },
    empty: { skip: true },
    label: { skip: true },
    icon: { skip: true },
    portal: { skip: true },
    backdrop: { skip: true },
    positioner: { skip: true },
    popup: { skip: true },
    arrow: { skip: true },
    list: { skip: true },
    item: { skip: true },
    group: { skip: true },
    groupLabel: { skip: true },
    row: { skip: true },
    separator: { skip: true },
    itemIndicator: { skip: true },
    hiddenInput: { skip: true },
  },
  'navigation-menu': {
    root: {
      hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuRoot' },
      providers: [{ from: '../navigationMenuParts', name: 'provideNavigationMenuNode' }],
      members: { open: 'open' },
      types: {
        actionsRef: "{ current: import('../types').NavigationMenuRootActions | null }",
        onValueChange: "import('../types').NavigationMenuValueChangeEvent",
      },
    },
    list: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuList' } },
    item: {
      hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuItem' },
      providers: [{ from: '../navigationMenuParts', name: 'provideNavigationMenuItem' }],
      inputs: {
        value: {
          type: 'any',
          initial: 'undefined',
          doc: 'The value that identifies the item. Defaults to a generated id.',
        },
      },
    },
    trigger: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuTrigger' } },
    icon: {
      hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuIcon' },
      afterContent: { from: '../navigationMenuParts', name: 'appendDownMark' },
    },
    content: {
      hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuContent' },
      providers: [{ from: '../navigationMenuParts', name: 'provideNavigationMenuContent' }],
    },
    link: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuLink' } },
    portal: {
      injected: {
        context: {
          from: '../navigationMenuParts',
          name: 'injectNavigationMenuPortalContext',
          owner: true,
        },
      },
    },
    positioner: {
      hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuPositioner' },
    },
    popup: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuPart' } },
    viewport: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuViewport' } },
    backdrop: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuPart' } },
    arrow: { hooks: { from: '../navigationMenuParts', name: 'injectNavigationMenuArrow' } },
  },
  menu: {
    root: {
      hooks: { from: '../menuParts', name: 'injectMenuRoot' },
      providers: [{ from: '../menuParts', name: 'provideMenuRoot' }],
      skipOptions: ['filter'],
      injected: { context: { from: '../menuParts', name: 'injectMenuRootContextValue' } },
      payloads: { onItemHighlighted: 'item' },
      types: { actionsRef: "{ current: import('../types').MenuRootActions | null }" },
    },
    trigger: {
      hooks: { from: '../menuParts', name: 'injectMenuTrigger' },
      transforms: {
        openOnHover: {
          from: '../menuParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    portal: {
      injected: {
        context: { from: '../menuParts', name: 'injectMenuPortalContext', owner: true },
      },
    },
    positioner: {
      injected: { node: { from: '../menuParts', name: 'injectMenuPositionerNode' } },
    },
    popup: {
      hooks: { from: '../menuParts', name: 'injectMenuPopup' },
      own: ['initialFocus'],
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    list: { hooks: { from: '../menuParts', name: 'injectMenuList' } },
    item: {
      hooks: { from: '../menuParts', name: 'injectMenuItem' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    linkItem: {
      hooks: { from: '../menuParts', name: 'injectMenuItem' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    checkboxItem: {
      hooks: { from: '../menuParts', name: 'injectMenuCheckboxItem' },
      outputs: { checkedChange: "import('../types').MenuCheckedChangeEvent" },
      providers: [{ from: '../menuParts', name: 'provideMenuItemContext' }],
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      payloads: { onCheckedChange: 'checked' },
    },
    radioItem: {
      hooks: { from: '../menuParts', name: 'injectMenuRadioItem' },
      providers: [{ from: '../menuParts', name: 'provideMenuItemContext' }],
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    checkboxItemIndicator: {
      hooks: { from: '../menuParts', name: 'injectMenuCheckboxItemIndicator' },
      transforms: {
        keepMounted: {
          from: '../menuParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    radioItemIndicator: {
      hooks: { from: '../menuParts', name: 'injectMenuRadioItemIndicator' },
      transforms: {
        keepMounted: {
          from: '../menuParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    radioGroup: {
      hooks: { from: '../menuParts', name: 'injectMenuRadioGroup' },
      outputs: { valueChange: "import('../types').MenuValueChangeEvent" },
      providers: [{ from: '../menuParts', name: 'provideMenuGroup' }],
      payloads: { onValueChange: 'value' },
    },
    group: {
      hooks: { from: '../menuParts', name: 'injectMenuGroup' },
      providers: [{ from: '../menuParts', name: 'provideMenuGroup' }],
    },
    groupLabel: {
      hooks: { from: '../menuParts', name: 'injectMenuGroupLabel' },
      host: { '[attr.id]': 'resolvedId()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
      injected: {
        resolvedId: { from: '../menuParts', name: 'injectMenuGroupLabelId', owner: true },
      },
    },
    submenuTrigger: {
      hooks: { from: '../menuParts', name: 'injectMenuSubmenuTrigger' },
      transforms: {
        openOnHover: {
          from: '../menuParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    input: { hooks: { from: '../menuParts', name: 'injectMenuInput' } },
    clear: { hooks: { from: '../menuParts', name: 'injectMenuClear' } },
    empty: { hooks: { from: '../menuParts', name: 'injectMenuEmpty' } },
  },
  'context-menu': {
    root: {
      hooks: { from: '../contextMenuParts', name: 'injectContextMenuRoot' },
      providers: [{ from: '../../menu', name: 'provideMenuRoot' }],
      skipOptions: ['filter', 'modal', 'handle', 'triggerId', 'defaultTriggerId'],
      types: { actionsRef: "{ current: import('../types').ContextMenuRootActions | null }" },
    },
    trigger: {
      hooks: { from: '../contextMenuParts', name: 'injectContextMenuTrigger' },
    },
    portal: { skip: true },
    positioner: { skip: true },
    popup: { skip: true },
    arrow: { skip: true },
    backdrop: { skip: true },
    viewport: { skip: true },
    item: { skip: true },
    linkItem: { skip: true },
    checkboxItem: { skip: true },
    checkboxItemIndicator: { skip: true },
    radioGroup: { skip: true },
    radioItem: { skip: true },
    radioItemIndicator: { skip: true },
    group: { skip: true },
    groupLabel: { skip: true },
    submenuTrigger: { skip: true },
    list: { skip: true },
    input: { skip: true },
    clear: { skip: true },
    empty: { skip: true },
  },
  'overflow-list': {
    root: {
      hooks: { from: '../overflowListParts', name: 'injectOverflowListRoot' },
      afterContent: { from: '../overflowListParts', name: 'appendOverflowListScript' },
      skipOptions: ['onHiddenItemsChange'],
      inputs: {
        onHiddenItemsChange: {
          type: "Options['onHiddenItemsChange']",
          initial: 'undefined',
          doc: 'Called when the set of hidden Items changes, with the hidden Items in DOM order.',
        },
      },
      transforms: {
        orientation: {
          from: '../overflowListParts',
          name: 'toOrientation',
          input: "'horizontal' | 'vertical' | undefined",
          type: "'horizontal' | 'vertical'",
        },
        collapseFrom: {
          from: '../overflowListParts',
          name: 'toCollapseFrom',
          input: "'start' | 'end' | undefined",
          type: "'start' | 'end'",
        },
        maxVisibleItems: {
          from: '../overflowListParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
      injected: {
        hiddenItems: { from: '../overflowListParts', name: 'injectHiddenItems' },
        actions: { from: '../overflowListParts', name: 'injectOverflowListActions' },
      },
    },
    item: {
      hooks: { from: '../overflowListParts', name: 'injectOverflowListItem' },
      transforms: {
        priority: {
          from: '../overflowListParts',
          name: 'toPriority',
          input: 'unknown',
          type: 'number',
        },
      },
    },
  },
  timer: {
    root: {
      hooks: { from: '../timerParts', name: 'injectTimerRoot' },
      afterContent: { from: '../timerParts', name: 'appendTimerStatus' },
      skipOptions: ['now'],
      inputs: {
        now: {
          type: '(() => number) | undefined',
          initial: 'undefined',
          doc: 'The clock, read on every tick and action.',
        },
      },
      types: {
        onTick: "import('@hamur/ui-core').TimerTime",
        onComplete: "import('@hamur/ui-core').TimerCompleteEventDetails",
      },
      payloads: { onComplete: 'details' },
      transforms: {
        duration: {
          from: '../timerParts',
          name: 'toDuration',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        interval: {
          from: '../timerParts',
          name: 'toInterval',
          input: 'unknown',
          type: 'number',
        },
      },
      injected: {
        formatted: { from: '../timerParts', name: 'injectTimerFormatted' },
        time: { from: '../timerParts', name: 'injectTimerTime' },
      },
    },
    label: { hooks: { from: '../timerParts', name: 'injectTimerPart' } },
    value: {
      hooks: { from: '../timerParts', name: 'injectTimerValue' },
      afterContent: { from: '../timerParts', name: 'appendTimerValue' },
    },
    valueSpoken: { skip: true },
    valueDrawn: { skip: true },
    segment: { hooks: { from: '../timerParts', name: 'injectTimerSegment' } },
    segmentLabel: { hooks: { from: '../timerParts', name: 'injectTimerSegmentLabel' } },
    separator: { hooks: { from: '../timerParts', name: 'injectTimerSeparator' } },
    trigger: {
      hooks: { from: '../timerParts', name: 'injectTimerTrigger' },
      transforms: {
        amount: { from: '../timerParts', name: 'toAmount', input: 'unknown', type: 'number' },
      },
    },
    status: { skip: true },
  },
  stepper: {
    root: {
      hooks: { from: '../stepperParts', name: 'injectStepperRoot' },
      providers: [{ from: '../context', name: 'provideStepperRootContext' }],
      skipOptions: ['getStepHref'],
      inputs: {
        getStepHref: {
          type: '((value: any) => string) | undefined',
          initial: 'undefined',
          doc: "`'list'` only: the `href` of each step. Apply the Triggers to `a` elements.",
        },
      },
      transforms: {
        pattern: {
          from: '../stepperParts',
          name: 'toPattern',
          input: "'list' | 'tabs' | undefined",
          type: "'list' | 'tabs'",
        },
        orientation: {
          from: '../stepperParts',
          name: 'toOrientation',
          input: "'horizontal' | 'vertical' | undefined",
          type: "'horizontal' | 'vertical'",
        },
        linear: { from: '../stepperParts', name: 'toLinear', input: 'unknown', type: 'boolean' },
      },
    },
    status: { skip: true },
    next: { hooks: { from: '../stepperParts', name: 'injectStepperNavigation' } },
    previous: { hooks: { from: '../stepperParts', name: 'injectStepperNavigation' } },
    list: {
      hooks: { from: '../stepperParts', name: 'injectStepperList' },
      providers: [
        { from: '../stepperParts', name: 'provideStepperComposite' },
        { from: '../stepperParts', name: 'provideStepperCompositeList' },
      ],
    },
    item: {
      hooks: { from: '../stepperParts', name: 'injectStepperItem' },
      providers: [{ from: '../context', name: 'provideStepperItemContext' }],
      transforms: {
        completed: {
          from: '../stepperParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        invalid: {
          from: '../stepperParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    trigger: {
      hooks: { from: '../stepperParts', name: 'injectStepperTrigger' },
      slot: { from: '../stepperParts', name: 'stepperTriggerSlot' },
      host: { '[attr.id]': 'part.id()', '[attr.href]': "part.attr('href')" },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    link: { skip: true },
    indicator: { hooks: { from: '../stepperParts', name: 'injectStepperIndicator' } },
    title: {
      hooks: { from: '../stepperParts', name: 'injectStepperTitle' },
      host: { '[attr.id]': 'part.id()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    titleState: { skip: true },
    description: {
      hooks: { from: '../stepperParts', name: 'injectStepperDescription' },
      host: { '[attr.id]': 'part.id()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    separator: { hooks: { from: '../stepperParts', name: 'injectStepperItemPart' } },
    panel: {
      hooks: { from: '../stepperParts', name: 'injectStepperPanel' },
      host: { '[attr.id]': 'part.id()' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    value: {
      hooks: { from: '../stepperParts', name: 'injectStepperValue' },
      inputs: {
        children: {
          type: "((values: import('../stepperParts').StepperValueValues) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the current step's position, the number of steps, its value and its title whose result is the text. In a template, read `values()`.",
        },
      },
      injected: { values: { from: '../stepperParts', name: 'injectStepperValues' } },
    },
  },
  carousel: {
    root: {
      hooks: { from: '../carouselParts', name: 'injectCarouselRoot' },
      outputs: { valueChange: "import('../index').CarouselValueChangeEvent" },
      injected: {
        ɵdefaultInputs: { from: '../carouselParts', name: 'injectDefaults', owner: true },
      },
      transforms: {
        value: {
          from: '../carouselParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        defaultValue: {
          from: '../carouselParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        playing: {
          from: '../carouselParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultPlaying: {
          from: '../carouselParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        mouseDrag: {
          from: '../carouselParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        orientation: {
          from: '../carouselParts',
          name: 'toOrientation',
          input: "'horizontal' | 'vertical' | undefined",
          type: "'horizontal' | 'vertical'",
        },
        align: {
          from: '../carouselParts',
          name: 'toAlign',
          input: "'start' | 'center' | 'end' | undefined",
          type: "'start' | 'center' | 'end'",
        },
        snapType: {
          from: '../carouselParts',
          name: 'toSnapType',
          input: "'mandatory' | 'proximity' | undefined",
          type: "'mandatory' | 'proximity'",
        },
        offscreenSlides: {
          from: '../carouselParts',
          name: 'toOffscreenSlides',
          input: "'inert' | 'interactive' | undefined",
          type: "'inert' | 'interactive'",
        },
        scrollBehavior: {
          from: '../carouselParts',
          name: 'toScrollBehavior',
          input: "'smooth' | 'instant' | undefined",
          type: "'smooth' | 'instant'",
        },
        slidesPerMove: {
          from: '../carouselParts',
          name: 'toSlidesPerMove',
          input: 'unknown',
          type: "NonNullable<Options['slidesPerMove']>",
        },
        autoplayInterval: {
          from: '../carouselParts',
          name: 'toAutoplayInterval',
          input: 'unknown',
          type: 'number',
        },
      },
      payloads: { onValueChangeComplete: 'value' },
      types: { onValueChangeComplete: 'number' },
    },
    viewport: { hooks: { from: '../carouselParts', name: 'injectCarouselViewport' } },
    slide: {
      hooks: { from: '../carouselParts', name: 'injectCarouselSlide' },
      inputs: { id: { type: 'string | undefined', initial: 'undefined' } },
    },
    previous: {
      hooks: { from: '../carouselParts', name: 'injectCarouselControl' },
      transforms: {
        nativeButton: {
          from: '../carouselParts',
          name: 'toNativeButton',
          input: 'unknown',
          type: 'boolean',
        },
        focusableWhenDisabled: {
          from: '../carouselParts',
          name: 'toFocusableWhenDisabled',
          input: 'unknown',
          type: 'boolean',
        },
      },
    },
    next: {
      hooks: { from: '../carouselParts', name: 'injectCarouselControl' },
      transforms: {
        nativeButton: {
          from: '../carouselParts',
          name: 'toNativeButton',
          input: 'unknown',
          type: 'boolean',
        },
        focusableWhenDisabled: {
          from: '../carouselParts',
          name: 'toFocusableWhenDisabled',
          input: 'unknown',
          type: 'boolean',
        },
      },
    },
    autoplayControl: {
      hooks: { from: '../carouselParts', name: 'injectCarouselAutoplayControl' },
      transforms: {
        nativeButton: {
          from: '../carouselParts',
          name: 'toNativeButton',
          input: 'unknown',
          type: 'boolean',
        },
      },
    },
    tabList: {
      hooks: { from: '../carouselParts', name: 'injectCarouselTabList' },
      transforms: {
        activateOnFocus: {
          from: '../carouselParts',
          name: 'toActivateOnFocus',
          input: 'unknown',
          type: 'boolean',
        },
        loopFocus: {
          from: '../carouselParts',
          name: 'toLoopFocus',
          input: 'unknown',
          type: 'boolean',
        },
      },
      inputs: {
        children: {
          type: "((page: import('../carouselParts').CarouselTabListPage, index: number) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of each page whose results are the tabs (upstream's children function). In a template, loop over `pages()` instead.",
        },
      },
      injected: { pages: { from: '../carouselParts', name: 'injectCarouselPages' } },
    },
    tab: {
      hooks: { from: '../carouselParts', name: 'injectCarouselTab' },
      transforms: {
        page: {
          from: '../carouselParts',
          name: 'toPage',
          input: 'unknown',
          type: 'number',
        },
        nativeButton: {
          from: '../carouselParts',
          name: 'toNativeButton',
          input: 'unknown',
          type: 'boolean',
        },
      },
    },
    value: {
      hooks: { from: '../carouselParts', name: 'injectCarouselValue' },
      inputs: {
        children: {
          type: "((state: import('../carouselParts').CarouselValueValues) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the current slide, the current page and the page count whose result is the text (upstream's children function). In a template, read `values()` instead.",
        },
      },
      injected: { values: { from: '../carouselParts', name: 'injectCarouselValues' } },
    },
  },
  marquee: {
    root: {
      hooks: { from: '../marqueeParts', name: 'injectMarqueeRoot' },
      transforms: {
        playing: {
          from: '../marqueeParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultPlaying: {
          from: '../marqueeParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        speed: {
          from: '../marqueeParts',
          name: 'toSpeed',
          input: 'unknown',
          type: 'number',
        },
        loopCount: {
          from: '../marqueeParts',
          name: 'toLoopCount',
          input: 'unknown',
          type: 'number',
        },
      },
      payloads: { onLoopComplete: 'count', onComplete: 'count' },
      types: { onLoopComplete: 'number', onComplete: 'void' },
    },
    playControl: {
      hooks: { from: '../marqueeParts', name: 'injectMarqueePlayControl' },
      transforms: {
        nativeButton: {
          from: '../marqueeParts',
          name: 'toNativeButton',
          input: 'unknown',
          type: 'boolean',
        },
      },
    },
    viewport: {
      hooks: { from: '../marqueeParts', name: 'injectMarqueeViewport' },
      providers: [{ from: '../marqueeParts', name: 'provideMarqueeViewport' }],
    },
    content: {
      class: 'MarqueeContentElement',
      selector: 'hamurMarqueeContentElement',
      hooks: { from: '../marqueeParts', name: 'injectMarqueeContentElement' },
      inputs: {
        props: {
          type: "import('../marqueeParts').MarqueeContentProps | null | undefined",
          initial: 'undefined',
          alias: 'hamurMarqueeContentElement',
        },
      },
    },
  },
  'angle-slider': {
    root: {
      hooks: { from: '../angleSliderParts', name: 'injectAngleSliderRoot' },
      members: { isDisabled: 'disabled', snappedValue: 'value', dragging: 'dragging' },
      inputs: {
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
      },
      transforms: {
        value: {
          from: '../angleSliderParts',
          name: 'toValue',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        defaultValue: {
          from: '../angleSliderParts',
          name: 'toDefaultValue',
          input: 'unknown',
          type: 'number',
          initial: '0',
        },
        step: { from: '../angleSliderParts', name: 'toStep', input: 'unknown', type: 'number' },
        largeStep: {
          from: '../angleSliderParts',
          name: 'toLargeStep',
          input: 'unknown',
          type: 'number',
        },
      },
    },
    label: { hooks: { from: '../angleSliderParts', name: 'injectAngleSliderLabel' } },
    value: {
      hooks: { from: '../angleSliderParts', name: 'injectAngleSliderValue' },
      inputs: {
        children: {
          type: '((formattedValue: string, value: number) => string | null | undefined) | null',
          initial: 'null',
          doc: 'Replaces the text: receives the formatted value and the value in degrees.',
        },
        ariaLive: { type: 'string | undefined', initial: 'undefined', alias: 'aria-live' },
      },
    },
    marker: {
      hooks: { from: '../angleSliderParts', name: 'injectAngleSliderMarker' },
      own: ['value'],
      inputs: {
        value: {
          type: 'number',
          initial: 'undefined',
          required: true,
          transform: {
            from: '../angleSliderParts',
            name: 'toMarkerValue',
            input: 'number | string',
          },
          doc: "The marker's place in degrees, normalised into one turn.",
        },
      },
    },
    thumb: {
      hooks: { from: '../angleSliderParts', name: 'injectAngleSliderThumb' },
      afterContent: { from: '../angleSliderParts', name: 'appendAngleSliderThumbInput' },
      inputs: {
        ariaLabel: { type: 'string | undefined', initial: 'undefined', alias: 'aria-label' },
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
        ariaDescribedBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-describedby',
        },
        ariaValueText: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-valuetext',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string) | null | undefined',
          initial: 'undefined',
          doc: 'Returns the input\'s `aria-valuetext` from the visible text ("90°") and the value. By default the value is spelled with the long unit ("90 degrees").',
        },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the nested input element.',
        },
        tabIndex: {
          type: 'number | undefined',
          initial: 'undefined',
          transform: {
            from: '../angleSliderParts',
            name: 'toTabIndex',
            input: 'number | string | null | undefined',
          },
        },
      },
    },
    input: { skip: true },
  },
  stories: {
    root: {
      hooks: { from: '../storiesParts', name: 'injectStoriesRoot' },
      transforms: {
        count: { from: '../storiesParts', name: 'toNumber', input: 'unknown', type: 'number' },
        value: {
          from: '../storiesParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        defaultValue: {
          from: '../storiesParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        playing: {
          from: '../storiesParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultPlaying: {
          from: '../storiesParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        muted: {
          from: '../storiesParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultMuted: {
          from: '../storiesParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
      payloads: { onComplete: 'details' },
      types: {
        onComplete: "import('@hamur/ui-core').StoriesCompleteEventDetails",
        onStartReached: "import('@hamur/ui-core').StoriesStartReachedEventDetails",
      },
    },
    progressSegment: {
      transforms: {
        index: { from: '../storiesParts', name: 'toNumber', input: 'unknown', type: 'number' },
      },
    },
    item: {
      transforms: {
        index: { from: '../storiesParts', name: 'toNumber', input: 'unknown', type: 'number' },
        duration: {
          from: '../storiesParts',
          name: 'toOptionalNumber',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    autoplayControl: { transforms: { nativeButton: defaultTrueBoolean } },
    muteButton: { transforms: { nativeButton: defaultTrueBoolean } },
    previous: { transforms: { nativeButton: defaultTrueBoolean } },
    next: { transforms: { nativeButton: defaultTrueBoolean } },
  },
  'image-compare': {
    root: {
      hooks: { from: '../imageCompareParts', name: 'injectImageCompareRoot' },
      transforms: {
        value: {
          from: '../imageCompareParts',
          name: 'toValue',
          input: 'unknown',
          type: 'number | undefined',
          initial: 'undefined',
        },
        defaultValue: {
          from: '../imageCompareParts',
          name: 'toDefaultValue',
          input: 'unknown',
          type: 'number',
          initial: '50',
        },
        step: { from: '../imageCompareParts', name: 'toStep', input: 'unknown', type: 'number' },
        largeStep: {
          from: '../imageCompareParts',
          name: 'toLargeStep',
          input: 'unknown',
          type: 'number',
        },
      },
    },
    handle: {
      hooks: { from: '../imageCompareParts', name: 'injectImageCompareHandle' },
      afterContent: { from: '../imageCompareParts', name: 'appendImageCompareHandleInput' },
      inputs: {
        ariaLabel: { type: 'string | undefined', initial: 'undefined', alias: 'aria-label' },
        ariaLabelledBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-labelledby',
        },
        ariaDescribedBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-describedby',
        },
        ariaValueText: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-valuetext',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string) | null | undefined',
          initial: 'undefined',
          doc: 'Returns the input\'s `aria-valuetext` from the formatted value ("50%") and the value. By default the value is spelled with the long unit ("50 percent").',
        },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the nested input element.',
        },
        tabIndex: {
          type: 'number | undefined',
          initial: 'undefined',
          transform: {
            from: '../imageCompareParts',
            name: 'toTabIndex',
            input: 'number | string | null | undefined',
          },
        },
      },
    },
    input: { skip: true },
  },
  'color-swatch': {
    root: {
      hooks: { from: '../colorSwatchParts', name: 'injectColorSwatchRoot' },
      inputs: {
        getColorName: {
          type: "((color: import('@hamur/ui-core').Color) => string) | undefined",
          initial: 'undefined',
          doc: "Names the color in place of the generated name. Inside `ColorPicker.Root` the picker's.",
        },
      },
    },
  },
  'color-swatch-picker': {
    root: {
      hooks: { from: '../colorSwatchPickerParts', name: 'injectColorSwatchPickerRoot' },
      afterContent: {
        from: '../../internals/slotInput',
        name: 'insertSlotInputAfter',
      },
      inputs: {
        getColorName: {
          type: "((color: import('@hamur/ui-core').Color) => string) | undefined",
          initial: 'undefined',
          doc: "Names an item's color in place of the generated name.",
        },
        id: { type: 'string | undefined', initial: 'undefined', doc: "The group's `id`." },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input element.',
        },
      },
      transforms: {
        value: {
          from: '../colorSwatchPickerParts',
          name: 'toOptionalColor',
          input: 'unknown',
          type: 'string | null | undefined',
          initial: 'undefined',
        },
        defaultValue: {
          from: '../colorSwatchPickerParts',
          name: 'toDefaultColor',
          input: 'unknown',
          type: 'string | null',
          initial: 'null',
        },
      },
    },
    item: {
      hooks: { from: '../colorSwatchPickerParts', name: 'injectColorSwatchPickerItem' },
      own: ['value'],
      inputs: {
        value: {
          type: 'string',
          initial: 'undefined',
          required: true,
          doc: "The item's color, any CSS color string.",
        },
      },
    },
    input: { skip: true },
  },
  'tag-group': {
    root: {
      hooks: { from: '../tagGroupParts', name: 'injectTagGroupRoot' },
      types: { value: 'any', defaultValue: 'any' },
      payloads: { onItemMove: 'move' },
      members: { empty: 'empty' },
      transforms: { selectOnPress: trueBoolean },
      inputs: {
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if a tag value matches the current value.',
        },
        onRemove: {
          type: "((values: any[], eventDetails: import('@hamur/ui-core').ChangeEventDetails<import('@hamur/ui-core').TagGroupRemoveReason>) => void) | undefined",
          initial: 'undefined',
          doc: 'Called with the values of the tags to remove: update the tags in it. Without it the group removes nothing. An input, not an output: whether the group has one decides whether Delete, Backspace and TagRemove remove.',
        },
        canMove: {
          type: "((details: import('@hamur/ui-core').GridListMoveDetails) => boolean) | undefined",
          initial: 'undefined',
          doc: 'Whether a move may happen.',
        },
      },
    },
    tag: {
      hooks: { from: '../tagGroupParts', name: 'injectTagGroupTag' },
      providers: TAG_PROVIDER,
      types: { value: 'any' },
      transforms: { removable: trueBoolean, selectable: trueBoolean },
      inputs: {
        ...ID_INPUT,
        onAction: {
          type: "((eventDetails: import('@hamur/ui-dom').GridListActionDetails) => void) | undefined",
          initial: 'undefined',
          doc: 'Called when the tag is activated: Enter, or a press or Space on a tag that does not select. An input, not an output: whether the tag has one decides what Enter does.',
        },
      },
    },
    tagContent: { hooks: { from: '../tagGroupParts', name: 'injectTagGroupTagContent' } },
    tagText: {
      hooks: { from: '../tagGroupParts', name: 'injectTagGroupTagText' },
      inputs: ID_INPUT,
    },
    tagRemove: {
      hooks: { from: '../tagGroupParts', name: 'injectTagGroupTagRemove' },
      transforms: { nativeButton: trueBoolean },
      inputs: ID_INPUT,
    },
    status: { skip: true },
  },
  'tags-input': {
    root: {
      hooks: { from: '../tagsInputParts', name: 'injectTagsInputRoot' },
      afterContent: { from: '../tagsInputParts', name: 'appendTagsInputInputs' },
      skipOptions: ['value'],
      payloads: { inputValue: 'value', onTagReject: 'rejections' },
      outputs: { valueChange: "import('../tagsInputParts').TagsInputValueChangeEvent" },
      transforms: {
        delimiters: {
          from: '../tagsInputParts',
          name: 'toDelimiters',
          input: 'readonly string[] | undefined',
          type: 'readonly string[]',
        },
        addOnBlur: trueBoolean,
        max: { from: '../tagsInputParts', name: 'toMax', input: 'unknown', type: 'number' },
      },
      inputs: {
        value: {
          type: 'readonly string[] | undefined',
          initial: 'undefined',
          doc: 'The tags. Use when controlled.',
        },
        defaultValue: {
          type: 'readonly string[] | undefined',
          initial: 'undefined',
          doc: 'The tags when the component is initially rendered. Use when uncontrolled.',
        },
        validateTag: {
          type: "import('@hamur/ui-core').TagsInputValidate | undefined",
          initial: 'undefined',
          doc: 'Checks an entry after it is trimmed. Returns `true` to accept it, `false` to refuse it as invalid, or a message to refuse it with that message.',
        },
        canMove: {
          type: "((details: import('@hamur/ui-core').GridListMoveDetails<string>) => boolean) | undefined",
          initial: 'undefined',
          doc: 'Whether a move may happen.',
        },
      },
    },
    list: { hooks: { from: '../tagsInputParts', name: 'injectTagsInputList' } },
    tag: {
      hooks: { from: '../tagsInputParts', name: 'injectTagsInputTag' },
      providers: TAG_PROVIDER,
      own: ['value'],
      transforms: { removable: trueBoolean },
      inputs: {
        value: {
          type: 'string',
          initial: "''",
          required: true,
          doc: "The tag's text, an entry of the value.",
        },
        ...ID_INPUT,
      },
    },
    tagContent: { hooks: { from: '../tagsInputParts', name: 'injectTagsInputTagContent' } },
    tagText: {
      hooks: { from: '../tagsInputParts', name: 'injectTagsInputTagText' },
      inputs: ID_INPUT,
    },
    tagEditInput: { hooks: { from: '../tagsInputParts', name: 'injectTagsInputTagEditInput' } },
    tagRemove: {
      hooks: { from: '../tagsInputParts', name: 'injectTagsInputTagRemove' },
      transforms: { nativeButton: trueBoolean },
      inputs: ID_INPUT,
    },
    input: { hooks: { from: '../tagsInputParts', name: 'injectTagsInputInput' } },
    clear: { transforms: { nativeButton: trueBoolean } },
    count: { skip: true },
    hiddenInput: { skip: true },
    nameInput: { skip: true },
    status: { skip: true },
  },
  'signature-pad': {
    root: {
      hooks: { from: '../signaturePadParts', name: 'injectSignaturePadRoot' },
      afterContent: { from: '../signaturePadParts', name: 'appendSignaturePadHiddenInput' },
      injected: {
        strokes: { from: '../signaturePadParts', name: 'injectSignaturePadValue' },
      },
      own: ['inputRef'],
      transforms: {
        minStrokeWidth: {
          from: '../signaturePadParts',
          name: 'toMinStrokeWidth',
          input: 'unknown',
          type: 'number',
        },
        maxStrokeWidth: {
          from: '../signaturePadParts',
          name: 'toMaxStrokeWidth',
          input: 'unknown',
          type: 'number',
        },
        format: {
          from: '../signaturePadParts',
          name: 'toFormat',
          input: 'unknown',
          type: "NonNullable<Options['format']>",
        },
      },
    },
    control: {
      hooks: { from: '../signaturePadParts', name: 'injectSignaturePadControl' },
      afterContent: { from: '../signaturePadParts', name: 'appendSignaturePadStateText' },
    },
    stateText: { skip: true },
    strokes: { hooks: { from: '../signaturePadParts', name: 'injectSignaturePadStrokes' } },
    guide: { hooks: { from: '../signaturePadParts', name: 'injectSignaturePadPart' } },
    clear: { hooks: { from: '../signaturePadParts', name: 'injectSignaturePadPart' } },
    undo: { hooks: { from: '../signaturePadParts', name: 'injectSignaturePadPart' } },
    redo: { hooks: { from: '../signaturePadParts', name: 'injectSignaturePadPart' } },
    hiddenInput: { skip: true },
    status: { skip: true },
  },
  'color-picker': {
    root: {
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerRoot' },
      extends: { from: '../colorPickerParts', name: 'ColorPickerPopoverRoot' },
      providers: [
        { from: '../colorPickerParts', name: 'provideColorPickerContext' },
        { from: '../../internals/pickerPopover', name: 'providePopoverRoot' },
      ],
      afterContent: { from: '../colorPickerParts', name: 'insertColorPickerHiddenInput' },
      types: { value: 'string | null', defaultValue: 'string | null' },
      inputs: {
        getColorName: {
          type: "((color: import('@hamur/ui-core').Color) => string) | undefined",
          initial: 'undefined',
          doc: 'Names a color (in value texts, swatches and the Trigger) in place of the generated name.',
        },
        id: { type: 'string | undefined', initial: 'undefined', doc: "The group's `id`." },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input element.',
        },
      },
    },
    value: {
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerValue' },
      inputs: {
        children: {
          type: "((value: string | null, color: import('@hamur/ui-core').WorkingColor) => unknown) | undefined",
          initial: 'undefined',
          doc: 'A function of the value in the format (`null` for no color) and the working color whose result is the text, in place of the text.',
        },
      },
    },
    eyeDropper: { hooks: { from: '../colorPickerParts', name: 'injectColorPickerEyeDropper' } },
    hiddenInput: { skip: true },
  },
  'color-picker-area': {
    root: {
      class: 'ColorPickerArea',
      selector: 'hamurColorPickerArea',
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerArea' },
      transforms: {
        xStep: OPTIONAL_NUMBER,
        yStep: OPTIONAL_NUMBER,
        xLargeStep: OPTIONAL_NUMBER,
        yLargeStep: OPTIONAL_NUMBER,
      },
    },
    thumb: {
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerAreaThumb' },
      afterContent: { from: '../colorPickerParts', name: 'appendColorPickerThumbInputs' },
      inputs: { getAriaValueText: ARIA_VALUE_TEXT },
    },
    inputX: { skip: true },
    inputY: { skip: true },
  },
  'color-picker-channel-slider': {
    root: {
      class: 'ColorPickerChannelSlider',
      selector: 'hamurColorPickerChannelSlider',
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerChannelSlider' },
      transforms: {
        orientation: {
          from: '../colorPickerParts',
          name: 'toOrientation',
          input: 'unknown',
          type: "NonNullable<Options['orientation']>",
        },
        step: OPTIONAL_NUMBER,
        largeStep: OPTIONAL_NUMBER,
      },
    },
    thumb: {
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerChannelSliderThumb' },
      afterContent: { from: '../colorPickerParts', name: 'appendColorPickerThumbInputs' },
      inputs: { getAriaValueText: ARIA_VALUE_TEXT },
    },
    input: { skip: true },
  },
  'color-picker-wheel': {
    root: {
      class: 'ColorPickerWheel',
      selector: 'hamurColorPickerWheel',
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerWheel' },
      transforms: { step: OPTIONAL_NUMBER, largeStep: OPTIONAL_NUMBER },
    },
    thumb: {
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerWheelThumb' },
      afterContent: { from: '../colorPickerParts', name: 'appendColorPickerThumbInputs' },
    },
    input: { skip: true },
  },
  'color-picker-input': {
    root: {
      class: 'ColorPickerInput',
      selector: 'hamurColorPickerInput',
      hooks: { from: '../colorPickerParts', name: 'injectColorPickerInput' },
    },
  },
  'file-upload': {
    root: {
      hooks: fileUploadHook('injectFileUploadRoot'),
      afterContent: fileUploadHook('appendFileUploadInputs'),
      skipOptions: ['value'],
      types: { onFileReject: "import('../types').FileUploadFileRejectEvent" },
      outputs: { valueChange: "import('../types').FileUploadValueChangeEvent" },
      transforms: {
        maxFiles: optionalNumberTransform,
        maxSize: optionalNumberTransform,
        minSize: {
          from: FILE_UPLOAD_PARTS,
          name: 'toMinSize',
          input: 'unknown',
          type: 'number',
        },
        allowDrop: defaultTrueBoolean,
        allowPaste: defaultTrueBoolean,
        preventDocumentDrop: defaultTrueBoolean,
      },
      inputs: {
        value: {
          type: 'File[] | undefined',
          initial: 'undefined',
          doc: 'The files. Use when controlled. The value is shown and submitted as given.',
        },
        defaultValue: {
          type: 'File[] | undefined',
          initial: 'undefined',
          doc: 'The files when the component is initially rendered. Use when uncontrolled.',
        },
        validate: {
          type: "import('@hamur/ui-dom/file-upload').FileUploadValidate | undefined",
          initial: 'undefined',
          doc: 'Checks a file after the built-in checks pass. Returns `null` to accept it, or a message or messages to reject it, also as a Promise.',
        },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the file input element.',
        },
      },
    },
    dropzone: {
      hooks: fileUploadHook('injectFileUploadDropzone'),
      providers: [fileUploadHook('provideFileUploadDropzone')],
      transforms: {
        openOnPress: {
          from: '../../internals/defaultInputs',
          name: 'optionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
    trigger: {
      hooks: fileUploadHook('injectFileUploadTrigger'),
      transforms: { nativeButton: defaultTrueBoolean },
    },
    list: {
      providers: [fileUploadHook('provideFileUploadList')],
      injected: { files: { ...fileUploadHook('injectFileUploadFiles'), owner: true } },
    },
    item: {
      hooks: fileUploadHook('injectFileUploadItem'),
      providers: [fileUploadHook('provideFileUploadItem')],
      own: ['file'],
      inputs: {
        file: { type: 'File', initial: '', required: true, doc: 'The file the item shows.' },
      },
    },
    itemPreview: {
      hooks: fileUploadHook('injectFileUploadItemPreview'),
      transforms: {
        alt: {
          from: FILE_UPLOAD_PARTS,
          name: 'toAlt',
          input: 'string | undefined',
          type: 'string',
        },
      },
    },
    itemName: { hooks: fileUploadHook('injectFileUploadItemName') },
    itemSize: {
      hooks: fileUploadHook('injectFileUploadItemSize'),
      inputs: {
        children: {
          type: '((formattedSize: string, bytes: number) => unknown) | undefined',
          initial: 'undefined',
          doc: 'A function of the formatted size and the size in bytes whose result is the text.',
        },
      },
    },
    itemError: {
      hooks: fileUploadHook('injectFileUploadItemError'),
      inputs: {
        children: {
          type: "((errors: readonly import('@hamur/ui-core').FileUploadError[]) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the file's errors whose result is the text. By default, their messages joined.",
        },
      },
    },
    itemRemove: {
      hooks: fileUploadHook('injectFileUploadItemRemove'),
      own: ['aria-label', 'aria-labelledby'],
      transforms: { nativeButton: defaultTrueBoolean },
    },
    clear: {
      hooks: fileUploadHook('injectFileUploadClear'),
      own: ['aria-label', 'aria-labelledby'],
      transforms: { nativeButton: defaultTrueBoolean, focusableWhenDisabled: defaultTrueBoolean },
    },
    input: { skip: true },
    status: { skip: true },
  },
  'image-cropper': {
    root: {
      hooks: { from: '../imageCropperParts', name: 'injectImageCropperRoot' },
      afterContent: { from: '../imageCropperParts', name: 'insertImageCropperHiddenInput' },
      types: {
        value: "import('@hamur/ui-core').ImageCropperCrop | null",
        defaultValue: "import('@hamur/ui-core').ImageCropperCrop | null",
      },
      payloads: { onZoomChange: 'zoom', onRotationChange: 'rotation', onFlipChange: 'flip' },
      transforms: {
        zoom: imageCropperNumber('toOptionalNumber', 'number | undefined', 'undefined'),
        rotation: imageCropperNumber('toOptionalNumber', 'number | undefined', 'undefined'),
        defaultZoom: imageCropperNumber('toDefaultZoom'),
        minZoom: imageCropperNumber('toMinZoom'),
        maxZoom: imageCropperNumber('toMaxZoom'),
        zoomStep: imageCropperNumber('toZoomStep'),
        defaultRotation: imageCropperNumber('toDefaultRotation'),
        minWidth: imageCropperNumber('toMinWidth'),
        minHeight: imageCropperNumber('toMinHeight'),
        maxWidth: imageCropperNumber('toMaxWidth'),
        maxHeight: imageCropperNumber('toMaxHeight'),
        initialCoverage: imageCropperNumber('toInitialCoverage'),
        step: imageCropperNumber('toStep'),
        largeStep: imageCropperNumber('toLargeStep'),
        restrictToImage: defaultTrueBoolean,
        pinchZoom: defaultTrueBoolean,
      },
      inputs: {
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input element.',
        },
      },
    },
    hiddenInput: { skip: true },
    instructions: { skip: true },
    image: {
      hooks: { from: '../imageCropperParts', name: 'injectImageCropperImage' },
      written: ['src'],
      injected: {
        ɵsource: { from: '../imageCropperParts', name: 'injectImageCropperSource', owner: true },
      },
      inputs: {
        crossOrigin: {
          type: "'anonymous' | 'use-credentials' | '' | undefined",
          initial: 'undefined',
          doc: 'Written before `src`, so the request is made with CORS.',
        },
        referrerPolicy: { type: 'string | undefined', initial: 'undefined' },
      },
    },
    area: {
      hooks: { from: '../imageCropperParts', name: 'injectImageCropperArea' },
      afterContent: { from: '../imageCropperParts', name: 'appendImageCropperInstructions' },
    },
    grid: {
      transforms: {
        rows: imageCropperNumber('toGridRows'),
        columns: imageCropperNumber('toGridColumns'),
      },
    },
  },
  'infinite-scroll': {
    root: {
      hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollRoot' },
      afterContent: { from: '../infiniteScrollParts', name: 'appendInfiniteScrollStatus' },
      transforms: {
        hasMore: defaultTrueBoolean,
        threshold: infiniteScrollNumber('toThreshold'),
        maxAutoLoads: infiniteScrollNumber('toMaxAutoLoads'),
      },
      injected: {
        actions: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollActions' },
      },
      inputs: {
        onLoadMore: {
          type: "((eventDetails: import('@hamur/ui-core').InfiniteScrollLoadDetails) => void | Promise<unknown>) | undefined",
          initial: 'undefined',
          doc: 'Called when a side should load more. `eventDetails.side` names the side and `eventDetails.signal` aborts on `reset()` and on unmount. A returned promise keeps the side loading until it settles, and a rejection sets its error, unless `loading` or `error` is passed.',
        },
      },
    },
    status: { skip: true },
    article: { hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollArticle' } },
    sentinel: {
      hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollSentinel' },
      providers: [{ from: '../infiniteScrollParts', name: 'provideInfiniteScrollSentinel' }],
    },
    trigger: {
      hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollTrigger' },
      types: { side: "'start' | 'end'" },
      transforms: { nativeButton: defaultTrueBoolean, focusableWhenDisabled: defaultTrueBoolean },
    },
    loading: {
      hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollLoading' },
      types: { side: "'start' | 'end'" },
    },
    error: {
      hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollError' },
      types: { side: "'start' | 'end'" },
    },
    end: {
      hooks: { from: '../infiniteScrollParts', name: 'injectInfiniteScrollEnd' },
      types: { side: "'start' | 'end'" },
    },
  },
  'wheel-picker': {
    columnLabel: {
      hooks: { from: '../wheelPickerParts', name: 'injectWheelPickerColumnLabel' },
    },
  },
  'wheel-picker-column': {
    root: {
      class: 'WheelPickerColumn',
      selector: 'hamurWheelPickerColumn',
      exportAs: 'hamurWheelPickerColumn',
      generics: 'Value = any',
      hooks: { from: '../wheelPickerParts', name: 'injectWheelPickerColumn' },
      types: {
        items: 'readonly Value[]',
        value: 'Value',
        defaultValue: 'Value',
      },
      inputs: {
        isItemDisabled: {
          type: '((item: Value) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item cannot be selected.',
        },
        isItemEqualToValue: {
          type: '((item: Value, value: Value) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item is the selected value.',
        },
        itemToStringLabel: {
          type: '((item: Value) => string) | undefined',
          initial: 'undefined',
          doc: 'The text of an object item, which typeahead matches.',
        },
        itemToStringValue: {
          type: '((item: Value) => string) | undefined',
          initial: 'undefined',
          doc: 'The string of an object item that a form submits.',
        },
      },
    },
    item: {
      class: 'WheelPickerItem',
      selector: 'hamurWheelPickerItem',
      exportAs: 'hamurWheelPickerItem',
      hooks: { from: '../wheelPickerParts', name: 'injectWheelPickerItem' },
    },
    hiddenInput: { skip: true },
  },
  'reasoning-disclosure': {
    root: {
      transforms: { openWhileRunning: defaultTrueBoolean, closeWhenDone: defaultTrueBoolean },
    },
    trigger: { transforms: { nativeButton: defaultTrueBoolean } },
    time: { hooks: { from: '../reasoningDisclosureParts', name: 'injectReasoningDisclosureTime' } },
    panel: {
      hooks: { from: '../reasoningDisclosureParts', name: 'injectReasoningDisclosurePanel' },
      transforms: {
        keepMounted: {
          from: '../reasoningDisclosureParts',
          name: 'toOptionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
      },
    },
  },
  'swipe-actions': {
    root: {
      types: {
        openSide: "import('@hamur/ui-core').SwipeActionsOpenSide",
        defaultOpenSide: "import('@hamur/ui-core').SwipeActionsOpenSide",
        onOpenSideChangeComplete: "import('@hamur/ui-core').SwipeActionsOpenSide",
      },
      injected: {
        actions: { from: '../swipeActionsParts', name: 'injectSwipeActionsRootActions' },
      },
    },
    actions: { hooks: { from: '../swipeActionsParts', name: 'injectSwipeActionsKeyed' } },
    action: {
      hooks: { from: '../swipeActionsParts', name: 'injectSwipeActionsKeyed' },
      transforms: { closeOnClick: defaultTrueBoolean, nativeButton: defaultTrueBoolean },
    },
    trigger: {
      hooks: { from: '../swipeActionsParts', name: 'injectSwipeActionsKeyed' },
      transforms: { nativeButton: defaultTrueBoolean },
    },
  },
  'zoomable-view': {
    root: {
      hooks: { from: '../zoomableViewParts', name: 'injectZoomableViewRoot' },
      afterContent: { from: '../zoomableViewParts', name: 'appendZoomableViewRegions' },
      transforms: { pinchZoom: defaultTrueBoolean, doubleTapZoom: defaultTrueBoolean },
    },
    viewport: { hooks: { from: '../zoomableViewParts', name: 'injectZoomableViewViewport' } },
    zoomIn: { transforms: { nativeButton: defaultTrueBoolean } },
    zoomOut: { transforms: { nativeButton: defaultTrueBoolean } },
    reset: { transforms: { nativeButton: defaultTrueBoolean } },
    pan: {
      transforms: { nativeButton: defaultTrueBoolean },
      own: ['direction'],
      inputs: {
        direction: {
          type: "'up' | 'down' | 'left' | 'right'",
          initial: 'undefined',
          required: true,
          doc: 'The way the view moves over the content.',
        },
      },
    },
    value: { hooks: { from: '../zoomableViewParts', name: 'injectZoomableViewValue' } },
    instructions: { skip: true },
    status: { skip: true },
  },
  log: {
    root: {
      injected: { actions: { from: '../logParts', name: 'injectLogActions' } },
      transforms: { defaultFollowing: defaultTrueBoolean },
    },
    viewport: { hooks: { from: '../logParts', name: 'injectLogViewport' } },
    item: {
      hooks: { from: '../logParts', name: 'injectLogItem' },
      transforms: { announce: defaultTrueBoolean },
    },
    jumpToEnd: {
      hooks: { from: '../logParts', name: 'injectLogJumpToEnd' },
      transforms: { nativeButton: defaultTrueBoolean },
    },
  },
  'message-thread': {
    root: {
      injected: { actions: { from: '../messageThreadParts', name: 'injectMessageThreadActions' } },
      transforms: { defaultFollowing: defaultTrueBoolean, followOwn: defaultTrueBoolean },
    },
    viewport: { hooks: { from: '../messageThreadParts', name: 'injectMessageThreadViewport' } },
    dateSeparator: {
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadDateSeparator' },
    },
    unreadMarker: {
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadUnreadMarker' },
    },
    jumpToEnd: {
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadJumpToEnd' },
      transforms: { nativeButton: defaultTrueBoolean },
    },
  },
  'message-thread-message': {
    root: {
      class: 'MessageThreadMessage',
      selector: 'hamurMessageThreadMessage',
      exportAs: 'hamurMessageThreadMessage',
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadMessage' },
      transforms: { groupStart: defaultTrueBoolean, groupEnd: defaultTrueBoolean },
    },
    author: {
      class: 'MessageThreadAuthor',
      selector: 'hamurMessageThreadAuthor',
      exportAs: 'hamurMessageThreadAuthor',
    },
    time: {
      class: 'MessageThreadTime',
      selector: 'hamurMessageThreadTime',
      exportAs: 'hamurMessageThreadTime',
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadTime' },
    },
    body: {
      class: 'MessageThreadBody',
      selector: 'hamurMessageThreadBody',
      exportAs: 'hamurMessageThreadBody',
    },
  },
  'message-thread-branches': {
    root: {
      class: 'MessageThreadBranches',
      selector: 'hamurMessageThreadBranches',
      exportAs: 'hamurMessageThreadBranches',
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadBranches' },
    },
    previous: {
      class: 'MessageThreadBranchPrevious',
      selector: 'hamurMessageThreadBranchPrevious',
      exportAs: 'hamurMessageThreadBranchPrevious',
      transforms: { nativeButton: defaultTrueBoolean },
    },
    next: {
      class: 'MessageThreadBranchNext',
      selector: 'hamurMessageThreadBranchNext',
      exportAs: 'hamurMessageThreadBranchNext',
      transforms: { nativeButton: defaultTrueBoolean },
    },
    count: {
      class: 'MessageThreadBranchCount',
      selector: 'hamurMessageThreadBranchCount',
      exportAs: 'hamurMessageThreadBranchCount',
      hooks: { from: '../messageThreadParts', name: 'injectMessageThreadBranchCount' },
    },
  },
  virtualizer: {
    root: {
      class: 'Virtualizer',
      selector: 'hamurVirtualizer',
      exportAs: 'hamurVirtualizer',
      generics: 'Item = any',
      extends: { from: '../virtualizerParts', name: 'VirtualizerActionsBase' },
      hooks: { from: '../virtualizerParts', name: 'injectVirtualizerRoot' },
      skipOptions: ['actionsRef', 'scrollElement'],
      types: {
        items: "readonly Item[] | readonly import('../types').VirtualizerGroup<Item>[]",
        onRangeChange: "import('@hamur/ui-core').VirtualizerRange",
        onEndReached: 'void',
        onStartReached: 'void',
      },
      transforms: {
        endReachedThreshold: virtualizerNumber('toEndReachedThreshold'),
        startReachedThreshold: virtualizerNumber('toStartReachedThreshold'),
        initialItemCount: virtualizerNumber('toInitialItemCount'),
      },
      inputs: {
        getItemKey: {
          type: '((item: Item, index: number) => string | number) | undefined',
          initial: 'undefined',
          doc: 'Returns a stable key for an item. Optional when items are strings or numbers.',
        },
        getGroupKey: {
          type: "((group: import('../types').VirtualizerGroup<Item>, groupIndex: number) => string | number) | undefined",
          initial: 'undefined',
          doc: 'Returns a stable key for a group. By default the group index.',
        },
        trailing: {
          type: "import('@angular/core').TemplateRef<unknown> | null | undefined",
          initial: 'undefined',
          doc: 'Content after the last row, such as a loading indicator.',
        },
        scrollElement: {
          type: "import('../types').VirtualizerScrollElement",
          initial: "'self'",
          doc: 'The scroller: the Virtualizer itself, the window, an element, or with `null` the nearest ancestor.',
        },
      },
      injected: {
        itemTemplate: { from: '../virtualizerParts', name: 'createTemplateSignal' },
        headerTemplate: { from: '../virtualizerParts', name: 'createTemplateSignal' },
      },
    },
    spacer: { skip: true },
    window: { skip: true },
    row: { skip: true },
    group: { skip: true },
    trailing: { skip: true },
    padding: { skip: true },
  },
  'mention-input': {
    root: {
      hooks: mentionInputHook('injectMentionInputRoot'),
      providers: [
        mentionInputHook('provideComboboxRoot'),
        mentionInputHook('provideMentionInputRoot'),
      ],
      injected: { state: { ...mentionInputHook('injectMentionInputRootState'), owner: true } },
      types: {
        items: 'any',
        filteredItems: 'readonly any[]',
        filter: '((item: any, query: string, toString?: any) => boolean) | null',
        actionsRef: "{ current: import('../types').MentionInputRootActions | null }",
        trigger: "string | readonly (string | import('@hamur/ui-core').MentionInputTrigger)[]",
        onValueChange: "import('../types').MentionInputValueChangeEvent",
        onQueryChange: "import('../types').MentionInputQueryChangeEvent",
        onItemInsert: "import('../types').MentionInputItemInsertEvent",
        onItemHighlighted: "import('../types').MentionInputItemHighlightedEvent",
      },
      inputs: {
        inputRef: {
          type: 'RefInput<HTMLTextAreaElement | HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the field element.',
        },
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to the string it is filtered and inserted by.',
        },
        itemToInsertText: {
          type: '((itemValue: any, trigger: string) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to the text that replaces the trigger and the query.',
        },
      },
    },
    input: {
      hooks: mentionInputHook('injectMentionInputInput'),
      inputs: ID_INPUT,
    },
    positioner: {
      hooks: mentionInputHook('injectMentionInputPositioner'),
      host: { '[attr.dir]': 'direction()' },
      injected: { direction: { from: '../../internals/direction', name: 'injectDirection' } },
    },
    portal: { skip: true },
    popup: { skip: true },
    arrow: { skip: true },
    list: { skip: true },
    item: { skip: true },
    empty: { skip: true },
    group: { skip: true },
    groupLabel: { skip: true },
    row: { skip: true },
    status: { skip: true },
    trigger: { skip: true },
    inputGroup: { skip: true },
    clear: { skip: true },
    label: { skip: true },
    icon: { skip: true },
    backdrop: { skip: true },
    itemIndicator: { skip: true },
    separator: { skip: true },
    value: { skip: true },
    chip: { skip: true },
    chipRemove: { skip: true },
    chips: { skip: true },
    hiddenInput: { skip: true },
  },
  'token-field': {
    root: {
      hooks: tokenFieldHook('injectTokenFieldRoot'),
      providers: [tokenFieldHook('provideComboboxRoot')],
      injected: { state: { ...tokenFieldHook('injectTokenFieldRootState'), owner: true } },
      types: {
        value: "import('@hamur/ui-core').TokenFieldValue",
        defaultValue: "import('@hamur/ui-core').TokenFieldValue",
        items: 'any',
        filteredItems: 'readonly any[]',
        filter: '((item: any, query: string, toString?: any) => boolean) | null',
        actionsRef: "{ current: import('../types').TokenFieldRootActions | null }",
        trigger:
          "string | readonly (string | import('@hamur/ui-core').MentionInputTrigger)[] | null",
        onValueChange: "import('../types').TokenFieldValueChangeEvent",
        onQueryChange: "import('../types').TokenFieldQueryChangeEvent",
        onItemInsert: "import('../types').TokenFieldItemInsertEvent",
        onItemHighlighted: "import('../types').TokenFieldItemHighlightedEvent",
      },
      inputs: {
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to the string it is filtered and inserted by.',
        },
        itemToToken: {
          type: "((itemValue: any, trigger: string) => import('@hamur/ui-core').TokenFieldTokenInit | string) | undefined",
          initial: 'undefined',
          doc: 'Converts an item to the token, or the text, that replaces the query.',
        },
        tokenize: {
          type: "((text: string) => import('@hamur/ui-core').TokenFieldValue | null | undefined) | undefined",
          initial: 'undefined',
          doc: 'Turns typed or pasted text into segments, so that it can become tokens.',
        },
        getTokenProps: {
          type: "((token: import('@hamur/ui-core').TokenFieldToken) => import('@hamur/ui-dom/token-field').TokenFieldTokenProps | undefined) | undefined",
          initial: 'undefined',
          doc: "The class and the data attributes of a token's element.",
        },
        getFormValue: {
          type: "((value: import('@hamur/ui-core').TokenFieldValue) => string) | undefined",
          initial: 'undefined',
          doc: 'The text a form submits for the content.',
        },
        onSubmit: {
          type: "((value: import('@hamur/ui-core').TokenFieldValue, details: import('@hamur/ui-core').TokenFieldSubmitEventDetails) => void) | undefined",
          initial: 'undefined',
          doc: 'Called on Enter. A function input: with it, a multiline field breaks the line with Shift+Enter.',
        },
      },
    },
    input: {
      hooks: tokenFieldHook('injectTokenFieldInput'),
      inputs: ID_INPUT,
    },
    positioner: {
      hooks: tokenFieldHook('injectTokenFieldPositioner'),
      host: { '[attr.dir]': 'direction()' },
      injected: { direction: { from: '../../internals/direction', name: 'injectDirection' } },
    },
    tokenStatus: { skip: true },
    portal: { skip: true },
    popup: { skip: true },
    arrow: { skip: true },
    list: { skip: true },
    item: { skip: true },
    empty: { skip: true },
    group: { skip: true },
    groupLabel: { skip: true },
    row: { skip: true },
    status: { skip: true },
    trigger: { skip: true },
    inputGroup: { skip: true },
    clear: { skip: true },
    label: { skip: true },
    icon: { skip: true },
    backdrop: { skip: true },
    itemIndicator: { skip: true },
    separator: { skip: true },
    value: { skip: true },
    chip: { skip: true },
    chipRemove: { skip: true },
    chips: { skip: true },
    hiddenInput: { skip: true },
  },
  'phone-input': {
    root: {
      hooks: phoneInputHook('injectPhoneInputRoot'),
      providers: [
        phoneInputHook('provideComboboxRoot'),
        { from: '../../internals/labelable', name: 'provideScopedLabelable' },
      ],
      afterContent: phoneInputHook('appendPhoneInputHiddenInputs'),
      types: {
        metadata: "import('@hamur/ui-core').PhoneInputMetadata",
        countries: 'readonly string[]',
      },
      outputs: {
        valueChange: "import('../types').PhoneInputValueChangeEvent",
        countryChange: "import('../types').PhoneInputCountryChangeEvent",
        valueInvalid: "import('../types').PhoneInputValueInvalidEvent",
      },
      inputs: {
        loadMetadata: {
          type: "import('../types').PhoneInputMetadataLoader | undefined",
          initial: 'undefined',
          doc: 'Returns the group of a calling code `metadata` lacks, or a promise of it.',
        },
        getCountryName: {
          type: "import('@hamur/ui-core').PhoneInputCountryNameGetter | undefined",
          initial: 'undefined',
          doc: "A region's name in `locale`. Defaults to `Intl.DisplayNames`.",
        },
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input that holds the number.',
        },
      },
    },
    trigger: {
      hooks: phoneInputHook('injectPhoneInputTrigger'),
      providers: [phoneInputHook('providePhoneInputTrigger')],
      inputs: ID_INPUT,
      host: { '[attr.id]': 'part.id()' },
    },
    control: {
      class: 'PhoneInputInput',
      selector: 'input[hamurPhoneInputInput]',
      exportAs: 'hamurPhoneInputInput',
      hooks: phoneInputHook('injectPhoneInputInput'),
      host: { '[attr.value]': "part.attr('value')" },
      inputs: ID_INPUT,
    },
    value: {
      hooks: phoneInputHook('injectPhoneInputValue'),
      afterContent: phoneInputHook('appendPhoneInputText'),
    },
    flag: {
      hooks: phoneInputHook('injectPhoneInputFlag'),
      afterContent: phoneInputHook('appendPhoneInputText'),
    },
    callingCode: {
      hooks: phoneInputHook('injectPhoneInputCallingCode'),
      afterContent: phoneInputHook('appendPhoneInputText'),
    },
    input: { skip: true },
    icon: { skip: true },
    status: { skip: true },
    empty: { skip: true },
    portal: { skip: true },
    positioner: { skip: true },
    popup: { skip: true },
    list: { skip: true },
    item: { skip: true },
    itemIndicator: { skip: true },
    group: { skip: true },
    groupLabel: { skip: true },
    separator: { skip: true },
    valueInput: { skip: true },
    countryInput: { skip: true },
  },
  'date-field': {
    root: segmentFieldRoot('injectDateFieldRoot', SEGMENT_FIELD_OWN, {
      value: 'DateString',
      limit: coreType('DateString'),
      predicate: { name: 'isDateUnavailable', arg: 'DateString' },
      step: true,
    }),
    input: {
      hooks: segmentHook('injectDateFieldInput', SEGMENT_FIELD_OWN),
      alsoSelectedBy: [
        'hamurTimeFieldInput',
        'hamurDurationFieldInput',
        'hamurDateTimeFieldInput',
        'hamurMonthFieldInput',
        'hamurYearFieldInput',
        ...PICKER_SELECTORS.input,
      ],
      providers: [
        {
          ...segmentHook('provideSegmentPart', SEGMENT_FIELD_OWN),
          spread: '() => DateFieldSegment',
        },
      ],
      injected: { segments: segmentHook('injectSegments', SEGMENT_FIELD_OWN) },
      inputs: {
        children: {
          type: "((context: { segments: import('@hamur/ui-core').FieldSegment[] }) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of `{ segments }` whose result is rendered as the content (upstream's children function). In a template, use `hamurDateFieldInputContent` or `segments()` instead.",
        },
      },
    },
    segment: {
      hooks: segmentHook('injectDateFieldSegment', SEGMENT_FIELD_OWN),
      alsoSelectedBy: [
        'hamurTimeFieldSegment',
        'hamurDurationFieldSegment',
        'hamurDateTimeFieldSegment',
        'hamurMonthFieldSegment',
        'hamurYearFieldSegment',
        ...PICKER_SELECTORS.segment,
      ],
    },
    clear: {
      hooks: segmentHook('injectSegmentFieldPart', SEGMENT_FIELD_OWN),
      alsoSelectedBy: [
        'hamurTimeFieldClear',
        'hamurDurationFieldClear',
        'hamurDateTimeFieldClear',
        'hamurMonthFieldClear',
        'hamurYearFieldClear',
        ...PICKER_SELECTORS.clear,
      ],
    },
    valueText: { skip: true },
    hiddenInput: { skip: true },
  },
  'time-field': {
    root: segmentFieldRoot('injectTimeFieldRoot', SEGMENT_FIELD_PARTS, {
      value: 'TimeString',
      limit: coreType('TimeString'),
      step: true,
      time: true,
    }),
    ...SEGMENT_FIELD_SKIPPED,
  },
  'duration-field': {
    root: segmentFieldRoot('injectDurationFieldRoot', SEGMENT_FIELD_PARTS, {
      value: 'string',
      limit: 'string',
      step: true,
    }),
    ...SEGMENT_FIELD_SKIPPED,
  },
  'date-time-field': {
    root: segmentFieldRoot('injectDateTimeFieldRoot', SEGMENT_FIELD_PARTS, {
      value: 'DateTimeString',
      limit: coreType('DateTimeString'),
      predicate: { name: 'isDateUnavailable', arg: 'DateString' },
      step: true,
      time: true,
    }),
    ...SEGMENT_FIELD_SKIPPED,
  },
  'month-field': {
    root: segmentFieldRoot('injectMonthFieldRoot', SEGMENT_FIELD_PARTS, {
      value: 'MonthString',
      limit: SEGMENT_FIELD_LIMIT,
      predicate: { name: 'isMonthUnavailable', arg: 'MonthString' },
      autoComplete: true,
    }),
    ...SEGMENT_FIELD_SKIPPED,
  },
  'year-field': {
    root: segmentFieldRoot('injectYearFieldRoot', SEGMENT_FIELD_PARTS, {
      value: 'YearString',
      limit: SEGMENT_FIELD_LIMIT,
      predicate: { name: 'isYearUnavailable', arg: 'YearString' },
      autoComplete: true,
    }),
    ...SEGMENT_FIELD_SKIPPED,
  },
  'sortable-list': {
    root: {
      generics: 'Item = any',
      hooks: { from: '../sortableListParts', name: 'injectSortableListRoot' },
      outputs: { valueChange: "import('../index').SortableListValueChangeEvent<Item>" },
      afterContent: { from: '../sortableListParts', name: 'appendSortableListChildren' },
      members: { isDisabled: 'disabled' },
      getters: {
        controller: {
          from: '../sortableListParts',
          name: 'injectSortableListController',
          type: "import('@hamur/ui-dom').SortableListController",
        },
      },
      types: { value: 'readonly Item[]', defaultValue: 'readonly Item[]' },
      injected: {
        actions: { from: '../sortableListParts', name: 'injectSortableListActions' },
      },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined' },
        isItemEqualToValue: {
          type: '((item: Item, other: Item) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to tell two items apart.',
        },
        itemToStringLabel: {
          type: '((item: Item) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to the text its Handle and MoveButtons are named and announced with.',
        },
        itemToStringValue: {
          type: '((item: Item) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to the string submitted with a form.',
        },
        canMove: {
          type: "((details: import('@hamur/ui-core').SortableListCanMoveDetails<Item>) => boolean) | undefined",
          initial: 'undefined',
          doc: 'Whether an item may be moved to a place.',
        },
      },
    },
    list: {
      injected: { items: { from: '../sortableListParts', name: 'injectSortableListItems' } },
    },
    item: {
      hooks: { from: '../sortableListParts', name: 'injectSortableListItem' },
      providers: [{ from: '../sortableListParts', name: 'provideSortableListItem' }],
      types: { value: 'any' },
      members: { isDisabled: 'disabled' },
    },
    handle: {
      hooks: { from: '../sortableListParts', name: 'injectSortableListHandle' },
      inputs: {
        ...ARIA_NAME_INPUTS,
        ariaDescribedBy: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'aria-describedby',
        },
      },
    },
    moveButton: {
      hooks: { from: '../sortableListParts', name: 'injectSortableListItemPart' },
      inputs: ARIA_NAME_INPUTS,
    },
    instructions: { skip: true },
    status: { skip: true },
  },
  repeater: {
    root: {
      generics: 'Item = any',
      hooks: { from: '../repeaterParts', name: 'injectRepeaterRoot' },
      outputs: { valueChange: "import('../index').RepeaterValueChangeEvent<Item>" },
      afterContent: { from: '../repeaterParts', name: 'appendRepeaterChildren' },
      members: { isDisabled: 'disabled' },
      types: { value: 'readonly Item[]', defaultValue: 'readonly Item[]' },
      injected: { actions: { from: '../repeaterParts', name: 'injectRepeaterActions' } },
      inputs: {
        createItem: {
          type: '(() => Item) | undefined',
          initial: 'undefined',
          doc: 'Returns the item of a new row, with a key no other item has.',
        },
        getItemKey: {
          type: '((item: Item) => string | number) | undefined',
          initial: 'undefined',
          doc: 'Returns the key of an item, which must not change while its row is edited.',
        },
        itemToStringLabel: {
          type: '((item: Item, index: number) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to the text its row is called.',
        },
        canMove: {
          type: "import('@hamur/ui-core').RepeaterCanMove<Item> | undefined",
          initial: 'undefined',
          doc: 'Whether a row may be moved to a place.',
        },
      },
    },
    list: {
      injected: { rows: { from: '../repeaterParts', name: 'injectRepeaterRows' } },
    },
    item: {
      hooks: { from: '../repeaterParts', name: 'injectRepeaterItem' },
      providers: [{ from: '../repeaterParts', name: 'provideRepeaterItem' }],
      types: { value: 'any' },
    },
    remove: {
      hooks: { from: '../repeaterParts', name: 'injectRepeaterItemPart' },
      inputs: ARIA_NAME_INPUTS,
    },
    handle: {
      hooks: { from: '../repeaterParts', name: 'injectRepeaterItemPart' },
      inputs: ARIA_NAME_INPUTS,
    },
    moveButton: {
      hooks: { from: '../repeaterParts', name: 'injectRepeaterItemPart' },
      inputs: ARIA_NAME_INPUTS,
    },
    instructions: { skip: true },
    atMin: { skip: true },
    atMax: { skip: true },
    status: { skip: true },
  },
  'grid-list': {
    root: {
      hooks: { from: '../gridListParts', name: 'injectGridListRoot' },
      providers: [{ from: '../gridListParts', name: 'provideGridListVirtualizerHost' }],
      members: { empty: 'empty' },
      getters: {
        controller: {
          from: '../gridListParts',
          name: 'injectGridListController',
          type: "import('@hamur/ui-dom').GridListController",
        },
      },
      payloads: { onItemMove: 'move' },
      types: {
        value: 'any',
        defaultValue: 'any',
        highlightedValue: 'any',
        items: 'readonly any[]',
        onHighlightChange: 'any',
      },
      transforms: { selectOnPress: trueBoolean },
      inputs: {
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if an item value matches the current value.',
        },
        itemToStringLabel: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item of `items` to its typeahead text.',
        },
        isItemDisabled: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item of `items` is disabled, for rows that are not mounted.',
        },
        canMove: {
          type: "((details: import('@hamur/ui-core').GridListMoveDetails) => boolean) | undefined",
          initial: 'undefined',
          doc: 'Whether a move may happen.',
        },
      },
    },
    item: {
      hooks: { from: '../gridListParts', name: 'injectGridListItem' },
      providers: [{ from: '../gridListParts', name: 'provideGridListItem' }],
      types: { value: 'any' },
      transforms: { selectable: trueBoolean },
      inputs: {
        ...ID_INPUT,
        onAction: {
          type: "((eventDetails: import('@hamur/ui-dom').GridListActionDetails) => void) | undefined",
          initial: 'undefined',
          doc: 'Called when the row is activated: Enter, or a press or Space on a row that does not select. An input, not an output: whether the row has one decides what Enter does.',
        },
      },
    },
    itemContent: { hooks: { from: '../gridListParts', name: 'injectGridListItemPart' } },
    itemText: {
      hooks: { from: '../gridListParts', name: 'injectGridListItemPart' },
      inputs: ID_INPUT,
    },
    itemDescription: {
      hooks: { from: '../gridListParts', name: 'injectGridListItemPart' },
      inputs: ID_INPUT,
    },
    itemIndicator: { hooks: { from: '../gridListParts', name: 'injectGridListItemIndicator' } },
    itemHandle: { hooks: { from: '../gridListParts', name: 'injectGridListItemPart' } },
    group: {
      hooks: { from: '../gridListParts', name: 'injectGridListGroup' },
      providers: [{ from: '../gridListParts', name: 'provideGridListGroup' }],
    },
    groupLabel: {
      hooks: { from: '../gridListParts', name: 'injectGridListGroupLabel' },
      inputs: ID_INPUT,
    },
    status: { skip: true },
  },
  'emoji-picker': {
    root: {
      hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerRoot' },
      payloads: { onEmojiSelect: 'emoji', onSearchChange: 'value', onSkinToneChange: 'value' },
      inputs: {
        filter: {
          type: "((emoji: import('@hamur/ui-core').EmojiDataEntry, query: string) => boolean) | undefined",
          initial: 'undefined',
          doc: 'Replaces the search match. Results keep the data order.',
        },
      },
    },
    search: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerNamed' } },
    searchClear: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerKeyed' } },
    categories: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerNamed' } },
    category: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerKeyed' } },
    list: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerNamed' } },
    group: {
      hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerGroup' },
      inputs: {
        group: {
          type: "import('@hamur/ui-core').EmojiPickerGroup | undefined",
          initial: 'undefined',
          doc: 'The group to render, from the list content template.',
        },
      },
    },
    groupLabel: {
      hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerGroup' },
      inputs: {
        group: {
          type: "import('@hamur/ui-core').EmojiPickerGroup | undefined",
          initial: 'undefined',
          doc: 'The group the label names.',
        },
      },
    },
    row: {
      hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerRow' },
      inputs: {
        row: {
          type: "import('@hamur/ui-core').EmojiPickerRow | undefined",
          initial: 'undefined',
          doc: 'The row to render, from the list content template.',
        },
      },
    },
    item: {
      hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerItem' },
      inputs: {
        cell: {
          type: "import('@hamur/ui-core').EmojiPickerCell | undefined",
          initial: 'undefined',
          doc: 'The emoji to render, from the list content template.',
        },
      },
    },
    skinTone: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerNamed' } },
    skinToneItem: { hooks: { from: '../emojiPickerParts', name: 'injectEmojiPickerKeyed' } },
    status: { skip: true },
  },
  tree: {
    root: {
      hooks: { from: '../treeParts', name: 'injectTreeRoot' },
      providers: [{ from: '../treeParts', name: 'provideTreeVirtualizerHost' }],
      getters: {
        controller: {
          from: '../treeParts',
          name: 'injectTreeController',
          type: "import('@hamur/ui-dom').TreeController",
        },
      },
      payloads: { onItemMove: 'move', expanded: 'value' },
      skipOptions: ['onLoadChildrenError'],
      outputs: {
        loadChildrenError: "import('../types').TreeLoadChildrenErrorEvent",
        itemMove: "import('../types').TreeItemMoveEvent",
      },
      types: {
        value: 'any',
        defaultValue: 'any',
        expanded: 'readonly any[]',
        defaultExpanded: 'readonly any[]',
        highlightedValue: 'any',
        items: 'readonly any[]',
        inputRef: 'RefInput<HTMLInputElement>',
        onHighlightChange: 'any',
      },
      transforms: { selectable: trueBoolean, expandOnPress: trueBoolean },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined' },
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if an item value matches the current value.',
        },
        itemToStringLabel: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item of `items` to its typeahead text.',
        },
        itemToStringValue: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item value to the string a form submits.',
        },
        isItemDisabled: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item of `items` is disabled, for items that are not mounted.',
        },
        getItemChildren: {
          type: '((item: any) => readonly any[] | null | undefined) | undefined',
          initial: 'undefined',
          doc: 'The children of an item of `items`: an array, `null` (not loaded) or `undefined` (a leaf).',
        },
        loadChildren: {
          type: "((item: any, options: import('@hamur/ui-dom').TreeLoadChildrenOptions) => Promise<readonly any[] | void>) | undefined",
          initial: 'undefined',
          doc: 'Called when an item whose children are not loaded is expanded.',
        },
        canMove: {
          type: "((details: import('@hamur/ui-core').TreeMoveDetails) => boolean) | undefined",
          initial: 'undefined',
          doc: 'Whether a move may happen.',
        },
      },
    },
    item: {
      hooks: { from: '../treeParts', name: 'injectTreeItem' },
      providers: [{ from: '../treeParts', name: 'provideTreeItem' }],
      alsoSelectedBy: ['hamurTreeSelectItem'],
      exportAs: 'hamurTreeItem, hamurTreeSelectItem',
      types: { value: 'any' },
      transforms: { selectable: TREE_OPTIONAL_BOOLEAN },
      inputs: ID_INPUT,
    },
    itemContent: {
      hooks: { from: '../treeParts', name: 'injectTreeItemPart' },
      alsoSelectedBy: ['hamurTreeSelectItemContent'],
      exportAs: 'hamurTreeItemContent, hamurTreeSelectItemContent',
    },
    itemText: {
      hooks: { from: '../treeParts', name: 'injectTreeItemPart' },
      alsoSelectedBy: ['hamurTreeSelectItemText'],
      exportAs: 'hamurTreeItemText, hamurTreeSelectItemText',
    },
    itemToggle: {
      hooks: { from: '../treeParts', name: 'injectTreeItemPart' },
      alsoSelectedBy: ['hamurTreeSelectItemToggle'],
      exportAs: 'hamurTreeItemToggle, hamurTreeSelectItemToggle',
    },
    itemIndicator: {
      hooks: { from: '../treeParts', name: 'injectTreeItemIndicator' },
      alsoSelectedBy: ['hamurTreeSelectItemIndicator'],
      exportAs: 'hamurTreeItemIndicator, hamurTreeSelectItemIndicator',
    },
    status: { skip: true },
  },
  'transfer-list': {
    root: {
      hooks: { from: '../transferListParts', name: 'injectTransferListRoot' },
      afterContent: { from: '../transferListParts', name: 'placeTransferListInputs' },
      skipOptions: ['value', 'defaultValue'],
      types: {
        inputRef: 'RefInput<HTMLInputElement>',
      },
      outputs: { valueChange: "import('../types').TransferListValueChangeEvent" },
      inputs: {
        ...ID_INPUT,
        value: {
          type: 'readonly any[] | undefined',
          initial: 'undefined',
          doc: 'The chosen items, in their order. Use when controlled.',
        },
        defaultValue: {
          type: 'readonly any[] | undefined',
          initial: 'undefined',
          doc: 'The chosen items at first, and what a form reset brings back. Use when uncontrolled.',
        },
        itemToStringLabel: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'The text an item is announced, filtered and matched by typeahead with.',
        },
        itemToStringValue: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'The string an item is submitted with.',
        },
        isItemEqualToValue: {
          type: '((item: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item matches a value entry. `Object.is` by default.',
        },
        isItemDisabled: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item is disabled: it cannot be selected, moved or dragged.',
        },
        filter: {
          type: '((item: any, query: string) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item matches a Filter\'s query. A locale-aware "contains" of the label by default.',
        },
      },
    },
    source: {
      hooks: { from: '../transferListParts', name: 'injectTransferListSource' },
      providers: [{ from: '../transferListParts', name: 'provideTransferListSide' }],
    },
    target: {
      hooks: { from: '../transferListParts', name: 'injectTransferListTarget' },
      providers: [{ from: '../transferListParts', name: 'provideTransferListSide' }],
    },
    label: {
      hooks: { from: '../transferListParts', name: 'injectTransferListLabel' },
      host: { '[attr.id]': "part.attr('id')" },
      inputs: ID_INPUT,
    },
    filter: {
      hooks: { from: '../transferListParts', name: 'injectTransferListFilter' },
      host: { '[attr.id]': "part.attr('id')" },
      payloads: { onValueChange: 'value' },
      inputs: {
        ...ID_INPUT,
        disabled: {
          type: 'boolean | undefined',
          initial: 'undefined',
          doc: "Whether the Filter ignores input. When set, it wins over the Root's `disabled`.",
          transform: {
            from: '../../internals/defaultInputs',
            name: 'optionalBoolean',
            input: 'unknown',
          },
        },
      },
    },
    empty: { hooks: { from: '../transferListParts', name: 'injectTransferListEmpty' } },
    action: {
      hooks: { from: '../transferListParts', name: 'injectTransferListAction' },
      own: ['action'],
      inputs: {
        action: {
          type: "import('../types').TransferListActionName",
          initial: '',
          required: true,
          doc: 'What the Action does on press.',
        },
      },
    },
    status: { skip: true },
  },
  'transfer-list-list': {
    root: {
      class: 'TransferListList',
      selector: 'hamurTransferListList',
      exportAs: 'hamurTransferListList',
      hooks: { from: '../transferListParts', name: 'injectTransferListList' },
      providers: [{ from: '../transferListParts', name: 'provideTransferListVirtualizerHost' }],
      skipOptions: ['selection', 'defaultSelection'],
      types: { highlightedValue: 'any', onHighlightChange: 'any' },
      outputs: { selectionChange: "import('../types').TransferListSelectionChangeEvent" },
      injected: { shown: { from: '../transferListParts', name: 'injectTransferListShown' } },
      inputs: {
        selection: {
          type: 'readonly any[] | undefined',
          initial: 'undefined',
          doc: 'The selected items of this List. Use when controlled.',
        },
        defaultSelection: {
          type: 'readonly any[] | undefined',
          initial: 'undefined',
          doc: 'The selected items at first, and what a form reset brings back. Use when uncontrolled.',
        },
      },
    },
    item: {
      class: 'TransferListItem',
      selector: 'hamurTransferListItem',
      exportAs: 'hamurTransferListItem',
      hooks: { from: '../transferListParts', name: 'injectTransferListItem' },
      providers: [{ from: '../transferListParts', name: 'provideTransferListItem' }],
      types: { value: 'any' },
    },
    itemText: {
      class: 'TransferListItemText',
      selector: 'hamurTransferListItemText',
      exportAs: 'hamurTransferListItemText',
    },
    itemIndicator: {
      class: 'TransferListItemIndicator',
      selector: 'hamurTransferListItemIndicator',
      exportAs: 'hamurTransferListItemIndicator',
      hooks: { from: '../transferListParts', name: 'injectTransferListItemIndicator' },
      afterContent: { from: '../../listbox/listboxParts', name: 'appendCheckMark' },
    },
  },
  'data-table': {
    root: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableRoot' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableVirtualizerHost' }],
      transforms: { allowUnsorted: trueBoolean },
      types: {
        value: 'any',
        defaultValue: 'any',
        sort: "import('../types').DataTableSort",
        defaultSort: "import('../types').DataTableSort",
      },
      payloads: { sort: 'value' },
      inputs: {
        isRowEqualToValue: {
          type: '((row: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if a row value matches a selected value.',
        },
        isRowDisabled: {
          type: '((row: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether a value of `rows` is disabled, for rows that are not rendered.',
        },
      },
    },
    caption: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableKeyed' },
      inputs: ID_INPUT,
    },
    header: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableKeyed' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableHeader' }],
    },
    body: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableKeyed' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableBody' }],
    },
    footer: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableKeyed' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableFooter' }],
    },
    row: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableRow' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableRow' }],
      types: { value: 'any' },
      transforms: { selectable: trueBoolean },
      inputs: {
        onAction: {
          type: "((eventDetails: import('@hamur/ui-dom').DataTableActionDetails) => void) | undefined",
          initial: 'undefined',
          doc: 'Grid mode only: called when the row is activated (Enter on a cell without controls, or a press that does not select). An input, not an output: whether the row has one decides what Enter and a press do.',
        },
      },
    },
    columnHeader: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableColumnHeader' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableColumnHeader' }],
    },
    rowHeader: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableRowHeader' },
      inputs: ID_INPUT,
    },
    cell: { hooks: { from: '../dataTableParts', name: 'injectDataTableCell' } },
    sortTrigger: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableSortTrigger' },
      transforms: { nativeButton: trueBoolean },
    },
    sortIndicator: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableSortIndicator' },
    },
    rowCheckbox: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableRowCheckbox' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableCheckbox' }],
      inputs: ID_INPUT,
    },
    selectAllCheckbox: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableSelectAllCheckbox' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableCheckbox' }],
    },
    checkboxIndicator: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableCheckboxIndicator' },
    },
    empty: {
      hooks: { from: '../dataTableParts', name: 'injectDataTableEmpty' },
      providers: [{ from: '../dataTableParts', name: 'provideDataTableRow' }],
    },
    status: { skip: true },
  },
  treegrid: {
    root: {
      hooks: { from: '../treegridParts', name: 'injectTreegridRoot' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridVirtualizerHost' }],
      injected: {
        rows: {
          from: '../treegridParts',
          name: 'injectTreegridRows',
          doc: 'The visible rows, in order: what a Body renders.',
        },
      },
      transforms: { selectOnPress: trueBoolean },
      skipOptions: ['onLoadChildrenError'],
      payloads: { expanded: 'value', sort: 'value' },
      outputs: { loadChildrenError: "import('../types').TreegridLoadChildrenErrorEvent" },
      types: {
        value: 'any',
        defaultValue: 'any',
        items: 'readonly any[]',
        expanded: 'readonly any[]',
        defaultExpanded: 'readonly any[]',
        sort: "import('../types').DataTableSort",
        defaultSort: "import('../types').DataTableSort",
      },
      inputs: {
        getItemChildren: {
          type: '((item: any) => readonly any[] | null | undefined) | undefined',
          initial: 'undefined',
          doc: 'The children of an item: an array, `null` when they are not loaded yet, or `undefined` for a leaf.',
        },
        itemToStringLabel: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'The name of an item, for typeahead and the announcements when its row header has no text.',
        },
        itemToStringValue: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'The string form of an item, which keys the rows a Body renders.',
        },
        isItemEqualToValue: {
          type: '((item: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if an item matches a selected or expanded value.',
        },
        isItemDisabled: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item is disabled; its descendants are too.',
        },
        isItemSelectable: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item can be selected, in a treegrid that is `selectable`.',
        },
        loadChildren: {
          type: "((item: any, options: import('../types').TreegridLoadChildrenOptions) => Promise<readonly any[] | void>) | undefined",
          initial: 'undefined',
          doc: 'Loads the children of an item whose `getItemChildren` is `null`, when it is first expanded.',
        },
      },
    },
    caption: { hooks: { from: '../treegridParts', name: 'injectTreegridKeyed' } },
    header: {
      hooks: { from: '../treegridParts', name: 'injectTreegridKeyed' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridHeader' }],
    },
    body: {
      hooks: { from: '../treegridParts', name: 'injectTreegridKeyed' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridBody' }],
      injected: {
        rows: {
          from: '../treegridParts',
          name: 'injectTreegridRows',
          doc: 'The visible rows, in order: what to render here.',
        },
      },
    },
    footer: {
      hooks: { from: '../treegridParts', name: 'injectTreegridKeyed' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridFooter' }],
    },
    row: {
      hooks: { from: '../treegridParts', name: 'injectTreegridRow' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridRow' }],
      types: { row: "import('../types').TreeRow<any>" },
      inputs: {
        onAction: {
          type: "((eventDetails: import('../types').TreegridActionDetails) => void) | undefined",
          initial: 'undefined',
          doc: 'Called when the row is activated (Enter on the row or on a cell without controls, or a press that does not select). An input, not an output: whether the row has one decides what a press does.',
        },
      },
    },
    columnHeader: {
      hooks: { from: '../treegridParts', name: 'injectTreegridColumnHeader' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridColumnHeader' }],
    },
    rowHeader: { hooks: { from: '../treegridParts', name: 'injectTreegridRowHeader' } },
    cell: { hooks: { from: '../treegridParts', name: 'injectTreegridCell' } },
    rowToggle: { hooks: { from: '../treegridParts', name: 'injectTreegridRowToggle' } },
    sortTrigger: {
      hooks: { from: '../treegridParts', name: 'injectTreegridSortTrigger' },
      transforms: { nativeButton: trueBoolean },
    },
    sortIndicator: { hooks: { from: '../treegridParts', name: 'injectTreegridSortIndicator' } },
    rowCheckbox: {
      hooks: { from: '../treegridParts', name: 'injectTreegridRowCheckbox' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridCheckbox' }],
    },
    selectAllCheckbox: {
      hooks: { from: '../treegridParts', name: 'injectTreegridSelectAllCheckbox' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridCheckbox' }],
    },
    checkboxIndicator: {
      hooks: { from: '../treegridParts', name: 'injectTreegridCheckboxIndicator' },
    },
    empty: {
      hooks: { from: '../treegridParts', name: 'injectTreegridEmpty' },
      providers: [{ from: '../treegridParts', name: 'provideTreegridRow' }],
    },
    status: { skip: true },
  },
  tour: {
    root: {
      hooks: { from: TOUR_PARTS, name: 'injectTourRoot' },
      skipOptions: ['steps', 'open', 'step'],
      types: {
        actionsRef: "{ current: import('../types').TourRootActions | null }",
        onStepChange: "import('../types').TourStepChangeEvent",
      },
      inputs: {
        steps: {
          type: "readonly import('../types').TourStep<any>[]",
          initial: '',
          required: true,
          doc: 'The steps of the tour, in order. Each step has a unique `id`.',
        },
        openInput: {
          type: 'boolean | undefined',
          initial: 'undefined',
          alias: 'open',
          doc: 'Whether the tour is open. Controlled when defined at first.',
        },
        stepInput: {
          type: 'string | undefined',
          initial: 'undefined',
          alias: 'step',
          doc: 'The id of the shown step. Controlled when defined.',
        },
      },
      injected: {
        step: { from: TOUR_PARTS, name: 'injectTourStep', owner: true },
        index: { from: TOUR_PARTS, name: 'injectTourIndex', owner: true },
        count: { from: TOUR_PARTS, name: 'injectTourCount', owner: true },
        first: { from: TOUR_PARTS, name: 'injectTourFirst', owner: true },
        last: { from: TOUR_PARTS, name: 'injectTourLast', owner: true },
        open: { from: TOUR_PARTS, name: 'injectTourOpen', owner: true },
      },
      getters: {
        controller: {
          from: TOUR_PARTS,
          name: 'injectTourController',
          type: "import('@hamur/ui-dom/tour').TourController",
        },
      },
    },
    progress: { hooks: { from: TOUR_PARTS, name: 'injectTourProgress' } },
    previous: { hooks: { from: TOUR_PARTS, name: 'injectTourPrevious' } },
    next: { hooks: { from: TOUR_PARTS, name: 'injectTourNext' } },
    skip: { hooks: { from: TOUR_PARTS, name: 'injectTourSkip' } },
    close: { hooks: { from: TOUR_PARTS, name: 'injectTourClose' } },
  },
  'media-player': {
    root: {
      hooks: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerRoot' },
      afterContent: { from: MEDIA_PLAYER_PARTS, name: 'appendMediaPlayerStatus' },
      // An input named `duration` beside `durationChange` would let `[(duration)]` compile and get its event object.
      skipOptions: ['duration'],
      inputs: {
        ...ARIA_NAME_INPUTS,
        fallbackDuration: {
          type: 'number | undefined',
          initial: 'undefined',
          doc: 'The duration in seconds of a media that does not report one, such as a recorded file, which\ncannot be sought without it. Called `duration` in the other frameworks.',
          transform: {
            from: '../../internals/defaultInputs',
            name: 'optionalNumber',
            input: 'unknown',
          },
        },
      },
      types: { textTrack: 'string | null', defaultTextTrack: 'string | null' },
      payloads: {
        onVolumeChange: 'volume',
        onMutedChange: 'muted',
        onPlaybackRateChange: 'playbackRate',
        onTextTrackChange: 'textTrack',
        onTextTracksChange: 'textTracks',
        onPlayingChange: 'playing',
        onCurrentTimeChange: 'currentTime',
        onFullscreenChange: 'fullscreen',
        onPictureInPictureChange: 'pictureInPicture',
        onDurationChange: 'duration',
        onPlayError: 'error',
        onError: 'error',
      },
      transforms: {
        volume: optionalNumberTransform,
        defaultVolume: optionalNumberTransform,
        playbackRate: optionalNumberTransform,
        defaultPlaybackRate: optionalNumberTransform,
        muted: {
          from: '../../internals/defaultInputs',
          name: 'optionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultMuted: {
          from: '../../internals/defaultInputs',
          name: 'optionalBoolean',
          input: 'unknown',
          type: 'boolean | undefined',
          initial: 'undefined',
        },
        defaultCurrentTime: mediaPlayerNumber('toDefaultCurrentTime'),
        seekStep: mediaPlayerNumber('toSeekStep'),
        volumeStep: mediaPlayerNumber('toVolumeStep'),
        idleTimeout: mediaPlayerNumber('toIdleTimeout'),
        keyboardShortcuts: defaultTrueBoolean,
      },
      injected: { snapshot: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerSnapshot' } },
      getters: {
        controller: {
          from: MEDIA_PLAYER_PARTS,
          name: 'injectMediaPlayerController',
          type: "import('@hamur/ui-dom').MediaPlayerController",
        },
      },
    },
    media: { hooks: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerMedia' } },
    controls: { hooks: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerControls' } },
    playButton: mediaPlayerButton('injectMediaPlayerPlayButton'),
    seekButton: {
      ...mediaPlayerButton('injectMediaPlayerSeekButton'),
      injected: {
        amountInput: {
          from: MEDIA_PLAYER_PARTS,
          name: 'injectMediaPlayerAmountInput',
          owner: true,
          doc: 'The `amount` input under its member name before decision 177 (the styled layer reads it).',
        },
      },
    },
    muteButton: mediaPlayerButton('injectMediaPlayerMuteButton'),
    captionsButton: mediaPlayerButton('injectMediaPlayerCaptionsButton'),
    pictureInPictureButton: mediaPlayerButton('injectMediaPlayerPictureInPictureButton'),
    fullscreenButton: mediaPlayerButton('injectMediaPlayerFullscreenButton'),
    seekBuffered: { hooks: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerSeekBuffered' } },
    time: {
      hooks: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerTime' },
      afterContent: { from: MEDIA_PLAYER_PARTS, name: 'appendMediaPlayerTime' },
      transforms: {
        type: {
          from: MEDIA_PLAYER_PARTS,
          name: 'toTimeType',
          input: 'unknown',
          type: "import('@hamur/ui-core').MediaPlayerTimeType",
        },
      },
    },
    timeSpoken: { skip: true },
    timeDrawn: { skip: true },
    error: { hooks: { from: MEDIA_PLAYER_PARTS, name: 'injectMediaPlayerError' } },
    status: { skip: true },
  },
  'voice-recorder': {
    root: {
      hooks: { from: VOICE_RECORDER_PARTS, name: 'injectVoiceRecorderRoot' },
      afterContent: { from: VOICE_RECORDER_PARTS, name: 'appendVoiceRecorderInput' },
      types: {
        value: "import('@hamur/ui-core').VoiceRecording | null",
        defaultValue: "import('@hamur/ui-core').VoiceRecording | null",
      },
      transforms: {
        cancelDistance: optionalNumberTransform,
        lockDistance: optionalNumberTransform,
        minDuration: optionalNumberTransform,
        maxDuration: optionalNumberTransform,
        warningTime: optionalNumberTransform,
        bitsPerSecond: optionalNumberTransform,
        bars: optionalNumberTransform,
      },
    },
    trigger: voiceRecorderButton('injectVoiceRecorderButton'),
    pause: voiceRecorderButton('injectVoiceRecorderButton'),
    cancel: voiceRecorderButton('injectVoiceRecorderButton'),
    time: {
      hooks: { from: VOICE_RECORDER_PARTS, name: 'injectVoiceRecorderTime' },
      afterContent: { from: VOICE_RECORDER_PARTS, name: 'appendVoiceRecorderTime' },
      transforms: {
        type: {
          from: VOICE_RECORDER_PARTS,
          name: 'toTimeType',
          input: 'unknown',
          type: "import('@hamur/ui-core').VoiceRecorderTimeType",
        },
      },
    },
    timeSpoken: { skip: true },
    timeDrawn: { skip: true },
    waveform: { hooks: { from: VOICE_RECORDER_PARTS, name: 'injectVoiceRecorderWaveform' } },
    error: { hooks: { from: VOICE_RECORDER_PARTS, name: 'injectVoiceRecorderError' } },
    input: { skip: true },
  },
  spotlight: {
    root: {
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightRoot' },
      types: {
        items: 'any',
        filteredItems: 'readonly any[]',
        filter: '((item: any, query: string, toString?: any) => boolean) | null',
        actionsRef: "{ current: import('../types').SpotlightRootActions | null }",
      },
      skipOptions: ['itemToStringValue', 'value', 'locale', 'onItemHighlighted'],
      inputs: {
        value: {
          type: 'string | undefined',
          initial: 'undefined',
          doc: 'The query. Use when controlled.',
        },
        defaultValue: {
          type: 'string | undefined',
          initial: 'undefined',
          doc: 'The query at first. Use `value` to control it.',
        },
        itemToStringValue: {
          type: '((itemValue: any) => string) | undefined',
          initial: 'undefined',
        },
        locale: {
          type: 'Intl.LocalesArgument',
          initial: 'undefined',
          doc: 'The locale to use for string comparison.',
        },
      },
      outputs: {
        itemHighlighted: '{ value: any; details: any }',
        valueChange: "{ value: string; details: import('../types').SpotlightChangeEventDetails }",
      },
    },
    trigger: { check: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightTriggerCheck' } },
    popup: {
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightPopup' },
      providers: [{ from: SPOTLIGHT_PARTS, name: 'provideSpotlightCommand' }],
    },
  },
  'spotlight-command': {
    root: { skip: true },
    input: {
      class: 'SpotlightInput',
      selector: 'hamurSpotlightInput',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightInput' },
      inputs: ID_INPUT,
    },
    list: {
      class: 'SpotlightList',
      selector: 'hamurSpotlightList',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightList' },
      inputs: { children: { type: 'unknown', initial: 'undefined' } },
    },
    group: {
      class: 'SpotlightGroup',
      selector: 'hamurSpotlightGroup',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightGroup' },
      providers: [comboboxHook('provideComboboxGroupContext', SPOTLIGHT_COMBOBOX)],
      inputs: { items: { type: 'readonly any[] | undefined', initial: 'undefined' } },
    },
    groupLabel: {
      class: 'SpotlightGroupLabel',
      selector: 'hamurSpotlightGroupLabel',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightCommandPart' },
      host: { '[attr.id]': 'resolvedId()' },
      inputs: ID_INPUT,
      injected: {
        resolvedId: {
          ...comboboxHook('injectComboboxGroupLabelId', SPOTLIGHT_COMBOBOX),
          owner: true,
        },
      },
    },
    item: {
      class: 'SpotlightItem',
      selector: 'hamurSpotlightItem',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightItem' },
      providers: [comboboxHook('provideComboboxItemContext', SPOTLIGHT_COMBOBOX)],
      host: {
        '[attr.aria-posinset]': "part.attr('aria-posinset')",
        '[attr.aria-setsize]': "part.attr('aria-setsize')",
      },
      inputs: { index: { type: 'number | undefined', initial: 'undefined' } },
    },
    empty: {
      class: 'SpotlightEmpty',
      selector: 'hamurSpotlightEmpty',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightEmpty' },
    },
    status: {
      class: 'SpotlightStatus',
      selector: 'hamurSpotlightStatus',
      hooks: { from: SPOTLIGHT_PARTS, name: 'injectSpotlightStatus' },
    },
    separator: { skip: true },
    value: { skip: true },
    trigger: { skip: true },
    inputGroup: { skip: true },
    clear: { skip: true },
    label: { skip: true },
    icon: { skip: true },
    portal: { skip: true },
    backdrop: { skip: true },
    positioner: { skip: true },
    popup: { skip: true },
    arrow: { skip: true },
    row: { skip: true },
    itemIndicator: { skip: true },
    hiddenInput: { skip: true },
  },
  'json-tree-view': {
    root: {
      hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewRoot' },
      afterContent: { from: '../jsonTreeViewParts', name: 'markJsonTreeViewReady' },
      providers: [
        { from: '../jsonTreeViewParts', name: 'provideJsonTreeViewContext' },
        { from: '../jsonTreeViewParts', name: 'provideJsonTreeViewVirtualizerHost' },
      ],
      payloads: { expanded: 'value' },
      types: {
        expanded: 'readonly string[]',
        defaultExpanded: 'readonly string[]',
        onMatchCountChange: 'number',
        onItemCopy: "import('@hamur/ui-core').JsonTreeViewCopyDetails",
        onHighlightChange: "import('@hamur/ui-core').JsonTreeViewNode | null",
      },
      transforms: {
        query: {
          from: '../jsonTreeViewParts',
          name: 'toQuery',
          input: 'string | null | undefined',
          type: 'string',
        },
      },
      inputs: {
        id: { type: 'string | undefined', initial: 'undefined' },
        getCopyText: {
          type: "((node: import('@hamur/ui-core').JsonTreeViewNode) => string) | undefined",
          initial: 'undefined',
          doc: 'Returns the text Ctrl/Cmd+C copies for a node.',
        },
      },
      injected: {
        context: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewRootContext' },
        template: JSON_CONTEXT('template'),
        templateAnchor: JSON_CONTEXT('templateAnchor'),
        customRows: JSON_CONTEXT('customRows'),
        isVirtualized: JSON_CONTEXT('isVirtualized'),
        shownRoots: JSON_CONTEXT('shownRoots'),
        rows: JSON_CONTEXT('rows'),
        nodes: JSON_CONTEXT('nodes'),
        empty: JSON_CONTEXT('empty'),
        filtering: JSON_CONTEXT('filtering'),
        nodeOf: JSON_CONTEXT('nodeOf'),
        getMembers: JSON_CONTEXT('getMembers'),
        isShown: JSON_CONTEXT('isShown'),
      },
      getters: {
        json: {
          from: '../jsonTreeViewParts',
          name: 'injectJsonController',
          type: "import('@hamur/ui-dom').JsonTreeViewController",
        },
      },
    },
    item: {
      hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewItem' },
      providers: [{ from: '../jsonTreeViewParts', name: 'provideTreeItem' }],
      inputs: ID_INPUT,
    },
    itemContent: {
      hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewItemPart' },
      state: "import('../jsonTreeViewParts').JsonItemContentState",
    },
    itemToggle: {
      hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewItemPart' },
      state: "import('../jsonTreeViewParts').JsonItemToggleState",
    },
    key: { hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewKey' } },
    value: { hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewValue' } },
    count: { hooks: { from: '../jsonTreeViewParts', name: 'injectJsonTreeViewCount' } },
    empty: { skip: true },
    status: { skip: true },
    descriptions: { skip: true },
  },
  'tree-select': {
    root: {
      hooks: { from: '../treeSelectParts', name: 'injectTreeSelectRoot' },
      extends: { from: '../TreeSelectRoot', name: 'TreeSelectRootBase' },
      providers: [
        { from: '../../internals/pickerPopover', name: 'providePopoverRoot' },
        { from: '../treeSelectParts', name: 'provideTreeSelectRoot', spread: 'PRIMITIVE' },
      ],
      exportAs: 'hamurTreeSelectRoot',
      payloads: { expanded: 'value', inputValue: 'value' },
      skipOptions: ['onLoadChildrenError'],
      outputs: { loadChildrenError: "import('../types').TreeSelectLoadChildrenErrorEvent" },
      types: {
        value: 'any',
        defaultValue: 'any',
        expanded: 'readonly any[]',
        defaultExpanded: 'readonly any[]',
        items: 'readonly any[]',
        onHighlightChange: 'any',
        filter: "import('../types').TreeSelectFilter | null",
      },
      transforms: { selectable: trueBoolean, expandOnPress: trueBoolean },
      inputs: {
        ...ID_INPUT,
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input element.',
        },
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if an item value matches the current value.',
        },
        itemToStringLabel: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to its text, for the value, typeahead and items that are not mounted.',
        },
        itemToStringValue: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item value to a string for form submission.',
        },
        isItemDisabled: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item of `items` is disabled, for items that are not mounted.',
        },
        getItemChildren: {
          type: '((item: any) => readonly any[] | null | undefined) | undefined',
          initial: 'undefined',
          doc: 'The children of an item of `items`: an array, `null` (not loaded) or `undefined` (a leaf).',
        },
        loadChildren: {
          type: "((item: any, options: import('@hamur/ui-dom').TreeLoadChildrenOptions) => Promise<readonly any[] | void>) | undefined",
          initial: 'undefined',
          doc: 'Called when an item whose children are not loaded is expanded. Not called while filtering.',
        },
      },
    },
    trigger: { skip: true },
    value: {
      hooks: { from: '../treeSelectParts', name: 'injectTreeSelectValue' },
      types: { placeholder: 'string' },
      inputs: {
        children: {
          type: '((value: any) => unknown) | undefined',
          initial: 'undefined',
          doc: 'Returns the content of the value.',
        },
      },
    },
    icon: { hooks: { from: '../treeSelectParts', name: 'injectTreeSelectIcon' } },
    clear: { hooks: { from: '../treeSelectParts', name: 'injectTreeSelectClear' } },
    input: { hooks: { from: '../treeSelectParts', name: 'injectTreeSelectInput' } },
    tree: {
      hooks: { from: '../treeSelectParts', name: 'injectTreeSelectTree' },
      providers: [{ from: '../treeSelectParts', name: 'provideTreeSelectVirtualizerHost' }],
      inputs: ID_INPUT,
    },
    treeStatus: { skip: true },
    item: { skip: true },
    itemContent: { skip: true },
    itemText: { skip: true },
    itemToggle: { skip: true },
    itemIndicator: { skip: true },
  },
  cascader: {
    root: {
      hooks: { from: '../cascaderParts', name: 'injectCascaderRoot' },
      extends: { from: '../CascaderRoot', name: 'CascaderRootBase' },
      providers: [{ from: '../../internals/pickerPopover', name: 'providePopoverRoot' }],
      exportAs: 'hamurCascaderRoot',
      getters: {
        controller: {
          from: '../cascaderParts',
          name: 'injectCascaderController',
          type: "import('@hamur/ui-dom').CascaderController",
        },
      },
      payloads: { inputValue: 'value' },
      skipOptions: ['onLoadChildrenError', 'onItemHighlighted'],
      outputs: { loadChildrenError: "import('../types').CascaderLoadChildrenErrorEvent" },
      types: {
        value: 'any',
        defaultValue: 'any',
        highlightedValue: 'any',
        items: 'readonly any[]',
        filteredItems: 'readonly any[]',
        onHighlightChange: 'any',
        filter: "import('../types').CascaderFilter | null",
      },
      inputs: {
        ...ID_INPUT,
        inputRef: {
          type: 'RefInput<HTMLInputElement>',
          initial: 'undefined',
          doc: 'Receives the hidden input element.',
        },
        getItemChildren: {
          type: '((item: any) => readonly any[] | null | undefined) | undefined',
          initial: 'undefined',
          doc: 'The children of an item: an array (a parent), `null` (a parent not loaded) or `undefined` (a leaf).',
        },
        isItemSelectable: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item can be selected, when `allowParentSelection` leaves it to the app.',
        },
        isItemDisabled: {
          type: '((item: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether an item is disabled.',
        },
        itemToStringLabel: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to its text, for the path text, typeahead and the filter.',
        },
        itemToStringValue: {
          type: '((item: any) => string) | undefined',
          initial: 'undefined',
          doc: 'Converts an item to a string for form submission.',
        },
        isItemEqualToValue: {
          type: '((itemValue: any, value: any) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Custom comparison logic used to determine if an item matches the value.',
        },
        loadChildren: {
          type: "import('../types').CascaderLoadChildren | undefined",
          initial: 'undefined',
          doc: 'Called when the highlight lands on a parent whose children are `null`.',
        },
        onItemHighlighted: {
          type: "((item: any, eventDetails: import('../types').CascaderRootHighlightEventDetails) => void) | undefined",
          initial: 'undefined',
          doc: "Virtualized only: called when the highlight moves, with the item's index and level, so the app can scroll a row that is not mounted into its column.",
        },
      },
    },
    trigger: { skip: true },
    label: {
      hooks: { from: '../cascaderParts', name: 'injectCascaderLabel' },
      host: { '[attr.id]': 'part.id()' },
      inputs: ID_INPUT,
    },
    value: {
      hooks: { from: '../cascaderParts', name: 'injectCascaderValue' },
      inputs: {
        ...ID_INPUT,
        children: {
          type: '((value: any, paths: any[][]) => unknown) | undefined',
          initial: 'undefined',
          doc: 'What to show for the value instead of the path texts: a function of the value and its paths.',
        },
      },
    },
    icon: { hooks: { from: '../cascaderParts', name: 'injectCascaderIcon' } },
    clear: { hooks: { from: '../cascaderParts', name: 'injectCascaderClear' } },
    input: { hooks: { from: '../cascaderParts', name: 'injectCascaderInput' } },
    columns: {
      hooks: { from: '../cascaderParts', name: 'injectCascaderColumns' },
      providers: [{ from: '../cascaderParts', name: 'provideCascaderColumns' }],
      inputs: ID_INPUT,
      injected: {
        columns: { from: '../cascaderParts', name: 'injectCascaderColumnList' },
        treeId: { from: '../cascaderParts', name: 'injectCascaderTreeId' },
        virtualFocus: { from: '../cascaderParts', name: 'injectCascaderVirtualFocus' },
      },
    },
    columnsStatus: { skip: true },
    column: {
      hooks: { from: '../cascaderParts', name: 'injectCascaderColumn' },
      providers: [{ from: '../cascaderParts', name: 'provideCascaderColumn' }],
      own: ['column'],
      inputs: {
        column: {
          type: "import('@hamur/ui-core').CascaderColumn",
          initial: '',
          doc: 'The column to render, as `hamurCascaderColumns` hands it over.',
          required: true,
        },
      },
    },
    item: {
      hooks: { from: '../cascaderParts', name: 'injectCascaderItem' },
      providers: [{ from: '../cascaderParts', name: 'provideCascaderItem' }],
      own: ['value'],
      inputs: {
        ...ID_INPUT,
        value: {
          type: 'any',
          initial: '',
          doc: "The item, one of its column's `items`.",
          required: true,
        },
      },
    },
    itemText: { hooks: { from: '../cascaderParts', name: 'injectCascaderItemText' } },
    itemIndicator: { hooks: { from: '../cascaderParts', name: 'injectCascaderItemIndicator' } },
    itemIcon: { hooks: { from: '../cascaderParts', name: 'injectCascaderItemIcon' } },
    empty: { hooks: { from: '../cascaderParts', name: 'injectCascaderEmpty' } },
    status: { hooks: { from: '../cascaderParts', name: 'injectCascaderStatus' } },
  },
  scheduler: {
    root: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerRoot' },
      afterContent: { from: '../schedulerParts', name: 'appendSchedulerStatus' },
      payloads: { view: 'value', date: 'value' },
      types: {
        value: "import('@hamur/ui-core').SchedulerRange | null",
        defaultValue: "import('@hamur/ui-core').SchedulerRange | null",
      },
      transforms: {
        firstDayOfWeek: {
          from: '../schedulerParts',
          name: 'toOptionalNumber',
          input: 'number | string | null | undefined',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
      getters: {
        controller: {
          from: '../schedulerParts',
          name: 'injectSchedulerController',
          type: "import('@hamur/ui-dom').SchedulerController",
        },
      },
      inputs: {
        isSlotUnavailable: {
          type: '((start: string, end: string) => boolean) | undefined',
          initial: 'undefined',
          doc: 'Whether a range cannot be selected or dropped on.',
        },
        actionsRef: {
          type: "{ current: import('@hamur/ui-core').SchedulerActions | null } | undefined",
          initial: 'undefined',
          doc: "Receives the controller's actions.",
        },
      },
    },
    status: { skip: true },
    heading: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerHeading' },
      inputs: ID_INPUT,
    },
    prevButton: { hooks: { from: '../schedulerParts', name: 'injectSchedulerPrevButton' } },
    nextButton: { hooks: { from: '../schedulerParts', name: 'injectSchedulerNextButton' } },
    todayButton: { hooks: { from: '../schedulerParts', name: 'injectSchedulerTodayButton' } },
    grid: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerGrid' },
      inputs: {
        children: {
          type: "((grid: import('@hamur/ui-core').SchedulerGridData) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the grid whose result is rendered as the grid's content (the mirror's children function). In a template, use `hamurSchedulerGridContent` or `data()` instead.",
        },
      },
      injected: { data: { from: '../schedulerParts', name: 'injectSchedulerGridData' } },
    },
    gridHeader: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerGridHeader' },
      providers: [{ from: '../schedulerParts', name: 'provideSchedulerGridHeader' }],
    },
    gridBody: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerGridBody' },
      providers: [{ from: '../schedulerParts', name: 'provideSchedulerGridBody' }],
    },
    gridRow: { hooks: { from: '../schedulerParts', name: 'injectSchedulerGridRow' } },
    headerCell: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerHeaderCell' },
      transforms: {
        weekday: {
          from: '../schedulerParts',
          name: 'toOptionalNumber',
          input: 'number | string | null | undefined',
          type: 'number | undefined',
          initial: 'undefined',
        },
      },
    },
    rowHeader: { hooks: { from: '../schedulerParts', name: 'injectSchedulerRowHeader' } },
    slot: { hooks: { from: '../schedulerParts', name: 'injectSchedulerSlot' } },
    event: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerEvent' },
      own: ['event'],
      inputs: {
        event: {
          type: "import('@hamur/ui-core').SchedulerEvent",
          initial: '',
          doc: 'The event to draw.',
          required: true,
        },
      },
    },
    moveHandle: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerMoveHandle' },
      own: ['event'],
      inputs: {
        ...ID_INPUT,
        event: {
          type: "import('@hamur/ui-core').SchedulerEvent",
          initial: '',
          doc: 'The event whose handle this is.',
          required: true,
        },
      },
    },
    resizeHandle: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerResizeHandle' },
      own: ['event', 'edge'],
      inputs: {
        ...ID_INPUT,
        event: {
          type: "import('@hamur/ui-core').SchedulerEvent",
          initial: '',
          doc: 'The event whose handle this is.',
          required: true,
        },
        edge: {
          type: "'start' | 'end'",
          initial: '',
          doc: 'The edge of the event the handle resizes.',
          required: true,
        },
      },
    },
    placeholder: { hooks: { from: '../schedulerParts', name: 'injectSchedulerPlaceholder' } },
    nowIndicator: { hooks: { from: '../schedulerParts', name: 'injectSchedulerNowIndicator' } },
    moreButton: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerMoreButton' },
      state: '{ count: number }',
      own: ['date', 'count'],
      inputs: {
        date: {
          type: 'string',
          initial: '',
          doc: 'The day whose hidden events the button stands for.',
          required: true,
        },
        count: {
          type: 'number',
          initial: '',
          doc: 'The number of hidden events.',
          required: true,
          transform: { from: '../schedulerParts', name: 'toNumber', input: 'number | string' },
        },
      },
    },
    agenda: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerAgenda' },
      providers: [{ from: '../schedulerParts', name: 'provideSchedulerAgenda' }],
      inputs: {
        children: {
          type: "((agenda: import('@hamur/ui-core').SchedulerAgendaData) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the agenda whose result is rendered as its content (the mirror's children function). In a template, use `hamurSchedulerAgendaContent` or `data()` instead.",
        },
      },
      injected: { data: { from: '../schedulerParts', name: 'injectSchedulerAgendaData' } },
    },
    agendaDay: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerAgendaDay' },
      providers: [{ from: '../schedulerParts', name: 'provideSchedulerAgendaDay' }],
      own: ['date'],
      inputs: {
        date: { type: 'string', initial: '', doc: 'The day, a `DateString`.', required: true },
      },
    },
    agendaHeading: {
      hooks: { from: '../schedulerParts', name: 'injectSchedulerAgendaHeading' },
      inputs: ID_INPUT,
    },
    empty: { hooks: { from: '../schedulerParts', name: 'injectSchedulerEmpty' } },
  },
  calendar: {
    root: angularCalendarRoot('injectCalendarKindRoot', 'day', true, true),
    prevButton: {
      hooks: ngCalendarHook('injectCalendarPart'),
      alsoSelectedBy: calendarFamilies('PrevButton'),
    },
    nextButton: {
      hooks: ngCalendarHook('injectCalendarPart'),
      alsoSelectedBy: calendarFamilies('NextButton'),
    },
    heading: {
      hooks: ngCalendarHook('injectCalendarHeading'),
      alsoSelectedBy: calendarFamilies('Heading'),
      inputs: ID_INPUT,
    },
    viewTrigger: {
      hooks: ngCalendarHook('injectCalendarPart'),
      alsoSelectedBy: calendarFamilies('ViewTrigger', 4),
    },
    grid: {
      hooks: ngCalendarHook('injectCalendarGrid'),
      alsoSelectedBy: calendarFamilies('Grid', 2),
      providers: [ngCalendarHook('CALENDAR_GRID_PROVIDER')],
      members: { month: 'month' },
      injected: {
        grid: { ...ngCalendarHook('injectCalendarGridData'), owner: true },
        label: calendarGridField('injectCalendarGridField', 'label'),
        weeks: calendarGridField('injectCalendarGridField', 'weeks'),
        weekdays: calendarGridField('injectCalendarGridField', 'weekdays'),
      },
      inputs: {
        children: {
          type: "((grid: import('@hamur/ui-core').CalendarGrid) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the grid whose result is rendered as the grid's content (upstream's children function). In a template, use `hamurCalendarGridContent` or the directive's signals instead.",
        },
      },
    },
    monthGrid: {
      hooks: ngCalendarHook('injectCalendarMonthGrid'),
      alsoSelectedBy: calendarFamilies('MonthGrid', 4),
      providers: [ngCalendarHook('CALENDAR_GRID_PROVIDER')],
      members: { year: 'year' },
      injected: {
        shown: { ...ngCalendarHook('injectCalendarGridShown'), owner: true },
        grid: { ...ngCalendarHook('injectCalendarMonthGridData'), owner: true },
        label: calendarGridField('injectCalendarMonthGridField', 'label'),
        rows: calendarGridField('injectCalendarMonthGridField', 'rows'),
      },
      inputs: {
        children: {
          type: "((grid: import('@hamur/ui-core').CalendarMonthGridData) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the grid whose result is rendered as the grid's content (upstream's children function). In a template, use `hamurCalendarMonthGridContent` or the directive's signals instead.",
        },
      },
    },
    yearGrid: {
      hooks: ngCalendarHook('injectCalendarYearGrid'),
      alsoSelectedBy: calendarFamilies('YearGrid'),
      providers: [ngCalendarHook('CALENDAR_GRID_PROVIDER')],
      members: { first: 'first', last: 'last' },
      injected: {
        shown: { ...ngCalendarHook('injectCalendarGridShown'), owner: true },
        grid: { ...ngCalendarHook('injectCalendarYearGridData'), owner: true },
        label: calendarGridField('injectCalendarYearGridField', 'label'),
        rows: calendarGridField('injectCalendarYearGridField', 'rows'),
      },
      inputs: {
        children: {
          type: "((grid: import('@hamur/ui-core').CalendarYearGridData) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the grid whose result is rendered as the grid's content (upstream's children function). In a template, use `hamurCalendarYearGridContent` or the directive's signals instead.",
        },
      },
    },
    gridHeader: {
      hooks: ngCalendarHook('injectCalendarSection'),
      alsoSelectedBy: [...calendarFamilies('GridHeader', 2), 'hamurWeekCalendarGridHeader'],
      exportAs: 'hamurCalendarGridHeader, hamurWeekCalendarGridHeader',
    },
    headerCell: {
      hooks: ngCalendarHook('injectCalendarHeaderCell'),
      alsoSelectedBy: calendarFamilies('HeaderCell', 2),
    },
    gridBody: {
      hooks: ngCalendarHook('injectCalendarSection'),
      alsoSelectedBy: [...calendarFamilies('GridBody'), 'hamurWeekCalendarGridBody'],
      exportAs: 'hamurCalendarGridBody, hamurWeekCalendarGridBody',
    },
    gridRow: {
      hooks: ngCalendarHook('injectCalendarSection'),
      alsoSelectedBy: [...calendarFamilies('GridRow'), 'hamurWeekCalendarGridRow'],
      exportAs: 'hamurCalendarGridRow, hamurWeekCalendarGridRow',
    },
    cell: {
      hooks: ngCalendarHook('injectCalendarCell'),
      alsoSelectedBy: calendarFamilies('Cell'),
      providers: [ngCalendarHook('CALENDAR_CELL_PROVIDER')],
      types: {
        date: coreType('DateString'),
        month: coreType('MonthString'),
        year: coreType('YearString'),
      },
    },
    day: {
      hooks: ngCalendarHook('injectCalendarDay'),
      alsoSelectedBy: calendarFamilies('Day', 2),
    },
    month: {
      hooks: ngCalendarHook('injectCalendarMonth'),
      alsoSelectedBy: calendarFamilies('Month', 4),
    },
    year: {
      hooks: ngCalendarHook('injectCalendarYear'),
      alsoSelectedBy: calendarFamilies('Year'),
    },
    ...CALENDAR_RENDERED,
  },
  'date-picker': {
    root: angularPickerRoot('injectDatePickerRoot', 'day', 'DatePickerRoot', true, true),
    preset: {
      hooks: ngPickerHook('injectPickerPart', NG_PICKER_OWN),
      alsoSelectedBy: pickerFamilies('Preset', ['MonthPicker', 'YearPicker', 'TimePicker']),
      exportAs: 'hamurDatePickerPreset',
      types: { value: coreType('DatePickerUnitPreset') },
    },
    ...PICKER_SKIP_RANGE,
  },
  'date-range-picker': {
    root: angularPickerRoot('injectDateRangePickerRoot', 'day', 'DateRangePickerRoot', false),
    control: {
      hooks: ngPickerHook('injectDateRangePickerControl'),
      alsoSelectedBy: pickerFamilies('Control', [
        'MonthRangePicker',
        'YearRangePicker',
        'TimeRangePicker',
      ]),
      exportAs: 'hamurDateRangePickerControl',
      inputs: ID_INPUT,
    },
    separator: {
      hooks: ngPickerHook('injectPickerPart'),
      alsoSelectedBy: pickerFamilies('Separator', [
        'MonthRangePicker',
        'YearRangePicker',
        'TimeRangePicker',
      ]),
      exportAs: 'hamurDateRangePickerSeparator',
    },
    clear: {
      hooks: ngPickerHook('injectPickerPart'),
      alsoSelectedBy: pickerFamilies('Clear', [
        'MonthRangePicker',
        'YearRangePicker',
        'TimeRangePicker',
      ]),
      exportAs: 'hamurDateRangePickerClear',
    },
    preset: { skip: true },
    hiddenInput: { skip: true },
  },
  'month-picker': {
    root: angularPickerRoot('injectMonthPickerRoot', 'month', 'MonthPickerRoot', true),
    ...PICKER_RENDERED,
  },
  'month-range-picker': {
    root: angularPickerRoot('injectMonthRangePickerRoot', 'month', 'MonthRangePickerRoot', false),
    ...PICKER_RENDERED,
  },
  'year-picker': {
    root: angularPickerRoot('injectYearPickerRoot', 'year', 'YearPickerRoot', true),
    ...PICKER_RENDERED,
  },
  'year-range-picker': {
    root: angularPickerRoot('injectYearRangePickerRoot', 'year', 'YearRangePickerRoot', false),
    ...PICKER_RENDERED,
  },
  'time-picker': {
    root: angularPickerRoot('injectTimePickerRoot', 'time', 'TimePickerRoot', true),
    ...PICKER_RENDERED,
    ...TIME_PICKER_PARTS,
  },
  'time-range-picker': {
    root: angularPickerRoot('injectTimeRangePickerRoot', 'time', 'TimeRangePickerRoot', false),
    ...PICKER_RENDERED,
    ...TIME_PICKER_RENDERED,
  },
  'week-calendar': {
    root: {
      hooks: ngWeekHook('injectWeekCalendarRoot'),
      providers: [{ ...ngWeekHook('provideWeekCalendarRoot'), spread: 'PRIMITIVE' }],
      shared: {
        options: WEEK_SHARED,
        declare: 'WeekCalendarRootBase',
        inputs: { ...ID_INPUT, inputRef: WEEK_INPUT_REF },
      },
      payloads: { onHighlightChange: 'value' },
      types: {
        value: `${coreType('DateString')} | null`,
        defaultValue: `${coreType('DateString')} | null`,
        min: coreType('DateString'),
        max: coreType('DateString'),
        today: coreType('DateString'),
        highlightedWeek: `${coreType('DateString')} | null`,
        visibleMonth: `${coreType('MonthString')} | ${coreType('DateString')} | null`,
        defaultVisibleMonth: `${coreType('MonthString')} | ${coreType('DateString')}`,
        onHighlightChange: `${coreType('DateString')} | null`,
      },
      inputs: WEEK_PREDICATES,
    },
    prevButton: { hooks: ngWeekHook('injectWeekCalendarPart') },
    nextButton: { hooks: ngWeekHook('injectWeekCalendarPart') },
    heading: { hooks: ngWeekHook('injectWeekCalendarHeading'), inputs: ID_INPUT },
    grid: {
      hooks: ngWeekHook('injectWeekCalendarGrid'),
      providers: [ngWeekHook('WEEK_GRID_PROVIDER')],
      members: { month: 'month' },
      injected: {
        grid: { ...ngWeekHook('injectWeekCalendarGridData'), owner: true },
        label: weekGridField('label'),
        weeks: weekGridField('weeks'),
        weekdays: weekGridField('weekdays'),
      },
      inputs: {
        children: {
          type: "((grid: import('@hamur/ui-core').WeekCalendarGrid) => unknown) | undefined",
          initial: 'undefined',
          doc: "A function of the grid whose result is rendered as the grid's content (upstream's children function). In a template, use `hamurWeekCalendarGridContent` or the directive's signals instead.",
        },
      },
    },
    gridHeader: { skip: true },
    gridBody: { skip: true },
    gridRow: { skip: true },
    weekNumberHeaderCell: { hooks: ngWeekHook('injectWeekCalendarPart') },
    headerCell: { hooks: ngWeekHook('injectWeekCalendarHeaderCell') },
    row: {
      hooks: ngWeekHook('injectWeekCalendarRow'),
      providers: [ngWeekHook('WEEK_ROW_PROVIDER')],
      injected: { row: { ...ngWeekHook('injectWeekCalendarRowState'), owner: true } },
      types: { value: coreType('DateString') },
    },
    weekNumber: { hooks: ngWeekHook('injectWeekCalendarWeekNumber') },
    cell: {
      hooks: ngWeekHook('injectWeekCalendarCell'),
      providers: [ngWeekHook('WEEK_CELL_PROVIDER')],
      types: { date: coreType('DateString') },
    },
    day: { hooks: ngWeekHook('injectWeekCalendarDay') },
    hiddenInput: { skip: true },
    status: { skip: true },
  },
  'week-picker': {
    root: {
      hooks: ngWeekPickerHook('injectWeekPickerRoot'),
      extends: { from: '../WeekPickerRoot', name: 'WeekPickerRootBase' },
      providers: [
        { from: '../../internals/pickerPopover', name: 'providePopoverRoot' },
        { ...ngWeekPickerHook('provideWeekPickerRoot'), spread: 'PRIMITIVE' },
      ],
      exportAs: 'hamurWeekPickerRoot',
      payloads: { onHighlightChange: 'value' },
      types: {
        value: `${coreType('DateString')} | null`,
        defaultValue: `${coreType('DateString')} | null`,
        min: coreType('DateString'),
        max: coreType('DateString'),
        today: coreType('DateString'),
        highlightedWeek: `${coreType('DateString')} | null`,
        visibleMonth: `${coreType('MonthString')} | ${coreType('DateString')} | null`,
        defaultVisibleMonth: `${coreType('MonthString')} | ${coreType('DateString')}`,
        onHighlightChange: `${coreType('DateString')} | null`,
      },
      inputs: { ...WEEK_PREDICATES, inputRef: WEEK_INPUT_REF },
    },
    trigger: { skip: true },
    value: {
      hooks: ngWeekPickerHook('injectWeekPickerValue'),
      inputs: {
        children: {
          type: "((week: import('@hamur/ui-core').Week | null) => unknown) | undefined",
          initial: 'undefined',
          doc: 'A function of the chosen week whose result is the content (the children function of the other adapters). In a template, use `hamurWeekPickerValueContent` instead.',
        },
      },
    },
    hiddenInput: { skip: true },
  },
  'range-calendar': {
    root: angularCalendarRoot('injectRangeCalendarRoot', 'day', false),
    ...CALENDAR_SKIPPED,
  },
  'month-calendar': {
    root: angularCalendarRoot('injectMonthCalendarRoot', 'month', true),
    ...CALENDAR_SKIPPED,
  },
  'month-range-calendar': {
    root: angularCalendarRoot('injectMonthRangeCalendarRoot', 'month', false),
    ...CALENDAR_SKIPPED,
  },
  'year-calendar': {
    root: angularCalendarRoot('injectYearCalendarRoot', 'year', true),
    ...CALENDAR_SKIPPED,
  },
  'year-range-calendar': {
    root: angularCalendarRoot('injectYearRangeCalendarRoot', 'year', false),
    ...CALENDAR_SKIPPED,
  },
}

async function builtIn(id: (typeof BUILT_IN)[number]): Promise<Target> {
  if (id === 'floor') {
    const { primitive, tags } = await import('./perf/floor/separator')
    return {
      primitive,
      tags,
      outputs: {
        angular: {
          dir: 'scripts/ui/perf/floor/angular',
          primitiveImport: '../separator',
          internals: '../../../../../packages/ui-angular/src/internals',
        },
        svelte: {
          dir: 'scripts/ui/perf/floor/svelte',
          primitiveImport: '../separator',
          internals: '../../../../../packages/ui-svelte/src/internals',
        },
        web: {
          dir: 'scripts/ui/perf/floor/web',
          primitiveImport: '../separator',
          internals: '../../../../../packages/ui-web/src/internals',
          module: 'scripts/ui/perf/floor/web.ts',
        },
      },
    }
  }
  const kernel = await import('../../packages/ui-core/src/primitive/index')
  const { defineConformancePrimitive } = await import('../../tests/ui/src/primitive/fixture')
  return {
    primitive: defineConformancePrimitive(kernel),
    tags: { root: 'span', item: 'span', trigger: 'button', popup: 'div' },
    outputs: {
      angular: {
        dir: 'packages/ui-angular/test/primitive/parts',
        primitiveImport: '../subject',
        internals: '../../../src/internals',
      },
      svelte: {
        dir: 'packages/ui-svelte/test/primitive/parts',
        primitiveImport: '../conformance',
        internals: '../../../src/internals',
      },
      web: {
        dir: 'packages/ui-web/test/primitive/generated',
        primitiveImport: '../conformance',
        internals: '../../../src/internals',
        module: 'test/primitive/conformance.ts',
      },
    },
  }
}

/**
 * A target whose primitive is exported by another component's module (`tooltip-provider` by
 * `tooltip`, `alert-dialog` by `dialog`): the module, the tags export when it is not
 * `<camel id>Tags`, the component folder that holds the types, and the folder the parts go in.
 */
const SHARED_MODULES: Record<
  string,
  {
    module: string
    tags?: string
    types?: string
    dir?: string
    /** The frameworks that generate it; the others write the parts by hand (Svelte's `TransferList.List`, as its `Tree.Group`). */
    frameworks?: readonly string[]
    /** The web entry that defines its elements, when it is not `src/<dir>/index.ts`. */
    webModule?: string
    /** The web folder of its generated files, when it is not `dir`. */
    webDir?: string
  }
> = {
  'payment-card-number': {
    module: 'payment-card',
    types: 'payment-card',
    dir: 'payment-card/number',
    webModule: 'src/payment-card/index.ts',
  },
  'payment-card-expiry': {
    module: 'payment-card',
    types: 'payment-card',
    dir: 'payment-card/expiry',
    webModule: 'src/payment-card/index.ts',
  },
  'payment-card-cvc': {
    module: 'payment-card',
    types: 'payment-card',
    dir: 'payment-card/cvc',
    webModule: 'src/payment-card/index.ts',
  },
  'tooltip-provider': { module: 'tooltip', types: 'tooltip', dir: 'tooltip/provider' },
  'alert-dialog': { module: 'dialog', tags: 'dialogTags' },
  'drawer-provider': { module: 'drawer', types: 'drawer', dir: 'drawer/provider' },
  'accordion-item': {
    module: 'accordion',
    tags: 'accordionItemTags',
    types: 'accordion',
    dir: 'accordion/item',
    // Its root's elements are defined first, in the same module.
    webModule: 'src/accordion/index.ts',
  },
  'context-menu': { module: 'menu', tags: 'contextMenuTags', types: 'context-menu' },
  combobox: { module: 'combobox-primitive' },
  calendar: { module: 'calendar-primitive' },
  scheduler: { module: 'scheduler-primitive' },
  'rolling-number': { module: 'rolling-number', frameworks: ['svelte', 'web'] },
  treegrid: { module: 'treegrid-primitive', frameworks: ['svelte', 'angular', 'web'] },
  'transfer-list': { module: 'transfer-list-primitive' },
  'transfer-list-list': {
    module: 'transfer-list-primitive',
    types: 'transfer-list',
    dir: 'transfer-list/list',
    frameworks: ['angular', 'web'],
    webModule: 'src/transfer-list/index.ts',
  },
  'tree-group': {
    module: 'tree',
    tags: 'treeGroupTags',
    types: 'tree',
    dir: 'tree/group',
    frameworks: ['web'],
    webModule: 'src/tree/index.ts',
  },
  'tree-select-group': {
    module: 'tree-select',
    types: 'tree-select',
    dir: 'tree-select/group',
    frameworks: ['web'],
    webModule: 'src/tree-select/index.ts',
  },
  'json-tree-view-group': {
    module: 'json-tree-view',
    types: 'json-tree-view',
    dir: 'json-tree-view/group',
    frameworks: ['web'],
    webModule: 'src/json-tree-view/index.ts',
  },
  'data-table': { module: 'data-table-primitive' },
  tour: { module: 'tour-primitive' },
  'media-player': { module: 'media-player-primitive' },
  'spotlight-command': {
    module: 'spotlight',
    types: 'spotlight',
    dir: 'spotlight/list',
    frameworks: ['angular', 'web'],
    webDir: 'spotlight/command',
    webModule: 'src/spotlight/index.ts',
  },
  'password-input-input': {
    module: 'password-input',
    types: 'password-input',
    dir: 'password-input/input',
    webModule: 'src/password-input/index.ts',
  },
  'search-field-input': {
    module: 'search-field',
    types: 'search-field',
    dir: 'search-field/input',
    webModule: 'src/search-field/index.ts',
  },
  'prompt-input-input': {
    module: 'prompt-input',
    types: 'prompt-input',
    dir: 'prompt-input/input',
    webModule: 'src/prompt-input/index.ts',
  },
  'color-picker-area': {
    module: 'color-picker',
    tags: 'colorPickerAreaTags',
    types: 'color-picker',
    dir: 'color-picker/area',
    webModule: 'src/color-picker/index.ts',
  },
  'color-picker-channel-slider': {
    module: 'color-picker',
    tags: 'colorPickerChannelSliderTags',
    types: 'color-picker',
    dir: 'color-picker/channel-slider',
    webModule: 'src/color-picker/index.ts',
  },
  'color-picker-wheel': {
    module: 'color-picker',
    tags: 'colorPickerWheelTags',
    types: 'color-picker',
    dir: 'color-picker/wheel',
    webModule: 'src/color-picker/index.ts',
  },
  'color-picker-input': {
    module: 'color-picker',
    tags: 'colorPickerInputTags',
    types: 'color-picker',
    dir: 'color-picker/input',
    webModule: 'src/color-picker/index.ts',
  },
  'sidebar-group': {
    module: 'sidebar',
    tags: 'sidebarGroupTags',
    types: 'sidebar',
    dir: 'sidebar/group',
    webModule: 'src/sidebar/index.ts',
  },
  'sidebar-menu-item': {
    module: 'sidebar',
    tags: 'sidebarMenuItemTags',
    types: 'sidebar',
    dir: 'sidebar/menu-item',
    webModule: 'src/sidebar/index.ts',
  },
  'inline-completion-input': {
    module: 'inline-completion',
    types: 'inline-completion',
    dir: 'inline-completion/input',
    webModule: 'src/inline-completion/index.ts',
  },
  'announcement-banner-item': {
    module: 'announcement-banner',
    tags: 'announcementBannerItemTags',
    types: 'announcement-banner',
    dir: 'announcement-banner/item',
    webModule: 'src/announcement-banner/index.ts',
  },
  'table-of-contents-item': {
    module: 'table-of-contents',
    tags: 'tableOfContentsItemTags',
    types: 'table-of-contents',
    dir: 'table-of-contents/item',
    webModule: 'src/table-of-contents/index.ts',
  },
  'bottom-navigation-item': {
    module: 'bottom-navigation',
    tags: 'bottomNavigationItemTags',
    types: 'bottom-navigation',
    dir: 'bottom-navigation/item',
    webModule: 'src/bottom-navigation/index.ts',
  },
  'message-thread-message': {
    module: 'message-thread',
    tags: 'messageThreadMessageTags',
    types: 'message-thread',
    dir: 'message-thread/message',
    webModule: 'src/message-thread/index.ts',
  },
  'message-thread-branches': {
    module: 'message-thread',
    tags: 'messageThreadBranchesTags',
    types: 'message-thread',
    dir: 'message-thread/branches',
    webModule: 'src/message-thread/index.ts',
  },
  'drill-down-menu-level': {
    module: 'drill-down-menu',
    tags: 'drillDownMenuLevelTags',
    types: 'drill-down-menu',
    dir: 'drill-down-menu/level',
    webModule: 'src/drill-down-menu/index.ts',
  },
  'section-nav-item': {
    module: 'section-nav',
    tags: 'sectionNavItemTags',
    types: 'section-nav',
    dir: 'section-nav/item',
    webModule: 'src/section-nav/index.ts',
  },
  'header-row': {
    module: 'header',
    tags: 'headerRowTags',
    types: 'header',
    dir: 'header/row',
    webModule: 'src/header/index.ts',
  },
  'progress-group-item': {
    module: 'progress-group',
    tags: 'progressGroupItemTags',
    types: 'progress-group',
    dir: 'progress-group/item',
    webModule: 'src/progress-group/index.ts',
  },
  'meter-group-item': {
    module: 'meter-group',
    tags: 'meterGroupItemTags',
    types: 'meter-group',
    dir: 'meter-group/item',
    webModule: 'src/meter-group/index.ts',
  },
  'wheel-picker-column': {
    module: 'wheel-picker',
    tags: 'wheelPickerColumnTags',
    types: 'wheel-picker',
    dir: 'wheel-picker/column',
    frameworks: ['angular', 'web'],
    webModule: 'src/wheel-picker/index.ts',
  },
  'segment-group-item': {
    module: 'segment-group',
    tags: 'segmentGroupItemTags',
    types: 'segment-group',
    dir: 'segment-group/item',
    webModule: 'src/segment-group/index.ts',
  },
}

/** A component's web output: the types and its manifest beside the entry that defines its elements. */
const webOutput = (folder: string, primitiveImport: string, module = `src/${folder}/index.ts`) => ({
  dir: `packages/ui-web/src/${folder}/generated`,
  primitiveImport,
  internals: `${'../'.repeat(folder.split('/').length + 1)}internals`,
  module,
})

/** The spec of a target whose primitive keeps another component's name (Spotlight's command instance is an `autocomplete`). */
/** A component whose primitive and tags are `<camel id>Primitive` and `<camel id>Tags` of `packages/ui-dom/src/<id>.ts`. */
async function domComponent(id: string): Promise<Target | undefined> {
  const shared = SHARED_MODULES[id]
  const module = shared?.module ?? id
  const file = resolve(ROOT, `packages/ui-dom/src/${module}.ts`)
  if (!existsSync(file)) return undefined
  const camel = id.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
  const exported = await import(file)
  const primitive = exported[`${camel}Primitive`]
  if (!primitive) return undefined
  const dir = shared?.dir ?? `${id}/parts`
  const types = (framework: string) =>
    existsSync(
      resolve(ROOT, `packages/${packageDir(framework)}/src/${shared?.types ?? id}/types.ts`),
    )
      ? '../types'
      : undefined
  const outputs: Target['outputs'] = {
    angular: {
      dir: `packages/ui-angular/src/${dir}`,
      primitiveImport: `@hamur/ui-dom/${module}`,
      internals: '../../internals',
      types: types('angular'),
    },
    svelte: {
      dir: `packages/ui-svelte/src/${dir}`,
      primitiveImport: `@hamur/ui-dom/${module}`,
      internals: '../../internals',
      types: types('svelte'),
    },
    web: webOutput(
      shared?.webDir ?? shared?.dir ?? id,
      `@hamur/ui-dom/${module}`,
      shared?.webModule,
    ),
  }
  for (const framework of Object.keys(outputs))
    if (shared?.frameworks && !shared.frameworks.includes(framework)) delete outputs[framework]
  return {
    primitive,
    tags: exported[shared?.tags ?? `${camel}Tags`],
    primitiveExport: `${camel}Primitive`,
    outputs,
  }
}

async function component(id: string): Promise<Target> {
  const dom = await domComponent(id)
  if (dom) return dom
  for (const layer of ['core', 'dom']) {
    const file = resolve(ROOT, `packages/${packageDir(layer)}/src/${id}/primitive.ts`)
    if (!existsSync(file)) continue
    const { primitive, tags } = await import(file)
    return {
      primitive,
      tags,
      outputs: {
        angular: {
          dir: `packages/ui-angular/src/${id}/parts`,
          primitiveImport: `@hamur/ui-${layer}/${id}/primitive`,
          internals: '../../internals',
        },
        svelte: {
          dir: `packages/ui-svelte/src/${id}/parts`,
          primitiveImport: `@hamur/ui-${layer}/${id}/primitive`,
          internals: '../../internals',
          types: existsSync(resolve(ROOT, `packages/ui-svelte/src/${id}/types.ts`))
            ? '../types'
            : undefined,
        },
        web: webOutput(id, `@hamur/ui-${layer}/${id}/primitive`),
      },
    }
  }
  throw new Error(
    `gen-parts: no primitive for "${id}": expected packages/ui-core/src/${id}/primitive.ts`,
  )
}

const targetOf = (id: string) =>
  (BUILT_IN as readonly string[]).includes(id)
    ? builtIn(id as (typeof BUILT_IN)[number])
    : component(id)

const OXFMT = JSON.parse(readFileSync(resolve(ROOT, 'scripts/ui/oxfmt.config.json'), 'utf8'))

/** The files a target's framework output holds, by path from the repository root. */
export async function generate(id: string, framework: string) {
  const target = await targetOf(id)
  const output = target.outputs[framework]
  if (!output) throw new Error(`gen-parts: "${id}" has no ${framework} output.`)
  const files = FRAMEWORKS[framework]({
    primitive: target.primitive,
    tags: target.tags,
    primitiveImport: output.primitiveImport,
    primitiveExport: target.primitiveExport,
    internals: output.internals,
    types: output.types,
    svelte: framework === 'svelte' ? SVELTE_PARTS[id] : undefined,
    angular: framework === 'angular' ? ANGULAR_NAMES[id] : undefined,
    web:
      framework === 'web'
        ? {
            module: output.module ?? 'index.ts',
            inner: WEB_INNER[id],
            hidden: WEB_HIDDEN[id],
            native: WEB_NATIVE[id],
            names: WEB_NAMES[id],
            rootSlot: WEB_ROOT_SLOT[id],
          }
        : undefined,
  })
  // Svelte's TypeScript entry points are written as `oxfmt` formats them, so they pass its check.
  if (framework === 'svelte' || framework === 'web') {
    for (const [name, content] of Object.entries(files)) {
      if (/\.(?:ts|json)$/.test(name)) files[name] = (await format(name, content, OXFMT)).code
    }
  }
  return { dir: output.dir, files }
}

const WEB_MANIFEST = 'packages/ui-web/custom-elements.json'

/** The web package's `custom-elements.json`: the modules of the components it defines. */
async function webManifest() {
  const modules: unknown[] = []
  for (const id of new Set(COMPONENTS)) {
    if (PENDING.web?.includes(id) || !(await targetOf(id)).outputs.web) continue
    const { files } = await generate(id, 'web')
    modules.push(...JSON.parse(files['custom-elements.json']).modules)
  }
  const manifest = `${JSON.stringify({ schemaVersion: MANIFEST_SCHEMA, modules }, null, 2)}\n`
  return (await format('custom-elements.json', manifest, OXFMT)).code
}

/** The files of `dir` on disk that the generator does not make: stale outputs. */
const onDisk = (dir: string) =>
  existsSync(resolve(ROOT, dir)) ? readdirSync(resolve(ROOT, dir)).sort() : []

/** Writes the files of a target's framework output, replacing the folder. */
export async function write(id: string, framework: string) {
  const { dir, files } = await generate(id, framework)
  rmSync(resolve(ROOT, dir), { recursive: true, force: true })
  mkdirSync(resolve(ROOT, dir), { recursive: true })
  for (const [name, content] of Object.entries(files))
    writeFileSync(resolve(ROOT, dir, name), content)
  return { dir, count: Object.keys(files).length }
}

/** The files on disk that differ from what the descriptors give, or that the generator does not make. */
export async function stale(ids: string[], frameworks: string[]) {
  const found: string[] = []
  for (const id of ids) {
    const target = await targetOf(id)
    for (const framework of frameworks) {
      if (!target.outputs[framework]) continue
      if (PENDING[framework]?.includes(id)) {
        const dir = target.outputs[framework].dir
        if (existsSync(resolve(ROOT, dir)))
          found.push(`${dir} (pending for ${framework}: delete its PENDING entry)`)
        continue
      }
      const { dir, files } = await generate(id, framework)
      for (const [name, content] of Object.entries(files)) {
        const file = resolve(ROOT, dir, name)
        if (!existsSync(file) || readFileSync(file, 'utf8') !== content) {
          found.push(relative(ROOT, file))
        }
      }
      for (const name of onDisk(dir)) if (!(name in files)) found.push(`${dir}/${name}`)
    }
  }
  return found
}

async function main() {
  const args = process.argv.slice(2)
  const check = args.includes('--check')
  const at = args.indexOf('--framework')
  const only = at === -1 ? undefined : args[at + 1]
  const id = args.find((arg, index) => !arg.startsWith('--') && args[index - 1] !== '--framework')
  const frameworks = only ? [only] : Object.keys(FRAMEWORKS)
  for (const framework of frameworks) {
    if (!FRAMEWORKS[framework]) {
      console.error(
        `gen-parts: no generator for "${framework}" (${Object.keys(FRAMEWORKS).join(', ')}).`,
      )
      process.exit(1)
    }
  }
  if (!id && !check) {
    console.error('usage: bun scripts/ui/gen-parts.ts <id> --framework <name> [--check]')
    process.exit(1)
  }
  const ids = id ? [id] : [...BUILT_IN, ...COMPONENTS]
  if (check) {
    const found = await stale(ids, frameworks)
    if (
      frameworks.includes('web') &&
      (!existsSync(resolve(ROOT, WEB_MANIFEST)) ||
        readFileSync(resolve(ROOT, WEB_MANIFEST), 'utf8') !== (await webManifest()))
    )
      found.push(WEB_MANIFEST)
    if (found.length) {
      console.error(
        'gen-parts: out of date with the descriptors; run `bun scripts/ui/gen-parts.ts <id> --framework <name>`:',
      )
      for (const file of found) console.error(`  ${file}`)
      process.exit(1)
    }
    console.log('gen-parts: every generated file is current')
    return
  }
  for (const target of ids) {
    for (const framework of frameworks) {
      if (!(await targetOf(target)).outputs[framework]) continue
      const { dir, count } = await write(target, framework)
      console.log(`gen-parts: ${framework} ${target}: ${count} files in ${dir}`)
    }
  }
  if (frameworks.includes('web')) {
    writeFileSync(resolve(ROOT, WEB_MANIFEST), await webManifest())
    console.log(`gen-parts: web: ${WEB_MANIFEST}`)
  }
}

if (import.meta.main) await main()
