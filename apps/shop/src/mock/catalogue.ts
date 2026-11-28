import type { ListQuery, PriceRange } from '../api';
import type { Asset, Card, Product, TreeNode, Variant } from '../api';

/** Self-contained demo catalogue so the app runs with no backend. Images are seeded placeholders. */

type Def = { n: string; b: string; p: number; c: string; t: string; d: string; v?: [string, number][]; sold?: boolean; hamper?: [string, number][]; req?: boolean };

const TREE: { kind: string; name: string; slug: string; leaves: [string, string][] }[] = [
  { kind: 'occasion', name: 'Occasion', slug: 'occasion', leaves: [['birthday', 'Birthday'], ['anniversary', 'Anniversary'], ['wedding', 'Wedding'], ['diwali', 'Diwali'], ['housewarming', 'Housewarming'], ['thank-you', 'Thank you']] },
  { kind: 'category', name: 'Category', slug: 'category', leaves: [['candles-home', 'Candles & home'], ['jewellery', 'Jewellery'], ['stationery', 'Stationery'], ['gourmet', 'Gourmet'], ['self-care', 'Self-care'], ['decor', 'Decor'], ['hampers', 'Hampers']] },
  { kind: 'gifts-for', name: 'Gifts for', slug: 'gifts-for', leaves: [['him', 'Him'], ['her', 'Her'], ['kids', 'Kids'], ['couples', 'Couples'], ['corporate', 'Corporate']] },
];

