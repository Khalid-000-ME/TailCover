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

The app and keeper share files in `data/`, so run them on one machine. Startup fails on any cluster but devnet.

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
