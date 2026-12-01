import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { canSubmitReceipt, whatsappUrl, telegramUrl, catalogSettings, cheapestFirst } from "@/lib/store";

const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

// Regras que o dono da loja definiu: comprovante só entra enquanto o pedido espera
// pagamento, e nenhum link de suporte aparece com os contatos de demonstração vazios.
describe("Regras da loja", () => {
  it("mostra sempre os mais baratos primeiro, sem priorizar Brasil ou destaques", () => {
    const services = [
      { price_cents: 5000, region: 'Brasil', featured: true },
      { price_cents: 100, region: 'Global', featured: false },
      { price_cents: 600, region: 'Brasil', featured: false },
      { price_cents: 300, region: 'Global', featured: true },
    ];
    expect(cheapestFirst(services).map(s => s.price_cents)).toEqual([100, 300, 600, 5000]);
    expect(cheapestFirst(services.filter(s => s.region === 'Brasil')).map(s => s.price_cents)).toEqual([600, 5000]);
    expect(services.map(s => s.price_cents)).toEqual([5000, 100, 600, 300]);
  });
  it("mantém o catálogo em modo teste quando um remix não tem configurações", () => {
    const settings = catalogSettings(null);
    expect(settings.demo_mode).toBe(true);
    expect(settings.pix_key).toBe('CHAVE-PIX-TESTE');
    expect(settings.usd_rate).toBe(6);
    expect(settings.default_margin_pct).toBe(30);
  });

  it("preserva as configurações existentes em vez de substituir pelo padrão", () => {
    const saved = { ...catalogSettings(null), pix_key: 'saved-key', demo_mode: false };
    expect(catalogSettings(saved)).toBe(saved);
  });
  it("aceita comprovante apenas enquanto o pedido aguarda pagamento", () => {
    expect(canSubmitReceipt({ status: "aguardando_pagamento" })).toBe(true);
    expect(canSubmitReceipt({ status: "em_analise" })).toBe(false);
    expect(canSubmitReceipt({ status: "em_andamento" })).toBe(false);
    expect(canSubmitReceipt({ status: "concluido" })).toBe(false);
    expect(canSubmitReceipt({ status: "cancelado" })).toBe(false);
  });

  it("não monta link de WhatsApp sem número preenchido", () => {
    expect(whatsappUrl("", "oi")).toBeNull();
    expect(whatsappUrl("11999999999", "oi")).toContain("wa.me/11999999999");
  });

  it("não monta link de Telegram sem usuário válido", () => {
    expect(telegramUrl("")).toBeNull();
    expect(telegramUrl("@quebroufrp")).toBe("https://t.me/quebroufrp");
  });
});

// Quem abre /admin, /minha-conta ou a página do pedido passa antes pelo bloqueio de sessão.
describe("Áreas protegidas", () => {
  const guarded = ["/admin", "/minha-conta", "/pedido/263dd461-ee62-4fe4-9d5d-a82b50460495"];

  it.each(guarded)("usa o bloqueio de sessão em %s", (path) => {
    const matches = router.matchRoutes(path);
    expect(matches.some((m) => String(m.routeId).includes("_authenticated"))).toBe(true);
  });

  it("deixa /auth e / acessíveis sem sessão", () => {
    for (const path of ["/auth", "/"]) {
      const matches = router.matchRoutes(path);
      expect(matches.some((m) => String(m.routeId).includes("_authenticated"))).toBe(false);
    }
  });
});

import { canPayWithWallet, canSubmitTopupReceipt, topupSchema } from "@/lib/store";

describe("Carteira", () => {
  it("só paga com saldo quando ele cobre o preço", () => {
    expect(canPayWithWallet(5000, 4500)).toBe(true);
    expect(canPayWithWallet(5000, 5000)).toBe(true);
    expect(canPayWithWallet(4499, 4500)).toBe(false);
  });
  it("aceita recarga entre R$ 5,00 e R$ 10.000,00", () => {
    expect(topupSchema.safeParse({ amountCents: 499 }).success).toBe(false);
    expect(topupSchema.safeParse({ amountCents: 500 }).success).toBe(true);
    expect(topupSchema.safeParse({ amountCents: 1000001 }).success).toBe(false);
  });
  it("aceita comprovante de recarga só enquanto aguarda o PIX", () => {
    expect(canSubmitTopupReceipt({ status: "aguardando_pagamento" })).toBe(true);
    expect(canSubmitTopupReceipt({ status: "aprovado" })).toBe(false);
  });
});

