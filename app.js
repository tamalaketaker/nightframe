/* NightFrame — 軽量 写真ギャラリー
 * 写真は IndexedDB にのみ保存。ネットワークへの送信は一切行わない。
 */
(() => {
  'use strict';

  const THUMB_SIZE = 400;      // サムネイルの短辺(px)
  const THUMB_QUALITY = 0.8;
  const CELL_SIZES = [110, 160, 230];
  const CELL_SIZES_PHONE = [66, 90, 150]; // iPhone 縦: 4列 / 3列 / 2列
  const phoneMQ = matchMedia('(max-width: 600px)');

  /* ================= 言語（日本語 / 英語） ================= */
  // タグ名はユーザーが付けたものなので翻訳しない
  const STR = {
    ja: {
      stored: '端末内に保存',
      photos: (n) => `${n}枚の写真`,
      filtered: (t, k, n) => `#${t} ${k} / ${n}枚`,
      monthCount: (n) => `${n}枚`,
      noMatch: (t) => `「${t}」のタグが付いた写真はありません`,
      noMatchCond: '条件に合う写真はありません',
      rooms: '展示室',
      roomsSub: '写真を選んで飾り、好きな順に並べる部屋',
      roomNew: '新しい展示室',
      roomNamePrompt: '展示室の名前',
      roomNone: 'まだ展示室がありません。「新しい展示室」で作り、一覧の「選択」で写真を飾ります',
      roomBack: 'すべての写真',
      roomOrder: '並べ替え',
      roomOrderHint: '先頭にしたい順に写真を押す',
      roomOrderDone: '完了',
      roomRename: '名前を変更',
      roomDelete: '削除',
      roomDelConfirm: (r) => `展示室「${r}」を削除しますか？（写真は消えません）`,
      roomAdded: (n, r) => `展示室「${r}」に ${n}枚 飾りました`,
      roomRemoved: (n, r) => `展示室「${r}」から ${n}枚 外しました`,
      roomSel: '展示室',
      roomUnsel: '外す',
      roomEmpty: 'まだ写真がありません。「すべての写真」に戻り、「選択」で写真を選んで「展示室」から飾ります',
      roomCountHdr: (r, n) => `${r} ${n}枚`,
      roomOrdered: '並べ替えました',
      roomMenuAria: '飾る展示室を選ぶ',
      untagged: 'タグ無し',
      hasMemo: 'メモあり',
      matchAll: 'すべて含む',
      matchAny: 'どれか含む',
      condCount: (c, k, n) => `${c} ${k} / ${n}枚`,
      orderAdded: '取り込み順',
      all: 'すべて',
      newTagPrompt: '新しいタグの名前を入力してください（20文字まで）',
      delTagConfirm: (t, n) => `タグ「#${t}」を削除しますか？` + (n ? `\n${n}枚の写真からも外れます。` : ''),
      del: '削除',
      delN: (n) => `削除 (${n})`,
      noTags: 'タグがありません',
      newTag: '新しいタグ',
      tagCreated: (t) => `#${t} を作りました。「選択」から写真に付けられます`,
      renameTagPrompt: (t) => `「#${t}」の新しい名前（20文字まで）`,
      mergeTagConfirm: (a, b) => `「#${b}」はすでにあります。「#${a}」を「#${b}」にまとめますか？`,
      tagRenamed: (a, b) => `#${a} を #${b} に変えました`,
      tagEditHint: 'タグ名をタップで名前を変更',
      moreTags: (n) => `ほか${n}個を表示`,
      tagSearch: 'タグを検索',
      noTagMatch: '見つかりません',
      lessTags: '閉じる',
      edit: '編集',
      done: '完了',
      asc: '古い順',
      desc: '新しい順',
      select: '選択',
      cancel: 'キャンセル',
      tagged: (n, t, on) => `${n}枚${on ? 'に' : 'から'} #${t} を${on ? '付けました' : '外しました'}`,
      delSelConfirm: (n) => `${n}枚の写真を削除しますか？\n（このアプリ内のデータのみ削除され、iPadの写真アプリには影響しません）`,
      delOneConfirm: 'この写真を削除しますか？\n（iPadの写真アプリには影響しません）',
      loading: (d, n) => `読み込み中… ${d} / ${n}`,
      added: (n) => `✓ ${n}枚 追加しました`,
      noneAdded: '追加された写真はありません',
      dup: (n) => `（重複 ${n}枚）`,
      failed: (n) => `／${n}枚 読み込めませんでした`,
      sec: (v) => `${v} 秒`,
      equiv35: (f) => `35mm換算 ${f} mm`,
      unknownCam: '不明なカメラ',
      noCam: 'カメラ情報がありません',
      fileName: 'ファイル名',
      resolution: '解像度',
      res: (w, h, mp) => `${w} × ${h}（${mp} MP）`,
      size: 'サイズ',
      format: '形式',
      flash: 'フラッシュ',
      flashOn: '発光',
      flashOff: '非発光',
      wb: 'ホワイトバランス',
      manual: 'マニュアル',
      auto: 'オート',
      software: 'ソフトウェア',
      location: '位置',
      altitude: (m) => `（標高 ${m} m）`,
      memo: 'メモ',
      saved: '保存しました',
      saveFailed: '保存できませんでした',
      tagAdd: 'タグ追加',
      storageFail: 'ストレージを開けませんでした',
      deleteFailed: (e) => `削除できませんでした（${e}）`,
      // index.html
      sortAria: '並び順切替',
      sizeAria: '表示サイズ切替',
      tag: 'タグ',
      add: '追加',
      tagMenuAria: '選択した写真のタグ',
      tagcloudAria: 'タグクラウド',
      yearsAria: '年へ移動',
      gridAria: '写真一覧',
      pick: '写真を選ぶ',
      note: '写真はローカルに保存され、外部には送信されません',
      viewerAria: '写真ビューア',
      close: '閉じる',
      info: '写真の情報',
      vtagMenuAria: 'タグを選ぶ',
      vtagsAria: 'この写真のタグ',
      lang: 'English',
      langAria: 'Switch to English',
      more: 'その他',
      exportBackup: 'バックアップを書き出す',
      exportNew: (n) => n ? `新しい写真だけ書き出す（${n}枚）` : '新しい写真だけ書き出す',
      backupReadyNew: (n, size) => `新しい写真のバックアップの準備ができました（${n}枚・${size}）`,
      ledger: 'バックアップの基準',
      ledgerSub: '保存・読み込みしたバックアップに入っている写真',
      ledgerNone: 'まだありません。バックアップを保存するか読み込むと作られます',
      ledgerSum: (n, d) => `${n}枚・${d} 更新`,
      ledgerNew: '基準に無い写真',
      ledgerMissing: 'この端末に無い写真',
      ledgerShow: '表示',
      ledgerHint: '「新しい写真だけ書き出す」は、基準に無い写真を書き出します。どの端末のバックアップを読み込んでも、その写真は基準に入ります',
      newOnly: '基準に無い写真',
      ledgerList: '一覧',
      ledgerListHide: 'たたむ',
      ledgerHist: 'バックアップの履歴',
      ledgerHistNone: 'まだ履歴がありません（この版より前のバックアップは、読み込むと載ります）',
      histFull: (n) => `全体 ${n}枚`,
      histNew: (n) => `新しい写真 ${n}枚`,
      histKeep: '残す',
      histDrop: '消してよい',
      histHint: '「残す」のファイルを全部読み込めば、基準の写真をすべて戻せます。「消してよい」のファイルの写真は、もっと新しいファイルにも入っています',
      inFile: (f) => `入っているファイル: ${f}`,
      inFileNone: '入っているファイル: 不明（以前の版の記録）',
      noName: '名前なし',
      moreRows: (n) => `ほか ${n}枚`,
      filteredNew: (k, n) => `基準に無い ${k} / ${n}枚`,
      noNew: '基準に無い写真はありません',
      importBackup: 'バックアップを読み込む',
      exporting: (d, n) => `書き出し中… ${d} / ${n}`,
      backupReady: (n, size) => `バックアップの準備ができました（${n}枚・${size}）`,
      save: '保存',
      exported: 'バックアップを書き出しました',
      exportFailed: 'バックアップを書き出せませんでした',
      importing: (d, n) => `バックアップを読み込み中… ${d} / ${n}`,
      imported: (n) => `✓ ${n}枚 読み込みました`,
      merged: (n) => `（登録済みの ${n}枚はタグとメモを統合）`,
      notBackup: 'NightFrame のバックアップファイルではありません',
      repairing: (d, n) => `写真を修復中… ${d} / ${n}`,
      repaired: (n) => `✓ ${n}枚の写真を修復しました`,
      repairLeft: (n) => `${n}枚は修復できませんでした。削除してから、バックアップをもう一度読み込んでください`,
    },
    en: {
      stored: 'Saved on this device',
      photos: (n) => `${n} ${n === 1 ? 'photo' : 'photos'}`,
      filtered: (t, k, n) => `#${t} ${k} / ${n}`,
      monthCount: (n) => `${n}`,
      noMatch: (t) => `No photos tagged #${t}`,
      noMatchCond: 'No photos match',
      rooms: 'Rooms',
      roomsSub: 'Rooms where you hang the photos you pick, in your own order',
      roomNew: 'New room',
      roomNamePrompt: 'Room name',
      roomNone: 'No rooms yet. Make one with "New room", then hang photos from Select in the grid',
      roomBack: 'All photos',
      roomOrder: 'Reorder',
      roomOrderHint: 'Tap photos in the order you want them first',
      roomOrderDone: 'Done',
      roomRename: 'Rename',
      roomDelete: 'Delete',
      roomDelConfirm: (r) => `Delete the room "${r}"? (The photos stay.)`,
      roomAdded: (n, r) => `Hung ${n} ${n === 1 ? 'photo' : 'photos'} in "${r}"`,
      roomRemoved: (n, r) => `Took ${n} ${n === 1 ? 'photo' : 'photos'} down from "${r}"`,
      roomSel: 'Room',
      roomUnsel: 'Take down',
      roomEmpty: 'No photos yet. Go back to All photos, pick photos with Select, then hang them from Room',
      roomCountHdr: (r, n) => `${r} ${n}`,
      roomOrdered: 'Reordered',
      roomMenuAria: 'Choose a room',
      untagged: 'No tags',
      hasMemo: 'With notes',
      matchAll: 'Match all',
      matchAny: 'Match any',
      condCount: (c, k, n) => `${c} ${k} / ${n}`,
      orderAdded: 'Added',
      all: 'All',
      newTagPrompt: 'Name the new tag (up to 20 characters)',
      delTagConfirm: (t, n) => `Delete the tag #${t}?` + (n ? `\nIt will be removed from ${n} ${n === 1 ? 'photo' : 'photos'}.` : ''),
      del: 'Delete',
      delN: (n) => `Delete (${n})`,
      noTags: 'No tags yet',
      newTag: 'New tag',
      tagCreated: (t) => `Created #${t}. Use Select to add it to photos`,
      renameTagPrompt: (t) => `New name for #${t} (up to 20 characters)`,
      mergeTagConfirm: (a, b) => `#${b} already exists. Merge #${a} into #${b}?`,
      tagRenamed: (a, b) => `Renamed #${a} to #${b}`,
      tagEditHint: 'Tap a tag to rename it',
      moreTags: (n) => `Show ${n} more`,
      tagSearch: 'Search tags',
      noTagMatch: 'No matching tags',
      lessTags: 'Show less',
      edit: 'Edit',
      done: 'Done',
      asc: 'Oldest',
      desc: 'Newest',
      select: 'Select',
      cancel: 'Cancel',
      tagged: (n, t, on) => `${on ? 'Added' : 'Removed'} #${t} ${on ? 'to' : 'from'} ${n} ${n === 1 ? 'photo' : 'photos'}`,
      delSelConfirm: (n) => `Delete ${n} ${n === 1 ? 'photo' : 'photos'}?\n(Only the copies in this app are deleted. Your Photos library is not affected.)`,
      delOneConfirm: 'Delete this photo?\n(Your Photos library is not affected.)',
      loading: (d, n) => `Adding… ${d} / ${n}`,
      added: (n) => `✓ Added ${n} ${n === 1 ? 'photo' : 'photos'}`,
      noneAdded: 'No photos were added',
      dup: (n) => ` (${n} already added)`,
      failed: (n) => ` / ${n} couldn't be read`,
      sec: (v) => `${v} s`,
      equiv35: (f) => `${f} mm (35mm equiv.)`,
      unknownCam: 'Unknown camera',
      noCam: 'No camera info',
      fileName: 'File name',
      resolution: 'Resolution',
      res: (w, h, mp) => `${w} × ${h} (${mp} MP)`,
      size: 'Size',
      format: 'Format',
      flash: 'Flash',
      flashOn: 'Fired',
      flashOff: 'Off',
      wb: 'White balance',
      manual: 'Manual',
      auto: 'Auto',
      software: 'Software',
      location: 'Location',
      altitude: (m) => ` (altitude ${m} m)`,
      memo: 'Notes',
      saved: 'Saved',
      saveFailed: "Couldn't save",
      tagAdd: 'Add tag',
      storageFail: "Couldn't open storage",
      deleteFailed: (e) => `Couldn't delete (${e})`,
      sortAria: 'Change order',
      sizeAria: 'Change thumbnail size',
      tag: 'Tag',
      add: 'Add',
      tagMenuAria: 'Tags for selected photos',
      tagcloudAria: 'Tags',
      yearsAria: 'Jump to a year',
      gridAria: 'Photos',
      pick: 'Choose photos',
      note: 'Photos are stored on this device and never uploaded.',
      viewerAria: 'Photo viewer',
      close: 'Close',
      info: 'Photo info',
      vtagMenuAria: 'Choose tags',
      vtagsAria: 'Tags on this photo',
      lang: '日本語',
      langAria: '日本語に切り替え',
      more: 'More',
      exportBackup: 'Export backup',
      exportNew: (n) => n ? `Export new photos only (${n})` : 'Export new photos only',
      backupReadyNew: (n, size) => `Backup of new photos ready (${n} ${n === 1 ? 'photo' : 'photos'}, ${size})`,
      ledger: 'Backup baseline',
      ledgerSub: 'Photos in the backups you saved or imported',
      ledgerNone: 'None yet. It is made when you save or import a backup',
      ledgerSum: (n, d) => `${n} ${n === 1 ? 'photo' : 'photos'} · updated ${d}`,
      ledgerNew: 'Not in the baseline',
      ledgerMissing: 'Not on this device',
      ledgerShow: 'Show',
      ledgerHint: '"Export new photos only" exports the photos not in the baseline. Importing a backup from any device adds its photos to the baseline',
      newOnly: 'Not in the baseline',
      ledgerList: 'List',
      ledgerListHide: 'Hide',
      ledgerHist: 'Backup history',
      ledgerHistNone: 'No history yet (backups from earlier versions appear here once imported)',
      histFull: (n) => `Full · ${n} ${n === 1 ? 'photo' : 'photos'}`,
      histNew: (n) => `New · ${n} ${n === 1 ? 'photo' : 'photos'}`,
      histKeep: 'Keep',
      histDrop: 'Can delete',
      histHint: 'Importing every "Keep" file restores all the photos in the baseline. The photos in a "Can delete" file are also in a newer file',
      inFile: (f) => `In: ${f}`,
      inFileNone: 'In: unknown (recorded by an earlier version)',
      noName: 'No name',
      moreRows: (n) => `and ${n} more`,
      filteredNew: (k, n) => `Not in baseline ${k} / ${n}`,
      noNew: 'Every photo is in the baseline',
      importBackup: 'Import backup',
      exporting: (d, n) => `Exporting… ${d} / ${n}`,
      backupReady: (n, size) => `Backup ready (${n} ${n === 1 ? 'photo' : 'photos'}, ${size})`,
      save: 'Save',
      exported: 'Backup exported',
      exportFailed: "Couldn't export the backup",
      importing: (d, n) => `Importing backup… ${d} / ${n}`,
      imported: (n) => `✓ Imported ${n} ${n === 1 ? 'photo' : 'photos'}`,
      merged: (n) => ` (${n} already here — tags and notes merged)`,
      notBackup: "This file isn't a NightFrame backup",
      repairing: (d, n) => `Repairing photos… ${d} / ${n}`,
      repaired: (n) => `✓ Repaired ${n} ${n === 1 ? 'photo' : 'photos'}`,
      repairLeft: (n) => `${n} ${n === 1 ? 'photo' : 'photos'} couldn't be repaired. Delete ${n === 1 ? 'it' : 'them'}, then import the backup again`,
    },
  };
  let lang = localStorage.getItem('lang');
  if (!(lang in STR)) lang = 'en'; // 初期設定は英語（切り替えた言語は端末に記憶）
  const T = (key, ...a) => { const v = STR[lang][key]; return typeof v === 'function' ? v(...a) : v; };

  const $ = (s) => document.querySelector(s);
  const grid = $('#grid');
  const empty = $('#empty');
  const countEl = $('#count');
  const sizeBtn = $('#sizeBtn');
  const sortBtn = $('#sortBtn');
  const langBtn = $('#langBtn');
  const moreBtn = $('#moreBtn');
  const wideActs = $('#wideActs'); // iPad など広い画面: 言語をヘッダーに直接置く
  const moreMenu = $('#moreMenu');
  const tagSelBtn = $('#tagSelBtn');
  const roomSelBtn = $('#roomSelBtn');
  const roomMenu = $('#roomMenu');
  const roomBar = $('#roombar');
  const tagMenu = $('#tagMenu');
  const selectBtn = $('#selectBtn');
  const deleteSelBtn = $('#deleteSelBtn');
  const toast = $('#toast');
  const toastBar = $('#toastBar');
  const toastText = $('#toastText');
  const viewer = $('#viewer');
  const track = $('#track');
  const vpos = $('#vpos');
  const vdate = $('#vdate');
  const vtime = $('#vtime');

  /* ================= IndexedDB ================= */
  // meta:   { id, sig, added, date } … 一覧表示用の軽いデータ (date = 撮影日時 ms)
  // thumbs: { id, blob }              … サムネイル
  // photos: { id, blob, name }        … 元画像
  let dbp;
  function db() {
    return dbp ||= new Promise((resolve, reject) => {
      const req = indexedDB.open('gallery', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore('meta', { keyPath: 'id', autoIncrement: true });
        d.createObjectStore('thumbs', { keyPath: 'id' });
        d.createObjectStore('photos', { keyPath: 'id' });
      };
      req.onsuccess = () => {
        const d = req.result;
        // Safari が接続を切ることがある（裏のプロセスの再起動など）。切れたら次に開き直す
        d.onclose = () => { dbp = null; };
        d.onversionchange = () => { d.close(); dbp = null; };
        resolve(d);
      };
      req.onerror = () => { dbp = null; reject(req.error); };
    });
  }
  // トランザクションを始める。接続が切れていたら（InvalidStateError）開き直して 1 回だけやり直す
  async function tx(stores, mode = 'readonly') {
    for (let i = 0; ; i++) {
      const d = await db();
      try {
        return d.transaction(stores, mode);
      } catch (err) {
        if (i || !err || err.name !== 'InvalidStateError') throw err;
        try { d.close(); } catch {}
        dbp = null;
      }
    }
  }
  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const txDone = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error); });

  async function getAllMeta() {
    return reqP((await tx('meta')).objectStore('meta').getAll());
  }
  async function putMeta(rec) {
    const t = await tx('meta', 'readwrite');
    t.objectStore('meta').put(rec);
    await txDone(t);
  }
  async function getBlob(store, id) {
    const rec = await reqP((await tx(store)).objectStore(store).get(id));
    return rec && rec.blob;
  }
  // extra: バックアップからの読み込み時に引き継ぐ項目 { name, added, tags, memo }
  async function addPhoto(file, thumb, sig, date, extra = {}) {
    const t = await tx(['meta', 'thumbs', 'photos'], 'readwrite');
    const rec = { sig, added: extra.added || Date.now(), date };
    if (extra.tags && extra.tags.length) rec.tags = extra.tags;
    if (extra.memo) rec.memo = extra.memo;
    rec.id = await reqP(t.objectStore('meta').add(rec));
    t.objectStore('thumbs').put({ id: rec.id, blob: thumb });
    t.objectStore('photos').put({ id: rec.id, blob: file, name: extra.name || file.name || '' });
    await txDone(t);
    return rec;
  }
  async function deletePhotos(idList) {
    const delIn = async (stores) => {
      const t = await tx(stores, 'readwrite');
      for (const id of idList) for (const st of stores) t.objectStore(st).delete(id);
      await txDone(t);
    };
    try {
      await delIn(['meta', 'thumbs', 'photos']);
    } catch (err) {
      // まとめて消せなかったら（壊れたデータなど）、まず一覧から消し、写真・サムネイルは消せるものだけ消す
      console.warn('delete failed, retrying per store', err);
      await delIn(['meta']);
      for (const st of ['thumbs', 'photos']) await delIn([st]).catch((e) => console.warn('delete', st, e));
    }
  }

  /* ================= EXIF ================= */
  // JPEG の Exif (APP1) を読む軽量パーサ。{ ifd0, exif, gps } を返す。
  async function readExif(blob) {
    try {
      const v = new DataView(await blob.slice(0, 256 * 1024).arrayBuffer());
      if (v.getUint16(0) !== 0xFFD8) return null;
      let o = 2;
      while (o + 10 < v.byteLength) {
        const marker = v.getUint16(o);
        if ((marker & 0xFF00) !== 0xFF00 || marker === 0xFFDA) return null;
        const len = v.getUint16(o + 2);
        if (marker === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return readTiff(v, o + 10);
        o += 2 + len;
      }
    } catch { /* 読めなければ null */ }
    return null;
  }
  const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  function readTiff(v, t) {
    const le = v.getUint16(t) === 0x4949;
    const u16 = (p) => v.getUint16(p, le);
    const u32 = (p) => v.getUint32(p, le);
    const value = (e) => {
      const type = u16(e + 2), count = u32(e + 4);
      const size = (TYPE_SIZE[type] || 1) * count;
      const p = size <= 4 ? e + 8 : t + u32(e + 8);
      if (p + size > v.byteLength) return undefined;
      const arr = [];
      for (let i = 0; i < count && i < 64; i++) {
        switch (type) {
          case 2: { // ASCII は文字列で返す
            let s = '';
            for (let j = 0; j < count; j++) { const c = v.getUint8(p + j); if (!c) break; s += String.fromCharCode(c); }
            try { s = decodeURIComponent(escape(s)); } catch {}
            return s.trim();
          }
          case 1: case 7: arr.push(v.getUint8(p + i)); break;
          case 3: arr.push(u16(p + i * 2)); break;
          case 4: arr.push(u32(p + i * 4)); break;
          case 9: arr.push(v.getInt32(p + i * 4, le)); break;
          case 5: { const d = u32(p + i * 8 + 4); arr.push(d ? u32(p + i * 8) / d : 0); break; }
          case 10: { const d = v.getInt32(p + i * 8 + 4, le); arr.push(d ? v.getInt32(p + i * 8, le) / d : 0); break; }
          default: return undefined;
        }
      }
      return arr.length === 1 ? arr[0] : arr;
    };
    const ifd = (off) => {
      const out = {};
      if (!off || t + off + 2 > v.byteLength) return out;
      const n = u16(t + off);
      for (let i = 0; i < n; i++) {
        const e = t + off + 2 + i * 12;
        if (e + 12 > v.byteLength) break;
        out[u16(e)] = value(e);
      }
      return out;
    };
    const ifd0 = ifd(u32(t + 4));
    return { ifd0, exif: ifd(ifd0[0x8769]), gps: ifd(ifd0[0x8825]) };
  }
  function exifTime(x) {
    const s = x && (x.exif[0x9003] || x.exif[0x9004] || x.ifd0[0x0132]);
    const m = typeof s === 'string' && s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (!m || m[1] === '0000') return null;
    const d = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
    return Number.isFinite(d) ? d : null;
  }
  const exifDate = async (blob) => exifTime(await readExif(blob));

  /* ================= 日付の表示 ================= */
  const WD = ['日', '月', '火', '水', '木', '金', '土'];
  const monthKey = (t) => { const d = new Date(t); return d.getFullYear() * 100 + d.getMonth(); };
  const EN_DATE = new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const EN_MONTH_ONLY = new Intl.DateTimeFormat('en-US', { month: 'long' });
  const yearLabel = (y) => (lang === 'en' ? `${y}` : `${y}年`);
  const monthOnly = (x) => { const d = new Date(x); return lang === 'en' ? EN_MONTH_ONLY.format(d) : `${d.getMonth() + 1}月`; };
  const fullDate = (x) => { const d = new Date(x); return lang === 'en' ? EN_DATE.format(d) : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WD[d.getDay()]}曜日`; };
  const timeStr = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

  /* ================= 状態 ================= */
  let all = [];               // 全写真 { id, date }
  let items = [];             // 表示中（タグで絞り込み・並び順適用済み）
  let ids = [];               // items の id だけ
  const metaById = new Map();
  const sigs = new Set();     // 重複取り込み防止
  const cells = new Map();    // id -> cell element
  const thumbUrls = new Map();// id -> objectURL
  let selecting = false;
  const selected = new Set();

  // 並び順: 'asc' = 古い順 / 'desc' = 新しい順（端末に記憶）
  // 'added' = 取り込み順（新しく取り込んだ写真から。年・月も取り込んだ日でまとめる）
  let order = ['desc', 'added'].includes(localStorage.getItem('order')) ? localStorage.getItem('order') : 'asc';
  // タグ
  // タグの一覧は端末(localStorage)に保存。写真ごとのタグは IndexedDB の meta.tags
  // 初めて使うときはタグなし（自分で作る）
  let TAGS = (() => {
    try {
      const v = JSON.parse(localStorage.getItem('tagList'));
      if (Array.isArray(v)) return v.filter((x) => typeof x === 'string' && x);
    } catch {}
    return [];
  })();
  const saveTags = () => localStorage.setItem('tagList', JSON.stringify(TAGS));
  // 絞り込みの条件。tags: 選んだタグ（any = どれか含む / false = すべて含む）、untagged: タグ無し、memo: メモあり。
  // 基準に無い写真（newOnly）も重ねられる。何も選ばなければすべて
  const cond = { tags: [], any: false, untagged: false, memo: false };
  const tagsOf = (id) => (metaById.get(id) && metaById.get(id).tags) || [];

  // バックアップの基準: 保存・読み込みしたバックアップに入っている写真と、そのバックアップの履歴。
  // localStorage baseline: { at, sigs, photos: { sig: [撮影日時, ファイル名, バックアップの id…] }, backups: [{ id, file, at, dev, n, kind }] }
  // バックアップの manifest.ledger（と、以前の版向けの manifest.baseline）にも入れて端末をまたいで受け渡す。基準に無い写真が「新しい写真」
  const LEDGER_MAX_BACKUPS = 200;
  let ledger = (() => {
    try {
      const v = JSON.parse(localStorage.getItem('baseline') || 'null');
      if (v && Array.isArray(v.sigs)) {
        const L = { at: Number(v.at) || 0, sigs: new Set(), info: new Map(), backups: [] };
        for (const x of v.sigs) if (typeof x === 'string' && x) L.sigs.add(x);
        mergeInto(L, v.backups, v.photos && typeof v.photos === 'object' ? Object.entries(v.photos).map(([k, a]) => [k, ...(Array.isArray(a) ? a : [])]) : []);
        return L;
      }
    } catch {}
    return null;
  })();
  // backups: バックアップの記録の配列、photos: [sig, 撮影日時, ファイル名, ...バックアップの id] の配列
  function mergeInto(L, backups, photos) {
    if (Array.isArray(backups)) {
      const have = new Set(L.backups.map((x) => x.id));
      for (const r of backups) {
        if (!r || typeof r.id !== 'string' || have.has(r.id)) continue;
        have.add(r.id);
        L.backups.push({ id: r.id, file: String(r.file || ''), at: Number(r.at) || 0, dev: String(r.dev || ''), n: Number(r.n) || 0, kind: r.kind === 'new' ? 'new' : 'full' });
      }
      L.backups.sort((a, b) => a.at - b.at);
      if (L.backups.length > LEDGER_MAX_BACKUPS) L.backups.splice(0, L.backups.length - LEDGER_MAX_BACKUPS);
    }
    for (const a of photos || []) {
      if (!Array.isArray(a) || typeof a[0] !== 'string' || !a[0]) continue;
      const sig = a[0];
      L.sigs.add(sig);
      let it = L.info.get(sig);
      if (!it) L.info.set(sig, (it = { d: 0, nm: '', b: new Set() }));
      if (!it.d && Number(a[1])) it.d = Number(a[1]);
      if (!it.nm && typeof a[2] === 'string') it.nm = a[2].slice(0, 200);
      for (const id of a.slice(3)) if (typeof id === 'string' && id) it.b.add(id);
    }
  }
  const ledgerPhotos = (L) => [...L.sigs].map((sig) => { const it = L.info.get(sig); return it ? [sig, it.d, it.nm, ...it.b] : [sig, 0, '']; });
  const saveLedger = () => {
    try { localStorage.setItem('baseline', JSON.stringify({ at: ledger.at, sigs: [...ledger.sigs], photos: Object.fromEntries(ledgerPhotos(ledger).map((a) => [a[0], a.slice(1)])), backups: ledger.backups })); } catch {}
  };
  function addToLedger(backups, photos, at = Date.now()) {
    if (!ledger) ledger = { at: 0, sigs: new Set(), info: new Map(), backups: [] };
    mergeInto(ledger, backups, photos);
    ledger.at = at;
    saveLedger();
  }
  // 端末の種類（履歴に「どの端末で書き出したか」を出す）
  const deviceKind = () => /iPhone/.test(navigator.userAgent) ? 'iPhone'
    : (/iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) ? 'iPad'
    : /Macintosh/.test(navigator.userAgent) ? 'Mac' : /Android/.test(navigator.userAgent) ? 'Android' : 'PC';
  const isNew = (id) => { const m = metaById.get(id); return !!m && !(ledger && ledger.sigs.has(m.sig)); };
  let newOnly = false;        // 基準に無い写真だけを表示中
  const condOn = () => !!(cond.tags.length || cond.untagged || cond.memo || newOnly);
  // 展示室: 写真を選んで飾り、好きな順に並べる部屋（localStorage rooms: [{ id, name, sigs, at }]。写真は sig で持つので端末・バックアップをまたいでも同じ）
  let ROOMS = (() => {
    try {
      const v = JSON.parse(localStorage.getItem('rooms') || '[]');
      if (Array.isArray(v)) return v.filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string')
        .map((r) => ({ id: r.id, name: r.name.slice(0, 40), sigs: Array.isArray(r.sigs) ? [...new Set(r.sigs.filter((x) => typeof x === 'string' && x))] : [], at: Number(r.at) || 0 }));
    } catch {}
    return [];
  })();
  const saveRooms = () => { try { localStorage.setItem('rooms', JSON.stringify(ROOMS)); } catch {} };
  const roomById = (id) => ROOMS.find((r) => r.id === id) || null;
  let activeRoom = null;      // 表示中の展示室の id（null = すべての写真）
  let reorder = null;         // 並べ替え中: 押した順の写真の id
  // 展示室の記録を足し合わせる（バックアップの読み込み）。同じ id なら、無い写真を後ろに足す
  function mergeRooms(list) {
    if (!Array.isArray(list)) return 0;
    let n = 0;
    for (const r of list) {
      if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') continue;
      const sg = Array.isArray(r.sigs) ? r.sigs.filter((x) => typeof x === 'string' && x) : [];
      const have = roomById(r.id);
      if (have) { const set = new Set(have.sigs); for (const x of sg) if (!set.has(x)) { have.sigs.push(x); set.add(x); } }
      else { ROOMS.push({ id: r.id, name: r.name.slice(0, 40), sigs: [...new Set(sg)], at: Number(r.at) || Date.now() }); n++; }
    }
    saveRooms();
    return n;
  }
  const clearCond = () => { cond.tags = []; cond.untagged = false; cond.memo = false; newOnly = false; };
  const matches = (id) => {
    const tg = tagsOf(id);
    if (cond.tags.length && !(cond.any ? cond.tags.some((t) => tg.includes(t)) : cond.tags.every((t) => tg.includes(t)))) return false;
    if (cond.untagged && tg.length) return false;
    if (cond.memo && !((metaById.get(id) || {}).memo)) return false;
    if (newOnly && !isNew(id)) return false;
    return true;
  };
  // 条件の短い名前（件数の表示用）
  const condLabel = () => [
    cond.tags.length ? cond.tags.map((t) => `#${t}`).join(cond.any ? ' / ' : ' + ') : '',
    cond.untagged ? T('untagged') : '', cond.memo ? T('hasMemo') : '', newOnly ? T('newOnly') : '',
  ].filter(Boolean).join(' · ');
  // 一覧のまとめ方に使う日時: 取り込み順なら取り込んだ日時、ほかは撮影日時
  const groupTime = (it) => (order === 'added' ? ((metaById.get(it.id) || {}).added || it.date) : it.date);

  const sortItems = () => {
    if (activeRoom && !roomById(activeRoom)) { activeRoom = null; reorder = null; }
    if (activeRoom) {
      // 展示室: 部屋の並び順のまま（端末に無い写真は飛ばす）
      const byId = new Map(all.map((x) => [x.id, x]));
      const bySig = new Map();
      for (const m of metaById.values()) bySig.set(m.sig, m.id);
      items = roomById(activeRoom).sigs.map((x) => byId.get(bySig.get(x))).filter(Boolean);
      ids = items.map((x) => x.id);
      return;
    }
    if (order === 'added') all.sort((a, b) => groupTime(b) - groupTime(a) || b.id - a.id); // 新しく取り込んだ順
    else {
      const dir = order === 'asc' ? 1 : -1;
      all.sort((a, b) => dir * (a.date - b.date || a.id - b.id));
    }
    items = condOn() ? all.filter((x) => matches(x.id)) : all.slice();
    ids = items.map((x) => x.id);
  };

  /* ================= グリッド ================= */
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = +e.target.dataset.id;
      if (e.isIntersecting) loadThumb(id, e.target);
      else unloadThumb(id, e.target);
    }
  }, { rootMargin: '1200px 0px' });

  async function loadThumb(id, cell) {
    if (thumbUrls.has(id)) return;
    thumbUrls.set(id, null); // 読み込み中
    const blob = await getBlob('thumbs', id).catch(() => null);
    if (!thumbUrls.has(id) || !blob) { thumbUrls.delete(id); return; }
    const url = URL.createObjectURL(blob);
    thumbUrls.set(id, url);
    const img = cell.firstChild;
    img.onload = () => img.classList.add('loaded');
    img.src = url;
  }
  function unloadThumb(id, cell) {
    const url = thumbUrls.get(id);
    thumbUrls.delete(id);
    if (url) {
      const img = cell.firstChild;
      img.classList.remove('loaded');
      img.removeAttribute('src');
      URL.revokeObjectURL(url);
    }
  }

  function makeCell(id) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.id = id;
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    cell.appendChild(img);
    if (selected.has(id)) cell.classList.add('sel'); // 折り畳みで作り直したときも選択を保つ
    cells.set(id, cell);
    io.observe(cell);
    return cell;
  }

  function removeCell(id) {
    const cell = cells.get(id);
    if (!cell) return;
    io.unobserve(cell);
    unloadThumb(id, cell);
    cell.remove();
    cells.delete(id);
  }

  // 年 → 月の 2 段で並べ、それぞれ折り畳める。初めは先頭の年と、その先頭の月だけ開く。
  // 並び順やタグの絞り込みを変えたら resetFold() で初めの状態に戻す（新しい先頭が開く）。
  // 折り畳んだ月のセルは作らず、作ってあったものは片付ける（サムネイルの objectURL も解放）
  const foldOpen = new Map(); // 'y2026' / 'm202610' -> 開閉（無ければ初めの状態）
  const resetFold = () => foldOpen.clear();
  const isOpen = (k, first) => (foldOpen.has(k) ? foldOpen.get(k) : first);
  const foldHead = (tag, cls, k, open, label, n) => {
    const h = document.createElement(tag);
    h.className = cls;
    const b = document.createElement('button');
    b.className = 'fold';
    b.dataset.fold = k;
    b.setAttribute('aria-expanded', open);
    b.innerHTML = '<span></span><small></small>';
    b.firstChild.textContent = label;
    b.lastChild.textContent = T('monthCount', n);
    h.appendChild(b);
    return h;
  };
  function render() {
    if (activeRoom) { yearIndex.hidden = true; renderRoom(); return; }
    roomBar.hidden = true;
    const frag = document.createDocumentFragment();
    // 年 → 月にまとめる（items は並び順どおり）
    const years = [];
    for (const it of items) {
      const gt = groupTime(it), d = new Date(gt), y = d.getFullYear(), m = monthKey(gt);
      let Y = years[years.length - 1];
      if (!Y || Y.y !== y) years.push((Y = { y, months: [], n: 0 }));
      let M = Y.months[Y.months.length - 1];
      if (!M || M.k !== m) Y.months.push((M = { k: m, date: gt, list: [] }));
      M.list.push(it.id); Y.n++;
    }
    renderYearIndex(years);
    const shown = new Set();
    years.forEach((Y, yi) => {
      const yk = 'y' + Y.y, yOpen = isOpen(yk, yi === 0);
      const ysec = document.createElement('section');
      ysec.className = 'year' + (yOpen ? ' open' : '');
      ysec.dataset.year = Y.y;
      ysec.appendChild(foldHead('h2', 'yhead', yk, yOpen, yearLabel(Y.y), Y.n));
      if (yOpen) {
        Y.months.forEach((M, mi) => {
          const mk = 'm' + M.k, mOpen = isOpen(mk, yi === 0 && mi === 0);
          const sec = document.createElement('section');
          sec.className = 'day' + (mOpen ? ' open' : '');
          sec.appendChild(foldHead('h3', 'mhead', mk, mOpen, monthOnly(M.date), M.list.length));
          if (mOpen) {
            const tiles = document.createElement('div');
            tiles.className = 'tiles';
            for (const id of M.list) { tiles.appendChild(cells.get(id) || makeCell(id)); shown.add(id); }
            sec.appendChild(tiles);
          }
          ysec.appendChild(sec);
        });
      }
      frag.appendChild(ysec);
    });
    for (const id of [...cells.keys()]) if (!shown.has(id)) removeCell(id);
    if (condOn() && !items.length && all.length) {
      const p = document.createElement('p');
      p.className = 'nomatch';
      p.textContent = (cond.tags.length === 1 && !cond.untagged && !cond.memo && !newOnly) ? T('noMatch', cond.tags[0]) : (newOnly && !cond.tags.length && !cond.untagged && !cond.memo) ? T('noNew') : T('noMatchCond');
      frag.appendChild(p);
    }
    grid.replaceChildren(frag);
    renderTagCloud();
    updateUI();
  }
  // 写真の年と月を開く（全画面から戻ったときなど）。開いていなかったら描き直して true
  // 展示室の表示: 年・月にまとめず、部屋の順にそのまま並べる
  function renderRoom() {
    const frag = document.createDocumentFragment();
    const sec = document.createElement('section');
    sec.className = 'room';
    const tiles = document.createElement('div');
    tiles.className = 'tiles';
    const shown = new Set();
    for (const id of ids) {
      const cell = cells.get(id) || makeCell(id);
      const k = reorder ? reorder.indexOf(id) : -1;
      let o = cell.querySelector('.ord');
      if (k >= 0) {
        if (!o) { o = document.createElement('b'); o.className = 'ord'; cell.appendChild(o); }
        o.textContent = k + 1;
      } else if (o) o.remove();
      tiles.appendChild(cell); shown.add(id);
    }
    sec.appendChild(tiles);
    frag.appendChild(sec);
    for (const id of [...cells.keys()]) if (!shown.has(id)) removeCell(id);
    if (!ids.length) {
      const p = document.createElement('p');
      p.className = 'nomatch';
      p.textContent = T('roomEmpty');
      frag.appendChild(p);
    }
    grid.replaceChildren(frag);
    tagCloud.hidden = true;
    renderRoomBar();
    updateUI();
  }
  // 年の目次: 年が 2 つ以上あるとき、一覧の上に年を並べる。押すとその年を開いて（月が全部閉じていれば先頭の月も）そこまで送る
  const yearIndex = $('#years');
  let yearFirstMonth = new Map();
  function renderYearIndex(years) {
    yearIndex.hidden = years.length < 2;
    yearFirstMonth = new Map(years.map((Y) => [Y.y, Y.months.map((M) => 'm' + M.k)]));
    if (yearIndex.hidden) { yearIndex.replaceChildren(); return; }
    yearIndex.replaceChildren(...years.map((Y, yi) => {
      const b = document.createElement('button');
      b.className = 'yj';
      b.dataset.year = Y.y;
      b.textContent = yearLabel(Y.y);
      b.classList.toggle('open', isOpen('y' + Y.y, yi === 0));
      return b;
    }));
  }
  yearIndex.addEventListener('click', (e) => {
    const b = e.target.closest('[data-year]');
    if (!b) return;
    const y = +b.dataset.year, ms = yearFirstMonth.get(y) || [];
    const first = grid.querySelector('.year');
    const firstY = first ? +first.dataset.year : NaN;
    foldOpen.set('y' + y, true);
    if (ms.length && !ms.some((k, mi) => isOpen(k, y === firstY && mi === 0))) foldOpen.set(ms[0], true);
    render();
    const sec = grid.querySelector(`.year[data-year="${y}"]`);
    // ヘッダーは上に貼り付くので、その下に年の見出しが来るように送る（スクロールするのは body）
    if (sec) document.body.scrollTo({ top: document.body.scrollTop + sec.getBoundingClientRect().top - $('#bar').getBoundingClientRect().bottom, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  function reveal(id) {
    const it = items.find((x) => x.id === id);
    if (!it || cells.has(id)) return false;
    foldOpen.set('y' + new Date(groupTime(it)).getFullYear(), true);
    foldOpen.set('m' + monthKey(groupTime(it)), true);
    render();
    return true;
  }

  /* ================= タグクラウド ================= */
  const tagCloud = $('#tagcloud');
  function tagCounts() {
    const c = Object.fromEntries(TAGS.map((t) => [t, 0]));
    for (const it of all) for (const t of tagsOf(it.id)) if (t in c) c[t]++;
    return c;
  }
  let cloudEdit = false; // タグクラウドの編集中（名前の変更・削除）
  let cloudOpen = false; // タグが多いとき、全部を表示中
  const CLOUD_MAX = 10; // これを超えるタグは「ほか N 個を表示」でたたむ
  function renderTagCloud() {
    if (activeRoom) { tagCloud.hidden = true; return; }
    tagCloud.hidden = all.length === 0; // 写真があれば出す（タグが無いうちは「新しいタグ」だけ）
    if (tagCloud.hidden) return;
    if (!TAGS.length) cloudEdit = false;
    tagCloud.classList.toggle('editing', cloudEdit);
    const c = tagCounts();
    const max = Math.max(1, ...Object.values(c));
    tagCloud.replaceChildren();
    const mk = (tag, label, n, size, on = false, act = null) => {
      const b = document.createElement('button');
      b.className = 'tag' + (act ? ' tagspec' : '') + (on && !cloudEdit ? ' on' : '');
      if (tag) b.dataset.tag = tag;
      if (act) b.dataset.act = act;
      b.style.fontSize = `${size}px`;
      b.setAttribute('aria-pressed', on && !cloudEdit ? 'true' : 'false');
      b.innerHTML = '<span></span><small></small>' + (cloudEdit && tag ? '<b class="del"></b>' : '');
      b.firstChild.textContent = label;
      b.children[1].textContent = n;
      if (cloudEdit && tag) b.lastChild.textContent = T('del');
      tagCloud.appendChild(b);
    };
    if (!cloudEdit) {
      // すべて・タグ無し・メモあり・基準に無い写真（条件として重ねられる）
      mk(null, T('all'), all.length, 14, !condOn(), 'all');
      if (TAGS.length) mk(null, T('untagged'), all.filter((x) => !tagsOf(x.id).length).length, 13, cond.untagged, 'untagged');
      const nMemo = all.filter((x) => (metaById.get(x.id) || {}).memo).length;
      if (nMemo || cond.memo) mk(null, T('hasMemo'), nMemo, 13, cond.memo, 'memo');
      const nNew = (ledger && ledger.sigs.size) ? all.filter((x) => isNew(x.id)).length : 0;
      if (nNew || newOnly) mk(null, T('newOnly'), nNew, 13, newOnly, 'newOnly');
    }
    // 枚数が多いタグほど大きく表示
    // タグが多いときは最初の 10 個だけ（絞り込み中のタグは必ず出す）。編集中は全部
    const fold = !cloudEdit && !cloudOpen && TAGS.length > CLOUD_MAX;
    let shown = fold ? TAGS.slice(0, CLOUD_MAX) : TAGS;
    if (fold) shown = [...shown, ...cond.tags.filter((t) => !shown.includes(t))];
    for (const t of shown) mk(t, `#${t}`, c[t], Math.round(13 + 9 * (c[t] / max)), cond.tags.includes(t));
    const act = (name, label, icon) => {
      const b = document.createElement('button');
      b.className = 'tag tagact2';
      b.dataset.act = name;
      b.innerHTML = (icon ? '<svg aria-hidden="true"><use href="#i-plus"/></svg>' : '') + '<span></span>';
      b.lastChild.textContent = label;
      tagCloud.appendChild(b);
    };
    if (!cloudEdit && cond.tags.length > 1) act('anyAll', T(cond.any ? 'matchAny' : 'matchAll'));
    if (!cloudEdit && TAGS.length > CLOUD_MAX) {
      if (fold) act('more', T('moreTags', TAGS.length - shown.length));
      else act('less', T('lessTags'));
    }
    if (cloudEdit) {
      const p = document.createElement('span');
      p.className = 'taghint';
      p.textContent = T('tagEditHint');
      tagCloud.appendChild(p);
      act('done', T('done'));
    } else {
      act('new', T('newTag'), true);
      if (TAGS.length) act('edit', T('edit'));
    }
  }
  tagCloud.addEventListener('click', async (e) => {
    const b = e.target.closest('.tag');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'new') {
      const t = askNewTag();
      if (!t) return;
      renderTagCloud();
      showToast(T('tagCreated', t));
      hideToast(2400);
      return;
    }
    if (a === 'edit' || a === 'done') { cloudEdit = a === 'edit'; renderTagCloud(); return; }
    if (a === 'more' || a === 'less') { cloudOpen = a === 'more'; renderTagCloud(); return; }
    const t = b.dataset.tag || null;
    if (cloudEdit) {
      if (!t) return;
      if (e.target.closest('.del')) await deleteTag(t); else await renameTag(t);
      renderTagCloud();
      return;
    }
    if (a === 'all') clearCond();
    else if (a === 'untagged') { cond.untagged = !cond.untagged; if (cond.untagged) cond.tags = []; }
    else if (a === 'memo') cond.memo = !cond.memo;
    else if (a === 'newOnly') newOnly = !newOnly;
    else if (a === 'anyAll') cond.any = !cond.any;
    else if (t) { cond.tags = cond.tags.includes(t) ? cond.tags.filter((x) => x !== t) : [...cond.tags, t]; cond.untagged = false; }
    else return;
    sortItems();
    resetFold();
    render();
    document.body.scrollTo({ top: 0 }); // スクロールするのは body（style.css の html / body）
  });

  async function setTag(idList, tag, on) {
    for (const id of idList) {
      const m = metaById.get(id);
      if (!m) continue;
      const tags = new Set(m.tags || []);
      if (on) tags.add(tag); else tags.delete(tag);
      m.tags = TAGS.filter((t) => tags.has(t));
      await putMeta(m).catch(() => {});
    }
  }
  // 新しいタグを作る（名前を入力）。作ったタグ名を返す
  const cleanTag = (name) => name.replace(/^[#＃\s]+/, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  function askNewTag() {
    let name = prompt(T('newTagPrompt'));
    if (name == null) return null;
    name = cleanTag(name);
    if (!name) return null;
    if (!TAGS.includes(name)) { TAGS.push(name); saveTags(); }
    return name;
  }

  // タグの名前を変える（同じ名前のタグがあれば、確認してまとめる）
  async function renameTag(t) {
    let name = prompt(T('renameTagPrompt', t), t);
    if (name == null) return false;
    name = cleanTag(name);
    if (!name || name === t) return false;
    const merge = TAGS.includes(name);
    if (merge && !confirm(T('mergeTagConfirm', t, name))) return false;
    TAGS = merge ? TAGS.filter((x) => x !== t) : TAGS.map((x) => (x === t ? name : x));
    saveTags();
    for (const it of all) {
      const m = metaById.get(it.id);
      if (!m || !(m.tags || []).includes(t)) continue;
      const tags = new Set(m.tags.map((x) => (x === t ? name : x)));
      m.tags = TAGS.filter((x) => tags.has(x));
      await putMeta(m).catch(() => {});
    }
    cond.tags = [...new Set(cond.tags.map((x) => (x === t ? name : x)))];
    sortItems();
    render();
    if (!viewer.hidden) renderViewerTags();
    showToast(T('tagRenamed', t, name));
    hideToast(2000);
    return true;
  }

  // タグを削除（付いている写真からも外す）
  async function deleteTag(t) {
    const using = all.filter((x) => tagsOf(x.id).includes(t)).map((x) => x.id);
    if (!confirm(STR[lang].delTagConfirm(t, using.length))) return false;
    await setTag(using, t, false);
    TAGS = TAGS.filter((x) => x !== t);
    saveTags();
    cond.tags = cond.tags.filter((x) => x !== t);
    sortItems();
    render();
    if (!viewer.hidden) renderViewerTags();
    return true;
  }

  // タグメニュー（選択モード・全画面で共通）: タグ一覧 + 新しいタグ + 編集
  const TAG_SEARCH_MIN = 8; // タグがこの数以上あれば、メニューの上に検索欄を出す
  function fillTagMenu(menu, stateOf) {
    const editing = menu.dataset.edit === '1';
    menu.replaceChildren();
    if (TAGS.length >= TAG_SEARCH_MIN) {
      const q = document.createElement('input');
      q.type = 'search';
      q.className = 'tagsearch';
      q.placeholder = T('tagSearch');
      q.value = menu.dataset.q || '';
      q.setAttribute('autocomplete', 'off');
      menu.appendChild(q);
    }
    for (const t of TAGS) {
      const b = document.createElement('button');
      b.className = 'tagopt ' + (editing ? 'editing' : stateOf(t));
      b.dataset.tag = t;
      b.innerHTML = '<i></i><span></span>' + (editing ? '<b class="del"></b>' : '');
      if (editing) b.lastChild.textContent = T('del');
      b.querySelector('span').textContent = `#${t}`;
      menu.appendChild(b);
    }
    if (!TAGS.length) {
      const p = document.createElement('p');
      p.className = 'tagnone';
      p.textContent = T('noTags');
      menu.appendChild(p);
    } else {
      const p = document.createElement('p');
      p.className = 'tagnone tagnomatch';
      p.textContent = T('noTagMatch');
      menu.appendChild(p);
    }
    const foot = document.createElement('div');
    foot.className = 'tagfoot';
    foot.innerHTML = '<button class="tagact" data-act="new"><svg><use href="#i-plus"/></svg><span></span></button><button class="tagact" data-act="edit"></button>';
    foot.firstChild.lastChild.textContent = T('newTag');
    foot.lastChild.textContent = T(editing ? 'done' : 'edit');
    if (editing) foot.firstChild.hidden = true;
    menu.appendChild(foot);
    filterTagMenu(menu);
  }
  // 検索欄の文字を含むタグだけ表示（描き直さずに隠すだけなので、入力中のキーボードは閉じない）
  function filterTagMenu(menu) {
    const q = (menu.dataset.q || '').trim().toLowerCase();
    let shown = 0;
    for (const b of menu.querySelectorAll('.tagopt')) {
      const hit = !q || b.dataset.tag.toLowerCase().includes(q);
      b.hidden = !hit;
      if (hit) shown++;
    }
    const none = menu.querySelector('.tagnomatch');
    if (none) none.hidden = shown > 0 || !TAGS.length;
  }
  for (const m of [$('#tagMenu'), $('#vtagMenu')]) {
    m.addEventListener('input', (e) => {
      if (!e.target.classList.contains('tagsearch')) return;
      m.dataset.q = e.target.value;
      filterTagMenu(m);
    });
  }
  // メニュー内のクリック: toggle(t, forceOn) でタグを付け外し、rerender() で描き直す
  async function onTagMenuClick(menu, e, toggle, rerender) {
    const act = e.target.closest('.tagact');
    if (act) {
      if (act.dataset.act === 'edit') {
        menu.dataset.edit = menu.dataset.edit === '1' ? '' : '1';
      } else {
        const t = askNewTag();
        if (t) await toggle(t, true); // 作ったタグはそのまま付ける
        renderTagCloud();
      }
      rerender();
      return;
    }
    const b = e.target.closest('.tagopt');
    if (!b) return;
    if (menu.dataset.edit === '1') {
      if (e.target.closest('.del')) await deleteTag(b.dataset.tag); else await renameTag(b.dataset.tag);
      rerender();
      return;
    }
    await toggle(b.dataset.tag);
    rerender();
  }

  let renderQueued = false;
  const queueRender = () => {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => { renderQueued = false; render(); });
  };

  function updateUI() {
    const n = all.length;
    countEl.textContent = !n ? T('stored') : activeRoom ? T('roomCountHdr', (roomById(activeRoom) || {}).name || '', ids.length) : condOn() ? T('condCount', condLabel(), ids.length, n) : T('photos', n);
    empty.hidden = n > 0;
    selectBtn.hidden = n === 0;
    sizeBtn.hidden = n === 0 || selecting;
    sortBtn.hidden = n === 0 || selecting || !!activeRoom;
    roomSelBtn.hidden = !selecting;
    roomSelBtn.disabled = selected.size === 0;
    roomSelBtn.lastChild.textContent = T(activeRoom ? 'roomUnsel' : 'roomSel');
    if (!selecting || !selected.size) roomMenu.hidden = true;
    tagSelBtn.hidden = !selecting;
    tagSelBtn.disabled = selected.size === 0;
    if (!selecting || !selected.size) tagMenu.hidden = true;
    if (n === 0 && selecting) toggleSelect(false);
    deleteSelBtn.disabled = selected.size === 0;
    deleteSelBtn.lastChild.textContent = selected.size ? T('delN', selected.size) : T('del');
  }

  grid.addEventListener('click', (e) => {
    const fold = e.target.closest('[data-fold]');
    if (fold) {
      foldOpen.set(fold.dataset.fold, fold.getAttribute('aria-expanded') !== 'true');
      render();
      return;
    }
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const id = +cell.dataset.id;
    if (reorder) {
      reorder = reorder.includes(id) ? reorder.filter((x) => x !== id) : [...reorder, id];
      renderRoom();
      return;
    }
    if (selecting) {
      if (selected.has(id)) { selected.delete(id); cell.classList.remove('sel'); }
      else { selected.add(id); cell.classList.add('sel'); }
      updateUI();
    } else {
      openViewer(ids.indexOf(id));
    }
  });

  // 表示サイズ切替（3段階、端末に記憶）
  let sizeIdx = +(localStorage.getItem('cellSize') ?? 1);
  if (!(sizeIdx in CELL_SIZES)) sizeIdx = 1;
  const applySize = () => {
    const sizes = phoneMQ.matches ? CELL_SIZES_PHONE : CELL_SIZES;
    document.documentElement.style.setProperty('--cell', `${sizes[sizeIdx]}px`);
  };
  applySize();
  phoneMQ.addEventListener('change', applySize);
  sizeBtn.addEventListener('click', () => {
    sizeIdx = (sizeIdx + 1) % CELL_SIZES.length;
    localStorage.setItem('cellSize', sizeIdx);
    applySize();
  });

  // 並び順切替
  const applyOrderLabel = () => {
    sortBtn.lastChild.textContent = T(order === 'added' ? 'orderAdded' : order);
    sortBtn.classList.toggle('desc', order !== 'asc');
  };
  applyOrderLabel();
  sortBtn.addEventListener('click', () => {
    order = order === 'asc' ? 'desc' : order === 'desc' ? 'added' : 'asc';
    localStorage.setItem('order', order);
    applyOrderLabel();
    sortItems();
    resetFold();
    render();
    document.body.scrollTo({ top: 0 }); // スクロールするのは body（style.css の html / body）
  });

  /* ================= 選択・削除 ================= */
  function toggleSelect(on = !selecting) {
    if (on && reorder) { reorder = null; renderRoom(); }
    selecting = on;
    document.body.classList.toggle('selecting', on);
    selectBtn.textContent = T(on ? 'cancel' : 'select');
    moreBtn.hidden = on;
    wideActs.hidden = on;
    moreMenu.hidden = true;
    deleteSelBtn.hidden = !on;
    $('#addBtn').hidden = on;
    if (!on) {
      for (const id of selected) cells.get(id)?.classList.remove('sel');
      selected.clear();
    }
    updateUI();
  }
  selectBtn.addEventListener('click', () => toggleSelect());

  async function removeIds(list) {
    try {
      await deletePhotos(list);
    } catch (err) {
      console.error('delete failed', err);
      showToast(T('deleteFailed', (err && (err.name || err.message)) || '?'));
      hideToast(6000);
      return false;
    }
    const del = new Set(list);
    for (const id of list) {
      const m = metaById.get(id);
      if (m) sigs.delete(m.sig);
      metaById.delete(id);
      removeCell(id);
      selected.delete(id);
    }
    all = all.filter((x) => !del.has(x.id));
    sortItems();
    render();
    return true;
  }

  // 選択した写真にまとめてタグを付ける / 外す
  function renderTagMenu() {
    const sel = [...selected];
    fillTagMenu(tagMenu, (t) => {
      const n = sel.filter((id) => tagsOf(id).includes(t)).length;
      return n && n === sel.length ? 'on' : n ? 'some' : '';
    });
  }
  tagSelBtn.addEventListener('click', () => {
    tagMenu.hidden = !tagMenu.hidden;
    tagMenu.dataset.edit = '';
    tagMenu.dataset.q = '';
    if (!tagMenu.hidden) renderTagMenu();
  });
  tagMenu.addEventListener('click', (e) => onTagMenuClick(tagMenu, e, async (t, forceOn) => {
    const sel = [...selected];
    const allHave = sel.every((id) => tagsOf(id).includes(t));
    const on = forceOn ?? !allHave; // 全部に付いていれば外す、そうでなければ付ける
    await setTag(sel, t, on);
    if (condOn()) { sortItems(); render(); } else renderTagCloud();
    showToast(STR[lang].tagged(sel.length, t, on));
    hideToast(1600);
  }, renderTagMenu));
  document.addEventListener('click', (e) => {
    // 描き直しで要素が入れ替わっても判定できるよう composedPath を使う
    const inside = e.composedPath().some((n) => n.id === 'tagMenu' || n.id === 'tagSelBtn');
    if (!tagMenu.hidden && !inside) tagMenu.hidden = true;
  });

  deleteSelBtn.addEventListener('click', async () => {
    if (!selected.size) return;
    if (!confirm(T('delSelConfirm', selected.size))) return;
    if (await removeIds([...selected])) toggleSelect(false);
  });

  /* ================= 取り込み ================= */
  async function makeThumb(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      const scale = Math.min(1, THUMB_SIZE / Math.min(w, h));
      const cw = Math.max(1, Math.round(w * scale));
      const ch = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, cw, ch);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', THUMB_QUALITY));
      canvas.width = canvas.height = 0; // メモリ解放(Safari)
      if (!blob) throw new Error('toBlob failed');
      return blob;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  let toastTimer;
  function showToast(text, ratio) {
    clearTimeout(toastTimer);
    $('#toastActs').hidden = true; // 「保存」ボタンは askToSave のときだけ
    toast.hidden = false;
    toastText.textContent = text;
    toastBar.style.display = ratio == null ? 'none' : '';
    if (ratio != null) toastBar.style.width = `${ratio * 100}%`;
  }
  const hideToast = (ms) => { toastTimer = setTimeout(() => { toast.hidden = true; }, ms); };

  async function importFiles(fileList) {
    const files = [...fileList].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif|avif)$/i.test(f.name));
    if (!files.length) return;

    let done = 0, added = 0, skipped = 0, failed = 0;
    const tick = () => showToast(T('loading', done, files.length), done / files.length);
    tick();

    for (const file of files) {
      const sig = `${file.name}|${file.size}|${file.lastModified}`;
      if (sigs.has(sig)) { skipped++; done++; tick(); continue; }
      try {
        const [thumb, date] = await Promise.all([makeThumb(file), exifDate(file)]);
        const rec = await addPhoto(file, thumb, sig, date || file.lastModified || Date.now());
        sigs.add(sig);
        metaById.set(rec.id, rec);
        all.push({ id: rec.id, date: rec.date });
        sortItems();
        queueRender();
        added++;
      } catch (err) {
        console.warn('import failed', file.name, err);
        failed++;
      }
      done++; tick();
    }

    let msg = added ? T('added', added) : T('noneAdded');
    if (skipped) msg += T('dup', skipped);
    if (failed) msg += T('failed', failed);
    showToast(msg, 1);
    hideToast(2800);

    // ストレージが自動削除されにくくなるよう永続化を要求
    if (added && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  for (const input of [$('#fileInput'), $('#fileInput2')]) {
    input.addEventListener('change', () => { const f = input.files; importFiles(f).finally(() => { input.value = ''; }); });
  }

  /* ================= ビューア ================= */
  let index = 0;
  const fullUrls = new Map(); // id -> objectURL (前後3枚分のみ保持)
  const slides = () => track.children; // [prev, cur, next]

  // 全画面の額縁: 写真の実際の表示範囲に合わせて、唐草の額縁を描く（絵は CSS の .slide::before / ::after）
  let vmat = 0, fb = 0;
  function frameSlide(slide) {
    const img = slide.firstElementChild;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const cw = img.clientWidth, ch = img.clientHeight;
    if (!img.getAttribute('src') || !iw || !ih || !cw || !ch) { slide.classList.remove('framed'); return; }
    const s = Math.min(cw / iw, ch / ih);
    const st = slide.style;
    st.setProperty('--pw', `${Math.round(iw * s)}px`);
    st.setProperty('--ph', `${Math.round(ih * s)}px`);
    st.setProperty('--fx', `${img.offsetLeft + cw / 2}px`);
    st.setProperty('--fy', `${img.offsetTop + ch / 2}px`);
    // 辺の中央の飾りは、四隅の飾り（4 単位ずつ）とぶつからない長さのときだけ出す
    const pad = 2 * (vmat + fb);
    slide.classList.toggle('fr-nw', iw * s + pad < fb * 15);
    slide.classList.toggle('fr-nh', ih * s + pad < fb * 15);
    slide.classList.add('framed');
  }
  function frameAll() {
    const short = Math.min(innerWidth, innerHeight);
    vmat = Math.round(Math.min(10, Math.max(5, short * 0.008)));
    fb = Math.round(Math.min(46, Math.max(22, short * 0.045))); // 額縁の帯の幅
    viewer.style.setProperty('--vmat', `${vmat}px`);
    viewer.style.setProperty('--fb', `${fb}px`);
    for (const sl of slides()) frameSlide(sl);
  }
  for (const sl of slides()) {
    const img = sl.firstElementChild;
    img.addEventListener('load', () => frameSlide(sl));
    img.addEventListener('error', () => sl.classList.remove('framed'));
  }
  // 回転したとき: iOS Safari は resize がレイアウトの確定より先に届くことがあり、途中の大きさで額縁を描いて崩れた。
  // 写真の大きさが実際に変わったら（ResizeObserver）描き直し、念のため少し後にもう一度描き直す。
  let vpW = innerWidth, vpH = innerHeight, refT1 = 0, refT2 = 0;
  const reframe = () => { if (!viewer.hidden) frameAll(); };
  function onViewport() {
    if (viewer.hidden) return;
    if (innerWidth !== vpW || innerHeight !== vpH) {
      vpW = innerWidth; vpH = innerHeight;
      if (zs !== 1) resetZoom(); // 拡大の位置は前の画面の大きさが基準なので戻す
    }
    reframe();
    requestAnimationFrame(reframe);
    clearTimeout(refT1); clearTimeout(refT2);
    refT1 = setTimeout(reframe, 250);
    refT2 = setTimeout(reframe, 700);
  }
  addEventListener('resize', onViewport);
  addEventListener('orientationchange', onViewport);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(reframe);
    for (const sl of slides()) ro.observe(sl.firstElementChild);
  }

  // 画像をデコードしてから表示する（表示中に描き替わってチラつかないように）
  async function showImg(img, id, url) {
    if (img.getAttribute('src') === url) return;
    const pre = new Image();
    pre.src = url;
    try { await pre.decode(); } catch {}
    if (img.dataset.id === String(id) && img.getAttribute('src') !== url) img.src = url;
  }

  async function fillSlide(slide, i) {
    const img = slide.firstElementChild;
    const id = ids[i];
    if (img.dataset.id === String(id) && id !== undefined) return; // 同じ写真なら触らない
    img.dataset.id = id ?? '';
    if (id === undefined) { img.removeAttribute('src'); slide.classList.remove('framed'); return; }
    let url = fullUrls.get(id);
    if (!url) {
      const t = thumbUrls.get(id); // まずサムネイルを仮表示
      if (t) img.src = t; else { img.removeAttribute('src'); slide.classList.remove('framed'); }
      const blob = await getBlob('photos', id).catch(() => null);
      if (!blob || img.dataset.id !== String(id)) return;
      url = fullUrls.get(id) || URL.createObjectURL(blob);
      fullUrls.set(id, url);
    } else {
      // 別の写真が見えたままにならないよう、元画像が出るまでサムネイルを置く
      const t = thumbUrls.get(id);
      if (t) img.src = t; else img.removeAttribute('src');
    }
    await showImg(img, id, url);
  }

  /* ---- 情報パネル（Exif） ---- */
  const infoPanel = $('#info');
  const infoBtn = $('#infoBtn');
  let infoOpen = false; // 全画面を開いた時点では表示しない
  localStorage.removeItem('infoOpen'); // 旧バージョンの保存値を削除
  let infoToken = 0;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const first = (x) => (Array.isArray(x) ? x[0] : x);

  // JPEG(SOF) / PNG(IHDR) のヘッダから画素数を読む
  async function imageSize(blob) {
    try {
      const v = new DataView(await blob.slice(0, 512 * 1024).arrayBuffer());
      if (v.getUint32(0) === 0x89504E47) return [v.getUint32(16), v.getUint32(20)];
      if (v.getUint16(0) !== 0xFFD8) return null;
      let o = 2;
      while (o + 9 < v.byteLength) {
        const m = v.getUint16(o);
        if ((m & 0xFF00) !== 0xFF00) return null;
        if (m >= 0xFFC0 && m <= 0xFFCF && m !== 0xFFC4 && m !== 0xFFC8 && m !== 0xFFCC) return [v.getUint16(o + 7), v.getUint16(o + 5)];
        o += 2 + v.getUint16(o + 2);
      }
    } catch {}
    return null;
  }

  const fmtBytes = (n) => (n >= 1073741824 ? `${(n / 1073741824).toFixed(2)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const fmtNum = (n, d = 1) => String(+n.toFixed(d));
  function fmtExposure(x) {
    if (!x) return null;
    return x >= 1 ? T('sec', fmtNum(x)) : T('sec', `1/${Math.round(1 / x)}`);
  }
  function gpsDeg(dms, ref) {
    if (!Array.isArray(dms) || dms.length < 3) return null;
    const d = dms[0] + dms[1] / 60 + dms[2] / 3600;
    return /[SW]/.test(ref || '') ? -d : d;
  }

  async function updateInfo() {
    infoPanel.hidden = !infoOpen;
    infoBtn.classList.toggle('on', infoOpen);
    viewer.classList.toggle('info-open', infoOpen);
    if (!infoOpen) return;
    const it = items[index];
    if (!it) return;
    const tok = ++infoToken;
    const rec = await reqP((await tx('photos')).objectStore('photos').get(it.id)).catch(() => null);
    if (tok !== infoToken || !rec) return;
    const blob = rec.blob;
    const [x, size] = await Promise.all([readExif(blob), imageSize(blob)]);
    if (tok !== infoToken) return;

    const i0 = (x && x.ifd0) || {}, ex = (x && x.exif) || {}, gps = (x && x.gps) || {};
    let html = `<div class="i-head"><div class="i-date">${esc(fullDate(it.date))}</div><div class="i-time">${esc(timeStr(it.date))}</div></div>`;
    html += `<div class="i-memo"><textarea id="memo" rows="3" maxlength="${MEMO_MAX}" placeholder="${esc(T('memo'))}" aria-label="${esc(T('memo'))}"></textarea><div id="memoState" aria-live="polite"></div></div>`;

    // カメラ・撮影設定
    const make = i0[0x010F], model = i0[0x0110];
    const camera = model ? (make && !model.startsWith(make) ? `${make} ${model}` : model) : make;
    const lens = ex[0xA434];
    const chips = [];
    const iso = first(ex[0x8827]);
    if (iso) chips.push(`ISO ${iso}`);
    const focal = ex[0x920A], f35 = first(ex[0xA405]);
    if (focal) chips.push(`${fmtNum(focal)} mm`);
    if (f35 && Math.round(focal) !== f35) chips.push(T('equiv35', f35));
    const fn = ex[0x829D];
    if (fn) chips.push(`ƒ${fn.toFixed(1)}`);
    const exp = fmtExposure(ex[0x829A]);
    if (exp) chips.push(exp);
    const bias = ex[0x9204];
    if (typeof bias === 'number') chips.push(`${bias > 0 ? '+' : bias < 0 ? '−' : '±'}${fmtNum(Math.abs(bias))} EV`);

    if (camera || lens || chips.length) {
      html += '<div class="i-cam">';
      html += `<div class="i-model">${esc(camera || T('unknownCam'))}</div>`;
      if (lens) html += `<div class="i-lens">${esc(lens)}</div>`;
      if (chips.length) html += `<div class="i-chips">${chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div>`;
      html += '</div>';
    } else {
      html += `<div class="i-none">${esc(T('noCam'))}</div>`;
    }

    // ファイル情報など
    const rows = [];
    if (rec.name) rows.push([T('fileName'), rec.name]);
    let wh = size;
    if (wh && [5, 6, 7, 8].includes(first(i0[0x0112]))) wh = [wh[1], wh[0]]; // 回転を考慮
    if (wh) rows.push([T('resolution'), T('res', wh[0], wh[1], fmtNum((wh[0] * wh[1]) / 1e6))]);
    rows.push([T('size'), fmtBytes(blob.size)]);
    if (blob.type) rows.push([T('format'), blob.type.replace('image/', '').toUpperCase()]);
    const flash = first(ex[0x9209]);
    if (typeof flash === 'number') rows.push([T('flash'), T(flash & 1 ? 'flashOn' : 'flashOff')]);
    const wb = first(ex[0xA403]);
    if (typeof wb === 'number') rows.push([T('wb'), T(wb ? 'manual' : 'auto')]);
    if (i0[0x0131]) rows.push([T('software'), i0[0x0131]]);
    const lat = gpsDeg(gps[2], gps[1]), lon = gpsDeg(gps[4], gps[3]);
    if (lat != null && lon != null) {
      let pos = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      const alt = gps[6];
      if (typeof alt === 'number') pos += T('altitude', Math.round(first(gps[5]) === 1 ? -alt : alt));
      rows.push([T('location'), pos]);
    }
    const wraps = new Set([T('fileName'), T('location')]); // 長くなる項目だけ折り返す
    html += `<dl class="i-rows">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd${wraps.has(k) ? ' class="wrap"' : ''}>${esc(v)}</dd>`).join('')}</dl>`;
    $('#infoBody').innerHTML = html; // 外枠（#info）は飾りを載せるので、中身だけ入れ替えてスクロールさせる
    const ta = $('#memo');
    ta.value = memoOf(it.id);
    ta.dataset.id = it.id;
    fitMemo(ta);
  }

  /* ---- メモ（写真ごとの自由記入。meta の memo に保存） ---- */
  const MEMO_MAX = 2000;
  const memoOf = (id) => (metaById.get(id) || {}).memo || '';
  let memoTimer = 0;
  function fitMemo(ta) {
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight + 2}px`;
  }
  async function saveMemo(ta) {
    clearTimeout(memoTimer);
    const id = Number(ta.dataset.id);
    const m = metaById.get(id);
    if (!m) return;
    const text = ta.value.slice(0, MEMO_MAX);
    if ((m.memo || '') === text) return;
    if (text.trim()) m.memo = text; else delete m.memo;
    try {
      await putMeta(m);
      const st = $('#memoState');
      if (st && ta.isConnected) st.textContent = T('saved');
    } catch {
      const st = $('#memoState');
      if (st) st.textContent = T('saveFailed');
    }
    if (ids[index] === id) markMemo();
  }
  // 入力中の内容を今すぐ保存する（写真の切替・閉じるとき）
  function flushMemo() {
    const ta = $('#memo');
    if (ta && !infoPanel.hidden) saveMemo(ta);
  }
  // メモがある写真は ⓘ ボタンに小さな印を付ける
  function markMemo() { infoBtn.classList.toggle('has-memo', !!memoOf(ids[index])); }
  infoPanel.addEventListener('input', (e) => {
    if (e.target.id !== 'memo') return;
    fitMemo(e.target);
    $('#memoState').textContent = '';
    clearTimeout(memoTimer);
    const ta = e.target;
    memoTimer = setTimeout(() => saveMemo(ta), 600);
  });
  infoPanel.addEventListener('focusout', (e) => { if (e.target.id === 'memo') saveMemo(e.target); });

  function toggleInfo() {
    if (infoOpen) flushMemo();
    infoOpen = !infoOpen;
    if (infoOpen && !vtagMenu.hidden) setVtagMenu(false); // Exif を開くときはタグメニューを閉じる
    updateInfo();
  }
  infoBtn.addEventListener('click', toggleInfo);

  function pruneFullUrls() {
    const keep = new Set([ids[index - 1], ids[index], ids[index + 1]]);
    for (const [id, url] of fullUrls) {
      if (!keep.has(id)) { URL.revokeObjectURL(url); fullUrls.delete(id); }
    }
  }

  function renderViewer() {
    flushMemo();
    resetZoom();
    vtagMenu.hidden = true; // 写真が変わったらタグメニューは閉じる
    const s = slides();
    fillSlide(s[0], index - 1);
    fillSlide(s[1], index);
    fillSlide(s[2], index + 1);
    const it = items[index];
    vdate.textContent = fullDate(it.date);
    vtime.textContent = timeStr(it.date);
    vpos.textContent = `${index + 1} / ${ids.length}`;
    renderViewerTags();
    markMemo();
    updateInfo();
    pruneFullUrls();
  }

  function openViewer(i) {
    if (i < 0) return;
    index = i;
    viewer.hidden = false;
    viewer.classList.remove('hide-ui');
    infoOpen = false;
    document.body.classList.add('noscroll');
    setTrack(0, 0, false);
    frameAll();
    renderViewer();
  }

  // 全画面での写真へのタグ付け
  const vtags = $('#vtags');
  let tagsChanged = false;
  const vtagMenu = $('#vtagMenu');
  // 下部: 付いているタグ + 「タグ追加」ボタン
  function renderViewerTags() {
    const mine = tagsOf(ids[index]);
    vtags.replaceChildren();
    for (const t of mine) {
      const span = document.createElement('span');
      span.className = 'vtag on';
      span.textContent = `#${t}`;
      vtags.appendChild(span);
    }
    const add = document.createElement('button');
    add.className = 'vtag add' + (vtagMenu.hidden ? '' : ' open');
    add.id = 'vtagAdd';
    add.innerHTML = '<svg><use href="#i-plus"/></svg><span></span>';
    add.lastChild.textContent = T('tagAdd');
    vtags.appendChild(add);
    if (!vtagMenu.hidden) renderVtagMenu();
  }
  // 「タグ追加」を押したときに出てくるタグの一覧
  function renderVtagMenu() {
    const mine = tagsOf(ids[index]);
    fillTagMenu(vtagMenu, (t) => (mine.includes(t) ? 'on' : ''));
  }
  function setVtagMenu(open) {
    vtagMenu.hidden = !open;
    vtagMenu.dataset.edit = '';
    vtagMenu.dataset.q = '';
    if (open) renderVtagMenu();
    $('#vtagAdd')?.classList.toggle('open', open);
  }
  vtags.addEventListener('click', (e) => {
    if (!e.target.closest('#vtagAdd')) return;
    if (infoOpen) { toggleInfo(); setVtagMenu(true); return; } // Exif を開いていたら閉じて、タグメニューを出す
    setVtagMenu(vtagMenu.hidden);
  });
  vtagMenu.addEventListener('click', (e) => onTagMenuClick(vtagMenu, e, async (t, forceOn) => {
    const id = ids[index];
    await setTag([id], t, forceOn ?? !tagsOf(id).includes(t));
    tagsChanged = true;
    renderTagCloud();
  }, renderViewerTags)); // メニューは開いたまま（続けて選べる）

  function closeViewer() {
    flushMemo();
    viewer.hidden = true;
    // 絞り込み中にタグを変えた場合は、閉じたときに一覧へ反映
    if (tagsChanged && condOn()) { sortItems(); render(); }
    tagsChanged = false;
    document.body.classList.remove('noscroll');
    resetZoom();
    pts.clear(); g = null;
    for (const img of track.querySelectorAll('img')) { img.removeAttribute('src'); img.dataset.id = ''; }
    for (const url of fullUrls.values()) URL.revokeObjectURL(url);
    fullUrls.clear();
    // 見ていた写真が見えるようにスクロール
    reveal(ids[index]); // 折り畳んだ月の写真なら、その年と月を開く
    cells.get(ids[index])?.scrollIntoView({ block: 'nearest' });
  }

  function setTrack(x, y, anim, unitX = 'px') {
    track.classList.toggle('anim', anim);
    track.style.transform = `translate3d(${x}${unitX}, ${y}px, 0) scale(${1 - Math.min(0.25, Math.abs(y) / 1600)})`;
    const fade = Math.min(1, Math.abs(y) / 400);
    viewer.style.backgroundColor = `rgba(0,0,0,${1 - fade})`;
  }

  let animating = false;
  function animate(x, y, unitX, done) {
    animating = true;
    setTrack(x, y, true, unitX);
    let finished = false;
    const end = () => {
      if (finished) return;
      finished = true;
      track.removeEventListener('transitionend', onEnd);
      animating = false;
      done && done();
    };
    const onEnd = (e) => { if (e.target === track) end(); }; // 画像のズームの transitionend は無視
    track.addEventListener('transitionend', onEnd);
    setTimeout(end, 520); // transitionend が来ない場合の保険
  }

  function go(dir) {
    const next = index + dir;
    if (next < 0 || next >= ids.length) { animate(0, 0, 'px'); return; }
    animate(-dir * 100, 0, '%', () => {
      const s = slides();
      // スライドを付け替え（CSS の nth-child で位置が決まる）
      if (dir > 0) track.appendChild(s[0]); else track.prepend(s[2]);
      index = next;
      setTrack(0, 0, false);
      renderViewer();
    });
  }

  // ---- ズーム ----
  const MAX_ZOOM = 6;
  const DOUBLE_TAP_ZOOM = 2.5;
  let zs = 1, zx = 0, zy = 0; // 拡大率と平行移動(px)
  const curImg = () => slides()[1].firstElementChild;
  const isZoomed = () => zs > 1.01;

  function applyZoom(anim) {
    const img = curImg();
    img.style.transition = anim ? 'transform .28s cubic-bezier(.2, .8, .2, 1)' : 'none';
    img.style.transform = (zs === 1 && !zx && !zy) ? '' : `translate(${zx}px, ${zy}px) scale(${zs})`;
    viewer.classList.toggle('zoomed', isZoomed());
  }
  function resetZoom() {
    zs = 1; zx = 0; zy = 0;
    for (const sl of slides()) { const im = sl.firstElementChild; im.style.transition = 'none'; im.style.transform = ''; }
    viewer.classList.remove('zoomed');
  }
  // 画像要素の中心（画面座標）
  function zoomCenter() {
    const img = curImg();
    return { x: img.offsetLeft + img.clientWidth / 2, y: img.offsetTop + img.clientHeight / 2 };
  }
  // 拡大時に動かせる範囲（画像の端が画面内に入りすぎないように）
  function zoomLimits(scale = zs) {
    const img = curImg();
    const W = img.clientWidth, H = img.clientHeight;
    const iw = img.naturalWidth || W, ih = img.naturalHeight || H;
    const fit = Math.min(W / iw, H / ih);
    return { x: Math.max(0, (iw * fit * scale - W) / 2), y: Math.max(0, (ih * fit * scale - H) / 2) };
  }
  // (px, py) の位置を固定したまま拡大率を変える
  function zoomTo(scale, px, py) {
    const c = zoomCenter();
    const ix = (px - c.x - zx) / zs, iy = (py - c.y - zy) / zs;
    zs = scale;
    zx = px - c.x - ix * zs;
    zy = py - c.y - iy * zs;
  }
  // 範囲外なら戻す
  function settleZoom(anim) {
    if (zs < 1) zs = 1;
    if (zs > MAX_ZOOM) { const c = zoomCenter(); zoomTo(MAX_ZOOM, c.x, c.y); }
    const l = zoomLimits();
    zx = Math.max(-l.x, Math.min(l.x, zx));
    zy = Math.max(-l.y, Math.min(l.y, zy));
    if (!isZoomed()) { zs = 1; zx = 0; zy = 0; }
    applyZoom(anim);
  }
  const rubber = (v, lim) => (v > lim ? lim + (v - lim) * 0.35 : v < -lim ? -lim + (v + lim) * 0.35 : v);

  // ---- ジェスチャー ----
  // 1本指: 左右スワイプで前後 / 下スワイプで閉じる / 拡大中は移動
  // 2本指: ピンチで拡大縮小   ダブルタップ: 拡大 ⇔ 元に戻す
  const pts = new Map(); // pointerId -> {x, y}
  let g = null;          // 現在のジェスチャー
  let lastTap = null, tapTimer = 0;

  function startSingle(x, y) {
    g = { mode: null, x0: x, y0: y, t0: performance.now(), dx: 0, dy: 0, zx0: zx, zy0: zy };
  }
  function startPinch() {
    const [a, b] = [...pts.values()];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const c = zoomCenter();
    g = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: zs, ix: (mx - c.x - zx) / zs, iy: (my - c.y - zy) / zs };
  }

  // 指・マウス共通の処理（id ごとに down / move / up を受け取る）
  function onDown(id, x, y) {
    if (animating || pts.size >= 2) return;
    pts.set(id, { x, y });
    if (pts.size === 1) {
      startSingle(x, y);
    } else {
      if (g && (g.mode === 'x' || g.mode === 'y')) setTrack(0, 0, false); // スワイプ中なら取り消し
      clearTimeout(tapTimer); lastTap = null;
      startPinch();
    }
  }

  function onMove(id, x, y) {
    if (!pts.has(id)) return;
    pts.set(id, { x, y });
    if (!g) return;

    if (g.mode === 'pinch') {
      if (pts.size < 2) return;
      const [a, b] = [...pts.values()];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      let sc = g.s0 * Math.hypot(a.x - b.x, a.y - b.y) / g.d0;
      if (sc > MAX_ZOOM) sc = MAX_ZOOM * Math.pow(sc / MAX_ZOOM, 0.3);
      if (sc < 1) sc = Math.pow(sc, 0.5);
      const c = zoomCenter();
      zs = sc;
      zx = mx - c.x - g.ix * zs;
      zy = my - c.y - g.iy * zs;
      applyZoom(false);
      return;
    }

    g.dx = x - g.x0;
    g.dy = y - g.y0;
    if (!g.mode && Math.hypot(g.dx, g.dy) > 8) {
      g.mode = isZoomed() ? 'pan' : Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : (g.dy > 0 ? 'y' : 'none');
    }
    if (g.mode === 'pan') {
      const l = zoomLimits();
      zx = rubber(g.zx0 + g.dx, l.x);
      zy = rubber(g.zy0 + g.dy, l.y);
      applyZoom(false);
    } else if (g.mode === 'x') {
      let dx = g.dx;
      const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === ids.length - 1);
      if (atEdge) dx *= 0.3; // 端では抵抗
      setTrack(dx, 0, false);
    } else if (g.mode === 'y') {
      setTrack(g.dx * 0.5, Math.max(0, g.dy), false);
    }
  }

  function handleTap(x, y) {
    const now = performance.now();
    if (lastTap && now - lastTap.t < 300 && Math.hypot(x - lastTap.x, y - lastTap.y) < 40) {
      clearTimeout(tapTimer); lastTap = null;
      if (isZoomed()) { zs = 1; zx = 0; zy = 0; applyZoom(true); }
      else { zoomTo(DOUBLE_TAP_ZOOM, x, y); settleZoom(true); }
      return;
    }
    lastTap = { t: now, x, y };
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => {
      lastTap = null;
      if (!vtagMenu.hidden) setVtagMenu(false); // タグメニューが開いていれば閉じるだけ
      else toggleInfo();                        // タップで Exif 情報の表示切替
    }, 300);
  }

  function onUp(id, x, y, cancelled) {
    if (!pts.has(id)) return;
    pts.delete(id);
    if (!g) return;

    if (g.mode === 'pinch') {
      if (pts.size === 1) { // 残った指で続けて移動できるように
        const [p] = pts.values();
        startSingle(p.x, p.y);
        g.mode = 'pan';
      } else if (pts.size === 0) {
        g = null;
        settleZoom(true);
      }
      return;
    }
    if (pts.size > 0) return;

    const p = g; g = null;
    const dt = performance.now() - p.t0;
    const w = viewer.clientWidth;
    if (p.mode === 'pan') {
      settleZoom(true);
    } else if (p.mode === 'x') {
      const v = p.dx / dt; // px/ms
      if (p.dx < -w * 0.2 || v < -0.4) go(1);
      else if (p.dx > w * 0.2 || v > 0.4) go(-1);
      else animate(0, 0, 'px');
    } else if (p.mode === 'y') {
      if (p.dy > 120 || p.dy / dt > 0.5) closeViewer();
      else animate(0, 0, 'px');
    } else if (!p.mode && !cancelled && dt < 300) {
      handleTap(x, y);
    } else {
      settleZoom(true);
      animate(0, 0, 'px');
    }
  }

  const ignoreTarget = (t) => t.closest('button, #info, #vtagMenu');

  // ---- タッチ（iPhone / iPad）: Touch Events を使う ----
  // iOS Safari では 2 本指の Pointer Events が標準ピンチに取られて途中で止まるため。
  const HAS_TOUCH = 'ontouchstart' in window;
  if (HAS_TOUCH) {
    viewer.addEventListener('touchstart', (e) => {
      if (ignoreTarget(e.target)) return;
      e.preventDefault(); // 標準のダブルタップ拡大・ピンチ拡大を止める
      for (const t of e.changedTouches) onDown(t.identifier, t.clientX, t.clientY);
    }, { passive: false });
    viewer.addEventListener('touchmove', (e) => {
      if (e.target.closest('#info, #vtagMenu')) return; // 情報パネル・タグメニューはスクロールさせる
      e.preventDefault();
      for (const t of e.changedTouches) onMove(t.identifier, t.clientX, t.clientY);
    }, { passive: false });
    const touchEnd = (e) => {
      for (const t of e.changedTouches) onUp(t.identifier, t.clientX, t.clientY, e.type === 'touchcancel');
    };
    viewer.addEventListener('touchend', touchEnd);
    viewer.addEventListener('touchcancel', touchEnd);
  }

  // ---- マウス・トラックパッド・ペン（タッチ以外）: Pointer Events ----
  const usePointer = (e) => !(HAS_TOUCH && e.pointerType === 'touch');
  viewer.addEventListener('pointerdown', (e) => {
    if (!usePointer(e) || ignoreTarget(e.target)) return;
    try { viewer.setPointerCapture(e.pointerId); } catch {}
    onDown('p' + e.pointerId, e.clientX, e.clientY);
  });
  viewer.addEventListener('pointermove', (e) => { if (usePointer(e)) onMove('p' + e.pointerId, e.clientX, e.clientY); });
  viewer.addEventListener('pointerup', (e) => { if (usePointer(e)) onUp('p' + e.pointerId, e.clientX, e.clientY, false); });
  viewer.addEventListener('pointercancel', (e) => { if (usePointer(e)) onUp('p' + e.pointerId, e.clientX, e.clientY, true); });

  // トラックパッドのピンチ（ctrl+ホイール）と2本指スクロール
  viewer.addEventListener('wheel', (e) => {
    if (e.target.closest('#info')) return;
    e.preventDefault();
    if (e.ctrlKey) {
      const sc = Math.max(1, Math.min(MAX_ZOOM, zs * Math.exp(-e.deltaY * 0.01)));
      zoomTo(sc, e.clientX, e.clientY);
      settleZoom(false);
    } else if (isZoomed()) {
      zx -= e.deltaX; zy -= e.deltaY;
      settleZoom(false);
    }
  }, { passive: false });

  // Safari のジェスチャーイベント（iPad / Mac のトラックパッドでのピンチ）
  let gs0 = 0;
  document.addEventListener('gesturestart', (e) => {
    if (viewer.hidden) return;
    e.preventDefault(); // ページ全体の拡大を止める
    gs0 = pts.size === 0 ? zs : 0; // 指で操作中なら Touch Events 側で処理する
  });
  document.addEventListener('gesturechange', (e) => {
    if (viewer.hidden) return;
    e.preventDefault();
    if (!gs0) return;
    const sc = Math.max(1, Math.min(MAX_ZOOM, gs0 * e.scale));
    zoomTo(sc, e.clientX, e.clientY);
    settleZoom(false);
  });
  document.addEventListener('gestureend', (e) => {
    if (viewer.hidden) return;
    e.preventDefault();
    if (gs0) { gs0 = 0; settleZoom(true); }
  });

  $('#closeBtn').addEventListener('click', closeViewer);

  $('#vdelBtn').addEventListener('click', async () => {
    if (!confirm(T('delOneConfirm'))) return;
    if (!(await removeIds([ids[index]]))) return;
    if (!ids.length) { closeViewer(); return; }
    index = Math.min(index, ids.length - 1);
    renderViewer();
  });

  document.addEventListener('keydown', (e) => {
    if (viewer.hidden || animating) return;
    if (e.target.closest && e.target.closest('textarea, input')) {
      if (e.key === 'Escape') e.target.blur(); // 入力中の Esc は入力の終了だけ
      return;
    }
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') closeViewer();
  });

  /* ================= 起動 ================= */
  // 旧バージョンで保存した写真に撮影日時を補完する
  async function backfillDates(list) {
    for (const m of list) {
      const blob = await getBlob('photos', m.id).catch(() => null);
      m.date = (blob && (await exifDate(blob))) || (blob && blob.lastModified) || m.added;
      await putMeta(m).catch(() => {});
      const it = all.find((x) => x.id === m.id);
      if (it) it.date = m.date;
    }
    sortItems();
    render();
  }

  /* ================= バックアップ（ZIP の書き出し・読み込み） ================= */
  // 写真・サムネイル・タグ・メモ・日付を 1 つの ZIP にまとめる。圧縮はしない（JPEG は圧縮済み）。
  // 写真は 1 枚ずつ読み、CRC を計算したら手放す（大きな写真を同時にメモリに載せない）。
  // 4GB を超える場合は ZIP64 で書く。保存先（iCloud Drive など）は利用者が共有シートで選ぶ。
  const BACKUP_FORMAT = 1;
  const CRC_TABLE = (() => {
    const tb = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      tb[n] = c >>> 0;
    }
    return tb;
  })();
  function crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const u64 = (v, o, n) => { v.setUint32(o, n % 0x100000000, true); v.setUint32(o + 4, Math.floor(n / 0x100000000), true); };
  const r64 = (v, o) => v.getUint32(o, true) + v.getUint32(o + 4, true) * 0x100000000;
  const ZMAX32 = 0xFFFFFFFF;

  // ZIP を組み立てる。entries: [{ name, data: Blob|Uint8Array }]、force64 は確認用
  async function makeZip(entries, onEntry, force64 = false) {
    const enc = new TextEncoder();
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [], central = [];
    let offset = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const name = enc.encode(e.name);
      const bytes = e.data instanceof Uint8Array ? e.data : new Uint8Array(await e.data.arrayBuffer());
      const crc = crc32(bytes);
      const size = bytes.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true);
      // 元の Blob を渡す（読み込んだバイト列はここで手放す）
      parts.push(lh, name, e.data);
      const big = force64 || offset >= ZMAX32;
      const ch = new DataView(new ArrayBuffer(46 + (big ? 12 : 0)));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, big ? 45 : 20, true); ch.setUint16(6, big ? 45 : 20, true);
      ch.setUint16(8, 0x0800, true); ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true);
      ch.setUint16(28, name.length, true); ch.setUint16(30, big ? 12 : 0, true);
      ch.setUint32(42, big ? ZMAX32 : offset, true);
      if (big) { ch.setUint16(46, 0x0001, true); ch.setUint16(48, 8, true); u64(ch, 50, offset); }
      central.push(new Uint8Array(ch.buffer.slice(0, 46)), name, new Uint8Array(ch.buffer.slice(46)));
      offset += 30 + name.length + size;
      if (onEntry) onEntry(i + 1);
    }
    const cdStart = offset;
    const cdSize = central.reduce((n, p) => n + p.byteLength, 0);
    const tail = [];
    const need64 = force64 || cdStart >= ZMAX32 || cdSize >= ZMAX32 || entries.length >= 0xFFFF;
    if (need64) {
      const z = new DataView(new ArrayBuffer(56 + 20));
      z.setUint32(0, 0x06064b50, true); u64(z, 4, 44); z.setUint16(12, 45, true); z.setUint16(14, 45, true);
      u64(z, 24, entries.length); u64(z, 32, entries.length); u64(z, 40, cdSize); u64(z, 48, cdStart);
      z.setUint32(56, 0x07064b50, true); u64(z, 64, cdStart + cdSize); z.setUint32(72, 1, true);
      tail.push(z);
    }
    const ed = new DataView(new ArrayBuffer(22));
    ed.setUint32(0, 0x06054b50, true);
    ed.setUint16(8, need64 ? 0xFFFF : entries.length, true); ed.setUint16(10, need64 ? 0xFFFF : entries.length, true);
    ed.setUint32(12, need64 ? ZMAX32 : cdSize, true); ed.setUint32(16, need64 ? ZMAX32 : cdStart, true);
    tail.push(ed);
    return new Blob([...parts, ...central, ...tail], { type: 'application/octet-stream' });
  }

  // ZIP の目次を読む（ファイル全体は読み込まない）。{ name: Blob を返す関数 } の Map を返す
  async function readZip(file) {
    const tailLen = Math.min(file.size, 22 + 65535 + 20);
    const tailBuf = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
    let e = -1;
    for (let i = tailLen - 22; i >= 0; i--) if (tailBuf.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('not zip');
    let count = tailBuf.getUint16(e + 10, true), cdSize = tailBuf.getUint32(e + 12, true), cdStart = tailBuf.getUint32(e + 16, true);
    if ((count === 0xFFFF || cdSize === ZMAX32 || cdStart === ZMAX32) && e >= 20 && tailBuf.getUint32(e - 20, true) === 0x07064b50) {
      const zOff = r64(tailBuf, e - 12);
      const z = new DataView(await file.slice(zOff, zOff + 56).arrayBuffer());
      if (z.getUint32(0, true) !== 0x06064b50) throw new Error('bad zip64');
      count = r64(z, 32); cdSize = r64(z, 40); cdStart = r64(z, 48);
    }
    const cd = new DataView(await file.slice(cdStart, cdStart + cdSize).arrayBuffer());
    const dec = new TextDecoder();
    const out = new Map();
    let o = 0;
    for (let i = 0; i < count && o + 46 <= cd.byteLength; i++) {
      if (cd.getUint32(o, true) !== 0x02014b50) throw new Error('bad zip');
      const method = cd.getUint16(o + 10, true);
      let csize = cd.getUint32(o + 20, true), size = cd.getUint32(o + 24, true);
      const nl = cd.getUint16(o + 28, true), xl = cd.getUint16(o + 30, true), cl = cd.getUint16(o + 32, true);
      let local = cd.getUint32(o + 42, true);
      const name = dec.decode(new Uint8Array(cd.buffer, o + 46, nl));
      // ZIP64 の拡張情報
      let x = o + 46 + nl;
      const xEnd = x + xl;
      while (x + 4 <= xEnd) {
        const id = cd.getUint16(x, true), len = cd.getUint16(x + 2, true);
        if (id === 0x0001) {
          let p = x + 4;
          if (size === ZMAX32) { size = r64(cd, p); p += 8; }
          if (csize === ZMAX32) { csize = r64(cd, p); p += 8; }
          if (local === ZMAX32) { local = r64(cd, p); }
        }
        x += 4 + len;
      }
      o = xEnd + cl;
      if (name.endsWith('/')) continue;
      out.set(name, async (type = '') => {
        const lh = new DataView(await file.slice(local, local + 30).arrayBuffer());
        if (lh.getUint32(0, true) !== 0x04034b50) throw new Error('bad entry');
        const start = local + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
        const raw = file.slice(start, start + csize);
        // 中身を必ずコピーして新しい Blob にする。
        // Safari は「選んだファイルの一部（slice）」を IndexedDB に入れると、ファイル全体を保存してしまう
        // （v1.x の初期の読み込みで写真が真っ黒になった原因）
        if (method === 0) return new Blob([await raw.arrayBuffer()], { type });
        if (method === 8 && 'DecompressionStream' in window) {
          // 他のアプリで圧縮し直された ZIP にも対応
          const b = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
          return new Blob([await b.arrayBuffer()], { type });
        }
        throw new Error('unsupported zip method');
      });
    }
    return out;
  }

  const extOf = (name, type) => {
    const m = /\.([a-z0-9]{1,5})$/i.exec(name || '');
    if (m) return m[1].toLowerCase();
    return ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/heif': 'heif', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' })[type] || 'jpg';
  };
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', heif: 'image/heif', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };

  let backupBusy = false;
  // 新しい写真 = バックアップの基準（ledger）に無い写真
  const newSinceBackup = () => (ledger && ledger.sigs.size) ? all.filter((x) => isNew(x.id)).length : 0;
  // onlyNew: 差分バックアップ。新しい写真だけを入れ、ほかの写真はタグとメモだけ（file の無い記録）を入れる
  async function exportBackup(force64 = false, onlyNew = false) {
    if (backupBusy || !all.length) return null;
    const lb = onlyNew ? ledger : null;
    if (onlyNew && !newSinceBackup()) return null;
    backupBusy = true;
    try {
      const sorted = all.slice().sort((a, b) => a.date - b.date || a.id - b.id);
      const list = lb ? sorted.filter((x) => isNew(x.id)) : sorted;
      const metaOnly = [];
      if (lb) {
        for (const x of sorted) {
          if (isNew(x.id)) continue;
          const m = metaById.get(x.id) || {};
          if (!(m.tags && m.tags.length) && !m.memo) continue;
          const rec = { sig: m.sig, added: m.added, date: m.date };
          if (m.tags && m.tags.length) rec.tags = m.tags;
          if (m.memo) rec.memo = m.memo;
          metaOnly.push(rec);
        }
      }
      const entries = [];
      const photos = [];
      let done = 0;
      const tick = () => showToast(T('exporting', done, list.length), done / list.length);
      tick();
      // 目次（manifest.json）を作りながら、写真とサムネイルを並べる
      const pad = String(list.length).length < 4 ? 4 : String(list.length).length;
      for (let i = 0; i < list.length; i++) {
        const id = list[i].id;
        const m = metaById.get(id) || {};
        const t = await tx(['photos', 'thumbs']);
        const [p, th] = await Promise.all([reqP(t.objectStore('photos').get(id)), reqP(t.objectStore('thumbs').get(id))]);
        if (!p || !p.blob) continue;
        const no = String(i + 1).padStart(pad, '0');
        const file = `photos/${no}.${extOf(p.name, p.blob.type)}`;
        const rec = { file, name: p.name || '', type: p.blob.type || '', sig: m.sig, added: m.added, date: m.date };
        if (m.tags && m.tags.length) rec.tags = m.tags;
        if (m.memo) rec.memo = m.memo;
        entries.push({ name: file, data: p.blob });
        if (th && th.blob) { rec.thumb = `thumbs/${no}.jpg`; entries.push({ name: rec.thumb, data: th.blob }); }
        photos.push(rec);
      }
      const manifest = { app: 'Gallery', /* 互換のため名前を変えても 'Gallery' のまま */ format: BACKUP_FORMAT, exported: new Date().toISOString(), tags: TAGS, photos };
      // 差分: 任意項目 partial を付け、写真の無い記録（タグとメモ）を後ろに足す。format は 1 のまま（読む側は file の無い記録を飛ばす）
      if (lb) { manifest.partial = true; manifest.photos = photos.concat(metaOnly); }
      // 基準（任意項目）: これまでの基準＋このバックアップの写真。読み込んだ端末の基準に足される
      // 基準の履歴（任意項目 ledger）: これまでの履歴＋このバックアップ。self がこのファイルの記録
      const stamp = new Date();
      // 拡張子は .gallerybackup（中身は ZIP）。.zip だと「ファイル」アプリでタップしただけで展開されてしまうため
      const fname = `gallery-backup-${stamp.getFullYear()}-${String(stamp.getMonth() + 1).padStart(2, '0')}-${String(stamp.getDate()).padStart(2, '0')}${lb ? '-new' : ''}.gallerybackup`;
      const self = { id: `${stamp.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, file: fname, at: stamp.getTime(), dev: deviceKind(), n: photos.length, kind: lb ? 'new' : 'full' };
      const saved = photos.filter((r) => r.sig).map((r) => [r.sig, Number(r.date) || 0, r.name || '', self.id]);
      const next = { at: 0, sigs: new Set(), info: new Map(), backups: [] };
      if (ledger) mergeInto(next, ledger.backups, ledgerPhotos(ledger));
      mergeInto(next, [self], saved);
      manifest.ledger = { self: self.id, backups: next.backups, photos: ledgerPhotos(next) };
      manifest.baseline = [...next.sigs]; // 以前の版（sig の一覧だけ読む）向け
      if (ROOMS.length) manifest.rooms = ROOMS; // 展示室（任意項目）
      entries.unshift({ name: 'manifest.json', data: new TextEncoder().encode(JSON.stringify(manifest, null, 1)) });
      const per = new Map(); // ZIP の項目番号 → 写真の番号（進み具合の表示用）
      let k = 0;
      entries.forEach((e, i) => { if (e.name.startsWith('photos/')) per.set(i + 1, ++k); });
      const zip = await makeZip(entries, (n) => { if (per.has(n)) { done = per.get(n); tick(); } }, force64);
      return { zip, fname, count: photos.length, saved, self, onlyNew: !!lb };
    } catch (err) {
      console.warn('export failed', err);
      showToast(T('exportFailed'));
      hideToast(3000);
      return null;
    } finally {
      backupBusy = false;
    }
  }

  // 保存: 共有シート（iPad / iPhone。「"ファイル"に保存」で iCloud Drive などを選べる）か、ダウンロード
  async function saveFile(blob, name) {
    const file = new File([blob], name, { type: 'application/octet-stream' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  }

  // 共有シートはタップの直後でないと開けないため、準備ができたら「保存」を押してもらう
  const toastActs = $('#toastActs');
  let pendingSave = null;
  function askToSave(res) {
    pendingSave = res;
    showToast(T(res.onlyNew ? 'backupReadyNew' : 'backupReady', res.count, fmtBytes(res.zip.size)), 1);
    toastActs.hidden = false;
  }
  function endSave() { pendingSave = null; toastActs.hidden = true; }
  $('#toastOk').addEventListener('click', async () => {
    if (!pendingSave) return;
    const { zip, fname, saved, self } = pendingSave;
    endSave();
    const ok = await saveFile(zip, fname);
    if (ok) {
      // 保存できたときだけ記録する（共有シートを閉じたときは、次の差分に含めたままにする）
      addToLedger([self], saved);
      if (newOnly) { sortItems(); render(); }
      showToast(T('exported')); hideToast(2400);
    } else toast.hidden = true;
  });
  $('#toastCancel').addEventListener('click', () => { endSave(); toast.hidden = true; });

  // バックアップを開く: { zip, manifest }（バックアップでなければ manifest は null）
  async function openBackup(file) {
    let zip = null, manifest = null;
    try {
      const raw = await readZip(file);
      // 「ファイル」アプリで展開→圧縮し直すと、中身が 1 段深いフォルダに入る。
      // manifest.json のあるフォルダを基準に読む（__MACOSX などの付属物は無視）
      const mfName = [...raw.keys()]
        .filter((k) => /(^|\/)manifest\.json$/.test(k) && !/(^|\/)__MACOSX\//.test(k))
        .sort((a, b) => a.length - b.length)[0];
      if (mfName) {
        const base = mfName.slice(0, -'manifest.json'.length);
        zip = new Map();
        for (const [k, v] of raw) if (k.startsWith(base)) zip.set(k.slice(base.length), v);
        manifest = JSON.parse(await (await zip.get('manifest.json')('application/json')).text());
      }
    } catch (err) { console.warn('read backup failed', err); }
    if (!manifest || manifest.app !== 'Gallery' || !Array.isArray(manifest.photos)) manifest = null;
    return { zip, manifest };
  }

  // バックアップの 1 枚分の写真とサムネイルを取り出す
  async function photoFromBackup(zip, r) {
    const getP = zip.get(r.file);
    if (!getP) throw new Error('missing ' + r.file);
    const blob = await getP(r.type || MIME[extOf(r.file)] || '');
    const getT = r.thumb && zip.get(r.thumb);
    const thumb = getT ? await getT('image/jpeg') : await makeThumb(blob);
    return { blob, thumb };
  }

  // 写真・サムネイルのデータだけを入れ替える（タグ・メモ・日付はそのまま）
  async function replaceBlobs(id, blob, thumb, name) {
    const t = await tx(['thumbs', 'photos'], 'readwrite');
    t.objectStore('thumbs').put({ id, blob: thumb });
    t.objectStore('photos').put({ id, blob, name: name || '' });
    await txDone(t);
    const cell = cells.get(id);
    if (cell) { unloadThumb(id, cell); loadThumb(id, cell); }
  }

  // 壊れた写真か: 中身がバックアップファイル（ZIP）全体になっている
  const isZipHead = async (blob) => {
    if (!blob) return false;
    try {
      const h = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      return h[0] === 0x50 && h[1] === 0x4B && h[2] === 3 && h[3] === 4;
    } catch { return false; }
  };
  const isBroken = async (id) => isZipHead(await getBlob('thumbs', id).catch(() => null)) || isZipHead(await getBlob('photos', id).catch(() => null));

  // ZIP を先頭から順に読む（ストリーム）。このアプリが書いた無圧縮の ZIP 用。
  // 1 項目ずつ { name, data } を渡すので、メモリに載るのは写真 1 枚分だけ
  async function streamZipEntries(stream, onEntry) {
    const rd = stream.getReader();
    const chunks = [];
    let have = 0, ended = false;
    const fill = async (n) => {
      while (have < n && !ended) {
        const { done, value } = await rd.read();
        if (done) ended = true; else { chunks.push(value); have += value.length; }
      }
      return have >= n;
    };
    const take = (n) => {
      const out = new Uint8Array(n);
      let o = 0;
      while (o < n) {
        const c = chunks[0], k = Math.min(c.length, n - o);
        out.set(c.subarray(0, k), o); o += k;
        if (k === c.length) chunks.shift(); else chunks[0] = c.subarray(k);
      }
      have -= n;
      return out;
    };
    const dec = new TextDecoder();
    try {
      for (;;) {
        if (!(await fill(30))) return;
        const h = new DataView(take(30).buffer);
        if (h.getUint32(0, true) !== 0x04034b50) return; // 目次（central directory）に着いたら終わり
        const flags = h.getUint16(6, true), method = h.getUint16(8, true);
        const size = h.getUint32(18, true), nl = h.getUint16(26, true), xl = h.getUint16(28, true);
        if ((flags & 8) || method !== 0) throw new Error('unsupported zip for streaming');
        if (!(await fill(nl + xl))) return;
        const name = dec.decode(take(nl + xl).subarray(0, nl));
        if (!(await fill(size))) return;
        if ((await onEntry(name, take(size))) === false) return;
      }
    } finally {
      rd.cancel().catch(() => {});
    }
  }

  // 起動時: 壊れた写真を、写真の中に丸ごと入っているバックアップから直す。
  // 大きなバックアップを一度にメモリへ読まないよう、ストリームで 1 枚ずつ取り出す。
  // 途中で止まった（Safari が落ちた等）ときは繰り返さず、削除して読み込み直すよう案内する。
  async function repairBrokenPhotos() {
    if (localStorage.getItem('blobCheck') === '1') return;
    const broken = [];
    for (const id of metaById.keys()) if (await isBroken(id)) broken.push(id);
    if (!broken.length) { localStorage.setItem('blobCheck', '1'); localStorage.removeItem('repairTry'); return; }
    const tries = +(localStorage.getItem('repairTry') || 0);
    if (tries >= 1) { showToast(T('repairLeft', broken.length)); hideToast(10000); return; }
    localStorage.setItem('repairTry', String(tries + 1));
    backupBusy = true;
    const left = new Set(broken);
    let fixed = 0;
    const tick = () => showToast(T('repairing', fixed, broken.length), fixed / broken.length);
    tick();
    try {
      while (left.size) {
        const id = left.values().next().value;
        left.delete(id);
        try {
          let src = await getBlob('thumbs', id);
          if (!(await isZipHead(src))) src = await getBlob('photos', id);
          let wanted = null;      // ZIP 内のファイル名 → { id, r, kind }
          let pending = new Map(); // id → { blob, r }（写真を取り出し、サムネイル待ち）
          const finish = async (x, r, blob, thumb) => {
            await replaceBlobs(x, blob, thumb || (await makeThumb(blob)), r.name);
            left.delete(x);
            fixed++; tick();
          };
          await streamZipEntries(src.stream(), async (name, data) => {
            if (!wanted) {
              // 先頭は manifest.json（このアプリの書き出し順）
              if (name !== 'manifest.json') throw new Error('no manifest');
              const man = JSON.parse(new TextDecoder().decode(data));
              const bySig = new Map((man.photos || []).map((r) => [r.sig, r]));
              wanted = new Map();
              for (const x of [id, ...left]) {
                const r = bySig.get((metaById.get(x) || {}).sig);
                if (!r) continue;
                wanted.set(r.file, { id: x, r, kind: 'photo' });
                if (r.thumb) wanted.set(r.thumb, { id: x, r, kind: 'thumb' });
              }
              return wanted.size > 0;
            }
            const w = wanted.get(name);
            if (!w) return true;
            if (w.kind === 'photo') {
              const blob = new Blob([data], { type: w.r.type || MIME[extOf(w.r.file)] || '' });
              if (w.r.thumb) pending.set(w.id, { blob, r: w.r }); else await finish(w.id, w.r, blob, null);
            } else if (pending.has(w.id)) {
              const { blob } = pending.get(w.id);
              pending.delete(w.id);
              await finish(w.id, w.r, blob, new Blob([data], { type: 'image/jpeg' }));
            }
            return true;
          });
          for (const [x, { blob, r }] of pending) await finish(x, r, blob, null); // サムネイルが無かった分
          pending = null;
        } catch (err) { console.warn('repair failed', id, err); }
      }
    } finally {
      backupBusy = false;
    }
    const failedN = broken.length - fixed;
    if (failedN) { showToast(T('repairLeft', failedN)); hideToast(10000); }
    else {
      showToast(T('repaired', fixed), 1); hideToast(3000);
      localStorage.setItem('blobCheck', '1'); localStorage.removeItem('repairTry');
    }
  }

  async function importBackup(file) {
    if (backupBusy) return;
    backupBusy = true;
    let added = 0, merged = 0, failed = 0;
    try {
      const { zip, manifest } = await openBackup(file);
      if (!manifest) {
        showToast(T('notBackup')); hideToast(3200);
        return;
      }
      // タグの一覧を統合（タグ名はそのまま）
      for (const t of manifest.tags || []) if (typeof t === 'string' && t && !TAGS.includes(t)) TAGS.push(t);
      saveTags();
      const bySig = new Map();
      for (const m of metaById.values()) bySig.set(m.sig, m);
      const list = manifest.photos;
      // このバックアップから基準に足すもの。履歴の無い以前のバックアップは、ファイル名と書き出した日時で記録を作る
      const L = manifest.ledger && typeof manifest.ledger === 'object' ? manifest.ledger : null;
      const selfId = (L && typeof L.self === 'string' && L.self) || `f-${(Date.parse(manifest.exported) || Date.now()).toString(36)}-${(file.name || '').length}`;
      const selfRec = (L && Array.isArray(L.backups) && L.backups.find((x) => x && x.id === selfId)) ||
        { id: selfId, file: file.name || '', at: Date.parse(manifest.exported) || Date.now(), dev: '', n: (manifest.photos || []).filter((r) => r && r.file).length, kind: manifest.partial ? 'new' : 'full' };
      const inBackup = Array.isArray(manifest.baseline) ? manifest.baseline.filter((x) => typeof x === 'string').map((x) => [x, 0, '']) : [];
      let done = 0;
      const tick = () => showToast(T('importing', done, list.length), done / list.length);
      tick();
      for (const r of list) {
        try {
          const tags = Array.isArray(r.tags) ? r.tags.filter((t) => typeof t === 'string' && t) : [];
          for (const t of tags) if (!TAGS.includes(t)) TAGS.push(t);
          const memo = typeof r.memo === 'string' ? r.memo.slice(0, MEMO_MAX) : '';
          const have = r.sig && bySig.get(r.sig);
          if (have) {
            // 登録済み: タグは合わせる。メモは空のときだけ入れる（書いたメモは上書きしない）
            const set = new Set([...(have.tags || []), ...tags]);
            const nextTags = TAGS.filter((t) => set.has(t));
            const nextMemo = have.memo || memo;
            if (nextTags.length !== (have.tags || []).length || (nextMemo || '') !== (have.memo || '')) {
              if (nextTags.length) have.tags = nextTags;
              if (nextMemo) have.memo = nextMemo;
              await putMeta(have);
            }
            // 壊れている写真なら、バックアップの写真で入れ替える
            if (await isBroken(have.id)) {
              const { blob, thumb } = await photoFromBackup(zip, r);
              await replaceBlobs(have.id, blob, thumb, r.name);
            }
            if (r.file) inBackup.push([have.sig, Number(r.date) || have.date || 0, r.name || '', selfId]);
            merged++;
          } else if (r.file) {
            const { blob, thumb } = await photoFromBackup(zip, r);
            const date = Number(r.date) || Number(r.added) || Date.now();
            const sig = r.sig || `${r.name}|${blob.size}|${date}`;
            const rec = await addPhoto(blob, thumb, sig, date, { name: r.name, added: Number(r.added) || undefined, tags, memo });
            sigs.add(sig);
            inBackup.push([sig, date, r.name || '', selfId]);
            bySig.set(sig, rec);
            metaById.set(rec.id, rec);
            all.push({ id: rec.id, date: rec.date });
            sortItems();
            queueRender();
            added++;
          }
        } catch (err) {
          console.warn('import failed', r && r.file, err);
          failed++;
        }
        done++; tick();
      }
      saveTags();
      mergeRooms(manifest.rooms);
      addToLedger([...(L && Array.isArray(L.backups) ? L.backups : []), selfRec], [...(L && Array.isArray(L.photos) ? L.photos : []), ...inBackup]);
      sortItems();
      render();
      let msg = added ? T('imported', added) : T('noneAdded');
      if (merged) msg += T('merged', merged);
      if (failed) msg += T('failed', failed);
      showToast(msg, 1);
      hideToast(3600);
      if (added && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } finally {
      backupBusy = false;
    }
  }

  // メニュー（⋯）: バックアップと言語
  function setMoreMenu(open) {
    moreMenu.hidden = !open;
    moreBtn.classList.toggle('on', open);
    $('#exportBtn').disabled = !all.length || backupBusy;
    const n = newSinceBackup();
    exportNewBtn.textContent = T('exportNew', n);
    exportNewBtn.disabled = !n || backupBusy;
  }
  moreBtn.addEventListener('click', () => setMoreMenu(moreMenu.hidden));
  document.addEventListener('click', (e) => {
    if (moreMenu.hidden) return;
    if (!e.composedPath().some((n) => n === moreMenu || n === moreBtn)) setMoreMenu(false);
  });
  const exportNewBtn = $('#exportNewBtn');
  for (const b of [$('#exportBtn'), exportNewBtn]) {
    b.addEventListener('click', async () => {
      setMoreMenu(false);
      endSave();
      const res = await exportBackup(false, b === exportNewBtn);
      if (res) askToSave(res);
    });
  }
  for (const input of document.querySelectorAll('.backupInput')) {
    input.addEventListener('change', () => {
      setMoreMenu(false);
      const f = input.files && input.files[0];
      input.value = '';
      if (f) importBackup(f);
    });
  }
  // バックアップの基準（⋯ メニューから開く）
  const ledgerBox = $('#ledgerBox');
  const fmtWhen = (t, time = true) => new Date(t).toLocaleString(lang === 'ja' ? 'ja-JP' : 'en-US',
    time ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { year: 'numeric', month: 'short', day: 'numeric' });
  let missOpen = false;
  const LEDGER_ROWS = 100;
  function renderLedger() {
    const have = ledger && ledger.sigs.size;
    $('#ledgerSum').textContent = have ? T('ledgerSum', ledger.sigs.size, fmtWhen(ledger.at)) : T('ledgerNone');
    const here = new Set(all.map((x) => (metaById.get(x.id) || {}).sig));
    const nNew = all.filter((x) => isNew(x.id)).length;
    const miss = have ? [...ledger.sigs].filter((x) => !here.has(x)) : [];
    $('#ledgerNewN').textContent = nNew;
    $('#ledgerMissN').textContent = miss.length;
    $('#ledgerShow').disabled = !nNew;
    const listBtn = $('#ledgerMissShow');
    if (!miss.length) missOpen = false;
    listBtn.disabled = !miss.length;
    listBtn.textContent = T(missOpen ? 'ledgerListHide' : 'ledgerList');
    const byId = new Map((ledger ? ledger.backups : []).map((x) => [x.id, x]));
    // 写真ごとに、入っている一番新しいバックアップ。どの写真の「一番新しい」にもならないファイルは消してよい
    const keep = new Set();
    if (ledger) for (const it of ledger.info.values()) {
      let best = null;
      for (const id of it.b) { const r = byId.get(id); if (r && (!best || r.at > best.at)) best = r; }
      if (best) keep.add(best.id);
    }
    // この端末に無い写真（撮影日の新しい順）
    const ml = $('#ledgerMissList');
    ml.replaceChildren();
    ml.hidden = !missOpen;
    if (missOpen) {
      const rows = miss.map((sig) => ({ sig, it: ledger.info.get(sig) || { d: 0, nm: '', b: new Set() } })).sort((a, b) => b.it.d - a.it.d);
      for (const { sig, it } of rows.slice(0, LEDGER_ROWS)) {
        const li = document.createElement('li');
        const files = [...it.b].map((id) => byId.get(id)).filter(Boolean).sort((a, b) => b.at - a.at);
        li.innerHTML = '<span class="lname"></span><span class="lmeta"></span>';
        li.firstChild.textContent = `${it.d ? fmtWhen(it.d, false) : '—'} · ${it.nm || sig.split('|')[0] || T('noName')}`;
        li.lastChild.textContent = files.length ? T('inFile', files[0].file + (files.length > 1 ? ` (+${files.length - 1})` : '')) : T('inFileNone');
        ml.appendChild(li);
      }
      if (rows.length > LEDGER_ROWS) {
        const li = document.createElement('li');
        li.className = 'lmore';
        li.textContent = T('moreRows', rows.length - LEDGER_ROWS);
        ml.appendChild(li);
      }
    }
    // バックアップの履歴（新しい順）
    const hl = $('#ledgerHist');
    hl.replaceChildren();
    const hist = ledger ? ledger.backups.slice().reverse() : [];
    $('#ledgerHistHint').hidden = !hist.length;
    if (!hist.length) {
      const li = document.createElement('li');
      li.className = 'lmore';
      li.textContent = T('ledgerHistNone');
      hl.appendChild(li);
    }
    for (const r of hist) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="lname"></span><span class="lmeta"></span><b class="lbadge"></b>';
      li.children[0].textContent = r.file || T('noName');
      li.children[1].textContent = [fmtWhen(r.at), r.dev, T(r.kind === 'new' ? 'histNew' : 'histFull', r.n)].filter(Boolean).join(' · ');
      const k = keep.has(r.id);
      li.children[2].textContent = T(k ? 'histKeep' : 'histDrop');
      li.classList.toggle('drop', !k);
      hl.appendChild(li);
    }
  }
  function setLedger(open) {
    ledgerBox.hidden = !open;
    if (open) renderLedger();
  }
  $('#ledgerBtn').addEventListener('click', (e) => { e.stopPropagation(); setMoreMenu(false); setLedger(true); });
  $('#ledgerClose').addEventListener('click', () => setLedger(false));
  $('#ledgerMissShow').addEventListener('click', () => { missOpen = !missOpen; renderLedger(); });
  $('#ledgerShow').addEventListener('click', () => {
    setLedger(false);
    if (selecting) return;
    clearCond();
    newOnly = true;
    sortItems(); resetFold(); render();
    document.body.scrollTo({ top: 0 });
  });
  document.addEventListener('click', (e) => {
    if (ledgerBox.hidden) return;
    if (!e.composedPath().includes(ledgerBox)) setLedger(false);
  });

  /* ---- 展示室 ---- */
  const askRoomName = (now = '') => {
    const v = prompt(T('roomNamePrompt'), now);
    const name = v == null ? '' : v.replace(/\s+/g, ' ').trim().slice(0, 40);
    return name || null;
  };
  function newRoom() {
    const name = askRoomName();
    if (!name) return null;
    const r = { id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, sigs: [], at: Date.now() };
    ROOMS.push(r);
    saveRooms();
    return r;
  }
  function enterRoom(id) {
    if (selecting) toggleSelect(false);
    activeRoom = id;
    reorder = null;
    sortItems();
    render();
    document.body.scrollTo({ top: 0 });
  }
  function renderRoomBar() {
    const r = roomById(activeRoom);
    roomBar.hidden = !r;
    if (!r) return;
    roomBar.classList.toggle('ordering', !!reorder);
    $('#roomName').textContent = r.name;
    $('#roomHint').hidden = !reorder;
    for (const b of roomBar.querySelectorAll('[data-room-act]')) {
      const a = b.dataset.roomAct;
      b.hidden = reorder ? !['done', 'cancelOrder'].includes(a) : ['done', 'cancelOrder'].includes(a);
      if (a === 'order') b.disabled = ids.length < 2 || selecting;
    }
  }
  roomBar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-room-act]');
    if (!b) return;
    const a = b.dataset.roomAct, r = roomById(activeRoom);
    if (a === 'back') { activeRoom = null; reorder = null; sortItems(); render(); document.body.scrollTo({ top: 0 }); return; }
    if (!r) return;
    if (a === 'order') { if (selecting) return; reorder = []; renderRoom(); return; }
    if (a === 'cancelOrder') { reorder = null; renderRoom(); return; }
    if (a === 'done') {
      // 押した写真を押した順に先頭へ。ほかは今の順のまま後ろに
      const sigOf = (id) => (metaById.get(id) || {}).sig;
      const first = reorder.map(sigOf).filter(Boolean);
      const set = new Set(first);
      r.sigs = [...first, ...r.sigs.filter((x) => !set.has(x))];
      saveRooms();
      const moved = reorder.length;
      reorder = null;
      sortItems(); renderRoom();
      if (moved) { showToast(T('roomOrdered')); hideToast(1600); }
      return;
    }
    if (a === 'rename') { const name = askRoomName(r.name); if (name) { r.name = name; saveRooms(); renderRoom(); } return; }
    if (a === 'delete') {
      if (!confirm(T('roomDelConfirm', r.name))) return;
      ROOMS = ROOMS.filter((x) => x.id !== r.id);
      saveRooms();
      activeRoom = null; reorder = null;
      sortItems(); render();
    }
  });
  // 展示室の一覧（⋯ メニューから開く）
  const roomBox = $('#roomBox');
  function renderRoomBox() {
    const list = $('#roomList');
    list.replaceChildren();
    const bySig = new Set([...metaById.values()].map((m) => m.sig));
    if (!ROOMS.length) {
      const li = document.createElement('li');
      li.className = 'lmore';
      li.textContent = T('roomNone');
      list.appendChild(li);
    }
    for (const r of ROOMS) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = 'roomopt';
      b.dataset.room = r.id;
      b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = r.name;
      b.lastChild.textContent = T('monthCount', r.sigs.filter((x) => bySig.has(x)).length);
      li.appendChild(b);
      list.appendChild(li);
    }
  }
  function setRoomBox(open) { roomBox.hidden = !open; if (open) renderRoomBox(); }
  $('#roomsBtn').addEventListener('click', (e) => { e.stopPropagation(); setMoreMenu(false); setRoomBox(true); });
  $('#roomBoxClose').addEventListener('click', () => setRoomBox(false));
  $('#roomBoxNew').addEventListener('click', () => { const r = newRoom(); if (r) { setRoomBox(false); enterRoom(r.id); } });
  $('#roomList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-room]');
    if (!b) return;
    setRoomBox(false);
    enterRoom(b.dataset.room);
  });
  document.addEventListener('click', (e) => {
    if (!roomBox.hidden && !e.composedPath().includes(roomBox)) setRoomBox(false);
    if (!roomMenu.hidden && !e.composedPath().some((n) => n === roomMenu || n === roomSelBtn)) roomMenu.hidden = true;
  });
  // 選択した写真を展示室に飾る（展示室の中では外す）
  function hangSelected(r) {
    const add = [...selected].map((id) => (metaById.get(id) || {}).sig).filter((x) => x && !r.sigs.includes(x));
    r.sigs.push(...add);
    saveRooms();
    showToast(T('roomAdded', selected.size, r.name)); hideToast(2000);
    toggleSelect(false);
  }
  function renderRoomMenu() {
    roomMenu.replaceChildren();
    for (const r of ROOMS) {
      const b = document.createElement('button');
      b.className = 'menuopt';
      b.dataset.room = r.id;
      b.textContent = r.name;
      roomMenu.appendChild(b);
    }
    const b = document.createElement('button');
    b.className = 'menuopt roomnew';
    b.dataset.room = '';
    b.textContent = '＋ ' + T('roomNew');
    roomMenu.appendChild(b);
  }
  roomSelBtn.addEventListener('click', () => {
    if (!selected.size) return;
    if (activeRoom) {
      const r = roomById(activeRoom);
      const del = new Set([...selected].map((id) => (metaById.get(id) || {}).sig));
      const n = selected.size;
      r.sigs = r.sigs.filter((x) => !del.has(x));
      saveRooms();
      toggleSelect(false);
      sortItems(); renderRoom();
      showToast(T('roomRemoved', n, r.name)); hideToast(2000);
      return;
    }
    roomMenu.hidden = !roomMenu.hidden;
    if (!roomMenu.hidden) renderRoomMenu();
  });
  roomMenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-room]');
    if (!b) return;
    roomMenu.hidden = true;
    const r = b.dataset.room ? roomById(b.dataset.room) : newRoom();
    if (r) hangSelected(r);
  });

  // 確認用（コンソールから ZIP64 の書き出しを試す）
  window.__galleryBackup = { exportBackup, readZip };

  /* ---- 言語の切り替え ---- */
  function applyLang() {
    document.documentElement.lang = lang;
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = T(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', T(el.dataset.i18nAria));
    applyOrderLabel();
    selectBtn.textContent = T(selecting ? 'cancel' : 'select');
  }
  for (const b of [langBtn, $('#langBtn2')]) {
    b.addEventListener('click', () => {
      setMoreMenu(false);
      lang = lang === 'ja' ? 'en' : 'ja';
      localStorage.setItem('lang', lang);
      applyLang();
      render();
      if (!tagMenu.hidden) renderTagMenu();
    });
  }
  applyLang();

  async function init() {
    try {
      const meta = await getAllMeta();
      const missing = [];
      for (const m of meta) {
        metaById.set(m.id, m);
        sigs.add(m.sig);
        if (!m.date) missing.push(m);
        all.push({ id: m.id, date: m.date || m.added });
        // 写真に付いているのに一覧にないタグは一覧へ戻す
        for (const t of m.tags || []) if (!TAGS.includes(t)) { TAGS.push(t); saveTags(); }
      }
      // 以前の版の「前回のバックアップ」（localStorage lastBackup: { id, at }）から基準を作る
      if (!ledger) {
        try {
          const lb = JSON.parse(localStorage.getItem('lastBackup') || 'null');
          if (lb && Number(lb.id) > 0) addToLedger([], meta.filter((m) => m.id <= lb.id).map((m) => [m.sig, m.date || 0, '']), Number(lb.at) || Date.now());
        } catch {}
      }
      sortItems();
      render();
      if (missing.length) backfillDates(missing);
      repairBrokenPhotos(); // 以前の読み込みで壊れた写真があれば直す
    } catch (err) {
      console.error(err);
      empty.querySelector('h2').textContent = T('storageFail');
      updateUI();
    }
  }
  init();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // 新しい版に切り替わったら一度だけ再読み込みして、古いファイルとの混在を防ぐ
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloading) { reloading = true; location.reload(); }
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
})();
