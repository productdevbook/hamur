# `lemonSqueezy`

The `lemonSqueezy` registry script. It loads `https://assets.lemonsqueezy.com/lemon.js` for the input of the example. Call `useScriptLemonSqueezy(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.lemonSqueezy` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.lemonSqueezy` |
| Function | `useScriptLemonSqueezy` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://assets.lemonsqueezy.com/lemon.js` |
| Hosts | `assets.lemonsqueezy.com`, `app.lemonsqueezy.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/lemon-squeezy.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptLemonSqueezy`: a wrong value stops the build with a message that starts with `scripts.registry.lemonSqueezy`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
