# Hare & Grouse

Website for Hare & Grouse, an art gallery in Abuja, Nigeria ([@hareandgrouse](https://www.instagram.com/hareandgrouse/)). Its tagline: "Creating pantomaths through arts." It has four main sections: **Art**, **Vintage**, **Watches** and **Auction**. It is a plain HTML, CSS and JavaScript site with no build step.

Brand colours: deep green `#031706`, gold `#CD9A49` and white `#FFFFFF`. They are defined as tokens at the top of `assets/css/styles.css`.

## Pages
| Page | Purpose |
|---|---|
| `index.html` | Homepage with a hero carousel, the four sections, a live auction band, new works, artists, Vintage, Watches & Jewelry, Consign and Advisory banners, The Journal and a Visit the Gallery section |
| `shop.html` | Art, Vintage and Watches listings with filters (category, price, style, artist, sale, new) and sorting. Uses `?cat=art`, `?q=`, `?style=` and similar parameters |
| `product.html?id=` | A single work, with a gallery and zoom, Add to Bag, favourites, Enquire or Make an Offer, and similar works |
| `auctions.html` | The Saleroom, with tabs for Live & Upcoming, Past Results and My Bids & Watchlist, plus How to Bid |
| `sale.html?id=` | A sale's lots, with search, filters (open, my bids, watching), sorting and live countdowns |
| `lot.html?sale=&lot=` | Lot detail with the bidding panel, bid history, condition, provenance and next/previous lot links |

## Currency
- Prices are stored in US dollars. The site opens in naira (NGN) by default; visitors can switch to USD, GBP or EUR using the selector in the top bar, and their choice is remembered.
- Conversions use live daily market rates from ExchangeRate-API (`open.er-api.com`). A second free source, fawazahmed0's currency-api on jsDelivr, is used if the first is unavailable. Rates are cached in the browser for 1 hour.
- If neither source can be reached, the site uses the last rate it fetched, or a built-in fallback. The footer then says it couldn't refresh.
- The footer always shows the rate in use, its source and when it was last updated.
- Auctions are conducted in US dollars. Every bid, estimate, history entry and invoice amount is shown in the chosen currency, with the US-dollar figure alongside. Bidders can type a bid in naira and it is converted to US dollars at today's rate.
- Rate settings are in the `currency` block at the top of `assets/js/app.js`.

## How the auction works
- **Registration:** a bidder registers once and gets a paddle number that covers every sale.
- **Maximum (proxy) bidding:** the bidder enters the most they will pay. The system bids for them one increment at a time, only when someone bids against them.
- **Tie rule:** when two maximum bids are equal, the earlier bid wins.
- **Bid increments** rise with the price: $50 under $1k, $100 under $2k, $250 under $5k, $500 under $10k, $1,000 under $20k, $2,500 under $50k, $5,000 under $100k, then $10,000.
- **Confidential reserves:** the price jumps to the reserve once a maximum bid covers it. The lot shows "Reserve met" or "Reserve not met".
- **Staggered closing with soft close:** lots close 2 minutes apart. A bid in the final 2 minutes extends that lot by 2 minutes.
- **Buyer's premium:** 25%, shown on every bid confirmation and on the winning invoice.
- **Notifications:** on-page alerts when the bidder is outbid, when their maximum bid responds, or when a lot is extended.

### Demo mode vs production
`assets/js/auction.js` runs the auction in the browser so the site works with no server. A simulated room of other bidders places bids while a page is open. The demo timeline restarts 8 hours after a visitor's first visit. Sale and lot data are in `assets/js/auction-data.js`.

For real sales, use **Supabase**. `docs/auction-supabase.sql` creates the tables, security rules, a server-side `place_bid()` function with the same rules, `close_lots()` to settle lots and create invoices, and real-time updates. It was tested on Postgres 16. Paste it into the Supabase SQL Editor and run it. Then:
1. Enable `pg_cron` and schedule `close_lots()` every minute. The line to do this is at the bottom of the SQL file.
2. In the site, replace `HG.auction.placeBid` with `supabase.rpc('place_bid', { p_lot, p_max })`, and subscribe to the `lots` and `bids` tables for live updates.
3. Connect an n8n or Make webhook to new `invoices` rows to email winners and send a Paystack or Stripe payment link.

## Content
**From the gallery's Instagram:**
- Location: Abuja, FCT.
- Mottos.
- The gallery family: Chidi Okoro, Jacqueline Suowari, @obinwaegbe, and Lead Curator Emmy Egwemi.
- Chidi Okoro's *The Broken Rose* (mixed-media relief, 120 × 90 cm, price on request), with its description.
- The ArtStier roundtable news item.

**Still sample content, to replace before launch:**
- `assets/js/data.js`: every other work for sale. Works by Adaeze Okafor, Tunde Bakare, Maren Lindqvist and Kojo Osei are invented samples.
- Watches and vintage items.
- Journal article text.
- `assets/js/auction-data.js`: auction sales and lots (samples).
- The Visit section in `index.html` needs the gallery's full street address and opening hours.
- hareandgrouse.com is live on Vercel. Public visitors are sent to `welcome.html` until launch (see "Launch holding page" below).
- `assets/photos/`: stock photos from Unsplash. Replace them with photographs of the real works.

## Run locally
```
python3 -m http.server 8000
```
Then open http://localhost:8000.

## Launch holding page
Until the full site is ready, `vercel.json` sends every public visitor to `/welcome.html`. That address serves the normal homepage (`index.html`, through a Vercel rewrite), so the landing page always matches the homepage.

On `/welcome.html`, `assets/js/app.js` switches on landing mode (`HG.landing`), and every link stays on the page:
- Art, Vintage, Watches and Auction links (menu, pillars, footer, hero buttons) scroll to their section.
- Works and auction lots open in a quick view with an Instagram enquiry button.
- Search results open in the quick view, and pressing Enter scrolls to New to the Gallery.

Pages under `assets/`, `preview.html` and `robots.txt` are still served.

- **See the full site (developers):** open `/preview.html?key=<key>` once in each browser. The key is the `value` in `vercel.json`. It sets a cookie for one year.
- **Turn preview off:** open `/preview.html?off`.
- **Launch:** delete `vercel.json` and push. Everyone then sees the full site.
- The key is visible to anyone who reads this repository, so it hides the demo rather than locking it.

## Making changes safely
hareandgrouse.com is live, so changes are reviewed before they reach it.

| Branch | Deploys to | Purpose |
|---|---|---|
| `main` | hareandgrouse.com (Vercel production) | What visitors see |
| any other branch | its own Vercel preview link | Work in progress, for review |

1. Work happens on a separate branch, never directly on `main`.
2. Each push gets a private Vercel preview link. It is posted on the commit and on the pull request.
3. A pull request into `main` shows exactly what changed, file by file, with the preview link.
4. Merging the pull request publishes it to hareandgrouse.com. To undo, use Vercel's Instant Rollback, or revert the pull request on GitHub.

Preview links use the same welcome-page redirect, so open `/preview.html?key=<key>` once on a preview link to see the full site there.
