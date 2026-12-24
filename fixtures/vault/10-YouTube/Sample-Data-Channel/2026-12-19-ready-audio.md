---
type: "youtube-video"
video_id: "sample-ready-audio"
title: "How SQLite handles writes"
channel: "Sample Data Channel"
url: "https://www.youtube.com/watch?v=sample-ready-audio"
published: "2026-12-19T10:00:00Z"
duration: "38m"
status: "transcript-ready"
summarize: false
summary_status: "done"
audio: "ready"
transcript_source: "auto"
transcript_language: "en"
captions_checked_at: "2026-12-19T11:00:00Z"
summarized_at: "2026-12-19T12:00:00Z"
audio_file: "90-Attachments/tts/sample.mp3"
---
# How SQLite handles writes

## Summary

### TL;DR
SQLite allows many readers but only one writer. WAL mode keeps reads fast while a write is in progress.

### Key points
- [01:10] Every write takes a database-wide lock.
- [03:42] WAL mode lets reads continue during a write.
- [06:05] Long transactions are the usual cause of `database is locked`.
- [09:30] A busy timeout retries instead of failing at once.
- [12:18] Checkpoints copy the log back into the main file.

### Takeaways / actions
- Turn on WAL mode for apps with frequent reads.
- Keep write transactions short.
- Set a busy timeout of a few seconds.

## Audio

![[90-Attachments/tts/sample.mp3]]

## Transcript

[00:01] Sample transcript line.
