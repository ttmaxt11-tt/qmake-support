#include <QDebug>

int main()
{
#ifdef NESTED_INCLUDE
    qInfo() << "Loaded common.pri";
#endif
    return 0;
}
