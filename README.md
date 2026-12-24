<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/brand/banner-dark.svg">
    <img src=".github/brand/banner-light.svg" alt="PodBox: Notes, tasks, a Persian calendar and focus" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/da3m0nz/PodBox/releases/latest"><img src=".github/brand/badge-download.svg" alt="Download the latest release" height="24"></a>
  <img src=".github/brand/badge-platforms.svg" alt="Platforms" height="24">
  <a href="https://github.com/da3m0nz"><img src=".github/brand/badge-yorha.svg" alt="Made by YoRHa Software" height="24"></a>
</p>

<p align="center">
  <a href="#download"><b>Download</b></a> &nbsp;·&nbsp;
  <a href="#features"><b>Features</b></a> &nbsp;·&nbsp;
  <a href="#build-from-source"><b>Build from source</b></a> &nbsp;·&nbsp;
  <a href="#contributors"><b>Contributors</b></a> &nbsp;·&nbsp;
  <a href="#فارسی"><b>فارسی</b></a>
</p>

PodBox (پادباکس) is a calm Persian workspace for notes, tasks, a Solar Hijri calendar and focus sessions. It works offline, without an account, and keeps everything in a local database that you can export to JSON at any time. Try **Settings → About → Demo mode** to see it filled with sample data; the samples live in a separate database.

## Download

| Platform | File | Installs to |
|---|---|---|
| Windows 10/11 (x64) | [`PodBox-Windows-Setup.exe`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Windows-Setup.exe) | `C:\Program Files\YoRHa Software\PodBox` |
| macOS 11+ (Apple Silicon and Intel) | [`PodBox-macOS.pkg`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-macOS.pkg) | `/Applications/YoRHa Software/PodBox.app` |
| Ubuntu / Debian (amd64) | [`PodBox-Linux-amd64.deb`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Linux-amd64.deb) | `/opt/yorha-software/podbox` |
| Linux (x86_64) | [`PodBox-Linux-x86_64.AppImage`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Linux-x86_64.AppImage) | Runs without installing |
| Android 7+ (ARM64, preview) | [`PodBox-Android-arm64.apk`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Android-arm64.apk) | App storage |

Upgrading from 0.2? Export a JSON backup first (Settings → Backup). The new Windows installer removes the old per-user copy in `%LOCALAPPDATA%\PodBox`; your notes stay, because they live in the app data folder.

All versions are on the [Releases](https://github.com/da3m0nz/PodBox/releases) page, each with a `SHA256SUMS.txt` file.

## Installation notice

YoRHa Software apps are free and open source. We don't buy code-signing certificates, so your operating system shows a warning the first time you run an installer. This is expected: every release is built by GitHub Actions straight from this repository.

### Windows
1. Run `PodBox-Windows-Setup.exe`.
2. If **"Windows protected your PC"** appears, click **More info**.
3. Click **Run anyway**.
4. When Windows asks **"Do you want to allow this app to make changes to your device?"**, click **Yes**. The installer needs administrator rights to put the app in `C:\Program Files\YoRHa Software`.

### macOS
1. Open `PodBox-macOS.pkg`.
2. If macOS says the installer **"cannot be opened"**, click **Done**.
3. Open **System Settings → Privacy & Security**.
4. Scroll down and click **Open Anyway** next to the installer's name.
5. Confirm with your password and continue the installation.

### Linux
No warning is shown. Install the `.deb` with `sudo apt install ./PodBox-Linux-amd64.deb`, or make the AppImage executable and run it:
`chmod +x PodBox-Linux-x86_64.AppImage`

### Verify your download (optional)
Each release includes a `SHA256SUMS.txt` file. Compare it with:
- **Windows (PowerShell):** `Get-FileHash .\PodBox-Windows-Setup.exe`
- **macOS / Linux:** `shasum -a 256 -c SHA256SUMS.txt --ignore-missing`

## Features

- **Pod**, a floating assistant with ten moods that follows the theme and reacts to finished tasks and focus sessions. Chat needs a model connection (Gemini, OpenAI, OpenRouter or any OpenAI-compatible server, including Ollama and LM Studio). On desktop the API key is kept in the system keychain.
- Block editor with note templates, tags, edit history and full-text search
- Projects, recurring tasks, priorities, a board view and a Solar Hijri calendar
- Focus timer with ambient sounds and desktop notifications; on Windows the taskbar shows the minutes left and a small floating window controls the session
- JSON export and a transactional restore that also reads Box 1.0 backups; on desktop, up to ten compressed snapshots in SQLite (Settings → Backup → Save snapshot)
- Optional MCP server on desktop, so a trusted AI client can read and change your workspace
- Checks GitHub once a day for a new version and links to it from Settings → About

## Build from source

Install Node 24, pnpm 11.25.0, stable Rust and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/). Linux needs WebKitGTK 4.1 and libdbus (`libwebkit2gtk-4.1-dev libdbus-1-dev`). Windows uses WebView2 and MSVC. macOS needs the Xcode command line tools.

