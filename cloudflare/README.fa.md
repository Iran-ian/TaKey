# takey-auth — بک‌اند ورود و ستاره و دیدگاه سایت TaKey

این Worker سایت را به GitHub وصل می‌کند تا مرورگر دیگر برای «ستاره‌دادن» و «ثبت دیدگاه» به `api.github.com` درخواست نفرستد. سایت همچنان روی GitHub Pages می‌ماند و Worker روی پلن رایگان `workers.dev` اجرا می‌شود؛ بدون VPS و بدون دیتابیس.

## چه چیزی کجا ذخیره می‌شود

- `GITHUB_CLIENT_SECRET` فقط به‌صورت Secret در Worker ذخیره می‌شود (`wrangler secret put`) و هرگز در کد یا مخزن نیست.
- توکن هر کاربر فقط در `localStorage` مرورگر خودش است و فقط برای همان کاربر استفاده می‌شود؛ Worker هیچ توکنی را ذخیره یا لاگ نمی‌کند.
- نام Worker: `takey-auth`، آدرس: `https://takey-auth.<subdomain>.workers.dev`.

## تنظیم GitHub App («Ta Key Connect»)

App مورد استفاده: **Ta Key Connect** — App ID `6043445`، Client ID `Iv23liUs1G6pYZdwNU0u`، صفحهٔ عمومی: https://github.com/apps/ta-key-connect

در صفحهٔ App (Settings → Developer settings → GitHub Apps → Ta Key Connect):

1. **User authorization callback URL**: `https://iran-ian.github.io/TaKey/auth/callback.html` (باید بایت‌به‌بایت همین باشد).
2. **Account permissions → Starring: Read and write**. (این مجوز «کاربر» است، نه مجوز مخزن؛ ستاره عملی روی حساب کاربر است.)
3. **Repository permissions → Issues: Read and write** و **Metadata: Read-only**.
4. **Expire user authorization tokens** را روشن کنید تا Refresh Token صادر شود (توکن دسترسی ۸ ساعت، Refresh Token ۶ ماه و با هر استفاده چرخشی).
5. **Device Flow** را خاموش بگذارید (طبق طراحی، از Device Flow استفاده نمی‌کنیم).
6. App را روی مخزن `Iran-ian/TaKey` **نصب** کنید؛ بدون نصب، ساخت Issue با توکن کاربر ممکن نیست.

## استقرار

راه ساده (GitHub Actions): Secretهای `CLOUDFLARE_API_TOKEN`، `CLOUDFLARE_ACCOUNT_ID` و `GITHUB_CLIENT_SECRET` را در **Settings → Secrets and variables → Actions** مخزن بگذارید. workflow `deploy-worker.yml` با هر push روی `master` یا از تب Actions (Run workflow) اجرا می‌شود، Worker را Deploy می‌کند، Secret را ست می‌کند و آدرس Worker را خودکار در `apiBase` (`index.html` و `auth/callback.html`) می‌نویسد و کامیت می‌کند.

راه دستی:

```bash
cd cloudflare
npm install
npx wrangler deploy
npx wrangler secret put GITHUB_CLIENT_SECRET
```

سپس در `index.html` و `auth/callback.html` مقدار `apiBase` را از `https://takey-auth.SUBDOMAIN.workers.dev` به آدرس واقعی Worker تغییر دهید.

## API

