'use client';

import { useState } from 'react';

import {
  achievementsSchema,
  childFeesSchema,
  childRecordSchema,
  materialsSchema,
  openedSchema,
  surveyListSchema,
} from '@futuretech/contracts';
import { Button, EmptyState, Field, FormError, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiAction, apiGet, apiSend } from '../../lib/api-client';
import { Suggestions } from '../learning/learning-panels';
import { cardClass, formText, Loaded, textareaClass } from '../operations/common';

const money = (value: number) => `${value.toLocaleString('vi-VN')} đ`;
const when = (iso: string) => new Date(iso).toLocaleDateString('vi-VN');
const METHOD: Record<string, string> = {
  CASH: 'Tiền mặt',
  TRANSFER: 'Chuyển khoản',
  OTHER: 'Khác',
};
const PRESENCE: Record<string, string> = {
  PRESENT: 'Có mặt',
  LATE: 'Đi muộn',
  ABSENT_EXCUSED: 'Vắng có phép',
  ABSENT_UNEXCUSED: 'Vắng',
  EXPECTED: 'Đã đăng ký học bù',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 space-y-3" aria-label={title}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Image files of a lesson, one at a time in their order: the assembly steps of a model. */
function Steps({ entries, base }: { entries: { id: string; title: string }[]; base: string }) {
  const [step, setStep] = useState<number>();
  const current = step === undefined ? undefined : entries[step];
  const picture = useQuery({
    queryKey: ['me', 'step', base, current?.id],
    queryFn: () => apiSend('POST', `${base}/${current!.id}/open`, {}, openedSchema),
    enabled: !!current,
    // The link is short-lived but outlives looking at one step.
    staleTime: 60_000,
  });
  if (!current || step === undefined) {
    return (
      <Button variant="outline" onClick={() => setStep(0)}>
        Xem hướng dẫn từng bước ({entries.length})
      </Button>
    );
  }
  return (
    <figure className="space-y-2">
      <figcaption className="font-medium" aria-live="polite">
        Bước {step + 1}/{entries.length}: {current.title}
      </figcaption>
      <FormError message={picture.error?.message} />
      {picture.data && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.data.url} alt={current.title} className="max-h-[70dvh] max-w-full" />
      )}
      <div className="flex gap-2">
        <Button variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Bước trước
        </Button>
        <Button disabled={step === entries.length - 1} onClick={() => setStep(step + 1)}>
          Bước sau
        </Button>
        <Button variant="outline" onClick={() => setStep(undefined)}>
          Đóng
        </Button>
      </div>
    </figure>
  );
}

