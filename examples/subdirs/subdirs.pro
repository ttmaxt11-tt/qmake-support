TEMPLATE = subdirs
SUBDIRS += first second
first.file = ../basic/basic.pro
second.file = ../include/include.pro
second.depends = first
