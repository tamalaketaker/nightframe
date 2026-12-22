# NightFrame

English | [日本語](README.ja.md)

A lightweight photo gallery for iPad and iPhone that keeps your photos private. The app is available in **English and Japanese**.
**Your photos never leave your device** — no uploads, no account, no tracking, no ads, and it works offline.
To use the same gallery on your iPad and iPhone, save a backup to iCloud Drive and import it on the other device.
**Local-first, no server needed.** It's just static files, so you can also host your own copy — fork the repository and turn on GitHub Pages.
Plain HTML / CSS / JavaScript only — no framework, no external libraries, no build step.

Live: https://nightframe-gallery.pages.dev/

The look is a night-time gallery hung with white frames: a black room, and color only in your photos.
Each photo sits in a double-line frame with small corner fittings, the whole screen is framed in a thin
acanthus border, and a photo opened full screen gets an ornate frame of scrolling leaves.
All ornaments are drawn as inline SVG — no image files, no web fonts.

<p align="center"><img src="docs/grid.jpg" width="720" alt="The photo grid: framed thumbnails folded by year and month, with tags along the top"></p>

<p align="center"><img src="docs/viewer.jpg" width="720" alt="A photo opened full screen in the ornate frame, with the Exif panel open"></p>
<p align="center">In full screen, tap the photo once to open the Exif details (date, camera, lens, settings) and your note. Tap again to close.</p>

## Supported devices

| | |
| --- | --- |
| **Recommended** | iPadOS / iOS **16.4 or later**, in Safari or added to the Home Screen |
| **Minimum** | iPadOS / iOS **15** (iPad Air 2, iPad mini 4, iPad 5th gen, every iPad Pro, iPhone 6s and later) |
| Checked on | Screen sizes of iPad Pro 13-inch (M4, portrait / landscape), iPhone 16 Pro (portrait / landscape) and iPhone SE (320px wide) in WebKit, the engine behind Safari |

- Older versions or features that may not work:
  - iPadOS / iOS 14 and earlier: not supported (the grid layout breaks without CSS `aspect-ratio`, among other issues).
  - Below 16.4: a backup that was unzipped and then re-compressed with **Compress** in the Files app can't be read (needs `DecompressionStream`). Backups exported by the app work on 15 and later.
  - HEIC photos: picking from the Photos library converts them to JPEG automatically. HEIC files chosen from the Files app are shown only on iPadOS / iOS 17 or later.
- Chrome / Edge / Firefox on iPad and iPhone use the same engine as Safari, so they should work too. Safari (or the Home Screen app) is still recommended because each browser keeps its own photos.
- Android and computers: it probably runs in recent Chrome, Edge, Safari and Firefox, but these are not tested and the layout and gestures are made for iPad / iPhone.
- For long-term use, **add it to the Home Screen**. A site that is only opened in Safari may have its data cleared by Safari if it isn't used for a while.

## Features

### Grid
- Tap **Add** (or **Choose photos**) to import photos (multiple selection; duplicates are skipped)
- Photos are grouped **by year and month** using the capture date (Exif DateTimeOriginal, or the file date). Tap a year or month to fold or unfold it. Only the top year and its top month start open, so even a large collection stays easy to browse; changing the sort order or tag filter opens the new top. Closing a full-screen photo opens its month. When there are photos from two or more years, the years are listed above the grid: tap one to open that year and jump to it
- Switch the order with the button at the top right: **Oldest → Newest → Added** (remembered on the device). **Added** puts the photos you imported most recently first, grouped by the month you imported them
- Three thumbnail sizes (larger on iPad; 4 / 3 / 2 columns on iPhone)
- **Select** mode to delete or tag several photos at once
- **Rooms**: hang the photos you pick in a room and arrange them in your own order. In **Select**, tap **Room** to hang the selected photos (or make a new room there). Open a room from ⋯ → **Rooms**; inside, **Reorder** lets you tap photos in the order you want them first, **Take down** (in Select) removes photos from the room, and **Rename** / **Delete** manage the room. Deleting a room never deletes photos. Rooms are saved in backups
- Filter with the tag cloud. Tap several tags to combine them (**Match all** / **Match any** switches how), and add **No tags**, **With notes** or **Not in the baseline** on top. **All** clears the filter. With more than 10 tags, the first 10 are shown — tap **Show N more** to see them all
- Manage tags right from the grid: **＋ New tag** at the end of the tag cloud creates one, and **Edit** lets you rename a tag (tap its name) or delete it (**Delete**). Renaming to an existing name merges the two. Add tags to photos with **Select** → **Tag**
- Thumbnails load lazily, and ones far off-screen are released from memory

### Full screen (tap a photo)
- Swipe left / right for the next / previous photo; swipe down or tap ✕ to close
- **Pinch to zoom** (up to 6×); drag with one finger while zoomed
- **Double-tap** to zoom to 2.5× and back
- **Single tap** (or the ⓘ button) shows / hides the **Exif info**
  - Date and time, camera and lens, ISO, focal length (35mm equivalent), aperture, shutter speed, exposure compensation
  - File name, resolution, file size, format, flash, white balance, software, location (latitude, longitude, altitude)
