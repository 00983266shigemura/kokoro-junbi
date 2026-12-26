# -*- coding: utf-8 -*-
"""こころの じゅんび ── index.html と offline.appcache を組み立てる唯一の道具。

src/template.html の <!--APP_JS--> に src/app.js、<!--UI_JS--> に src/ui.js、
<!--IMG_JS--> に src/img/*.jpg（挿絵＝元資料から切り出したもの）を data: で埋め込み、index.html に書く。
絵を index.html の中へ入れるのは、通信が無くても1ファイルで開け、公開の照合も index.html の md5 1つで済むため。
あわせて version.txt と app.js の APP_VERSION が一致するかを見て、
offline.appcache（端末にしまうファイルの一覧）を md5 入りで書き直す
（中身が変わるたびに一覧も変わる＝古い版が端末に残り続けない）。

使い方＝ python3 tools/build_app.py        終了コード 0=できた / 1=できなかった
"""
import base64
import hashlib
import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
IMG_DIR = os.path.join(ROOT, 'src', 'img')


def read(p):
    return io.open(p, encoding='utf-8').read()


def md5(p):
    return hashlib.md5(open(p, 'rb').read()).hexdigest()


def img_js():
    names = sorted(n for n in os.listdir(IMG_DIR) if n.endswith('.jpg'))
    if not names:
        sys.exit('✕ src/img に絵がありません')
    parts = []
    for n in names:
        key = n[:-4]
        if not re.match(r'^[a-z0-9]+$', key):
            sys.exit('✕ 絵の名前は英小文字と数字だけ: ' + n)
        b = open(os.path.join(IMG_DIR, n), 'rb').read()
        if b[:3] != b'\xff\xd8\xff':
            sys.exit('✕ JPEG でない: ' + n)
        parts.append("'%s': 'data:image/jpeg;base64,%s'" % (key, base64.b64encode(b).decode('ascii')))
    return 'window.KJ_IMG = {\n' + ',\n'.join(parts) + '\n};', len(names)


