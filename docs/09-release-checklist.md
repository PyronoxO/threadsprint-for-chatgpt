# Release Checklist (AMO)

## Completed in codebase
- [x] Debug-oriented popup/log UI removed.
- [x] Reload-after-trim behavior standardized.
- [x] Background workflow added for reliable enable/disable orchestration.
- [x] Privacy policy draft prepared.
- [x] AMO listing copy draft prepared.
- [x] Release notes prepared.
- [x] Version frozen to `1.0.0`.

## Manual validation required before publish
- [ ] Test in a clean Firefox profile.
- [ ] Test on `chatgpt.com` logged-in account A.
- [ ] Test on `chatgpt.com` logged-in account B (or separate profile/session).
- [ ] Test on `chat.openai.com` if used.
- [ ] Validate long regular chat trim behavior.
- [ ] Validate long GPT-based chat trim behavior.
- [ ] Validate enable/disable while page is loading.
- [ ] Validate restore-all behavior.
- [ ] Confirm AMO `Support URL` points to: `https://ko-fi.com/quantizedvision`.

## Tagging and release
- [ ] Commit release files.
- [ ] Create git tag: `threadsprint-v1.0.0`.
- [ ] Upload `dist/threadsprint-firefox-latest.zip` to AMO.
