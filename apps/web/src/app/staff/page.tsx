import { Card } from '@futuretech/ui';
import Link from 'next/link';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Khu vực nhân viên</h1>
      <Card>
        <p className="text-sm">
          Chọn nghiệp vụ ở thanh điều hướng. Tài khoản, cơ sở và nhật ký nằm tại{' '}
          <Link href="/staff/settings" className="font-medium text-primary underline">
            Cài đặt
          </Link>
          .
        </p>
      </Card>
    </>
  );
}
