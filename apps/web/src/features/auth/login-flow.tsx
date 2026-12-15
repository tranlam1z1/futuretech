'use client';

import { Button, Card, ErrorState, LoadingState } from '@futuretech/ui';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ApiRequestError } from '../../lib/api-client';
import { landingFor } from '../../lib/landing';
import { CredentialsForm, MfaVerifyForm, PasswordChangeForm } from './forms';
import { MfaEnroll } from './mfa-enroll';
import { useMe } from './use-me';
import { useSignOut } from './use-sign-out';

const STEPS = {
  MFA_VERIFY: MfaVerifyForm,
  PASSWORD_CHANGE: PasswordChangeForm,
  MFA_ENROLL: MfaEnroll,
};

/** The server decides which step comes next; this only renders it. */
export function LoginFlow() {
  const router = useRouter();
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

  const Step = me.data.nextStep && STEPS[me.data.nextStep];
  return (
    <Card>
      {Step && <Step />}
      <Button variant="outline" className="mt-3 w-full" onClick={() => void signOut()}>
        Đăng xuất
      </Button>
    </Card>
  );
}
