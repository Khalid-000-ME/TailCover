<p align="center"><img src="public/logo.svg" width="64" alt=""></p>
<h1 align="center">Tailcover</h1>
<h3 align="center">Don't predict the rug. Get paid by it.</h3>
<p align="center">Seven-day cover for long-tail Solana tokens that pays out, step by step, when liquidity collapses.</p>
<p align="center">
  <a href="https://usetailcover.luffyy.tech"><b>Live app</b></a> ·
  <a href="https://youtu.be/TNsj9V3EuXI"><b>Demo video</b></a> ·
  <a href="https://usetailcover.luffyy.tech/pitch"><b>Pitch deck</b></a> ·
  <a href="#verify-it-yourself"><b>Verify it yourself</b></a>
</p>

![Tailcover](docs/img/home.jpg)

## The problem

Small tokens don't die by price. They die when the pools drain.

- **Liquidity goes first.** A pool is pulled or drained, and there is nobody left to sell to. Fau-cat lost 79% of its liquidity in 28 hours.
- **Holders have no hedge.** Options and perps exist for SOL and BTC. The long tail has nothing.
- **Today's tools stop short.** Scanners warn before you buy, stop-losses need a buyer, and insurance claims take weeks of votes.

## What Tailcover does

Pay one fee, get seven days of cover. Your cover is split across five markets, one per step. Every step crossed pays a fifth of it.

| Liquidity falls | 50% | 65% | 80% | 90% | 95% |
|---|---|---|---|---|---|
| Paid on $100 of cover | $20 | $40 | $60 | $80 | $100 |

- **Triggers on liquidity, not price.** The trigger is the sum of every Solana pool the token trades in, read from the CoinGecko onchain API.
- **Pays the moment a step is crossed.** The deepest fall can only grow, so a desk buys a crossed step at $0.99 right away, in one atomic transaction. No waiting for expiry.
- **Priced by open markets.** Each step is a pm-AMM market on Solana. A yes token pays $1 if its step is crossed, so its price is the market's odds. Holders buy yes as cover. Believers sell it and keep the fee.
- **One signature.** Buying cover across all five markets is a single transaction.
- **Settled on data anyone can check.** Every hourly reading is hashed, and the hash is written to a Solana memo before it can count.
- **Any Solana token.** Tokens that are moving are priced live, and any other is one search away.

## Verify it yourself

Everything below is on Solana devnet and can be checked without trusting us.

**1. Recompute every hash.** The readings behind every live market are in [`data/readings`](data/readings). This rehashes each one and checks it against its memo on chain. It needs no keys.

```bash
npm install && npm run verify
```

```
75 readings match their Solana memo, 0 do not, 2 were invalid fetches that never count.
```

**2. Live markets, with their latest hashed reading.** Each token below has five markets open, with hourly readings memoed since 14 December 2026.

