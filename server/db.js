// O binding D1 no Cloudflare Pages foi criado com o nome do banco
// (zynutz-3d-db). Aceita esse nome e o padrão DB.
export const getDb=env=>env?.DB||env?.['zynutz-3d-db']||null;
