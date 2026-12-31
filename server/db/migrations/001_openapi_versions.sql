-- One row per explicit import, valid or not. Rows are never changed or deleted.
CREATE TABLE openapi_versions (
  version_number   integer PRIMARY KEY CHECK (version_number > 0),
  status           text NOT NULL CHECK (status IN ('valid', 'invalid')),
  source           text NOT NULL CHECK (source IN ('upload', 'paste', 'directus')),
  note             text NOT NULL DEFAULT '',
  created_by       text NOT NULL CHECK (created_by <> ''),
  created_at       timestamptz NOT NULL DEFAULT now(),
  -- Exact bytes received. A broken file may not be valid UTF-8, so this is not text.
  raw_document     bytea NOT NULL,
  -- Hash of the content without the parts Directus changes on every export.
  content_hash     text,
  structure        jsonb,
  report           jsonb NOT NULL,
  UNIQUE (version_number, status),
  CHECK ((status = 'valid') = (structure IS NOT NULL)),
  CHECK ((status = 'valid') = (content_hash IS NOT NULL))
);

-- At most one row. The foreign key and the check make it impossible to point at an invalid version.
CREATE TABLE openapi_active_version (
  singleton        boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  version_number   integer NOT NULL,
  status           text NOT NULL DEFAULT 'valid' CHECK (status = 'valid'),
  FOREIGN KEY (version_number, status) REFERENCES openapi_versions (version_number, status)
);

CREATE TABLE openapi_activations (
  id                       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version_number           integer NOT NULL REFERENCES openapi_versions,
  previous_version_number  integer REFERENCES openapi_versions,
  activated_by             text NOT NULL CHECK (activated_by <> ''),
  activated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION refuse_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER openapi_versions_append_only
  BEFORE UPDATE OR DELETE ON openapi_versions
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();

CREATE TRIGGER openapi_activations_append_only
  BEFORE UPDATE OR DELETE ON openapi_activations
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();
