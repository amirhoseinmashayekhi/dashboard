# لایه سرور، ورود نسخه OpenAPI

کار `CORE-01`. این پوشه توصیف API دایرکتوس را وارد و اعتبارسنجی می‌کند و تاریخچه نسخه‌ها را در PostgreSQL مستقل داشبورد نگه می‌دارد. فعلاً بسته npm جدا دارد تا با پوسته Next.js تداخل نکند.

## فرمان‌ها

Node.js نسخه 22.18 یا بالاتر لازم است. همه فرمان‌ها در پوشه `server` اجرا می‌شوند.

```bash
npm ci
npm run typecheck
# Each run creates its own temporary databases on this server and drops them
TEST_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/postgres npm test

export DATABASE_URL=postgres://user:pass@127.0.0.1:5432/dashboard
node cli.ts migrate
node cli.ts import openapi.json --actor admin --note "نسخه اول"
node cli.ts activate 1 --expected none --actor admin
node cli.ts list
```

## رفتار

- هر ورود یک نسخه تازه با شماره، زمان، ثبت‌کننده، توضیح، فایل اصلی بدون تغییر و نتیجه اعتبارسنجی می‌سازد. فایل خراب هم با وضعیت `invalid` در تاریخچه می‌ماند.
- ورود هیچ‌وقت نسخه فعال را عوض نمی‌کند. فقط `activateVersion` این کار را می‌کند و نسخه `invalid` را نمی‌پذیرد. خود پایگاه داده هم اشاره به نسخه نامعتبر را رد می‌کند.
- برای فعال‌سازی باید نسخه فعالی که مدیر دیده است داده شود. اگر در این فاصله عوض شده باشد، درخواست رد می‌شود. بازگشت به نسخه قبلی همین فراخوانی است.
- Metadata اختیاری است. بدون آن، نوع و رابطه نامطمئن با `type_unclear` و `relation_unconfirmed` برای بررسی مدیر علامت می‌خورد.
- هیچ آدرسی از داخل سند درخواست نمی‌شود و ارجاع به بیرون از سند رد می‌شود.

## مسیرها

| مسیر | مسئولیت |
|---|---|
| `openapi/validate.ts` | اعتبارسنجی فایل |
| `openapi/extract.ts` | استخراج مدل، فیلد، رابطه و عملیات |
| `openapi/metadata.ts` | خواندن `/collections`، `/fields` و `/relations` |
| `openapi/versions.ts` | ورود، فعال‌سازی و تاریخچه |
| `db/migrations/` | طرح پایگاه داده |

`versions.ts` مجوز را بررسی نمی‌کند و فقط نام عامل را ثبت می‌کند. تا پیش از `AUTH-01` هیچ مسیر HTTP به آن وصل نشود.
