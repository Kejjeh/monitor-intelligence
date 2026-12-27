# Panel Atlas

[Explore the US monitor catalog](https://kejjeh.github.io/monitor-intelligence/) · [Refresh runs](https://github.com/Kejjeh/monitor-intelligence/actions)

A noncommercial research index. No checkout, affiliate links, accounts or analytics. The catalog counts records, including overlapping regulatory and commercial model names. It is a sample of the market. Source restrictions and incomplete coverage matter.

## Data and matching

- models.tsv contains curated records, with optional Amazon US ASIN, featured USD offer, observation day in December 2026, displayed stars, sample size and rounded 5-to-1 percentages. Underscores encode spaces. A dash means unavailable. Screen sizes and Hz are nominal. Check the precise regional part number, ports and manual before purchase.
- evidence.json contains hand-selected test, video, and product links, research notes, written review counts in descending order and dated secondary store observations. The separate 34-inch Amazon written cohorts used variant filters where available. The all-rating listing may pool variants. Historical prices refer to new listings, pre-tax and excluding any member costs. Store and seller availability may change.
- feeds.json records the latest public data and previous daily prices. The scheduled workflow runs at 11:21 UTC, once daily. The first successful observation on a new UTC date advances the price series. Same-day reruns replace that day's value. Git history preserves revisions. There is no interpolation. A failed import retains the previous data and marks it unavailable. Previously observed ratings remain dated evidence. The site excludes these offers and stale quotes from current sorting.
- [ENERGY STAR](https://data.energystar.gov/Active-Specifications/ENERGY-STAR-Certified-Displays/qbg3-d468) supplies US certified monitor records. Search by reported model number, alias, UPC or ID. Duplicate UPCs are flagged within this collection. No automatic joins to commercial listings. Signage and incomplete records are excluded.
- Monitor data by [monitorpicks.com](https://www.monitorpicks.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), when available. Selected specifications are normalized. This feed is optional and may reject automated access.
- INNOCN, KTC US and Pixio public US product listings use exact curated SKUs and a USD storefront check. CDW compares manufacturer part number, retailer SKU and posted price fields. Dell product pages must match the model and Dell item code. Public availability is a snapshot. A failed feed, unexpected markup, geo-specific availability or missing item may reduce coverage. Keepa is linked by ASIN. Amazon, Sam’s Club and Best Buy observations are manual. No paid APIs or private account data.
- Store-specific shrinkage uses 4.3 stars with adjustable strength 0, 50 or 100. A descriptive cross-store index weights each adjusted mean by square root of the smaller of sample size and 400. This is a heuristic. Evidence may be correlated or syndicated. The separate one-sided Wilson lower bound uses z = 1.64485 for four and five stars. Rounded shares yield approximate results. The first eligible distribution is used for the table. All distributions remain accessible in model details. No imputation from mean stars.
- Pareto comparison favors lower price and a higher chosen metric. It omits missing values. A point may be efficient even when it is unsuitable for a specific use case.

## Run locally

Python 3.11+ and Node.js. No dependencies to install. From the repository root, run the following checks. Use python3 in place of python on Linux.

```
python -B refresh.py
python -B -m unittest -v
node test_metrics.js
node --check site/app.js
python -B -m http.server 8080 --bind 127.0.0.1 --directory site
```

Use `python -B refresh.py --refresh` for an explicit network refresh. Review the changes and feed status before committing. Only site/ is deployed. GitHub Pages uses the GitHub Actions source. Scheduled jobs may run late or be paused by GitHub. See the job log and source timestamps for freshness.

## Research lab

Use the Research lab tab to screen one display, compare a pair overhead, check explicitly entered arm weight limits, review exact-model measurements and inspect price changes. Planner inputs live only in tab memory and reset on reload. Model choices and comparison links appear in the URL. The included controls describe a hypothetical desk. Do not interpret the rendering as an engineered fit or mount approval.

research.json holds hand-checked commercial codes, dated Keepa US new Buy Box benchmarks, complaint categories, port limits and numeric results with links to the original lab protocols. Regulatory aliases are candidates only. Dates on the historical means and lows refer to when they were observed. Review allegations were manually grouped from earlier US Amazon research. Model coverage is incomplete.

The price history tab uses observed-day medians per store. Missing days break streaks. The daily detector compares adjacent UTC days for the same model set using the lowest observed price on each day. It marks price drops entering the price versus pixel-density frontier. Cross-store changes may reflect a different merchant. A separate rule looks for a discount of at least 10% against the 90-day observed median once seven days exist. This is an on-site feed without push delivery.

Additional checks

```
node test_research.js
node --check site/lab.js
```
## US market watch

[Browse the latest scan](https://kejjeh.github.io/monitor-intelligence/?view=market). Daily GitHub Actions reads public US Dell and Staples category pages plus selected USD brand catalogs. The seller's availability flag is a screening signal. Price observations are before tax and location-specific availability checks. Data is for research, with original store links. No accounts, cookies from shoppers, API keys or paid services are used.

The primary key is store and SKU. The secondary count uses brand and reported model code, including vendor-specific SKUs. Only an explicit Dell prefix is removed. Different finishes can count separately. The explorer receives a match only for a single matching Dell or Staples brand and code with supporting title text. Reports with a different suffix are not merged. Rate changes and price history are recorded once per successful UTC day. A partial scan marks absent SKUs unchecked. Missing listings are not evidence of discontinuation.

RTINGS, Tom’s Hardware, PRAD and PC Gamer links come from public sitemaps. Monthly indexes are backfilled over 36 months for Tom’s Hardware and PC Gamer and updated from two recent months. The other two use full sitemap scans. Title and URL matching is approximate. Search results are discovery leads. Lab results still require editorial verification. Reddit entries are hand-curated discussion links. No scraped comment archive or consumer identity data is published.

Amazon, Best Buy, Micro Center and Newegg do not have approved public daily feeds connected. Historical observations are not automatically renewed. Review [Best Buy terms](https://developer.bestbuy.com/legal) before integrating, including the temporary caching restriction.

Run the public acquisition and local checks in order.

```
python -B acquire.py
python -B publications.py
python -B refresh.py --refresh
python -B -m unittest -v
node test_metrics.js
node test_research.js
node --check site/market.js
```
