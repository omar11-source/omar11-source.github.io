# How the deployed Flutter shell is built

The deployed `main.dart.js` is built from the source project (not in this repo)
with this exact command. Sign-in on the public URL depends on the two defines:
without them the app compiles the auth path out and the sign-in card shows
"sign-in is not available in this version".

```
cd <source>/flutter
export PATH=<flutter sdk>/bin:$PATH
flutter build web --release \
  --no-web-resources-cdn \
  --no-wasm-dry-run \
  --pwa-strategy=none \
  --dart-define=LISAN_HOSTED_CHROME_PILOT=true \
  --dart-define=LISAN_PILOT_ORIGIN=https://omar11-source.github.io \
  --dart-define=LISAN_STUDY_SYNC=true \
  --dart-define=LISAN_STUDY_PULL=true
```

Only `build/web/main.dart.js` is copied into this repo; `index.html`,
`manifest.json`, `canvaskit/`, `flutter.js`, `course/` and `sw.js` are this
repo's own files and must not be overwritten by the build output. Bump
`const VERSION` in `sw.js` on every deploy so installed copies pick it up.
