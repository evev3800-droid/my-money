#!/usr/bin/env python3
"""После `flutter create`: добавляет виджет главного экрана в Android-проект.
Использование (из папки app): python3 ../ci/android/patch_android.py
"""
import glob, os, shutil
here = os.path.dirname(os.path.abspath(__file__))
res = 'android/app/src/main/res'
for sub in ('layout', 'xml', 'drawable'):
    os.makedirs(os.path.join(res, sub), exist_ok=True)
    for f in glob.glob(os.path.join(here, 'res', sub, '*.xml')):
        shutil.copy(f, os.path.join(res, sub))
act = glob.glob('android/app/src/main/**/MainActivity.*', recursive=True)
assert act, 'MainActivity не найдена'
shutil.copy(os.path.join(here, 'MoneyWidgetProvider.kt'), os.path.dirname(act[0]))
m = 'android/app/src/main/AndroidManifest.xml'
s = open(m, encoding='utf-8').read()
if 'MoneyWidgetProvider' not in s:
    launch = ('<intent-filter>\n                <action android:name="es.antonborri.home_widget.action.LAUNCH" />\n'
              '            </intent-filter>\n        </activity>')
    s = s.replace('</activity>', launch, 1)
    recv = ('    <receiver android:name=".MoneyWidgetProvider" android:exported="true" android:label="Мои деньги">\n'
            '            <intent-filter>\n                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />\n'
            '            </intent-filter>\n'
            '            <meta-data android:name="android.appwidget.provider" android:resource="@xml/money_widget_info" />\n'
            '        </receiver>\n    </application>')
    s = s.replace('</application>', recv, 1)
    open(m, 'w', encoding='utf-8').write(s)
print('widget: ok')
