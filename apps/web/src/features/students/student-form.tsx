'use client';

import {
  branchPageSchema,
  studentSchema,
  type StudentDetail,
  type StudentView,
} from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';

/** shortcut: the first 100 branches fill the picker; add search when there are more. */
export const useBranches = () =>
  useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGet('/branches?pageSize=100', branchPageSchema),
  });

/** Creates a profile, or edits `student`. Inputs keep their values when the server refuses. */
export function StudentDialog({
  student,
  onClose,
  onSaved,
}: {
  student?: StudentDetail;
  onClose: () => void;
  onSaved: (saved: StudentView) => void;
}) {
  const branches = useBranches();
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? '').trim();
      const body = {
        name: text('name'),
        birthDate: text('birthDate'),
        school: text('school'),
        grade: text('grade'),
        interests: text('interests'),
        abilities: text('abilities'),
        branchId: text('branchId'),
      };
      return student
        ? apiSend(
            'PATCH',
            `/students/${student.id}`,
            { ...body, active: form.has('active'), version: student.version },
            studentSchema,
          )
        : apiSend('POST', '/students', body, studentSchema);
    },
    onSuccess: onSaved,
  });
  const options = (branches.data?.items ?? []).filter((b) => b.active);

  return (
    <Dialog title={student ? `Sửa hồ sơ ${student.name}` : 'Thêm học viên'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Họ tên">
          <Input name="name" required maxLength={100} defaultValue={student?.name} />
        </Field>
        <Field label="Ngày sinh">
          <Input name="birthDate" type="date" required defaultValue={student?.birthDate} />
        </Field>
        <Field label="Cơ sở chính">
          {/* Re-mounted once branches arrive, so the current one is selected. */}
          <Select
            key={options.length}
            name="branchId"
            required
            defaultValue={student?.branchId ?? ''}
          >
            <option value="">Chọn cơ sở</option>
            {options.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Trường">
            <Input name="school" maxLength={500} defaultValue={student?.school ?? ''} />
          </Field>
          <Field label="Lớp ở trường">
            <Input name="grade" maxLength={30} defaultValue={student?.grade ?? ''} />
          </Field>
        </div>
        <Field label="Sở thích">
          <Input name="interests" maxLength={500} defaultValue={student?.interests ?? ''} />
        </Field>
        <Field label="Năng lực">
          <Input name="abilities" maxLength={500} defaultValue={student?.abilities ?? ''} />
        </Field>
        {student && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={student.active} />
            Đang theo học (bỏ chọn để ngừng hồ sơ và thu hồi đăng nhập)
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {student ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
