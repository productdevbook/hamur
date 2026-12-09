import assert from 'node:assert/strict'
import { test } from 'node:test'
import { logTail, noReportReason } from './no-report'

test('the reason names the signal, the time limit or the exit code', () => {
  assert.equal(noReportReason(null, 'SIGKILL', false), 'killed by SIGKILL')
  assert.equal(noReportReason(null, 'SIGKILL', true), 'killed by SIGKILL at the 25 minute limit')
  assert.equal(noReportReason(137, null, false), 'exit code 137')
  assert.equal(noReportReason(0, null, false), 'exit code 0')
  assert.equal(noReportReason(null, null, false), 'no exit status')
})

test('the tail keeps the last lines and names an empty log', () => {
  assert.equal(logTail('a\nb\nc\n', 2), 'b\nc')
  assert.equal(logTail('  \n'), '(the process printed nothing)')
})
