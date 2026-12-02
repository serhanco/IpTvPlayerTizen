# IpTvPlayerTizen (Alfa IPTV)

A lightweight, high-performance, remote-friendly IPTV player built for Samsung Tizen Smart TVs (Tizen 2.4 – 8.0+).

- **Default Language:** English (with automatic system language detection and full **Turkish / Türkçe** support)
- **Repository:** [github.com/serhanco/IpTvPlayerTizen](https://github.com/serhanco/IpTvPlayerTizen)

---

## Features

- **High-Performance Chunked M3U Parser:** Parses 25,000+ channels, movies, and series without freezing the TV UI, and caches playlists in IndexedDB. Supports both standard `group-title` / `tvg-logo` / `tvg-id` tags and attribute-less `ALFA_IPTV.m3u` playlists, automatically classifying entries into **Live TV**, **Movies**, and **Series** (with season/episode grouping) plus quality tags (`SD`, `HD`, `FULL HD`, `HEVC`, `4K`).
- **6 OLED-Friendly Dark Themes:** Persisted across sessions:
  - Ocean (`#8AB4F8`)
  - Emerald (`#34D399`)
  - Sunset (`#FB923C`)
  - Amethyst (`#C084FC`)
  - Ruby (`#F87171`)
  - Silver (`#E5E7EB`)
- **Bilingual UI (English & Turkish):** Automatically detects the TV's system locale (`tr-*` -> Turkish, otherwise English) and can be switched anytime in Settings (`Auto (System)` / `English` / `Türkçe`).
- **Sleep Timer:** `15`, `30`, `45`, `60`, `90`, and `120` minute presets with a live countdown badge, `Cancel` action, and Tizen power/screen-off (or dimming) on expiry.
- **Voice Search (`en-US` / `tr-TR`):** Supports Tizen Voice/STT and Web Speech API aligned with the active UI language.
- **Experimental Settings:** Hardware-dependent picture/decoder options tucked inside Settings (*"Behavior may vary depending on TV firmware"*).
- **Session-Guarded Network Protection:** Tracks active playback session IDs so stale reconnect timers from previous channels never overwrite an active stream with `"Reconnecting..."` / `"Yeniden bağlanıyor..."`, and auto-resumes when connectivity returns.
- **Built-in GitHub Releases Updater:** Compares the installed `config.xml` version against [GitHub Releases](https://github.com/serhanco/IpTvPlayerTizen/releases/latest) and surfaces release notes and `.wgt` download links.
- **Developer & Contact Card:** In-app QR codes for Serhan Demirel's website, email, Instagram, GitHub, and LinkedIn.

---

## Installation & Sideloading

### Option 1: Download `.wgt` from GitHub Releases
1. Download the latest `IpTvPlayerTizen-v*.wgt` from [GitHub Releases](https://github.com/serhanco/IpTvPlayerTizen/releases/latest).

### Option 2: Sideload via Developer Mode & `sdb install`
1. Open the **Apps** screen on your Samsung TV and press `1` `2` `3` `4` `5` on the remote.
2. Turn **Developer Mode** `On`, enter your computer's local IP address, and restart the TV.
3. Connect and install using Tizen's `sdb` CLI:
   ```bash
   sdb connect <TV_IP_ADDRESS>:26101
   sdb install dist/IpTvPlayerTizen-v1.0.0.wgt
   ```

### Option 3: Tizen Studio
1. In Tizen Studio, choose **File -> Import -> Tizen -> Tizen Project** and select this repository folder.
2. Connect your TV in Device Manager, then right-click the project and select **Run As -> Tizen Web Application**.

### Option 4: Build `.wgt` Locally (No Tizen Studio Required)
Requires Node.js 18+:
```bash
node scripts/package-wgt.mjs
```
The packaged archive is written to `dist/IpTvPlayerTizen-v<version>.wgt`.

---

## M3U Playlist Usage

1. Open **Settings -> Playlist** on your TV.
2. Enter an M3U / M3U8 URL (or load a local `.m3u` file) and save.
3. Channels are automatically organized into **Live TV**, **Movies**, and **Series**, with favorites, recent history, and paged/windowed rendering for smooth D-Pad scrolling.

---

## Automated GitHub Releases

Pushing a version tag (`v*`) triggers `.github/workflows/release.yml`, which runs `npm test`, builds `dist/IpTvPlayerTizen-v<version>.wgt` via `node scripts/package-wgt.mjs`, and publishes a GitHub Release with auto-generated release notes and the `.wgt` asset attached:

```bash
git tag v1.0.1
git push --tags
```

You can also trigger the workflow manually from the GitHub **Actions** tab (`workflow_dispatch`).

---

## Remote Control Shortcuts

| Key | Action |
| --- | --- |
| **D-Pad (Up/Down/Left/Right)** | Navigate menus, categories, channels, and settings |
| **OK / Enter** | Play selected channel/item or toggle setting |
| **Back / Return** | Exit fullscreen, close modal/menu, or go back |
| **Channel + / Channel -** | Switch to next / previous live channel |
| **Play / Pause** | Pause or resume playback |
| **Stop** | Stop playback and return to the channel list |
| **Info** | Show channel / stream info overlay |
| **Search / Voice** | Open voice search (`en-US` / `tr-TR`) or text search |
| **Color Keys (Red/Green/Yellow/Blue)** | Quick shortcuts for categories, favorites, sleep timer, and refresh |
