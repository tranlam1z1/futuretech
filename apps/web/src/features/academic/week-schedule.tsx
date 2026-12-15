'use client';

import { roomListSchema, sessionPageSchema, type SessionItem } from '@futuretech/contracts';
import { Button, ErrorState, Field, LoadingState, Select } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { addDays, rangeOfDays, today, weekStart } from '../../lib/time';
import { ScheduleList } from './schedule-list';

/** One week of sessions the account may see, with previous and next week. */
export function WeekSchedule({
  href,
  withRoomFilter = false,
}: {
  href: (session: SessionItem) => string;
  withRoomFilter?: boolean;
}) {
  const [start, setStart] = useState(() => weekStart(today()));
  const [roomId, setRoomId] = useState('');
  const { from, to } = rangeOfDays(start, 7);
  const rooms = useQuery({
    queryKey: ['rooms', 'all'],
    queryFn: () => apiGet('/rooms', roomListSchema),
    enabled: withRoomFilter,
  });
  const sessions = useQuery({
    queryKey: ['sessions', from, to, roomId],
    queryFn: () =>
      apiGet(
        `/sessions?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&pageSize=500${roomId ? `&roomId=${roomId}` : ''}`,
        sessionPageSchema,
      ),
  });
  const last = addDays(start, 6).split('-').reverse().join('/');
  const first = start.split('-').reverse().join('/');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Button variant="outline" onClick={() => setStart(addDays(start, -7))}>
          Tuần trước
        </Button>
        <Button variant="outline" onClick={() => setStart(weekStart(today()))}>
          Tuần này
        </Button>
        <Button variant="outline" onClick={() => setStart(addDays(start, 7))}>
          Tuần sau
        </Button>
        <p role="status" className="px-2 text-sm">
          {first} – {last}
        </p>
        {withRoomFilter && (
          <div className="w-48">
            <Field label="Phòng">
              <Select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                <option value="">Tất cả phòng</option>
                {rooms.data?.items.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}
      </div>
      {sessions.isPending && <LoadingState />}
      {sessions.isError && (
        <ErrorState description={sessions.error.message} onRetry={() => void sessions.refetch()} />
      )}
      {sessions.data && <ScheduleList sessions={sessions.data.items} href={href} />}
    </div>
  );
}
