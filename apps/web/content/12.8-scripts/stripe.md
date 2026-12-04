# `stripe`

The `stripe` registry script. It loads `https://js.stripe.com/v3/` for the input of the example. Call `useScriptStripe(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.stripe` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.stripe` |
| Function | `useScriptStripe` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `client` |
| Script | `https://js.stripe.com/v3/` |
| Hosts | `js.stripe.com`, `api.stripe.com`, `m.stripe.network` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/stripe.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptStripe`: a wrong value stops the build with a message that starts with `scripts.registry.stripe`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
