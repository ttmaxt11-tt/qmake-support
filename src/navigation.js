const v = require('vscode')
const rootsByFolder = new Map()
const {build,key,locate} = require('./project')
const graphs = new Map()
let generation = 0
function invalidate() { generation++; graphs.clear() }
function reset() { rootsByFolder.clear(); invalidate() }

async function project(doc) {
  if (doc.uri.scheme !== 'file' || !v.workspace.textDocuments || v.workspace.isTrusted === false) return
  const file = doc.uri.fsPath
  const id = key(file)
  if (graphs.has(id)) return graphs.get(id)
  const current = generation
  const opened = new Map(v.workspace.textDocuments.filter(d=>d.uri.scheme==='file' && d.languageId==='qmake')
    .map(d=>[key(d.uri.fsPath),d.getText()]))
  opened.set(id,doc.getText())
  const load = async root=>{
    const k = key(root)
    if (graphs.has(k)) return graphs.get(k)
    const graph = await build(root,opened)
    if (current===generation) graphs.set(k,graph)
    return graph
  }
  if (/\.pri$/i.test(file)) {
    const folder = v.workspace.getWorkspaceFolder(doc.uri)
    const roots = new Set([...opened.keys()].filter(f=>/\.pro$/i.test(f)))
    if (folder) {
      const folderId = folder.uri.toString()
      if (!rootsByFolder.has(folderId)) {
        const pattern = new v.RelativePattern(folder,'**/*.pro')
        rootsByFolder.set(folderId,v.workspace.findFiles(pattern,'**/{.git,node_modules}/**'))
      }
      for (const uri of await rootsByFolder.get(folderId))
        roots.add(key(uri.fsPath))
    }
    let owner
    for (const root of roots) {
      const g = await load(root)
      if (!g.files.has(id)) continue
      if (owner) return load(file)
      owner = g
    }
    if (owner) {
      if (current===generation) graphs.set(id,owner)
      return owner
    }
  }
  return load(file)
}

async function locations(doc,pos,refs,include) {
  const graph = await project(doc)
  if (!graph) return []
  const result = []
  for (const h of locate(graph,doc.uri.fsPath,pos,refs,include)) {
    const uri = v.Uri.file(h.file)
    if (h.target) {
      try { if (!((await v.workspace.fs.stat(uri)).type & v.FileType.File)) continue }
      catch { continue }
    }
    result.push(new v.Location(uri,new v.Range(h.line,h.start,h.line,h.end)))
    if (h.target) break
  }
  return result
}

function register(ctx) {
  const watcher = v.workspace.createFileSystemWatcher('**/*.{pro,pri,prf}')
  const changed = doc=>{if (doc.languageId==='qmake') invalidate()}
  ctx.subscriptions.push(watcher,watcher.onDidCreate(reset),watcher.onDidDelete(reset),
    watcher.onDidChange(invalidate),v.workspace.onDidChangeTextDocument(e=>changed(e.document)),
    v.workspace.onDidOpenTextDocument(changed),v.workspace.onDidCloseTextDocument(changed),
    v.workspace.onDidChangeWorkspaceFolders(reset),
    v.languages.registerDefinitionProvider('qmake',{provideDefinition:(d,p)=>locations(d,p,false,true)}),
    v.languages.registerReferenceProvider('qmake',{provideReferences:(d,p,c)=>locations(d,p,true,c.includeDeclaration)}))
}
module.exports = {project,register,invalidate}
