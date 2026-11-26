# HTTP V2 — Historical regression mapping

Status: proposed migration obligations, not executed. Historical baseline 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78; exact H01 snapshot SHA-256 a5983877ddf8030c1e63378b6bced159eeb9152e7272fb923a444e8c14cf99e2.

## Source migration

| Historical source | Disposition | Destination or rationale |
| --- | --- | --- |
| `src/lib/utils/http-utils.ts` | KEEP | Preserve joinUrl behavior, separate strict resolver. |
| `src/lib/services/rivinia-http.ts` | REMOVE / ADAPT | Remove facade, retain raw transport, native event and resource interop acceptance. |
| `src/lib/models/http-options.ts` | REMOVE | Angular owns overloads and options. No duplicated transport contracts. |
| `src/lib/providers/provide-http.ts` | REMOVE | Consumer supplies HttpClient; optional tracking has distinct provider. |
| `src/public-api.ts` | REWRITE | Root utilities and independently admitted subpaths. |
| `schematics/` | REMOVE | No mandatory setup; native provider examples instead. |
| `ng-package.json` and tsconfigs | REWRITE | Native Angular builder and strict current configuration. |
| package manifest | ADAPT | Aligned version, explicit exports and peers; no unnecessary runtime dependencies. |
| README, RECIPES, docs/http | ADAPT | Preserve raw response semantics and native interop examples, migrate old imports. |
| historical QA reports | KEEP AS EVIDENCE | Not new version acceptance. |

## All named historical unit/schematic cases

One row per named test in the snapshot. Type-safety case includes four compile-time assertion functions; rewrite those separately rather than counting as four extra executed tests.

| Source | Case | Disposition | V2 obligation |
| --- | --- | --- | --- |
| http-type-safety.spec.ts | keeps compile-time assertions in the build surface | REWRITE | Compile native HttpClient types, operation inference, result union and event adapter; avoid ignored diagnostics. |
| http-utils.spec.ts | joins URL path boundaries without duplicate slashes | KEEP | Root joinUrl contract; add strict URL tests separately. |
| http-utils.spec.ts | keeps absolute endpoints unchanged and returns base for empty paths | KEEP | Root joinUrl contract; add strict URL tests separately. |
| http-utils.spec.ts | documents the empty-base relative-path convention | KEEP | Root joinUrl contract; add strict URL tests separately. |
| rivinia-http.spec.ts | returns business errors with HTTP 200 unchanged, even without isSuccess | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | does not extract data or flatten nested arrays | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | does not reinterpret null, false, zero or empty JSON responses | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | keeps Angular HTTP 4xx errors in its native error channel | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | forwards all primary HTTP verbs and payloads without conversion | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | serializes repeated array params and omits nullish and empty entries | ADAPT | Native params or explicit consumer normalization; no implicit nullish policy. |
| rivinia-http.spec.ts | forwards native transport controls on every shorthand path | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | unsubscribing cancels the native in-flight request | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | keeps blob and text bodies byte-for-byte / character-for-character | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | keeps full response headers/status intact for any business body | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | generic request supports PATCH full response with headers | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | generic request can surface HttpEvent stream and reportProgress | ADAPT | Native progress/options and explicit events adapter fixture. |
| rivinia-http.spec.ts | generic request forwards text/blob/arraybuffer responseType options | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | QUERY sends a real QUERY method with raw body and repeated params | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | application interceptors and HttpContext retain their native contracts and order | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | renders raw envelopes, without extraction, as resource.value() | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | runs consumer parse only when explicitly configured | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | a consumer parse failure surfaces through native resource.error() | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | re-evaluates reactive params and headers and cancels obsolete requests | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | cancels an old URL request when endpoint signal changes | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | passes chaining context through for dependent requests | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | preserves injector, defaultValue, equality, debugName and transport options | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| rivinia-http.spec.ts | keeps progress surface native without claiming XHR upload support | ADAPT | Native progress/options and explicit events adapter fixture. |
| rivinia-http.spec.ts | cancels pending request when its component is destroyed | ADAPT | Native HttpClient + operation acceptance; no facade overloads. |
| rivinia-http.spec.ts | keeps disabled endpoint undefined and activates later | MOVE | Native resource interop consumer fixture; explicit reactive binding tests separately. |
| index.spec.ts | does not duplicate an import the app already has in another shape | REMOVE | Migration: no installer; verify manual native Angular setup. |
| index.spec.ts | inserts imports and both providers (bare, no unwrap config) | REMOVE | Migration: no installer; verify manual native Angular setup. |
| index.spec.ts | ignores legacy unwrap flags (removed in 0.5.0) | REMOVE | Migration: no installer; verify manual native Angular setup. |
| index.spec.ts | is idempotent (second run changes nothing) | REMOVE | Migration: no installer; verify manual native Angular setup. |
| index.spec.ts | warns and skips when app.config.ts is missing | REMOVE | Migration: no installer; verify manual native Angular setup. |

Total: 34 named cases; ADAPT: 17, KEEP: 3, MOVE: 8, REMOVE: 5, REWRITE: 1.

Historical Chromium/Firefox and packed consumer results are evidence only; reconstruct applicable browser, SSR, native pipeline and independent consumer acceptance during Test. No historical pass transfers to alpha.2.
