#!/usr/bin/env python3
"""iPad Pro 13インチ（M4）/ iPhone 16 Pro / iPhone SE の画面サイズ（WebKit）で動作確認する。

使い方（リポジトリのルートで）:
    python3 .claude/scripts/with_server.py \
        --server "python3 -m http.server 8000 --bind 127.0.0.1" --port 8000 \
        -- python3 .claude/scripts/check.py

スクリーンショットは引数で出力先を指定（既定: /tmp/gallery-check）。
確認内容: 写真の追加 → 一覧（はみ出し無し）→ タップで全画面 → 左右スワイプ →
情報パネル → メモ → 閉じる → タグ追加 → 再読み込み後のメモ →
⋯メニュー → 英語に切替（タグ名以外に日本語が残っていないか）→ 再読み込みで設定が残るか → 日本語に戻す。コンソールエラーがあれば失敗。
"""
import base64, io, json, os, sys, tempfile, zipfile
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

URL = os.environ.get('GALLERY_URL', 'http://127.0.0.1:8000/')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/gallery-check'
# iPad Pro 13インチ（M4）は Playwright に定義が無いので自前で定義する。
# 画面 2064×2752 px ÷ 2 = 1032×1376（CSS px）。ホーム画面に追加した PWA の全画面サイズ。
IPAD_UA = ('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 '
           '(KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
IPAD_13 = {'user_agent': IPAD_UA, 'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True}
CUSTOM = {
    'iPad Pro 13 (M4) landscape': {**IPAD_13, 'viewport': {'width': 1376, 'height': 1032}},
    'iPad Pro 13 (M4)': {**IPAD_13, 'viewport': {'width': 1032, 'height': 1376}},
}
DEVICES = ['iPad Pro 13 (M4) landscape', 'iPad Pro 13 (M4)', 'iPhone 16 Pro', 'iPhone 16 Pro landscape', 'iPhone SE']
os.makedirs(OUT, exist_ok=True)


def sample_images(n=6):
    files = []
    colors = [(200, 60, 50), (40, 120, 200), (230, 190, 40), (60, 160, 90), (150, 80, 180), (240, 240, 230)]
    for i in range(n):
        w, h = (1600, 1200) if i % 2 == 0 else (1000, 1500)
        im = Image.new('RGB', (w, h), colors[i % len(colors)])
        d = ImageDraw.Draw(im)
        d.rectangle([w // 4, h // 4, w * 3 // 4, h * 3 // 4], outline=(0, 0, 0), width=20)
        buf = io.BytesIO(); im.save(buf, 'JPEG', quality=80)
        files.append({'name': f'test{i + 1}.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()})
    return files


# WebKit には CDP が無いので、スワイプの Touch Events は JS で合成して送る
SWIPE_JS = """([x0, y0, x1, y1]) => {
  const el = document.elementFromPoint(x0, y0);
  // WebKit では new Touch() が使えないため、座標を持たせた Event で代用する
  const fire = (type, x, y) => {
    const t = { identifier: 1, target: el, clientX: x, clientY: y, pageX: x, pageY: y };
    const ev = new Event(type, { bubbles: true, cancelable: true });
    const list = type === 'touchend' ? [] : [t];
    Object.defineProperty(ev, 'touches', { value: list });
    Object.defineProperty(ev, 'targetTouches', { value: list });
    Object.defineProperty(ev, 'changedTouches', { value: [t] });
    el.dispatchEvent(ev);
  };
  return new Promise((res) => {
    fire('touchstart', x0, y0);
    let i = 0; const steps = 8;
    const tick = () => {
      i++; const x = x0 + (x1 - x0) * i / steps, y = y0 + (y1 - y0) * i / steps;
      fire(i < steps ? 'touchmove' : 'touchend', x, y);
      if (i < steps) setTimeout(tick, 16); else res();
    };
    setTimeout(tick, 16);
  });
}"""


# 見えている文字のうち、タグ名・メモ以外に日本語が残っていないか（タグは翻訳しない）
JA_LEFT_JS = """() => {
  const ja = /[\\u3040-\\u30ff\\u4e00-\\u9fff]/;
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (!ja.test(n.textContent) || !el || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
    if (el.closest('.tag[data-tag], .vtag.on, .tagopt, #memo, .nomatch, #langBtn, #langBtn2')) continue;
    out.push(n.textContent.trim().slice(0, 30));
  }
  return out;
}"""


def switch_lang(page):
    """言語を切り替える（iPad はヘッダーのボタン、iPhone は ⋯ メニューから）"""
    if page.is_visible('#langBtn2'):
        page.click('#langBtn2')
    else:
        page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
        page.click('#langBtn')


def new_ctx(p, name):
    dev = CUSTOM.get(name) or {k: v for k, v in p.devices[name].items() if k != 'default_browser_type'}
    # 通常のコンテキストはプライベートブラウズ扱いで、IndexedDB に Blob を保存できない。
    # 端末の言語は日本語（ユーザーの iPad と同じ）。それでも初期表示は英語になることを確認する
    ctx = p.webkit.launch_persistent_context(tempfile.mkdtemp(), **dev, locale='ja-JP', service_workers='block')
    return ctx, (ctx.pages[0] if ctx.pages else ctx.new_page())


def backup_roundtrip(p, files):
    """バックアップ: 書き出し → ZIP の中身を確認 → 新しい端末で読み込み → もう一度読み込んで重複しない"""
    problems = []
    name = 'iPad Pro 13 (M4) landscape'
    ctx, page = new_ctx(p, name)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#fileInput', files[:3])
    page.wait_for_function("document.querySelectorAll('.cell').length >= 3", timeout=30000)
    page.wait_for_timeout(800)
    page.locator('.cell').first.tap(); page.wait_for_selector('#viewer:not([hidden])')
    page.click('#infoBtn'); page.wait_for_selector('#memo')
    memo = 'Lightroom: Exposure +0.3\n改行もある'
    page.fill('#memo', memo); page.wait_for_timeout(900)
    page.click('#infoBtn'); page.wait_for_timeout(300)  # 情報パネルを閉じてからタグ
    page.click('#vtagAdd'); page.wait_for_timeout(200)
    page.once('dialog', lambda d: d.accept('鳥'))
    page.click('#vtagMenu .tagact[data-act="new"]'); page.wait_for_timeout(400)
    page.click('#closeBtn'); page.wait_for_timeout(400)

    page.screenshot(path=f'{OUT}/backup-0-header.png')
    page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
    page.click('#exportBtn')
    page.wait_for_selector('#toastActs:not([hidden])', timeout=30000)
    page.screenshot(path=f'{OUT}/backup-1-ready.png')
    with page.expect_download() as dl:
        page.click('#toastOk')
    if not dl.value.suggested_filename.endswith('.gallerybackup'):
        problems.append(f'拡張子が .gallerybackup でない: {dl.value.suggested_filename}')
    zpath = os.path.join(OUT, 'backup.gallerybackup')
    dl.value.save_as(zpath)
    page.wait_for_timeout(300)
    ctx.close()

    with zipfile.ZipFile(zpath) as z:
        if z.testzip() is not None: problems.append('バックアップ ZIP が壊れている')
        man = json.loads(z.read('manifest.json'))
        if len(man['photos']) != 3: problems.append(f"写真の数が違う: {len(man['photos'])}")
        withmemo = [x for x in man['photos'] if x.get('memo') == memo]
        if not withmemo or withmemo[0].get('tags') != ['鳥']: problems.append('メモ・タグが書き出されていない')
        for x in man['photos']:
            if x['file'] not in z.namelist() or x.get('thumb') not in z.namelist(): problems.append(f"中身が足りない: {x['file']}")
        names = sorted(n for n in z.namelist() if n.startswith('photos/'))
        if [z.read(n) for n in names] != [f['buffer'] for f in files[:3]] and \
           sorted(z.read(n) for n in names) != sorted(f['buffer'] for f in files[:3]):
            problems.append('書き出した写真が元の写真と一致しない')

    # 新しい端末（空の状態）で、空の画面のリンクから読み込む
    ctx, page = new_ctx(p, name)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.screenshot(path=f'{OUT}/backup-2-empty.png')
    page.set_input_files('#empty .backupInput', zpath)
    page.wait_for_function("document.querySelectorAll('.cell').length >= 3", timeout=30000)
    page.wait_for_timeout(600)
    page.screenshot(path=f'{OUT}/backup-3-restored.png')
    got = page.evaluate("""async () => {
      const d = await new Promise(r => { const q = indexedDB.open('gallery'); q.onsuccess = () => r(q.result); });
      const all = await new Promise(r => { const q = d.transaction('meta').objectStore('meta').getAll(); q.onsuccess = () => r(q.result); });
      return { n: all.length, memo: all.map(m => m.memo || ''), tags: all.map(m => m.tags || []), tagList: JSON.parse(localStorage.getItem('tagList') || '[]') };
    }""")
    if got['n'] != 3: problems.append(f"読み込んだ写真の数が違う: {got['n']}")
    if memo not in got['memo']: problems.append('読み込み後にメモが無い')
    if ['鳥'] not in got['tags'] or got['tagList'] != ['鳥']: problems.append('読み込み後にタグが無い')
    if not page.is_visible('#tagcloud'): problems.append('読み込み後にタグクラウドが出ない')

    # 再読み込みしても写真が表示できる（Safari は選んだファイルの一部を保存するとファイル全体を保存してしまう。
    # 以前これで、読み込んだ写真が真っ黒になった）
    page.reload(); page.wait_for_load_state('networkidle'); page.wait_for_timeout(1200)
    dec = page.evaluate("""async () => {
      const d = await new Promise(r => { const q = indexedDB.open('gallery'); q.onsuccess = () => r(q.result); });
      let ok = 0, n = 0;
      for (const st of ['photos', 'thumbs']) {
        const all = await new Promise(r => { const q = d.transaction(st).objectStore(st).getAll(); q.onsuccess = () => r(q.result); });
        for (const x of all) {
          n++;
          const real = (await x.blob.arrayBuffer()).byteLength;
          try { const u = URL.createObjectURL(x.blob); const im = new Image(); im.src = u; await im.decode(); URL.revokeObjectURL(u); if (real === x.blob.size) ok++; } catch {}
        }
      }
      return [ok, n];
    }""")
    if dec[0] != dec[1]: problems.append(f'読み込んだ写真が表示できない（{dec[1] - dec[0]}/{dec[1]}）')

    # 同じバックアップをもう一度（メニューから）→ 増えない
    page.set_input_files('#moreMenu .backupInput', zpath)
    page.wait_for_timeout(2500)
    if page.locator('.cell').count() != 3: problems.append('もう一度読み込むと写真が重複した')
    page.screenshot(path=f'{OUT}/backup-4-again.png')

    # ZIP64 で書き出しても読める（4GB 超の場合の形式）
    b64 = page.evaluate("""async () => {
      const r = await window.__galleryBackup.exportBackup(true);
      const m = await window.__galleryBackup.readZip(r.zip);
      const ok = m.has('manifest.json') && [...m.keys()].filter(k => k.startsWith('photos/')).length === 3;
      const buf = new Uint8Array(await r.zip.arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return ok ? btoa(s) : '';
    }""")
    if not b64: problems.append('ZIP64 で書き出したものを読めない')
    else:
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(b64))) as z:
            if z.testzip() is not None or len(z.namelist()) != 7: problems.append('ZIP64 の ZIP が壊れている')
    ctx.close()

    # 「ファイル」アプリで展開 → フォルダを「圧縮」し直した ZIP（1 段深いフォルダ・deflate・__MACOSX 付き）
    zdef = os.path.join(OUT, 'gallery-backup-2026-12-03.zip')
    with zipfile.ZipFile(zpath) as zi, zipfile.ZipFile(zdef, 'w', zipfile.ZIP_DEFLATED) as zo:
        zo.writestr('__MACOSX/gallery-backup-2026-12-03/._manifest.json', b'junk')
        zo.writestr('gallery-backup-2026-12-03/', b'')
        for n in zi.namelist(): zo.writestr('gallery-backup-2026-12-03/' + n, zi.read(n))
    bad = os.path.join(OUT, 'not-backup.zip')
    with open(bad, 'wb') as f: f.write(files[0]['buffer'])
    ctx, page = new_ctx(p, name)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#empty .backupInput', bad); page.wait_for_timeout(800)
    if 'NightFrame' not in (page.text_content('#toastText') or '') or page.locator('.cell').count(): problems.append('バックアップでないファイルの案内が出ない')
    page.set_input_files('#empty .backupInput', zdef)
    try:
        page.wait_for_function("document.querySelectorAll('.cell').length >= 3", timeout=30000)
    except Exception:
        problems.append('展開→圧縮し直した ZIP を読み込めない')
    ctx.close()
    problems += [f'コンソールエラー: {e}' for e in errors]
    return problems


def diff_backup(p, files):
    """Differential backup: after a full backup, "Export new photos only" holds just the new photos plus the tags/notes
    of the others; restoring full + new rebuilds everything, in either order, without duplicates"""
    problems = []
    name = 'iPad Pro 13 (M4) landscape'
    ctx, page = new_ctx(p, name)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#fileInput', files[:3])
    page.wait_for_function("document.querySelectorAll('.cell').length >= 3", timeout=30000)
    page.wait_for_timeout(800)
    page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
    if page.is_enabled('#exportNewBtn'): problems.append('"Export new photos only" is enabled before any backup')

    def export(btn, path):
        page.click('#moreBtn') if page.is_hidden('#moreMenu') else None
        page.click(btn)
        page.wait_for_selector('#toastActs:not([hidden])', timeout=30000)
        txt = page.text_content('#toastText') or ''
        with page.expect_download() as dl:
            page.click('#toastOk')
        dl.value.save_as(path)
        page.wait_for_timeout(300)
        return dl.value.suggested_filename, txt

    full = os.path.join(OUT, 'diff-full.gallerybackup')
    export('#exportBtn', full)
    page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
    if page.is_enabled('#exportNewBtn'): problems.append('"Export new photos only" is enabled with no new photos')
    page.click('#moreBtn'); page.wait_for_timeout(200)

    # tag an old photo after the full backup, then add two new photos
    page.locator('.cell').first.tap(); page.wait_for_selector('#viewer:not([hidden])')
    page.click('#vtagAdd'); page.wait_for_timeout(200)
    page.once('dialog', lambda d: d.accept('花'))
    page.click('#vtagMenu .tagact[data-act="new"]'); page.wait_for_timeout(400)
    page.click('#closeBtn'); page.wait_for_timeout(400)
    page.set_input_files('#fileInput', files[3:5])
    page.wait_for_function("document.querySelectorAll('.cell').length >= 5", timeout=30000)
    page.wait_for_timeout(800)
    page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
    label = page.text_content('#exportNewBtn') or ''
    if not page.is_enabled('#exportNewBtn') or '(2)' not in label: problems.append(f'"Export new photos only" label/state wrong: {label!r}')
    page.screenshot(path=f'{OUT}/diff-0-menu.png')
    new = os.path.join(OUT, 'diff-new.gallerybackup')
    fname, txt = export('#exportNewBtn', new)
    page.screenshot(path=f'{OUT}/diff-1-saved.png')
    if not fname.endswith('-new.gallerybackup'): problems.append(f'differential file name: {fname}')
    if '2 photos' not in txt: problems.append(f'ready message: {txt!r}')
    page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
    if page.is_enabled('#exportNewBtn'): problems.append('"Export new photos only" still enabled right after saving it')
    ctx.close()

    with zipfile.ZipFile(new) as z:
        man = json.loads(z.read('manifest.json'))
        photos = [n for n in z.namelist() if n.startswith('photos/')]
        if len(photos) != 2: problems.append(f'differential holds {len(photos)} photos (expected 2)')
        if man.get('partial') is not True or man.get('format') != 1: problems.append('manifest partial/format wrong')
        metaonly = [x for x in man['photos'] if 'file' not in x]
        if [x.get('tags') for x in metaonly] != [['花']]: problems.append(f'tags of old photos not carried: {metaonly}')
    if os.path.getsize(new) >= os.path.getsize(full): problems.append('differential is not smaller than the full backup')

    count = """async () => {
      const d = await new Promise(r => { const q = indexedDB.open('gallery'); q.onsuccess = () => r(q.result); });
      const all = await new Promise(r => { const q = d.transaction('meta').objectStore('meta').getAll(); q.onsuccess = () => r(q.result); });
      return [all.length, all.filter(m => (m.tags || []).includes('花')).length];
    }"""
    for order in [(full, new), (new, full)]:
        ctx, page = new_ctx(p, name)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL); page.wait_for_load_state('networkidle')
        page.set_input_files('#empty .backupInput', order[0])
        page.wait_for_function("document.querySelectorAll('.cell').length >= 2", timeout=30000)
        page.wait_for_timeout(1500)
        first = page.text_content('#toastText') or ''
        if "couldn't" in first: problems.append(f'restoring {os.path.basename(order[0])} first: {first!r}')
        page.set_input_files('#moreMenu .backupInput', order[1])
        page.wait_for_timeout(3000)
        page.set_input_files('#moreMenu .backupInput', new)  # again: no duplicates
        page.wait_for_timeout(2500)
        got = page.evaluate(count)
        if got != [5, 1]: problems.append(f'restore {[os.path.basename(x) for x in order]}: photos/tagged = {got} (expected [5, 1])')
        if order[0] == full: page.screenshot(path=f'{OUT}/diff-2-restored.png')
        ctx.close()
    problems += [f'Console errors: {e}' for e in errors]
    return problems


def ledger_devices(p, files):
    """Backup baseline across two devices: photos imported from another device's backup count as backed up,
    so each device's "Export new photos only" holds only its own new photos; the baseline panel shows the counts
    and "Show" narrows the grid to the photos not in the baseline"""
    problems = []
    errors = []

    def export(page, btn, path):
        if page.is_hidden('#moreMenu'): page.click('#moreBtn')
        page.click(btn)
        page.wait_for_selector('#toastActs:not([hidden])', timeout=30000)
        with page.expect_download() as dl:
            page.click('#toastOk')
        dl.value.save_as(path)
        page.wait_for_timeout(300)

    def new_label(page):
        page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
        label = page.text_content('#exportNewBtn') or ''
        on = page.is_enabled('#exportNewBtn')
        page.click('#moreBtn'); page.wait_for_timeout(200)
        return on, label

    def add(page, fs, n):
        page.set_input_files('#fileInput', fs)
        page.wait_for_function(f"document.querySelectorAll('.cell').length >= {n}", timeout=30000)
        page.wait_for_timeout(800)

    def restore(page, path, wait=3000):
        page.set_input_files('#moreMenu .backupInput', path); page.wait_for_timeout(wait)

    # iPad: 3 photos, full backup
    pad, pg = new_ctx(p, 'iPad Pro 13 (M4) landscape')
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.wait_for_load_state('networkidle')
    add(pg, files[:3], 3)
    full = os.path.join(OUT, 'ledger-ipad-full.gallerybackup')
    export(pg, '#exportBtn', full)

    # iPhone: imports the iPad backup, adds 2 of its own, exports only the new ones
    phone, ph = new_ctx(p, 'iPhone 16 Pro')
    ph.on('pageerror', lambda e: errors.append(str(e)))
    ph.goto(URL); ph.wait_for_load_state('networkidle')
    ph.set_input_files('#empty .backupInput', full)
    ph.wait_for_function("document.querySelectorAll('.cell').length >= 3", timeout=30000); ph.wait_for_timeout(1500)
    on, label = new_label(ph)
    if on: problems.append(f'iPhone: new-only enabled right after importing the iPad backup: {label!r}')
    add(ph, files[3:5], 5)
    on, label = new_label(ph)
    if not on or '(2)' not in label: problems.append(f'iPhone: new-only should be 2: {label!r}')
    # panel + filter
    ph.click('#moreBtn'); ph.click('#ledgerBtn'); ph.wait_for_selector('#ledgerBox:not([hidden])')
    ph.screenshot(path=f'{OUT}/ledger-0-iphone-panel.png')
    if (ph.text_content('#ledgerNewN'), ph.text_content('#ledgerMissN')) != ('2', '0'):
        problems.append(f"iPhone panel counts: {ph.text_content('#ledgerNewN')}, {ph.text_content('#ledgerMissN')}")
    if ph.evaluate("document.documentElement.scrollWidth > innerWidth"): problems.append('iPhone: panel overflows')
    ph.click('#ledgerShow'); ph.wait_for_timeout(500)
    if ph.locator('.cell').count() != 2: problems.append(f"Show: grid has {ph.locator('.cell').count()} photos (expected 2)")
    if not ph.locator('#tagcloud .tag.on[data-act="newOnly"]').count(): problems.append('Show: no chip to clear the filter')
    ph.screenshot(path=f'{OUT}/ledger-1-iphone-filtered.png')
    new = os.path.join(OUT, 'ledger-iphone-new.gallerybackup')
    export(ph, '#exportNewBtn', new)
    ph.wait_for_timeout(500)
    if ph.locator('.cell').count() != 0: problems.append('after saving, the "not in baseline" view should be empty')
    ph.click('#tagcloud .tag[data-act="newOnly"]'); ph.wait_for_timeout(500)
    if ph.locator('.cell').count() < 3: problems.append('clearing the filter did not bring the photos back')
    with zipfile.ZipFile(new) as z:
        man = json.loads(z.read('manifest.json'))
        if len([n for n in z.namelist() if n.startswith('photos/')]) != 2: problems.append('iPhone new-only does not hold 2 photos')
        if len(man.get('baseline') or []) != 5: problems.append(f"iPhone baseline in manifest: {len(man.get('baseline') or [])} (expected 5)")
    phone.close()

    # iPad: imports the iPhone diff, then adds 1 photo -> new-only is 1 (not 3)
    restore(pg, new)
    on, label = new_label(pg)
    if on: problems.append(f'iPad: new-only enabled right after importing the iPhone diff: {label!r}')
    add(pg, files[5:6], 6)
    on, label = new_label(pg)
    if not on or '(1)' not in label: problems.append(f'iPad: new-only should be 1: {label!r}')
    pg.click('#moreBtn'); pg.click('#ledgerBtn'); pg.wait_for_selector('#ledgerBox:not([hidden])')
    pg.screenshot(path=f'{OUT}/ledger-2-ipad-panel.png')
    if (pg.text_content('#ledgerNewN'), pg.text_content('#ledgerMissN')) != ('1', '0'):
        problems.append(f"iPad panel counts: {pg.text_content('#ledgerNewN')}, {pg.text_content('#ledgerMissN')}")
    hist = pg.locator('#ledgerHist li').all_text_contents()
    if len(hist) != 2 or any('Keep' not in h for h in hist): problems.append(f'iPad history (expected 2, both Keep): {hist}')
    if not any('iPhone' in h and 'New' in h for h in hist): problems.append(f'iPad history lacks the iPhone diff: {hist}')
    # a new full backup makes the older files deletable
    pg.click('#ledgerClose'); pg.wait_for_timeout(200)
    export(pg, '#exportBtn', os.path.join(OUT, 'ledger-ipad-full2.gallerybackup'))
    pg.click('#moreBtn'); pg.click('#ledgerBtn'); pg.wait_for_selector('#ledgerBox:not([hidden])')
    badges = pg.locator('#ledgerHist .lbadge').all_text_contents()
    if badges != ['Keep', 'Can delete', 'Can delete']: problems.append(f'history after a 2nd full backup: {badges}')
    pg.screenshot(path=f'{OUT}/ledger-3-ipad-history.png')
    pad.close()

    # a third device that imports only the iPhone diff: the 3 iPad photos are listed as not on this device
    ctx, page = new_ctx(p, 'iPhone 16 Pro')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#empty .backupInput', new)
    page.wait_for_function("document.querySelectorAll('.cell').length >= 2", timeout=30000); page.wait_for_timeout(1500)
    page.click('#moreBtn'); page.click('#ledgerBtn'); page.wait_for_selector('#ledgerBox:not([hidden])')
    if page.text_content('#ledgerMissN') != '3': problems.append(f"3rd device: not on this device = {page.text_content('#ledgerMissN')} (expected 3)")
    page.click('#ledgerMissShow'); page.wait_for_timeout(200)
    rows = page.locator('#ledgerMissList li').all_text_contents()
    if len(rows) != 3 or not all('ledger-ipad-full' not in r and 'gallery-backup-' in r for r in rows): problems.append(f'3rd device missing list: {rows}')
    if page.evaluate("document.documentElement.scrollWidth > innerWidth"): problems.append('3rd device: panel overflows')
    page.screenshot(path=f'{OUT}/ledger-4-missing-list.png')
    ctx.close()

    # older version: lastBackup { id } becomes the baseline
    ctx, page = new_ctx(p, 'iPad Pro 13 (M4) landscape')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    add(page, files[:3], 3)
    page.evaluate("localStorage.removeItem('baseline'); localStorage.setItem('lastBackup', JSON.stringify({ id: 2, at: Date.now() }))")
    page.reload(); page.wait_for_load_state('networkidle'); page.wait_for_timeout(1000)
    on, label = new_label(page)
    if not on or '(1)' not in label: problems.append(f'migration from lastBackup: {label!r}')
    ctx.close()
    problems += [f'Console errors: {e}' for e in errors]
    return problems


def list_filters(p, files):
    """Filter conditions: tags combine (match all / match any), "No tags" and "With notes" chips, "All" clears;
    sort cycles Oldest -> Newest -> Added (newest imported first)"""
    problems = []
    ctx, page = new_ctx(p, 'iPhone 16 Pro')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#fileInput', files[:4])
    page.wait_for_function("document.querySelectorAll('.cell').length >= 4", timeout=30000)
    page.wait_for_timeout(800)
    # tags: photo 1 = 花, 2 = 花 + 鳥, 3 = 鳥, 4 = none with a note
    page.evaluate("""async () => {
      const d = await new Promise(r => { const q = indexedDB.open('gallery'); q.onsuccess = () => r(q.result); });
      const all = await new Promise(r => { const q = d.transaction('meta').objectStore('meta').getAll(); q.onsuccess = () => r(q.result); });
      all.sort((a, b) => a.id - b.id);
      const set = [['花'], ['花', '鳥'], ['鳥'], []];
      const t = d.transaction('meta', 'readwrite');
      all.forEach((m, i) => { m.tags = set[i]; if (i === 3) m.memo = 'note'; t.objectStore('meta').put(m); });
      await new Promise(r => { t.oncomplete = r; });
      localStorage.setItem('tagList', JSON.stringify(['花', '鳥']));
    }""")
    page.reload(); page.wait_for_load_state('networkidle'); page.wait_for_timeout(1200)
    n = lambda: page.locator('#grid .cell').count()
    page.click('#tagcloud .tag[data-tag="花"]'); page.wait_for_timeout(300)
    if n() != 2: problems.append(f'#花: {n()} (expected 2)')
    page.click('#tagcloud .tag[data-tag="鳥"]'); page.wait_for_timeout(300)
    if n() != 1: problems.append(f'#花 + #鳥 (all): {n()} (expected 1)')
    page.click('#tagcloud [data-act="anyAll"]'); page.wait_for_timeout(300)
    if n() != 3: problems.append(f'#花 / #鳥 (any): {n()} (expected 3)')
    page.screenshot(path=f'{OUT}/filter-0-any.png')
    page.click('#tagcloud [data-act="untagged"]'); page.wait_for_timeout(300)
    if n() != 1 or page.locator('#tagcloud .tag.on[data-tag]').count(): problems.append(f'No tags: {n()} (expected 1, tags cleared)')
    page.click('#tagcloud [data-act="memo"]'); page.wait_for_timeout(300)
    if n() != 1: problems.append(f'No tags + With notes: {n()} (expected 1)')
    page.click('#tagcloud [data-act="untagged"]'); page.click('#tagcloud .tag[data-tag="花"]'); page.wait_for_timeout(300)
    if n() != 0 or not page.locator('#grid .nomatch').count(): problems.append(f'#花 + With notes: {n()} (expected 0 and a message)')
    page.click('#tagcloud [data-act="all"]'); page.wait_for_timeout(300)
    if n() != 4 or page.locator('#tagcloud .tag.on').count() != 1: problems.append('All does not clear the conditions')
    if page.evaluate("document.documentElement.scrollWidth > innerWidth"): problems.append('tag cloud overflows')
    # sort: Oldest -> Newest -> Added
    seen = []
    for _ in range(3):
        page.click('#sortBtn'); page.wait_for_timeout(300)
        seen.append(page.evaluate("localStorage.getItem('order')"))
    if sorted(seen) != ['added', 'asc', 'desc']: problems.append(f'sort cycle: {seen}')
    while page.evaluate("localStorage.getItem('order')") != 'added':
        page.click('#sortBtn'); page.wait_for_timeout(300)
    if (page.text_content('#sortBtn') or '').strip() != 'Added': problems.append(f"sort label: {page.text_content('#sortBtn')!r}")
    page.screenshot(path=f'{OUT}/filter-1-added.png')
    ctx.close()
    problems += [f'Console errors: {e}' for e in errors]
    return problems


def rooms(p, files):
    """Rooms: hang selected photos in a new room, open it from the ⋯ menu, reorder by tapping, take one down,
    carry the room through a backup, rename and delete it; the select-mode header fits on iPhone SE"""
    problems = []
    errors = []
    ctx, page = new_ctx(p, 'iPad Pro 13 (M4) landscape')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#fileInput', files[:4])
    page.wait_for_function("document.querySelectorAll('.cell').length >= 4", timeout=30000)
    page.wait_for_timeout(800)
    cid = lambda: page.evaluate("[...document.querySelectorAll('#grid .cell')].map(c => +c.dataset.id)")
    grid_ids = cid()
    page.click('#selectBtn')
    for i in range(3): page.locator('#grid .cell').nth(i).click()
    page.click('#roomSelBtn'); page.wait_for_selector('#roomMenu:not([hidden])')
    page.once('dialog', lambda d: d.accept('春'))
    page.click('#roomMenu .roomnew'); page.wait_for_timeout(400)
    if '春' not in (page.text_content('#toastText') or ''): problems.append(f"hang toast: {page.text_content('#toastText')!r}")
    page.click('#moreBtn'); page.click('#roomsBtn'); page.wait_for_selector('#roomBox:not([hidden])')
    page.screenshot(path=f'{OUT}/room-0-list.png')
    rows = page.locator('#roomList .roomopt').all_text_contents()
    if len(rows) != 1 or '春' not in rows[0] or '3' not in rows[0]: problems.append(f'room list: {rows}')
    page.click('#roomList .roomopt'); page.wait_for_timeout(400)
    inroom = cid()
    if inroom != grid_ids[:3]: problems.append(f'room shows {inroom} (expected {grid_ids[:3]})')
    if not page.is_visible('#roombar') or page.is_visible('#tagcloud') or page.is_visible('#sortBtn'): problems.append('room view: bar / tag cloud / sort button state wrong')
    # reorder: tap the 3rd then the 1st
    page.click('[data-room-act="order"]'); page.wait_for_timeout(200)
    page.locator('#grid .cell').nth(2).click(); page.locator('#grid .cell').nth(0).click(); page.wait_for_timeout(200)
    page.screenshot(path=f'{OUT}/room-1-reorder.png')
    page.click('[data-room-act="done"]'); page.wait_for_timeout(300)
    want = [inroom[2], inroom[0], inroom[1]]
    if cid() != want: problems.append(f'after reorder: {cid()} (expected {want})')
    page.reload(); page.wait_for_load_state('networkidle'); page.wait_for_timeout(800)
    page.click('#moreBtn'); page.click('#roomsBtn'); page.click('#roomList .roomopt'); page.wait_for_timeout(400)
    if cid() != want: problems.append(f'order not kept after reload: {cid()}')
    # take the first one down
    page.click('#selectBtn'); page.locator('#grid .cell').first.click(); page.click('#roomSelBtn'); page.wait_for_timeout(400)
    if cid() != want[1:]: problems.append(f'after taking down: {cid()} (expected {want[1:]})')
    page.screenshot(path=f'{OUT}/room-2-room.png')
    if page.evaluate("document.documentElement.scrollWidth > innerWidth"): problems.append('room view overflows')
    # backup carries the room
    page.click('[data-room-act="back"]'); page.wait_for_timeout(300)
    if page.locator('#grid .cell').count() != 4: problems.append('back to all photos does not show all')
    page.click('#moreBtn'); page.click('#exportBtn')
    page.wait_for_selector('#toastActs:not([hidden])', timeout=30000)
    path = os.path.join(OUT, 'room.gallerybackup')
    with page.expect_download() as dl:
        page.click('#toastOk')
    dl.value.save_as(path)
    with zipfile.ZipFile(path) as z:
        man = json.loads(z.read('manifest.json'))
        if [len(r['sigs']) for r in man.get('rooms') or []] != [2]: problems.append(f"manifest rooms: {man.get('rooms')}")
    # rename, then delete
    page.click('#moreBtn'); page.click('#roomsBtn'); page.click('#roomList .roomopt'); page.wait_for_timeout(300)
    page.once('dialog', lambda d: d.accept('春の庭'))
    page.click('[data-room-act="rename"]'); page.wait_for_timeout(300)
    if page.text_content('#roomName') != '春の庭': problems.append(f"rename: {page.text_content('#roomName')!r}")
    page.once('dialog', lambda d: d.accept())
    page.click('[data-room-act="delete"]'); page.wait_for_timeout(300)
    if page.is_visible('#roombar') or page.locator('#grid .cell').count() != 4: problems.append('delete room: not back to all photos')
    if page.evaluate("JSON.parse(localStorage.getItem('rooms')).length") != 0: problems.append('room not deleted')
    ctx.close()
    # a new device imports the backup: the room comes with it
    ctx, page = new_ctx(p, 'iPhone SE')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#empty .backupInput', path)
    page.wait_for_function("document.querySelectorAll('.cell').length >= 4", timeout=30000); page.wait_for_timeout(1500)
    page.click('#moreBtn'); page.click('#roomsBtn'); page.wait_for_selector('#roomBox:not([hidden])')
    rows = page.locator('#roomList .roomopt').all_text_contents()
    if len(rows) != 1 or '2' not in rows[0]: problems.append(f'imported room: {rows}')
    page.click('#roomList .roomopt'); page.wait_for_timeout(400)
    if page.locator('#grid .cell').count() != 2: problems.append('imported room does not show 2 photos')
    page.screenshot(path=f'{OUT}/room-3-se.png')
    page.click('#selectBtn'); page.locator('#grid .cell').first.click(); page.wait_for_timeout(200)
    hdr = page.evaluate("""(() => { const r = [...document.querySelectorAll('#bar .btn')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect());
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) return true; }
      return document.documentElement.scrollWidth > innerWidth; })()""")
    if hdr: problems.append('iPhone SE: select-mode header buttons overlap or overflow')
    page.screenshot(path=f'{OUT}/room-4-se-select.png')
    ctx.close()
    problems += [f'Console errors: {e}' for e in errors]
    return problems


def check(p, name, files):
    problems = []
    ctx, page = new_ctx(p, name)
    errors = []
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.on('pageerror', lambda e: errors.append(str(e)))
    slug = name.replace(' ', '_').replace('(', '').replace(')', '')

    page.goto(URL); page.wait_for_load_state('networkidle')
    # 初期設定は英語（端末が日本語でも）。以降の確認は日本語に切り替えて行う
    if page.evaluate('document.documentElement.lang') != 'en': problems.append('初期表示が英語になっていない')
    page.screenshot(path=f'{OUT}/{slug}-0-empty-en.png')
    switch_lang(page); page.wait_for_timeout(200)
    page.screenshot(path=f'{OUT}/{slug}-0-empty.png')
    page.set_input_files('#fileInput', files)
    page.wait_for_function(f"document.querySelectorAll('.cell').length >= {len(files)}", timeout=30000)
    page.wait_for_timeout(800)

    def overflow(step):
        sw, iw = page.evaluate('[Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), innerWidth]')
        if sw > iw: problems.append(f'{step}: 横にはみ出し scrollWidth={sw} innerWidth={iw}')
        # ヘッダーのタイトルとボタンが重なっていないか
        ov = page.evaluate("""() => {
          const b = document.querySelector('.brand'), a = document.querySelector('.actions');
          if (!b || !a || !b.offsetParent) return 0;
          const vis = [...b.querySelectorAll('h1, #count')].filter(e => e.offsetParent);
          const right = Math.max(0, ...vis.map(e => e.getBoundingClientRect().right));
          return Math.round(right - a.getBoundingClientRect().left);
        }""")
        if ov > 0: problems.append(f'{step}: ヘッダーのタイトルとボタンが {ov}px 重なっている')
    overflow('一覧')
    wrapped = page.evaluate("""[...document.querySelectorAll('#bar .btn:not([hidden])')]
        .filter(b => b.offsetParent && b.getBoundingClientRect().height > 60).map(b => b.id)""")
    if wrapped: problems.append(f'ヘッダーのボタンが崩れている: {wrapped}')
    page.screenshot(path=f'{OUT}/{slug}-1-grid.png')
    # バックアップと復元はいつも ⋯ の中。言語は iPad（幅 720px 以上）はヘッダーに直接、iPhone は ⋯ の中
    ipad = name.startswith('iPad')
    if not page.is_visible('#moreBtn') or ipad != page.is_visible('#langBtn2'):
        problems.append('ヘッダーの出し分けが違う（⋯ は常に表示、言語は iPad のみヘッダー）')
    if page.is_visible('#moreBtn'):
        page.click('#moreBtn'); page.wait_for_selector('#moreMenu:not([hidden])')
        if not page.is_visible('#exportBtn') or ipad == page.is_visible('#langBtn'):
            problems.append('⋯ メニューの中身が違う（バックアップは常に、言語は iPhone のみ）')
        overflow('⋯メニュー')
        mm = page.evaluate("(() => { const r = document.querySelector('#moreMenu').getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()")
        if mm[0] < 0 or mm[1] > mm[2]: problems.append(f'⋯メニューが画面からはみ出している {mm}')
        page.screenshot(path=f'{OUT}/{slug}-1-menu.png')
        page.click('#moreBtn'); page.wait_for_timeout(200)

    page.locator('.cell').first.tap()
    page.wait_for_selector('#viewer:not([hidden])')
    page.wait_for_timeout(500)
    pos0 = page.text_content('#vpos')
    if page.is_visible('#info'): problems.append('全画面を開いた直後に情報パネルが表示されている')
    page.screenshot(path=f'{OUT}/{slug}-2-viewer.png')
    # 全画面の額縁: 画面からはみ出さず、写真をちょうど囲んでいるか
    fr = page.evaluate("""() => {
      const s = document.querySelectorAll('.slide')[1], im = s.firstElementChild, a = getComputedStyle(s, '::before');
      if (!s.classList.contains('framed')) return 'no-frame';
      const k = Math.min(im.clientWidth / im.naturalWidth, im.clientHeight / im.naturalHeight);
      const pw = im.naturalWidth * k, ph = im.naturalHeight * k;
      const bw = parseFloat(a.borderTopWidth), extra = a.boxSizing === 'border-box' ? 0 : 2 * bw;
      const r = s.getBoundingClientRect(), fw = parseFloat(a.width) + extra, fh = parseFloat(a.height) + extra;
      const cx = r.left + parseFloat(a.left), cy = r.top + parseFloat(a.top);
      const inner = fw - 2 * bw;
      return { out: cx - fw / 2 < 0 || cx + fw / 2 > innerWidth || cy - fh / 2 < 0 || cy + fh / 2 > innerHeight,
               fit: inner >= pw && inner - pw < 30 };
    }""")
    if fr == 'no-frame': problems.append('全画面の額縁が表示されていない')
    elif fr['out'] or not fr['fit']: problems.append(f'全画面の額縁の位置・大きさがおかしい {fr}')

    vw, vh = page.evaluate('[innerWidth, innerHeight]')
    page.evaluate(SWIPE_JS, [vw * 0.8, vh * 0.5, vw * 0.2, vh * 0.5]); page.wait_for_timeout(600)
    pos1 = page.text_content('#vpos')
    if pos1 == pos0: problems.append(f'左スワイプで次の写真へ進まない ({pos0})')
    page.evaluate(SWIPE_JS, [vw * 0.2, vh * 0.5, vw * 0.8, vh * 0.5]); page.wait_for_timeout(600)
    if page.text_content('#vpos') != pos0: problems.append('右スワイプで前の写真へ戻らない')

    page.click('#infoBtn'); page.wait_for_timeout(400)
    if not page.is_visible('#info'): problems.append('情報ボタンで情報パネルが開かない')
    overflow('情報パネル')
    # メモ: 入力 → 自動保存 → 印 → 入力中の矢印キーで写真が変わらない
    memo = 'Lightroom: 露光量 +0.3、彩度 −10'
    page.fill('#memo', memo); page.wait_for_timeout(1000)
    if page.text_content('#memoState') != '保存しました': problems.append('メモが保存されない')
    if 'has-memo' not in (page.get_attribute('#infoBtn', 'class') or ''): problems.append('メモの印が付かない')
    page.press('#memo', 'ArrowRight'); page.wait_for_timeout(300)
    if page.text_content('#vpos') != pos0: problems.append('メモ入力中の矢印キーで写真が切り替わった')
    page.screenshot(path=f'{OUT}/{slug}-3-info.png')
    # Exif を開いたまま「タグ追加」を押すと、Exif が閉じてタグメニューが出る（iPhone 縦は Exif が下を覆うので対象外）
    if page.is_visible('#vtagAdd'):
        page.click('#vtagAdd'); page.wait_for_timeout(300)
        if page.is_visible('#info') or not page.is_visible('#vtagMenu'):
            problems.append('Exif を開いたまま「タグ追加」を押しても、Exif が閉じずタグメニューが出ない')
        page.click('#infoBtn'); page.wait_for_timeout(300)
        if page.is_visible('#vtagMenu'): problems.append('Exif を開いてもタグメニューが閉じない')
    page.click('#infoBtn'); page.wait_for_timeout(300)

    # タグ: 最初はタグなし → 「新しいタグ」で作ると、この写真に付く
    page.click('#vtagAdd'); page.wait_for_timeout(300)
    if not page.is_visible('#vtagMenu'): problems.append('タグ追加メニューが開かない')
    else:
        if page.locator('#vtagMenu .tagopt').count(): problems.append('初めて使うのにタグが入っている')
        page.once('dialog', lambda d: d.accept('鳥'))
        page.click('#vtagMenu .tagact[data-act="new"]'); page.wait_for_timeout(400)
        if page.locator('#vtags .vtag.on').count() != 1: problems.append('新しいタグが写真に付かない')
        page.screenshot(path=f'{OUT}/{slug}-4-tag.png')

    page.click('#closeBtn'); page.wait_for_timeout(500)
    if page.is_visible('#viewer'): problems.append('閉じるボタンで全画面が閉じない')
    overflow('閉じた後')
    page.screenshot(path=f'{OUT}/{slug}-5-after.png')

    # 一覧のタグクラウドの「新しいタグ」からもタグを作れる
    if not page.is_visible('#tagcloud [data-act="new"]'): problems.append('一覧に「新しいタグ」が出ていない')
    else:
        page.once('dialog', lambda d: d.accept('花'))
        page.click('#tagcloud [data-act="new"]'); page.wait_for_timeout(400)
        if not page.is_visible('#tagcloud .tag[data-tag="花"]'): problems.append('一覧の「新しいタグ」でタグができない')
        overflow('一覧でタグを作った後')
        page.screenshot(path=f'{OUT}/{slug}-5b-newtag.png')
        page.wait_for_timeout(2600)  # 通知が消えるのを待つ
        # 編集: 名前の変更（花 → 草）と削除
        page.click('#tagcloud [data-act="edit"]'); page.wait_for_timeout(300)
        overflow('タグの編集中')
        page.screenshot(path=f'{OUT}/{slug}-5c-tagedit.png')
        page.once('dialog', lambda d: d.accept('草'))
        page.click('#tagcloud .tag[data-tag="花"] span'); page.wait_for_timeout(400)
        if not page.is_visible('#tagcloud .tag[data-tag="草"]') or page.is_visible('#tagcloud .tag[data-tag="花"]'):
            problems.append('一覧でタグの名前を変えられない')
        page.once('dialog', lambda d: d.accept())
        page.click('#tagcloud .tag[data-tag="草"] .del'); page.wait_for_timeout(400)
        if page.is_visible('#tagcloud .tag[data-tag="草"]'): problems.append('一覧でタグを削除できない')
        if not page.is_visible('#tagcloud .tag[data-tag="鳥"]'): problems.append('別のタグまで消えた')
        page.click('#tagcloud [data-act="done"]'); page.wait_for_timeout(300)
        if not page.is_visible('#tagcloud [data-act="new"]'): problems.append('編集を終えても元に戻らない')
        page.wait_for_timeout(2200)  # 通知が消えるのを待つ
        # タグが 11 個以上なら 10 個だけ出して、残りは「ほか N 個を表示」で開く
        page.evaluate("localStorage.setItem('tagList', JSON.stringify(['鳥', ...Array.from({length: 11}, (_, i) => 't' + i)]))")
        page.reload(); page.wait_for_selector('.cell'); page.wait_for_timeout(400)
        if page.locator('#tagcloud .tag[data-tag]').count() != 10 or not page.is_visible('#tagcloud [data-act="more"]'):
            problems.append('タグが多いときに 10 個にたたまれない')
        overflow('タグが多いとき')
        page.screenshot(path=f'{OUT}/{slug}-5d-manytags.png')
        page.click('#tagcloud [data-act="more"]'); page.wait_for_timeout(300)
        if page.locator('#tagcloud .tag[data-tag]').count() != 12 or not page.is_visible('#tagcloud [data-act="less"]'):
            problems.append('「ほか N 個を表示」で全部のタグが開かない')
        page.screenshot(path=f'{OUT}/{slug}-5e-alltags.png')
        page.click('#tagcloud [data-act="less"]'); page.wait_for_timeout(300)
        if page.locator('#tagcloud .tag[data-tag]').count() != 10: problems.append('「閉じる」でたたまれない')
        # 選択モードのタグメニュー（2 列、画面からはみ出さない）
        page.click('#selectBtn'); page.wait_for_timeout(200)
        page.locator('.cell').nth(1).click(); page.wait_for_timeout(200)
        page.click('#tagSelBtn'); page.wait_for_timeout(300)
        if not page.is_visible('#tagMenu'): problems.append('選択モードのタグメニューが開かない')
        else:
            r = page.evaluate("(() => { const r = document.querySelector('#tagMenu').getBoundingClientRect(); const o = [...document.querySelectorAll('#tagMenu .tagopt')].map((b) => Math.round(b.getBoundingClientRect().left)); return [r.left, r.right, innerWidth, new Set(o).size]; })()")
            if r[0] < 0 or r[1] > r[2]: problems.append(f'選択モードのタグメニューが画面からはみ出している {r}')
            if r[3] != 2: problems.append(f'タグメニューが 2 列になっていない（列 {r[3]}）')
            page.screenshot(path=f'{OUT}/{slug}-5g-seltagmenu.png')
            # Checkboxes use the frame-style artwork (--chk-*): selected and unselected cells differ, tag options show it too
            c = page.evaluate("""(() => {
              const bg = (el) => getComputedStyle(el, '::after').backgroundImage;
              const sel = document.querySelector('.cell.sel'), un = document.querySelector('.cell:not(.sel)');
              const opt = document.querySelector('#tagMenu .tagopt i');
              return [bg(sel), bg(un), opt ? getComputedStyle(opt).backgroundImage : ''];
            })()""")
            if 'svg' not in c[0] or 'svg' not in c[1] or c[0] == c[1]: problems.append('Selection checkbox artwork is missing')
            if 'svg' not in c[2]: problems.append('Tag menu checkbox artwork is missing')
            page.click('#tagSelBtn'); page.wait_for_timeout(200)
        page.click('#selectBtn'); page.wait_for_timeout(300)
        # タグが多いときは、全画面のタグメニューに検索欄が出て、絞り込める
        page.locator('.cell').first.tap(); page.wait_for_selector('#viewer:not([hidden])'); page.wait_for_timeout(400)
        page.click('#vtagAdd'); page.wait_for_timeout(300)
        if not page.is_visible('#vtagMenu .tagsearch'): problems.append('タグが多いのに検索欄が出ない')
        else:
            page.fill('#vtagMenu .tagsearch', 't1'); page.wait_for_timeout(200)
            n = page.locator('#vtagMenu .tagopt:visible').count()
            if n != 2: problems.append(f'タグの検索で絞り込めない（t1 → {n} 件）')
            page.screenshot(path=f'{OUT}/{slug}-5f-tagsearch.png')
            page.fill('#vtagMenu .tagsearch', 'zzz'); page.wait_for_timeout(200)
            if not page.is_visible('#vtagMenu .tagnomatch'): problems.append('検索で見つからないときの表示が出ない')
            page.press('#vtagMenu .tagsearch', 'Escape')
        page.click('#closeBtn'); page.wait_for_timeout(500)
        page.evaluate("localStorage.setItem('tagList', JSON.stringify(['鳥']))")
        page.reload(); page.wait_for_selector('.cell'); page.wait_for_timeout(400)

    # 再読み込みしてもメモが残っている
    page.reload(); page.wait_for_load_state('networkidle')
    page.wait_for_selector('.cell'); page.wait_for_timeout(500)
    page.locator('.cell').first.tap(); page.wait_for_selector('#viewer:not([hidden])')
    page.click('#infoBtn'); page.wait_for_selector('#memo')
    if page.input_value('#memo') != memo: problems.append('再読み込み後にメモが消えている')
    page.click('#closeBtn'); page.wait_for_timeout(400)

    # 言語切替: 英語にして、タグ名以外に日本語が残っていないか
    switch_lang(page); page.wait_for_timeout(300)
    if page.evaluate('document.documentElement.lang') != 'en': problems.append('英語に切り替わらない')
    overflow('英語の一覧')
    wrapped = page.evaluate(JA_LEFT_JS)
    if wrapped: problems.append(f'英語表示に日本語が残っている: {wrapped}')
    page.screenshot(path=f'{OUT}/{slug}-6-en-grid.png')
    page.locator('.cell').first.tap(); page.wait_for_selector('#viewer:not([hidden])')
    page.click('#infoBtn'); page.wait_for_selector('#memo'); page.wait_for_timeout(300)
    left = page.evaluate(JA_LEFT_JS)
    if left: problems.append(f'英語の全画面に日本語が残っている: {left}')
    overflow('英語の全画面')
    page.screenshot(path=f'{OUT}/{slug}-7-en-viewer.png')
    page.click('#closeBtn'); page.wait_for_timeout(300)
    page.reload(); page.wait_for_load_state('networkidle'); page.wait_for_selector('.cell')
    if page.evaluate('document.documentElement.lang') != 'en': problems.append('再読み込みで言語設定が戻った')
    overflow('英語で再読み込み')
    switch_lang(page); page.wait_for_timeout(300)
    if page.text_content('#sortBtn').strip() not in ('古い順', '新しい順', '取り込み順'): problems.append('日本語に戻らない')

    problems += [f'コンソールエラー: {e}' for e in errors]
    ctx.close()
    return problems


def year_month_fold(p):
    """Grid folds by year and month: only the top year and its top month start open; sorting resets to the new top;
    closing the viewer opens the month of the photo being viewed"""
    problems = []
    dates = ['2026:11:20', '2026:11:05', '2026:08:14', '2025:12:24', '2025:03:10', '2024:07:07', '2024:07:01']
    files = []
    for i, d in enumerate(dates):
        im = Image.new('RGB', (400, 300), ((i * 53) % 255, (i * 97) % 255, 120))
        ex = Image.Exif(); ex[0x0132] = d + ' 12:00:00'
        buf = io.BytesIO(); im.save(buf, 'JPEG', exif=ex.tobytes())
        files.append({'name': f'fold{i}.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()})
    ctx, page = new_ctx(p, 'iPad Pro 13 (M4) landscape')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_load_state('networkidle')
    page.set_input_files('#fileInput', files)
    page.wait_for_function("document.querySelectorAll('#grid [data-fold]').length >= 3", timeout=60000)
    page.wait_for_timeout(1500)
    st = """(() => [...document.querySelectorAll('#grid [data-fold]')].map((b) => b.dataset.fold + (b.getAttribute('aria-expanded') === 'true' ? '+' : '-')).join(' ') + ' cells=' + document.querySelectorAll('#grid .cell').length)()"""
    if page.evaluate("localStorage.getItem('order')") != 'desc':
        page.click('#sortBtn'); page.wait_for_timeout(300)
    want = 'y2026+ m202610+ m202607- y2025- y2024- cells=2'  # month keys count from 0 (m202610 = November)
    if page.evaluate(st) != want: problems.append(f'Newest first: {page.evaluate(st)} (expected {want})')
    page.click('[data-fold="y2025"]'); page.click('[data-fold="m202511"]'); page.wait_for_timeout(200)
    if 'm202511+' not in page.evaluate(st) or 'cells=3' not in page.evaluate(st): problems.append(f'Opening a year and month: {page.evaluate(st)}')
    page.screenshot(path=f'{OUT}/fold-1-open.png')
    while page.evaluate("localStorage.getItem('order')") != 'asc':
        page.click('#sortBtn'); page.wait_for_timeout(300)
    want = 'y2024+ m202406+ y2025- y2026- cells=2'
    if page.evaluate(st) != want: problems.append(f'Oldest first: {page.evaluate(st)} (expected {want})')
    page.locator('#grid .cell').first.click(); page.wait_for_timeout(500)
    for _ in range(3): page.keyboard.press('ArrowRight'); page.wait_for_timeout(800)
    page.keyboard.press('Escape'); page.wait_for_timeout(500)
    if 'm202511+' not in page.evaluate(st): problems.append(f'Closing the viewer does not open the month of the photo: {page.evaluate(st)}')
    # year index: every year as a button, the open ones lit; a tap opens that year (and its top month) and scrolls to it
    yj = page.locator('#years .yj').all_text_contents()
    if yj != ['2024', '2025', '2026'] or not page.is_visible('#years'): problems.append(f'Year index: {yj}')
    page.click('#years [data-year="2026"]'); page.wait_for_timeout(900)
    if 'y2026+ m202607+' not in page.evaluate(st): problems.append(f'Year index tap does not open the year: {page.evaluate(st)}')
    top = page.evaluate("document.querySelector('.year[data-year=\"2026\"]').getBoundingClientRect().top - document.querySelector('#bar').getBoundingClientRect().bottom")
    at_end = page.evaluate("document.body.scrollTop + document.body.clientHeight >= document.body.scrollHeight - 2 && document.body.scrollTop > 0")
    if not (-2 <= top <= 40 or at_end): problems.append(f'Year index tap does not scroll to the year (offset {top:.0f}px)')
    if page.locator('#years .yj.open').count() != 3: problems.append('Year index does not light the open years')
    page.screenshot(path=f'{OUT}/years-0-ipad.png')
    page.set_viewport_size({'width': 320, 'height': 568}); page.wait_for_timeout(300)
    if page.evaluate("document.documentElement.scrollWidth > innerWidth"): problems.append('Year index overflows at 320px')
    page.evaluate("document.body.scrollTo(0, 0)"); page.wait_for_timeout(200)
    page.screenshot(path=f'{OUT}/years-1-320.png')
    if errors: problems.append('Console errors: ' + ' / '.join(errors))
    ctx.close()
    return problems


def rotation(p, files):
    """Rotating the device in full screen (portrait <-> landscape, several times) keeps the frame on the photo"""
    problems = []
    for name, (w, h) in [('iPad Pro 13 (M4)', (1032, 1376)), ('iPhone 16 Pro', (402, 874))]:
        ctx, page = new_ctx(p, name)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL); page.wait_for_load_state('networkidle')
        page.set_input_files('#fileInput', files)
        page.wait_for_function("document.querySelectorAll('#grid .cell img[src]').length >= 2", timeout=60000)
        page.locator('#grid .cell').first.click(); page.wait_for_timeout(800)
        # the frame (--pw/--ph/--fx/--fy) must match where the photo is actually drawn
        off = """(() => { const sl = document.querySelector('#track > :nth-child(2)'), im = sl.firstElementChild;
          const s = Math.min(im.clientWidth / im.naturalWidth, im.clientHeight / im.naturalHeight);
          const g = (k) => parseFloat(sl.style.getPropertyValue(k));
          return Math.max(Math.abs(g('--pw') - im.naturalWidth * s), Math.abs(g('--ph') - im.naturalHeight * s),
            Math.abs(g('--fx') - (im.offsetLeft + im.clientWidth / 2)), Math.abs(g('--fy') - (im.offsetTop + im.clientHeight / 2))); })()"""
        for i, (vw, vh) in enumerate([(h, w), (w, h), (h, w), (w, h)]):
            page.set_viewport_size({'width': vw, 'height': vh})
            page.wait_for_timeout(700)
            d = page.evaluate(off)
            if d > 2: problems.append(f'{name}: frame is {d:.0f}px off the photo after rotating to {vw}x{vh}')
            if i == 0: page.screenshot(path=f'{OUT}/{name.replace(" ", "_")}-rotate-landscape.png')
        page.screenshot(path=f'{OUT}/{name.replace(" ", "_")}-rotate-portrait.png')
        if errors: problems.append(f'{name}: console errors: ' + ' / '.join(errors))
        ctx.close()
    return problems


def main():
    files = sample_images()
    failed = False
    with sync_playwright() as p:
        for name in DEVICES:
            probs = check(p, name, files)
            print(('NG ' if probs else 'OK ') + name)
            for x in probs: print('   - ' + x)
            failed |= bool(probs)
        probs = year_month_fold(p)
        print(('NG ' if probs else 'OK ') + '年・月の折り畳み')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
        probs = diff_backup(p, files)
        print(('NG ' if probs else 'OK ') + '差分バックアップ')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
        probs = ledger_devices(p, files)
        print(('NG ' if probs else 'OK ') + 'バックアップの基準（2台）')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
        probs = list_filters(p, files)
        print(('NG ' if probs else 'OK ') + '絞り込みの条件と並び順')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
        probs = rooms(p, files)
        print(('NG ' if probs else 'OK ') + '展示室')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
        probs = rotation(p, files)
        print(('NG ' if probs else 'OK ') + '全画面で回転')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
        probs = backup_roundtrip(p, files)
        print(('NG ' if probs else 'OK ') + 'バックアップ（書き出し → 読み込み）')
        for x in probs: print('   - ' + x)
        failed |= bool(probs)
    print(f'スクリーンショット: {OUT}')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
