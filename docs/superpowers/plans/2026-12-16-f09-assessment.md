# F09 Assessment Implementation Plan

**Goal:** A teacher sets a quiz or project for a class, students hand in work for the enrollment they hold, the teacher grades and publishes, families see only published grades, and the office issues a certificate when the rule is met.

**Spec:** PRD LMS-25, LMS-26, LMS-27, LMS-29, LMS-33; LMS-28 sample rubric (GAP-08); implementation plan F09. Blocker Q10 (certificate and rubric templates) is open: values below are proposals.

## F09-01: business rules (proposed, reversible, D-044)

| Rule        | Value                                                                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Question    | belongs to a course; kinds single choice, true/false, fill blank (several accepted answers), essay; authors hold `curriculum:author`; deactivated, never deleted                   |
| Not done    | drag-drop and code questions (need a runner; student code never runs in the API), file upload for projects (links and text only), contests, gamification, public certificate check |
| Assignment  | belongs to a class; kind QUIZ or PROJECT; DRAFT, PUBLISHED, CLOSED; publishing copies the questions into the assignment, so later edits to the bank change nothing already set     |
| Quiz        | time limit, attempts allowed, shuffle; auto-marked for the three closed kinds; essay points added by the teacher; the answer key is never sent to a student                        |
| Project     | text and/or one HTTPS link; graded against a rubric (sample: 4 criteria); resubmit while attempts remain                                                                           |
| Who         | work = academic staff of the branch, or the class's main teacher with a TEACHER grant there; assistants read nothing; students only their own enrollment, only ACTIVE or COMPLETED |
| Late        | accepted and flagged (after due date, or after time limit + 30 s); never dropped                                                                                                   |
| Grade       | an integer from 0 to the maximum; graded stays private until published; publishing writes an audit event; a published grade is corrected by a new publish, with audit              |
| Family      | published grades and comments only, for a child with a verified link                                                                                                               |
| Certificate | the office issues one per enrollment when attendance rate ≥ 80 % of completed sessions and average of published grades ≥ 50 %; rule values are stored on it; revoke with a reason  |

## Review Focus

1. A student reaching another enrollment's submission, or an assignment of another class.
2. The answer key or an unpublished grade reaching a student or parent.
3. Two submits racing past the attempt limit.
4. A teacher grading or reading another class, or an assistant grading.
5. A certificate issued without meeting the rule, or twice.

## Tasks

- [x] 1. Schema and constraints; domain (marking, eligibility).
- [x] 2. Use cases and API.
- [x] 3. Web: question bank, assignments, grading, gradebook, certificates, student and parent views.
- [ ] 4. Tests, E2E, docs done; independent security review not run.
