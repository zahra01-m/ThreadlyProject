import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { Post } from './models.js';

// Three starter posts. Edit the text so it sounds like you, or delete them in /admin/blog.
const posts = [
  { slug: 'winter-outfit-ideas', title: 'Winter Outfit Ideas for Women in Pakistan',
    excerpt: 'Simple ways to stay warm and still look put together this winter.',
    body: `Winter dressing does not have to mean giving up style. A few smart pieces can change your whole wardrobe.\n\n## Start with layers\nA plain kurti or suit with a cardigan or sweater on top is the easiest way to keep warm. You can take the layer off indoors and put it back on when you step outside.\n\n## Add a shawl\nA good shawl works with almost every outfit and also covers your head and shoulders on cold mornings. Pick a colour that matches your suit or contrasts with it.\n\n## Comfortable everyday pieces\nHoodies and sweatshirts are perfect for relaxed days. Pair them with straight trousers for a neat look.\n\nBrowse our Winter Collection to see what is available right now.` },
  { slug: 'eid-collection-guide', title: 'Eid Collection Guide: How to Choose Your Outfit',
    excerpt: 'A quick guide to picking the right Eid suit for the day, the weather and your budget.',
    body: `Eid is the day we all want to look our best. Here is a simple way to choose.\n\n## Decide the style first\nStitched suits are ready to wear, so they save time. Unstitched suits let you choose your own tailoring and fit.\n\n## Think about colour and weather\nLight pastel shades look fresh in warm weather. Deeper colours and embroidery suit evening gatherings and winter Eids.\n\n## Check your size early\nOrder a little before the last days so there is time for exchanges and delivery. Our size finder can suggest a size from your height and weight.\n\nHave a look at the Eid Collection for ideas.` },
  { slug: 'how-to-find-your-size', title: 'How to Find Your Size When Shopping Online',
    excerpt: 'Measure yourself in a few minutes and avoid returns.',
    body: `Buying clothes online is easier when you know your measurements.\n\n## What to measure\nUse a soft measuring tape. Measure around the fullest part of your chest, your waist and your hips, and note your height.\n\n## Compare with the size chart\nEvery product page has a size chart. Match your numbers with the chart and choose the size that fits your largest measurement.\n\n## Between two sizes?\nIf you like a relaxed fit, take the bigger size. For a neat, fitted look, take the smaller one.\n\nOn each product page you can also use Find my size to get a suggestion.` },
];

await mongoose.connect(process.env.MONGODB_URI);
for (const p of posts) await Post.updateOne({ slug: p.slug }, { $setOnInsert: p }, { upsert: true });
console.log('Blog posts:', await Post.countDocuments());
await mongoose.disconnect();
