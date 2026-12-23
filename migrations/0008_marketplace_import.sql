-- Origem externa do produto para importação/sincronização com marketplaces.
-- source+external_id é a chave de deduplicação: reimportar a mesma planilha
-- atualiza o produto em vez de duplicar o catálogo.
ALTER TABLE products ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'
  CHECK(source IN ('manual','mercadolivre','shopee','csv'));
ALTER TABLE products ADD COLUMN external_id TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN external_url TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN sku TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN last_synced_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_source_external
  ON products(source,external_id) WHERE external_id<>'';
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku) WHERE sku<>'';
