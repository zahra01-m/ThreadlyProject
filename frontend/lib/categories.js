export const menu = [
  ['New In', ['Just In', 'Latest Arrivals', 'Trending Collection']],
  ['Ready to Wear', ['Ready to Wear', '2-Piece Stitched', '3-Piece Stitched']],
  ['Unstitched', ['Unstitched', '2-Piece Unstitched', '3-Piece Unstitched']],
  ['Shop by Season', ['Shop by Season', 'Summer Collection', 'Winter Collection']],
  ['Shop by Type', ['Shop by Type', 'Casual', 'Smart Casual', 'Formal', 'Party Wear', 'Wedding Collection', 'Fusion']],
  ['Shop by Product', ['Shop by Product', 'Shirts', 'Dupattas', 'Shawls', 'Bottoms', 'Jeans', 'Trousers', 'Capris', 'Frocks', 'Tops', 'Kurtis', 'Matching Separates', 'Hoodies', 'Sweatshirts', 'Sweaters', 'Cardigans']],
  ['Modest Wear', ['Modest Wear', 'Abayas', 'Long Dresses', 'Modest Suits']],
  ['The Edit', ['The Edit', 'Best Sellers', 'Eid Collection', 'Winter Edit', 'Summer Edit', 'Sale']],
];
export const link = (c) => `/?category=${encodeURIComponent(c)}#shop`;
