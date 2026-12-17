import { publicKeysSchema } from '@futuretech/contracts';
import { apiGet } from '../../lib/api-client';

interface Recaptcha {
  ready(run: () => void): void;
  execute(key: string, options: { action: string }): Promise<string>;
}

/**
 * Google's script is loaded only when a key is configured and only when the form is sent.
 * Any failure gives no token; the server decides what that means.
 */
export async function captchaToken(): Promise<string | undefined> {
  try {
    const key = (await apiGet('/public/keys', publicKeysSchema)).captcha;
    if (!key) return undefined;
    const scope = window as unknown as { grecaptcha?: Recaptcha };
    if (!scope.grecaptcha) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(key)}`;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('blocked'));
        document.head.appendChild(script);
      });
    }
    await new Promise<void>((resolve) => scope.grecaptcha!.ready(resolve));
    return await scope.grecaptcha!.execute(key, { action: 'lead' });
  } catch {
    return undefined;
  }
}
