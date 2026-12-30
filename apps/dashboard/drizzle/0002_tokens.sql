-- ADR-0015: the design tokens a consumer references. NULL = the report did not
-- say, {} = it looked and found none. Rows stored before this column stay NULL.
ALTER TABLE submissions ADD COLUMN tokens text[];

-- `tokens` goes last: CREATE OR REPLACE VIEW can only append columns.
CREATE OR REPLACE VIEW report_latest AS
  SELECT DISTINCT ON (repository_id, app_label) id, repository_id, repository, app_label,
    ds_version, ds_version_source, components, deprecated_components, schema_version,
    generated_at, received_at, tokens
  FROM submissions ORDER BY repository_id, app_label, generated_at DESC;
