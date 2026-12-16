# F10 Parent Portal and Notifications Implementation Plan

**Goal:** Families see their child's attendance, reports, grades and certificates, and are told in the app when something new is published. Staff and teachers send class announcements and publish a report after each session.

**Spec:** PRD LMS-35 (in-app part), LMS-37, LMS-38, CRM-17 (class announcements only); implementation plan F10. Blocker Q08 (SMS, Zalo, email accounts and contracts) is open.

## F10-01: business rules (proposed, reversible, D-045)

| Rule         | Value                                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Channel      | in-app only. Email, Zalo ZNS and SMS are NOT built: no provider, no contract, no consent policy (Q07, Q08). The staff screen says so instead of showing a fake "sent"                                                           |
| Recipients   | the student's own account, and parents whose link to that student is verified and not revoked; a parent never receives another child's notice                                                                                   |
| Events       | grades published, certificate issued, session report published, class announcement                                                                                                                                              |
| Duplicates   | one notification per recipient and event key (database unique); repeating the event adds nothing                                                                                                                                |
| Report       | per session and student: a shared summary and a personal comment, written by the class's main teacher, the session's teacher or academic staff; session must have started, student must be enrolled; photos and video not built |
| Announcement | class staff (main teacher, academic office) write a title and text to one class; recipients are counted when sent; no marketing or bulk messages to people outside a class                                                      |
| Progress     | the parent sees attendance, reports, published grades and certificates of the child; nothing unpublished, no teacher-private note                                                                                               |
| Not done     | teacher-parent chat (LMS-35 messages), photo/video in reports, SMS/Zalo/email, scheduling and read receipts by channel (CRM-17), reminders                                                                                      |

## Review Focus

1. A parent or student reading another child's notice, report or attendance.
2. A notification created twice for one event.
3. A report visible before publish, or the teacher-private note leaking.
4. Staff sending to a class they do not run.

## Tasks

- [ ] 1. Schema; recipients; notify on grades, certificates, reports, announcements.
- [ ] 2. API: reports, announcements, inbox, child progress.
- [ ] 3. Web: inbox, progress, report form, announcement form.
- [ ] 4. Tests, E2E, docs.