const L = (s: string) => s.split(',');
const DEFS: Def[] = [
  { n: 'Amber & Oud Soy Candle', b: 'Dhoop & Co', p: 1250, c: 'candles-home,birthday,housewarming,her,couples', t: 'candle,fragrance,warm,cozy,home,relax', d: 'A hand-poured soy candle with notes of amber, oud and warm vanilla. Burns for 45 hours in a reusable glass jar.', v: [['Small 150g', 1250], ['Large 300g', 1950]] },
  { n: 'Jasmine Night Votive Trio', b: 'Dhoop & Co', p: 890, c: 'candles-home,thank-you,her', t: 'candle,fragrance,floral,small,budget', d: 'Three votives scented with night-blooming jasmine, poured in recycled glass.' },
  { n: 'Brass Diya Set of 4', b: 'Kansa House', p: 1450, c: 'diwali,decor,housewarming,corporate', t: 'diya,brass,festive,diwali,traditional,home', d: 'Hand-cast brass diyas with a hammered finish. Comes in a keepsake box.' },
  { n: 'Terracotta Tea-Light Garden', b: 'Mitti Studio', p: 640, c: 'diwali,decor,housewarming', t: 'terracotta,festive,diwali,budget,home', d: 'Eight hand-painted terracotta tea-light holders for balconies and tables.' },
  { n: 'Silver Leaf Stud Earrings', b: 'Aarya Jewels', p: 2800, c: 'jewellery,birthday,anniversary,her', t: 'earrings,silver,jewellery,elegant,minimal', d: 'Sterling silver studs shaped like tiny leaves, finished by hand in Jaipur.' },
  { n: 'Gold-Plated Initial Pendant', b: 'Aarya Jewels', p: 3400, c: 'jewellery,birthday,anniversary,her,couples', t: 'pendant,personal,initial,gold,jewellery,custom', d: 'A delicate 22k gold-plated pendant with your choice of initial.', v: [['A–H', 3400], ['I–P', 3400], ['Q–Z', 3400]] },
  { n: 'Kundan Drop Earrings', b: 'Rani Haveli', p: 4900, c: 'jewellery,wedding,diwali,her', t: 'kundan,earrings,festive,wedding,traditional,jewellery', d: 'Statement kundan drops with freshwater pearls, made for festive evenings.' },
  { n: 'Men’s Leather Cardholder', b: 'Chamda', p: 1650, c: 'him,corporate,birthday,thank-you', t: 'leather,wallet,cardholder,men,office,minimal', d: 'Vegetable-tanned leather cardholder that softens and darkens as it ages.', v: [['Tan', 1650], ['Black', 1650], ['Olive', 1750]] },
  { n: 'Handstitched Leather Journal', b: 'Chamda', p: 1990, c: 'stationery,him,her,corporate,birthday', t: 'journal,leather,notebook,writer,stationery,office', d: 'A5 refillable journal with 160 pages of cotton rag paper.' },
  { n: 'Botanical Fountain Pen', b: 'Lekhak', p: 2450, c: 'stationery,him,corporate,wedding', t: 'pen,writing,desk,corporate,premium', d: 'A resin fountain pen with pressed botanical barrel, boxed with two ink cartridges.' },
  { n: 'Letterpress Thank-You Cards (10)', b: 'Lekhak', p: 720, c: 'stationery,thank-you,wedding', t: 'cards,letterpress,note,budget,small', d: 'Ten letterpress cards with matching envelopes on 600gsm cotton paper.' },
  { n: 'Desk Planner 2027', b: 'Lekhak', p: 980, c: 'stationery,corporate,him,her', t: 'planner,desk,office,budget', d: 'Undated weekly planner with a linen cover and gilded edges.' },
  { n: 'Single-Origin Coffee Trio', b: 'Bean Atelier', p: 1350, c: 'gourmet,him,birthday,thank-you,corporate', t: 'coffee,gourmet,morning,beans,food', d: 'Three 100g bags of freshly roasted beans from Coorg, Chikmagalur and Araku.' },
  { n: 'Saffron & Pistachio Chocolate Box', b: 'Cocoa Kind', p: 1150, c: 'gourmet,diwali,anniversary,her,couples', t: 'chocolate,sweet,festive,box,dessert', d: 'Twelve hand-made truffles filled with saffron ganache and roasted pistachio.', v: [['Box of 12', 1150], ['Box of 24', 2100]] },
  { n: 'Heritage Mithai Box', b: 'Halwai Lane', p: 1800, c: 'gourmet,diwali,wedding,corporate', t: 'mithai,sweets,festive,diwali,traditional,food', d: 'An assortment of kaju katli, soan papdi and besan laddoo from a family kitchen.' },
  { n: 'Masala Chai Tasting Set', b: 'Bean Atelier', p: 860, c: 'gourmet,thank-you,housewarming,him,her', t: 'chai,tea,spices,budget,morning,food', d: 'Four blends: classic masala, kashmiri kahwa, rose and tulsi.' },
  { n: 'Small-Batch Pickle Library', b: 'Halwai Lane', p: 1090, c: 'gourmet,housewarming,him', t: 'pickle,spicy,food,traditional,savoury', d: 'Three 200g jars of mango, lemon and gunda pickle, made seasonally.' },
  { n: 'Rose & Sandalwood Bath Set', b: 'Ubtan Lab', p: 1890, c: 'self-care,her,birthday,anniversary,thank-you', t: 'bath,spa,relax,rose,sandalwood,skincare', d: 'Bath salts, body oil and a hand-poured soap bar in a wooden crate.' },
  { n: 'Kansa Face Massager', b: 'Kansa House', p: 1590, c: 'self-care,her,birthday', t: 'massage,skincare,kansa,wellness,relax', d: 'A traditional kansa wand to de-puff and relax. Includes a cotton pouch.' },
  { n: 'Cold-Pressed Hair Oil Duo', b: 'Ubtan Lab', p: 1180, c: 'self-care,her,him,thank-you', t: 'hair,oil,skincare,wellness', d: 'Bhringraj and coconut oils cold-pressed in small batches.' },
  { n: 'Linen Robe', b: 'Soot', p: 3900, c: 'self-care,anniversary,couples,her', t: 'robe,linen,relax,spa,premium,cozy', d: 'Stonewashed linen robe, pre-washed for softness. One size.', v: [['S/M', 3900], ['L/XL', 3900]] },
  { n: 'Hand-Painted Ceramic Vase', b: 'Mitti Studio', p: 2350, c: 'decor,housewarming,wedding,anniversary', t: 'vase,ceramic,flowers,home,decor,handmade', d: 'A wheel-thrown stoneware vase finished with a hand-painted blue glaze.' },
  { n: 'Block-Print Table Runner', b: 'Soot', p: 1780, c: 'decor,housewarming,diwali', t: 'table,textile,block-print,home,dining', d: 'Cotton runner hand block-printed in Bagru with natural dyes.' },
  { n: 'Brass Ganesha Idol', b: 'Kansa House', p: 3200, c: 'decor,diwali,housewarming,wedding,corporate', t: 'ganesha,idol,brass,puja,festive,traditional', d: 'Lost-wax cast brass Ganesha, 6 inches, with a velvet base.' },
  { n: 'Macramé Wall Hanging', b: 'Gaanth', p: 1450, c: 'decor,housewarming,her', t: 'macrame,wall,boho,handmade,home', d: 'Hand-knotted cotton cord wall hanging on a driftwood rod.' },
  { n: 'Wooden Chess Set', b: 'Channapatna Works', p: 3750, c: 'him,kids,birthday,corporate,decor', t: 'chess,game,wood,family,toy,premium', d: 'Lacquered Channapatna chess pieces with a folding rosewood board.' },
  { n: 'Channapatna Toy Train', b: 'Channapatna Works', p: 1250, c: 'kids,birthday', t: 'toy,wood,kids,train,child,budget', d: 'Hand-turned, lac-coloured wooden train with five carriages. Non-toxic finishes.' },
  { n: 'Storybook Gift Box', b: 'Kahani Co', p: 1490, c: 'kids,birthday', t: 'books,kids,story,child,reading', d: 'Three illustrated Indian folk tales and a matching cloth bookmark.' },
  { n: 'Build-a-Garden Seed Kit', b: 'Kahani Co', p: 740, c: 'kids,birthday,thank-you', t: 'garden,seeds,kids,learn,budget,eco', d: 'Terracotta pots, seeds and a growth journal for little gardeners.' },
  { n: 'Couples’ Pottery Date Kit', b: 'Mitti Studio', p: 2990, c: 'couples,anniversary,birthday', t: 'pottery,date,couple,diy,experience,romantic', d: 'Everything for two to shape, dry and paint a pair of mugs at home.' },
  { n: 'Midnight Cocktail Set', b: 'Soot', p: 3350, c: 'couples,anniversary,housewarming,him', t: 'cocktail,bar,drinks,couple,premium,evening', d: 'Brass jigger, stirrer and two etched glasses in a linen roll.' },
  { n: 'Personalised Photo Album', b: 'Yaadein', p: 2150, c: 'couples,anniversary,wedding,birthday', t: 'photo,album,personal,custom,memory,romantic', d: 'A cloth-bound album with your names embossed on the cover.' },
  { n: 'Corporate Diwali Hamper — Classic', b: 'The Gift Collective', p: 2499, c: 'hampers,corporate,diwali', t: 'hamper,corporate,diwali,festive,bulk', d: 'Mithai, a brass diya and a handwritten card in a woven basket.', hamper: [['Heritage mithai (250g)', 650], ['Brass diya pair', 520], ['Handwritten note card', 80], ['Woven basket + wrapping', 400]] },
  { n: 'Spa Day Hamper', b: 'The Gift Collective', p: 3999, c: 'hampers,her,birthday,thank-you', t: 'hamper,spa,relax,self-care,premium', d: 'Everything for a slow evening at home, wrapped in a reusable box.', hamper: [['Rose & sandalwood bath salts', 590], ['Jasmine votive', 300], ['Cold-pressed hair oil', 590], ['Hand-poured soap', 220]] },
  { n: 'Chai Lovers Hamper', b: 'The Gift Collective', p: 2250, c: 'hampers,thank-you,housewarming,him,her', t: 'hamper,chai,tea,food,morning', d: 'Four chai blends, a cast-iron kettle trivet and two kulhads.', hamper: [['Masala chai tasting set', 860], ['Terracotta kulhads (2)', 240], ['Brass trivet', 450]] },
  { n: 'New Home Hamper', b: 'The Gift Collective', p: 4750, c: 'hampers,housewarming,couples', t: 'hamper,home,housewarming,premium,decor', d: 'A candle, a brass diya set, pickles and a table runner for a new beginning.', hamper: [['Amber & oud candle', 1250], ['Brass diya set', 1450], ['Pickle library', 1090], ['Block-print runner', 1780]] },
  { n: 'Wedding Gifting Trunk', b: 'Rani Haveli', p: 9800, c: 'wedding,hampers,anniversary,couples', t: 'wedding,trunk,premium,luxury,gold,traditional', d: 'A hand-carved trunk with a kundan set, mithai and a silk dupatta.', req: true },
  { n: 'Pashmina Stole', b: 'Rani Haveli', p: 6800, c: 'her,wedding,anniversary,birthday', t: 'pashmina,shawl,luxury,winter,textile,premium', d: 'Hand-woven pashmina in a soft herringbone weave.', v: [['Ivory', 6800], ['Dusty rose', 6800], ['Charcoal', 6800]] },
  { n: 'Silk Pocket Square Set', b: 'Soot', p: 1450, c: 'him,wedding,corporate', t: 'silk,pocket,formal,men,wedding', d: 'Three printed silk pocket squares in a gift tin.' },
  { n: 'Mini Succulent Terrarium', b: 'Gaanth', p: 1090, c: 'housewarming,thank-you,corporate,decor', t: 'plant,terrarium,desk,green,eco', d: 'A glass terrarium planted with three hardy succulents.' },
  { n: 'Copper Water Bottle', b: 'Kansa House', p: 1120, c: 'him,her,corporate,thank-you', t: 'copper,bottle,wellness,office,health', d: 'Hammered copper bottle, 900ml, with a leak-proof cap.', sold: true },
  { n: 'Madhubani Print Coaster Set', b: 'Gaanth', p: 690, c: 'decor,housewarming,thank-you,corporate', t: 'coasters,madhubani,art,budget,small,home', d: 'Six hand-painted Madhubani coasters in a cotton pouch.' },
  { n: 'Rakhi-style Friendship Bracelet', b: 'Aarya Jewels', p: 480, c: 'jewellery,kids,thank-you', t: 'bracelet,budget,small,friendship,kids', d: 'Braided silk thread bracelet with a brass charm.' },
  { n: 'Artisan Tea Strainer & Mug', b: 'Mitti Studio', p: 1050, c: 'housewarming,him,her,thank-you', t: 'mug,tea,ceramic,morning,home', d: 'Stoneware mug with a matching lid-strainer, glazed in speckled cream.' },
  { n: 'Aromatherapy Sleep Mist', b: 'Ubtan Lab', p: 780, c: 'self-care,her,thank-you,corporate', t: 'sleep,lavender,relax,budget,mist,spa', d: 'Lavender and vetiver pillow mist in an amber glass bottle.' },
  { n: 'Personalised Name Plate', b: 'Yaadein', p: 2600, c: 'housewarming,couples,wedding,decor', t: 'nameplate,custom,personal,home,wood', d: 'Hand-lettered teak name plate with brass inlay.', req: true },
  { n: 'Millet Cookie Jar', b: 'Halwai Lane', p: 760, c: 'gourmet,kids,thank-you,corporate', t: 'cookies,millet,snack,budget,kids,food', d: 'Crunchy ragi and jaggery cookies in a reusable tin.' },
  { n: 'Bespoke Portrait Illustration', b: 'Yaadein', p: 5500, c: 'couples,anniversary,birthday,wedding', t: 'portrait,art,custom,personal,illustration,romantic', d: 'A hand-illustrated portrait from your photo, framed in teak.', req: true },
  { n: 'Executive Desk Set', b: 'Lekhak', p: 5250, c: 'corporate,him,her', t: 'desk,office,corporate,premium,pen,organiser', d: 'Brass pen stand, leather mat and a notepad in a presentation box.' },
];

