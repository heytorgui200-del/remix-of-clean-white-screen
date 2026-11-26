import { queryOptions } from '@tanstack/react-query';
import { getCatalog, getMyOrders, getOrder, getAdminData, getMyWallet } from './store.functions';
export const catalogQuery = queryOptions({ queryKey: ['catalog'], queryFn: () => getCatalog(), staleTime: 60_000 });
export const myOrdersQuery = queryOptions({ queryKey: ['my-orders'], queryFn: () => getMyOrders(), staleTime: 0 });
export const orderQuery = (id: string) => queryOptions({ queryKey: ['order', id], queryFn: () => getOrder({ data: { id } }), staleTime: 0 });
export const adminQuery = queryOptions({ queryKey: ['admin'], queryFn: () => getAdminData(), staleTime: 0 });
export const myWalletQuery = queryOptions({ queryKey: ['my-wallet'], queryFn: () => getMyWallet(), staleTime: 0 });
