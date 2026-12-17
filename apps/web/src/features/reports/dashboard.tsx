'use client';

import {
  branchPageSchema,
  channelReportSchema,
  consultantReportSchema,
  executiveDashboardSchema,
} from '@futuretech/contracts';
import {
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Select,
  Table,
} from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiGetAll } from '../../lib/api-client';
import { vnd } from '../billing/format';

const STAGES: Record<string, string> = {
  NEW: 'Mới',
  CONTACTED: 'Đã liên hệ',
  TRIAL_BOOKED: 'Hẹn học thử',
  TRIALED: 'Đã học thử',
  REGISTERED: 'Đã đăng ký',
  ENROLLED: 'Đã ghi danh',
  LOST: 'Mất',
};
const SOURCES: Record<string, string> = {
  WEBSITE: 'Website',
  MANUAL: 'Nhập tay',
  IMPORT: 'Nhập tệp',
  HOTLINE: 'Hotline',
  FACEBOOK: 'Facebook',
  ZALO: 'Zalo',
  TIKTOK: 'TikTok',
  REFERRAL: 'Giới thiệu',
  OTHER: 'Khác',
};

/** A missing value is "N/A": a zero denominator must not look like 0%. */
const pct = (value: number | null) => (value === null ? 'N/A' : `${value}%`);

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </Card>
  );
}

function Section<T>({
  query,
  children,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    error: Error | null;
    data?: T;
    refetch: () => unknown;
  };
  children: (data: T) => React.ReactNode;
}) {
  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        description={query.error?.message ?? 'Không tải được báo cáo'}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <>{children(query.data)}</>;
}

