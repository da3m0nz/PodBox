<p align="center"><img src="public/podbox.svg" width="88" alt="PodBox"></p>

# PodBox | پادباکس

<div dir="rtl">

پادباکس فضای کار فارسی برای یادداشت، مدیریت کارها، تقویم شمسی و تمرکز است. نسخهٔ ۰.۲.۲ بدون حساب کاربری و اینترنت کار می‌کند. برای دیدن نمونه‌ها از «تنظیمات ← دربارهٔ پادباکس ← حالت دمو» استفاده کنید. داده‌های نمونه در پایگاه جداگانه قرار می‌گیرند.

### نصب

[دریافت فایل‌های نصب از GitHub Releases](https://github.com/da3m0nz/PodBox/releases/tag/v0.2.2)

برای ویندوز x64 فایل EXE، برای مک‌های Apple Silicon فایل DMG، برای دبیان و اوبونتوی amd64 فایل DEB و برای اندروید ARM64 فایل APK را بگیرید. نصب‌کنندهٔ ویندوز امضای دیجیتال ندارد. گواهی اندروید مخصوص همین نسخهٔ آزمایشی است. پیش از حذف و نصب مجدد حتماً خروجی JSON را بیرون از پوشهٔ برنامه نگه دارید.

### امکانات

- پاد، دستیار شناور با ده حالت چهره، هماهنگ با تم و واکنش به تکمیل کارها و جلسه‌های تمرکز. گفت‌وگو به اتصال مدل نیاز دارد.
- ویرایشگر بلوکی، قالب یادداشت، برچسب، تاریخچه و جست‌وجو
- پروژه، کار تکرارشونده، اولویت، نمای برد و تقویم شمسی
- تایمر تمرکز، صدای محیط و اعلان دسکتاپ هنگام باز بودن برنامه
- خروجی JSON و بازیابی گروهی در یک تراکنش، با قابلیت خواندن خروجی نسخهٔ ۱٫۰ برنامهٔ Box
- در نسخهٔ محلی دسکتاپ، نگهداری ده نسخهٔ فشرده در SQLite با انتخاب «ثبت نسخه» در تنظیمات پشتیبان‌گیری

### ارتقا از پادباکس ۰.۱

قبل از به‌روزرسانی یک خروجی JSON بگیرید. اولین بار که نسخهٔ جدید را با همان پروفایل و شناسهٔ برنامه اجرا می‌کنید، همهٔ جدول‌های قبلی به‌صورت خودکار به SQLite منتقل می‌شوند. اگر عملیات قطع شود، برنامه هنگام اجرای بعدی دوباره تلاش می‌کند. نسخهٔ قدیمی IndexedDB باقی می‌ماند و تغییرات جدید به آن برنمی‌گردد. برای بازگشت به نسخهٔ قبلی از خروجی JSON استفاده کنید.

تنظیمات ظاهری و وضعیت ورود همچنان در فضای محلی رابط کاربری‌اند. اگر نمایهٔ کاربری یا دستگاه را عوض کردید، فایل JSON را وارد کنید.

### امکانات بومی

- در تنظیمات دستیار دسکتاپ، اتصال MCP را روشن کنید و آدرس و توکن را به کلاینت مطمئن بدهید. این دسترسی امکان خواندن، تغییر و حذف داده‌ها را می‌دهد. با ساخت توکن جدید دسترسی قبلی باطل می‌شود.
- در ویندوز، آیکون تسک‌بار دقیقه‌های باقی‌مانده را نشان می‌دهد. پنجرهٔ شناور تمرکز برای مکث، ادامه، افزودن زمان و کنترل صدا است.
- برای ساخت فایل تست اندروید روی پردازندهٔ ARM64 از گردش‌کار Android ARM64 در بخش Actions استفاده کنید.

### انتقال از Box

در Box از تنظیمات فایل پشتیبان JSON بگیرید. در پادباکس از بخش پشتیبان‌گیری، بازیابی از فایل را انتخاب کنید. فقط فایل مورد اعتماد را وارد کنید. رکوردهای دارای شناسهٔ تکراری با دادهٔ محلی جایگزین نمی‌شوند و ویرایش‌های فعلی حفظ می‌شوند. برای برگرداندن متن قبلی یک یادداشت، از تاریخچهٔ ویرایش استفاده کنید.

خروجی جدید شامل کارها، یادداشت‌ها، رویدادها، ورودی‌ها، پوشه‌ها، برچسب‌ها، عادت‌ها، ارتباط‌ها، جلسات تمرکز و تاریخچه است. تنظیمات، کلیدهای API و فایل‌های خارجی در خروجی نیستند. فایل JSON و نسخه‌های SQLite رمزگذاری نمی‌شوند. برای حفاظت در برابر خرابی دستگاه، فایل JSON را در جای امن دیگری هم نگه دارید.

</div>

[مقایسهٔ زمان اجرا و مصرف حافظه با Box](BENCHMARK.md)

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
- React and TypeScript retain the RTL workspace. In Tauri builds the Rust storage command owns a single SQLite connection in the app local data directory. The eleven logical tables use a composite primary key and expression indexes in `workspace.sqlite3`. WAL mode and FULL synchronous writes are enabled. The browser build continues to use Dexie/IndexedDB. Native builds open the previous IndexedDB only for a one-time copy. Each workspace has its own migration marker. A portable import preserves local rows with matching IDs. The editor and other large views load on demand. Snapshot creation is manual and disabled in demo and cloud builds.
- Supabase is optional. Review `supabase_schema.sql` before configuring your own project with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never embed a service-role key. Optional AI providers receive the context you submit to them.
- The desktop MCP server is off by default. It binds only to IPv4 loopback, picking the first free port from 7331 through 7340. It accepts authenticated JSON-RPC POSTs at `/mcp` and rejects requests with an Origin header. The bearer token is stored locally in `mcp-token`. Use a trusted client that can send the Authorization header. Keep PodBox running while using the tools.
- Native PDF output depends on WebView print support. Desktop installers are unsigned.

## Android

The Android Studio project is tracked in `src-tauri/gen/android`. Install the [Tauri Android prerequisites](https://v2.tauri.app/start/prerequisites/#android), JDK 21, SDK platforms 36 and 37.0, build tools 36 and 37 and an Android NDK. Set `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME`. With the frontend dependencies installed, run

```sh
rustup target add aarch64-linux-android
pnpm tauri android build --debug --apk --target aarch64
```

The debug-signed APK is under `src-tauri/gen/android/app/build/outputs/apk/`. For distribution, configure your own release signing keys outside Git. The Android app uses its own private data directory. Use JSON to transfer a workspace from Box or another device. The MCP listener and Windows controls are desktop-only.

Based on [pixeler/Box](https://github.com/pixeler/Box/tree/f9c0da1cb84bbac3399fefcb637e3913376ee448) by Mahdi Khodadadi, under the [MIT license](LICENSE). The bundled Vazirmatn font uses the [SIL Open Font License](public/fonts/LICENSE).
