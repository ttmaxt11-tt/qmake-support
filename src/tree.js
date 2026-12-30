const v=require('vscode')
const path=require('path')
const {build,key}=require('./project')
const {parse,append,remove}=require('./management')
const {invalidate}=require('./navigation')
const {workspace:ws,window:ui}=v
const uri=v.Uri.file.bind(v.Uri)
const labels={include:'引用配置',SUBDIRS:'子工程',SOURCES:'源文件',HEADERS:'头文件',
  FORMS:'界面',RESOURCES:'资源',TRANSLATIONS:'翻译',DISTFILES:'其他文件'}

function snapshot() {
  return new Map(ws.textDocuments.filter(d=>d.uri.scheme==='file' && d.languageId==='qmake')
    .map(d=>[key(d.uri.fsPath),d.getText()]))
}
async function entries(text,file,graph) {
  const items=parse(text,file,graph)
  const result=[]
  for (const item of items) {
    if (item.op==='-=') continue
    if (!item.glob) { result.push(item);continue }
    const pattern=new v.RelativePattern(path.dirname(item.target),(item.recursive?'**/':'')+path.basename(item.target))
    for (const match of await ws.findFiles(pattern,null))
      result.push({...item,target:match.fsPath})
  }
  return result
}

function node(file,root=file,parents=[],entry,owner) {
  const loop=parents.includes(key(file))
  const project=!loop && (!entry || ['include','SUBDIRS'].includes(entry.group))
  const item=new v.TreeItem(uri(file),project?v.TreeItemCollapsibleState.Collapsed:v.TreeItemCollapsibleState.None)
  item.contextValue=loop?'cycle':project?(entry?'childProject':'project'):entry.glob?'matched':'explicit'
  item.command={command:'vscode.open',title:'打开',arguments:[uri(file)]}
  item.description=loop?'循环引用':entry?path.relative(path.dirname(owner.file),file):ws.asRelativePath(file)
  if (entry?.glob) item.description+=' · 自动匹配'
  return {item,file,root,parents,entry,owner,project}
}

async function children(n) {
  if (!ws.isTrusted) return []
  if (!n) {
    const roots=await ws.findFiles('**/*.pro','**/{.git,node_modules}/**')
    const unique=new Map(roots.filter(u=>u.scheme==='file').map(u=>[key(u.fsPath),u.fsPath]))
    for (const doc of ws.textDocuments) {
      if (doc.uri.scheme==='file' && /\.pro$/i.test(doc.uri.fsPath)) unique.set(key(doc.uri.fsPath),doc.uri.fsPath)
    }
    return [...unique.values()].sort().map(f=>node(f))
  }
  if (n.nodes) return n.nodes
  if (!n.project) return []
  const opened=snapshot()
  let text=opened.get(key(n.file))
  if (text===undefined) {
    try {text=Buffer.from(await ws.fs.readFile(uri(n.file))).toString('utf8')}
    catch {return []}
  }
  const graph=await build(n.root,opened)
  const grouped=new Map()
  for (const e of await entries(text,n.file,graph)) {
    if (!grouped.has(e.group)) grouped.set(e.group,[])
    grouped.get(e.group).push(node(e.target,e.group==='SUBDIRS'?e.target:n.root,
      [...n.parents,key(n.file)],e,{file:n.file,text}))
  }
  return [...grouped].map(([group,nodes])=>{
    const item=new v.TreeItem(labels[group],v.TreeItemCollapsibleState.Expanded)
    item.description=String(nodes.length)
    return {item,nodes}
  })
}

async function edit(n,action) {
  if (!ws.isTrusted) return
  const add=action==='add'
  const file=add?n.file:n.owner.file
  const doc=await ws.openTextDocument(uri(file))
  const text=doc.getText()
  if (!add && text!==n.owner.text) throw Error('配置已修改，请刷新工程树后重试。')
  if (action==='rule') {
    const pos=doc.positionAt(n.entry.start)
    return ui.showTextDocument(doc,{selection:new v.Range(pos,pos)})
  }
  let next
  if (add) {
    const selected=await ui.showOpenDialog({defaultUri:uri(path.dirname(file)),canSelectMany:true,
      canSelectFiles:true,canSelectFolders:false,openLabel:'添加到 '+path.basename(file)})
    if (!selected?.length) return
    const graph=await build(n.root,snapshot())
    next=append(text,file,selected.map(u=>u.fsPath),await entries(text,file,graph),graph.values.TEMPLATE==='subdirs')
    if (next===text) return ui.showInformationMessage('所选文件已列入该配置。')
  } else next=remove(text,n.entry)
  await ui.showTextDocument(doc,{preview:false})
  if (text!==doc.getText()) throw Error('配置已修改，请重新操作。')
  const change=new v.WorkspaceEdit()
  const from=add?text.length:n.entry.start
  const to=add?text.length:n.entry.end
  change.replace(doc.uri,new v.Range(doc.positionAt(from),doc.positionAt(to)),add?next.slice(from):n.entry.replacement||'')
  if (!await ws.applyEdit(change)) throw Error('未能应用工程修改。')
}

function register(ctx) {
  v.commands.executeCommand('setContext','qmakeSupport.hasProjects',true)
  const emitter=new v.EventEmitter()
  let timer
  const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>emitter.fire(undefined),250)}
  const watch=ws.createFileSystemWatcher('**/*')
  ctx.subscriptions.push(emitter,watch,{dispose(){clearTimeout(timer)}},
    ui.registerTreeDataProvider('qmakeProjects',{getTreeItem:n=>n.item,getChildren:children,onDidChangeTreeData:emitter.event}),
    watch.onDidCreate(refresh),watch.onDidDelete(refresh),watch.onDidChange(u=>{if (/\.(pro|pri)$/i.test(u.fsPath)) refresh()}),
    ws.onDidChangeTextDocument(e=>{if(e.document.languageId==='qmake') refresh()}),
    ws.onDidChangeWorkspaceFolders(refresh),ws.onDidGrantWorkspaceTrust(refresh),
    v.commands.registerCommand('qmakeSupport.refresh',()=>{invalidate();refresh()}))
  for (const action of ['add','remove','rule']) {
    ctx.subscriptions.push(v.commands.registerCommand('qmakeSupport.'+action,async n=>{
      if (!n) return
      try {await edit(n,action);refresh()} catch (e) {ui.showErrorMessage(e.message)}
    }))
  }
}
module.exports={register}
