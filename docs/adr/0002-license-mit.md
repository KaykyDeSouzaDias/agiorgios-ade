# 0002: License — MIT

Status: Accepted
Date: 2026-12-01

## Context

The project is open source. Alternatives considered: Apache-2.0 (explicit patent grant) and AGPL
(what Alethe uses; strong copyleft).

## Decision

**MIT.** Simple, permissive, widely understood, friendly to contributors and downstream users.

## Consequences

- Anyone may fork, redistribute or sell the software. Protection is about repo integrity and scope, not exclusivity (see [[open-source]]).
- MIT does not cover the name or logo; add a usage policy if that becomes relevant.
- Inbound contributions are accepted under MIT; use a DCO rather than a CLA.
- Code under copyleft licenses (AGPL, GPL) must never be copied in ([ADR 0005](0005-clean-room-no-agpl-code.md)).
