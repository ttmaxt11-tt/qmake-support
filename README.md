# QMake Support

VS Code 1.75+ extension for qmake .pro and .pri files. No runtime dependencies.

Install via Extensions > ... > Install from VSIX. Open a project file and check
the language mode is QMake. If another extension owns the suffix, use
Configure File Association in the language picker and select QMake.

Use Ctrl+/ to toggle comments. Fold indented scopes or mark regions with
`# region` and `# endregion`. Trigger snippets with Ctrl+Space.

| Prefix | Expansion |
| --- | --- |
| qapp | Application template |
| qinc | Include a .pri file |
| qscope | Conditional block |
| qsrc | Multiline source list |
| qfiles | Recursive source search |

Highlighting is lexical. This version does not execute qmake or resolve includes.

For development run npm install, npm test and npm run package.

## 1.0.0 — QMake 工程

在 VS Code 中打开受信任的本地工程文件夹，在资源管理器中展开 **QMake 工程**。
每个 .pro 都有独立入口。SUBDIRS 也会在父工程中列出子工程，支持目录同名的
.pro、显式 .pro 路径、别名 .file 和 .subdir。点击文件可打开，展开配置可查看分组。

- 点击 .pro 或 .pri 旁的 +，选择已有文件。源文件、头文件、.ui、.qrc、.ts 会自动分类，
  .pri 写入 include()，其他文件写入 DISTFILES。添加 .pro 需要 TEMPLATE = subdirs。
- 添加项写在配置末尾，默认不附加平台条件。只在当前配置中检查重复。
- 右键显式条目选择“移除工程引用（保留文件）”。修改通过编辑器完成，可撤销。
  保存遵循 VS Code 的自动保存设置。移除子工程后请检查别名和 .depends 依赖。
- 简单的 $$files(目录/模式, true) 会展开。右键自动匹配项可定位规则，不能单独移除。
- 视图按静态声明分组，不求值平台分支、复杂函数或完整的列表运算。可用刷新按钮重新扫描。

## 0.4.0

Open the Problems panel (Ctrl+Shift+M on Windows) for bracket, quote,
missing assignment name and dangling continuation diagnostics. In a trusted
local project, the extension also checks simple include paths and common
file lists. Duplicate checks are per document, list and lexical scope.
Generated files and inactive conditions may produce warnings. Unresolved
variables, function expressions and wildcards are skipped.

Use Format Document (Shift+Alt+F on Windows) to normalize assignment spacing,
scope indentation and continuations. The formatter follows the editor's
tab/space settings and retains the document's line endings. It does not
reorder or remove entries. Format on save uses VS Code's editor.formatOnSave.

## 0.2.0

Press Ctrl+Space after `QT += `, `CONFIG += `, `$$`, or `include(`.
Hover over a known name to see Chinese documentation. Module names are
detected from public qt_lib_*.pri filenames under mkspecs/modules (0.2.1).
Set qmakeSupport.qtRoot per workspace folder to select a Qt kit. Otherwise
the extension checks QTDIR and the first qmake on PATH. A built-in list
is used if discovery fails. Results are cached for one minute.
Same-file defineTest, defineReplace and custom CONFIG entries augment
the standard vocabulary. Built-in Chinese explanations come from src/catalog.js.

## 0.3.0

In a trusted local workspace, F12 on an include path, literal source file,
variable or user function opens its definition. Shift+F12 lists references.
Completion and hover follow nested include() statements and unsaved edits.
Simple assignments, $$PWD, $$_PRO_FILE_PWD_ and braced variables are
supported. Quote paths containing spaces.

When editing a .pri, the extension searches open projects and .pro files in
the workspace folder. With multiple owners it uses the .pri and its own
includes only. In untrusted workspaces project indexing is disabled.

Static index only. No qmake execution, condition evaluation, wildcard
expansion in navigation or function evaluation. Different branches may appear together.
Each project visits up to 512 distinct files. Disk inputs over 4 MiB are skipped.

Run npm test for provider checks with a mock API and TextMate tests.
For an extension host run, launch VS Code with --extensionDevelopmentPath
pointing to this directory and --extensionTestsPath pointing to test/host.cjs.
