# Historical Regression Migration

Classify previous tests as KEEP, ADAPT, MOVE,
REWRITE, REMOVE or ADD.

Preserve behavior-focused assertions whenever they
remain applicable to approved V2 contracts.

Removed legacy APIs require documented migration
and test-removal rationale.

Maintain a mapping containing:

- Historical source and test path.
- Historical behavior.
- Current requirement identifier.
- Migration classification.
- New test location.
- Verification result.

Speculative path mappings and historical test counts
must not be represented as completed migration.

The full historical test inventory remains pending.
