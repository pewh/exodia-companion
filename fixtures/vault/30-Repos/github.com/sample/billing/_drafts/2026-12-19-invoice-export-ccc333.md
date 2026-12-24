---
type: repo-draft
draft_id: "2026-12-19-invoice-export-ccc333"
repo_id: "github.com/sample/billing"
title: "Invoice export"
status: needs-fix
sensitivity: personal
session_date: 2026-12-19
source: claude
created_at: "2026-12-19T09:00:00+07:00"
approved_at: null
approved_via: null
sanitizer_findings:
  - "brief: file path removed"
---
# Draft: Invoice export

## Session digest

Invoices can be exported.

## Brief

### Purpose
Sample service that sends order reminders.

### Stack
TypeScript and Postgres.

## Tasks

- [ ] Add backoff metrics
- [ ] Remove the old retry flag

## Decisions

### Export in batches
- Context: retries arrived together.
- Decision: spread them out, with an upper limit.
- Consequences: lower peaks, slightly slower retries.

## Gotchas

- 2026-12-19: Clock changes break the retry tests.
