# Binance Order Executor

A risk-aware execution service that consumes normalized trading signals from NATS and translates them into Binance USD-M futures orders through CCXT.

## Responsibilities

- Subscribes to one or more NATS signal subjects
- Validates and normalizes incoming signal messages
- Splits risk across multiple entry prices
- Sizes positions from free equity, stop distance, leverage, and risk percentage
- Configures symbols before placing orders
- Supports Binance demo trading for safer integration testing
- Sends execution updates through notification adapters

## Architecture

```text
NATS signal
    │
    ▼
Message handler ─▶ Signal service ─▶ Risk/size calculation ─▶ CCXT executor ─▶ Binance USD-M
                                             │
                                             └──────────────▶ notifications
```

The domain layer owns signal and order rules. Infrastructure adapters handle NATS, CCXT, WhatsApp, and notification delivery.

## Tech stack

- TypeScript and Node.js
- NATS
- CCXT
- decimal.js
- Jest
- Docker

## Getting started

### Prerequisites

- Node.js 20 or newer
- A NATS server
- Binance API credentials with the minimum required permissions

### Configure

```bash
cp .env.example .env
```

Start with `BINANCE_TESTNET=true`. Use restricted API keys, disable withdrawals, and apply IP restrictions where possible.

### Run in development

```bash
npm install
npm run dev
```

### Build and run

```bash
npm run build
npm start
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NATS_HOST` | NATS connection URL |
| `SUBJECT` | Signal subscription pattern |
| `BINANCE_API_KEY` | Binance API key |
| `BINANCE_SECRET` | Binance API secret |
| `BINANCE_TESTNET` | Enables CCXT demo trading |
| `DEFAULT_LEVERAGE` | Position leverage used by sizing |
| `DEFAULT_RISK` | Fraction of equity risked per signal |
| `DEFAULT_MARGIN_MODE` | Exchange margin-mode preference |
| `WHATSAPP_API` | Optional notification endpoint |
| `WHATSAPP_API_KEY` | Optional notification credential |

## Quality checks

```bash
npm run check
npx jest
```

Unit coverage currently focuses on deterministic order sizing and signal-to-order behavior.

## Disclaimer

Automated execution can lose funds quickly. Validate signals, exchange precision, minimum order sizes, failure handling, and stop placement in a sandbox before considering live use. This repository is an engineering project, not financial advice.
