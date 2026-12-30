const v = require('vscode')
const path = require('path')
const {variables, tests, replacements, options} = require('./catalog')
const qt = require('./qt')
const modulesFor = doc => qt.forRoot(v.workspace.getConfiguration('qmakeSupport',doc.uri).get('qtRoot',''))
const kind = v.CompletionItemKind
const cache = new WeakMap()

const {code,expand,key} = require('./project')
const navigation = require('./navigation')
async function symbols(doc) {
  const graph = await navigation.project(doc)
  const old = cache.get(doc)
  if (old && old.version === doc.version && old.graph===graph) return old
  const values = Object.create(null)
  const data = {graph,version:doc.version,values,tests:{...tests},replacements:{...replacements},options:{...options}}
  let pending = ''
  for (const line of (graph?.text ?? doc.getText()).split(/\r?\n/)) {
    const text = pending + code(line).trimEnd()
    pending = text.endsWith('\\') ? text.slice(0,-1)+' ' : ''
    if (pending) continue
    const fn = text.match(/^\s*define(Test|Replace)\s*\(\s*(\w+)\s*\)/)
    if (fn) {
      const test = fn[1] === 'Test'
      const table = test ? data.tests : data.replacements
      table[fn[2]] = test ? '工程中定义的测试函数' : '工程中定义的返回值函数'
    }
    const match = text.match(/^\s*(?:[\w!|.-]+\s*:\s*)*([\w.]+)\s*([-+*~]?=)\s*(.*)$/)
    if (!match) continue
    const [, name, op, value] = match
    if (name === 'CONFIG' && ['=','+=','*='].includes(op)) {
      for (const option of value.split(/\s+/))
        if (/^[\w.+-]+$/.test(option) && !Object.hasOwn(data.options,option))
          data.options[option] = '工程中使用的 CONFIG 选项'
    }
    if (op === '=' || !Object.hasOwn(values, name)) values[name] = value.trim()
  }
  cache.set(doc,data)
  return data
}

function context(doc, pos) {
  let line = doc.lineAt(pos.line).text.slice(0,pos.character)
  if (code(line) !== line) return
  for (let i = pos.line-1; i >= 0; i--) {
    const prev = code(doc.lineAt(i).text).trimEnd()
    if (!prev.endsWith('\\')) break
    line = prev.slice(0,-1)+' '+line
  }
  return line
}

function origin(doc,data,name) {
  const file = data.graph?.origins.get(name)
  return file && key(file)!==key(doc.uri.fsPath) ? path.basename(file)+' · ' : '当前文件中的变量，定义值为 '
}

function custom(doc,data) {
  return Object.fromEntries(Object.entries(data.values)
    .filter(([key]) => !Object.hasOwn(variables,key))
    .map(([key,value]) => [key,origin(doc,data,key)+value]))
}

