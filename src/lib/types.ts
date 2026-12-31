import type { ComponentKey } from "./registry";

/** Names from Directus 11.17.4, packages/constants/src/fields.ts. */
export const FIELD_TYPES = [
  "string", "text", "integer", "bigInteger", "decimal", "float", "boolean",
  "date", "dateTime", "timestamp", "time", "uuid", "json", "csv", "hash",
  "binary", "unknown", "alias",
  "geometry", "geometry.Point", "geometry.LineString", "geometry.Polygon",
  "geometry.MultiPoint", "geometry.MultiLineString", "geometry.MultiPolygon",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export type Choice = { value: string; label: string; tone?: "neutral" | "warning" | "success" | "info" };

export type Field = {
  name: string;
  type: FieldType;
  title: string;
  help?: string;
  required?: boolean;
  nullable?: boolean;
  readonly?: boolean;
  unique?: boolean;
  /** Same meaning as the Directus "special" flag: the server fills it on every change. */
  special?: "date-updated";
  maxLength?: number;
  /** Set for codes, slugs and URLs: shown left to right and digits are left alone. */
  technical?: boolean;
  choices?: Choice[];
};

/** Values as they travel between the browser and the server. Large numbers stay as text. */
export type Value = string | number | boolean | null | string[];
export type DataRecord = { id: string } & Record<string, Value>;

export type FormSection = { title: string; description?: string; fields: { name: string; width: "half" | "full" }[] };

export type Model = {
  key: string;
  title: string;
  itemTitle: string;
  titleField: string;
  fields: Field[];
  form: FormSection[];
};

export type Menu = {
  id: string;
  title: string;
  icon: string;
  parent?: string;
  /** A menu without a model is only a group. */
  model?: string;
  /** Always applied on the server. The person cannot clear it. */
  filter?: Record<string, Value>;
  columns?: string[];
  filters?: string[];
};

export type MenuNode = { id: string; title: string; icon: string; href?: string; children: MenuNode[] };

export type Place = "table" | "create" | "edit" | "detail" | "filter";
export type Kind = "form" | "display" | "filter";

/** Which component shows a field, from the most specific setting to the most general. */
export type Mapping = {
  places: Record<string, Partial<Record<Place, ComponentKey>>>;
  fields: Record<string, Partial<Record<Kind, ComponentKey>>>;
  types: Partial<Record<FieldType, Partial<Record<Kind, ComponentKey>>>>;
};

export type ResolvedField = Field & { component: ComponentKey };

export type ModelAccess = {
  create?: boolean;
  update?: boolean;
  delete?: boolean;
  /** "*" means every field of the model. */
  read: string[] | "*";
  write: string[] | "*";
  /** Only records where each field has one of these values. */
  rows?: Record<string, Value[]>;
};

export type Group = {
  id: string;
  title: string;
  admin?: boolean;
  menus: string[] | "*";
  models: Record<string, ModelAccess>;
};
