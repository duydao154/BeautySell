-- L'Oréal Friends & Family receipts (Apr, Jun, Oct 2026) -> Beauty Shop (H-shop) products.
--
-- Source: 56 invoices in ~/Loreal_FF_Receipts, 160 line items, 85 distinct EANs.
--   cost_price = paid per unit incl. 19% VAT, quantity-weighted across receipts
--   rrp_price  = L'Oréal list price incl. VAT (net unit price x 1.19, latest receipt)
--
-- 1. Adds ean / cost_price / rrp_price to products (not exposed by products_public).
-- 2. Fills them in on the 22 existing H-shop products found on the receipts.
--    Name, price and stock of those products are not touched.
-- 3. Inserts the other 63 receipt products as sold_out with quantity 0, priced at
--    2.5x cost (capped at RRP), so they can be finished in admin before selling.
--
-- Safe to re-run: updates are idempotent and inserts skip existing EANs.

begin;

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists ean text,
  add column if not exists cost_price numeric(10, 2),
  add column if not exists rrp_price numeric(10, 2);

alter table public.products drop constraint if exists products_ean_format;
alter table public.products
  add constraint products_ean_format check (ean ~ '^[0-9]{8,14}$');

alter table public.products drop constraint if exists products_cost_price_not_negative;
alter table public.products
  add constraint products_cost_price_not_negative check (cost_price >= 0);

alter table public.products drop constraint if exists products_rrp_price_not_negative;
alter table public.products
  add constraint products_rrp_price_not_negative check (rrp_price >= 0);

create unique index if not exists products_shop_id_ean_key
  on public.products (shop_id, ean)
  where ean is not null;

-- ---------------------------------------------------------------------------
-- 2. Existing products
-- ---------------------------------------------------------------------------
update public.products p
set
  ean = v.ean,
  cost_price = v.cost_price,
  rrp_price = v.rrp_price,
  updated_at = now()
from (values
    ('29f05a82-fb2c-4628-80d2-e93053c60032', '3614273959247', 16.40, 41.00),  -- Giorgio Armani - Luminous Silk Glow Blush 61
    ('3228300f-2610-4f5b-a49b-4e030a08fae9', '3614274150896', 37.29, 93.22),  -- Giorgio Armani - Sì Passione EadP Intense 100ml Refill
    ('f5e3034b-7933-4456-aa75-9d31eb626cc0', '3474637312893', 11.56, 28.91),  -- Kérastase - Première Pre-Shampoo Set
    ('93ccf8e6-a20c-48bf-a99e-be5fd56f72d7', '3600524122669', 3.06, 12.25),  -- L'Oréal Paris - Bright Reveal Dark Spot UV Fluid LSF 50+ 50ml
    ('67c6e05a-23e5-4ed6-86ea-f9ee9c741888', '3600524119843', 4.33, 17.31),  -- L'Oréal Paris - Bright Reveal Niacinamid Dark Spot Serum 30ml
    ('fe6198a2-af18-4b0a-9654-1fb656dfa8f5', '3337875909235', 9.47, 37.89),  -- La Roche Posay - Pure Vitamin C12 Serum Set
    ('2775c258-3643-4251-a122-8b3f262fbc6f', '3337875613668', 7.34, 29.36),  -- Lancôme - Anti-Age Hyalu B5 Augen Pflege Set
    ('f49d8513-63a1-4bbe-8036-10f043b2fbf0', '4068449006072', 14.98, 59.93),  -- Lancôme - Génifique Set
    ('5d7a6088-4502-4ad8-9ae0-6be5e1d3488a', '3614274654332', 29.01, 78.18),  -- Lancôme - Génifique Ultimate Set
    ('1c62f55a-ebd3-4041-873a-8955d9168d52', '3337875583589', 13.54, 33.84),  -- Lancôme - Hyalu B5 Pflege Anti-Aging Creme Set
    ('d70e4ef6-97af-415e-8687-73c6efc5c445', '3614274097207', 13.98, 34.94),  -- Lancôme - Hypnôse Ardent Drama 19 Lidschatten Palette
    ('6187dad7-9d9d-4a22-8761-9ecdc03f0bd7', '3614273962155', 6.41, 25.64),  -- Lancôme - L'Absolu Rouge Drama Matte 221
    ('d3da9808-be4f-4189-9df4-3221d53903a8', '3614274132069', 6.59, 26.38),  -- Lancôme - L'Absolu Rouge Intimatte 220
    ('0deabcd9-f7fc-4ef8-acb5-13324f7498fe', '3614274132076', 6.71, 26.83),  -- Lancôme - L'Absolu Rouge Intimatte 273
    ('e5c56a7f-2cf4-4b62-b8ad-4de9cb221ac2', '3614273753753', 6.80, 27.22),  -- Lancôme - L'Absolu Rouge Intimatte 276 Cosy Sexy
    ('21417e85-e497-44a8-bc82-e4c8b5bac6ab', '3614274293975', 18.15, 72.63),  -- Lancôme - La vie est belle L'Elixir EdP 100ml Refill
    ('d2631aeb-957e-42be-b3a4-7e1bccb181f3', '3600551158464', 1.95, 6.21),  -- Mixa - Anti-Müde Haut Comfort Cleanser 150ml
    ('65e72bde-f5c1-4fdf-9aa6-00697ff12c99', '3600551158396', 1.96, 4.91),  -- Mixa - Anti-Trockenheit Comfort Cleanser 150ml
    ('aca7f1d1-cff7-4da7-8cee-b9cc3b4354e7', '3337871310783', 3.75, 14.99),  -- Vichy - Ultrafrisches Deodorant 24h 100ml
    ('9a7f68d9-a50a-4a0b-a8c8-21a2277140d7', '4935421761826', 7.96, 31.84),  -- Yves Saint Laurent - Loveshine Candy Glaze Lipgloss-Stick 11 Red Thrill
    ('d48da101-94c0-43d6-9b91-eacf301afd66', '3614273978590', 7.28, 29.13),  -- Yves Saint Laurent - Rouge Pur Couture The Slim 37
    ('9c04d7bb-2485-49f5-9b59-784984b389b2', '3614273978644', 7.19, 28.77)  -- Yves Saint Laurent - Rouge Pur Couture The Slim Velvet Radical 321
) as v(id, ean, cost_price, rrp_price)
where p.id = v.id::uuid
  and p.shop_id = (select id from public.shops where slug = 'H-shop')
  and (p.ean, p.cost_price, p.rrp_price) is distinct from (v.ean, v.cost_price, v.rrp_price);

