import { Card, EmptyState } from '@futuretech/ui';

export function PortalPlaceholder({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">{title}</h1>
      <Card>
        <EmptyState
          title="Chưa có chức năng"
          description={`Khu vực này được triển khai từ giai đoạn ${phase}. Hiện chưa có đăng nhập và chưa hiển thị dữ liệu thật.`}
        />
      </Card>
    </>
  );
}
