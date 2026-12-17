import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'FutureTech', template: '%s · FutureTech' },
  description: 'Đào tạo công nghệ, lập trình và Robotics cho trẻ em',
  // Pages with their own openGraph replace this; the rest still get a share card.
  openGraph: { siteName: 'FutureTech', type: 'website', locale: 'vi_VN' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