-- ---------------------------------------------------------------------------
-- 3. New products
-- ---------------------------------------------------------------------------
insert into public.products (shop_id, name, price, quantity, status, category_id, ean, cost_price, rrp_price)
select s.id, v.name, v.price, 0, 'sold_out', c.id, v.ean, v.cost_price, v.rrp_price
from (values
    ('Garnier - Ambre Solaire Super UV Sunstick LSF50+ 9ml', 6.55, 'Skincare', '3600542624619', 2.62, 10.47),
    ('Garnier - Fructis Hair Drink Banana Haarfluid 200ml', 4.65, 'Haircare', '3600542502672', 1.86, 7.43),
    ('Garnier - Hautklar BHA + Niacinamid Daily UV Fluid LSF50+ 40ml', 7.48, 'Skincare', '3600542597838', 2.99, 11.97),
    ('Garnier - Hautklar Tuchmaske Teebaumöl', 1.00, 'Skincare', '3600542383417', 0.40, 1.59),
    ('Garnier - Salicylic Exfoliating Liquid Care 120ml', 5.83, 'Skincare', '3600542628549', 2.33, 9.34),
    ('Garnier - Ultra Doux Aktivkohle Spülung 250ml', 2.15, 'Haircare', '3600542512244', 0.86, 3.45),
    ('Garnier - Ultra Doux Avocado & Karité Leave-In Creme 200ml', 1.30, 'Haircare', '3600542642798', 0.52, 2.09),
    ('Garnier - Ultra Doux Hair Remedy Hafermilch Maske 340ml', 2.18, 'Haircare', '3600542509664', 0.87, 3.50),
    ('Garnier - Vitamin C Glow Booster Liquid Care 120ml', 5.95, 'Skincare', '3600542628365', 2.38, 9.51),
    ('Garnier - Wahre Schätze Nährendes Shampoo Mythische Olive 250ml', 1.45, 'Haircare', '3600542461351', 0.58, 2.34),
    ('Garnier - Wahre Schätze Nährendes Shampoo Mythische Olive 300ml', 1.80, 'Haircare', '3600542461382', 0.72, 2.50),
    ('Garnier - Wahre Schätze Vitalisierendes Shampoo Grüner Tee 250ml', 2.18, 'Haircare', '3600542460194', 0.87, 2.18),
    ('Giorgio Armani - Lip Maestro 214', 20.28, 'Makeup - Lips', '3614273429498', 8.11, 32.43),
    ('Giorgio Armani - Lip Power 110', 24.38, 'Makeup - Lips', '3614273725842', 9.75, 38.98),
    ('Giorgio Armani - Luminous Silk Foundation 3 30ml', 27.60, 'Makeup - Face', '3360372026105', 11.04, 44.17),
    ('Giorgio Armani - Sì EdP Set 50ml + 10ml', 90.18, 'Perfume', '3614274692785', 36.07, 90.18),
    ('Kérastase - Chroma Absolu L''Huile Chroma Éclat Refill 75ml', 37.14, 'Haircare', '3474637219567', 14.86, 37.14),
    ('Kérastase - Elixir Ultime Duo Spring Set', 58.07, 'Haircare', '3474637351687', 23.23, 58.07),
    ('Kérastase - Première Duo Discovery Set', 18.38, 'Haircare', '3474637310714', 7.35, 29.40),
    ('Kérastase - Première Exklusives Bundle 2024', 38.33, 'Haircare', '4045129090156', 15.33, 61.32),
    ('Kérastase - Première Fondant Holiday Set', 63.38, 'Haircare', '3474637303518', 25.35, 101.39),
    ('Kérastase - Spécifique Cure Anti-Chute Intensive 42x6ml', 77.50, 'Haircare', '3474636397549', 31.00, 124.00),
    ('L''Oréal Paris - Derma Control Niacinamide Serum 30ml', 7.30, 'Skincare', '3600524195632', 2.92, 11.40),
    ('L''Oréal Paris - Elseve Bond Repair Leave-In Serum 150ml', 4.38, 'Haircare', '3600524076016', 1.75, 6.99),
    ('L''Oréal Paris - Elseve Hydra Hyaluronic Pure Serum 102ml', 3.03, 'Haircare', '3600524135560', 1.21, 4.86),
    ('L''Oréal Paris - Elvital Color Glanz Farbschutz Pflegemaske 300ml', 2.43, 'Haircare', '3600523610068', 0.97, 3.90),
    ('L''Oréal Paris - Elvital Color Glanz Intensivkur 250ml', 3.68, 'Haircare', '3600523965052', 1.47, 3.83),
    ('L''Oréal Paris - Elvital Dream Length Super Aufbau Shampoo 400ml', 2.38, 'Haircare', '3600523676972', 0.95, 3.80),
    ('L''Oréal Paris - Elvital Total Repair 5 Reparatur-Maske 300ml', 2.35, 'Haircare', '3600523610143', 0.94, 3.77),
    ('L''Oréal Paris - Elvital Total Repair 5 Shampoo 250ml', 1.68, 'Haircare', '3600521997574', 0.67, 2.68),
    ('L''Oréal Paris - Elvital Total Repair 5 Shampoo 400ml', 2.28, 'Haircare', '3600522895831', 0.91, 3.67),
    ('L''Oréal Paris - Elvital Öl Magique Nährpflege Spülung 200ml', 1.68, 'Haircare', '3600523613120', 0.67, 2.68),
    ('L''Oréal Paris - RevitaLift 5% Glykolsäure Peeling Toner 180ml', 6.88, 'Skincare', '3600524019594', 2.75, 11.00),
    ('L''Oréal Paris - RevitaLift Filler Anti-Falten Serum 50ml', 12.03, 'Skincare', '3600523976676', 4.81, 19.23),
    ('L''Oréal Paris - RevitaLift Glycolic Serum-in-Cleanser 150ml', 5.63, 'Skincare', '3600524165154', 2.25, 5.63),
    ('L''Oréal Paris - Vitamin C Porenverfeinernder Toner 180ml', 6.03, 'Skincare', '3600524192020', 2.41, 9.63),
    ('L''Oréal Professionnel - Absolut Repair Molecular Rinse-Off Serum 75ml', 7.53, 'Haircare', '3474637277895', 3.01, 12.04),
    ('L''Oréal Professionnel - Absolut Repair Oil 30ml Refill', 7.13, 'Haircare', '3474637052263', 2.85, 11.41),
    ('La Roche-Posay - Anthelios UVMune 400 Oil Control Gel-Creme LSF50+ 50ml', 12.88, 'Skincare', '4030963374937', 5.15, 20.59),
    ('La Roche-Posay - Hyalu B5 Serum Set', 26.13, 'Skincare', '4030963572937', 10.45, 41.79),
    ('La Roche-Posay - Hydraphase HA Reichhaltig Set', 13.60, 'Skincare', '4030963503498', 5.44, 21.77),
    ('La Roche-Posay - Mela B3 Anti-Pigmentflecken-Serum 30ml', 25.18, 'Skincare', '3337875890021', 10.07, 40.27),
    ('Lancôme - Absolue Sublime Essence Foundation 110 35ml Refill', 75.85, 'Makeup - Face', '3614274140699', 30.34, 121.34),
    ('Lancôme - Génifique Pflegeliebling 2025', 9.63, 'Skincare', '4068449073548', 3.85, 15.42),
    ('Lancôme - Hydra Zen Gel Cream 30ml', 15.88, 'Skincare', '3614274158458', 6.35, 18.15),
    ('Lancôme - Hypnôse Mascara Set', 23.62, 'Makeup - Eyes', '3614274393552', 9.45, 23.62),
    ('Lancôme - L''Absolu Rouge Intimatte 273 Limited Edition', 19.43, 'Makeup - Lips', '3614274159271', 7.77, 31.09),
    ('Lancôme - La Nuit Trésor Vanille Noire EdP 100ml', 35.33, 'Perfume', '3614274335668', 16.61, 35.33),
    ('Lancôme - Rénergie Serum & Cream Set', 83.33, 'Skincare', '3614274654325', 33.33, 83.34),
    ('Lancôme - Rénergie Serum, Cream & Eye Set', 42.99, 'Skincare', '3614274654318', 17.20, 42.99),
    ('Lancôme - Rénergie Triple Serum & Eye Set', 43.38, 'Skincare', '3614274653403', 25.16, 43.38),
    ('Mixa - Stretch Mark Oil 100ml', 5.98, 'Skincare', '3600551164564', 2.39, 9.56),
    ('Mixa - Vitamin C Anti-Pigmentflecken Serum 30ml', 8.40, 'Skincare', '3600551156675', 3.36, 13.45),
    ('Prada - Lip Balm Banana Refill', 18.33, 'Makeup - Lips', '3614274664287', 7.33, 29.33),
    ('Prada - Lip Balm Blue U001 Refill', 19.00, 'Makeup - Lips', '3614274178722', 7.60, 30.40),
    ('Prada - Luna Rossa Ocean EdT 150ml', 55.73, 'Perfume', '3614273556637', 22.29, 89.15),
    ('Prada - Monochrome Hyper Matte Lipstick B02 Refill', 18.53, 'Makeup - Lips', '3614273853019', 7.41, 29.64),
    ('Prada - Monochrome Soft Matte Lipstick B101', 23.23, 'Makeup - Lips', '3614274178449', 9.29, 37.15),
    ('Prada - Monochrome Soft Matte Lipstick B106', 23.28, 'Makeup - Lips', '3614274098051', 9.31, 37.24),
    ('Prada - Monochrome Soft Matte Lipstick B107 Refill', 18.53, 'Makeup - Lips', '3614274098112', 7.41, 29.64),
    ('Prada - Reveal Foundation LC10 30ml', 13.65, 'Makeup - Face', '3614273710763', 5.46, 21.82),
    ('Yves Saint Laurent - Parisienne EdP 80ml', 66.70, 'Perfume', '3614274223101', 26.68, 106.74),
    ('Yves Saint Laurent - Touche Éclat 4', 19.48, 'Makeup - Face', '3614272374720', 7.79, 31.15)
) as v(name, price, category, ean, cost_price, rrp_price)
join public.shops s on s.slug = 'H-shop'
left join public.categories c on c.shop_id = s.id and c.name = v.category
on conflict (shop_id, ean) where ean is not null do nothing;

-- ---------------------------------------------------------------------------
-- Sanity check: every receipt EAN is now on an H-shop product.
-- ---------------------------------------------------------------------------
do $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.products p
  join public.shops s on s.id = p.shop_id
  where s.slug = 'H-shop' and p.ean is not null;

  if v_count < 85 then
    raise exception 'expected at least 85 H-shop products with an EAN, found %', v_count;
  end if;
end;
$$;

commit;
