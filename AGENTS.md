<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
## Application architecture
- Use the shared cheapestFirst helper (priority tier, then price) after storefront filtering and before pagination so all catalog views follow the same ordering.
- Keep public catalog reads in a public server function and authenticated order/admin operations behind generated auth middleware; this prevents private data from leaking during SSR.
- Treat missing catalog settings as a safe demo-mode default without writing during reads; empty remixes must render while genuine query errors remain visible in server logs.
- Use the database order RPC to snapshot service price and delivery time atomically; client-supplied amounts are never trusted.
- Keep role membership in the protected role table and verify it on every administrative mutation; no browser value grants administrator access.
- No payment receipts: manual top-ups, receipt uploads and manual top-up approval are disabled in server functions and DB grants; balance enters only via confirmed AbacatePay PIX, so nothing user-supplied can credit money.
- Keep provider calls server-only and preserve demonstration mode and payment confirmation before dispatch; connecting a supplier must not enable paid orders.
- Define visual tokens and reusable layout classes in the global stylesheet; controls use the shared Button component.
- Mount StoreShell once in the root layout (except the standalone auth screen); leaf routes must not duplicate it so navigation survives every page transition.
- Order screens refresh authenticated read queries while visible, and consult the supplier only through the explicit existing status action; this keeps delivery current without background supplier charges or fabricated progress.
- Keep OAuth return intent in same-origin session storage and validate internal paths with safeReturnPath; this preserves a selected service without allowing redirects off-site.
- Use CopyValue for delivery clipboard actions and render provider results as plain text; this centralizes error feedback and never invents credential fields from supplier output.

- GSM Global Server Fusion calls live only in gsm-provider.server.ts through the linked connector gateway with direct form parameters and LIST response normalization; dispatch stays in store.dispatch.server.ts and mapping/pricing rules stay pure so credentials remain server-only and provider formats are testable.
- Sync and price recalculation run as admin-checked DB functions; dispatch claims a never-submitted wallet order once, refunds only explicit non-acceptance, and quarantines ambiguous failures without retries to avoid duplicate supplier charges.
- Read full service catalogs through stable paginated ranges in store.server.ts for both public and admin views; single Data API reads silently truncate large supplier catalogs.

- Catalog sync (manual and the 6-hour cron route) lives in catalog-sync.server.ts using the privileged client after caller verification; new supplier services enter inactive, and fields listed in services.locked_fields are never overwritten so admin edits survive syncs.
- Titles are translated once per original title in bounded AI batches (translated_at resets only when the supplier title changes); pricing precedence manual > service margin > category margin > global lives in effective_price_cents and is mirrored in gsm-mapping.ts.

- Suppliers are identified by services.provider/orders.provider ('gsm_global', 'provider_2'); drivers share one interface and are chosen only through providers.server.ts driverFor, and admin_sync_services hides/updates only rows of the provider being synced so one supplier's sync never touches the other's catalog.
- Provider 2 (DHRU Fusion at PROVIDER2_API_URL/api/index.php) ids are stored with a "p2:" prefix and its order fields come from the API's CUSTOM/Requires.Custom metadata; GSM Global ids stay unprefixed because the catalog guide map and existing orders key on them.
- Service images: services.image_url wins over the automatic brand logo from service-image.ts; admin uploads go to the private service-images bucket (admin-only policy) and store a 10-year signed URL, because public buckets are blocked in this workspace.
- Rentals never ask a contact (inferFields returns [] unless it is an own-account recharge) and serviceFields drops stored contact fields, since API access is delivered on the order page.
- serviceFields: API-provided fields win; otherwise rentals ask nothing (access is delivered on the order page), credits ask the tool account, the rest ask IMEI/serial.

- PIX top-ups go only through AbacatePay in abacatepay.server.ts; the wallet is credited solely by the service-role credit_pix_charge RPC after the provider v2 /transparents/check reports PAID (from the verified webhook or owner polling), so a forged request can never add balance.
- Top-up bonus tiers live in store_settings.topup_bonus and are computed server-side by wallet-rules.ts when the charge is created; the stored bonus_cents is what gets credited.
- Automatic PIX is refused while demo_mode is on, because demo orders are never dispatched to suppliers.
- Service titles are cleaned only for display via displayTitle in service-title.ts; stored titles and original_title stay untouched so syncs and translations keep working.
- Least privilege: anon has no table or function access; services, categories and store_settings are admin-read only, and getCatalog/checkServiceLive read them with the privileged client and strip cost, margins, supplier ids and rates (publicService/publicSettings) so supplier cost never reaches the browser. New tables/functions get explicit grants (default privileges are revoked).
- Role checks bind to the caller (or service role); PIX creation uses server-only per-user database leases and rolling attempts because process-local locks cannot coordinate concurrent requests.
- Wallet ledger entries are immutable and order debits/refunds have unique keys; uncertain supplier submissions require confirmed reconciliation before refunds.
- Support = tickets (support.functions.ts, RLS owner-or-admin, message is_admin must equal has_role); never show the owner's WhatsApp.
