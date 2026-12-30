exports.variables = {
  QT: '链接的 Qt 模块，例如 QT += quick widgets。',
  CONFIG: '构建选项，例如 CONFIG += c++17。',
  TEMPLATE: '工程模板，例如 app、lib 或 subdirs。',
  TARGET: '生成的目标文件名。', DESTDIR: '目标文件的输出目录。',
  SOURCES: '参与编译的源文件列表。', HEADERS: '工程头文件列表。',
  FORMS: '由 uic 处理的 .ui 文件。', RESOURCES: '由 rcc 处理的 .qrc 文件。',
  TRANSLATIONS: '翻译源文件列表（.ts）。', DISTFILES: '随源码分发的附加文件。',
  INCLUDEPATH: '编译器查找头文件的目录。', DEPENDPATH: '扫描依赖关系时搜索的目录。',
  LIBS: '链接库和库搜索路径。', DEFINES: '传给预处理器的宏定义。',
  SUBDIRS: 'subdirs 模板下的子项目列表。', INSTALLS: '安装规则集合。',
  PWD: '当前解析的 .pro 或 .pri 文件所在目录。', OUT_PWD: '生成 Makefile 的目录。',
  _PRO_FILE_PWD_: '主 .pro 文件所在目录。', _PRO_FILE_: '主工程文件路径。',
  QML_IMPORT_PATH: '供开发工具查找 QML 模块的目录。',
  QML_DESIGNER_IMPORT_PATH: '供设计器查找 QML 模块的目录。',
  MOC_DIR: 'moc 输出目录。', OBJECTS_DIR: '目标对象文件目录。',
  UI_DIR: 'uic 输出目录。', RCC_DIR: 'rcc 输出目录。',
  QMAKE_POST_LINK: '链接完成后执行的命令。', QMAKE_PRE_LINK: '链接前执行的命令。',
  QMAKE_CXXFLAGS: 'C++ 编译选项。', QMAKE_LFLAGS: '链接器选项。',
  QMAKE_COPY: '复制文件的命令。', QMAKE_COPY_DIR: '复制目录的命令。'
}
exports.tests = {
  include: '加载配置文件，例如 include(common.pri)。',
  contains: '检查列表是否包含匹配项，例如 contains(CONFIG, debug)。',
  CONFIG: '检查生效的构建选项，例如 CONFIG(debug, debug|release)。',
  exists: '检查路径是否存在。', equals: '比较变量值与指定字符串。',
  isEmpty: '检查变量是否为空。', for: '遍历列表，例如 for(file, SOURCES)。',
  message: '输出构建信息。', warning: '输出警告。', error: '报错并停止处理。',
  greaterThan: '比较变量值是否大于指定值。', lessThan: '比较变量值是否小于指定值。',
  defineTest: '定义测试函数。', defineReplace: '定义返回值函数。'
}
exports.replacements = {
  files: '匹配文件，例如 $$files($$PWD/src/*.cpp, true) 递归查找源文件。',
  basename: '提取变量中各路径的文件名。', dirname: '提取变量中各路径的目录。',
  absolute_path: '转换为绝对路径。', relative_path: '转换为相对路径。',
  clean_path: '规范化路径。', quote: '将内容作为单个列表项。',
  shell_quote: '为命令解释器引用参数。', shell_path: '转换为命令解释器使用的路径格式。',
  escape_expand: '展开转义序列。', join: '连接列表项。', split: '按分隔符拆分变量值。',
  replace: '按正则表达式替换变量内容。', first: '取得首项。', last: '取得末项。',
  system: '运行命令并返回输出。', unique: '去除重复项。'
}
exports.modules = {
  core:'核心库', gui:'图形及窗口系统', widgets:'桌面控件', quick:'Qt Quick 界面',
  qml:'QML 引擎', quickcontrols2:'Qt Quick 控件', quickwidgets:'在 QWidget 中嵌入 Quick',
  network:'网络通信', sql:'数据库访问', multimedia:'多媒体', multimediawidgets:'多媒体控件',
  svg:'SVG 图形', xml:'XML 处理', concurrent:'并发任务', testlib:'单元测试',
  printsupport:'打印支持', serialport:'串口通信', opengl:'OpenGL 支持', charts:'图表',
  webenginewidgets:'网页视图控件', websockets:'WebSocket 通信', bluetooth:'蓝牙通信'
}
exports.options = {
  debug:'调试构建', release:'发布构建', debug_and_release:'生成调试和发布配置',
  'c++11':'启用 C++11', 'c++14':'启用 C++14', 'c++17':'启用 C++17', 'c++20':'启用 C++20',
  console:'控制台程序', staticlib:'静态库', shared:'共享库', plugin:'插件构建',
  warn_on:'启用编译警告', qt:'启用 Qt 支持', testcase:'测试程序'
}
