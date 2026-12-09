import { defineOptions, definePrimitive, opt } from './primitive'
import type { PartTree } from './primitive'

export interface CSPConfig {
  /** The nonce applied to inline `<style>` and `<script>` elements. */
  nonce?: string | undefined
  /** Whether components must not render their inline `<style>` elements. */
  disableStyleElements?: boolean | undefined
}

/** The configuration components read when no provider is above them. */
export const DEFAULT_CSP: CSPConfig = { disableStyleElements: false }

/**
 * The configuration of the nearest provider, or the default without one. A provider replaces the
 * configuration of an outer one as a whole; the two are not merged.
 */
export function resolveCSP(config: CSPConfig | null | undefined): CSPConfig {
  return config ?? DEFAULT_CSP
}

/**
 * CSPProvider as a primitive (01 · The primitive): two options and no slot. It renders no element;
 * the parts below it read `options.nonce` and `options.disableStyleElements` from the nearest
 * instance, which replaces an outer one as a whole, and the descriptors' defaults without one.
 */
export const cspProviderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'csp-provider',
  options: /* @__PURE__ */ defineOptions({
    nonce: /* @__PURE__ */ opt.string({
      doc: 'The nonce value to apply to inline `<style>` and `<script>` tags.',
    }),
    disableStyleElements: /* @__PURE__ */ opt.boolean({
      default: false,
      doc:
        'Whether inline `<style>` elements created by Base UI components should not be rendered. ' +
        'Instead, components must specify the CSS styles via custom class names or other methods.',
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`): none. */
export const cspProviderTags = {} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const cspProviderDocs = {
  component: 'CSPProvider',
  source: 'packages/ui-core/src/csp.ts',
  parts: {
    CSPProvider: {
      export: 'CSPProvider',
      description:
        'Provides a default Content Security Policy (CSP) configuration for Base UI components that\nrequire inline `<style>` or `<script>` tags.',
      options: true,
      bare: true,
      attributes: {},
      props: {
        children: {
          type: 'React.ReactNode',
          default: null,
          required: false,
          description: '',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const cspProviderSamples = {
  nonce: [undefined, 'abc'],
}

export const cspProviderTree: PartTree = {
  component: 'CSPProvider',
  root: {
    part: 'CSPProvider',
    props: { nonce: 'outer', disableStyleElements: true },
    when: 'nested',
    children: [
      {
        part: 'CSPProvider',
        keep: true,
        options: true,
        children: [
          {
            part: 'Tabs.Root',
            props: { defaultValue: 'a' },
            children: [
              {
                part: 'Tabs.List',
                children: [
                  { part: 'Tabs.Tab', props: { value: 'a' }, children: ['A'] },
                  { part: 'Tabs.Indicator', props: { renderBeforeHydration: true } },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
