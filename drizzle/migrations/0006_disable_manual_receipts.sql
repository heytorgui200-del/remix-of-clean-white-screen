REVOKE EXECUTE ON FUNCTION public.submit_receipt(uuid, text) FROM authenticated, anon, public;
REVOKE EXECUTE ON FUNCTION public.submit_topup_receipt(uuid, text) FROM authenticated, anon, public;
REVOKE EXECUTE ON FUNCTION public.request_topup(integer) FROM authenticated, anon, public;
REVOKE EXECUTE ON FUNCTION public.review_topup(uuid, boolean, text) FROM authenticated, anon, public;
COMMENT ON FUNCTION public.submit_receipt(uuid, text) IS 'DEPRECATED: PIX is confirmed automatically';
COMMENT ON FUNCTION public.submit_topup_receipt(uuid, text) IS 'DEPRECATED: PIX is confirmed automatically';
COMMENT ON FUNCTION public.request_topup(integer) IS 'DEPRECATED: manual top-ups disabled';
COMMENT ON FUNCTION public.review_topup(uuid, boolean, text) IS 'DEPRECATED: manual top-up approval disabled';