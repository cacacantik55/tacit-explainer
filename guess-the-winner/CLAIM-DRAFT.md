# Draft claim poidh #1601 (BELUM submit, siap submit sekali)

Title: Guess the Winner — You vs ChatEVM vs Issuer

Description:
Play it: https://guess-the-winner-red.vercel.app/
Source: https://github.com/cacacantik55/tacit-explainer/tree/main/guess-the-winner
Custom OG image: https://guess-the-winner-red.vercel.app/og.png?v=1601-audit
Credits: ChatEVM by RyleyOh (https://chatevm.abxfs.app) · poidh (https://poidh.xyz)

A game, not a dashboard. Every round is a real, finished poidh bounty loaded live (Base + Arbitrum) with real claim photos and the paid winner hidden among the others. You guess who the issuer paid. Then ChatEVM — the 200k-parameter model living inside Ethereum — duels the claims head-to-head in a knockout bracket live on L1: each duel asks "<word from claim A> or <word from claim B>" via a free eth_call, and whichever word the model's own reply names advances. No invented scores. The reveal is verified directly in the PoidhV3 contract (0x5555Fa783936C260f77385b4E153B9725feF1719): the app reads bounties(onChainId) live and checks the on-chain claimer against the paid winner. Score: You vs ChatEVM vs Issuer, with a 60-second judge tour, daily challenge, streaks, autosave/resume, and a challenge-a-friend link carrying the actual bounty list, seed and target score (deterministic duels; cards re-dealt from the same seed).

Every duel is deterministic and provable: seed + prompt + raw reply in a proof drawer, copyable cast/curl commands, sealed L1 block receipts, and a Verify button where the official ChatEVM front-door (0x3165ad535cfde975687fcb1999a7b6f8e9b1c6d0) recomputes the reply via replay(prompt, seed). Same seed, same reply, forever.

Then the loop closes the way the brief suggested. ChatEVM writes a real-world dare (three front-door chat(bytes) draws, clearest line kept, last seed byte picks the proof mode: photo, clip, make, find, kindness). One click forges it into a real poidh bounty — exact createOpenBounty/createSoloBounty dry-run against Base before anything is signed, posted from your own wallet or with no wallet via poidh.xyz review-and-sign. The bounty carries a prompt+seed tag, so the on-chain dare board and check-any-dare box replay-verify authorship and flag forgeries. Sequels feed a finished bounty's winning claim back to the model, so poidh's own history writes the next dare. Play a finished bounty, challenge a friend, forge the next one.

Supporting lab underneath: tribunal for a Base/Arbitrum/Ethereum bounty (all claims judged, completeness gate, PoidhV3 bountyClaims cross-check), multi-chain Forge Lab with replay seed, Dare Lab with board claim counts/filters/share card, NFT Critic with custom lens and video/animation media, BPE inspector, Manga Court roster/story/requirement map/ask-the-judge/verdict card, next-bounty hunter, forgotten-bounty rescue, Séance reading real mint exchanges from Ethereum. Fully client-side and permissionless: no backend or API keys, no wallet or fees to play (optional Forge posting uses your own wallet and prize), public RPC fallbacks, and a Back home button in every flow. Unit tests in tests/ run against the shipped source. No contracts deployed by me.
