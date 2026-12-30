const fs = require('node:fs/promises')
const path = require('node:path')
const {modules} = require('./catalog')
const cache = new Map()

async function discover(root, env) {
  const roots = [root || env.QTDIR]
  if (!root) {
    for (const bin of (env.PATH || '').split(path.delimiter)) {
      if (!path.isAbsolute(bin) || bin.startsWith('\\\\')) continue
      try {
        await fs.access(path.join(bin, process.platform === 'win32' ? 'qmake.exe' : 'qmake'))
        roots.push(path.dirname(bin))
        break
      } catch { /* Not a qmake bin directory. */ }
    }
  }
  for (const prefix of roots) {
    if (!prefix || !path.isAbsolute(prefix)) continue
    let files
    try { files = await fs.readdir(path.join(prefix,'mkspecs','modules')) }
    catch { continue }
    const result = Object.create(null)
    for (const file of files) {
      const name = /^qt_lib_([\w-]+)\.pri$/.exec(file)?.[1]
      if (name && !name.endsWith('_private'))
        result[name] = Object.hasOwn(modules,name) ? modules[name] : 'Qt 模块（'+file+'）'
    }
    if (Object.keys(result).length) return result
  }
  return modules
}

exports.discover = discover
exports.forRoot = root => {
  const entry = cache.get(root)
  if (entry && Date.now()-entry.time < 60000) return entry.promise
  const promise = discover(root,process.env)
  cache.set(root,{time:Date.now(),promise})
  return promise
}