const slugify = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const img = (seed: string, i: number): Asset => ({ url: `https://picsum.photos/seed/${seed}-${i}/700/875`, type: 'image' });

const leafPath = new Map<string, string>();
const leafName = new Map<string, string>();
for (const r of TREE) for (const [slug, name] of r.leaves) { leafPath.set(slug, `${r.slug}/${slug}`); leafName.set(slug, name); }

export type MockProduct = Product & { id: string; paths: string[]; tags: string[]; leaves: string[]; enquireOnly: boolean };

export const PRODUCTS: MockProduct[] = DEFS.map((d, idx) => {
  const slug = slugify(d.n);
  const leaves = L(d.c);
  const variants: Variant[] = (d.v ?? [[d.n, d.p] as [string, number]]).map(([title, price], i) => ({
    id: `${slug}-v${i}`, shopifyVariantId: `${slug}-v${i}`, title, price, availableForSale: !d.sold, quantityAvailable: d.sold ? 0 : 12,
  }));
  return {
    id: `p${idx + 1}`, slug, name: d.n, brand: d.b, description: d.d, price: d.req ? undefined : d.p, priceVisible: !d.req, soldOut: !!d.sold,
    minOrderQty: 1, assets: [img(slug, 1), img(slug, 2), img(slug, 3)], variants: d.req ? [] : variants,
    hamperItems: d.hamper?.map(([title, price]) => ({ title, price })),
    paths: leaves.map(l => leafPath.get(l)!).filter(Boolean), tags: L(d.t), leaves, enquireOnly: !!d.req,
  };
});

