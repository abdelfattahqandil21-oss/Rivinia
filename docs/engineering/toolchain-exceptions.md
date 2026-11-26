# Toolchain Exceptions

## Angular Build 22.3.0 WASI dependency

Status: temporary workaround; Linux x64 verified by bootstrap.

Angular Build optionally includes OXC WASI binding 0.158.0.
That binding pins @emnapi/core and @emnapi/runtime to
2.0.0-alpha.6 and requests WASM runtime ~1.2.7, whose peer
ranges exclude alpha.6.

The scoped optional-edge removal in pnpm-workspace.yaml
retains native bindings. Strict peer and engine validation
remain enabled. Linux x64 frozen installation and native
OXC parsing succeeded. Windows native binding is present
in the lockfile, but Windows execution is not yet verified.
WASI-only hosts are not supported by this toolchain profile.

Review upstream compatibility before changing Angular Build.
Remove the workaround when the original strict graph resolves
and native and relevant fallback behavior have been verified.

This is a development-toolchain exception, not a runtime
Rivinia package dependency policy.
