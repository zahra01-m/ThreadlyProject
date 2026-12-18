// Cover pictures for blog posts. A post with its own image uses it. Posts without one get a matching photo from /public/products,
// so the blog never shows empty boxes. Works on the server and in the browser.
const P = (list) => list.map((n) => `/products/${n}.jpg`);
const POOLS = [
  { re: /winter|sweater|cardigan|shawl|warm|hoodie|layer/, cat: 'Winter Collection', pics: P(['38_Winter_Edit_04', '31_Sweaters_05', '20_Shawls_01', '38_Winter_Edit_09', '31_Sweaters_02', '38_Winter_Edit_03']) },
  { re: /eid|festive|wedding|party|formal|shaadi/, cat: 'Eid Collection', pics: P(['37_Eid_Collection_03', '16_Wedding_Collection_05', '37_Eid_Collection_08', '15_Party_Wear_07', '37_Eid_Collection_02', '16_Wedding_Collection_04']) },
  { re: /abaya|modest|hijab|scarf|dupatta/, cat: 'Abayas', pics: P(['33_Abayas_05', '35_Modest_Suits_05', '34_Long_Dresses_05', '33_Abayas_09', '34_Long_Dresses_03', '35_Modest_Suits_02']) },
  { re: /summer|lawn|cotton|wash|care|fabric/, cat: 'Summer Collection', pics: P(['39_Summer_Edit_04', '39_Summer_Edit_07', '39_Summer_Edit_08', '39_Summer_Edit_05', '39_Summer_Edit_06', '39_Summer_Edit_10']) },
  { re: /size|measure|fit|return|exchange|refund|shopping/, cat: 'Best Sellers', pics: P(['26_Tops_07', '36_Best_Sellers_05', '27_Kurtis_03', '18_Shirts_05', '36_Best_Sellers_07', '26_Tops_09']) },
];
const DEFAULT = { cat: 'Just In', pics: P(['41_New_In_04', '36_Best_Sellers_01', '25_Frocks_03', '14_Formal_01', '41_New_In_10', '25_Frocks_05']) };

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const topic = (p) => POOLS.find((x) => x.re.test(`${p.slug} ${p.title}`.toLowerCase())) || DEFAULT;
export const tagOf = (p) => ({ 'Winter Collection': 'Winter', 'Eid Collection': 'Festive', Abayas: 'Modest wear', 'Summer Collection': 'Summer', 'Best Sellers': 'Guide', 'Just In': 'Style' }[topic(p).cat]);
export const cover = (p) => p.image || topic(p).pics[hash(p.slug) % topic(p).pics.length];
// extra pictures to place inside an article (never the cover itself)
export const gallery = (p, n = 2) => { const c = cover(p); return topic(p).pics.filter((x) => x !== c).slice(0, n); };
export const dateOf = (d) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
