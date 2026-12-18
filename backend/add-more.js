import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from './models.js';

const items = [
  {"name": "Powder Blue 2-Piece Suit", "price": 3650, "categories": ["Ready to Wear", "2-Piece Stitched"], "image": "/products/p31.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Ivory Chikankari 3-Piece Suit", "price": 6950, "categories": ["Ready to Wear", "3-Piece Stitched"], "image": "/products/p32.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Green 3-Piece Suit", "price": 7250, "categories": ["Ready to Wear", "3-Piece Stitched"], "image": "/products/p33.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Peach Organza 3-Piece Suit", "price": 8650, "categories": ["Ready to Wear", "3-Piece Stitched"], "image": "/products/p34.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Black Embroidered 2-Piece Suit", "price": 4850, "categories": ["Ready to Wear", "2-Piece Stitched"], "image": "/products/p35.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Mustard Block Print 2-Piece Suit", "price": 3550, "categories": ["Ready to Wear", "2-Piece Stitched"], "image": "/products/p36.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lilac Schiffli 3-Piece Suit", "price": 7850, "categories": ["Ready to Wear", "3-Piece Stitched"], "image": "/products/p37.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Teal Embroidered 2-Piece Suit", "price": 4950, "categories": ["Ready to Wear", "2-Piece Stitched"], "image": "/products/p38.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Summer 2-Piece Suit", "price": 3250, "categories": ["Ready to Wear", "2-Piece Stitched"], "image": "/products/p39.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Maroon Festive 3-Piece Suit", "price": 7950, "categories": ["Ready to Wear", "3-Piece Stitched"], "image": "/products/p40.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Blush Pink 2-Piece Set", "price": 3150, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p41.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Pearl White 2-Piece Set", "price": 3350, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p42.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sage Garden 2-Piece Set", "price": 3850, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p43.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Sky Floral 2-Piece Set", "price": 4150, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p44.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Midnight Black 2-Piece Set", "price": 4450, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p45.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Marigold Print 2-Piece Set", "price": 3050, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p46.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Lavender Lace 2-Piece Set", "price": 3750, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p47.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Deep Teal 2-Piece Set", "price": 4650, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p48.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Coral Breeze 2-Piece Set", "price": 2950, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p49.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Wine Velvet 2-Piece Set", "price": 5450, "categories": ["Ready to Wear", "2-Piece Stitched", "Casual"], "image": "/products/p50.jpg", "sizes": ["S", "M", "L"]},
  {"name": "Rose Pink Unstitched 3-Piece", "price": 5650, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p51.jpg", "sizes": ["Unstitched"]},
  {"name": "Ivory Unstitched 3-Piece", "price": 6150, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p52.jpg", "sizes": ["Unstitched"]},
  {"name": "Sage Unstitched 2-Piece", "price": 4350, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p53.jpg", "sizes": ["Unstitched"]},
  {"name": "Blue Floral Unstitched 3-Piece", "price": 5350, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p54.jpg", "sizes": ["Unstitched"]},
  {"name": "Black Gold Unstitched 3-Piece", "price": 7150, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p55.jpg", "sizes": ["Unstitched"]},
  {"name": "Mustard Unstitched 2-Piece", "price": 3950, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p56.jpg", "sizes": ["Unstitched"]},
  {"name": "Lilac Unstitched 3-Piece", "price": 6350, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p57.jpg", "sizes": ["Unstitched"]},
  {"name": "Teal Unstitched 3-Piece", "price": 6550, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p58.jpg", "sizes": ["Unstitched"]},
  {"name": "Coral Unstitched 3-Piece", "price": 5950, "categories": ["Unstitched", "3-Piece Unstitched"], "image": "/products/p59.jpg", "sizes": ["Unstitched"]},
  {"name": "Maroon Unstitched 2-Piece", "price": 4550, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p60.jpg", "sizes": ["Unstitched"]},
  {"name": "Rose Pink Unstitched 2-Piece Fabric", "price": 3200, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p61.jpg", "sizes": ["Unstitched"]},
  {"name": "Ivory Unstitched 2-Piece Fabric", "price": 2850, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p62.jpg", "sizes": ["Unstitched"]},
  {"name": "Sage Unstitched 2-Piece Fabric", "price": 3100, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p63.jpg", "sizes": ["Unstitched"]},
  {"name": "Blue Floral Unstitched 2-Piece Fabric", "price": 2750, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p64.jpg", "sizes": ["Unstitched"]},
  {"name": "Black Gold Unstitched 2-Piece Fabric", "price": 4200, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p65.jpg", "sizes": ["Unstitched"]},
  {"name": "Mustard Unstitched 2-Piece Fabric", "price": 3300, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p66.jpg", "sizes": ["Unstitched"]},
  {"name": "Lilac Unstitched 2-Piece Fabric", "price": 3000, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p67.jpg", "sizes": ["Unstitched"]},
  {"name": "Teal Unstitched 2-Piece Fabric", "price": 3400, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p68.jpg", "sizes": ["Unstitched"]},
  {"name": "Coral Unstitched 2-Piece Fabric", "price": 2900, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p69.jpg", "sizes": ["Unstitched"]},
  {"name": "Maroon Unstitched 2-Piece Fabric", "price": 3900, "categories": ["Unstitched", "2-Piece Unstitched"], "image": "/products/p70.jpg", "sizes": ["Unstitched"]}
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
// the earlier stitched suits also belong in Ready to Wear
await Product.updateMany({ categories: { $in: ['2-Piece Stitched', '3-Piece Stitched'] } },
  { $addToSet: { categories: 'Ready to Wear' } });
console.log('Products with images:', await Product.countDocuments({ image: /^\/products\// }));
await mongoose.disconnect();
