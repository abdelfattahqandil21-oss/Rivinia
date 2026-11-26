# Agent Operating Policy

## Scope

This policy applies to every coding agent,
automated assistant, and agent-driven workflow
operating on Rivinia.

Agents execute approved engineering decisions.
They do not independently redefine architecture,
public contracts, or project governance.

## Startup

Before implementation:

1. Inspect the repository path, branch, HEAD,
   staged changes, and working-tree status.
2. Read the root AGENTS.md and applicable policies.
3. Read the approved specification and contracts.
4. Inspect the actual affected source and tests.
5. Consult the historical reference when applicable.
6. Establish the authorized scope and acceptance criteria.

Never assume that a file, command, package,
dependency, skill, or API exists.

Historical skills are reference material until
their replacements have been approved and installed.

## Execution

- Implement only the authorized scope.
- Follow approved names and contracts.
- Preserve unrelated changes.
- Do not invent missing business rules.
- Do not introduce speculative abstractions.
- Do not add compatibility APIs without approval.
- Do not modify the historical reference.
- Do not expose secrets or private configuration.

## Enforcement

An agent must not resolve a policy violation by
weakening the policy that detected it.

Prohibited actions include:

- Disabling lint or type checks without approval.
- Weakening TypeScript compiler strictness.
- Removing valid assertions to pass tests.
- Introducing undocumented test skips.
- Changing acceptance criteria to match defective code.
- Bypassing Git hooks or CI requirements.
- Altering public API baselines without approval.
- Hiding errors through unsafe assertions or casts.

Legitimate exceptions require a documented,
narrowly scoped, approved engineering decision.

## Evidence

Report the actual:

- Repository state and task scope.
- Files inspected and modified.
- Applicable requirements and decisions.
- Commands executed.
- Verification results.
- Known failures, skipped checks, and risks.
- Git operations performed.
- Next safe action.

Distinguish verified facts from assumptions.

Never claim that a build, test, skill invocation,
commit, or release succeeded without evidence.

## Stop conditions

Stop the affected operation when:

- The repository state differs from the authorized scope.
- Existing work would be overwritten.
- Required contracts are missing or conflicting.
- An operation requires additional approval.
- Required verification cannot be performed.

Report the blocker without discarding work.
