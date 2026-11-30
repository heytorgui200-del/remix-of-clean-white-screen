// Imagem do serviço: link manual do admin vence; senão, logo oficial da marca/app detectado no nome.
const logos: Array<[RegExp, string]> = [
  [/\bicloud\b/, 'icloud'], [/\b(apple|iphone|ipad|ios)\b/, 'apple'], [/\bsamsung\b/, 'samsung'],
  [/\b(xiaomi|redmi|poco|mi account|mi cloud)\b/, 'xiaomi'], [/\b(motorola|moto)\b/, 'motorola'], [/\bhonor\b/, 'honor'],
  [/\bhuawei\b/, 'huawei'], [/\boppo\b/, 'oppo'], [/\bvivo\b/, 'vivo'], [/\boneplus\b/, 'oneplus'], [/\blg\b/, 'lg'],
  [/\bnokia\b/, 'nokia'], [/\blenovo\b/, 'lenovo'], [/\basus\b/, 'asus'], [/\btiktok\b/, 'tiktok'], [/\binstagram\b/, 'instagram'],
  [/\bfacebook\b/, 'facebook'], [/\byoutube\b/, 'youtube'], [/\bwhatsapp\b/, 'whatsapp'], [/\b(google|frp)\b/, 'google'],
];
export function autoLogo(text: string): string | null {
  const t = text.toLowerCase();
  const slug = logos.find(([re]) => re.test(t))?.[1];
  return slug ? `https://cdn.simpleicons.org/${slug}` : null;
}
export function serviceImage(s: { image_url?: string | null; title: string; original_title?: string | null; brand?: string; subcategory?: string }) {
  if (s.image_url) return s.image_url;
  return autoLogo(`${s.brand && s.brand !== 'Multimarcas' ? s.brand : ''} ${s.subcategory ?? ''} ${s.original_title ?? ''} ${s.title}`);
}
