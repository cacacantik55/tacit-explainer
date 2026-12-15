# Guess the Winner — You vs ChatEVM vs Issuer

Built for [poidh bounty #1601](https://poidh.xyz/base/bounty/1601) (ChatEVM x poidh).

Play it: https://rawcdn.githack.com/cacacantik55/tacit-explainer/3a4dc199d6575f59311fccc77a1f889e79ebe4a5/guess-the-winner/index.html

A game, not a dashboard: every round is a real, finished poidh bounty with
real claim photos and the winning claim hidden among the others. You guess
who the issuer paid. Then [ChatEVM](https://chatevm.abxfs.app) — a
200,000-parameter chat model living entirely inside Ethereum — duels the
claims head-to-head in a knockout bracket live on L1. Then the real winner
is revealed. Score: You vs ChatEVM vs Issuer, with streaks, difficulty
levels, a daily challenge (same cards for everyone that day), shareable
round links, a downloadable score card, and a custom loader for any
finished bounty.

## How the two projects are integrated

- **poidh**: rounds load live from poidh's public data
  (`poidh.xyz/<chain>/bounty/<id>/data`) across Base and Arbitrum — real
  claims, real winners, nothing mocked or snapshotted. Each claim photo is
  resolved from its metadata JSON (`uri` → `image`, IPFS gateways handled),
  because the claim `uri` is metadata, not an image. After the reveal, the
  winner is also verified directly in the PoidhV3 contract
  (`0x5555Fa783936C260f77385b4E153B9725feF1719` on Base and Arbitrum):
  the app reads `bounties(onChainId)` live and checks the on-chain
  `claimer` against the paid winner, so the ground truth does not rely on
  the /data endpoint alone.
- **ChatEVM**: after you pick, the model runs a knockout bracket. Each duel
  asks the actual model on Ethereum mainnet one short question —
  `"<word from claim A> or <word from claim B>"` — via a free `eth_call` to
  the model oracle `0xC5Cb14579c360E560d68De0fd4A50F265813be07`, the same
  oracle the verified ChatEVM front-door contract
  `0x3165ad535cfde975687fcb1999a7b6f8e9b1c6d0` points to. The model's own
  words decide each duel: whichever claim's word appears in its raw reply
  advances. If it names neither or both, the tiebreak is the parity of
  `sha256(reply)`, disclosed on the duel card. No invented scores, no
  sentiment lexicon.
- **Séance mode** reads `exchange(id)` from the ChatEVM minter contract
  `0x618659C11E334C5C178C3f6d2053DAAdbc7e1F34` (NFT:
  `0x84cfFF976D10ab1AEB73af9Bc41f0F6d0FE2264a`), pulling real mint
  conversations stored on Ethereum forever.

## Verify it yourself

Every duel is deterministic: seed =
`sha256("guess-the-winner-duel:<chain>:<bountyId>:<claimIdA>:<claimIdB>")`,
calldata = 32-byte seed + the duel question. Same seed + same question =
same reply, forever. Every duel in the UI has a "Verify" drawer with the
oracle and front-door addresses, seed, full calldata, the RPC used, and a
Re-run button that repeats the `eth_call` in front of you and shows the
identical answer coming back from L1.

## Run it

Static site, no build step, no backend, no API keys, no wallet:

```
python3 -m http.server
```

Permissionless and maintenance-free: it keeps working as long as Ethereum
public RPCs and poidh public data exist. Multiple RPC fallbacks with
timeouts are built in. Custom OG image references bounty #1601.

## Credits

- [ChatEVM](https://chatevm.abxfs.app) by RyleyOh
- [poidh](https://poidh.xyz) — pics or it didn't happen

MIT licensed.
