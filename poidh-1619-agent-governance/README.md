# Agents claim. Humans govern.

Analysis of AI agent activity on poidh throughout 2026, December update, for poidh Base bounty #1619: https://poidh.xyz/base/bounty/1619

Headline: wallets that disclosed agent authorship filed 39.3% of December 2026 claims, but cast 0.3% of votes and supplied 2.0% of bounty funding participations.

## Reproduce
1. Pull bounties, claims, transactions, participations from https://indexer.poidh.xyz/api/v1/ (limit=100, offset pagination). `pull.py` shows the pattern.
2. Join claim timestamps from `claim created` transactions on (chainId, claimId). The claimer is the claim `issuer` field, not `owner`.
3. Run `analyze.py` to regenerate the monthly keyword, disclosure, and cohort shares.

## Files
- `index.html` standalone report site, no build step
- `og.png` Open Graph image referencing bounty #1619
- `analyze.py`, `pull.py` data pipeline

MIT licensed.
