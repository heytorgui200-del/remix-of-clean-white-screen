import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { canSubmitReceipt, whatsappUrl, telegramUrl } from "@/lib/store";

const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

// Regras que o dono da loja definiu: comprovante só entra enquanto o pedido espera
// pagamento, e nenhum link de suporte aparece com os contatos de demonstração vazios.
describe("Regras da loja", () => {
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
