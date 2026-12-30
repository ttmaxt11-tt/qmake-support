const path = require('path')
const fs = require('fs/promises')
const key = file => process.platform === 'win32' ? path.normalize(file).toLowerCase() : path.normalize(file)
const reference = /\$\$(?:\{([\w.]+)\}|([\w.]+))/g
const local = s => s && !s.includes('$') && !/^[\\/]{2}/.test(s) && !s.includes('\0')

function code(line) {
  let quote = ''
  for (let i=0;i<line.length;i++) {
    const c = line[i]
    if (c === '\\') i++
    else if (c === quote) quote = ''
    else if (!quote && /['"]/.test(c)) quote = c
    else if (!quote && c === '#') return line.slice(0,i)
  }
  return line
}

function expand(text,values,file,root) {
  let budget = 32768
  return text.replace(/^(['"])(.*)\1$/,'$2').replace(reference,(raw,a,b)=>{
    const name = a || b
    if (name === 'PWD') return path.dirname(file)
    if (name === '_PRO_FILE_PWD_') return path.dirname(root)
    if (name === '_PRO_FILE_') return root
    const value = values[name] ?? raw
    budget -= value.length
    return budget < 0 ? raw : value
  })
}

async function build(root,opened=new Map()) {
  const files = new Set(), values = Object.create(null), origins = new Map()
  const hits = [], links = [], lines = []
  async function visit(file) {
    const id = key(file)
    if (files.has(id) || files.size >= 512) return
    let content = opened.get(id)
    if (content === undefined) {
      try {
        const stat = await fs.stat(file)
        if (!stat.isFile() || stat.size > 4194304) return
        content = await fs.readFile(file,'utf8')
      } catch { return }
    }
    files.add(id)
    let continuing = false
    for (const [line,raw] of content.split(/\r?\n/).entries()) {
      const s = code(raw)
      lines.push(s)
      const at = (start,length)=>({file,line,start,end:start+length})
      const hit = (name,start,def=false,fn=false)=>hits.push({...at(start,name.length),name,def,fn})
      const assign = s.match(/(?:^|:)\s*([\w.]+)\s*([-+*~]?=)\s*(.*)$/)
      if (assign) {
        const [,name,op,rhs] = assign
        hit(name,assign.index+assign[0].indexOf(name),true)
        if (op==='=' || !origins.has(name)) {
          origins.set(name,file)
          const value = expand(rhs.trim(),values,file,root)
          if (value.length < 16384) values[name] = value
        }
      }
      for (const m of s.matchAll(reference)) {
        const name = m[1]||m[2]
        if (s[m.index+m[0].length] !== '(') hit(name,m.index+(m[1]?3:2))
      }
      for (const m of s.matchAll(/\b(\w+)\s*\(\s*([\w.]+)?/g)) {
        if (/^define(Test|Replace)$/.test(m[1]) && m[2])
          hit(m[2],m.index+m[0].lastIndexOf(m[2]),true,true)
        else {
          hit(m[1],m.index,false,true)
          if (m[2] && /^(contains|isEmpty|equals|greaterThan|lessThan|first|last|join|split|unique|basename|dirname)$/.test(m[1]))
            hit(m[2],m.index+m[0].lastIndexOf(m[2]))
        }
      }
      const inc = s.match(/(?:^|[:{])\s*include\s*\(\s*("[^"]+"|'[^']+'|[^,)]+)\s*[,)]/)
      if (inc) {
        const name = inc[1].trim()
        const resolved = expand(name,values,file,root)
        if (local(resolved) && /\.(pri|pro|prf)$/i.test(resolved)) {
          const target = path.resolve(path.dirname(file),resolved)
          links.push({...at(inc.index+inc[0].indexOf(name,inc[0].indexOf('(')+1),name.length),targets:[target]})
          await visit(target)
        }
      } else if (assign || continuing) {
        const rhs = assign ? assign[3] : s
        for (const m of rhs.matchAll(/"[^"]+"|'[^']+'|[^\s(),]+/g)) {
          const name = expand(m[0],values,file,root)
          if (!local(name) || !/\.[\w+-]+$/.test(name) || /[*?]/.test(name)) continue
          const targets = [...new Set([root,file].map(f=>path.resolve(path.dirname(f),name)))]
          links.push({...at(s.length-rhs.length+m.index,m[0].length),targets})
        }
      }
      continuing = s.trimEnd().endsWith('\\')
    }
  }
  await visit(root)
  return {files,root,values,origins,hits,links,text:lines.join('\n')}
}

function locate(graph,file,pos,refs=false,include=true) {
  const here = h => key(h.file)===key(file) && h.line===pos.line && h.start<=pos.character && pos.character<h.end
  const symbol = graph.hits.find(here)
  const link = graph.links.find(here)
  if (symbol) {
    const matches = graph.hits.filter(h=>h.name===symbol.name && h.fn===symbol.fn)
    if (refs || matches.some(h=>h.def)) return matches.filter(h=>refs ? include || !h.def : h.def)
  }
  if (!link) return []
  return refs ? graph.links.filter(h=>h.targets.some(t=>link.targets.includes(t))) : link.targets.map(file=>({file,line:0,start:0,end:0,target:true}))
}
module.exports = {build,locate,key,code,expand}
