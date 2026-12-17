'use client';

import { Button, Card, ErrorState, LoadingState } from '@futuretech/ui';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useT } from '../site/locale';
import { ApiRequestError } from '../../lib/api-client';
import { landingFor } from '../../lib/landing';
import { CredentialsForm, PasswordChangeForm } from './forms';
import { useMe } from './use-me';
import { useSignOut } from './use-sign-out';

/** The server decides which step comes next; this only renders it. */
export function LoginFlow() {
  const router = useRouter();
  const t = useT();
  const me = useMe();
  const signOut = useSignOut();
  const landing = me.data?.nextStep === null ? landingFor(me.data.permissions) : null;

  useEffect(() => {
    if (landing) router.replace(landing);
  }, [landing, router]);

  if (me.isPending || landing) return <LoadingState />;
  if (me.isError) {
    const signedOut = me.error instanceof ApiRequestError && me.error.status === 401;
    return signedOut ? (
      <Card>
        <CredentialsForm />
      </Card>
    ) : (
      <Card>
        <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />
      </Card>
    );
  }

  return (
    <Card>
      {me.data.nextStep === 'PASSWORD_CHANGE' && <PasswordChangeForm />}
      <Button variant="outline" className="mt-3 w-full" onClick={() => void signOut()}>
        {t('Đăng xuất', 'Sign out')}
      </Button>
    </Card>
  );
}
