'use client';

import { ErrorState } from '@futuretech/ui';

export default function Error({ reset }: { reset: () => void }) {
  return <ErrorState title="Có lỗi xảy ra" onRetry={reset} />;
}