const inPath = (p: MockProduct, path: string) => p.paths.some(x => x === path || x.startsWith(path + '/'));

export function buildTree(): TreeNode[] {
  return TREE.map(r => {
    const children: TreeNode[] = r.leaves.map(([slug, name]) => ({
      id: `${r.slug}/${slug}`, name, slug, path: `${r.slug}/${slug}`, kind: r.kind, children: [],
      productCount: PRODUCTS.filter(p => inPath(p, `${r.slug}/${slug}`)).length,
    }));
    return { id: r.slug, name: r.name, slug: r.slug, path: r.slug, kind: r.kind, children, productCount: PRODUCTS.filter(p => inPath(p, r.slug)).length };
  });
}

export const collectionName = (path: string) => {
  const leaf = path.split('/').pop() ?? '';
  return leafName.get(leaf) ?? TREE.find(r => r.slug === leaf)?.name ?? leaf;
};

export const toCard = (p: MockProduct, path?: string): Card => ({
  id: p.id, slug: p.slug, name: p.name, brand: p.brand, price: p.price ?? null, priceVisible: p.priceVisible, soldOut: p.soldOut,
  minOrderQty: p.minOrderQty, image: p.assets[0] ?? null, path: path ?? p.paths[0] ?? '', isHamper: !!p.hamperItems?.length,
});

