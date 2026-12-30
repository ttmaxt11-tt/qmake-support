const v = require('vscode')
const assert = require('assert').strict
const path = require('path')
exports.run = async function() {
  const open = file => v.workspace.openTextDocument(path.join(__dirname,file))
  const doc = await open('completion.pro')
  assert.equal(doc.languageId,'qmake')
  assert.equal((await open('sample.pri')).languageId,'qmake')
  await v.extensions.getExtension('local-qmake.qmake-support').activate()
  async function complete(i,offset=0) {
    const pos = doc.lineAt(i).range.end.translate(0,offset)
    return (await v.commands.executeCommand('vscode.executeCompletionItemProvider',doc.uri,pos)).items
  }
  for (const [i,label,offset] of [[0,'quick'],[1,'c++17'],[3,'sample.pri'],[5,'sample.pri'],[6,'sample.pri'],[7,'files()'],[8,'MY_DIR'],[9,'contains()'],[11,'sample.pri',-1]]) {
    const items = await complete(i,offset)
    assert(items.some(x=>x.label===label),'missing '+label+' on '+i)
  }
  assert(!(await complete(10)).some(x=>x.label==='MY_DIR'))
  for (const [i,word,expected] of [[12,'quick','界面'],[13,'c++17','启用'],[14,'files','匹配文件'],[15,'include','配置文件'],[3,'MY_DIR','当前文件'],[2,'PWD','所在目录']]) {
    const pos = new v.Position(i,doc.lineAt(i).text.indexOf(word)+1)
    const result = await v.commands.executeCommand('vscode.executeHoverProvider',doc.uri,pos)
    assert(JSON.stringify(result).includes(expected),word+' '+JSON.stringify(result))
  }
  console.log('Completion and hover assertions passed')
}
