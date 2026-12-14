import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runStage, stageDuration } from './stage.js'

test('stage cancellation prevents delayed saves and a false completion', async () => {
  const tasks = [], effects = []
  const stop = runStage({ schedule: (fn, ms) => { tasks.push({ fn, ms }); return tasks.length }, cancel: () => {}, onStep: step => effects.push(step.action), onFinish: () => effects.push('finished'), onError: assert.fail })
  tasks[0].fn(); await new Promise(setImmediate); stop()
  for (const { fn } of tasks.slice(1)) fn()
  await new Promise(setImmediate); assert.deepEqual(effects, ['pause'])
})
test('a failed durable save stops later sync actions and reports the failure', async () => {
  const tasks = [], effects = [], failures = []
  runStage({ schedule: (fn, ms) => { tasks.push({ fn, ms }); return tasks.length }, cancel: () => {}, onStep: step => { effects.push(step.action); if (step.action === 'save-red') throw new Error('storage unavailable') }, onFinish: () => effects.push('finished'), onError: error => failures.push(error.message) })
  tasks.sort((a,b) => a.ms-b.ms).forEach(task => task.fn())
  await new Promise(setImmediate); assert.ok(effects.includes('save-red')); assert.ok(!effects.includes('reconnect')); assert.deepEqual(failures, ['storage unavailable']); assert.equal(tasks.at(-1).ms, stageDuration)
})
