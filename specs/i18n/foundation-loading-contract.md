# I02/I03 — Foundation and loading contracts

Status: implementation candidate; runtime verification pending.
See [architecture design](architecture-design.md) and [requirements](README.md).

Language configuration validates exact IDs and canonical locales, rejecting
case-folded duplicate IDs and duplicate locales. Custom IDs require a locale.
Explicit stored IDs win, followed by ordered preferred locale exact/base matches,
then default. Caller decides whether detection is enabled. This model is internal.

Dictionaries accept own enumerable string-keyed plain records in the same realm,
with string, finite number and boolean leaves. Reject accessors, symbols, cycles,
arrays, null and unsafe/empty dotted segments. Copy and freeze each record;
limit nesting to 32, properties to 100,000 and key/string units to 8 million.
Exact dotted root keys take precedence over nested traversal. This is a whole
payload rejection policy. Network body size before parsing is not bounded here.
CLI must reuse equivalent semantics. Empty strings and false/zero are valid.

The adapted MF1 parser supports the historical subset, with 16,384 code-unit
message limit, 24 nested argument levels, bounded FIFO AST and Intl caches.
Malformed constructs retain raw text where possible. Missing plural/select
arguments now retain the raw argument rather than rendering other. Date-only
values use UTC; explicit timeZone applies to instants. Missing-argument hooks
are synchronous for standalone formatIcu; the future service owns deferred
reporting. No HTML or full MF1 conformance claim. Rendering output is not capped.

LoaderDescriptor.resolve receives explicit LoaderContext and returns a loader;
load receives language, context and AbortSignal and returns unknown for validation.
Built-in network factories use GET, URL resolution, encoded path IDs and optional
injected fetch. HTTP/remote options include headers; signed URLs and raw errors
are not exposed by the standardized error. The app owns endpoint trust, credentials,
redirect/SSRF policy and network response limits. Lazy network implementation
splitting remains a packed-consumer optimization decision, not a current claim.
Inline loader takes a language-to-dictionary map and performs no fetch.

DictionaryStore is internal, owner-local and bounded by configured languages.
Seeds remain visible until a validated fetch replaces them. Concurrent load calls
share one promise; reload supersedes pending work, aborts and settles the previous
promise immediately. Identity guards prevent stale success or failure publication.
Descriptor resolution is shared and retryable. Failure leaves the previous valid
snapshot; successful cache remains usable after failed refresh. Dispose settles
pending work, clears cache and blocks future publication. Non-cooperative loaders
may retain their own execution until settled. Switch intent is separate and will
not cancel a shared fetch. Transfer, signals and initialization belong to I04/I05.

Public runtime exports in this slice: formatIcu, RiviniaLoadError and five loader
factories. Store, normalization and language model remain internal. No Core,
HTTP, Theme, Select or Angular runtime imports in this slice. Typed registry
augmentation and language ID inference are prepared; packaged consumer negatives
remain pending. All runtime verification is deferred to the unified campaign.
