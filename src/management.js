const path=require('path')
const {expand,key,code}=require('./project')
const groups={
  SOURCES:['cpp','c','cc','cxx','c++'], HEADERS:['h','hpp','hxx','hh','inl'],
  FORMS:['ui'],RESOURCES:['qrc'],TRANSLATIONS:['ts'],DISTFILES:[],SUBDIRS:['pro']
}
function category(file) {
  const ext=path.extname(file).slice(1).toLowerCase()
  if (ext==='pri') return 'include'
  return Object.keys(groups).find(k=>groups[k].includes(ext)) || 'DISTFILES'
}

function parse(text,file,graph) {
  const entries=[]
  const resolve=(raw,base=graph.root)=>{
    const s=expand(raw,graph.values,file,graph.root)
    if (!s || /[$\0]/.test(s) || /^[\\/]{2}/.test(s)) return
    return path.resolve(path.dirname(base),s)
  }
  let group,op,offset=0,previous
  for (const row of text.split(/(?<=\n)/)) {
    const raw=row.replace(/\r?\n$/,'')
    const s=code(raw).trimEnd()
    const inc=s.match(/^\s*(?:[^=]*:\s*)?include\s*\(\s*("[^"]+"|'[^']+'|[^,)]+)\s*\)\s*$/)
    if (!group && inc) {
      const target=resolve(inc[1].trim(),file)
      if (target) entries.push({group:'include',target,start:offset,end:offset+s.length,raw:s})
    }
    const head=!group && s.match(/^\s*(?:[^=]*:\s*)?(SOURCES|HEADERS|RESOURCES|FORMS|DISTFILES|TRANSLATIONS|SUBDIRS)\s*([+*-]?=)\s*/)
    if (head) [,group,op]=head
    const continued=s.endsWith('\\')
    if (group) {
      const from=head?head[0].length:0
      const body=s.slice(from,continued?-1:undefined)
      const tokens=[...body.matchAll(/\$\$files\([^()]*\)|"[^"]+"|'[^']+'|\S+/g)]
      const ambiguous=body.replace(/\$\$files\([^()]*\)|"[^"]+"|'[^']+'/g,'')
      if (/[()'"]/.test(ambiguous)) tokens.length=0
      for (const m of tokens) {
        const rawToken=m[0]
        const glob=rawToken.match(/^\$\$files\(\s*([^,]+?)\s*(?:,\s*(true|1|false|0))?\)$/)
        let name=glob?glob[1]:rawToken
        if (group==='SUBDIRS') name=graph.values[name+'.file'] || graph.values[name+'.subdir'] || name
        let target=resolve(name)
        if (!target || (!glob && /[*?()]/.test(target))) continue
        if (group==='SUBDIRS' && !/\.pro$/i.test(target))
          target=path.join(target,path.basename(target)+'.pro')
        let start=offset+from+m.index,end=start+rawToken.length,replacement=''
        if (head && tokens.length===1 && !continued && op!=='=' && !raw.slice(s.length).trim()) {
          start=offset;end=offset+row.length
        } else if (!head && tokens.length===1 && previous!==undefined) {
          if (continued && !raw.slice(s.length).trim()) {
            start=offset;end=offset+row.length
          } else if (!continued) {
            start=previous;end=offset+s.length
            if (raw.slice(s.length).trim()) replacement=row.endsWith('\r\n')?'\r\n':'\n'
          }
        }
        entries.push({group,op,target,start,end,replacement,raw:rawToken,
          glob:!!glob,recursive:glob && ['true','1'].includes(glob[2])})
      }
    }
    previous=continued && !raw.slice(s.length).trim()?offset+s.length-1:undefined
    if (!continued) group=undefined
    offset+=row.length
  }
  return entries
}

function append(text,file,targets,existing,subdirs) {
  const eol=text.includes('\r\n')?'\r\n':'\n'
  const known=new Set(existing.map(e=>e.group+'|'+key(e.target)))
  const lines=[]
  for (const target of targets) {
    const name=category(target)
    if (name==='SUBDIRS' && !subdirs) throw Error('请在 TEMPLATE = subdirs 工程中添加子工程。')
    if (key(target)===key(file)) throw Error('不能引用自身。')
    const id=name+'|'+key(target)
    if (known.has(id)) continue
    known.add(id)
    const relative=path.relative(path.dirname(file),target).split(path.sep).join('/')
    if (/[$#"\r\n]/.test(relative)) throw Error('文件路径含有需要手动转义的字符。')
    const value='"'+(path.isAbsolute(relative)?'':'$$PWD/')+relative+'"'
    lines.push(name==='include'?'include('+value+')':name+' += '+value)
  }
  if (!lines.length) return text
  if (code(text.trimEnd().split(/\r?\n/).pop()).trimEnd().endsWith('\\'))
    throw Error('请先补全文件末尾的续行。')
  return text+(text && !text.endsWith('\n')?eol:'')+lines.join(eol)+eol
}
function remove(text,entry) {
  if (entry.glob) throw Error('通配符匹配的文件需要修改匹配规则。')
  return text.slice(0,entry.start)+(entry.replacement||'')+text.slice(entry.end)
}
module.exports={parse,append,remove,category}
