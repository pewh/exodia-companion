---
type: repo-draft
draft_id: "2026-12-20-fix-retries-aaa111"
repo_id: "github.com/sample/reminders"
title: "Fix reminder retries"
status: draft
sensitivity: personal
session_date: 2026-12-20
source: claude
created_at: "2026-12-20T09:00:00+07:00"
approved_at: null
approved_via: null
---
# Draft: Fix reminder retries

## Session digest

Reminder retries no longer arrive together.

## Brief

### Purpose
Sample service that sends order reminders.

### Stack
TypeScript and Postgres.

## Tasks

- [ ] Add backoff metrics
- [ ] Remove the old retry flag

## Decisions

### Spread out retries
- Context: retries arrived together.
- Decision: spread them out, with an upper limit.
- Consequences: lower peaks, slightly slower retries.

## Gotchas

- 2026-12-20: Clock changes break the retry tests.
