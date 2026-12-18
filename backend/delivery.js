// SAMPLE rates. Replace them with the real rates of your courier (TCS, Leopards, PostEx...).
export const FREE_FROM = 5000; // free delivery when goods total is PKR 5,000 or more
const A = { fee: 250, days: '2-4 days' };
const B = { fee: 350, days: '3-5 days' };
const C = { fee: 450, days: '4-7 days' };
const zone = (z, names) => names.split(',').map((name) => ({ name, ...z }));
export const CITIES = [
  ...zone(A, 'Karachi,Lahore,Islamabad,Rawalpindi,Faisalabad,Multan'),
  ...zone(B, 'Ahmadpur East,Bahawalpur,Vehari,Rahim Yar Khan,Sahiwal,Okara,Sargodha,Gujranwala,Sialkot,Gujrat,Jhang,Peshawar,Mardan,Abbottabad,Quetta,Hyderabad,Sukkur,Larkana'),
  { name: 'Other city', ...C },
];
export const shipping = (city) => CITIES.find((c) => c.name === city);
