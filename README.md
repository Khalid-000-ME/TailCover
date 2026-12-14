<p align="center"><img src="public/logo.svg" width="72" alt=""></p>
<h1 align="center">Tailcover</h1>
<p align="center">Liquidity collapsed. You got paid.</p>

Pay a small fee to cover a long-tail Solana token for seven days. If its liquidity collapses across all its pools, USDC lands in your wallet at each step down. Prices come from open pm-AMM markets, and every payout rests on CoinGecko pool data whose hash is on Solana.

![Tailcover home page](docs/img/home.jpg)

| | |
|---|---|
| Hackathon track | Trading |
| Network | Solana devnet, test USDC |
| Data | [CoinGecko onchain API](https://www.coingecko.com/en/api) |
| Markets | pm-AMM, program [`GV1FMGHR…TwN16y`](https://solscan.io/account/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) |

## Proof on devnet

One full run of `npm run e2e` on 14 December 2026: $100 of cover bought for $27.06, $19.80 collected early, $20.00 claimed at settlement. Its readings are a labelled demo replay; the transactions are real.

| Step | Transactions |
|---|---|
| Open five markets | [-50%](https://solscan.io/tx/3wkMsGabJ4w8VMEQiXNd2xGHg1i8e7C2GSn4orMxHm6GboAr4GHTiaYAFWsXsR3hwapDPe7Gy8mfhZqBDheEmANm?cluster=devnet), [-65%](https://solscan.io/tx/UiEKAkYvzXJHHmHzxCjDy6k9eRyhK1kfxscSTnn3TrcrE6MoqgHPqypxAVKaYMSwXuu9ucQbaVznNHYjwzTdX7L?cluster=devnet), [-80%](https://solscan.io/tx/iB2m8b771JVgxFJAcePF48KcsbyHm9NovFtA7UZZRGZua3wP6TesDweMDYaLzjXgFphAJ5AYCrwDSkMg2runBDy?cluster=devnet), [-90%](https://solscan.io/tx/5CAC3byhvdpLwz2TkE2gKox5V2N3mJBox8LAwvcgBSZ4uW38QNQDYC81RnwjCtXtMDC7nkXGjwcQwfYSXmPzu1f1?cluster=devnet), [-95%](https://solscan.io/tx/SLzFFBn4W65GBVpPVJ8LQ354ivAMy68NcNs4RQwNbrwfNfLGM6kqqyi5HZCdkwooqFAG61mf26WZpQgV1eRfUp8?cluster=devnet) |
| Buy cover at each step | [-50%](https://solscan.io/tx/64tLvC4ns1UcaherYw8PWSRZRKZFoAiucNk43XP6gdepSeZ6iEKrUdzWjBcgE1zvS75BvMVvYGLTnUEwxXoNyWYc?cluster=devnet), [-65%](https://solscan.io/tx/2eDXqw5KnUE5rATT62iFNiVE3jX5uMPxBw7EBR4UdP5pfaCKLWkZpoAqpdJegXMEVCmkYRPkMqCzzrT2jhKWMSZU?cluster=devnet), [-80%](https://solscan.io/tx/4JsctHPAzwTmmjVqx6je64UNzucqWiewhJ1nQg1UBkdYbG7TVjDtDVvanMB4G9VU3Tq7nWnWU9enz9boU6xhTGFH?cluster=devnet), [-90%](https://solscan.io/tx/3xxGZw7YKLxDR3EqxyFNjyh9sQRdNqa2X7yihXYcS5jKefy4NHYf5DXrUn3k3v2eCL8x7t2jPsVXYsEgM8FHGNdM?cluster=devnet), [-95%](https://solscan.io/tx/56sXg8L4HndaVJoDR95EkzW7PKc25ihBWRaSguNmh5pjAkd1dvqK5RRAKusPatcfRPD7iveD148b6VcwYUPW1LM5?cluster=devnet) |
| Collect 50% early, in one transaction | [$19.80](https://solscan.io/tx/2SfDDU6B84BtndHMukF55YHEbkfzzRF4jinfkwyQKncCmjFdfi2Uz8W6FmH1CHxJcSKxedfoSLdPYymDW81abqWJ?cluster=devnet) |
| Resolve | [-50%](https://solscan.io/tx/3gCHXcyYfSH76peWzvUy5KuLAFyeWczcnDgT7euScQFzt7RN8JsSdiKUyL6vwpf8W3eifvDYsFM36yxTLbofPbHC?cluster=devnet), [-65%](https://solscan.io/tx/596LUSqNzT7i2bigPivciF9aenJdXFc6dJJvykunv31VPGCRQsaFkLnQtz79vMikeaUvRcxmV75GQoiJ2Z7GtnVv?cluster=devnet), [-80%](https://solscan.io/tx/29kkKRErDShieDk7RvWY24tsokWH5USR9RzhWh3eYJ5kd3Rdehy2FoiTyGvRu93F5HnbDo7drA4Uv8KVTcbMVQhN?cluster=devnet), [-90%](https://solscan.io/tx/PBweVor6ifu5UTN7oYqtK3SFmmwTPFEkdLBdBNF53Ht2dbRAcsBUkKwd9end8hp6ruPnjXsd3WLmExMmUKTLSby?cluster=devnet), [-95%](https://solscan.io/tx/Xkun5Nau7zusgCP7gis2paWrWRQhqEtkU3qLxixbRErB4iiByF2tD1du8t1dteTtHmmN5jTsETMGrxEfmJp3WTj?cluster=devnet) |
| Claim the 65% step | [$20.00](https://solscan.io/tx/5iE7TSTEUTeyCga3xquiAwQcGJpMNDYg6WqS1jRyXuu9CjY5Fu13Ycx6TEJfmkSDmtbudFwNjQtngXc18K31SKQd?cluster=devnet) |

Test USDC is [`DqJU2oej…8r7h`](https://solscan.io/token/DqJU2oejziSoQYmdLAPpi29ohHJhFdVEMVPQuKrn8r7h?cluster=devnet).

## What it does

Small tokens rarely die by price alone. The pool is pulled or drained, and there is nobody left to sell to. Tailcover covers that.

| Liquidity falls | Paid in total on $2,000 of cover |
|---|---|
| 50% | $400 |
| 65% | $800 |
| 80% | $1,200 |
| 90% | $1,600 |
| 95% | $2,000 |

You don't wait for expiry. When a reading crosses a step, a desk buys that part of your cover for $0.99 on the dollar, in one transaction. If you think a token is solid, you can take the other side and earn the fee when nothing happens.

![A token's price and cover quote](docs/img/token.jpg)

![Live markets for eight tokens](docs/img/markets.jpg)

## How it works

![Architecture](docs/architecture.svg)

```mermaid
sequenceDiagram
  participant K as Keeper
  participant G as CoinGecko
  participant S as Solana
  participant D as Desk
  participant U as Holder
  K->>G: every pool of the token
  K->>S: open 5 pm-AMM markets
  U->>S: buy YES in each
  loop every hour
    K->>G: every pool again
    K->>S: memo with the reading's hash
  end
  Note over K: liquidity down 50%
  U->>D: signs the desk's offer
  D->>S: YES to desk, USDC to holder
  K->>S: after expiry, resolve all 5
  U->>S: claim 1 USDC per winning YES
```

1. **Baseline.** When an epoch opens, the keeper sums the dollar reserve of every Solana pool holding the token. That is `L0`.
2. **Markets.** Five markets ask whether the deepest fall will reach 50, 65, 80, 90 or 95%. A model sets their opening prices and traders move them.
3. **Readings.** Every hour the sum is taken again, hashed, and the hash is written to a Solana memo.
4. **Early payout.** A crossed step can't be uncrossed, so the desk buys it at $0.99.
5. **Settlement.** At expiry the result is published. Six hours later the markets resolve.

The formulas are on the app's `/how-it-works` page and in [lib/pricing-core.cjs](lib/pricing-core.cjs).

## How CoinGecko API is used

All calls are made by the server or the keeper, through [lib/sources/coingecko.cjs](lib/sources/coingecko.cjs). The key never reaches the browser.

| Endpoint (under `/onchain/networks/solana`) | What it drives |
|---|---|
| `/tokens/{mint}/pools` | The liquidity reading: up to 10 pages of 20 pools. Decides baselines, crossings and settlement |
| `/tokens/{mint}` | Name, symbol, image and price |
| `/pools/{pool}/ohlcv/hour` | Hourly volatility, for the price |
| `/pools/{pool}/ohlcv/minute` | Price history behind the reconstructed demo |
| `/pools/{pool}/trades` | Net selling, for the price |
| `/trending_pools`, `/new_pools` | Finding tokens to cover, and to record |

A reading with a missing page is marked invalid and never counts. A sudden drop to zero counts only if CoinGecko's token endpoint agrees. To check one:

```bash
npm run reading -- <mint>
```

## How Solana is used

- **pm-AMM** holds the five markets per token epoch. The program is used as deployed, with no changes.
- **Test USDC** is the collateral, created by `npm run setup:collateral`.
- **Early payouts** are atomic: the holder's YES and the desk's USDC move in one transaction. The server accepts a signed offer only if its message is byte for byte the one it made.
- **Memos** carry each reading's hash as `tailcover:v1:{epoch}:{time}:{hash}`, and one for each settlement.

Quotes were checked against the deployed program by simulating ten swaps on five live devnet markets. All matched to within 0.000003 tokens.

## Setup

Needs Node 20 or later.

```bash
npm install
cp .env.example .env.local
npm run dev
```

That is enough to price tokens. `COINGECKO_API_KEY` is optional; without it, calls go to CoinGecko's public API at a lower rate limit. To open markets:

1. Create a devnet wallet and put its secret key in `KEEPER_SECRET_KEY`.
2. Send it devnet SOL from [faucet.solana.com](https://faucet.solana.com). One token epoch costs about 0.14 SOL.
3. Run `npm run setup:collateral` and put the address it prints in `COLLATERAL_MINT`.
4. Set `DEMO_MODE=true` to allow replays.
5. Run `npm run keeper` beside the app.

The app and keeper share files in `data/`, so run them on one machine. See [docs/deploy.md](docs/deploy.md) for a server. Startup fails on any cluster but devnet.

| Command | |
|---|---|
| `npm test` | Pricing, readings, settlement and desk checks |
| `npm run e2e` | Full demo epoch on devnet, printing every signature |
| `npm run curate` | Pick new tokens to cover |
| `npm run record` | Record fresh tokens until one collapses |

## Demo

![Demo replay](docs/img/demo.jpg)

Tokens don't collapse on cue, so `/demo` replays one against real devnet markets. The two replays included are reconstructed from CoinGecko price history and labelled that way in the app. While nobody adds or removes liquidity, a constant-product pool's dollar reserve moves with the square root of price, so the curve is rebuilt back from today's reserve. Features such as volatility are fixed values in a replay.

## Risks

- **One keeper.** One operator takes the readings. Hashes are public and settlement waits six hours. Several independent readers come next.
- **A developer could buy cover, then pull the pool.** Total payout is capped at 5% of baseline liquidity, and buying raises the price.
- **Liquidity can move.** A move between pools CoinGecko lists isn't a collapse. A move to one it doesn't list would look like one.
- **Pools can be padded.** Reserves are counted as CoinGecko reports them, so a pool holding a mispriced token can inflate the total. Readings stop at 200 pools, so `npm run curate` picks tokens with far fewer.
- **Any cause counts.** Heavy selling drains a pool too. This covers liquidity, not a developer's behaviour.
- **The model's weights are set by hand**, not fitted to past collapses.
- **If CoinGecko is down**, readings are retried. If over half are missing, steps that weren't crossed are refunded.
- **Devnet only and unaudited.** Not insurance, not financial advice.

## License

[MIT](LICENSE). Data by [CoinGecko](https://www.coingecko.com/en/api).
