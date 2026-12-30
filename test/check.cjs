const fs = require('node:fs')
const assert = require('node:assert/strict')
const tm = require('vscode-textmate')
const onig = require('vscode-oniguruma')
const manifest = require('../package.json')
const {languages, grammars, snippets} = manifest.contributes
assert.deepEqual(languages[0].extensions, ['.pro', '.pri'])
assert.equal(require('../'+languages[0].configuration).comments.lineComment, '#')
assert.ok(require('../'+snippets[0].path)['Source list'])
async function check() {
  await onig.loadWASM(fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm')))
  const registry = new tm.Registry({
    onigLib: Promise.resolve(onig),
    loadGrammar: async () => require('../'+grammars[0].path)
  })
  const grammar = await registry.loadGrammar(grammars[0].scopeName)
  function scan(src) {
    let stack = tm.INITIAL
    const tokens = new Map()
    for (const line of src.split(/\r?\n/)) {
      const result = grammar.tokenizeLine(line, stack)
      stack = result.ruleStack
      for (const t of result.tokens)
        tokens.set(line.slice(t.startIndex,t.endIndex),t.scopes.at(-1))
    }
    return tokens
  }
  const pri = scan(fs.readFileSync(__dirname+'/sample.pri','utf8'))
  const pro = scan(process.argv[2] ? fs.readFileSync(process.argv[2],'utf8') : 'SOURCES += $$files($$PWD/src/*.cpp, true)')
  for (const [tokens, expected] of [
    [pro, {'SOURCES':'support.variable','$$files':'support.function','$$PWD':'variable.other','+=':'keyword.operator'}],
    [pri, {'MODULE_DIR':'variable.other.assignment','win32':'keyword.control','\\':'constant.character.escape','include':'support.function','common.pri':'string.unquoted.path','/#files':'string.quoted.double','# comment':'comment.line.number-sign'}]
  ]) for (const [word, scope] of Object.entries(expected))
    assert.equal(tokens.get(word),scope+'.qmake',word)
  console.log('QMake .pro and .pri checks passed')
}
check().catch(error => {console.error(error);process.exitCode=1})
