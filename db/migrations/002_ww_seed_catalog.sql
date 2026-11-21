INSERT INTO wrapp.ww_banners (eyebrow, title, body, image_url, link_href, sort_order, is_active)
SELECT
  'THE NEW EVERYDAY',
  'Wear your own rhythm.',
  'Modern essentials, considered details and easy silhouettes designed to move with you.',
  'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1800&q=80',
  '/shop',
  0,
  true
WHERE NOT EXISTS (SELECT 1 FROM wrapp.ww_banners);

INSERT INTO wrapp.ww_products (
  sku, name, category_id, description, fabric, care, fit_note,
  is_new_arrival, is_best_seller, mrp_paise, sale_paise, status
)
SELECT
  v.sku, v.name, c.id, v.description, v.fabric, v.care, v.fit_note,
  v.is_new, v.is_best, v.mrp, v.sale, 'active'
FROM (
  VALUES
    ('WW-101', 'Classic Oversized Tee', 't-shirts', 'A relaxed everyday silhouette with a soft hand-feel and an easy drape.', '100% cotton', 'Machine wash cold. Wash with similar colours. Do not bleach.', 'Relaxed. Size down for a closer fit.', false, true, 129900, 99900),
    ('WW-102', 'Everyday Cotton Shirt', 'shirts', 'A versatile button-down designed for a clean, effortless look.', 'Cotton poplin', 'Gentle machine wash. Line dry in shade.', 'True to size with an easy chest.', true, false, 189900, 149900),
    ('WW-103', 'Essential Hoodie', 'hoodies', 'A comfortable layer with a structured hood and relaxed fit.', 'Cotton-rich fleece', 'Turn inside out. Wash cold. Do not iron directly on print.', 'Relaxed through the body.', false, true, 249900, 209900),
    ('WW-104', 'Relaxed Fit Trousers', 'bottoms', 'Easy-wearing trousers with a relaxed shape and clean finish.', 'Cotton twill blend', 'Wash inside out with similar colours.', 'Relaxed through the thigh. Choose your usual waist.', true, false, 179900, 149900)
) AS v(sku, name, category_slug, description, fabric, care, fit_note, is_new, is_best, mrp, sale)
JOIN wrapp.ww_categories c ON c.slug = v.category_slug
WHERE NOT EXISTS (SELECT 1 FROM wrapp.ww_products p WHERE p.sku = v.sku);

INSERT INTO wrapp.ww_product_images (product_id, color, url, alt, sort_order)
SELECT p.id, v.color, v.url, p.name, 0
FROM (
  VALUES
    ('WW-101', 'Washed Black', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85'),
    ('WW-102', 'Natural Sand', 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85'),
    ('WW-103', 'Charcoal', 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85'),
    ('WW-104', 'Stone', 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85')
) AS v(sku, color, url)
JOIN wrapp.ww_products p ON p.sku = v.sku
WHERE NOT EXISTS (
  SELECT 1 FROM wrapp.ww_product_images i WHERE i.product_id = p.id
);

INSERT INTO wrapp.ww_variants (product_id, sku, color, size, stock_qty, low_stock_threshold)
SELECT p.id, v.sku, v.color, v.size, v.stock, v.threshold
FROM (
  VALUES
    ('WW-101', 'WW-101-BLK-S', 'Washed Black', 'S', 24, 10),
    ('WW-101', 'WW-101-BLK-M', 'Washed Black', 'M', 6, 10),
    ('WW-101', 'WW-101-BLK-L', 'Washed Black', 'L', 18, 10),
    ('WW-101', 'WW-101-BLK-XL', 'Washed Black', 'XL', 14, 10),
    ('WW-102', 'WW-102-SND-S', 'Natural Sand', 'S', 16, 8),
    ('WW-102', 'WW-102-SND-M', 'Natural Sand', 'M', 18, 8),
    ('WW-102', 'WW-102-SND-L', 'Natural Sand', 'L', 12, 8),
    ('WW-102', 'WW-102-SND-XL', 'Natural Sand', 'XL', 9, 8),
    ('WW-103', 'WW-103-CHR-M', 'Charcoal', 'M', 11, 5),
    ('WW-103', 'WW-103-CHR-L', 'Charcoal', 'L', 8, 5),
    ('WW-103', 'WW-103-CHR-XL', 'Charcoal', 'XL', 0, 5),
    ('WW-104', 'WW-104-STN-30', 'Stone', '30', 10, 4),
    ('WW-104', 'WW-104-STN-32', 'Stone', '32', 12, 4),
    ('WW-104', 'WW-104-STN-34', 'Stone', '34', 7, 4),
    ('WW-104', 'WW-104-STN-36', 'Stone', '36', 4, 4)
) AS v(product_sku, sku, color, size, stock, threshold)
JOIN wrapp.ww_products p ON p.sku = v.product_sku
WHERE NOT EXISTS (SELECT 1 FROM wrapp.ww_variants existing WHERE existing.sku = v.sku);