| Token | Baseline liquidity | Latest reading | Hash | Memo on Solana | -50% market |
|---|---|---|---|---|---|
| TWO | $535,567.76 | $823,162.43 | `6c421c98…1161d4` | [EcaH6q5r…](https://solscan.io/tx/EcaH6q5rxTs473padMFhUyVKLrKq3uNie9ZWnh7oyemWxFkGJGdmYZTAsc661sKcS4XhdUC7DAaNctB7qsHACHu?cluster=devnet) | [HU3DN5jt…](https://solscan.io/account/HU3DN5jtJ9zA1LQbg1c3H8z2W1BoyzB5NySPR8Eo2G9C?cluster=devnet) |
| BROK | $205,978.81 | $308,472.98 | `1de6e515…3a6315` | [2SEsG9MT…](https://solscan.io/tx/2SEsG9MTnexVewZxa89Uxb2G24sFQqpeuJxm7JHuwFB2ixhnXAcUWx3kk4fUwWe2kM8JMkmKeiPmqjZt8AD9V3MV?cluster=devnet) | [86499dH4…](https://solscan.io/account/86499dH4FCWmCynRo9psNt5opsheFaeXHcMJrdhUM9Kz?cluster=devnet) |
| JOB | $194,658.28 | $185,901.54 | `a22b7bf7…c503bc` | [3jXZ2E6y…](https://solscan.io/tx/3jXZ2E6yvYedmDv6wdv9Btr31TV5WRKTDcokNLaPC4c5nkBtcJrMj7rwWu1rVbxkSHBaVJnL8JkYswv1cHVsj8s5?cluster=devnet) | [42JFSeqq…](https://solscan.io/account/42JFSeqqtx5ihu7hxEqxSaD8Ky5y2o8aNtLiQF6X3wi7?cluster=devnet) |
| LAURA | $109,622.91 | $102,854.17 | `11ba8049…aaa9b` | [4QoiCQQB…](https://solscan.io/tx/4QoiCQQBdyZBq9rxwVNrq5TDS56Aw17LvMBixaTQtLWnDWVUbKVsGbp5vaUpkxTqqjQwsVXYvYJzzgcHqvLaL4VY?cluster=devnet) | [4ZG5W9jg…](https://solscan.io/account/4ZG5W9jgwivafan9DQTStL5vcwG4pHB6TgLoiKjFMUZ5?cluster=devnet) |
| Punch | $43,047.27 | $47,913.55 | `e527dd7d…dfbefd` | [zrahGhME…](https://solscan.io/tx/zrahGhMEZcNjUJhS6MU7s7x5BVnhjSuoJE7gvh3VSetkJdKxpuY5aCkuh7rW1LMkRDwNWcWfvQ4TnfgQayCf4Ka?cluster=devnet) | [CizNNns2…](https://solscan.io/account/CizNNns2z6urcsMxNdgGdJG8mYX4AEftLHeF8YFBdZcp?cluster=devnet) |
| WEIRDCORE | $32,204.55 | $31,786.04 | `64015ab5…20b5198` | [3JCuapCm…](https://solscan.io/tx/3JCuapCm1L6wKG1wvtQTvGcFfscGsYTjKuoXafxFMobVJwHtaifwFvH4a3Uk9ByqsY711CNYfwb6mSweNgnS2EK2?cluster=devnet) | [AMrtibHL…](https://solscan.io/account/AMrtibHLWNHeDyZ2ywoVAakYAwRsmCnFewpYhLtat9ia?cluster=devnet) |
| ORDILINK | $31,488.17 | $31,266.89 | `91eb8dd0…93f34c` | [26UYAYB4…](https://solscan.io/tx/26UYAYB4D5evFAQZboVk7sXiUY5PKJrrkjhe7dSUBD7bNCDRF6usU4DDrkbT3uSpiQ1vnFx7iPCTQeyEz5GaHyWk?cluster=devnet) | [7fNjxiJD…](https://solscan.io/account/7fNjxiJDZkwLaP3efpMb4kFUAFnDw35zwDh9G4ZSRCSP?cluster=devnet) |
| BRUME | $16,069.60 | $14,824.59 | `cc9445b7…82a4d2` | [2DvPR8os…](https://solscan.io/tx/2DvPR8os8MaTJ4JVwqJxis5QDVgHSWrqpqUpar62UK3D6oKWDej2Kdk7zQQ97LUDddF9NkZUQmrrqEEnc89mJHK6?cluster=devnet) | [CasyxaKv…](https://solscan.io/account/CasyxaKvZHUvZXYEaiozR87Nea7wc6HejobgZ1d39U4o?cluster=devnet) |

Each memo reads `tailcover:v1:{epoch}:{time}:{hash}`. The same readings, pool by pool, are on the app at `/readings/{mint}`.

**3. A full cycle, end to end.** One run of `npm run e2e` on 14 December 2026: $100 of cover bought for $27.06, $19.80 collected early, $20.00 claimed at settlement. Its readings are a replay of a real collapse. Every transaction is real.

| Step | Transactions |
|---|---|
| Open five markets | [-50%](https://solscan.io/tx/3wkMsGabJ4w8VMEQiXNd2xGHg1i8e7C2GSn4orMxHm6GboAr4GHTiaYAFWsXsR3hwapDPe7Gy8mfhZqBDheEmANm?cluster=devnet), [-65%](https://solscan.io/tx/UiEKAkYvzXJHHmHzxCjDy6k9eRyhK1kfxscSTnn3TrcrE6MoqgHPqypxAVKaYMSwXuu9ucQbaVznNHYjwzTdX7L?cluster=devnet), [-80%](https://solscan.io/tx/iB2m8b771JVgxFJAcePF48KcsbyHm9NovFtA7UZZRGZua3wP6TesDweMDYaLzjXgFphAJ5AYCrwDSkMg2runBDy?cluster=devnet), [-90%](https://solscan.io/tx/5CAC3byhvdpLwz2TkE2gKox5V2N3mJBox8LAwvcgBSZ4uW38QNQDYC81RnwjCtXtMDC7nkXGjwcQwfYSXmPzu1f1?cluster=devnet), [-95%](https://solscan.io/tx/SLzFFBn4W65GBVpPVJ8LQ354ivAMy68NcNs4RQwNbrwfNfLGM6kqqyi5HZCdkwooqFAG61mf26WZpQgV1eRfUp8?cluster=devnet) |
| Buy cover at each step | [-50%](https://solscan.io/tx/64tLvC4ns1UcaherYw8PWSRZRKZFoAiucNk43XP6gdepSeZ6iEKrUdzWjBcgE1zvS75BvMVvYGLTnUEwxXoNyWYc?cluster=devnet), [-65%](https://solscan.io/tx/2eDXqw5KnUE5rATT62iFNiVE3jX5uMPxBw7EBR4UdP5pfaCKLWkZpoAqpdJegXMEVCmkYRPkMqCzzrT2jhKWMSZU?cluster=devnet), [-80%](https://solscan.io/tx/4JsctHPAzwTmmjVqx6je64UNzucqWiewhJ1nQg1UBkdYbG7TVjDtDVvanMB4G9VU3Tq7nWnWU9enz9boU6xhTGFH?cluster=devnet), [-90%](https://solscan.io/tx/3xxGZw7YKLxDR3EqxyFNjyh9sQRdNqa2X7yihXYcS5jKefy4NHYf5DXrUn3k3v2eCL8x7t2jPsVXYsEgM8FHGNdM?cluster=devnet), [-95%](https://solscan.io/tx/56sXg8L4HndaVJoDR95EkzW7PKc25ihBWRaSguNmh5pjAkd1dvqK5RRAKusPatcfRPD7iveD148b6VcwYUPW1LM5?cluster=devnet) |
| Collect the 50% step early | [$19.80](https://solscan.io/tx/2SfDDU6B84BtndHMukF55YHEbkfzzRF4jinfkwyQKncCmjFdfi2Uz8W6FmH1CHxJcSKxedfoSLdPYymDW81abqWJ?cluster=devnet) |
| Resolve | [-50%](https://solscan.io/tx/3gCHXcyYfSH76peWzvUy5KuLAFyeWczcnDgT7euScQFzt7RN8JsSdiKUyL6vwpf8W3eifvDYsFM36yxTLbofPbHC?cluster=devnet), [-65%](https://solscan.io/tx/596LUSqNzT7i2bigPivciF9aenJdXFc6dJJvykunv31VPGCRQsaFkLnQtz79vMikeaUvRcxmV75GQoiJ2Z7GtnVv?cluster=devnet), [-80%](https://solscan.io/tx/29kkKRErDShieDk7RvWY24tsokWH5USR9RzhWh3eYJ5kd3Rdehy2FoiTyGvRu93F5HnbDo7drA4Uv8KVTcbMVQhN?cluster=devnet), [-90%](https://solscan.io/tx/PBweVor6ifu5UTN7oYqtK3SFmmwTPFEkdLBdBNF53Ht2dbRAcsBUkKwd9end8hp6ruPnjXsd3WLmExMmUKTLSby?cluster=devnet), [-95%](https://solscan.io/tx/Xkun5Nau7zusgCP7gis2paWrWRQhqEtkU3qLxixbRErB4iiByF2tD1du8t1dteTtHmmN5jTsETMGrxEfmJp3WTj?cluster=devnet) |
| Claim the 65% step | [$20.00](https://solscan.io/tx/5iE7TSTEUTeyCga3xquiAwQcGJpMNDYg6WqS1jRyXuu9CjY5Fu13Ycx6TEJfmkSDmtbudFwNjQtngXc18K31SKQd?cluster=devnet) |

| | |
|---|---|
| pm-AMM program | [`GV1FMGHR…TwN16y`](https://solscan.io/account/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) |
| Test USDC | [`DqJU2oej…8r7h`](https://solscan.io/token/DqJU2oejziSoQYmdLAPpi29ohHJhFdVEMVPQuKrn8r7h?cluster=devnet) |
| Quote accuracy | Ten simulated swaps on five live markets matched the deployed program to within 0.000003 tokens |

## Architecture

```mermaid
flowchart LR
  CG[(CoinGecko<br/>onchain API)]
  subgraph Server
    K[Keeper<br/>hourly readings, pricing,<br/>settlement]
    W[Next.js app<br/>live prices, quotes]
    D[Desk<br/>early payouts]
    DATA[(Readings<br/>and epochs)]
  end
  subgraph Solana devnet
    AMM[pm-AMM<br/>5 markets per token]
    MEMO[Memo program<br/>reading hashes]
    USDC[SPL USDC]
  end
  U((Holder<br/>wallet))
  CG -->|pools, OHLCV, trades| K
  CG -->|batched prices| W
  K --> DATA
  K -->|open, resolve| AMM
  K -->|hash of every reading| MEMO
  W --> DATA
  U -->|buy cover, one signature| AMM
  U -->|sign the desk's offer| D
  D -->|yes to desk, USDC to holder| USDC
```

## How a payout happens

```mermaid
sequenceDiagram
  participant G as CoinGecko
  participant K as Keeper
  participant S as Solana
  participant U as Holder
  participant D as Desk
  K->>G: every pool of the token
  Note over K: baseline L0 = sum of reserves
  K->>S: open 5 pm-AMM markets (50 to 95%)
  U->>S: buy yes in all five, one transaction
  loop every hour
    K->>G: every pool again
    K->>S: memo with the reading's hash
  end
  Note over K: liquidity down 50%, step crossed
  D->>U: offer $0.99 per yes token
  U->>D: sign the offer
  D->>S: yes to desk, USDC to holder, atomically
  K->>S: at expiry, publish result and resolve all 5
  U->>S: claim $1 per winning yes token
```

1. **Baseline.** When an epoch opens, the keeper sums the dollar reserve of every Solana pool holding the token. That is `L0`.
2. **Markets.** Five markets ask whether the deepest fall will reach 50, 65, 80, 90 or 95%. A model sets their opening prices from seven CoinGecko features, then traders move them.
3. **Readings.** Every hour the sum is taken again, hashed in a canonical form and memoed on Solana. A reading with a missing page is invalid and never counts.
4. **Early payout.** A crossed step can't be uncrossed, so the desk buys it at $0.99. The server signs only a message that is byte for byte the one it offered.
5. **Settlement.** At expiry the result is published, and six hours later the markets resolve.

The formulas are on `/how-it-works` and in [lib/pricing-core.cjs](lib/pricing-core.cjs). The hash format is in [lib/canonical.cjs](lib/canonical.cjs).

## The app

![Markets: platform figures and live step prices for every open token](docs/img/markets.jpg)

- **Moving now.** Trending, top-volume and new Solana tokens, refreshed every six hours and priced with the same model that opens markets. Any other token is one search away, by name, symbol, address or link.
- **Live prices.** One batched CoinGecko call covers up to 100 tokens every few seconds: price, 24h change, volume and market cap.
- **Token pages.** A live quote, a 1d, 7d or 30d chart with volume, every pool and its share, and a live trades feed.
- **My cover.** How each position is doing, and the cheapest open markets.
- **Watch a collapse pay out.** `/demo` replays a real collapse against live devnet markets: open, buy, play the fall and collect at each step.

![A token's price, live chart and cover quote](docs/img/token.jpg)

![My cover: how it goes and the cheapest open markets](docs/img/cover.jpg)

## Where today's tools fall short

| Tool | What it does | Where it falls short |
|---|---|---|
| Rug and token scanners | Flag risky contracts before you buy | Stop at the buy. Nothing pays once you hold and the pool goes |
| Price alerts and stop-losses | Sell when the price drops | Fire on price, but with no liquidity left there is nobody to sell to |
| Liquidity locks | Lock one pool for a while | Cover one pool only. Other pools, dumps and unlocks are untouched |
| Options and perps | Hedge price moves | Listed for SOL, BTC and majors, never the long tail |
| DeFi insurance | Covers hacks of named protocols | Claims go to votes and take weeks. Liquidity collapse isn't covered |

## How the CoinGecko API is used

All calls are made by the server or the keeper, through [lib/sources/coingecko.cjs](lib/sources/coingecko.cjs). The key never reaches the browser.

| Endpoint | What it drives |
|---|---|
| `/onchain/networks/solana/tokens/{mint}/pools` | The liquidity reading: up to 10 pages of pools. Decides baselines, crossings and settlement |
| `/onchain/networks/solana/tokens/{mint}` | Name, symbol, image and price |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{hour,minute}` | Volatility for pricing, charts and replay curves |
| `/onchain/networks/solana/pools/{pool}/trades` | Net selling for pricing, and the trades feed |
| `/onchain/networks/solana/trending_pools`, `/new_pools`, `/pools` | Finding the tokens that are moving |
| `/onchain/simple/networks/solana/token_price/{addresses}` | Live prices, 100 tokens per call |
| `/onchain/search/pools` | Search for any token |

To take a reading yourself: `npm run reading -- <mint>`.

## How Solana is used

- **pm-AMM** holds five markets per token epoch, collateralized in SPL USDC. The program is used as deployed.
- **One transaction** buys yes in all five markets.
- **Memos** carry each reading's hash, and one for each settlement.
- **Atomic early payouts:** the holder's yes tokens and the desk's USDC move in one transaction or not at all.

## Run it

Needs Node 20 or later.

```bash
npm install
cp .env.example .env.local
npm run dev
```

That is enough to price tokens. To open markets:

1. Put a devnet wallet's secret key in `KEEPER_SECRET_KEY` and fund it from [faucet.solana.com](https://faucet.solana.com). One token epoch costs about 0.14 SOL.
2. Run `npm run setup:collateral` and put the address it prints in `COLLATERAL_MINT`.
3. Set `DEMO_MODE=true` to allow replays, then run `npm run keeper` beside the app.

The app and keeper share files in `data/`, so run them on one machine. See [docs/deploy.md](docs/deploy.md).

| Command | |
|---|---|
| `npm test` | Pricing, readings, settlement and desk checks |
| `npm run verify` | Recompute every reading's hash and check its Solana memo |
| `npm run e2e` | A full epoch on devnet, printing every signature |
| `npm run reading -- <mint>` | Take one live reading |

## License

[MIT](LICENSE). Data by [CoinGecko](https://www.coingecko.com/en/api).
