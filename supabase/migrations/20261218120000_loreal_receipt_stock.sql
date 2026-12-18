-- Stock for the 63 H-shop products added by 20261218100000_loreal_receipt_products.
--
-- Sets quantity to the units bought on the L'Oréal receipts (202 units in total)
-- and makes the products available. Only rows still untouched since that
-- migration (quantity 0, nothing reserved, sold_out) are changed, so stock
-- already set by hand in admin is kept.

begin;

update public.products p
set
  quantity = v.units_bought,
  status = 'available',
  updated_at = now()
from (values
    ('3600542624619', 2),  -- Garnier - Ambre Solaire Super UV Sunstick LSF50+ 9ml
    ('3600542502672', 1),  -- Garnier - Fructis Hair Drink Banana Haarfluid 200ml
    ('3600542597838', 1),  -- Garnier - Hautklar BHA + Niacinamid Daily UV Fluid LSF50+ 40ml
    ('3600542383417', 1),  -- Garnier - Hautklar Tuchmaske Teebaumöl
    ('3600542628549', 3),  -- Garnier - Salicylic Exfoliating Liquid Care 120ml
    ('3600542512244', 3),  -- Garnier - Ultra Doux Aktivkohle Spülung 250ml
    ('3600542642798', 1),  -- Garnier - Ultra Doux Avocado & Karité Leave-In Creme 200ml
    ('3600542509664', 7),  -- Garnier - Ultra Doux Hair Remedy Hafermilch Maske 340ml
    ('3600542628365', 1),  -- Garnier - Vitamin C Glow Booster Liquid Care 120ml
    ('3600542461351', 1),  -- Garnier - Wahre Schätze Nährendes Shampoo Mythische Olive 250ml
    ('3600542461382', 5),  -- Garnier - Wahre Schätze Nährendes Shampoo Mythische Olive 300ml
    ('3600542460194', 4),  -- Garnier - Wahre Schätze Vitalisierendes Shampoo Grüner Tee 250ml
    ('3614273429498', 2),  -- Giorgio Armani - Lip Maestro 214
    ('3614273725842', 1),  -- Giorgio Armani - Lip Power 110
    ('3360372026105', 1),  -- Giorgio Armani - Luminous Silk Foundation 3 30ml
    ('3614274692785', 1),  -- Giorgio Armani - Sì EdP Set 50ml + 10ml
    ('3474637219567', 2),  -- Kérastase - Chroma Absolu L'Huile Chroma Éclat Refill 75ml
    ('3474637351687', 2),  -- Kérastase - Elixir Ultime Duo Spring Set
    ('3474637310714', 10),  -- Kérastase - Première Duo Discovery Set
    ('4045129090156', 5),  -- Kérastase - Première Exklusives Bundle 2024
    ('3474637303518', 7),  -- Kérastase - Première Fondant Holiday Set
    ('3474636397549', 1),  -- Kérastase - Spécifique Cure Anti-Chute Intensive 42x6ml
    ('3600524195632', 3),  -- L'Oréal Paris - Derma Control Niacinamide Serum 30ml
    ('3600524076016', 3),  -- L'Oréal Paris - Elseve Bond Repair Leave-In Serum 150ml
    ('3600524135560', 3),  -- L'Oréal Paris - Elseve Hydra Hyaluronic Pure Serum 102ml
    ('3600523610068', 1),  -- L'Oréal Paris - Elvital Color Glanz Farbschutz Pflegemaske 300ml
    ('3600523965052', 5),  -- L'Oréal Paris - Elvital Color Glanz Intensivkur 250ml
    ('3600523676972', 1),  -- L'Oréal Paris - Elvital Dream Length Super Aufbau Shampoo 400ml
    ('3600523610143', 3),  -- L'Oréal Paris - Elvital Total Repair 5 Reparatur-Maske 300ml
    ('3600521997574', 2),  -- L'Oréal Paris - Elvital Total Repair 5 Shampoo 250ml
    ('3600522895831', 3),  -- L'Oréal Paris - Elvital Total Repair 5 Shampoo 400ml
    ('3600523613120', 3),  -- L'Oréal Paris - Elvital Öl Magique Nährpflege Spülung 200ml
    ('3600524019594', 5),  -- L'Oréal Paris - RevitaLift 5% Glykolsäure Peeling Toner 180ml
    ('3600523976676', 3),  -- L'Oréal Paris - RevitaLift Filler Anti-Falten Serum 50ml
    ('3600524165154', 3),  -- L'Oréal Paris - RevitaLift Glycolic Serum-in-Cleanser 150ml
    ('3600524192020', 2),  -- L'Oréal Paris - Vitamin C Porenverfeinernder Toner 180ml
    ('3474637277895', 1),  -- L'Oréal Professionnel - Absolut Repair Molecular Rinse-Off Serum 75ml
    ('3474637052263', 4),  -- L'Oréal Professionnel - Absolut Repair Oil 30ml Refill
    ('4030963374937', 9),  -- La Roche-Posay - Anthelios UVMune 400 Oil Control Gel-Creme LSF50+ 50ml
    ('4030963572937', 5),  -- La Roche-Posay - Hyalu B5 Serum Set
    ('4030963503498', 1),  -- La Roche-Posay - Hydraphase HA Reichhaltig Set
    ('3337875890021', 1),  -- La Roche-Posay - Mela B3 Anti-Pigmentflecken-Serum 30ml
    ('3614274140699', 1),  -- Lancôme - Absolue Sublime Essence Foundation 110 35ml Refill
    ('4068449073548', 31),  -- Lancôme - Génifique Pflegeliebling 2025
    ('3614274158458', 2),  -- Lancôme - Hydra Zen Gel Cream 30ml
    ('3614274393552', 2),  -- Lancôme - Hypnôse Mascara Set
    ('3614274159271', 1),  -- Lancôme - L'Absolu Rouge Intimatte 273 Limited Edition
    ('3614274335668', 2),  -- Lancôme - La Nuit Trésor Vanille Noire EdP 100ml
    ('3614274654325', 6),  -- Lancôme - Rénergie Serum & Cream Set
    ('3614274654318', 3),  -- Lancôme - Rénergie Serum, Cream & Eye Set
    ('3614274653403', 1),  -- Lancôme - Rénergie Triple Serum & Eye Set
    ('3600551164564', 3),  -- Mixa - Stretch Mark Oil 100ml
    ('3600551156675', 4),  -- Mixa - Vitamin C Anti-Pigmentflecken Serum 30ml
    ('3614274664287', 4),  -- Prada - Lip Balm Banana Refill
    ('3614274178722', 3),  -- Prada - Lip Balm Blue U001 Refill
    ('3614273556637', 1),  -- Prada - Luna Rossa Ocean EdT 150ml
    ('3614273853019', 1),  -- Prada - Monochrome Hyper Matte Lipstick B02 Refill
    ('3614274178449', 1),  -- Prada - Monochrome Soft Matte Lipstick B101
    ('3614274098051', 1),  -- Prada - Monochrome Soft Matte Lipstick B106
    ('3614274098112', 3),  -- Prada - Monochrome Soft Matte Lipstick B107 Refill
    ('3614273710763', 5),  -- Prada - Reveal Foundation LC10 30ml
    ('3614274223101', 3),  -- Yves Saint Laurent - Parisienne EdP 80ml
    ('3614272374720', 1)  -- Yves Saint Laurent - Touche Éclat 4
) as v(ean, units_bought)
where p.ean = v.ean
  and p.shop_id = (select id from public.shops where slug = 'H-shop')
  and p.quantity = 0
  and p.reserved_quantity = 0
  and p.status = 'sold_out';

commit;