- **Notes**: write a note for each photo (retouching details, etc.) at the top of the info panel. Saved automatically as you type. Photos with a note get a small mark on ⓘ
- **Add tag** to add or remove tags on a photo, or create new tags (there are no tags at first — create your own with **New tag**). **Edit** in that menu renames (tap a tag) or deletes tags. With 8 or more tags, a search box at the top of the menu narrows the list
- 🗑 to delete
- Trackpad pinch and scroll on iPad / Mac are supported too

### Backup
Use **Export backup** / **Import backup** in the ⋯ menu at the top right.

- **Export backup** saves every photo with its tags, notes and dates into one file (`gallery-backup-YYYY-MM-DD.gallerybackup`). When it's ready, tap **Save** and choose where to keep it from the share sheet (e.g. "Save to Files" → iCloud Drive)
- **Export new photos only** saves just the photos that aren't in the **backup baseline** yet, plus the tags and notes of all photos (`…-new.gallerybackup`). The files stay small, so you can back up often. To restore everything, import the last full backup and every "new" file after it — in any order. Make a full backup now and then, and you can delete the older files
- **Backup baseline** (⋯ menu) is the list of photos that are already in a backup you saved or imported. It travels inside each backup file, so a photo imported from another device's backup counts as backed up and won't be exported again. The panel shows how many photos are not in the baseline (tap **Show** to see just those; tap the chip above the grid to go back) and how many baseline photos are not on this device. **List** shows those photos (date, file name, and the backup file that holds them), so you know which file to import
- **Backup history** (in the same panel) lists the backup files the baseline came from: file name, date, device, and full / new with the photo count. Files marked **Keep** are enough to restore every photo in the baseline; a file marked **Can delete** has all its photos in a newer file too
- **Import backup** restores from that file — on another iPad / iPhone too. Photos already in the app aren't added twice; their tags are combined, and a note is filled in only if the photo has none
- Also available as **Import backup** on the empty screen
- **Sync between iPad and iPhone with iCloud Drive**: export a backup (or just the new photos) on one device and save it to iCloud Drive ("Save to Files" → iCloud Drive), then import that file on the other. Only new photos are added, and tags are merged, so you can repeat this whenever you've added more. It's a manual sync: photos deleted on one device aren't deleted on the other. The app itself never uploads anything — iCloud is used only because you save the file there
- The file is an uncompressed ZIP: `manifest.json` (tags, notes, dates) + `photos/` (original files, Exif intact) + `thumbs/`. It uses its own extension so that tapping it in the Files app doesn't unzip it. To look inside, rename it to `.zip`
- If a backup does get unzipped, long-press the folder in the Files app → **Compress**, then import the resulting `.zip`. Backups saved as `.zip` by earlier versions can be imported as they are

### Other
- Switch between **English / Japanese** from the header on iPad, or the ⋯ menu on iPhone (English by default; your choice is remembered on the device; tag names are not translated)
- Dark theme
- Layouts for iPad and iPhone, portrait and landscape (on narrow screens like iPhone SE, the logo shows only the crow)
- Installable PWA that works offline once opened

## Privacy

Photos are stored **only on your device (Safari's IndexedDB)**.
Nothing is uploaded and the app makes no external requests.
The service worker caches only the app's own files.
Exif location is shown as numbers only — it is never sent to a map service.
A backup file goes only where you choose to save it. It contains your original photos, including their Exif location.

Deleting in the app does not affect the Photos app on your iPad (imported photos are copies).

> **Notes**
> - Clearing Safari's "History and Website Data" also deletes your saved photos. Export a backup from time to time.
>   To make this less likely, the app requests persistent storage with `navigator.storage.persist()` when importing.
> - The Home Screen app and the page opened in Safari use separate storage.
> - Location data may be removed when you pick photos (see "Options" in the photo picker).

## How to use

### Add to the Home Screen on iPad / iPhone

Open the live URL in Safari, then tap Share → "Add to Home Screen".

### Updates

When a new version is published, it is picked up the next time you open the app (it may reload once automatically).
If it doesn't show up right away, close and reopen the app, or reload in Safari.

## Files

```
index.html             Markup (icons are inline SVG)
style.css              Styles (dark theme, iPhone layout)
app.js                 The app (IndexedDB storage, Exif reading, grid, full screen, gestures, Japanese/English text)
sw.js                  Service worker (offline cache of the app files)
manifest.webmanifest   PWA manifest
icons/                 Icons (192 / 512 / apple-touch-icon)
.nojekyll              Disables Jekyll on GitHub Pages
README.ja.md           This README in Japanese
LICENSE                MIT License
docs/                  Screenshots for this README (not part of the app)
```

### Data format (IndexedDB `gallery`)

| Store | Contents |
| --- | --- |
| `meta` | `{ id, sig, added, date, tags, memo }` for the grid (`date` is the capture time, `memo` is the photo's note) |
| `thumbs` | `{ id, blob }` thumbnail (JPEG, 400px on the short side) |
| `photos` | `{ id, blob, name }` original image |

## License

[MIT](LICENSE). You may use, modify and redistribute it; keep the copyright notice and license text.
