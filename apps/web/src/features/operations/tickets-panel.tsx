'use client';

import {
  TICKET_STATUSES,
  type TicketStatus,
  type TicketView,
  ticketListSchema,
  ticketViewSchema,
} from '@futuretech/contracts';
import { Button, EmptyState, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { useMe } from '../auth/use-me';
import { BranchField, cardClass, formText, Loaded, textareaClass } from './common';

const STATUS: Record<TicketStatus, string> = {
  OPEN: 'Mới',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
  CLOSED: 'Đã đóng',
};
const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

function Ticket({ ticket }: { ticket: TicketView }) {
  const client = useQueryClient();
  const me = useMe();
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const overdue =
    !!ticket.dueDate &&
    ticket.dueDate < today &&
    (ticket.status === 'OPEN' || ticket.status === 'IN_PROGRESS');
  const done = () => client.invalidateQueries({ queryKey: ['tickets'] });
  const update = useMutation({
    mutationFn: (
      change: Partial<Pick<TicketView, 'status' | 'urgent' | 'assigneeId' | 'dueDate'>>,
    ) =>
      apiSend(
        'PATCH',
        `/tickets/${ticket.id}`,
        {
          status: ticket.status,
          urgent: ticket.urgent,
          assigneeId: ticket.assigneeId,
          version: ticket.version,
          ...change,
        },
        ticketViewSchema,
      ),
    onSuccess: done,
  });
  const note = useMutation({
    mutationFn: (body: string) =>
      apiSend('POST', `/tickets/${ticket.id}/notes`, { body }, ticketViewSchema),
    onSuccess: done,
  });
  return (
    <li className={`${cardClass} space-y-2`}>
      <p className="font-medium">
        #{ticket.number} {ticket.subject}
        {ticket.urgent && <span className="ml-2 font-semibold">Khẩn</span>}
        {overdue && <span className="ml-2 font-semibold text-destructive">Quá hạn</span>}
      </p>
      <p className="whitespace-pre-line">{ticket.body}</p>
      <p className="text-muted-foreground">
        {STATUS[ticket.status]}
        {ticket.studentName ? ` · ${ticket.studentName}` : ''}
        {` · Người xử lý: ${ticket.assigneeName ?? 'chưa giao'}`}
        {` · ${new Date(ticket.createdAt).toLocaleString('vi-VN')}`}
      </p>
      <FormError message={update.error?.message ?? note.error?.message} />
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label={`Trạng thái #${ticket.number}`}
          value={ticket.status}
          disabled={update.isPending}
          onChange={(e) => update.mutate({ status: e.target.value as TicketStatus })}
        >
          {TICKET_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS[s]}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2">
          Hạn xử lý
          <Input
            type="date"
            value={ticket.dueDate ?? ''}
            disabled={update.isPending}
            onChange={(e) => update.mutate({ dueDate: e.target.value || null })}
          />
        </label>
        {me.data && ticket.assigneeId !== me.data.id && (
          <Button variant="outline" onClick={() => update.mutate({ assigneeId: me.data.id })}>
            Nhận xử lý
          </Button>
        )}
        <Button variant="outline" onClick={() => update.mutate({ urgent: !ticket.urgent })}>
          {ticket.urgent ? 'Bỏ đánh dấu khẩn' : 'Đánh dấu khẩn'}
        </Button>
      </div>
      {ticket.notes.map((n) => (
        <p key={n.id} className="border-l-2 border-border pl-2">
          <strong>{n.authorName}:</strong> {n.body}
        </p>
      ))}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          note.mutate(formText(new FormData(form), 'body'), { onSuccess: () => form.reset() });
        }}
      >
        <Input name="body" required maxLength={4000} aria-label="Ghi chú xử lý" />
        <Button type="submit" variant="outline" disabled={note.isPending}>
          Thêm ghi chú
        </Button>
      </form>
    </li>
  );
}

export function TicketsPanel() {
  const client = useQueryClient();
  const [status, setStatus] = useState('');
  const tickets = useQuery({
    queryKey: ['tickets', status],
    queryFn: () => apiGet(`/tickets${status ? `?status=${status}` : ''}`, ticketListSchema),
  });
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiSend('POST', '/tickets', body, anything),
    onSuccess: () => client.invalidateQueries({ queryKey: ['tickets'] }),
  });
  return (
    <div className="space-y-4">
      <details className={cardClass}>
        <summary className="min-h-11 cursor-pointer font-medium">Ghi nhận phản hồi mới</summary>
        <form
          className="space-y-3 pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            create.mutate(
              {
                branchId: formText(data, 'branchId'),
                subject: formText(data, 'subject'),
                body: formText(data, 'body'),
                urgent: data.get('urgent') === 'on',
              },
              { onSuccess: () => form.reset() },
            );
          }}
        >
          <FormError message={create.error?.message} />
          <BranchField />
          <Field label="Tiêu đề">
            <Input name="subject" required maxLength={150} />
          </Field>
          <Field label="Nội dung">
            <textarea name="body" required rows={4} maxLength={4000} className={textareaClass} />
          </Field>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="urgent" /> Khẩn
          </label>
          <Button type="submit" disabled={create.isPending}>
            Ghi nhận
          </Button>
        </form>
      </details>
      <div className="w-56">
        <Field label="Trạng thái">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Loaded query={tickets}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có phản hồi" />
          ) : (
            <ul className="space-y-3">
              {items.map((t) => (
                <Ticket key={t.id} ticket={t} />
              ))}
            </ul>
          )
        }
      </Loaded>
    </div>
  );
}
