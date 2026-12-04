# `paypal`

The `paypal` registry script. It loads `https://www.paypal.com/sdk/js?client-id=AbCdEf0123456789&currency=EUR` for the input of the example. Call `useScriptPaypal(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.paypal` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.paypal` |
| Function | `useScriptPaypal` of `@hamur/scripts/<library>` |
| Input keys | `clientId` (required), `currency`, `components` |
| Default trigger | `manual` |
| Script | `https://www.paypal.com/sdk/js?client-id=AbCdEf0123456789&currency=EUR` |
| Hosts | `www.paypal.com`, `www.paypalobjects.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/paypal.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptPaypal`: a wrong value stops the build with a message that starts with `scripts.registry.paypal`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
