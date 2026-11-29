'use client';

import { useCallback, useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Copy,
  ImageOff,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TableFilter } from '@/components/ui/table-filter';
import { TablePagination } from '@/components/ui/table-pagination';
import { DeleteConfirmationDialog } from '@/components/dashboard/DeleteConfirmationDialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  forceDeleteTrashProduct,
  restoreTrashProduct,
  type BackendProduct,
} from '@/services/Product';
import { formatDashboardDate } from '@/lib/formatDate';
import { formatStockLabel } from '@/lib/stock';
import { formatPriceLabelWithUnit } from '@/lib/cart';
import { cn } from '@/lib/utils';

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type DashboardTrashProductsManagerProps = {
  products: BackendProduct[];
  paginationMeta: PaginationMeta;
  searchTerm: string;
  productsHref: string;
};

function resolveRefLabel(
  ref: BackendProduct['brand'] | BackendProduct['category'],
  fallbackName?: string,
) {
  if (fallbackName?.trim()) return fallbackName.trim();
  if (!ref) return '-';
  if (typeof ref === 'string') return ref;
  return ref.name?.trim() || ref.slug?.trim() || '-';
}

export function DashboardTrashProductsManager({
  products,
  paginationMeta,
  searchTerm,
  productsHref,
}: DashboardTrashProductsManagerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchTerm);
  const [isPending, startTransition] = useTransition();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [pendingPermanentDelete, setPendingPermanentDelete] = useState<{
    id: string;
    slug: string;
    title: string;
  } | null>(null);

  const updateQuery = useCallback(
    (updates: { page?: number; limit?: number; searchTerm?: string }) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      const nextPage = updates.page ?? paginationMeta.page;
      const nextLimit = updates.limit ?? paginationMeta.limit;
      const nextSearchTerm = updates.searchTerm ?? search;

      nextParams.set('page', String(nextPage));
      nextParams.set('limit', String(nextLimit));

      if (nextSearchTerm.trim()) {
        nextParams.set('searchTerm', nextSearchTerm.trim());
      } else {
        nextParams.delete('searchTerm');
      }

      router.push(`${pathname}?${nextParams.toString()}`, { scroll: false });
    },
    [
      paginationMeta.limit,
      paginationMeta.page,
      pathname,
      router,
      search,
      searchParams,
    ],
  );

  const handleSearchChange = (value: string) => {
    setSearch(value);
    updateQuery({ page: 1, searchTerm: value });
  };

  async function handleCopyId(id?: string) {
    const value = id?.trim();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Product ID copied.');
    } catch {
      toast.error('Failed to copy ID.');
    }
  }

  function handleRestore(product: BackendProduct) {
    if (!product._id) {
      toast.error('Product ID is missing.');
      return;
    }

    setRestoringId(product._id);
    startTransition(async () => {
      try {
        const result = await restoreTrashProduct(product._id!, product.slug);
        if (!result?.success) {
          toast.error(result?.message ?? 'Failed to restore product.');
          return;
        }

        toast.success(
          result.message ?? `"${product.title}" restored and set to active.`,
        );
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Failed to restore product.',
        );
      } finally {
        setRestoringId(null);
      }
    });
  }

  function handleConfirmPermanentDelete() {
    if (!pendingPermanentDelete) return;
    const target = pendingPermanentDelete;

    startTransition(async () => {
      try {
        const result = await forceDeleteTrashProduct(target.id, target.slug);
        if (!result?.success) {
          toast.error(
            result?.message ?? 'Failed to permanently delete product.',
          );
          return;
        }

        toast.success(
          result.message ?? `"${target.title}" permanently deleted.`,
        );
        setPendingPermanentDelete(null);
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Failed to permanently delete product.',
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <Card className="border-amber-500/25 bg-amber-500/5 shadow-sm">
        <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                30-Day Automatic Trash Cleanup
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Deleted products stay hidden from the storefront and search
                results. Items in trash are automatically and permanently
                purged (including cloud images) 30 days after deletion. Restore
                any item to bring it back immediately.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href={productsHref}>
              <ArrowLeft className="size-4" />
              Back to Products
            </Link>
          </Button>
        </CardContent>
      </Card>

      <ScrollArea className="max-h-[calc(100vh-16rem)]">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Trash2 className="size-5 text-destructive" />
                Trashed Products
                <Badge variant="secondary">{paginationMeta.total}</Badge>
              </CardTitle>
              <CardDescription className="mt-1">
                Showing {products.length} of {paginationMeta.total} trashed
                items
              </CardDescription>
            </div>
            <TableFilter
              key={searchTerm}
              value={search}
              onChange={handleSearchChange}
              placeholder="Search trashed products..."
            />
          </CardHeader>
          <CardContent>
            {products.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-14 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <Trash2 className="size-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">
                  Trash is empty
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  {searchTerm
                    ? `No trashed products matched "${searchTerm}".`
                    : 'Products you delete from the catalog will appear here for 30 days before permanent removal.'}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category & Brand</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Deleted At</TableHead>
                    <TableHead>Auto-Purge</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map(product => {
                    const thumb = product.images?.[0];
                    const daysLeft = product.daysRemaining ?? 30;
                    const isUrgent = daysLeft <= 5;
                    const isRestoringThis = restoringId === product._id;

                    return (
                      <TableRow key={product._id ?? product.sku}>
                        <TableCell className="min-w-64 whitespace-normal">
                          <div className="flex items-start gap-3">
                            <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border bg-muted">
                              {thumb ? (
                                <Image
                                  src={thumb}
                                  alt={product.title}
                                  fill
                                  sizes="48px"
                                  className="object-contain p-1"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                  <ImageOff className="size-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="line-clamp-2 text-sm font-medium text-foreground">
                                {product.title}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                Slug: {product.slug}
                              </p>
                              {product._id ? (
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <code className="max-w-36 truncate rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                                    {product._id}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyId(product._id)}
                                    className="text-muted-foreground hover:text-foreground"
                                    title="Copy product ID"
                                  >
                                    <Copy className="size-3" />
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-normal text-xs">
                          <div className="space-y-1">
                            <div>
                              <span className="text-muted-foreground">
                                Category:{' '}
                              </span>
                              <span className="font-medium text-foreground">
                                {resolveRefLabel(
                                  product.category,
                                  product.categoryName,
                                )}
                              </span>
                            </div>
                            {product.subCategoryName ||
                            product.subCategorySlug ? (
                              <div>
                                <span className="text-muted-foreground">
                                  Sub:{' '}
                                </span>
                                <span className="text-foreground/85">
                                  {product.subCategoryName ||
                                    product.subCategorySlug}
                                </span>
                              </div>
                            ) : null}
                            <div>
                              <span className="text-muted-foreground">
                                Brand:{' '}
                              </span>
                              <span className="font-medium text-foreground">
                                {resolveRefLabel(
                                  product.brand,
                                  product.brandName,
                                )}
                              </span>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="font-mono text-xs">
                          {product.sku}
                        </TableCell>

                        <TableCell>
                          <Badge variant="secondary">
                            {formatStockLabel(product.stock)}
                          </Badge>
                        </TableCell>

                        <TableCell className="font-medium">
                          {formatPriceLabelWithUnit(
                            product.price,
                            product.sellingUnit,
                          )}
                        </TableCell>

                        <TableCell className="text-xs text-muted-foreground">
                          <span
                            title={formatDashboardDate(
                              product.deletedAt ?? undefined,
                              { time: true },
                            )}
                          >
                            {product.deletedAt
                              ? formatDashboardDate(product.deletedAt, {
                                  time: true,
                                })
                              : '-'}
                          </span>
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant={isUrgent ? 'destructive' : 'outline'}
                            className={cn(
                              'gap-1',
                              !isUrgent &&
                                'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
                            )}
                            title={
                              product.purgeAt
                                ? `Scheduled purge: ${formatDashboardDate(product.purgeAt, { time: true })}`
                                : undefined
                            }
                          >
                            <Clock className="size-3" />
                            {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                          </Badge>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending || !product._id}
                              onClick={() => handleRestore(product)}
                              className="border-emerald-600/35 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/30"
                              title="Restore product to active catalog"
                            >
                              {isRestoringThis ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <RotateCcw className="size-4" />
                              )}
                              Restore
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isPending || !product._id}
                              onClick={() =>
                                product._id &&
                                setPendingPermanentDelete({
                                  id: product._id,
                                  slug: product.slug,
                                  title: product.title,
                                })
                              }
                              title="Permanently delete product and images"
                            >
                              <Trash2 className="size-4" />
                              Delete Forever
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}

            {paginationMeta.total > 0 && (
              <div className="mt-4 border-t pt-4">
                <TablePagination
                  page={paginationMeta.page}
                  limit={paginationMeta.limit}
                  total={paginationMeta.total}
                  onPageChange={nextPage => updateQuery({ page: nextPage })}
                  onLimitChange={nextLimit =>
                    updateQuery({ page: 1, limit: nextLimit })
                  }
                />
              </div>
            )}
          </CardContent>
        </Card>
      </ScrollArea>

      <DeleteConfirmationDialog
        open={Boolean(pendingPermanentDelete)}
        title="Permanently delete product?"
        description={`This will permanently remove "${pendingPermanentDelete?.title || 'this product'}" and delete all of its images from cloud storage. This action cannot be undone!`}
        confirmLabel="Delete Forever"
        isPending={isPending}
        onOpenChange={open => {
          if (!open) setPendingPermanentDelete(null);
        }}
        onConfirm={handleConfirmPermanentDelete}
      />
    </div>
  );
}
