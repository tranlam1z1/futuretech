import { CircleAlert, CircleCheck, Inbox, LoaderCircle, Lock, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button';
import { cn } from './cn';

interface StateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

function State({
  icon: Icon,
  iconClassName,
  role,
  title,
  description,
  action,
}: StateProps & { icon: LucideIcon; iconClassName?: string; role?: 'alert' | 'status' }) {
  return (
    <div role={role} className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <Icon aria-hidden className={cn('size-8 text-muted-foreground', iconClassName)} />
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}

export const LoadingState = ({ title = 'Đang tải dữ liệu…' }: { title?: string }) => (
  <State icon={LoaderCircle} iconClassName="motion-safe:animate-spin" role="status" title={title} />
);

export const EmptyState = (props: StateProps) => <State icon={Inbox} {...props} />;

export const SuccessState = (props: StateProps) => (
  <State icon={CircleCheck} iconClassName="text-success" role="status" {...props} />
);

export const NoPermissionState = (props: Partial<StateProps>) => (
  <State
    icon={Lock}
    title="Bạn không có quyền truy cập"
    description="Liên hệ quản trị viên nếu bạn cần quyền này."
    {...props}
  />
);

export const ErrorState = ({
  onRetry,
  title = 'Không tải được dữ liệu',
  ...props
}: Partial<StateProps> & { onRetry?: () => void }) => (
  <State
    icon={CircleAlert}
    iconClassName="text-destructive"
    role="alert"
    title={title}
    action={
      onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Thử lại
        </Button>
      )
    }
    {...props}
  />
);
