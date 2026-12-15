# Guess the Winner — You vs ChatEVM vs Issuer

Built for [poidh bounty #1601](https://poidh.xyz/base/bounty/1601) (ChatEVM x poidh).

Play it: https://guess-the-winner-red.vercel.app/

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
- **Challenge a friend**: every match has a seed. The challenge link replays the same bounties in the same order, the same cards in the same positions, and the same deterministic ChatEVM duels, with your score as the target to beat. No account, no backend: the whole match travels in the link.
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

## Proof drawer + Rematch Forge

Every duel has a proof drawer: prompt budget, seed, calldata, copyable
`cast call` and JSON-RPC curl commands, and an L1 re-run button. Anyone can
replay a duel without this page. After a reveal, Rematch Forge drafts the
next real poidh bounty from the match itself (ChatEVM's champion word becomes
the theme) with a copyable draft and a link to poidh's create page. The page
never sends a transaction; funding a forged bounty is entirely the player's
choice. Play a finished bounty, challenge a friend to the same seeded match,
forge the next one.

## Bonus modes (best rival structures, original code)

Inspired by the strongest ideas across the #1601 field, implemented from
scratch in this codebase (no rival text/code/images copied):

- **Sealed block receipts**: every duel `eth_call` is pinned to an exact L1
  block; the proof drawer shows block + `sha256(seed|prompt|reply|block)`
  receipt + copyable cast/curl/receipt JSON anyone can recompute.
- **AGREE/DISAGREE stamp + lifetime accuracy** kept locally across matches.
- **Ask ChatEVM terminal**: question distilled to ≤5 short words, shrinks
  one word on a too-long revert (disclosed), deterministic seed, raw reply.
- **Next-bounty hunter**: discovers the latest Base bounty id live by
  probing (never a hardcoded range), ranks open bounties by a printed
  formula (prize USD / (1 + claims) + capped skill-keyword fit), ChatEVM
  duels the top two, champion gets a copyable pitch starter.
- **Forgotten-bounty rescue**: zero-claim open bounties ranked by printed
  dust score (age days × prize USD / (claims + 1)) with a copyable rescue
  post; daily-reseeded sample of older ids.
- **3-lens art critic**: composition / originality / funny prompts to the
  real model about the champion claim, raw replies verbatim, included on
  the downloadable verdict/score card.

## Judge tour, speed, PWA, native share

- **60-second judge tour**: one click starts a 4-card round (Base #1565),
  prefetched while the page is idle so the click is instant; the button
  shows "(ready)" once data and photos are warm.
- **Parallel bracket**: duels in each bracket level run in parallel,
  pinned to one shared L1 block per level; seeds and replies are identical
  to sequential play, and the measured bracket time is shown at reveal.
- **Installable PWA**: `manifest.webmanifest` + `sw.js` cache the app
  shell network-first; live poidh data and L1 calls always come from the
  network, never from cache.
- **Native share**: challenge links and the score-card PNG go through the
  phone's share sheet, with clipboard/download fallbacks. Correct guesses
  get a confetti + haptic celebration (disabled under
  `prefers-reduced-motion`); claim photos carry real alt text.
- **Autosave + resume**: an unfinished match is saved on-device after
  every round (seed, bounty order, cards, score, streak, challenge target),
  so a refresh or phone-browser reload offers a one-tap resume of the exact
  same match instead of losing progress. Saves expire after 7 days and can
  be discarded; finished matches clear their save.
- **Dead-photo-proof cards**: some real claim photos live on dead hosts
  (404/503/dead tunnels, verified live across the round pool). Card
  selection now probes candidate photos (1KB range request, IPFS gateway
  fallback) and prefers claims whose photo actually loads, keeping the
  seeded order stable for challenge replays; a photo that still cannot
  load shows a labelled placeholder instead of a broken card.
