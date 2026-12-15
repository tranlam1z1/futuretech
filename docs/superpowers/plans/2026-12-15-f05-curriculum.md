# F05 Curriculum and Learning Resources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One shared, versioned curriculum: programs, courses, chapters, lessons with private files, written by teachers and published by academic staff.

**Architecture:** `backend-core/src/curriculum` holds rules and use cases with a `Storage` port; `apps/api` implements it over S3 with presigned URLs; the browser uploads and downloads directly from private storage.

**Spec:** PRD LMS-03, LMS-11, LMS-12, LMS-13, LMS-14, BR-04, BR-09; implementation plan F05.

## F05-01: business rules

Confirmed by the user (2026-12-15): teachers draft, ACADEMIC or ADMIN approve and never their own version; teachers reach only courses assigned to them; SCORM/H5P deferred (BLOCKED); files up to 200 MB; commit and push on `feat/F05-curriculum`.

Proposed (reversible, logged):

| Rule        | Value                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Permissions | ACADEMIC, ADMIN: read, author, manage. TEACHER: read, author (assigned). TEACHING_ASSISTANT: read published (assigned). DIRECTOR: read                        |
| Versions    | DRAFT, IN_REVIEW, PUBLISHED, ARCHIVED; one open version and one published version per lesson; published content and attachments are immutable in the database |
| Content     | rich text sanitised on write and on read; no images, scripts, styles or frames inside text                                                                    |
| Items       | files (PDF, PNG, JPEG, WebP, PPTX, MP4), https links, YouTube (privacy-enhanced embed)                                                                        |
| Files       | type and size checked before the upload URL is issued, signature bytes checked after; download URL valid 5 minutes                                            |
| Pathway     | level, age range and one prerequisite course; suggestions to students arrive with enrolment (F06)                                                             |
| Not done    | malware scanning (no scanner chosen), time-window access (BR-09, F06), SCORM/H5P                                                                              |

## Global Constraints

As F01/F02. Storage is private; no file is reachable without a permission check first.

## Review Focus

1. A published version changed by any path, including attachments.
2. Script or event handler surviving the sanitiser.
3. A teacher reading a draft, file or course outside the assignment, by id.
4. A file that lies about its type or size, or an upload URL reused after completion.
5. Two publishes or two drafts at once.

## Tasks

- [ ] 1. Domain rules (sanitiser, YouTube, file signatures, permissions) and schema with immutability triggers.
- [ ] 2. API: programs, courses, teachers, chapters, lessons, versions and their lifecycle.
- [ ] 3. API: resource upload, completion, download.
- [ ] 4. Web: `/staff/curriculum`, course and lesson pages, editor, upload.
- [ ] 5. E2E, independent security review, docs, push, CI.
