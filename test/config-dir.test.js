import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import FillCleverlyInstruction from '../src/instructions/fillCleverly.js'
import {saveWebpage} from '../src/utils/webpages.js'

function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-browser-'))
  t.after(() => fs.rmSync(root, {recursive: true, force: true}))
  const configDir = path.join(root, 'config [test]')
  const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
  const run = (...args) => execFileSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: {...process.env, AUTO_BROWSER_CONFIG_DIR: configDir},
    stdio: 'pipe',
  })
  return {configDir, run}
}

test('saving two tasks for one host preserves both in the user config directory', t => {
  const {configDir} = setup(t)
  const first = saveWebpage(configDir, 'example.test', {name: 'First'})
  const second = saveWebpage(configDir, 'example.test', {name: 'Second'})

  assert.equal(first, path.join(configDir, 'webpages', 'example.test.json'))
  assert.equal(path.dirname(second), path.dirname(first))
  assert.deepEqual(JSON.parse(fs.readFileSync(first, 'utf8')), {name: 'First'})
  assert.deepEqual(JSON.parse(fs.readFileSync(second, 'utf8')), {name: 'Second'})
})

test('list and browse discover the same pages in the user config directory', t => {
  const {configDir, run} = setup(t)
  assert.deepEqual(JSON.parse(run('list', '--json')), [])

  const pages = path.join(configDir, 'webpages')
  fs.mkdirSync(pages, {recursive: true})
  const page = {name: 'Example', instructions: [{goto: 'https://example.test/'}]}
  fs.writeFileSync(path.join(pages, 'example.json'), JSON.stringify(page))
  fs.writeFileSync(path.join(pages, 'notes.txt'), JSON.stringify(page))

  assert.deepEqual(JSON.parse(run('list', '--json')), [
    {file: 'example.json', name: 'Example', page: 'https://example.test/', instructionCount: 1},
  ])
  assert.match(run('browse', '--dryRun'), /1 valid, 0 invalid/)
  assert.match(run('browse', 'example.json', '--dryRun'), /example\.json: Example/)
  assert.throws(() => run('browse', 'example.json', 'notes.txt', '--dryRun'), /Unknown webpage "notes\.txt"/)
})

test('cleverfill uses the same config directory for global fields', t => {
  const {configDir} = setup(t)
  const command = {config: {configDir}}
  assert.deepEqual(new FillCleverlyInstruction(command).globalFields, [])

  const fields = [{selectors: ['#firstname'], text: 'Example'}]
  fs.mkdirSync(configDir, {recursive: true})
  fs.writeFileSync(path.join(configDir, 'global-fields.json'), JSON.stringify(fields))
  assert.deepEqual(new FillCleverlyInstruction(command).globalFields, fields)
})
