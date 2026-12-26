import assert from 'node:assert/strict'
import {test} from 'node:test'
import {coverage,checkAgent} from './check-agent'

test('all public components and child primitives have an agent policy',()=>{
 assert.deepEqual(checkAgent(),[])
})
test('new and retired exports both fail coverage',()=>{
 assert.deepEqual(coverage('fixture',['widget','widgetItem'],['widget','gone']),['fixture missing policy: widgetItem','fixture stale policy: gone'])
})
