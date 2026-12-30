const fs = require('node:fs')
const assert = require('node:assert/strict')
const Module = require('node:module')
const path = require('node:path')
class Position {
  constructor(line, character) {
    assert(character >= 0)
    Object.assign(this,{line,character})
  }
  translate(l,c) {return new Position(this.line+l,this.character+c)}
}
let completion, hover, definition, references, tree
const actions={}
const mock = {
  EventEmitter:class {fire(){}},
  TreeItem:class {constructor(label){this.label=label}},
  TreeItemCollapsibleState:{Collapsed:1,Expanded:2,None:0},
  window:{registerTreeDataProvider(id,provider){tree=provider}},
  commands:{registerCommand(id,action){actions[id]=action},executeCommand(){}},
  languages:{
    registerDocumentFormattingEditProvider(){},createDiagnosticCollection(){return {}},
    registerDefinitionProvider(id,p){definition=p.provideDefinition},
    registerReferenceProvider(id,p){references=p.provideReferences},
    registerCompletionItemProvider(id,p) {completion=p.provideCompletionItems},
    registerHoverProvider(id,p) {hover=p.provideHover}
  },
  Range:class {constructor(start,end){Object.assign(this,{start,end})}},
  Location:class {constructor(uri,range){Object.assign(this,{uri,range})}},
  CompletionItemKind:{Function:1,Variable:2,Folder:3,File:4,Module:5,EnumMember:6},
  CompletionItem:class {constructor(label){this.label=label}},
  SnippetString:class {constructor(value){this.value=value}},
  MarkdownString:class {appendText(text){return text}},
  Hover:class {constructor(text){this.text=text}},
  FileType:{Directory:2},Uri:{file:x=>x},
  workspace:{
    onDidGrantWorkspaceTrust(){},
    textDocuments:[],onDidSaveTextDocument(){},onDidCreateFiles(){},onDidDeleteFiles(){},onDidRenameFiles(){},
    createFileSystemWatcher:()=>({onDidCreate(){},onDidDelete(){},onDidChange(){}}),
    onDidChangeTextDocument(){},onDidOpenTextDocument(){},onDidCloseTextDocument(){},onDidChangeWorkspaceFolders(){},
    getConfiguration:()=>({get:()=>path.join(__dirname,'missing-sdk')}),fs:{async readDirectory(dir){
    return fs.readdirSync(dir,{withFileTypes:true}).map(d=>[d.name,d.isDirectory()?2:1])
  }}}
}
const load = Module._load
Module._load = (id,...args)=>id==='vscode'?mock:load(id,...args)
require('../src/extension').activate({subscriptions:[]})
delete mock.workspace.textDocuments
Module._load = load
function document(file) {
  const text=fs.readFileSync(file,'utf8')
  const lines=text.split(/\r?\n/)
  return {
    languageId:'qmake',uri:{scheme:'file',fsPath:file},version:1,getText:r=>r?lines[r.start.line].slice(r.start.character,r.end.character):text,
    lineAt:i=>({text:lines[i],range:{end:new Position(i,lines[i].length)}}),
    getWordRangeAtPosition(pos,re){
      for(const m of lines[pos.line].matchAll(new RegExp(re,'g'))) {
        if(m.index<=pos.character && m.index+m[0].length>pos.character)
          return new mock.Range(new Position(pos.line,m.index),new Position(pos.line,m.index+m[0].length))
      }
    }
  }
}
mock.workspace.openTextDocument = document
mock.extensions={getExtension:()=>({activate(){}})}
mock.Position=Position
mock.commands={async executeCommand(id,uri,pos){ const doc=document(uri.fsPath)
  if(id.endsWith('HoverProvider')) return [await hover(doc,pos)]
  return {items:await completion(doc,pos,{})}
}}
Module._load = (id,...args)=>id==='vscode'?mock:load(id,...args)
const host=require('./host.cjs')
Module._load=load
host.run().then(async()=>{
  const doc=document(path.join(__dirname,'sample.pri'))
  const items=await completion(doc,new Position(7,8),{})
  assert(items.some(x=>x.label==='sample.pri'))
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'qt-test-'))
  const dir = path.join(root,'mkspecs','modules')
  fs.mkdirSync(dir,{recursive:true})
  const files = ['qt_lib_sonar.pri','qt_lib_sonar_private.pri'].map(x=>path.join(dir,x))
  try {
    for (const file of files) fs.writeFileSync(file,'')
    const qt = require('../src/qt')
    assert.deepEqual(Object.keys(await qt.discover('',{QTDIR:root})),['sonar'])
    mock.workspace.getConfiguration = ()=>({get:()=>root})
    const other = document(path.join(__dirname,'completion.pro'))
    const labels = async (d,i)=> (await completion(d,d.lineAt(i).range.end,{})).map(x=>x.label)
    assert.deepEqual(await labels(other,0),['sonar'])
    const local = document(path.join(__dirname,'sample.pri'))
    local.getText = ()=> 'defineTest(isAudio) {}\ndefineReplace(trackPath) {}\nCONFIG += audio_build\nTRACK_DIR = src'
    local.lineAt = i=>{const text=['is','$$','CONFIG += '][i];return {text,range:{end:new Position(i,text.length)}}}
    assert((await labels(local,0)).includes('isAudio()'))
    assert((await labels(local,1)).includes('trackPath()'))
    assert((await labels(local,1)).includes('TRACK_DIR'))
    assert((await labels(local,2)).includes('audio_build'))
    assert(!(await labels(other,8)).includes('TRACK_DIR'))
    assert(!(await labels(other,8)).includes('trackPath()'))
    assert(!(await labels(other,1)).includes('audio_build'))
    const write = (name,text)=>{
      const file=path.join(root,name)
      fs.writeFileSync(file,text)
      files.push(file)
      return document(file)
    }
    const app=write('player.pro','BASE = $$PWD/mkspecs\ninclude($$BASE/audio.pri)\nSOURCES += $$ENGINE/engine.cpp\n$$\nHEADERS += $$ENGINE/\n# $$ENGINE')
    const pri=write('mkspecs/audio.pri','include(modules/backend.pri)\nHEADERS += $$'+'{ENGINE}/audio.h\n$$')
    const nested=write('mkspecs/modules/backend.pri','ENGINE = $$PWD\ninclude(../audio.pri)\ndefineReplace(audioLib) {}')
    const src=write('mkspecs/modules/engine.cpp','')
    const unrelated=write('sensors.pro','SENSOR = temperature\n$$')
    mock.workspace.fs.stat=async f=>({type:fs.existsSync(f)?1:0})
    mock.FileType.File=1
    mock.workspace.textDocuments=[app,unrelated,pri,nested]
    mock.workspace.getWorkspaceFolder=()=>undefined
    assert((await labels(app,3)).includes('ENGINE'))
    assert((await labels(app,3)).includes('audioLib()'))
    assert((await labels(app,4)).includes('engine.cpp'))
    assert((await labels(pri,2)).includes('BASE'))
    assert(!(await labels(unrelated,1)).includes('ENGINE'))
    assert((await hover(app,new Position(2,14))).text.includes('backend.pri'))
    for (const [line,col,target] of [[1,17,pri],[2,14,nested],[2,24,src]]) {
      const found=await definition(app,new Position(line,col))
      assert.equal(found[0]?.uri,target.uri.fsPath)
    }
    const refs=await references(pri,new Position(1,15),{includeDeclaration:false})
    assert.equal(refs.length,3)
    const nav=require('../src/navigation')
    unrelated.getText=()=> 'include(mkspecs/audio.pri)\nSENSOR = temperature'
    nav.invalidate()
    assert(!(await labels(pri,2)).includes('BASE'))
    assert(!(await labels(pri,2)).includes('SENSOR'))
    mock.workspace.isTrusted=true
    mock.workspace.asRelativePath=f=>f
    mock.workspace.findFiles=async()=>[app.uri]
    const roots=await tree.getChildren()
    const player=roots.find(n=>n.file===app.uri.fsPath)
    const groups=await tree.getChildren(player)
    assert(groups.some(g=>g.nodes.some(n=>n.file===pri.uri.fsPath)))
    const source=groups.flatMap(g=>g.nodes).find(n=>n.file===src.uri.fsPath)
    assert.equal(source.item.contextValue,'explicit')
    mock.workspace.openTextDocument=async()=>app
    app.positionAt=x=>x
    mock.window.showTextDocument=async()=>{}
    mock.window.showOpenDialog=async()=>[{fsPath:path.join(root,'player.h')}]
    mock.window.showErrorMessage=msg=>assert.fail(msg)
    mock.WorkspaceEdit=class{replace(uri,range,text){Object.assign(this,{uri,range,text})}}
    const changes=[]
    mock.workspace.applyEdit=async edit=>{changes.push(edit);return true}
    await actions['qmakeSupport.remove'](source)
    await actions['qmakeSupport.add'](player)
    assert.equal(changes[0].text,'')
    assert.equal(changes[0].uri,app.uri)
    assert(changes[1].text.includes('HEADERS += "$$PWD/player.h"'))
    assert(fs.existsSync(src.uri.fsPath))
    console.log('Tree and workspace edit command checks passed')
    console.log('Project navigation, cycle, shared include and isolation checks passed')
  } finally {
    for (const file of files) fs.rmSync(file,{force:true})
    for (const folder of [dir,path.dirname(dir),root]) fs.rmdirSync(folder)
  }
  console.log('Provider tests passed (mock VS Code API)')
})
