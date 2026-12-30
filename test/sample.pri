# region sources
MODULE_DIR = $$PWD/src
win32 {
    SOURCES += \
        $$MODULE_DIR/demo.cpp
    INCLUDEPATH += "$$MODULE_DIR/#files" # comment
}
include(common.pri)
# endregion
