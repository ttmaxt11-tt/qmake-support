const assert=require('node:assert/strict')
const path=require('node:path')
const {parse,append,remove}=require('../src/management')
const {build,key}=require('../src/project')
async function test(){
  const file=path.resolve('demo.pro')
  const text='SOURCES += \\\r\n    a.cpp \\\r\n    "b file.cpp" \\\r\n    c.cpp # keep\r\ninclude(shared.pri)\r\nHEADERS += $$files($$PWD/src/*.h, true)\r\n'
  const graph=await build(file,new Map([[key(file),text]]))
  const list=s=>parse(s,file,graph)
  const items=list(text)
  assert.equal(items.length,5)
  for (let i=0;i<3;i++){
    const out=remove(text,items[i])
    assert(out.includes('# keep'))
    assert.deepEqual(list(out).map(e=>e.target),items.filter((_,j)=>i!==j).map(e=>e.target))
  }
  assert(!remove(text,items[3]).includes('include('))
  assert.throws(()=>remove(text,items[4]))
  const added=append(text,file,['a.cpp','dir/a file.cpp','f.ui','logo.qrc','defs.pri','view.qml'].map(f=>path.resolve(f)),items,false)
  assert.equal(list(added).length,10)
  assert(added.includes('SOURCES += "$$PWD/dir/a file.cpp"\r\n'))
  assert(added.includes('include("$$PWD/defs.pri")'))
  assert(added.includes('DISTFILES += "$$PWD/view.qml"'))
  assert.throws(()=>append(text,file,[path.resolve('a.pro')],items,false))
  const multi='TEMPLATE = subdirs\nSUBDIRS += lib viewer tool\nviewer.file = apps/view.pro\ntool.subdir = cli\n'
  const mg=await build(file,new Map([[key(file),multi]]))
  const children=parse(multi,file,mg)
  assert.deepEqual(children.map(x=>x.target),['lib/lib.pro','apps/view.pro','cli/cli.pro'].map(x=>path.resolve(x)))
  const updated=append(multi,file,[path.resolve('new/new.pro')],children,true)
  assert(updated.endsWith('SUBDIRS += "$$PWD/new/new.pro"\n'))
  assert.equal(append(updated,file,[path.resolve('apps/view.pro')],children,true),updated)
  console.log('Project edits, CRLF, globs and SUBDIRS checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
