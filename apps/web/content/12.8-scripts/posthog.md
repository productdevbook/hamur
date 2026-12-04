# `posthog`

The `posthog` registry script. It loads `https://eu-assets.i.posthog.com/static/array.js` for the input of the example. Call `useScriptPosthog(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.posthog` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.posthog` |
| Function | `useScriptPosthog` of `@hamur/scripts/<library>` |
| Input keys | `apiKey` (required), `region`, `apiHost`, `config` |
| Default trigger | `client` |
| Script | `https://eu-assets.i.posthog.com/static/array.js` |
| Hosts | `us.i.posthog.com`, `us-assets.i.posthog.com`, `eu.i.posthog.com`, `eu-assets.i.posthog.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/posthog.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptPosthog`: a wrong value stops the build with a message that starts with `scripts.registry.posthog`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
