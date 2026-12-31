import "server-only";
import type { Group, Mapping, Menu, Model } from "@/lib/types";

/**
 * Invented configuration for UI-01. In the product this comes from the published
 * settings and the active OpenAPI version. Pages must not depend on these names.
 */
export const SITE = { title: "داشبورد نمونه", subtitle: "مدیریت محتوا" };

export const MODELS: Model[] = [
  {
    key: "articles",
    title: "مطالب",
    itemTitle: "مطلب",
    titleField: "title",
    fields: [
      { name: "id", type: "uuid", title: "شناسه", readonly: true },
      { name: "title", type: "string", title: "عنوان", required: true, maxLength: 120, help: "عنوانی که خواننده در سایت می‌بیند." },
      { name: "slug", type: "string", title: "نشانی کوتاه", technical: true, unique: true, maxLength: 80, help: "حروف انگلیسی کوچک، عدد و خط تیره. نمونه: spring-guide-1405" },
      { name: "summary", type: "text", title: "خلاصه", maxLength: 300 },
      { name: "body", type: "text", title: "متن" },
      {
        name: "status", type: "string", title: "وضعیت", required: true,
        choices: [
          { value: "draft", label: "پیش‌نویس", tone: "neutral" },
          { value: "review", label: "آماده بررسی", tone: "warning" },
          { value: "published", label: "منتشرشده", tone: "success" },
        ],
      },
      {
        name: "category", type: "string", title: "دسته", required: true,
        choices: [
          { value: "culture", label: "فرهنگ" },
          { value: "science", label: "دانش" },
          { value: "travel", label: "سفر" },
          { value: "city", label: "شهر" },
        ],
      },
      { name: "tags", type: "csv", title: "برچسب‌ها", help: "پس از هر برچسب کلید Enter را بزنید." },
      { name: "publish_date", type: "date", title: "تاریخ انتشار", nullable: true },
      { name: "updated_at", type: "timestamp", title: "آخرین تغییر", readonly: true, special: "date-updated" },
      { name: "views", type: "integer", title: "بازدید", readonly: true },
      { name: "fee", type: "bigInteger", title: "حق‌التحریر", nullable: true, help: "به تومان" },
      { name: "featured", type: "boolean", title: "مطلب ویژه", nullable: true },
    ],
    form: [
      {
        title: "محتوای مطلب",
        fields: [
          { name: "title", width: "full" },
          { name: "slug", width: "half" },
          { name: "category", width: "half" },
          { name: "summary", width: "full" },
          { name: "body", width: "full" },
          { name: "tags", width: "full" },
        ],
      },
      {
        title: "انتشار",
        fields: [
          { name: "status", width: "half" },
          { name: "publish_date", width: "half" },
          { name: "featured", width: "half" },
          { name: "fee", width: "half" },
        ],
      },
    ],
  },
  {
    key: "events",
    title: "رویدادها",
    itemTitle: "رویداد",
    titleField: "name",
    fields: [
      { name: "id", type: "uuid", title: "شناسه", readonly: true },
      { name: "name", type: "string", title: "نام رویداد", required: true, maxLength: 100 },
      { name: "code", type: "string", title: "کد ثبت‌نام", required: true, technical: true, maxLength: 8, help: "صفرهای ابتدای کد حفظ می‌شوند." },
      { name: "starts_at", type: "timestamp", title: "زمان شروع", required: true, help: "به وقت تهران" },
      { name: "doors_open", type: "time", title: "ساعت ورود", nullable: true },
      { name: "place", type: "string", title: "محل برگزاری" },
      { name: "online", type: "boolean", title: "برگزاری آنلاین" },
      { name: "capacity", type: "integer", title: "ظرفیت", nullable: true },
      { name: "ticket_price", type: "decimal", title: "بهای بلیت", nullable: true, help: "به تومان" },
    ],
    form: [
      {
        title: "مشخصات رویداد",
        fields: [
          { name: "name", width: "full" },
          { name: "code", width: "half" },
          { name: "place", width: "half" },
          { name: "starts_at", width: "half" },
          { name: "doors_open", width: "half" },
          { name: "capacity", width: "half" },
          { name: "ticket_price", width: "half" },
          { name: "online", width: "full" },
        ],
      },
    ],
  },
];

const ARTICLE_COLUMNS = ["title", "status", "category", "publish_date", "views", "featured", "fee", "updated_at"];

export const MENUS: Menu[] = [
  { id: "articles", title: "مطالب", icon: "file-text" },
  { id: "all-articles", parent: "articles", title: "همه مطالب", icon: "list", model: "articles", columns: ARTICLE_COLUMNS, filters: ["status", "category", "publish_date", "featured"] },
  { id: "drafts", parent: "articles", title: "پیش‌نویس‌ها", icon: "pencil", model: "articles", filter: { status: "draft" }, columns: ["title", "category", "publish_date", "updated_at"], filters: ["category", "publish_date"] },
  { id: "in-review", parent: "articles", title: "آماده بررسی", icon: "eye", model: "articles", filter: { status: "review" }, columns: ["title", "category", "publish_date", "fee", "updated_at"], filters: ["category", "publish_date"] },
  { id: "events", title: "رویدادها", icon: "calendar" },
  { id: "all-events", parent: "events", title: "همه رویدادها", icon: "list", model: "events", columns: ["name", "code", "starts_at", "place", "online", "capacity", "ticket_price"], filters: ["starts_at", "online", "capacity"] },
  { id: "online-events", parent: "events", title: "رویدادهای آنلاین", icon: "globe", model: "events", filter: { online: true }, columns: ["name", "code", "starts_at", "capacity"], filters: ["starts_at"] },
];

export const GROUPS: Group[] = [
  {
    id: "admin",
    title: "مدیر سامانه",
    admin: true,
    menus: "*",
    models: {
      articles: { create: true, update: true, delete: true, read: "*", write: "*" },
      events: { create: true, update: true, delete: true, read: "*", write: "*" },
    },
  },
  {
    id: "chief-editor",
    title: "سردبیری",
    menus: "*",
    models: {
      articles: { create: true, update: true, delete: true, read: "*", write: "*" },
      events: { read: ["id", "name", "code", "starts_at", "doors_open", "place", "online", "capacity"], write: [] },
    },
  },
  {
    id: "content-editor",
    title: "دبیر محتوایی",
    menus: ["all-articles", "drafts", "in-review"],
    models: {
      articles: {
        create: true,
        update: true,
        read: ["id", "title", "slug", "summary", "body", "status", "category", "tags", "publish_date", "updated_at"],
        write: ["title", "slug", "summary", "body", "category", "tags", "publish_date"],
        rows: { status: ["draft", "review"] },
      },
    },
  },
];

export const MAPPING: Mapping = {
  places: { "articles.updated_at": { table: "display.datetime-date" } },
  fields: {
    "articles.fee": { form: "form.amount", display: "display.amount" },
    "events.ticket_price": { form: "form.amount", display: "display.amount" },
  },
  types: {},
};