import { priceCents, categorizeService, detectBrand } from '@/lib/gsm-mapping';
describe('preço GSMServices', () => {
  it('US$ 0,80 × R$ 6,00 com 25% de margem = R$ 6,00', () => { expect(priceCents(0.8, 6, 25)).toBe(600); });
  it('US$ 20 × R$ 6,00 com 25% = R$ 150,00', () => { expect(priceCents(20, 6, 25)).toBe(15000); });
  it('preço mínimo é R$ 1,00', () => { expect(priceCents(0.01, 6, 25)).toBe(100); });
  it('margem própria de 50% substitui a padrão', () => { expect(priceCents(10, 6, 50)).toBe(9000); });
});
describe('organização do catálogo', () => {
  it('aluguel por horas vira Aluguel', () => { expect(categorizeService('UnlockTool 6 Hours Rent', 'GSM TOOLS RENT', 'SERVER')).toBe('Aluguel'); });
  it('FRP Honor vira FRP com marca Honor', () => { expect(categorizeService('HONOR FRP KEY', 'HONOR SERVICES', 'IMEI')).toBe('FRP'); expect(detectBrand('HONOR FRP KEY', '')).toBe('Honor'); });
});

import { categorySlug, effectivePriceCents, roundCents } from '@/lib/gsm-mapping';
describe('fase 1: categorias e preço', () => {
  it('categoriza por palavras-chave e manda o resto para revisão', () => {
    expect(categorySlug('Samsung FRP Remove via TeamViewer')).toBe('frp');
    expect(categorySlug('Apizu MDM Tool 3 Months Activation')).toBe('mdm');
    expect(categorySlug('iPhone ECID Register')).toBe('icloud');
    expect(categorySlug('Something completely different')).toBe('nao-categorizado');
    expect(categorySlug('iPad A7 auto reply 24 Hours Warranty')).not.toBe('aluguel');
    expect(categorySlug('Rent Octoplus Samsung (Rental Time: 1 Hour)')).toBe('aluguel');
  });
  const base = { cost: 10, manual: null, rate: 6, defaultMargin: 25, rounding: 'none' };
  it('margem do serviço vence a da categoria, que vence a global', () => {
    expect(effectivePriceCents({ ...base, serviceMargin: 50, categoryMargin: 40 })).toBe(9000);
    expect(effectivePriceCents({ ...base, serviceMargin: null, categoryMargin: 40 })).toBe(8400);
    expect(effectivePriceCents({ ...base, serviceMargin: null, categoryMargin: null })).toBe(7500);
  });
  it('preço manual vence qualquer margem', () => {
    expect(effectivePriceCents({ ...base, manual: 1990, serviceMargin: 50, categoryMargin: 40 })).toBe(1990);
  });
  it('arredonda para ,90 ou real inteiro', () => {
    expect(roundCents(7512, '90')).toBe(7590);
    expect(roundCents(7512, 'inteiro')).toBe(7600);
    expect(roundCents(7512, 'none')).toBe(7512);
  });
});

import { detectRegion, detectTool, mainCategorySlug } from '@/lib/gsm-mapping';
describe('taxonomia de 3 categorias', () => {
  it('separa aluguel, créditos e IMEI', () => {
    expect(mainCategorySlug('Rent Octoplus Samsung (Rental Time: 1 Hour)', '', 'IMEI')).toBe('aluguel-ferramentas');
    expect(mainCategorySlug('Alien Tool 3 Months Activation', '', 'SERVER')).toBe('creditos-ferramentas');
    expect(mainCategorySlug('Samsung FRP Remove', 'Samsung', 'IMEI')).toBe('servicos-imei');
  });
  it('subcategoria de ferramenta e região Brasil', () => {
    expect(detectTool('Rent Octoplus Samsung')).toBe('Octoplus');
    expect(detectRegion('Motorola Claro Brasil Unlock')).toBe('Brasil');
    expect(detectRegion('Canada Bell iPhone Unlock')).toBe('Canadá');
  });
});

import { cheapestFirst as order } from "@/lib/store";
describe("store priority", () => {
  it("rentals first, then FRP, MDM, PayJoy, IMEI; cheapest inside each group", () => {
    const list = [
      { id: "imei", category: "Serviços IMEI", title: "Consulta", price_cents: 100 },
      { id: "payjoy", category: "Serviços IMEI", title: "PayJoy remove", price_cents: 200 },
      { id: "mdm", category: "Serviços IMEI", title: "MDM Samsung", price_cents: 300 },
      { id: "frp", category: "Serviços IMEI", title: "FRP Motorola", price_cents: 400 },
      { id: "rent2", category: "Aluguel de ferramentas", title: "UnlockTool 6h", price_cents: 900 },
      { id: "rent1", category: "Aluguel de ferramentas", title: "TSM 2h", price_cents: 500 },
    ];
    expect(order(list).map(s => s.id)).toEqual(["rent1", "rent2", "frp", "mdm", "payjoy", "imei"]);
  });
});
