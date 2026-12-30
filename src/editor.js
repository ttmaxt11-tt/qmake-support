const v=require('vscode')
const {project,invalidate}=require('./navigation')
const {analyze,validate}=require('./quality')

function provideDocumentFormattingEdits(doc,options) {
  const text=doc.getText()
  const {formatted}=analyze(text,options)
  return text===formatted?[]:[v.TextEdit.replace(new v.Range(doc.positionAt(0),doc.positionAt(text.length)),formatted)]
}

function register(ctx) {
  const collection=v.languages.createDiagnosticCollection('qmake')
  const requests=new Map()
  function stop(doc) {
    clearTimeout(requests.get(doc))
    requests.delete(doc)
  }
  function schedule(doc) {
    if (doc.languageId!=='qmake') return
    stop(doc)
    const timer=setTimeout(async()=>{
      try {
        const graph=await project(doc)
        const issues=await validate(doc.getText(),doc.uri.fsPath,graph,async file=>{
          try { await v.workspace.fs.stat(v.Uri.file(file));return true }
          catch (err) {return err.code!=='FileNotFound' && err.code!=='ENOENT'}
        })
        if (requests.get(doc)!==timer || doc.isClosed) return
        collection.set(doc.uri,issues.map(x=>{
          const d=new v.Diagnostic(new v.Range(x.line,x.start,x.line,x.end),x.message,
            x.error?v.DiagnosticSeverity.Error:v.DiagnosticSeverity.Warning)
          d.source='qmake'
          return d
        }))
      } catch (error) {
        console.error('QMake diagnostics',error)
      }
    },350)
    requests.set(doc,timer)
  }
  const refresh=()=>v.workspace.textDocuments.forEach(schedule)
  const changed=doc=>{if(doc.languageId==='qmake') refresh()}
  const filesChanged=()=>{invalidate();refresh()}
  ctx.subscriptions.push(collection,
    v.languages.registerDocumentFormattingEditProvider('qmake',{provideDocumentFormattingEdits}),
    v.workspace.onDidOpenTextDocument(changed),
    v.workspace.onDidChangeTextDocument(e=>changed(e.document)),
    v.workspace.onDidSaveTextDocument(changed),
    v.workspace.onDidCreateFiles(filesChanged),v.workspace.onDidDeleteFiles(filesChanged),
    v.workspace.onDidRenameFiles(filesChanged),
    v.workspace.onDidCloseTextDocument(doc=>{
      stop(doc)
      collection.delete(doc.uri)
      changed(doc)
    }),
    {dispose(){for(const doc of requests.keys()) stop(doc)}}
  )
  refresh()
}
module.exports={register,provideDocumentFormattingEdits}
