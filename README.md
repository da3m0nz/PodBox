<p align="center"><img src="public/podbox.svg" width="88" alt="PodBox"></p>

# PodBox | پادباکس

<div dir="rtl">

پادباکس فضای کار فارسی برای یادداشت، مدیریت کارها، تقویم شمسی و تمرکز است. نسخهٔ ۰.۱.۰ بدون حساب کاربری و اینترنت کار می‌کند. برای دیدن نمونه‌ها از «تنظیمات ← دربارهٔ پادباکس ← حالت دمو» استفاده کنید. داده‌های نمونه در پایگاه جداگانه قرار می‌گیرند.

### امکانات

- ویرایشگر بلوکی، قالب یادداشت، برچسب، تاریخچه و جست‌وجو
- پروژه، کار تکرارشونده، اولویت، نمای برد و تقویم شمسی
- تایمر تمرکز، صدای محیط و اعلان دسکتاپ هنگام باز بودن برنامه
- خروجی JSON و بازیابی گروهی در یک تراکنش، با قابلیت خواندن خروجی نسخهٔ ۱٫۰ برنامهٔ Box
- در نسخهٔ محلی دسکتاپ، نگهداری ده نسخهٔ فشرده در SQLite با انتخاب «ثبت نسخه» در تنظیمات پشتیبان‌گیری

### انتقال از Box

در Box از تنظیمات فایل پشتیبان JSON بگیرید. در پادباکس از بخش پشتیبان‌گیری، بازیابی از فایل را انتخاب کنید. فقط فایل مورد اعتماد را وارد کنید. رکوردهای دارای شناسهٔ تکراری با دادهٔ محلی جایگزین نمی‌شوند و ویرایش‌های فعلی حفظ می‌شوند. برای برگرداندن متن قبلی یک یادداشت، از تاریخچهٔ ویرایش استفاده کنید.

خروجی جدید شامل کارها، یادداشت‌ها، رویدادها، ورودی‌ها، پوشه‌ها، برچسب‌ها، عادت‌ها، ارتباط‌ها، جلسات تمرکز و تاریخچه است. تنظیمات، کلیدهای API و فایل‌های خارجی در خروجی نیستند. فایل JSON و نسخه‌های SQLite رمزگذاری نمی‌شوند. برای حفاظت در برابر خرابی دستگاه، فایل JSON را در جای امن دیگری هم نگه دارید.

</div>

## Development

Install Node 24, pnpm 11.25.0, stable Rust and the [Tauri 2 platform prerequisites](https://v2.tauri.app/start/prerequisites/). Linux needs WebKitGTK 4.1. Windows uses WebView2 and MSVC. macOS requires Xcode command line tools.

```sh
pnpm install --frozen-lockfile
pnpm desktop:dev
```

Run `pnpm desktop:build` for a release package in `src-tauri/target/release/bundle/`. Run `pnpm dev` for the web UI alone. Browser, development and installed builds can have separate WebView origins. Use JSON to transfer data.

```sh
pnpm test
pnpm build
cargo test --locked --manifest-path src-tauri/Cargo.toml
BENCH=1 pnpm test
```

The optional benchmark compares sequential lookups and inserts with a validated, batched merge of 3,000 tasks over five runs in fake-indexeddb. It does not measure startup time or actual disk throughput.

## Architecture and scope

- Tauri 2 uses the system WebView. Rust handles native file export with atomic replacement, OS dialogs, notifications and a gzip snapshot store in the application local data directory (`snapshots.sqlite3`). Compression and disk I/O run off the UI thread. Each uncompressed snapshot is limited to 128 MiB.
- React and TypeScript retain the RTL workspace. Dexie/IndexedDB remains the primary store. The editor and other large views load on demand. Snapshot creation is manual and disabled in demo and cloud builds.
- Supabase is optional. Review `supabase_schema.sql` before configuring your own project with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never embed a service-role key. Optional AI providers receive the context you submit to them.
- This desktop port does not include the Electron MCP server, Windows taskbar HUD or Android packaging. Native PDF output depends on WebView print support. Installers are unsigned.

Based on [pixeler/Box](https://github.com/pixeler/Box/tree/f9c0da1cb84bbac3399fefcb637e3913376ee448) by Mahdi Khodadadi, under the [MIT license](LICENSE). The bundled Vazirmatn font uses the [SIL Open Font License](public/fonts/LICENSE).
