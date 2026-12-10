import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { canaryAdapters, checkTargets, hasTarget, lockFile } from './canary'
import { SITE_TARGETS, checkSiteTargets } from './lib/site-canary'

test('every canary target names an existing file and an insertion point that matches', () => {
  assert.deepEqual(checkTargets(), [])
})

test('--neutral without an adapter takes the neutral adapters only', () => {
  assert.deepEqual(canaryAdapters(undefined, true), ['vue', 'svelte', 'angular', 'solid', 'web'])
  assert.deepEqual(canaryAdapters(undefined, false), [
    'react-next',
    'vue',
    'svelte',
    'angular',
    'solid',
    'web',
  ])
  assert.deepEqual(canaryAdapters('react-next', true), ['react-next'])
})

test('react-next has no neutral canary target, and keeps its own', () => {
  assert.equal(hasTarget('react-next', 'switch', false), true)
  assert.equal(hasTarget('react-next', 'switch', true), false)
  assert.equal(hasTarget('vue', 'switch', true), true)
})

test('web has the renderer as its own target and the adapter as its neutral one', () => {
  assert.equal(hasTarget('web', 'primitive', false), true)
  assert.equal(hasTarget('web', 'primitive', true), false)
  assert.equal(hasTarget('web', 'layer', true), true)
  assert.equal(hasTarget('web', 'layer', false), false)
})

const file = join(import.meta.dirname, 'zz.ts')

test('a file lock is held until released, and a lock of a dead process is taken over', () => {
  const dir = mkdtempSync(join(tmpdir(), 'canary-lock-'))
  const release = lockFile(file, { dir })
  assert.throws(() => lockFile(file, { dir, timeoutMs: 300 }), /stayed locked/)
  release()
  lockFile(file, { dir, timeoutMs: 300 })()
  const lock = join(dir, 'scripts_zz_ts')
  mkdirSync(lock)
  writeFileSync(join(lock, 'pid'), '2147483646')
  lockFile(file, { dir, timeoutMs: 300 })()
})

test('every site canary names a file its patch changes, one per bug class of 2026-11-04', () => {
  assert.deepEqual(checkSiteTargets(), [])
  assert.deepEqual(Object.keys(SITE_TARGETS), [
    'build-failure',
    'overflow-390',
    'solid-dev-error',
    'test-count',
  ])
})

test('the site canaries expect the messages the checks print', () => {
  assert.match('scrolls sideways by 510px', SITE_TARGETS['overflow-390'].expect)
  assert.match('tests React shows 7, report 6', SITE_TARGETS['test-count'].expect)
  assert.match('console errors: Solid dev: x', SITE_TARGETS['solid-dev-error'].expect)
})
