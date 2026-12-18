import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import 'dotenv/config';
import mongoose from 'mongoose';
import { Post } from './models.js';

// Three starter posts. Edit the text so it sounds like you, or delete them in /admin/blog.
const posts = [
  { slug: 'winter-outfit-ideas', image: '/products/38_Winter_Edit_04.jpg', title: 'Winter Outfit Ideas for Women in Pakistan',
    excerpt: 'Simple ways to stay warm and still look put together this winter.',
    body: `Winter dressing does not have to mean giving up style. A few smart pieces can change your whole wardrobe.\n\n## Start with layers\nA plain kurti or suit with a cardigan or sweater on top is the easiest way to keep warm. You can take the layer off indoors and put it back on when you step outside.\n\n## Add a shawl\nA good shawl works with almost every outfit and also covers your head and shoulders on cold mornings. Pick a colour that matches your suit or contrasts with it.\n\n## Comfortable everyday pieces\nHoodies and sweatshirts are perfect for relaxed days. Pair them with straight trousers for a neat look.\n\nBrowse our Winter Collection to see what is available right now.` },
  { slug: 'eid-collection-guide', image: '/products/37_Eid_Collection_03.jpg', title: 'Eid Collection Guide: How to Choose Your Outfit',
    excerpt: 'A quick guide to picking the right Eid suit for the day, the weather and your budget.',
    body: `Eid is the day we all want to look our best. Here is a simple way to choose.\n\n## Decide the style first\nStitched suits are ready to wear, so they save time. Unstitched suits let you choose your own tailoring and fit.\n\n## Think about colour and weather\nLight pastel shades look fresh in warm weather. Deeper colours and embroidery suit evening gatherings and winter Eids.\n\n## Check your size early\nOrder a little before the last days so there is time for exchanges and delivery. Our size finder can suggest a size from your height and weight.\n\nHave a look at the Eid Collection for ideas.` },
  { slug: 'how-to-find-your-size', image: '/products/26_Tops_07.jpg', title: 'How to Find Your Size When Shopping Online',
    excerpt: 'Measure yourself in a few minutes and avoid returns.',
    body: `Buying clothes online is easier when you know your measurements.\n\n## What to measure\nUse a soft measuring tape. Measure around the fullest part of your chest, your waist and your hips, and note your height.\n\n## Compare with the size chart\nEvery product page has a size chart. Match your numbers with the chart and choose the size that fits your largest measurement.\n\n## Between two sizes?\nIf you like a relaxed fit, take the bigger size. For a neat, fitted look, take the smaller one.\n\nOn each product page you can also use Find my size to get a suggestion.` },
  { slug: 'abaya-styling-tips', image: '/products/33_Abayas_05.jpg', title: 'Abaya Styling Tips for Every Occasion',
    excerpt: 'From daily wear to dinners, simple ideas to make an abaya look fresh every time.',
    body: `An abaya is one of the easiest pieces to style because it works as a base for your whole look.\n\n## Pick the right fabric\nNida and crepe stay light and easy to care for, which makes them good for daily wear. Heavier fabrics with embroidery suit evenings and events.\n\n## Play with the scarf\nA plain abaya with a printed or contrast scarf feels completely different. Keep one bold item and let the rest stay simple.\n\n## Add small details\nA belt, a slim bag or neat shoes change the shape and make the outfit look planned. Choose one detail instead of many.\n\n## Mind the length\nThe hem should clear the ground by a finger or two so it stays clean and easy to walk in.` },
  { slug: 'summer-lawn-care', image: '/products/39_Summer_Edit_04.jpg', title: 'How to Care for Your Lawn Suits in Summer',
    excerpt: 'A few easy habits that keep your summer suits soft, bright and long lasting.',
    body: `Lawn and cotton suits are made for hot weather, but they need a little care to stay beautiful.\n\n## Wash the first time separately\nDark and printed colours can bleed in the first wash. Use cold water and wash them alone.\n\n## Turn the suit inside out\nThis protects prints and embroidery from rubbing against other clothes.\n\n## Dry in the shade\nStrong sun fades colours quickly. Dry in a shaded place and iron while the fabric is slightly damp.\n\n## Store them properly\nFold embroidered pieces and keep them in a cotton bag instead of plastic so the fabric can breathe.` },
  { slug: 'easy-returns-and-exchanges', image: '/products/35_Modest_Suits_05.jpg', title: 'Returns and Exchanges: How It Works at Threadly',
    excerpt: 'Wrong size or not what you expected? Here is how to return or exchange an order in a few taps.',
    body: `Shopping online should feel safe. If something does not work out, you can ask for a return or an exchange.\n\n## Request within 7 days\nOpen My Orders, find the delivered order and tap the return button. Choose the item, the reason and whether you want a refund or a different size.\n\n## Keep it in good condition\nThe item should be unworn, unwashed and have its tags. Unstitched fabric should be uncut.\n\n## We check and confirm\nOur team reviews your request and sends you a message once it is approved. Then you hand the parcel to our courier.\n\n## Refund or exchange\nAfter we receive and check the parcel, your refund is sent to your bank, JazzCash or Easypaisa account, or your exchange is shipped.` },
];

await mongoose.connect(process.env.MONGODB_URI);
for (const p of posts) {
  await Post.updateOne({ slug: p.slug }, { $setOnInsert: p }, { upsert: true });
  // posts saved earlier without a cover picture get one now (a picture you set yourself is never replaced)
  if (p.image) await Post.updateOne({ slug: p.slug, image: { $in: [null, ''] } }, { $set: { image: p.image } });
}
console.log('Blog posts:', await Post.countDocuments());
await mongoose.disconnect();