| متد | مسیر | توضیح |
| --- | --- | --- |
| GET | `/health` | سلامت سرویس |
| GET | `/config` | Client ID، App ID، مخزن، Callback و عنوان Issue |
| POST | `/oauth/exchange` | تبدیل `code` + `code_verifier` (PKCE) به توکن‌ها |
| POST | `/oauth/refresh` | تمدید توکن با Refresh Token چرخشی |
| GET | `/api/me` | کاربر واردشده + اینکه App روی مخزن نصب است یا نه |
| GET | `/api/star` | وضعیت ستارهٔ همین کاربر |
| PUT | `/api/star` | ستاره‌دادن واقعی |
| DELETE | `/api/star` | برداشتن ستاره |
| GET | `/api/comments` | فهرست دیدگاه‌های سایت (Issue با عنوان مشخص) |
| POST | `/api/comments` | ثبت دیدگاه (حداکثر ۵۰۰ نویسه) |
| GET | `/api/comments/{number}` | پاسخ‌های یک دیدگاه |
| POST | `/api/comments/{number}/replies` | پاسخ به دیدگاه دیگران |
| GET | `/api/repo` | تعداد ستاره‌ها برای شمارندهٔ عمومی |
| GET | `/api/proposals` | فهرست پیشنهادهای باز (Issueهای «[مشارکت]») |
| GET | `/api/proposals/{number}` | متن کامل یک پیشنهاد |
| POST | `/api/proposals` | ثبت پیشنهاد جدید (نیازمند ورود، حداکثر ۲۰٬۰۰۰ نویسه) |
| POST | `/api/proposals/{number}/review` | تأیید یا رد پیشنهاد — فقط مالک (`GITHUB_OWNER_LOGIN`) |

## مشارکت مردمی

سایت بخش `contribute/` دارد: هر کاربر GitHub یک صفحه، یک محتوای تحلیلی یا یک «پیشنهاد ویرایش» ثبت می‌کند. پیشنهاد به‌صورت Issue با عنوان `[مشارکت] <kind> · <slug>` در مخزن ساخته می‌شود و در نشانی `contribute/#/u/<login>/<slug>` پیش‌نمایش دارد.

- فقط مالک سایت می‌تواند پیشنهاد را تأیید کند؛ Worker با توکن کاربر بررسی می‌کند که login او `GITHUB_OWNER_LOGIN` (پیش‌فرض `Iran-ian`) باشد.
- تأیید یعنی افزودن برچسب `approved`؛ بعد از آن workflow `.github/workflows/apply-contribution.yml` صفحه را از Issue می‌سازد، `contribute/published.json` را به‌روز می‌کند و Issue را می‌بندد.
- «پیشنهاد ویرایش» به‌صورت `contribute/edits/<slug>.md` ذخیره می‌شود و به‌صورت دستی در صفحهٔ اصلی اعمال می‌شود.
- متن پیشنهادها با Markdown خوانده می‌شود و HTML آن‌ها همیشه escape می‌شود؛ هیچ HTML خامی اجرا نمی‌شود.
- تأیید با توکن خود مالک انجام می‌شود (برچسب `approved` و بستن Issue)؛ `TAKEY_BOT_TOKEN` فقط جایگزین است و برای دیدگاه بدون ورود هم استفاده می‌شود.
- برچسب `approved` باید با توکن کاربر (PAT) زده شود تا رویداد `issues.labeled` روی GitHub Actions اجرا شود؛ رویدادهایی که با `GITHUB_TOKEN` ساخته شوند workflow دیگری را اجرا نمی‌کنند.
- نام مالک را با `GITHUB_OWNER_LOGIN` می‌توان تغییر داد؛ پیش‌فرض همان `GITHUB_REPO_OWNER` است.

## امنیت

- CORS فقط `https://iran-ian.github.io` را مجاز می‌کند؛ Origin دیگر ۴۰۳ می‌گیرد.
- ورودی‌ها اعتبارسنجی می‌شوند: الگوی `code`، `code_verifier`، `refresh_token`، شمارهٔ Issue و طول دیدگاه.
- توکن‌ها در URL یا لاگ قرار نمی‌گیرند؛ خروجی Worker هرگز `client_secret` را برنمی‌گرداند.
- داده‌ها در سایت با `textContent` نمایش داده می‌شوند، نه `innerHTML`.
- محدودیت نرخ ساده برای مسیرهای نوشتن (هر IP در هر دقیقه) برای کم‌کردن سوءاستفاده.
