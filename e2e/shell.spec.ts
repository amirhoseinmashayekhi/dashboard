import { expect, test, type Page } from "@playwright/test";

const EVENT = "e5f6a7b8-0000-4000-8000-000000000001";
const LONG = "a1b2c3d4-0000-4000-8000-000000000005";

const as = (page: Page, group: string) =>
  page.context().addCookies([{ name: "sample_group", value: group, url: "http://localhost" }]);

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));
  (page as Page & { problems?: string[] }).problems = problems;
});
test.afterEach(({ page }) => {
  expect((page as Page & { problems?: string[] }).problems).toEqual([]);
});

for (const width of [375, 768, 1024, 1440, 1920]) {
  test(`layout at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/content/all-articles", `/content/all-articles/${LONG}`, "/content/all-events", "/admin/mapping"]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      expect(await fits(page), `${path} must not scroll sideways`).toBe(true);
      const sidebar = page.getByTestId("sidebar");
      if (width < 1024) await expect(sidebar).toBeHidden();
      else {
        const box = (await sidebar.boundingBox())!;
        expect([box.x, box.width]).toEqual([width - 288, 288]);
      }
    }
    await page.goto("/content/all-articles");
    await expect(page.locator("table")).toBeVisible({ visible: width >= 768 });
    expect(await page.evaluate(() => document.fonts.check('16px "Vazirmatn Variable"', "سلام"))).toBe(true);
  });
}

test("the mobile menu opens from the right, keeps focus and returns it", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/content/all-articles");
  const button = page.getByRole("button", { name: "باز کردن منو" });
  await button.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.x + box.width).toBe(375);
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await dialog.getByRole("link", { name: "پیش‌نویس‌ها" }).click();
  await expect(page.locator("h1")).toHaveText("پیش‌نویس‌ها");
  await expect(dialog).toBeHidden();
});

test("search and filters, empty result and clearing", async ({ page }) => {
  await page.goto("/content/drafts");
  await expect(page.getByText("فیلتر ثابت این منو: وضعیت: پیش‌نویس")).toBeVisible();
  const total = await page.getByRole("status").first().textContent();
  await page.getByRole("searchbox").fill("چیزی که نیست");
  await expect(page.getByText("نتیجه‌ای پیدا نشد")).toBeVisible();
  await expect(page.getByText("صفحه ۰")).toHaveCount(0);
  await page.getByRole("button", { name: "پاک کردن فیلترها" }).click();
  await expect(page.getByRole("status").first()).toHaveText(total!);
  await expect(page.getByText("فیلتر ثابت این منو")).toBeVisible();
});

test("the calendar works by keyboard and the date survives saving", async ({ page }) => {
  await page.goto("/content/all-articles/new");
  await page.getByRole("textbox", { name: "عنوان" }).fill("مطلب آزمایشی با نشانی https://example.com/a?b=1");
  await page.getByLabel("وضعیت").selectOption("draft");
  await page.getByLabel("دسته").selectOption("city");
  const date = page.getByLabel("تاریخ انتشار");
  await date.pressSequentially("14050215");
  await expect(date).toHaveValue("۱۴۰۵/۰۲/۱۵");
  const open = page.getByRole("button", { name: "باز کردن تقویم" });
  await open.click();
  await expect(page.getByRole("button", { name: "سه‌شنبه ۱۴۰۵/۰۲/۱۵" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: "چهارشنبه ۱۴۰۵/۰۲/۱۶" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(date).toHaveValue("۱۴۰۵/۰۲/۱۵");
  await open.click();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Enter");
  await expect(date).toHaveValue("۱۴۰۵/۰۳/۱۵");
  await page.getByRole("button", { name: "ذخیره" }).click();
  await expect(page.getByText("تغییرات ذخیره شد.")).toBeVisible();
  await page.getByRole("link", { name: /^مطلب آزمایشی/ }).first().click();
  await expect(page.locator("form #field-title")).toBeVisible();
  await expect(page.getByLabel("تاریخ انتشار")).toHaveValue("۱۴۰۵/۰۳/۱۵");
});

test("errors focus the first wrong field and keep what was typed", async ({ page }) => {
  await page.goto(`/content/all-articles/${LONG}`);
  const title = page.getByRole("textbox", { name: "عنوان" });
  const original = await title.inputValue();
  await title.fill("");
  await page.getByLabel("تاریخ انتشار").fill("۱۴۰۴/۱۲/۳۰");
  await page.getByRole("button", { name: "ذخیره" }).click();
  await expect(title).toBeFocused();
  await expect(page.getByText("«عنوان» را وارد کنید.")).toBeVisible();
  await expect(page.getByText("تاریخ معتبر نیست")).toBeVisible();
  await expect(page.getByLabel("تاریخ انتشار")).toHaveValue("۱۴۰۴/۱۲/۳۰");
  await page.getByRole("button", { name: "بازنشانی" }).click();
  await expect(title).toHaveValue(original);
  await expect(page.getByLabel("تاریخ انتشار")).toHaveValue("");
  // A repeated value is found by the server only.
  await page.getByLabel("نشانی کوتاه").fill("summer-sky");
  await page.getByRole("button", { name: "ذخیره" }).click();
  await expect(page.getByText("قبلاً ثبت شده است")).toBeVisible();
  await expect(page.getByLabel("نشانی کوتاه")).toBeFocused();
});

test("each group sees only its own menus, columns and actions", async ({ page }) => {
  await as(page, "content-editor");
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("همه مطالب");
  const nav = page.getByTestId("sidebar");
  await expect(nav.getByText("رویدادها")).toHaveCount(0);
  await expect(nav.getByText("نگاشت کامپوننت")).toHaveCount(0);
  await page.getByRole("button", { name: "ستون‌ها" }).click();
  await expect(page.getByText("حق‌التحریر")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^حذف/ })).toHaveCount(0);
  expect(await page.content()).not.toContain("9007199254740993");
  for (const path of ["/content/all-events", "/admin/mapping", "/content/in-review/new", `/content/all-events/${EVENT}`]) {
    await page.goto(path);
    await expect(page.getByText("دسترسی به این بخش ممکن نیست")).toBeVisible();
  }
  await as(page, "chief-editor");
  await page.goto(`/content/all-events/${EVENT}`);
  await expect(page.getByText("مشاهده رویداد")).toBeVisible();
  await expect(page.getByText("۱۴۰۵/۱۰/۲۴، ساعت ۱۷:۰۰")).toBeVisible();
  await expect(page.locator("main input")).toHaveCount(0);
});

test("mapping order, reset and the closed control for empty values", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/mapping");
  await page.getByLabel("تنظیم برای").selectOption("articles");
  await page.getByRole("button", { name: /^حق‌التحریر/ }).click();
  const panel = page.getByRole("complementary", { name: "مشخصات" });
  await expect(panel.getByTestId("preview")).toContainText("تومان");
  await panel.getByLabel("فقط جدول").check();
  await panel.getByLabel("عدد با جداکننده").check();
  await expect(panel.getByTestId("preview")).not.toContainText("تومان");
  await expect(panel).toContainText("ویژه همین محل");
  await panel.getByRole("button", { name: "بازگشت به پیش‌فرض" }).click();
  await expect(panel.getByTestId("preview")).toContainText("تومان");
  await page.getByRole("button", { name: "فرم ویرایش" }).click();
  await page.getByRole("button", { name: /^مطلب ویژه/ }).click();
  await expect(panel.getByText("کنترل‌های دوحالته پیشنهاد نمی‌شوند")).toBeVisible();
  await expect(panel.getByLabel("کلید")).toHaveCount(0);
});

test("the mapping details open as a drawer on a phone and return focus", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/admin/mapping");
  const row = page.getByRole("button", { name: /^تاریخ date/ });
  await row.click();
  await expect(page.getByRole("dialog", { name: "مشخصات" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
});

test("on a phone the filters open on request and the calendar stays in the window", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/content/all-articles");
  await expect(page.getByLabel("دسته")).toBeHidden();
  await page.getByRole("button", { name: "فیلترها", exact: true }).click();
  await page.getByRole("button", { name: "باز کردن تقویم" }).nth(1).click();
  const box = (await page.getByRole("dialog", { name: "انتخاب تاریخ" }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(await fits(page)).toBe(true);
});

test("deleting asks first, and switching the sample group changes the menu", async ({ page }) => {
  await page.goto("/content/all-events");
  await page.getByRole("button", { name: "حذف وبینار عکاسی خبری" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "انصراف" }).click();
  await expect(page.getByRole("link", { name: "وبینار عکاسی خبری", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "حذف وبینار عکاسی خبری" }).click();
  await dialog.getByRole("button", { name: "حذف", exact: true }).click();
  await expect(page.getByText("«وبینار عکاسی خبری» حذف شد.")).toBeVisible();
  await expect(page.getByRole("link", { name: "وبینار عکاسی خبری", exact: true })).toHaveCount(0);
  await page.getByLabel("نمایش به عنوان").selectOption("content-editor");
  await expect(page.locator("h1")).toHaveText("همه مطالب");
  await expect(page.getByTestId("sidebar").getByText("رویدادها")).toHaveCount(0);
});
