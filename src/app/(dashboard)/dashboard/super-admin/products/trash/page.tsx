import type { Metadata } from 'next';
import { DashboardTrashProductsManager } from '@/components/dashboard/DashboardTrashProductsManager';
import { requireDashboardRoles } from '@/lib/dashboard-auth';
import { buildMetadata } from '@/lib/seo';
import { getTrashProducts } from '@/services/Product';

type Props = {
  searchParams: Promise<{ page?: string; limit?: string; searchTerm?: string }>;
};

export const metadata: Metadata = buildMetadata({
  title: 'Product Trash',
  description: 'Manage soft-deleted products before automatic 30-day purge.',
  path: '/dashboard/super-admin/products/trash',
  noindex: true,
});

export const dynamic = 'force-dynamic';

const parsePositiveInteger = (
  value: string | undefined,
  fallback: number,
) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

export default async function SuperAdminProductTrashPage({
  searchParams,
}: Props) {
  await requireDashboardRoles(['SUPER_ADMIN']);
  const query = await searchParams;
  const page = parsePositiveInteger(query.page, 1);
  const limit = parsePositiveInteger(query.limit, 25);
  const searchTerm = query.searchTerm?.trim() ?? '';

  const trashResult = await getTrashProducts({
    page,
    limit,
    searchTerm,
  }).catch(() => null);

  const products = trashResult?.data ?? [];
  const paginationMeta = {
    page: trashResult?.meta?.page ?? page,
    limit: trashResult?.meta?.limit ?? limit,
    total: trashResult?.meta?.total ?? products.length,
    totalPages:
      trashResult?.meta?.totalPages ??
      (Math.ceil(products.length / limit) || 1),
  };

  return (
    <DashboardTrashProductsManager
      key={searchTerm}
      products={products}
      paginationMeta={paginationMeta}
      searchTerm={searchTerm}
      productsHref="/dashboard/super-admin/products"
    />
  );
}
