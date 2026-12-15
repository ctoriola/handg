/* Hare & Grouse: auction sales come from the backend (Admin > Auctions); see auction.js.
   The sample sales that were here are now in the backend's database (hg:seed-website-auctions). */
window.HG = window.HG || {};
HG.sales = HG.sales || [];
HG.sale = HG.sale || ((id) => HG.sales.find((s) => s.id === id));
