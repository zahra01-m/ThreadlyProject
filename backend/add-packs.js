import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';

const items = [
  {"name": "Rose Unstitched 3-Piece Set", "price": 4600, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p71.jpg", "sizes": ["Unstitched"]},
  {"name": "Ivory Unstitched 3-Piece Set", "price": 4750, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p72.jpg", "sizes": ["Unstitched"]},
  {"name": "Sage Unstitched 3-Piece Set", "price": 4900, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p73.jpg", "sizes": ["Unstitched"]},
  {"name": "Sky Blue Unstitched 3-Piece Set", "price": 5050, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p74.jpg", "sizes": ["Unstitched"]},
  {"name": "Black Gold Unstitched 3-Piece Set", "price": 6500, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p75.jpg", "sizes": ["Unstitched"]},
  {"name": "Mustard Unstitched 3-Piece Set", "price": 5200, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p76.jpg", "sizes": ["Unstitched"]},
  {"name": "Lilac Unstitched 3-Piece Set", "price": 5350, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p77.jpg", "sizes": ["Unstitched"]},
  {"name": "Teal Unstitched 3-Piece Set", "price": 5650, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p78.jpg", "sizes": ["Unstitched"]},
  {"name": "Coral Unstitched 3-Piece Set", "price": 5500, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p79.jpg", "sizes": ["Unstitched"]},
  {"name": "Maroon Unstitched 3-Piece Set", "price": 6800, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p80.jpg", "sizes": ["Unstitched"]},
  {"name": "Rose Summer 3-Piece", "price": 4200, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p81.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Ivory Summer 3-Piece", "price": 4350, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p82.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Summer 3-Piece", "price": 4500, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p83.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sky Blue Summer 3-Piece", "price": 4650, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p84.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Black Gold Summer 3-Piece", "price": 6100, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p85.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Mustard Summer 3-Piece", "price": 4800, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p86.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lilac Summer 3-Piece", "price": 4950, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p87.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Teal Summer 3-Piece", "price": 5250, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p88.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Summer 3-Piece", "price": 5100, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p89.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Maroon Summer 3-Piece", "price": 6400, "categories": ["Summer Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p90.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Rose Winter Shawl 3-Piece", "price": 6400, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p91.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Ivory Winter Shawl 3-Piece", "price": 6550, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p92.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Winter Shawl 3-Piece", "price": 6700, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p93.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sky Blue Winter Shawl 3-Piece", "price": 6850, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p94.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Black Gold Winter Shawl 3-Piece", "price": 8300, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p95.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Mustard Winter Shawl 3-Piece", "price": 7000, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p96.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lilac Winter Shawl 3-Piece", "price": 7150, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p97.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Teal Winter Shawl 3-Piece", "price": 7450, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p98.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Winter Shawl 3-Piece", "price": 7300, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p99.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Maroon Winter Shawl 3-Piece", "price": 8600, "categories": ["Winter Collection", "Ready to Wear", "3-Piece Stitched"], "image": "/products/p100.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Rose Casual Set", "price": 2600, "categories": ["Casual"], "image": "/products/p101.jpg", "sizes": ["Unstitched"]},
  {"name": "Ivory Casual Set", "price": 2750, "categories": ["Casual", "Ready to Wear"], "image": "/products/p102.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Casual Set", "price": 2900, "categories": ["Casual", "Ready to Wear"], "image": "/products/p103.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sky Blue Casual Set", "price": 3050, "categories": ["Casual", "Ready to Wear"], "image": "/products/p104.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Black Gold Casual Set", "price": 4500, "categories": ["Casual", "Ready to Wear"], "image": "/products/p105.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Mustard Casual Set", "price": 3200, "categories": ["Casual", "Ready to Wear"], "image": "/products/p106.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lilac Casual Set", "price": 3350, "categories": ["Casual", "Ready to Wear"], "image": "/products/p107.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Teal Casual Set", "price": 3650, "categories": ["Casual", "Ready to Wear"], "image": "/products/p108.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Casual Set", "price": 3500, "categories": ["Casual", "Ready to Wear"], "image": "/products/p109.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Maroon Casual Set", "price": 4800, "categories": ["Casual"], "image": "/products/p110.jpg", "sizes": ["Unstitched"]},
  {"name": "Rose Smart Casual Outfit", "price": 3600, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p111.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Ivory Smart Casual Outfit", "price": 3750, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p112.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Smart Casual Outfit", "price": 3900, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p113.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sky Blue Smart Casual Outfit", "price": 4050, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p114.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Black Gold Smart Casual Outfit", "price": 5500, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p115.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Mustard Smart Casual Outfit", "price": 4200, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p116.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lilac Smart Casual Outfit", "price": 4350, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p117.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Teal Smart Casual Outfit", "price": 4650, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p118.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Smart Casual Outfit", "price": 4500, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p119.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Maroon Smart Casual Outfit", "price": 5800, "categories": ["Smart Casual", "Ready to Wear"], "image": "/products/p120.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Rose Fusion Outfit", "price": 4800, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p121.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Ivory Fusion Outfit", "price": 4950, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p122.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Fusion Outfit", "price": 5100, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p123.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sky Blue Fusion Outfit", "price": 5250, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p124.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Black Gold Fusion Outfit", "price": 6700, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p125.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Mustard Fusion Outfit", "price": 5400, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p126.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lilac Fusion Outfit", "price": 5550, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p127.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Teal Fusion Outfit", "price": 5850, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p128.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Fusion Outfit", "price": 5700, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p129.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Maroon Fusion Outfit", "price": 7000, "categories": ["Fusion", "Ready to Wear"], "image": "/products/p130.jpg", "sizes": ["S", "M", "L"]}
];

await mongoose.connect(process.env.MONGODB_URI);
for (const { sizes, categories, image, ...p } of items) { // safe to run again
  await Product.updateOne({ name: p.name }, {
    $set: { image },
    $addToSet: { categories: { $each: categories } },
    $setOnInsert: { ...p, description: p.name + ' by Threadly.',
      variants: sizes.map((size) => ({ size, color: 'As shown', stock: 10 })) },
  }, { upsert: true });
}
console.log('Products with images:', await Product.countDocuments({ image: /^\/products\// }));
await mongoose.disconnect();