export function Materials() {
  const materials = useQuery({
    queryKey: ['me', 'materials'],
    queryFn: () => apiGet('/me/student/materials', materialsSchema),
  });
  const open = useMutation({
    mutationFn: (path: string) => apiSend('POST', path, {}, openedSchema),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  return (
    <Section title="Học liệu các buổi đã học">
      <FormError message={open.error?.message} />
      <Loaded query={materials}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có học liệu" />
          ) : (
            <ul className="space-y-2">
              {items.map((s) => (
                <li key={s.sessionId} className={`${cardClass} space-y-2`}>
                  <p className="font-medium">
                    {s.className} · Buổi {s.number} ({when(s.startsAt)}): {s.title}
                  </p>
                  {!!s.parts?.length && (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-2">
                        Danh sách linh kiện ({s.parts.length})
                      </summary>
                      <ul className="list-disc pl-5 text-sm">
                        {s.parts.map((part, index) => (
                          <li key={index}>{part}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {s.entries.map((e) => (
                      <Button
                        key={e.id}
                        variant="outline"
                        disabled={open.isPending}
                        onClick={() =>
                          open.mutate(`/me/student/materials/${s.sessionId}/items/${e.id}/open`)
                        }
                      >
                        Mở {e.title}
                      </Button>
                    ))}
                  </div>
                  {s.entries.filter((e) => e.mimeType?.startsWith('image/')).length > 1 && (
                    <Steps
                      entries={s.entries.filter((e) => e.mimeType?.startsWith('image/'))}
                      base={`/me/student/materials/${s.sessionId}/items`}
                    />
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Section>
  );
}

export function AchievementsView({ base }: { base: string }) {
  const data = useQuery({
    queryKey: ['achievements', base],
    queryFn: () => apiGet(`${base}/achievements`, achievementsSchema),
  });
  return (
    <Section title="Hồ sơ năng lực">
      <Loaded query={data}>
        {(a) => (
          <div className={`${cardClass} space-y-2`}>
            <p className="font-medium">
              Cấp {a.level} · {a.points} điểm · {a.attended} buổi đã học
            </p>
            <p>Chuỗi tuần đi học liên tục: {a.streakWeeks}</p>
            {a.missions.map((m) => (
              <p key={m.name}>
                {m.done ? '✓' : '○'} {m.name}
              </p>
            ))}
            <p>Khóa đã hoàn thành: {a.completedCourses?.join(', ') || 'chưa có'}</p>
            <p>Huy hiệu: {a.badges.map((b) => b.name).join(', ') || 'chưa có'}</p>
            {a.projects.map((p, index) => (
              <p key={index}>
                Dự án: {p.title}
                {p.score !== null && ` · ${p.score} điểm`}
                {p.link?.startsWith('https://') && (
                  <>
                    {' · '}
                    <a
                      href={p.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline"
                    >
                      Xem sản phẩm
                    </a>
                  </>
                )}
              </p>
            ))}
            {a.certificates.map((c) => (
              <p key={c.code}>
                Chứng chỉ {c.courseName} ({when(c.issuedAt)}):{' '}
                <a href={`/certificates?code=${c.code}`} className="text-primary underline">
                  {c.code}
                </a>
              </p>
            ))}
          </div>
        )}
      </Loaded>
    </Section>
  );
}

function Fees({ base }: { base: string }) {
  const fees = useQuery({
    queryKey: ['fees', base],
    queryFn: () => apiGet(`${base}/fees`, childFeesSchema),
  });
  return (
    <Section title="Học phí">
      <Loaded query={fees}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có hợp đồng học phí" />
          ) : (
            <ul className="space-y-2">
              {items.map((c) => (
                <li key={c.contractNumber} className={cardClass}>
                  <p className="font-medium">
                    Hợp đồng #{c.contractNumber}: {c.planName} · {money(c.total)}
                  </p>
                  {c.instalments.map((i) => (
                    <p key={i.seq}>
                      Đợt {i.seq}, hạn {i.dueDate}: {money(i.amount)}, đã đóng {money(i.paid)}
                      {i.paid < i.amount && `, còn ${money(i.amount - i.paid)}`}
                    </p>
                  ))}
                  {!!c.receipts?.length && (
                    <details>
                      <summary className="min-h-11 cursor-pointer">Lịch sử giao dịch</summary>
                      {c.receipts.map((p) => (
                        <p key={p.number}>
                          Phiếu #{p.number} · {when(p.receivedAt)} ·{' '}
                          {p.kind === 'PAYMENT' ? 'Thu' : 'Hoàn'} {money(p.amount)} ·{' '}
                          {METHOD[p.method] ?? p.method}
                        </p>
                      ))}
                    </details>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Section>
  );
}

function Record_({ base }: { base: string }) {
  const record = useQuery({
    queryKey: ['record', base],
    queryFn: () => apiGet(`${base}/record`, childRecordSchema),
  });
  return (
    <Section title="Điểm danh và bài đã nộp">
      <Loaded query={record}>
        {({ attendance, work }) => (
          <div className="space-y-2">
            <div className={cardClass}>
              {attendance.length === 0 && <p>Chưa có điểm danh.</p>}
              {attendance.map((a, index) => (
                <p key={index}>
                  {when(a.startsAt)} · {a.className}, buổi {a.number}:{' '}
                  {PRESENCE[a.status] ?? a.status}
                </p>
              ))}
            </div>
            {work.map((w, index) => (
              <div key={index} className={cardClass}>
                <p className="font-medium">
                  {w.title} · {w.className}
                </p>
                <p>
                  Nộp {when(w.submittedAt)}
                  {w.late && ' (muộn)'}
                </p>
                {w.text && <p className="whitespace-pre-line">{w.text}</p>}
                {w.link?.startsWith('https://') && (
                  <a
                    href={w.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    Xem sản phẩm
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </Loaded>
    </Section>
  );
}

function Survey({ base }: { base: string }) {
  const send = useMutation({
    mutationFn: (body: object) => apiAction(`${base}/survey`, body),
  });
  return (
    <Section title="Đánh giá và đăng ký học tiếp">
      {send.isSuccess ? (
        <p role="status">Cảm ơn bạn. Trung tâm đã nhận phản hồi.</p>
      ) : (
        <form
          className={`${cardClass} space-y-3`}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            send.mutate({
              rating: Number(formText(data, 'rating')),
              comment: formText(data, 'comment') || null,
              wantsReenroll: data.get('wantsReenroll') === 'on',
              recommend: data.get('recommend') ? Number(data.get('recommend')) : null,
            });
          }}
        >
          <FormError message={send.error?.message} />
          <Field label="Mức hài lòng">
            <Select name="rating" defaultValue="5">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}/5
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Khả năng giới thiệu trung tâm cho người quen (0–10)">
            <Select name="recommend" defaultValue="">
              <option value="">Không trả lời</option>
              {Array.from({ length: 11 }, (_, n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Góp ý">
            <textarea name="comment" rows={3} maxLength={2000} className={textareaClass} />
          </Field>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="wantsReenroll" /> Muốn đăng ký khóa tiếp theo
          </label>
          <Button type="submit" disabled={send.isPending}>
            Gửi
          </Button>
        </form>
      )}
    </Section>
  );
}

export function ChildExtras({ childId }: { childId: string }) {
  const base = `/me/children/${childId}`;
  return (
    <>
      <Record_ base={base} />
      <AchievementsView base={base} />
      <Fees base={base} />
      <Suggestions base={base} />
      <Survey base={base} />
    </>
  );
}

export function SurveyList() {
  const surveys = useQuery({
    queryKey: ['surveys'],
    queryFn: () => apiGet('/surveys', surveyListSchema),
  });
  return (
    <Section title="Khảo sát hài lòng">
      <Loaded query={surveys}>
        {({ average, count, nps, items }) => (
          <div className="space-y-2">
            <p className="text-sm">
              {count} phản hồi · trung bình {average === null ? 'N/A' : average.toFixed(1)}/5 · NPS{' '}
              {nps ?? 'N/A'}
            </p>
            {items.map((s) => (
              <p key={s.id} className={cardClass}>
                <strong>{s.studentName}</strong> · {s.rating}/5 · {when(s.createdAt)}
                {s.wantsReenroll && ' · muốn học tiếp'}
                {s.comment && ` · ${s.comment}`}
              </p>
            ))}
          </div>
        )}
      </Loaded>
    </Section>
  );
}