async function paths(doc, pos, line, token) {
  if (doc.uri.scheme !== 'file') return []
  const part = line.match(/(?:^|[\s(,=])(?:"([^"]*)|'([^']*)'|([^\s"',()]*))$/)
  if (!part) return []
  const raw = part[1] ?? part[2] ?? part[3]
  const cut = Math.max(raw.lastIndexOf('/'),raw.lastIndexOf('\\'))+1
  const base = path.dirname(doc.uri.fsPath)
  let dir = raw.slice(0,cut)
  const data = await symbols(doc)
  const values = data.graph?.values ?? data.values
  if (data.graph) dir = expand(dir,values,doc.uri.fsPath,data.graph.root)
  for (let i=0; i<8 && dir.startsWith('$$'); i++) {
    const ref = dir.match(/^\$\$(?:\{([\w.]+)\}|([\w.]+))(?=[\\/])/)
    if (!ref) return []
    const key = ref[1] || ref[2]
    const value = key === 'PWD' ? base : values[key]?.replace(/^(['"])(.*)\1$/, '$2')
    if (!value || value.endsWith('\\')) return []
    dir = value + dir.slice(ref[0].length)
  }
  if (dir.includes('$') || /^[\\/]{2}/.test(dir)) return []
  let entries
  try { entries = await v.workspace.fs.readDirectory(v.Uri.file(path.resolve(base,dir))) }
  catch { return [] }
  if (token.isCancellationRequested) return []
  return entries.map(([name,type]) => {
    const folder = type & v.FileType.Directory
    const item = new v.CompletionItem(name,folder ? kind.Folder : kind.File)
    item.range = new v.Range(pos.translate(0,cut-raw.length),pos)
    item.insertText = name+(folder ? '/' : '')
    if (part[3] !== undefined && /[\s#]/.test(name)) {
      item.range = new v.Range(pos.translate(0,-raw.length),pos)
      item.insertText = '"' + raw.slice(0,cut) + item.insertText + '"'
    }
    if (folder) item.command = {command:'editor.action.triggerSuggest', title:'继续选择路径'}
    return item
  })
}

async function provideCompletionItems(doc,pos,token) {
  const line = context(doc,pos)
  if (line === undefined) return []
  const lhs = line.match(/(?:^|:)\s*([\w.]+)\s*[-+*~]?=/)?.[1]
  const ref = line.match(/\$\$(\{?)([\w.]*)$/)
  const word = ref ? ref[2] : line.match(/[\w.+-]*$/)[0]
  const range = new v.Range(pos.translate(0,-word.length),pos)
  const next = doc.lineAt(pos.line).text[pos.character]
  function items(table,type) {
    return Object.entries(table).map(([name,description]) => {
      const fn = type === kind.Function
      const item = new v.CompletionItem(name+(fn?'()':''),type)
      item.detail = description
      item.range = range
      item.insertText = fn && next !== '(' ? new v.SnippetString(name+'($0)') :
        name+(ref?.[1] && next !== '}' ? '}' : '')
      if (fn && name === 'include') item.command = {command:'editor.action.triggerSuggest',title:'选择文件'}
      return item
    })
  }
  const data = await symbols(doc)
  const {tests,replacements,options} = data
  const vars = () => items({...variables,...custom(doc,data)},kind.Variable)
  if (ref) return ref[1] ? vars() : [...vars(),...items(replacements,kind.Function)]
  if (/\b(?:include|files|exists)\([^(),]*$/.test(line) ||
      /^(SOURCES|HEADERS|FORMS|RESOURCES|INCLUDEPATH|DEPENDPATH|DISTFILES|TRANSLATIONS|SUBDIRS|QML_IMPORT_PATH|DESTDIR|LIBS)$/.test(lhs) ||
      /[\\/][^()\s]*$/.test(line)) return paths(doc,pos,line,token)
  if (lhs === 'QT') return modulesFor(doc).then(table=>items(table,kind.Module))
  if (lhs === 'CONFIG') return items(options,kind.EnumMember)
  return [...vars(),...items(tests,kind.Function)]
}

async function provideHover(doc,pos) {
  const range = doc.getWordRangeAtPosition(pos,/[\w]+(?:\+\+\d+)?(?:\.[\w]+)*/)
  if (!range) return
  const line = context(doc,range.start)
  if (line === undefined) return
  const name = doc.getText(range)
  const fn = doc.lineAt(pos.line).text.slice(range.end.character).trimStart().startsWith('(')
  const data = await symbols(doc)
  const {tests,replacements,options} = data
  const table = fn ? (line.endsWith('$$') ? replacements : tests) :
    /\$\$\{?$/.test(line) ? variables :
    /\bQT\s*[-+*~]?=/.test(line) ? await modulesFor(doc) :
    /\bCONFIG\s*[-+*~]?=/.test(line) ? options : variables
  const description = Object.hasOwn(table,name) ? table[name] : custom(doc,data)[name]
  if (description) return new v.Hover(new v.MarkdownString().appendText(name+' · '+description),range)
}

exports.activate = ctx => {
  navigation.register(ctx)
  require('./editor').register(ctx)
  require('./tree').register(ctx)
  ctx.subscriptions.push(
  v.languages.registerCompletionItemProvider('qmake',{provideCompletionItems},'$','/','(',' ','{'),
  v.languages.registerHoverProvider('qmake',{provideHover})
)
}
