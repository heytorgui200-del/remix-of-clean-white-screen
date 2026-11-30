import { supabase } from '@/integrations/supabase/client';

/** Envia uma imagem (só admin) e devolve um link de longa duração para usar como imagem do serviço. */
export async function uploadServiceImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  if (file.size > 3 * 1024 * 1024) throw new Error('Imagem maior que 3 MB.');
  const ext = (file.name.split('.').pop() ?? 'png').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'png';
  const path = `servicos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from('service-images').upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw new Error('Não foi possível enviar a imagem.');
  const signed = await supabase.storage.from('service-images').createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signed.error || !signed.data) throw new Error('Não foi possível gerar o link da imagem.');
  return signed.data.signedUrl;
}
