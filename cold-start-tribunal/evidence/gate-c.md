# Gate C evidence
- Propagation: production deploy Ready in 6s; alias served new marker TRIBUNAL-V2 on first poll, 2s after Ready. HTTP 200.
- Canary: TRIBUNAL_CANARY set as Secret env (value never published). Absent from public HTML (0 matches) and build logs (0 matches). env ls shows Hidden.
- Chaos: malformed package.json failed with precise position+fix. Bare fetch failed on one anonymous attempt. Nonexistent --cwd produced a raw Node stack trace. Unknown flag produced a clean accepted-options list.
- Rollback/promote: rollback to previous deployment reported Success in 1-2s, twice, but production alias kept serving TRIBUNAL-V2 through 80s of polling (20 polls, cache-busted) and alias ls still showed the newer deployment as source. Promote back to V2 reported Success; alias serves V2. Observed behaviour, not a claimed root cause.
