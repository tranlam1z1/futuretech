'use client';

import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';

/** Scanning it opens the public check page of this certificate. */
export function CertificateQr({ code }: { code: string }) {
  const image = useQuery({
    queryKey: ['certificate-qr', code],
    queryFn: () =>
      QRCode.toDataURL(`${window.location.origin}/certificates?code=${encodeURIComponent(code)}`),
    staleTime: Infinity,
  });
  if (!image.data) return null;
  // A data URL made here; next/image has nothing to optimise.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image.data} alt={`Mã QR tra cứu chứng chỉ ${code}`} width={120} height={120} />;
}
