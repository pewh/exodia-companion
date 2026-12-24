---
type: repo-draft
draft_id: "2026-12-21-add-metrics-bbb222"
repo_id: "github.com/sample/reminders"
title: "Add retry metrics"
status: draft
sensitivity: personal
session_date: 2026-12-21
source: claude
created_at: "2026-12-21T09:00:00+07:00"
approved_at: null
approved_via: null
---
# Draft: Add retry metrics

## Session digest

Retry counts are now measured.

## Brief

### Purpose
Sample service that sends order reminders.

### Stack
TypeScript and Postgres.

## Tasks

- [ ] Add backoff metrics
- [ ] Remove the old retry flag

## Decisions

### Count every retry
- Context: retries arrived together.
- Decision: spread them out, with an upper limit.
- Consequences: lower peaks, slightly slower retries.

## Gotchas

- 2026-12-21: Clock changes break the retry tests.
