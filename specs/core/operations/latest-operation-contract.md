# Latest-operation contract

Status: IMPLEMENTED / TEST_PREPARED after the C07 build gate; behavior verification remains pending.

`createLatestOperation()` owns one replaceable operation. It has no knowledge of promises, HTTP, RxJS, loading indicators or business state.

- `start()` creates an independent AbortSignal and publishes the new active identity before aborting the previous operation. Cancellation is cooperative: consumers must check identity even if a transport ignores the signal.
- `current` is a synchronous ownership predicate. `finish()` returns true only for the active unfinished handle, releases it without aborting and returns false for stale or released work. A consumer commits synchronously after a successful finish, without an intervening await.
- `dispose()` on a handle aborts once and releases it. Owner `cancel()` cancels the active work without disabling subsequent starts. Owner `dispose()` permanently rejects starts and aborts active work.
- Abort listeners can synchronously start newer work, cancel or dispose the owner. The handle returned by an outer `start()` may therefore already be stale. Consumers check `current` before starting work.
- An owner may be registered with a resource scope by registering its disposal callback. No automatic scope or global registry is created.

Prepared tests cover supersession, finish identity, cancellation, scope disposal and reentrant abort. Consumer race and integration tests remain pending.
