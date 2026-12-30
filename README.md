# QMake Support

[中文说明](docs/README.zh-CN.md) · [Examples](examples) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

Edit, navigate and manage qmake projects in VS Code 1.75+. The extension recognizes `.pro` and `.pri` files, provides Chinese hover descriptions and indexes project files without running qmake.

## Get started

Download a VSIX from [Releases](https://github.com/ttmaxt11-tt/qmake-support/releases) when available, or [build one locally](CONTRIBUTING.md).

Install via Extensions > ... > Install from VSIX. Open a project file and check
the language mode is QMake. If another extension owns the suffix, use
Configure File Association in the language picker and select QMake.

Open the **examples** folder in a trusted workspace. Try completion in [basic](examples/basic/basic.pro), press F12 on `APP_DIR` in [include](examples/include/include.pro), then expand [subdirs](examples/subdirs/subdirs.pro) in Explorer.

## Manage projects

Expand **QMake 工程** in Explorer. Each .pro has a top-level entry. SUBDIRS projects also list their children by directory, explicit .pro path, .file or .subdir alias.

- Right-click a .pro or .pri and select **添加现有文件或子工程…** to add existing files. Entries are appended outside conditional scopes. Duplicate checking for additions is local to the selected configuration. Adding a .pro requires TEMPLATE = subdirs.
- Right-click an explicit entry and select **移除工程引用（保留文件）**. Edits support undo and respect editor auto-save. Review aliases and .depends after removing subprojects.
- For files matched by a simple `$$files(..., true)` rule, use **定位自动匹配规则** to edit the rule.

## Editing and snippets

Use Ctrl+/ to toggle comments. Fold indented scopes or mark regions with
`# region` and `# endregion`. Trigger snippets with Ctrl+Space.

| Prefix | Expansion |
| --- | --- |
| qapp | Application template |
| qinc | Include a .pri file |
| qscope | Conditional block |
| qsrc | Multiline source list |
| qfiles | Recursive source search |

## Completion and Qt discovery

Press Ctrl+Space after `QT += `, `CONFIG += `, `$$`, or `include(`.
Hover over a known name to see Chinese documentation. Module names are
detected from public qt_lib_*.pri filenames under mkspecs/modules (0.2.1).
Set qmakeSupport.qtRoot per workspace folder to select a Qt kit. Otherwise
the extension checks QTDIR and the first qmake on PATH. A built-in list
is used if discovery fails. Results are cached for one minute.
Same-file defineTest, defineReplace and custom CONFIG entries augment
the standard vocabulary. Built-in Chinese explanations come from src/catalog.js.

## Navigation and limits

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

## Diagnostics and formatting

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

## Development

See [Contributing](CONTRIBUTING.md) for build, test and release instructions.
