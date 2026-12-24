import { json, fail, productPublic } from '../../server/http.js';
import {getDb} from '../../server/db.js';

const pageParam = (value, fallback, max) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.min(parsed, max);
};

export async function onRequestGet({ env, request }) {
  try {
    if (!getDb(env)) return json({ error: 'Banco de dados não configurado', products: [] }, 503);

    const url = new URL(request.url);
    const slug = url.searchParams.get('slug');
    if (slug) {
      const product = await getDb(env)
        .prepare("SELECT * FROM products WHERE slug=? AND status='published'")
        .bind(slug)
        .first();
      return product
        ? json({ product: productPublic(product) })
        : json({ error: 'Produto não encontrado' }, 404);
    }

    // Paginação explícita: sem isso o catálogo público parava silenciosamente
    // nos 100 primeiros produtos publicados.
    const limit = Math.max(1, pageParam(url.searchParams.get('limit'), 100, 100));
    const offset = pageParam(url.searchParams.get('offset'), 0, 100000);
    const totalRow = await getDb(env)
      .prepare("SELECT COUNT(*) AS total FROM products WHERE status='published'")
      .first();
    const total = Number(totalRow?.total || 0);
    const rows = await getDb(env)
      .prepare("SELECT * FROM products WHERE status='published' ORDER BY featured DESC, updated_at DESC, id LIMIT ? OFFSET ?")
      .bind(limit, offset)
      .all();
    const products = rows.results.map(productPublic);

    return json({
      products,
      total,
      limit,
      offset,
      hasMore: offset + products.length < total,
    });
  } catch (error) {
    return fail(error);
  }
}
