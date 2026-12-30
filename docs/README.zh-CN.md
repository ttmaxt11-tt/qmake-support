# QMake Support

[English](../README.md) · [示例](../examples) · [更新记录](../CHANGELOG.md)

为 VS Code 1.75 及以上版本提供 `.pro` 和 `.pri` 编辑、导航和工程管理。插件通过静态分析读取工程，不会执行 qmake 或工程中的命令。

## 安装与试用

1. 从 [Releases](https://github.com/ttmaxt11-tt/qmake-support/releases) 下载已发布的 VSIX。若还没有发布版本，可按[构建说明](../CONTRIBUTING.md)在本地打包。
2. 打开扩展面板，点击右上角的「…」，选择「从 VSIX 安装」。
3. 打开受信任的本地工程文件夹。若右下角语言模式不是 QMake，点击语言模式并为相应扩展名配置文件关联。

可以先打开本仓库的 `examples` 文件夹。在 `include/include.pro` 中对 `APP_DIR` 按 F12，可跳转到 `config/paths.pri`。展开 `subdirs/subdirs.pro` 可查看两个子工程。

## 常用操作

| 操作 | Windows 快捷键 |
| --- | --- |
| 在 `QT +=`、`CONFIG +=`、`$$` 或 `include(` 后触发补全 | Ctrl+Space |
| 转到文件、变量或函数定义 | F12 |
| 查找引用 | Shift+F12 |
| 切换行注释 | Ctrl+/ |
| 格式化文档 | Shift+Alt+F |
| 查看语法、路径和重复项提示 | Ctrl+Shift+M |

输入 `qapp`、`qinc`、`qscope`、`qsrc` 或 `qfiles` 可以插入代码片段。格式化遵循编辑器的缩进设置，保存时自动格式化由 `editor.formatOnSave` 控制。

## 工程管理

在资源管理器中展开 **QMake 工程**。右键单击其中的 .pro 或 .pri，选择「添加现有文件或子工程…」。插件会在配置末尾追加引用，默认不加条件。源文件、头文件、.ui、.qrc 和 .ts 分别归类，.pri 通过 include() 引用，其他普通文件加入 DISTFILES。添加 .pro 需要 TEMPLATE = subdirs。

右键显式条目选择「移除工程引用（保留文件）」。修改可撤销，保存遵循编辑器设置。移除子工程后需检查别名及 .depends 依赖。对于简单的 $$files() 自动匹配项，右键可定位规则。请在规则中调整范围。

## Qt 环境与限制

在工作区设置中将 `qmakeSupport.qtRoot` 指向含 `mkspecs` 的 Qt 套件目录。留空时依次查找 QTDIR 和 PATH 中的 qmake，失败后使用内置列表。模块列表缓存一分钟。

索引支持多层 include、简单变量和未保存的编辑。多个工程共用同一 .pri 时，只使用该文件和它引用的配置。静态检查不求值条件、完整列表运算或任意函数，未生效分支及生成文件可能触发警告。每个工程最多索引 512 个文件，跳过大于 4 MiB 的磁盘输入。
