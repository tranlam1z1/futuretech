import { Button, EmptyState } from '@futuretech/ui';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main>
      <h1 className="sr-only">Không tìm thấy trang</h1>
      <EmptyState
        title="Không tìm thấy trang"
        action={
          <Button asChild>
            <Link href="/">Về trang chủ</Link>
          </Button>
        }
      />
    </main>
  );
}
