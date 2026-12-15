# Guess the Winner — You vs ChatEVM vs Issuer

Built for [poidh bounty #1601](https://poidh.xyz/base/bounty/1601) (ChatEVM x poidh).

A game, not a dashboard: every round is a real, finished poidh bounty with the
winning claim hidden among the others. You guess who the issuer paid. Then
[ChatEVM](https://chatevm.abxfs.app) — a 200,000-parameter chat model living
entirely inside Ethereum — makes its own pick live on L1. Then the real winner
is revealed. Score: You vs ChatEVM vs Issuer.

## How the two projects are integrated

- **poidh**: rounds load live from poidh's public data
  (`poidh.xyz/<chain>/bounty/<id>/data`) across Base and Arbitrum — real
  claims, real images, real winners. Any finished bounty can also be loaded
  by chain + id. Nothing is mocked or snapshotted.
- **ChatEVM**: for every card the app calls the actual model on Ethereum
  mainnet via a free `eth_call` to the oracle contract
  `0xC5Cb14579c360E560d68De0fd4A50F265813be07`. Calldata is a 32-byte seed
  plus the fixed question "who wins this bounty". The seed is
  `sha256("guess-the-winner:<chain>:<bountyId>:<claimId>:<title>")`, so each
  claim gets its own deterministic verdict. ChatEVM's pick is the claim whose
  raw reply hashes highest — a transparent, reproducible oracle draw from the
  model's own words. No invented scores, no sentiment lexicon: raw replies are
  shown exactly as the chain returns them.
- **Séance mode** reads `exchange(id)` from the ChatEVM minter contract
  `0x618659C11E334C5C178C3f6d2053DAAdbc7e1F34` (NFT: `0x84cfFF976D10ab1AEB73af9Bc41f0F6d0FE2264a`), pulling real mint
  conversations stored on Ethereum forever.

## Verify it yourself

Same seed + same question = same reply, forever. Every verdict in the UI has
a "Verify" drawer with the oracle address, seed, full calldata, the RPC used,
and a Re-run button that repeats the `eth_call` in front of you and shows the
identical answer coming back from L1.

## Run it

Static site, no build step, no backend, no API keys, no wallet:

```
python3 -m http.server
```

Permissionless and maintenance-free: it keeps working as long as Ethereum
public RPCs and poidh public data exist. Multiple RPC fallbacks are built in.

## Credits

- [ChatEVM](https://chatevm.abxfs.app) by RyleyOh
- [poidh](https://poidh.xyz) — pics or it didn't happen

MIT licensed.
