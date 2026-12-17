'use client';

import {
  type Assignment,
  assignmentSchema,
  chapterOptionsSchema,
  classDetailSchema,
  questionListSchema,
} from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { RubricPicker, SaveRubric } from './rubric-templates';
import { apiGet, apiSend } from '../../lib/api-client';
import { ASSIGNMENT_KIND, instantFromLocal, localFromInstant, QUESTION_KIND } from './labels';

const area = 'w-full rounded-md border border-border bg-surface p-3 text-sm';

/** "Tên tiêu chí: 4" per line. */
function parseRubric(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.lastIndexOf(':');
      return { name: line.slice(0, at).trim(), max: Number(line.slice(at + 1)) };
    });
}

export function AssignmentDialog({
  classId,
  courseId,
  assignment,
  onClose,
  onSaved,
}: {
  classId: string;
  courseId: string;
  assignment: Assignment | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<Assignment['kind']>(assignment?.kind ?? 'QUIZ');
  const [picked, setPicked] = useState<string[]>(assignment?.questionIds ?? []);
  const [rubricText, setRubricText] = useState(
    assignment?.rubric?.map((c) => `${c.name}: ${c.max}`).join('\n') ?? '',
  );
  const bank = useQuery({
    queryKey: ['questions', courseId],
    queryFn: () => apiGet(`/courses/${courseId}/questions`, questionListSchema),
    enabled: kind === 'QUIZ',
  });
  const chapters = useQuery({
    queryKey: ['chapter-options', courseId],
    queryFn: () => apiGet(`/courses/${courseId}/chapter-options`, chapterOptionsSchema),
  });
  const klass = useQuery({
    queryKey: ['class', classId],
    queryFn: () => apiGet(`/classes/${classId}`, classDetailSchema),
  });
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? '').trim();
      const quiz = kind === 'QUIZ';
      const rubric = parseRubric(text('rubric'));
      const body = {
        kind,
        // Until the list arrives the saved chapter must survive a save.
        chapterId: chapters.data ? text('chapterId') || null : (assignment?.chapterId ?? null),
        sessionId: klass.data ? text('sessionId') || null : (assignment?.sessionId ?? null),
        title: text('title'),
        instructions: text('instructions') || null,
        dueAt: instantFromLocal(text('dueAt')),
        maxAttempts: Number(text('maxAttempts')),
        timeLimitMin: quiz && text('timeLimitMin') ? Number(text('timeLimitMin')) : null,
        shuffle: quiz && form.get('shuffle') === 'on',
        questionIds: quiz ? picked : [],
        rubric: !quiz && rubric.length > 0 ? rubric : null,
      };
      return assignment
        ? apiSend(
            'PUT',
            `/assignments/${assignment.id}`,
            { ...body, version: assignment.version },
            assignmentSchema,
          )
        : apiSend('POST', `/classes/${classId}/assignments`, body, assignmentSchema);
    },
    onSuccess: onSaved,
  });
  const toggle = (id: string) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  return (
    <Dialog title={assignment ? 'Sửa bài' : 'Tạo bài'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Loại bài">
          <Select
            value={kind}
            disabled={assignment !== null}
            onChange={(event) => setKind(event.target.value as Assignment['kind'])}
          >
            {Object.entries(ASSIGNMENT_KIND).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Chương (để tính điểm theo chương)">
          <Select
            key={chapters.data ? 'ready' : 'loading'}
            name="chapterId"
            defaultValue={assignment?.chapterId ?? ''}
          >
            <option value="">Không thuộc chương nào</option>
            {chapters.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Buổi học (để tính điểm theo buổi)">
          <Select
            key={klass.data ? 'ready' : 'loading'}
            name="sessionId"
            defaultValue={assignment?.sessionId ?? ''}
          >
            <option value="">Không thuộc buổi nào</option>
            {klass.data?.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Buổi {s.number}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tiêu đề">
          <Input name="title" required maxLength={150} defaultValue={assignment?.title} />
        </Field>
        <Field label="Hướng dẫn">
          <textarea
            name="instructions"
            rows={3}
            maxLength={5000}
            defaultValue={assignment?.instructions ?? ''}
            className={area}
          />
        </Field>
        <Field label="Hạn nộp" hint="Giờ Việt Nam. Nộp muộn vẫn được nhận và gắn cờ.">
          <Input
            name="dueAt"
            type="datetime-local"
            required={false}
            defaultValue={localFromInstant(assignment?.dueAt ?? null)}
          />
        </Field>
        <Field label="Số lần làm tối đa">
          <Input
            name="maxAttempts"
            type="number"
            min={1}
            max={10}
            required
            defaultValue={assignment?.maxAttempts ?? 1}
          />
        </Field>
        {kind === 'QUIZ' ? (
          <>
            <Field label="Thời gian làm bài (phút)" hint="Để trống nếu không giới hạn">
              <Input
                name="timeLimitMin"
                type="number"
                min={1}
                max={300}
                required={false}
                defaultValue={assignment?.timeLimitMin ?? ''}
              />
            </Field>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="shuffle" defaultChecked={assignment?.shuffle} />
              Xáo trộn thứ tự câu hỏi
            </label>
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium">Câu hỏi ({picked.length} đã chọn)</legend>
              {bank.isPending && <p className="text-sm text-muted-foreground">Đang tải câu hỏi…</p>}
              {bank.isError && <FormError message={bank.error.message} />}
              {bank.data?.items.filter((q) => q.active || picked.includes(q.id)).length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Khóa học chưa có câu hỏi trong ngân hàng.
                </p>
              )}
              <div className="max-h-48 overflow-y-auto">
                {bank.data?.items
                  .filter((q) => q.active || picked.includes(q.id))
                  .map((q) => (
                    <label key={q.id} className="flex min-h-11 items-start gap-2 py-1 text-sm">
                      <input
                        type="checkbox"
                        checked={picked.includes(q.id)}
                        onChange={() => toggle(q.id)}
                        className="mt-1"
                      />
                      <span>
                        {q.prompt}{' '}
                        <span className="text-muted-foreground">
                          ({QUESTION_KIND[q.kind]}, {q.points} điểm)
                        </span>
                      </span>
                    </label>
                  ))}
              </div>
            </fieldset>
          </>
        ) : (
          <>
            <RubricPicker courseId={courseId} onPick={setRubricText} />
            <Field
              label="Rubric"
              hint="Mỗi dòng một tiêu chí, dạng “Tên: điểm tối đa”. Để trống để dùng rubric mẫu (4 tiêu chí, 10 điểm)."
            >
              <textarea
                name="rubric"
                rows={4}
                value={rubricText}
                onChange={(e) => setRubricText(e.target.value)}
                className={area}
              />
            </Field>
            <SaveRubric courseId={courseId} criteria={parseRubric(rubricText)} />
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
