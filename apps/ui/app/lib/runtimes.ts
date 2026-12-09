/**
 * The framework packages the live examples really mount, with their installed versions, so the
 * canvas can say which runtime rendered the example (owner, 2026-11-05: switching frameworks
 * looked fake without it). Only `version` is imported from each package.json.
 */
import { version as angular } from '@angular/core/package.json'
import { version as react } from 'react/package.json'
import { version as solid } from 'solid-js/package.json'
import { version as svelte } from 'svelte/package.json'
import { version as vue } from 'vue/package.json'

export const runtimeVersion: Record<string, string> = { react, vue, svelte, angular, solid }
