-- Catálogo unificado: separa as regras de publicação de produtos próprios e afiliados.
-- Depende da migration 0006 (colunas product_kind, purchase_url e affiliate_disclosure).
-- Produtos próprios continuam exigindo preço positivo, imagem e licença comercial
-- documentada (ou design próprio sem modelo de terceiro). Produtos afiliados são
-- recomendações de marketplace: exigem imagem, URL de compra e aviso de afiliado,
-- mas podem ser publicados sem preço próprio e sem licença de impressão.
DROP TRIGGER IF EXISTS products_secure_insert;
DROP TRIGGER IF EXISTS products_secure_update;

CREATE TRIGGER products_secure_insert BEFORE INSERT ON products
WHEN NEW.price_cents < 0 OR NEW.grams < 0 OR NEW.print_hours < 0
 OR (NEW.status='published' AND (
  (CASE WHEN json_valid(NEW.images_json) THEN json_array_length(NEW.images_json) ELSE 0 END)=0
  OR (NEW.product_kind='own' AND (NEW.price_cents<=0
   OR NOT ((NEW.license_status='own_design' AND NEW.source_url='')
   OR (NEW.license_status='approved' AND length(trim(NEW.license_reference))>=8))))
  OR (NEW.product_kind='affiliate' AND (length(trim(NEW.purchase_url))=0
   OR length(trim(NEW.affiliate_disclosure))=0))
  OR NEW.product_kind NOT IN ('own','affiliate')
 ))
BEGIN SELECT RAISE(ABORT,'invalid_published_product'); END;

CREATE TRIGGER products_secure_update BEFORE UPDATE ON products
WHEN NEW.price_cents < 0 OR NEW.grams < 0 OR NEW.print_hours < 0
 OR (NEW.status='published' AND (
  (CASE WHEN json_valid(NEW.images_json) THEN json_array_length(NEW.images_json) ELSE 0 END)=0
  OR (NEW.product_kind='own' AND (NEW.price_cents<=0
   OR NOT ((NEW.license_status='own_design' AND NEW.source_url='')
   OR (NEW.license_status='approved' AND length(trim(NEW.license_reference))>=8))))
  OR (NEW.product_kind='affiliate' AND (length(trim(NEW.purchase_url))=0
   OR length(trim(NEW.affiliate_disclosure))=0))
  OR NEW.product_kind NOT IN ('own','affiliate')
 ))
BEGIN SELECT RAISE(ABORT,'invalid_published_product'); END;
