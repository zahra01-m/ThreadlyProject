import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';

const items = [
  {"name": "Mint Chikankari 3-Piece", "price": 5450, "categories": ["Trending Collection", "3-Piece Stitched", "Summer Collection", "Smart Casual", "Summer Edit"], "image": "/products/p01.jpg"},
  {"name": "Ivory Embroidered 3-Piece", "price": 5890, "categories": ["Trending Collection", "3-Piece Stitched", "Summer Collection", "Smart Casual", "Eid Collection"], "image": "/products/p02.jpg"},
  {"name": "Peach Floral Lawn 3-Piece", "price": 4650, "categories": ["Trending Collection", "3-Piece Stitched", "Summer Collection", "Casual", "Summer Edit"], "image": "/products/p03.jpg"},
  {"name": "Sage Co-ord Set", "price": 3990, "categories": ["Trending Collection", "2-Piece Stitched", "Matching Separates", "Tops", "Capris", "Smart Casual"], "image": "/products/p04.jpg"},
  {"name": "Lilac Organza 3-Piece", "price": 6750, "categories": ["Trending Collection", "3-Piece Stitched", "Party Wear", "Eid Collection"], "image": "/products/p05.jpg"},
  {"name": "Mustard Printed Co-ord", "price": 3450, "categories": ["Trending Collection", "2-Piece Stitched", "Matching Separates", "Shirts", "Trousers", "Casual"], "image": "/products/p06.jpg"},
  {"name": "Blush Sequin 3-Piece", "price": 8990, "categories": ["Trending Collection", "3-Piece Stitched", "Formal", "Party Wear"], "image": "/products/p07.jpg"},
  {"name": "Sky Blue Lawn 3-Piece", "price": 4250, "categories": ["Trending Collection", "3-Piece Stitched", "Summer Collection", "Casual", "Best Sellers"], "image": "/products/p08.jpg"},
  {"name": "Monochrome Fusion Set", "price": 4890, "categories": ["Trending Collection", "2-Piece Stitched", "Tops", "Fusion", "Smart Casual"], "image": "/products/p09.jpg"},
  {"name": "Emerald Festive Frock Set", "price": 12500, "categories": ["Trending Collection", "3-Piece Stitched", "Frocks", "Wedding Collection", "Party Wear"], "image": "/products/p10.jpg"},
  {"name": "Plum Embroidered Suit", "price": 7990, "categories": ["3-Piece Stitched", "Formal", "Party Wear"], "image": "/products/p11.jpg"},
  {"name": "Sage Green Embroidered Suit", "price": 7250, "categories": ["3-Piece Stitched", "Formal", "Eid Collection"], "image": "/products/p12.jpg"},
  {"name": "Black Gold Formal Suit", "price": 9800, "categories": ["3-Piece Stitched", "Formal", "Wedding Collection", "Best Sellers"], "image": "/products/p13.jpg"},
  {"name": "Rose Pink Embroidered Suit", "price": 6990, "categories": ["3-Piece Stitched", "Party Wear", "Eid Collection"], "image": "/products/p14.jpg"},
  {"name": "Teal Blue Embroidered Suit", "price": 8450, "categories": ["3-Piece Stitched", "Formal", "Party Wear"], "image": "/products/p15.jpg"},
  {"name": "Ivory Floral Suit", "price": 5990, "categories": ["3-Piece Stitched", "Smart Casual", "Summer Collection"], "image": "/products/p16.jpg"},
  {"name": "Navy Blue Formal Suit", "price": 8750, "categories": ["3-Piece Stitched", "Formal"], "image": "/products/p17.jpg"},
  {"name": "Mustard Festive Suit", "price": 7450, "categories": ["3-Piece Stitched", "Party Wear", "Eid Collection"], "image": "/products/p18.jpg"},
  {"name": "Lavender Embroidered Suit", "price": 7650, "categories": ["3-Piece Stitched", "Party Wear"], "image": "/products/p19.jpg"},
  {"name": "Maroon Formal Suit", "price": 10500, "categories": ["3-Piece Stitched", "Formal", "Wedding Collection"], "image": "/products/p20.jpg"},
  {"name": "Pastel Pink Floral Suit", "price": 5750, "categories": ["3-Piece Stitched", "Summer Collection", "Smart Casual"], "image": "/products/p21.jpg"},
  {"name": "Emerald Green Embroidered Suit", "price": 9250, "categories": ["3-Piece Stitched", "Formal", "Eid Collection"], "image": "/products/p22.jpg"},
  {"name": "Magenta Festive Suit", "price": 8290, "categories": ["3-Piece Stitched", "Party Wear", "Wedding Collection"], "image": "/products/p23.jpg"},
  {"name": "Midnight Navy Embroidered Suit", "price": 8100, "categories": ["3-Piece Stitched", "Formal"], "image": "/products/p24.jpg"},
  {"name": "Ivory Floral Lawn Suit", "price": 4750, "categories": ["3-Piece Stitched", "Summer Collection", "Casual", "Summer Edit"], "image": "/products/p25.jpg"},
  {"name": "White and Red Embroidered Suit", "price": 6850, "categories": ["3-Piece Stitched", "Eid Collection", "Best Sellers"], "image": "/products/p26.jpg"},
  {"name": "Beige Rust Dupatta Suit", "price": 6290, "categories": ["3-Piece Stitched", "Smart Casual", "Dupattas"], "image": "/products/p27.jpg"},
  {"name": "Lemon Mint Embroidered Suit", "price": 6450, "categories": ["3-Piece Stitched", "Summer Collection", "Eid Collection"], "image": "/products/p28.jpg"},
  {"name": "Black Teal Embroidered Suit", "price": 9450, "categories": ["3-Piece Stitched", "Formal", "Party Wear"], "image": "/products/p29.jpg"},
  {"name": "Royal Blue Floral Suit", "price": 5250, "categories": ["3-Piece Stitched", "Summer Collection", "Casual"], "image": "/products/p30.jpg"}
];

await mongoose.connect(process.env.MONGODB_URI);
// remove only the six old text-only samples
await Product.deleteMany({ image: null, name: { $in: ['Rose Lawn 2-Piece', 'Gold Embroidered 3-Piece',
  'Printed Unstitched 3-Piece', 'Everyday Kurti', 'Classic Black Abaya', 'Winter Knit Cardigan'] } });
const packs = ['Trending Collection', 'Latest Arrivals', 'Just In']; // 10 images each, in order
for (const [n, p] of items.entries()) { // safe to run again
  const { categories, image, ...rest } = p;
  await Product.updateOne({ name: p.name }, {
    $set: { image },
    $addToSet: { categories: { $each: [...categories, packs[Math.floor(n / 10)]] } },
    $setOnInsert: { ...rest, description: p.name + ' by Threadly.',
      variants: ['S', 'M', 'L'].map((size) => ({ size, color: 'As shown', stock: 10 })) },
  }, { upsert: true });
}
console.log('Products with images:', await Product.countDocuments({ image: /^\/products\// }));
await mongoose.disconnect();
