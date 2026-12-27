import crypto from 'crypto'
import fs from 'fs'
import {glob} from 'glob'
import path from 'path'

function webpagesDir(configDir) {
  return path.join(configDir, 'webpages')
}

// Discover pages after oclif has resolved the user's config directory.
export function listWebpages(configDir) {
  const dir = webpagesDir(configDir)
  const files = glob.sync('*.json', {cwd: dir, nodir: true})
  return new Map(files.map(file => [file, path.join(dir, file)]))
}

export function saveWebpage(configDir, hostname, site) {
  const dir = webpagesDir(configDir)
  fs.mkdirSync(dir, {recursive: true, mode: 0o700})

  // Create exclusively so concurrent generators never overwrite another task.
  const contents = JSON.stringify(site)
  for (let attempt = 0; ; attempt++) {
    const suffix = attempt === 0 ? '' : '-' + crypto.randomBytes(10).toString('hex')
    const target = path.join(dir, hostname + suffix + '.json')
    try {
      fs.writeFileSync(target, contents, {flag: 'wx', mode: 0o600})
      return target
    } catch (error) {
      if (error.code !== 'EEXIST' || attempt >= 10) throw error
    }
  }
}
