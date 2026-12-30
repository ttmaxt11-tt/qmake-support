const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {analyze,validate}=require('../src/quality')
const {build,key}=require('../src/project')
async function run() {
  const input=['win32 {','SOURCES+=\\','a.cpp \\','"dir/#b.cpp" # }','} else {','DEFINES+=VALUE=42','}',''].join('\r\n')
  const expected=['win32 {','  SOURCES += \\','    a.cpp \\','    "dir/#b.cpp" # }','} else {','  DEFINES += VALUE=42','}',''].join('\r\n')
  const opts={insertSpaces:true,tabSize:2}
  assert.equal(analyze(input,opts).formatted,expected)
  assert.equal(analyze(expected,opts).formatted,expected)
  assert.deepEqual(analyze(input).issues,[])
  assert(analyze(input,{insertSpaces:false}).formatted.includes('\t\ta.cpp'))
  for (const bad of ['win32 {','include(a.pri','X = "oops','SOURCES += \\','}', 'X = )'])
    assert(analyze(bad).issues.some(d=>d.error),bad)
  const file=path.resolve('demo.pro')
  const text=['DIR = $$PWD/src','SOURCES += $$DIR/a.cpp \\','  src/./a.cpp',
    'HEADERS += gone.h','include(missing.pri)','SOURCES += $$files(*.cpp)',
    'SOURCES += $$UNKNOWN/foo.cpp *.cpp','win32 {','SOURCES += src/a.cpp','}',
    'unix:SOURCES += src/a.cpp','SOURCES = src/a.cpp','SOURCES += "dir/#b.cpp" # hidden.cpp'].join('\n')
  const graph=await build(file,new Map([[key(file),text]]))
  const readd='SOURCES += a.cpp\nSOURCES -= a.cpp\nSOURCES += a.cpp\nSOURCES =\nSOURCES += a.cpp'
  assert.deepEqual(await validate(readd,file,graph,()=>true),[])
  assert.equal(analyze(' += bad').issues.length,1)
  const checked=[]
  const issues=await validate(text,file,graph,f=>{
    checked.push(path.basename(f))
    return ['a.cpp','#b.cpp'].includes(path.basename(f))
  })
  assert.deepEqual(issues.map(d=>d.line),[2,3,4])
  assert(issues[0].message.includes('重复'))
  assert(!checked.includes('hidden.cpp'))
  assert.deepEqual(await validate(text,file,null,()=>assert.fail()),[])
  const sample=path.resolve(__dirname,'sample.pri')
  const sampleText=fs.readFileSync(sample,'utf8')
  const result=await validate(sampleText,sample,await build(sample),fs.existsSync)
  assert(result.some(d=>d.message.includes('common.pri')))
  console.log('Formatting and diagnostic tests passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
