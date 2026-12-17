'use client';

import { useT } from './locale';
import { Button, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { apiSend } from '../../lib/api-client';
import { today } from '../../lib/time';
import { captchaToken } from './captcha';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

function campaign(variant?: string) {
  const query = new URLSearchParams(window.location.search);
  const pick = (key: string) => query.get(`utm_${key}`)?.slice(0, 150) || undefined;
  return {
    source: pick('source'),
    medium: pick('medium'),
    campaign: pick('campaign'),
    content: [variant, pick('content')].filter(Boolean).join('|').slice(0, 150) || undefined,
    term: pick('term'),
  };
}

/** The sign-up form of the website. It becomes a lead for the branch the family picked. */
export function LeadForm({
  branches,
  programs = [],
  defaultProgram,
  slots = [],
  classes = [],
  defaultClass,
  quick = false,
  variant,
}: {
  branches: { code: string; name: string }[];
  programs?: string[];
  defaultProgram?: string;
  /** Open trial times of all branches; only the picked branch's are offered. */
  slots?: {
    id: string;
    branchCode: string;
    startsAt: string;
    title: string;
    teacherName: string | null;
  }[];
  /** Classes about to open in all branches; only the picked branch's are offered. */
  classes?: {
    id: string;
    className: string;
    courseName: string;
    branchCode: string;
    startDate: string;
    hasSeats: boolean;
  }[];
  defaultClass?: string;
  /** The short home-page variant: no email or question. */
  quick?: boolean;
  /** Which version of an A/B tested landing page the visitor saw. */
  variant?: string;
}) {
  const [branchCode, setBranchCode] = useState(
    classes.find((c) => c.id === defaultClass)?.branchCode ?? branches[0]?.code ?? '',
  );
  const [classId, setClassId] = useState(defaultClass ?? '');
  const opening = classes.filter((c) => c.branchCode === branchCode);
  // A class of another branch stays picked after the branch changes: ignore it then.
  const chosen = opening.find((c) => c.id === classId);
  const t = useT();
  const [teacher, setTeacher] = useState('');
  const atBranch = slots.filter((s) => s.branchCode === branchCode);
  const teachers = [...new Set(atBranch.flatMap((s) => s.teacherName ?? []))];
  // A teacher of another branch stays picked after the branch changes: ignore it then.
  const picked = teachers.includes(teacher) ? teacher : '';
  const open = atBranch.filter((s) => !picked || s.teacherName === picked);
  const send = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      apiSend('POST', '/public/leads', { ...body, captchaToken: await captchaToken() }, anything),
  });
  if (send.isSuccess) {
    return (
      <div role="status" className="space-y-1 rounded-md border border-border bg-surface p-4">
        <p>
          {t(
            'Cảm ơn bạn. Trung tâm sẽ liên hệ trong thời gian sớm nhất.',
            'Thank you. We will contact you soon.',
          )}
        </p>
        {chosen && (
          <p className="text-sm">
            {t('Đã nhận đăng ký lớp', 'We received your request for class')} {chosen.className} ·{' '}
            {branches.find((b) => b.code === branchCode)?.name}.{' '}
            {t(
              'Chỗ chỉ được giữ sau khi trung tâm xác nhận.',
              'The seat is held only after the centre confirms.',
            )}
          </p>
        )}
      </div>
    );
  }
  return (
    <form
      className="max-w-xl space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        send.mutate({
          branchCode: text(form, 'branchCode'),
          parentName: text(form, 'parentName'),
          phone: text(form, 'phone'),
          email: text(form, 'email'),
          childName: text(form, 'childName'),
          childBirthDate: text(form, 'childBirthDate'),
          childSchool: text(form, 'childSchool'),
          childGrade: text(form, 'childGrade'),
          program: text(form, 'program'),
          note: text(form, 'note'),
          trialSlotId: text(form, 'trialSlotId') || undefined,
          classId: chosen?.id,
          consent: true,
          website: text(form, 'website'),
          utm: campaign(variant),
        });
      }}
    >
      <FormError message={send.error?.message} />
      <Field label={t('Cơ sở', 'Branch')}>
        <Select
          name="branchCode"
          required
          value={branchCode}
          onChange={(event) => setBranchCode(event.target.value)}
        >
          {branches.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      {opening.length > 0 && !quick && (
        <Field label={t('Lớp muốn đăng ký', 'Class to join')}>
          <Select value={chosen?.id ?? ''} onChange={(event) => setClassId(event.target.value)}>
            <option value="">{t('Chưa chọn, cần tư vấn', 'Not sure, please advise')}</option>
            {opening.map((c) => (
              <option key={c.id} value={c.id}>
                {c.className} · {c.courseName} · {c.startDate.split('-').reverse().join('/')}
                {!c.hasSeats && t(' · danh sách chờ', ' · waiting list')}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {teachers.length > 0 && (
        <Field label={t('Giáo viên', 'Teacher')}>
          <Select value={picked} onChange={(event) => setTeacher(event.target.value)}>
            <option value="">{t('Bất kỳ giáo viên nào', 'Any teacher')}</option>
            {teachers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {open.length > 0 && (
        <Field label={t('Giờ học thử', 'Trial class time')}>
          <Select key={`${branchCode}-${picked}`} name="trialSlotId" defaultValue="">
            <option value="">{t('Liên hệ tôi để chọn giờ', 'Contact me to choose a time')}</option>
            {open.map((s) => (
              <option key={s.id} value={s.id}>
                {new Date(s.startsAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} ·{' '}
                {s.title}
                {s.teacherName && ` · ${s.teacherName}`}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label={t('Họ tên phụ huynh', 'Parent name')}>
        <Input name="parentName" required maxLength={100} autoComplete="name" />
      </Field>
      <Field label={t('Số điện thoại', 'Phone number')}>
        <Input name="phone" type="tel" required maxLength={20} autoComplete="tel" />
      </Field>
      {!quick && (
        <Field label="Email">
          <Input name="email" type="email" maxLength={254} autoComplete="email" />
        </Field>
      )}
      <Field label={t('Tên con', 'Child name')}>
        <Input name="childName" maxLength={100} />
      </Field>
      <Field
        label={t('Ngày sinh của con', "Child's date of birth")}
        hint={t('Để tư vấn lớp đúng độ tuổi', 'So we can suggest a class for their age')}
      >
        <Input name="childBirthDate" type="date" max={today()} />
      </Field>
      {!quick && (
        <>
          <Field label={t('Con đang học trường', "Child's school")}>
            <Input name="childSchool" maxLength={150} />
          </Field>
          <Field label={t('Lớp mấy', 'School grade')}>
            <Input name="childGrade" maxLength={20} />
          </Field>
        </>
      )}
      <Field label={t('Chương trình quan tâm', 'Course of interest')}>
        <Select name="program" defaultValue={defaultProgram ?? ''}>
          <option value="">{t('Chưa rõ, cần tư vấn', 'Not sure, please advise')}</option>
          {programs.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </Field>
      {!quick && (
        <Field label={t('Bạn muốn hỏi điều gì?', 'What would you like to ask?')}>
          <Input name="note" maxLength={1000} />
        </Field>
      )}
      {/* A trap for scripts: people never see it or fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>
          {t(
            'Tôi đồng ý để trung tâm liên hệ tư vấn qua số điện thoại hoặc email đã cung cấp.',
            'I agree to be contacted for advice by the phone number or email given.',
          )}
        </span>
      </label>
      <Button type="submit" disabled={send.isPending}>
        {t('Gửi đăng ký', 'Send')}
      </Button>
    </form>
  );
}
