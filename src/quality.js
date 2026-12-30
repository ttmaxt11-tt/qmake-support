const path = require('path')
const {expand,key} = require('./project')

// Preserve offsets while hiding comments, quoted text and escaped punctuation.
function scan(raw) {
  const mask = raw.split('')
  let quote='', start=0, end=raw.length
  for (let i=0;i<raw.length;i++) {
    const c=raw[i]
    if (c==='\\' && i+1<raw.length) {
      mask[i]=mask[++i]='_'
    } else if (quote) {
      mask[i]='_'
      if (quote===c) quote=''
    } else if (c==='"' || c==="'") {
      quote=c
      start=i
      mask[i]='_'
    } else if (c==='#') {
      end=i
      break
    }
  }
  return {mask:mask.slice(0,end).join(''),end,quote,start}
}

const assignment=/^(\s*(?:[\w.!|-]+\s*:\s*)*)([\w.]+)\s*([-+*~]?=)\s*(?![=])/
const fileLists=/^(SOURCES|HEADERS|FORMS|RESOURCES|TRANSLATIONS|DISTFILES|PRECOMPILED_HEADER|INCLUDEPATH|DEPENDPATH|QML_IMPORT_PATH)$/
function analyze(text,options={insertSpaces:true,tabSize:4}) {
  const unit=options.insertSpaces?' '.repeat(options.tabSize):'\t'
  const issues=[], checks=[], stack=[], output=[]
  let cont=false, group, lastSlash, serial=0
  const issue=(line,start,message)=>issues.push({line,start,end:start+1,message,error:true})
  const rows=text.split(/\r?\n/)
  for (const [line,raw] of rows.entries()) {
    const {mask,end,quote,start}=scan(raw)
    const body=raw.slice(0,end).trimEnd()
    const next=mask.trimEnd().endsWith('\\')
    if (quote) issue(line,start,'引号未闭合')
    const depth=stack.filter(x=>x.char==='{').length
    const indent=Math.max(0,depth-(mask.trimStart().startsWith('}')?1:0))+(cont?1:0)
    const scope=stack.filter(x=>x.char==='{').map(x=>x.id).join('/')
    for (const m of mask.matchAll(/[{}()]/g)) {
      const char=m[0]
      if ('({'.includes(char)) stack.push({char,line,start:m.index,id:++serial})
      else if (stack.at(-1)?.char===(char==='}'?'{':'(')) stack.pop()
      else issue(line,m.index,'没有匹配的左括号 '+char)
    }
    let formatted=raw.trim()
    let offset=0
    const match=!cont && assignment.exec(mask)
    if (!cont) group=undefined
    if (!cont && /^\s*[-+*~]?=/.test(mask))
      issue(line,mask.search(/\S/),'赋值运算符左侧缺少变量名')
    if (match) {
      const [,prefix,name,op]=match
      offset=match[0].length
      const rhs=raw.slice(offset).trimEnd()
      formatted=prefix.trimStart()+name+' '+op+(rhs?' '+rhs:'')
      if (fileLists.test(name)) {
        const groupScope=scope+'|'+prefix.trim()
        if (op==='=' || op==='~=') checks.push({name,scope:groupScope,reset:true})
        if (['=','+=','-='].includes(op))
          group={name,scope:groupScope,remove:op==='-='}
      }
    }
    output.push(formatted?unit.repeat(indent)+formatted:'')
    const inc=mask.match(/(?:^|[:{])\s*include\s*\(\s*([^,)]*)\)/)
    if (inc && inc[1].trim()) {
      const i=inc.index+inc[0].indexOf('(')+1
      const name=body.slice(i,inc.index+inc[0].length-1).trim()
      const begin=body.indexOf(name,i)
      checks.push({line,start:begin,end:begin+name.length,raw:name,include:true})
    }
    if (group) {
      const part=body.slice(offset,next?-1:undefined)
      if (!/[()]/.test(mask.slice(offset))) {
        for (const m of part.matchAll(/"[^"]+"|'[^']+'|\S+/g)) {
          const begin=offset+m.index
          checks.push({...group,line,start:begin,end:begin+m[0].length,raw:m[0]})
        }
      }
    }
    if (next) lastSlash={line,start:body.length-1}
    cont=next
    if (line===rows.length-1 && !raw && line>0 && scan(rows[line-1]).mask.trimEnd().endsWith('\\')) cont=true
  }
  if (cont && lastSlash) issue(lastSlash.line,lastSlash.start,'续行符后缺少内容')
  for (const x of stack) issue(x.line,x.start,'括号未闭合 '+x.char)
  return {issues,checks,formatted:output.join(text.includes('\r\n')?'\r\n':'\n')}
}

async function validate(text,file,graph,exists) {
  const {issues,checks}=analyze(text)
  if (!graph) return issues
  const seen=new Map(), pending=new Map()
  for (const check of checks) {
    const {raw,name,scope,include,reset,line,start,end}=check
    const bucket=name+':'+scope
    if (reset) {seen.delete(bucket);continue}
    const value=expand(raw,graph.values,file,graph.root)
    if (!value || /[$*?|\x00"]/.test(value) || /^[\\/]{2}/.test(value) ||
        /^(:|qrc:|https?:)/.test(value) || (!path.isAbsolute(value) && /^[A-Za-z]:/.test(value))) continue
    const targets=[...new Set((include?[file]:[graph.root,file]).map(f=>path.resolve(path.dirname(f),value)))]
    if (!include) {
      if (!seen.has(bucket)) seen.set(bucket,new Map())
      const list=seen.get(bucket), id=key(targets[0])
      if (check.remove) {list.delete(id);continue}
      if (list.has(id)) issues.push({line,start,end,message:name+' 重复列出该路径，首次出现在第 '+(list.get(id)+1)+' 行'})
      else list.set(id,line)
    }
    if (!pending.has(targets[0])) pending.set(targets[0],{targets,line,start,end,raw})
  }
  const queue=[...pending.values()]
  async function worker() {
    while (queue.length) {
      const {targets,line,start,end,raw}=queue.pop()
      let missing=true
      for (const target of targets) if (await exists(target)) {missing=false;break}
      if (missing) issues.push({line,start,end,message:'未找到路径 '+raw})
    }
  }
  await Promise.all(Array.from({length:8},worker))
  return issues.sort((a,b)=>a.line-b.line || a.start-b.start)
}

module.exports={analyze,validate}
