'use client';

import { siteSettingsViewSchema } from '@futuretech/contracts';
import { Button, ErrorState, Field, FormError, Input, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';

const menuText = (menu: { label: string; path: string }[]) =>
  menu.map((m) => `${m.label} | ${m.path}`).join('\n');
const parseMenu = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label = '', path = ''] = line.split('|').map((part) => part.trim());
      return { label, path };
    });
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

/** Brand, contact details, menu, footer and tracking ids of the public website. */
export function SiteSettingsForm() {
  const client = useQueryClient();
  const site = useQuery({
    queryKey: ['site'],
    queryFn: () => apiGet('/public/site', siteSettingsViewSchema),
  });
  const save = useMutation({
    mutationFn: (body: object) => apiSend('PUT', '/cms/site', body, siteSettingsViewSchema),
    onSuccess: (next) => client.setQueryData(['site'], next),
  });
  if (site.isPending) return <LoadingState />;
  if (site.isError)
    return <ErrorState description={site.error.message} onRetry={() => void site.refetch()} />;
  const { settings: s, version } = site.data;
  return (
    <form
      key={version}
      className="max-w-2xl space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        save.mutate({
          version,
          settings: {
            brandName: text(f, 'brandName'),
            tagline: text(f, 'tagline'),
            phone: text(f, 'phone'),
            email: text(f, 'email'),
            address: text(f, 'address'),
            mapUrl: text(f, 'mapUrl'),
            social: {
              facebook: text(f, 'facebook'),
              youtube: text(f, 'youtube'),
              zalo: text(f, 'zalo'),
              tiktok: text(f, 'tiktok'),
              messenger: text(f, 'messenger'),
            },
            menu: parseMenu(text(f, 'menu')),
            footerText: text(f, 'footerText'),
            tracking: {
              ga4: text(f, 'ga4'),
              gtm: text(f, 'gtm'),
              metaPixel: text(f, 'metaPixel'),
              tiktokPixel: text(f, 'tiktokPixel'),
              googleVerification: text(f, 'googleVerification'),
            },
          },
        });
      }}
    >
      <FormError message={save.error?.message} />
      {save.isSuccess && (
        <p role="status" className="text-sm">
          Đã lưu cấu hình.
        </p>
      )}
      <Field label="Tên thương hiệu">
        <Input name="brandName" required maxLength={60} defaultValue={s.brandName} />
      </Field>
      <Field label="Khẩu hiệu">
        <Input name="tagline" maxLength={150} defaultValue={s.tagline ?? ''} />
      </Field>
      <Field label="Điện thoại">
        <Input name="phone" maxLength={30} defaultValue={s.phone ?? ''} />
      </Field>
      <Field label="Email liên hệ">
        <Input name="email" maxLength={120} defaultValue={s.email ?? ''} />
      </Field>
      <Field label="Địa chỉ">
        <Input name="address" maxLength={250} defaultValue={s.address ?? ''} />
      </Field>
      <Field label="Bản đồ (https)">
        <Input name="mapUrl" maxLength={300} defaultValue={s.mapUrl ?? ''} />
      </Field>
      {(['facebook', 'youtube', 'zalo', 'tiktok', 'messenger'] as const).map((name) => (
        <Field key={name} label={`Liên kết ${name} (https)`}>
          <Input name={name} maxLength={300} defaultValue={s.social[name] ?? ''} />
        </Field>
      ))}
      <div className="space-y-1">
        <label htmlFor="site-menu" className="block text-sm font-medium">
          Menu
        </label>
        <textarea
          id="site-menu"
          name="menu"
          defaultValue={menuText(s.menu)}
          className="min-h-28 w-full rounded-md border border-border bg-surface p-2 text-sm"
          aria-describedby="site-menu-hint"
        />
        <p id="site-menu-hint" className="text-sm text-muted-foreground">
          Mỗi dòng một mục: Tên | /đường-dẫn. Tối đa 8 mục, chỉ đường dẫn trong website.
        </p>
      </div>
      <Field label="Chân trang">
        <Input name="footerText" maxLength={500} defaultValue={s.footerText ?? ''} />
      </Field>
      <fieldset className="space-y-3">
        <legend className="font-medium">Theo dõi truy cập</legend>
        <p className="text-sm text-muted-foreground">
          Chỉ nạp khi khách đồng ý cookie. Để trống nếu không dùng.
        </p>
        <Field label="Mã GA4">
          <Input name="ga4" defaultValue={s.tracking.ga4 ?? ''} />
        </Field>
        <Field label="Mã GTM">
          <Input name="gtm" defaultValue={s.tracking.gtm ?? ''} />
        </Field>
        <Field label="Mã Meta Pixel">
          <Input name="metaPixel" defaultValue={s.tracking.metaPixel ?? ''} />
        </Field>
        <Field label="Mã TikTok Pixel">
          <Input name="tiktokPixel" defaultValue={s.tracking.tiktokPixel ?? ''} />
        </Field>
        <Field label="Mã xác minh Google Search Console">
          <Input name="googleVerification" defaultValue={s.tracking.googleVerification ?? ''} />
        </Field>
      </fieldset>
      <Button type="submit" disabled={save.isPending}>
        Lưu cấu hình
      </Button>
    </form>
  );
}