```sh
pnpm install --frozen-lockfile
pnpm desktop:dev
```

Run `pnpm dev` for the web interface alone. Tests:

```sh
pnpm build
pnpm test
cargo test --manifest-path src-tauri/Cargo.toml
```

Installers: `pnpm tauri build` builds the app and the Windows installer; `scripts/linux-deb.sh` and `scripts/macos-pkg.sh` package it for Linux and macOS (see `.github/workflows/build.yml`).

### Android

The Android Studio project is in `src-tauri/gen/android`. Install the [Tauri Android prerequisites](https://v2.tauri.app/start/prerequisites/#android), JDK 21, SDK platforms 36 and 37.0, build tools 36 and 37 and an Android NDK, and set `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME`. Then:

```sh
rustup target add aarch64-linux-android
pnpm tauri android build --debug --apk --target aarch64
```

## Builds and releases

`.github/workflows/build.yml` runs on every push and pull request: it checks the Persian text in the Markdown files, type-checks and builds the interface, runs the JavaScript and Rust tests, builds every installer, installs the previous release and upgrades it on clean Windows and Linux machines, installs the macOS package and uninstalls everything again.

A release is made from a `vX.Y.Z` tag (as a draft) or from **Actions → Build → Run workflow** with **release** ticked. Each version's notes are in `docs/releases/vX.Y.Z.md`; the **Release notes** workflow keeps published releases in step with those files.

The Android APK must be signed with the same key in every release, or Android refuses to upgrade and people have to uninstall, which deletes their data. Add the `ANDROID_KEYSTORE` secret (a base64 PKCS#12 keystore) and `ANDROID_KEYSTORE_PASSWORD` to the repository. Without them CI signs the APK with a throwaway key, which is fine for testing only.

## Data and privacy

- Desktop builds keep the workspace in `workspace.sqlite3` in the app data folder, through a single Rust-owned SQLite connection (WAL, full synchronous writes). The browser build uses IndexedDB. On the first start after 0.1, native builds copy the old IndexedDB once into SQLite; the old copy stays untouched.
- The JSON export holds tasks, notes, events, entries, folders, tags, habits, links, focus sessions and history. It doesn't hold settings, API keys or external files, and neither the JSON nor the snapshots are encrypted: keep a copy somewhere safe.
- Importing never replaces a local record with the same ID, so current edits are kept. Import only files you trust.
- The assistant sends what you ask it, with the context you choose, to the model service you set up. Nothing else leaves the device. Supabase sync is optional and off unless the build sets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (review `supabase_schema.sql` first, and never embed a service-role key).
- The WebView runs with a Content Security Policy that only allows PodBox's own scripts.

## MCP server

Off by default. Turn it on in the desktop assistant settings and give the address and token to a client you trust: it can read, change and delete your data. It listens only on `127.0.0.1`, on the first free port from 7331 to 7340, accepts authenticated JSON-RPC POSTs at `/mcp` and refuses requests with an `Origin` header, so web pages can't reach it. The token is stored in `mcp-token` in the app data folder; making a new one cancels the old one. PodBox must be running while the client uses it.

## Upgrading

- **From PodBox 0.1:** take a JSON export first. The first start of the new version moves every table into SQLite; if it is interrupted, it tries again next time.
- **From Box:** in Box, export a JSON backup from Settings. In PodBox, open Backup and restore from that file.
- Appearance settings and sign-in state stay in the interface's local storage. If you change user profile or device, import the JSON file.

Startup time and memory compared with Box: [BENCHMARK.md](BENCHMARK.md).

## Contributors

<table>
  <tr>
    <td align="center" width="140">
      <a href="https://github.com/da3m0nz"><img src="https://github.com/da3m0nz.png?size=160" width="72" alt=""><br><b>Da3m0nZ</b></a><br>
      <sub>Design · Product</sub>
    </td>
    <td align="center" width="140">
      <a href="https://github.com/claude"><img src="https://github.com/claude.png?size=160" width="72" alt=""><br><b>Claude</b></a><br>
      <sub>Engineering</sub>
    </td>
  </tr>
</table>

Ideas, bug reports and pull requests are welcome. See [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

PodBox is based on [Box](https://github.com/pixeler/Box/tree/f9c0da1cb84bbac3399fefcb637e3913376ee448) by Mahdi Khodadadi and released under the [MIT license](LICENSE). The bundled Vazirmatn font uses the [SIL Open Font License](public/fonts/LICENSE).

## ‏فارسی

<div dir="rtl">

‏پادباکس فضای کاری آرام و فارسی برای یادداشت، مدیریت کارها، تقویم شمسی و تمرکز است. بدون حساب کاربری و اینترنت کار می‌کند و همه‌چیز را در پایگاه دادهٔ محلی نگه می‌دارد که هر وقت بخواهید می‌توانید از آن خروجی JSON بگیرید. برای دیدن نمونه‌ها از «تنظیمات ← دربارهٔ پادباکس ← حالت دمو» استفاده کنید. داده‌های نمونه در پایگاه جداگانه‌ای قرار می‌گیرند.

### ‏دریافت

| ‏سیستم | ‏فایل | ‏محل نصب |
|---|---|---|
| ویندوز ۱۰ و ۱۱ (x64) | [`PodBox-Windows-Setup.exe`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Windows-Setup.exe) | `C:\Program Files\YoRHa Software\PodBox` |
| مک ۱۱ به بعد (Apple Silicon و Intel) | [`PodBox-macOS.pkg`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-macOS.pkg) | `/Applications/YoRHa Software/PodBox.app` |
| اوبونتو و دبیان (amd64) | [`PodBox-Linux-amd64.deb`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Linux-amd64.deb) | `/opt/yorha-software/podbox` |
| لینوکس (x86_64) | [`PodBox-Linux-x86_64.AppImage`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Linux-x86_64.AppImage) | بدون نصب اجرا می‌شود |
| اندروید ۷ به بعد (ARM64، آزمایشی) | [`PodBox-Android-arm64.apk`](https://github.com/da3m0nz/PodBox/releases/latest/download/PodBox-Android-arm64.apk) | حافظهٔ برنامه |

‏از نسخهٔ ۰.۲ ارتقا می‌دهید؟ اول از «تنظیمات ← پشتیبان‌گیری» یک خروجی JSON بگیرید. نصب‌کنندهٔ تازهٔ ویندوز نسخهٔ قبلی را از `%LOCALAPPDATA%\PodBox` حذف می‌کند. یادداشت‌های شما در پوشهٔ دادهٔ برنامه می‌مانند.

### ‏نکتهٔ نصب

‏برنامه‌های YoRHa Software رایگان و متن‌باز هستند. ما گواهی پولی امضای دیجیتال نمی‌خریم؛ برای همین بار اولی که فایل نصب را اجرا می‌کنید، سیستم‌عامل هشدار می‌دهد. این طبیعی است: همهٔ نسخه‌ها را GitHub Actions مستقیماً از همین مخزن می‌سازد.

- ‏**ویندوز:** اگر پیام «Windows protected your PC» آمد، روی **More info** و بعد **Run anyway** بزنید. وقتی ویندوز برای دسترسی مدیر سؤال کرد، **Yes** را بزنید.
- ‏**مک:** اگر پیام داد که فایل نصب «cannot be opened»، روی **Done** بزنید. به **System Settings ← Privacy & Security** بروید، پایین صفحه کنار نام فایل روی **Open Anyway** بزنید و با رمز عبور تأیید کنید.
- ‏**لینوکس:** هشداری نمی‌بینید.

‏برای اطمینان از سالم بودن فایل، آن را با `SHA256SUMS.txt` همان نسخه مقایسه کنید.

### ‏امکانات

- ‏پاد، دستیار شناور با ده حالت چهره که با تم برنامه هماهنگ است و به تکمیل کارها و جلسه‌های تمرکز واکنش نشان می‌دهد. گفت‌وگو به اتصال مدل نیاز دارد. در دسکتاپ کلید API در گاوصندوق سیستم نگه داشته می‌شود.
- ‏ویرایشگر بلوکی، قالب یادداشت، برچسب، تاریخچهٔ ویرایش و جست‌وجو
- ‏پروژه، کار تکرارشونده، اولویت، نمای برد و تقویم شمسی
- ‏تایمر تمرکز با صدای محیط و اعلان دسکتاپ. در ویندوز آیکون تسک‌بار دقیقه‌های باقی‌مانده را نشان می‌دهد.
- ‏خروجی JSON و بازیابی در یک تراکنش، با پشتیبانی از خروجی Box 1.0. در دسکتاپ تا ده نسخهٔ فشرده در SQLite نگه داشته می‌شود.
- ‏سرور MCP اختیاری در دسکتاپ، برای کلاینت هوش مصنوعی مورد اعتماد
- ‏بررسی روزانهٔ نسخهٔ تازه در GitHub و نمایش پیوند آن در «تنظیمات ← دربارهٔ پادباکس»

### ‏ساخت از کد

‏راهنمای کامل در بخش انگلیسی Build from source آمده است. به طور خلاصه Node 24، pnpm، Rust و پیش‌نیازهای Tauri 2 را نصب کنید و دستورهای `pnpm install --frozen-lockfile` و `pnpm desktop:dev` را اجرا کنید.

### ‏داده و حریم خصوصی

‏خروجی JSON شامل کارها، یادداشت‌ها، رویدادها، ورودی‌ها، پوشه‌ها، برچسب‌ها، عادت‌ها، ارتباط‌ها، جلسات تمرکز و تاریخچه است. تنظیمات، کلیدهای API و فایل‌های خارجی در خروجی نیستند. فایل JSON و نسخه‌های SQLite رمزگذاری نمی‌شوند، پس یک نسخه را در جای امن دیگری هم نگه دارید. هنگام بازیابی، رکوردهای دارای شناسهٔ تکراری جایگزین دادهٔ محلی نمی‌شوند. فقط فایل مورد اعتماد را وارد کنید.

### ‏انتقال از Box

‏در Box از تنظیمات فایل پشتیبان JSON بگیرید. در پادباکس از بخش پشتیبان‌گیری، بازیابی از فایل را انتخاب کنید.

### ‏مجوز

‏پادباکس بر پایهٔ Box اثر مهدی خدادادی ساخته شده و با مجوز MIT منتشر می‌شود.

</div>

---

<p align="center">
  <a href="https://github.com/da3m0nz">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/brand/logo-paper.svg">
      <img src=".github/brand/logo-ink.svg" alt="YoRHa Software" height="40">
    </picture>
  </a>
</p>
<p align="center"><sub>Designed by <a href="https://github.com/da3m0nz">Da3m0nZ</a> · Built with <a href="https://github.com/claude">Claude</a> · © 2026 YoRHa Software</sub></p>