def main():
    app = read(os.path.join(ROOT, 'src', 'app.js'))
    ui = read(os.path.join(ROOT, 'src', 'ui.js'))
    tpl = read(os.path.join(ROOT, 'src', 'template.html'))
    m = re.search(r'^\s*KJ\.APP_VERSION = (\d+);', app, re.M)
    if not m:
        sys.exit('✕ src/app.js に APP_VERSION の行がありません')
    ver = int(m.group(1))
    vp = os.path.join(ROOT, 'version.txt')
    if not os.path.exists(vp):
        sys.exit('✕ version.txt がありません')
    raw = read(vp).strip()
    if not re.match(r'^\d+$', raw) or int(raw) != ver:
        sys.exit('✕ version.txt（%s）と APP_VERSION（%d）が一致しません' % (raw, ver))
    if '</script' in app or '</script' in ui:
        sys.exit('✕ JS の中に </script が含まれています（埋め込むと壊れる）')
    for mark in ('<!--APP_JS-->', '<!--UI_JS-->', '<!--IMG_JS-->'):
        if tpl.count(mark) != 1:
            sys.exit('✕ template.html の埋め込み印 %s が1つではありません' % mark)
    # 共通の 見た目（KIDUI・v5）＝正本 vault 30_generated/governance/cc_harness/kid_app/ui_kit/ を そのまま 写した もの（md5 の 照合は check_all）
    kcss = read(os.path.join(ROOT, 'src', 'kidui.css'))
    kjs = read(os.path.join(ROOT, 'src', 'kidui.js')) + read(os.path.join(ROOT, 'src', 'again.js'))   # again.js＝まちがえたとき の 共通部品（12/26）
    if tpl.count('/*KIDUI_CSS*/') != 1 or tpl.count('<!--KIDUI_JS-->') != 1:
        sys.exit('✕ template.html の KIDUI の 埋め込み印が1つずつではありません')
    if '</style' in kcss or '</script' in kjs:
        sys.exit('✕ KIDUI の中に </style か </script が含まれています（埋め込むと壊れる）')
    if tpl.find('<!--KIDUI_JS-->') > tpl.find('<!--UI_JS-->'):
        sys.exit('✕ kidui.js は ui.js より前に置く')
    tpl = tpl.replace('/*KIDUI_CSS*/', kcss.rstrip('\n')).replace('<!--KIDUI_JS-->', kjs.rstrip('\n'))
    # こえ（KVOICE・v6）＝正本 vault kid_app/voice_kit/kvoice.js の 写し（md5 の 照合は check_all）と、make_voice.py が 作る 表 src/voice_map.js
    kv = read(os.path.join(ROOT, 'src', 'kvoice.js'))
    vmp = os.path.join(ROOT, 'src', 'voice_map.js')
    if not os.path.exists(vmp):
        sys.exit('✕ src/voice_map.js が ありません（python3 <vault>/30_generated/governance/cc_harness/kid_app/voice_kit/make_voice.py <アプリ> で 作る）')
    vm = read(vmp)
    if tpl.count('<!--KVOICE_JS-->') != 1 or tpl.count('<!--VOICE_MAP_JS-->') != 1:
        sys.exit('✕ template.html の こえの 埋め込み印が 1つずつでは ありません')
    if '</script' in kv or '</script' in vm:
        sys.exit('✕ こえの JS の 中に </script が 含まれています')
    if tpl.find('<!--KVOICE_JS-->') > tpl.find('<!--APP_JS-->') or tpl.find('<!--VOICE_MAP_JS-->') > tpl.find('<!--APP_JS-->'):
        sys.exit('✕ kvoice.js と voice_map.js は app.js より 前に 置く（app.js が 読みこみ時に KV.attach する）')
    vfiles = sorted(set(re.findall(r'"(a/v_[0-9a-f]{10}\.m4a)"', vm)))
    vmiss = [f for f in vfiles if not os.path.exists(os.path.join(ROOT, f))]
    if not vfiles or vmiss:
        sys.exit('✕ こえの ファイルが ありません（%d 本中 %d 本 なし・例 %s）' % (len(vfiles), len(vmiss), vmiss[:3]))
    tpl = tpl.replace('<!--KVOICE_JS-->', kv.rstrip('\n')).replace('<!--VOICE_MAP_JS-->', vm.rstrip('\n'))
    imgs, nimg = img_js()
    html = tpl.replace('<!--IMG_JS-->', imgs).replace('<!--APP_JS-->', app.rstrip('\n')).replace('<!--UI_JS-->', ui.rstrip('\n'))
    out = os.path.join(ROOT, 'index.html')
    with io.open(out, 'w', encoding='utf-8', newline='\n') as fp:
        fp.write(html)
    icon = os.path.join(ROOT, 'icon.png')
    if not os.path.exists(icon):
        sys.exit('✕ icon.png がありません（python3 tools/make_icon.py で作る）')
    manifest = (
        'CACHE MANIFEST\n'
        '# こころの じゅんび v%d\n'
        '# index.html md5 %s\n'
        '# icon.png md5 %s\n'
        '# voice %d files md5 %s\n'
        '\nCACHE:\n./\nindex.html\nicon.png\n%s\n\nNETWORK:\n*\n'
    ) % (ver, md5(out), md5(icon),
         len(vfiles), hashlib.md5(''.join(md5(os.path.join(ROOT, f)) for f in vfiles).encode('utf-8')).hexdigest(),
         '\n'.join(vfiles))
    with io.open(os.path.join(ROOT, 'offline.appcache'), 'w', encoding='utf-8', newline='\n') as fp:
        fp.write(manifest)
    print('できました ＝ index.html（%d バイト・v%d・絵 %d 枚・md5 %s）・offline.appcache' % (os.path.getsize(out), ver, nimg, md5(out)))


if __name__ == '__main__':
    main()
