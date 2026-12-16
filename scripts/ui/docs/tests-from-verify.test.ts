import assert from 'node:assert/strict'
import { test } from 'node:test'
import { merge, parseLog } from './tests-from-verify'

const log = [
  '2026-12-15T22:49:33.0Z   neutral-solid/chromium#1: 10 passed, 0 failed, 0 skipped, 5s',
  '2026-12-15T22:49:33.1Z BY_COMPONENT neutral-solid/chromium {"accordion":[7,0,1],"_other":[3,1,0]}',
  '2026-12-15T22:49:33.2Z BY_COMPONENT vue/jsdom {"accordion":[2,0,0]}\r',
].join('\n')

test('parseLog reads each suite line and ignores the rest', () => {
  const seen = parseLog(log)
  assert.deepEqual([...seen.keys()], ['neutral-solid/chromium', 'vue/jsdom'])
  assert.deepEqual(seen.get('neutral-solid/chromium')!.accordion, [7, 0, 1])
})

test('merge replaces a seen suite everywhere and keeps the others', () => {
  const previous = {
    accordion: {
      'neutral-solid/chromium': { passed: 1, failed: 0, skipped: 0 },
      'solid/jsdom': { passed: 4, failed: 0, skipped: 0 },
    },
    button: { 'neutral-solid/chromium': { passed: 9, failed: 0, skipped: 0 } },
  }
  const out = merge(previous, parseLog(log), ['accordion', 'button'])
  assert.deepEqual(out.accordion, {
    'neutral-solid/chromium': { passed: 7, failed: 0, skipped: 1 },
    'solid/jsdom': { passed: 4, failed: 0, skipped: 0 },
    'vue/jsdom': { passed: 2, failed: 0, skipped: 0 },
  })
  assert.deepEqual(out.button, {})
  assert.deepEqual(out['_other'], {
    'neutral-solid/chromium': { passed: 3, failed: 1, skipped: 0 },
  })
})
