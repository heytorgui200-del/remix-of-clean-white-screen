import { useState } from 'react';
import { serviceMonogram, type Service } from '@/lib/store';
import { serviceImage } from '@/lib/service-image';

/** Logo/imagem do serviço com volta para as iniciais se a imagem falhar. */
export function ServiceThumb({ service, className = '' }: { service: Service; className?: string }) {
  const src = serviceImage(service);
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img src={src} alt="" loading="lazy" decoding="async" width={48} height={48} className={`service-img ${className}`} onError={() => setFailed(true)} />;
  return <span className={`catalog-monogram ${className}`}>{serviceMonogram(service.title, service.brand)}</span>;
}