export function ExecutiveDashboard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [branchId, setBranchId] = useState('');
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (branchId) params.set('branchId', branchId);
  const q = params.toString() ? `?${params}` : '';

  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGetAll('/branches', branchPageSchema),
  });
  const summary = useQuery({
    queryKey: ['report', 'dashboard', q],
    queryFn: () => apiGet(`/reports/dashboard${q}`, executiveDashboardSchema),
  });
  const people = useQuery({
    queryKey: ['report', 'consultants', q],
    queryFn: () => apiGet(`/reports/consultants${q}`, consultantReportSchema),
  });
  const channels = useQuery({
    queryKey: ['report', 'channels', q],
    queryFn: () => apiGet(`/reports/channels${q}`, channelReportSchema),
  });

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Từ ngày">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Đến ngày">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Cơ sở">
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">Tất cả cơ sở của tôi</option>
              {(branches.data?.items ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Để trống ngày: 30 ngày gần nhất (giờ Việt Nam). Lead tính theo ngày tạo, không gồm lead đã
          gộp.
        </p>
      </Card>

      <Section query={summary}>
        {(d) => (
          <>
            <p className="text-sm text-muted-foreground">
              Kỳ báo cáo: {d.period.from} đến {d.period.to}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Lead mới" value={String(d.leads.total)} note={`${d.leads.lost} mất`} />
              <Kpi
                label="Tỷ lệ chuyển đổi"
                value={pct(d.leads.conversionRate)}
                note={`${d.leads.enrolled} ghi danh / ${d.leads.total} lead`}
              />
              <Kpi
                label="Sĩ số"
                value={pct(d.capacity.fillRate)}
                note={`${d.capacity.enrolled}/${d.capacity.seats} chỗ, ${d.capacity.classes} lớp`}
              />
              <Kpi
                label="Tái đăng ký"
                value={pct(d.renewal.rate)}
                note={`${d.renewal.renewed}/${d.renewal.base} học viên kết thúc khóa`}
              />
            </div>
            <Card>
              <p className="text-sm text-muted-foreground">Doanh thu</p>
              {d.revenue ? (
                <div className="mt-1 grid gap-2 sm:grid-cols-2">
                  <p>
                    Đã ký: <span className="font-medium">{vnd(d.revenue.contracted)}</span>
                  </p>
                  <p>
                    Đã thu (sau hoàn phí):{' '}
                    <span className="font-medium">{vnd(d.revenue.collected)}</span>
                  </p>
                </div>
              ) : (
                <>
                  <p className="font-medium">Chưa có dữ liệu</p>
                  <p className="text-xs text-muted-foreground">
                    Tài khoản này không có quyền xem tài chính.
                  </p>
                </>
              )}
            </Card>
            <Card>
              <h2 className="mb-2 text-lg font-medium">Phễu tuyển sinh</h2>
              <Table label="Phễu tuyển sinh" headers={['Bước', 'Số lead']}>
                {d.funnel.map((f) => (
                  <tr key={f.stage}>
                    <td>{STAGES[f.stage] ?? f.stage}</td>
                    <td>{f.count}</td>
                  </tr>
                ))}
              </Table>
            </Card>
            {d.byBranch.length > 0 && (
              <Card>
                <h2 className="mb-2 text-lg font-medium">Theo cơ sở</h2>
                <Table
                  label="Lead theo cơ sở"
                  headers={['Cơ sở', 'Lead', 'Ghi danh', 'Chuyển đổi']}
                >
                  {d.byBranch.map((b) => (
                    <tr key={b.branchId}>
                      <td>{b.name}</td>
                      <td>{b.leads}</td>
                      <td>{b.enrolled}</td>
                      <td>{pct(b.conversionRate)}</td>
                    </tr>
                  ))}
                </Table>
              </Card>
            )}
          </>
        )}
      </Section>

      <Section query={people}>
        {(d) => (
          <Card>
            <h2 className="mb-2 text-lg font-medium">Hiệu suất tư vấn viên</h2>
            {d.items.length === 0 ? (
              <EmptyState title="Chưa có lead trong kỳ" description="Đổi khoảng ngày để xem." />
            ) : (
              <Table
                label="Hiệu suất tư vấn viên"
                headers={['Tư vấn viên', 'Lead', 'Cuộc gọi', 'Ghi danh', 'Chuyển đổi', 'Doanh thu']}
              >
                {d.items.map((p) => (
                  <tr key={p.userId ?? 'none'}>
                    <td>{p.name}</td>
                    <td>{p.leads}</td>
                    <td>{p.calls}</td>
                    <td>{p.enrolled}</td>
                    <td>{pct(p.conversionRate)}</td>
                    <td>{p.revenue === null ? 'Chưa có dữ liệu' : vnd(p.revenue)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        )}
      </Section>

      <Section query={channels}>
        {(d) => (
          <Card>
            <h2 className="mb-1 text-lg font-medium">Hiệu quả kênh và chiến dịch</h2>
            <p className="mb-2 text-sm text-muted-foreground">
              Chi phí mỗi lead và CAC chưa tính được vì chưa ghi chi phí chiến dịch.
            </p>
            {d.bySource.length === 0 ? (
              <EmptyState title="Chưa có lead trong kỳ" description="Đổi khoảng ngày để xem." />
            ) : (
              <>
                <Table
                  label="Hiệu quả theo nguồn"
                  headers={['Nguồn', 'Lead', 'Ghi danh', 'Chuyển đổi', 'Chi phí/lead', 'CAC']}
                >
                  {d.bySource.map((s) => (
                    <tr key={s.name}>
                      <td>{SOURCES[s.name] ?? s.name}</td>
                      <td>{s.leads}</td>
                      <td>{s.enrolled}</td>
                      <td>{pct(s.conversionRate)}</td>
                      <td>N/A</td>
                      <td>N/A</td>
                    </tr>
                  ))}
                </Table>
                {d.byCampaign.length > 0 && (
                  <div className="mt-4">
                    <Table
                      label="Hiệu quả theo chiến dịch"
                      headers={['Chiến dịch (UTM)', 'Lead', 'Ghi danh', 'Chuyển đổi']}
                    >
                      {d.byCampaign.map((c) => (
                        <tr key={c.name}>
                          <td>{c.name}</td>
                          <td>{c.leads}</td>
                          <td>{c.enrolled}</td>
                          <td>{pct(c.conversionRate)}</td>
                        </tr>
                      ))}
                    </Table>
                  </div>
                )}
              </>
            )}
          </Card>
        )}
      </Section>
    </div>
  );
}
