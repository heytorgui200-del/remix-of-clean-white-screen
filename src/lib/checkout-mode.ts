import type { Service } from './store';

export type CheckoutMode = 'aluguel' | 'remoto' | 'imei';

/** Decide which checkout station a service uses, from its category and title. */
export function checkoutMode(s: Pick<Service, 'category' | 'title'> & { original_title?: string | null }): CheckoutMode {
  const t = `${s.title} ${s.original_title ?? ''}`.toLowerCase();
  if (/ultra ?viewer|usb ?redirector|flexihub|anydesk|teamviewer|\bremote\b|remoto/.test(t)) return 'remoto';
  if (s.category === 'Aluguel de ferramentas') return 'aluguel';
  return 'imei';
}

/** Rental duration in hours read from the title, if any. */
export function rentalHours(title: string): number | null {
  const m = title.match(/(\d+)\s*(h|hr|hrs|hora|horas|hours?)\b/i);
  return m ? Number(m[1]) : null;
}

/** Luhn check for a 15-digit IMEI. */
export function isValidImei(value: string): boolean {
  if (!/^\d{15}$/.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(value[i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

const installers: [RegExp, string, string][] = [
  [/unlock ?tool/i, 'UnlockTool', 'https://unlocktool.net/'],
  [/chimera/i, 'Chimera Tool', 'https://chimeratool.com/'],
  [/pandora/i, 'Pandora Box', 'https://pandora.box/'],
  [/tsm ?tool/i, 'TSM Tool', 'https://tsmtool.com/'],
  [/griffin/i, 'Griffin Unlocker', 'https://griffin-unlocker.com/'],
  [/dft ?pro/i, 'DFT Pro', 'https://dftpro.com/'],
];

/** Official site of the rented tool, when known. */
export function toolInstaller(title: string): { name: string; url: string } | null {
  const hit = installers.find(([re]) => re.test(title));
  return hit ? { name: hit[1], url: hit[2] } : null;
}
