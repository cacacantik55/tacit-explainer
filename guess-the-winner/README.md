# Guess the Winner — You vs ChatEVM vs Issuer

Built for [poidh bounty #1601](https://poidh.xyz/base/bounty/1601) (ChatEVM x poidh).

Play it: https://guess-the-winner-red.vercel.app/

Source: https://github.com/cacacantik55/tacit-explainer/tree/main/guess-the-winner

Custom OG image: https://guess-the-winner-red.vercel.app/og.png?v=1601-audit (1200×630, references poidh bounty #1601)

Credits: [ChatEVM](https://chatevm.abxfs.app) by RyleyOh · [poidh](https://poidh.xyz)

A game, not a dashboard: every round is a real, finished poidh bounty with
real claim photos and the winning claim hidden among the others. You guess
who the issuer paid. Then [ChatEVM](https://chatevm.abxfs.app) — a
200,000-parameter chat model living entirely inside Ethereum — duels the
claims head-to-head in a knockout bracket live on L1. Then the real winner
is revealed. Score: You vs ChatEVM vs Issuer, with streaks, difficulty
levels, a UTC daily challenge (same seeded pool; photo probing can vary cards), shareable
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
- **Challenge a friend**: every match has a seed. The challenge link carries the actual bounty list played, the seed and your score as the target. Duels are deterministic; cards are re-dealt from the same seed, so live photo probing can vary the exact set. No account or backend is needed.
- **Séance mode** reads `exchange(id)` from the ChatEVM minter contract
  `0x618659C11E334C5C178C3f6d2053DAAdbc7e1F34` (NFT:
  `0x84cfFF976D10ab1AEB73af9Bc41f0F6d0FE2264a`), pulling real mint
  conversations stored in the minter contract on Ethereum.

## Verify it yourself

Every duel is deterministic: seed =
`sha256("guess-the-winner-duel:<chain>:<bountyId>:<claimIdA>:<claimIdB>")`,
calldata = 32-byte seed + the duel question. Same seed + same question =
same reply, forever. Every duel in the UI has a "Verify" drawer with the
oracle and front-door addresses, seed, full calldata, the RPC used, and a
Re-run button that repeats the `eth_call` in front of you and shows the
identical answer coming back from L1.

## Run it

Static site, no build step, no backend or API keys, and no wallet or fees to play (optional Forge posting uses your own wallet and prize):

```
python3 -m http.server
```

Permissionless and static: it depends on public Ethereum RPCs, poidh public
data and static hosting staying available. Multiple RPC fallbacks with
timeouts are built in. Custom OG image references bounty #1601.

## Credits

- [ChatEVM](https://chatevm.abxfs.app) by RyleyOh
- [poidh](https://poidh.xyz) — pics or it didn't happen

MIT licensed.

## Proof drawer + Rematch Forge

Every duel has a proof drawer: prompt budget, seed, calldata, copyable
`cast call` and JSON-RPC curl commands, an L1 re-run button, and a
**Verify via front-door replay()** button that has the official ChatEVM
contract (`0x3165…1c6d0`) recompute the reply from prompt + seed, so
authorship is proven by the contract itself. After a reveal, **Rematch
Forge** turns the match into the next real poidh bounty (ChatEVM's champion
word becomes the theme): one click dry-runs a simulated
`createSoloBounty(string,string)` transaction against PoidhV3 on Base as a
free `eth_call` simulation with a gas estimate, shown before anything is
signed; then copy a `cast send` command or send it from your own wallet.
The page never holds keys or funds and sends nothing unless you click and
sign. Play a finished bounty, challenge a friend to the same seeded match,
forge the next one for real.

## Visual tribunal, BPE, critic cards

Every duel renders as a tribunal bench: claimant A vs claimant B with
duel-word chips, the model's raw reply as testimony, and a gavel on the
advancing claim. The proof drawer includes a BPE subword breakdown (real
byte-pair merge process over a compact English merge table) with an
estimated token count against the model's ~12-token window, calibrated on
verified live cases (6 common words fit, 7 revert) and labelled an
estimate because ChatEVM's exact vocab is not public; the chain remains
the final judge. The 3-lens art critic renders as visual lens cards.

## The Lab (protocol-lab structures, original code)

- **Tribunal Lab**: any poidh bounty by id or URL; claim list cross-checked
  by walking PoidhV3 `bountyClaims(onChainId, i)` on-chain; each claim
  compressed to a short prompt and answered by ChatEVM pinned to one shared
  L1 block; ranking = first 32 bits of `sha256(reply)` mod 10,000, printed
  as deliberately arbitrary; human winner outlined when the issuer paid.
- **Forge Lab**: ChatEVM theme prompt, editable title/description, live
  `MIN_BOUNTY_AMOUNT()` read, solo/open `createSoloBounty`/`createOpenBounty`
  selection, simulated-transaction dry-run (`eth_call` + gas estimate) and
  calldata preview before any wallet opens.
- **NFT Critic Lab**: claim text from PoidhV3 `claims(id)`, media from the
  poidh NFT `tokenURI(id)` (IPFS gateways included), 3-lens critique,
  copyable `cast call` proof.
- **BPE Inspector + model card**: live subword split, estimated tokens,
  160-byte and 24-char pre-token limits, sanitized prompt preview; model
  ping with latency/block/receipt; optional custom L1 RPC for the session.

## Bonus modes (best rival structures, original code)

Inspired by the strongest ideas across the #1601 field, implemented from
scratch in this codebase (no rival text/code/images copied):

- **Sealed block receipts**: every duel `eth_call` is pinned to an exact L1
  block; the proof drawer shows block + `sha256(seed|prompt|reply|block)`
  receipt + copyable cast/curl/receipt JSON anyone can recompute.
- **AGREE/DISAGREE stamp + lifetime accuracy** kept locally across matches.
- **Ask ChatEVM terminal**: question distilled to ≤4 short words, shrinks
  one word on a too-long revert (disclosed), deterministic seed, raw reply.
- **Next-bounty hunter**: discovers the latest Base, Arbitrum and Ethereum bounty ids live from
  the PoidhV3 counters (bounded probe fallback), ranks open bounties by a printed
  formula (prize USD / (1 + claims) + capped skill-keyword fit), ChatEVM
  duels the top two, champion gets a copyable pitch starter.
- **Forgotten-bounty rescue**: zero-claim open bounties ranked by printed
  dust score (age days × prize USD / (claims + 1)) with a copyable rescue
  post; daily-reseeded sample of older ids.
- **3-lens art critic**: composition / originality / funny prompts to the
  real model about the champion claim, raw replies verbatim, included on
  the downloadable verdict/score card.

## Judge tour, speed, PWA, native share

- **judge tour (about 60 seconds)**: one click starts a 4-card round (Base #1565),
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

## Dare Lab, sequels, authorship board

- **Draw a dare**: three draws through the official ChatEVM front-door
  `chat(bytes)` on Ethereum L1, each from a fresh caller address so each
  seed is a fresh roll; the clearest line is kept by a printed readability
  rule (share of common-English words). The last seed byte picks the proof
  mode: photograph it, act it out, make it, find it, or do it for someone.
  Byte counter and example chips included; over-long prompts are cut word
  by word and the cut is disclosed.
- **Post it for real**: the Forge Lab draft is filled with the exact
  title, proof mode and a machine-readable `[guess-dare v1 prompt=0x…
  seed=0x…]` tag. Preview shows title, description and calldata; the
  simulated transaction auto dry-runs against the selected chain (state-override `eth_call`)
  before anything is signed. Post from your own wallet (EIP-6963
  discovery, Base switch, receipt waited, live bounty link from the
  `BountyCreated` log) or with no wallet here via poidh.xyz's
  review-and-sign page. Open (anyone can add, chip-ins vote) or solo.
- **Check any dare**: paste a Base bounty link/number; the bounty is read
  from the PoidhV3 contract, its tag parsed, and `replay(prompt, seed)`
  must return the exact quoted line or it is flagged as forged. Tags from
  other dare tools are recognised too.
- **Dare board**: dare bounties read straight from the contract (full-history scan,
  memoised after the first complete pass), state/amount/claim count shown, each
  replay-checked before it shows as genuine.
- **Sequels**: finished (paid) bounties read from the contract, winning
  claim name becomes the next prompt, proof photo first, cached on-device.
- **Shared links** (`#d=<promptHex>.<seed>[.<sequel>]`) recompute the dare
  from L1, so a link cannot carry a fake line. `#v=<id>` opens a check.
- Source is split for size: `index.html` + `app.js` (game) + `lab.js`
  (Lab, dare, manga court) + `enhance.js` + `judged.js`. No build step, no backend, no keys.


## Back home, lazy Lab and audit hardening

- **Back home everywhere**: a floating `⌂ Back home` button appears once you
  leave the game setup, the game action row has its own home button, and every Lab /
  details flow injects one too. Going home autosaves an unfinished match
  for Resume, clears challenge/dare URL state, collapses bonus panels and
  returns focus to the judge tour without erasing Lab drafts.
- **Lazy Lab loading**: NFT finder, Manga defendants, sequel cards and the
  dare board load only when the supporting lab nears the viewport, and do
  not auto-load under Data Saver / 2G. This keeps the game hero fast and
  avoids self-rate-limiting poidh/RPCs on page open.
- **Audit fixes**: failed-round spare swapping cannot ping-pong, card
  dealing has a deadline and probes the winner to avoid a placeholder
  leak, duel shrink cannot produce identical words, Forge enforces the
  0.001 ETH minimum and simulates before wallet posting, wallet chain is
  verified as Base before sending, bogus NFT token IDs are rejected, the
  dare board scans full contract history, Manga Court does not count
  unverifiable evidence against a defendant, and the service worker never
  serves HTML for a failed script.

## Top-rival parity round

Manga roster/story/requirement map/ask-the-judge/verdict PNG/print/deep link; tribunal all-claims completeness gate and Ethereum support; multi-chain Forge with replay seed; dare board claim count, age, filters, native share/PNG; NFT custom lens and animation/video media; Séance total minted and specific exchange lookup; verified RPC chain IDs and safer custom RPC.
Judged-criteria arena: live proof center with exportable evidence, measured ChatEVM-vs-issuer benchmark, cross-chain poidh atlas, live #1601 rival arena with saved prediction and model bracket, any-bounty inspector, prompt studio with multi-seed variance, countdown/field snapshot, local awards, and UX controls (large text, contrast, calm, focus, sound, keyboard shortcuts). Each feature maps to creativity, execution, UX, ChatEVM+poidh combination, or the permissionless bonus (static hosting and public RPCs still need to stay available).