const inRange = (price: number, r: PriceRange) => {
  const [min, max] = r.split(/[-+]/).map(Number);
  return (min === 0 || price > min) && (!max || price <= max);
};

export function listProducts(p: ListQuery) {
  let items = PRODUCTS.filter(x => !p.path || inPath(x, p.path));
  const term = (p.q ?? '').trim().toLowerCase();
  if (term.length >= 2) items = items.filter(x => `${x.name} ${x.brand} ${x.description} ${x.tags.join(' ')}`.toLowerCase().includes(term));
  const brands = [...new Set(items.map(x => x.brand))].sort();
  const all = items.length;
  if (p.brands?.length) items = items.filter(x => p.brands!.includes(x.brand));
  if (p.prices?.length) items = items.filter(x => p.prices!.some(r => inRange(x.price ?? 0, r)));
  if (p.sort === 'low') items = [...items].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  if (p.sort === 'high') items = [...items].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
  if (p.sort === 'name') items = [...items].sort((a, b) => a.name.localeCompare(b.name));
  const off = p.offset ?? 0, lim = p.limit ?? 12;
  return { items: items.slice(off, off + lim).map(x => toCard(x, p.path || undefined)), total: items.length, all, brands };
}

export const byId = (id: string) => PRODUCTS.find(p => p.id === id || p.slug === id);
