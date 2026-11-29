'use server';

import { revalidatePath, revalidateTag, updateTag } from 'next/cache';
import { requestBackendJson } from '@/lib/backend-api';
import { CACHE_REVALIDATE } from '@/lib/cache-revalidate';
import { CACHE_TAGS } from '@/lib/cache-tags';
import { getValidAccessTokenForServerActions } from '@/lib/getValidAccessToken';
import { formatStockLabel } from '@/lib/stock';
import type { Product as StorefrontProduct } from '@/lib/storefront-types';
import { slugify } from '@/lib/slug';

type BackendEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
  error?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
};

type BackendProductRef =
  | { _id?: string; name?: string; slug?: string }
  | string
  | null
  | undefined;

export type BackendProduct = {
  _id?: string;
  title: string;
  slug: string;
  sku: string;
  images: string[];
  imageAlt?: string[];
  features: string;
  description: string;
  price: number;
  oldPrice?: number;
  badge?: string;
  sellingUnit?: string;
  youtubeVideoUrl?: string;
  youtubeVideoId?: string;
  brand: BackendProductRef;
  category: BackendProductRef;
  subCategorySlug?: string;
  weightKg?: number;
  stock?: number | null;
  rating: number;
  metaTitle?: string;
  metaDescription?: string;
  isFeatured: boolean;
  isNoCOD: boolean;
  isActive: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  purgeAt?: string;
  daysRemaining?: number;
  brandName?: string;
  categoryName?: string;
  subCategoryName?: string;
  createdAt?: string;
  updatedAt?: string;
};

function resolveName(value: BackendProductRef): string {
  if (!value) {
    return 'Unknown';
  }

  if (typeof value === 'string') {
    return value;
  }

  return value.name ?? value.slug ?? 'Unknown';
}

function resolveSlug(value: BackendProductRef): string | undefined {
  if (!value || typeof value === 'string') {
    return undefined;
  }

  return value.slug;
}

export async function mapBackendProductToStorefrontProduct(
  product: BackendProduct,
): Promise<StorefrontProduct> {
  return {
    id: product._id,
    title: product.title,
    slug: product.slug,
    href: '/shop',
    images: product.images ?? [],
    imageAlt: product.imageAlt ?? [],
    features: product.features ?? '',
    description: product.description ?? '',
    price: String(product.price),
    oldPrice:
      product.oldPrice === undefined ? undefined : String(product.oldPrice),
    badge: product.badge,
    sellingUnit: product.sellingUnit,
    youtubeVideoUrl: product.youtubeVideoUrl,
    youtubeVideoId: product.youtubeVideoId,
    brand: resolveName(product.brand),
    sku: product.sku,
    stock: formatStockLabel(product.stock),
    rating: String(product.rating),
    category: resolveName(product.category),
    categorySlug: resolveSlug(product.category),
    isFeatured: product.isFeatured,
    isNoCOD: Boolean(product.isNoCOD),
    weightKg: typeof product.weightKg === 'number' ? product.weightKg : 1,
    metaTitle: product.metaTitle,
    metaDescription: product.metaDescription,
    createdAt: product.createdAt,
  };
}

type GetAllProductsParams = {
  page?: number;
  limit?: number;
  fields?: string;
  searchTerm?: string;
  c?: string;
  category?: string;
  stock?: string;
  s?: string;
  tag?: string;
  price?: string;
  p?: string;
  brand?: string;
  b?: string;
  sort?: string;
  subCategorySlug?: string;
  subCategory?: string;
  includeInactive?: boolean;
  excludeSlug?: string;
  isAdminPanel?: boolean;
};

const buildProductSearchParams = (params: GetAllProductsParams) => {
  const searchParams = new URLSearchParams();

  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.fields?.trim()) searchParams.set('fields', params.fields.trim());
  if (params.searchTerm?.trim())
    searchParams.set('searchTerm', params.searchTerm.trim());
  if (params.c?.trim()) searchParams.set('c', params.c.trim());
  if (params.category?.trim())
    searchParams.set('category', params.category.trim());
  if (params.stock?.trim()) searchParams.set('stock', params.stock.trim());
  if (params.s?.trim()) searchParams.set('s', params.s.trim());
  if (params.tag?.trim()) searchParams.set('tag', params.tag.trim());
  if (params.price?.trim()) searchParams.set('price', params.price.trim());
  if (params.p?.trim()) searchParams.set('p', params.p.trim());
  if (params.brand?.trim()) searchParams.set('brand', params.brand.trim());
  if (params.b?.trim()) searchParams.set('b', params.b.trim());
  if (params.sort?.trim()) searchParams.set('sort', params.sort.trim());
  if (params.subCategorySlug?.trim())
    searchParams.set('subCategorySlug', params.subCategorySlug.trim());
  if (params.subCategory?.trim())
    searchParams.set('subCategory', params.subCategory.trim());
  if (typeof params.includeInactive === 'boolean') {
    searchParams.set('includeInactive', String(params.includeInactive));
  }
  if (params.excludeSlug?.trim())
    searchParams.set('excludeSlug', params.excludeSlug.trim());
  if (typeof params.isAdminPanel === 'boolean') {
    searchParams.set('isAdminPanel', String(params.isAdminPanel));
  }

  return searchParams;
};

export const getAllProducts = async (
  params: GetAllProductsParams = {},
): Promise<BackendEnvelope<BackendProduct[]>> => {
  const searchParams = buildProductSearchParams(params);
  const query = searchParams.toString();

  console.log(searchParams);

  return requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/products${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.LONG,
        tags: [CACHE_TAGS.PRODUCTS],
      },
    },
  );
};

export const getDashboardProducts = async (
  params: GetAllProductsParams = {},
): Promise<BackendEnvelope<BackendProduct[]>> => {
  const searchParams = buildProductSearchParams(params);
  const query = searchParams.toString();

  const accessToken = await getValidAccessTokenForServerActions();

  return requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/all${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      token: accessToken ?? undefined,
      next: {
        revalidate: 0,
      },
    },
  );
};

const fetchActiveProductsPage = async (
  pageParams: Omit<GetAllProductsParams, 'includeInactive'>,
) => {
  const searchParams = buildProductSearchParams(pageParams);
  const query = searchParams.toString();

  console.log(searchParams);

  return requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/products/active${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.LONG,
        tags: [CACHE_TAGS.PRODUCTS],
      },
    },
  );
};

export const getAllActiveProducts = async (
  params: Omit<GetAllProductsParams, 'includeInactive'> = {},
): Promise<BackendEnvelope<BackendProduct[]>> =>
  fetchActiveProductsPage(params);

export const getAllActiveProductsAcrossPages = async (
  params: Omit<GetAllProductsParams, 'includeInactive' | 'page'> = {},
): Promise<BackendEnvelope<BackendProduct[]>> => {
  const pageParams = {
    ...params,
    ...(!params.fields && (params.limit ?? 0) >= 10000
      ? { fields: 'slug' }
      : {}),
  };
  const firstPage = await fetchActiveProductsPage({ ...pageParams, page: 1 });
  const products = [...(firstPage.data ?? [])];
  const totalPages = firstPage.meta?.totalPages ?? 1;
  const limit = firstPage.meta?.limit ?? pageParams.limit;

  if (totalPages <= 1) {
    return {
      ...firstPage,
      data: products,
    };
  }

  const remainingPages = Array.from(
    { length: totalPages - 1 },
    (_, index) => index + 2,
  );
  const remainingResults = await Promise.all(
    remainingPages.map(page =>
      fetchActiveProductsPage({
        ...pageParams,
        page,
        ...(limit ? { limit } : {}),
      }),
    ),
  );

  remainingResults.forEach(result => {
    if (Array.isArray(result.data)) {
      products.push(...result.data);
    }
  });

  return {
    ...firstPage,
    data: products,
    meta: {
      ...firstPage.meta,
      page: 1,
      limit,
      total: firstPage.meta?.total ?? products.length,
      totalPages,
    },
  };
};

export const getProductBySlug = async (
  slug: string,
): Promise<BackendEnvelope<BackendProduct>> => {
  return requestBackendJson<BackendEnvelope<BackendProduct>>(
    `/product/products/${slug}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.LONG,
        tags: [CACHE_TAGS.PRODUCT(slug)],
      },
    },
  );
};

export const getAdminProductDetails = async (
  id: string,
): Promise<BackendEnvelope<BackendProduct>> => {
  const accessToken = await getValidAccessTokenForServerActions();
  const response = await requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/${id}/admin`,
    {
      method: 'GET',
      token: accessToken ?? undefined,
      next: {
        revalidate: 0,
      },
    },
  );

  return {
    ...response,
    data: Array.isArray(response.data) ? response.data[0] : response.data,
  };
};

export const getActiveProductBySlug = async (
  slug: string,
): Promise<BackendEnvelope<BackendProduct | null>> => {
  return requestBackendJson<BackendEnvelope<BackendProduct | null>>(
    `/product/products/active/${slug}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.LONG,
        tags: [CACHE_TAGS.PRODUCT(slug)],
      },
    },
  );
};

export const getProductsByCategorySlug = async (
  slug: string,
  params: Omit<GetAllProductsParams, 'c' | 'category'> = {},
): Promise<BackendEnvelope<BackendProduct[]>> => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) {
      searchParams.set(key, String(value).trim());
    }
  });

  const query = searchParams.toString();

  return requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/products/by-category/${slug}${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.LONG,
        tags: [
          CACHE_TAGS.PRODUCTS,
          CACHE_TAGS.CATEGORIES,
          CACHE_TAGS.CATEGORY(slug),
        ],
      },
    },
  );
};

export const getProductsBySubCategorySlug = async (
  slug: string,
  params: Omit<GetAllProductsParams, 'subCategorySlug' | 'subCategory'> = {},
): Promise<BackendEnvelope<BackendProduct[]>> => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) {
      searchParams.set(key, String(value).trim());
    }
  });

  const query = searchParams.toString();

  return requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/products/by-sub-category/${slug}${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.LONG,
        tags: [
          CACHE_TAGS.PRODUCTS,
          CACHE_TAGS.CATEGORIES,
          CACHE_TAGS.CATEGORY(slug),
        ],
      },
    },
  );
};

type ProductMutationPayload = {
  title: string;
  slug: string;
  sku: string;
  images?: Array<File | string>;
  imageAlt?: string[];
  features: string;
  description: string;
  price: number;
  oldPrice?: number;
  badge?: string;
  sellingUnit?: string;
  youtubeVideoUrl?: string;
  brand: string;
  category: string;
  subCategorySlug?: string;
  stock?: number | null;
  rating: number;
  weightKg: number;
  isFeatured?: boolean;
  isNoCOD?: boolean;
  isActive?: boolean;
  metaTitle?: string;
  metaDescription?: string;
};

function toFormData(payload: Record<string, unknown>) {
  const formData = new FormData();

  const { images, ...rest } = payload as {
    images?: Array<File | string>;
    [key: string]: unknown;
  };
  const imageUrls = (images ?? []).filter(
    (item): item is string => typeof item === 'string' && Boolean(item),
  );

  const hasImagesField = 'images' in payload && payload.images !== undefined;

  formData.set(
    'data',
    JSON.stringify({
      ...rest,
      ...(hasImagesField ? { images: imageUrls } : {}),
    }),
  );

  (images ?? []).forEach(item => {
    if (item instanceof File) {
      formData.append('images', item);
    }
  });

  return formData;
}

function revalidateProductCaches(slug?: string, nextSlug?: string) {
  const tagsToInvalidate: string[] = [
    CACHE_TAGS.PRODUCTS,
    CACHE_TAGS.SEARCH,
    CACHE_TAGS.HOME_CONTENT,
    CACHE_TAGS.FEATURED_PRODUCTS,
    CACHE_TAGS.LATEST_PRODUCTS,
  ];

  if (slug) {
    tagsToInvalidate.push(CACHE_TAGS.PRODUCT(slug));
  }

  if (nextSlug && nextSlug !== slug) {
    tagsToInvalidate.push(CACHE_TAGS.PRODUCT(nextSlug));
  }

  for (const tag of tagsToInvalidate) {
    try {
      updateTag(tag);
    } catch {
      revalidateTag(tag, { expire: 0 });
    }
  }

  try {
    revalidatePath('/shop');
    revalidatePath('/');
    revalidatePath('/category', 'layout');
    revalidatePath('/shop-by-brands');
    if (slug) {
      revalidatePath(`/product/${slug}`);
    }
    if (nextSlug && nextSlug !== slug) {
      revalidatePath(`/product/${nextSlug}`);
    }
    revalidatePath('/dashboard/admin/products');
    revalidatePath('/dashboard/super-admin/products');
    revalidatePath('/dashboard/admin/products/trash');
    revalidatePath('/dashboard/super-admin/products/trash');
  } catch (error) {
    console.error('Failed to revalidate paths:', error);
  }
}

export const createProduct = async (
  payload: ProductMutationPayload,
): Promise<BackendEnvelope<BackendProduct>> => {
  const accessToken = await getValidAccessTokenForServerActions();
  const slug = slugify(payload.slug);
  const result = await requestBackendJson<BackendEnvelope<BackendProduct>>(
    '/product/products',
    {
      method: 'POST',
      body: toFormData({
        ...payload,
        slug,
      }),
      token: accessToken ?? undefined,
    },
  );

  revalidateProductCaches(result.data?.slug || slug);
  return result;
};

export const updateProduct = async (
  slug: string,
  payload: Partial<ProductMutationPayload>,
): Promise<BackendEnvelope<BackendProduct>> => {
  const accessToken = await getValidAccessTokenForServerActions();
  const nextSlug = payload.slug ? slugify(payload.slug) : slug;
  const result = await requestBackendJson<BackendEnvelope<BackendProduct>>(
    `/product/products/${slug}`,
    {
      method: 'PATCH',
      body: toFormData({
        ...payload,
        slug: payload.slug ? nextSlug : payload.slug,
      }),
      token: accessToken ?? undefined,
    },
  );

  revalidateProductCaches(slug, nextSlug);

  return result;
};

export const toggleProductActive = async (
  slug: string,
  isActive: boolean,
): Promise<BackendEnvelope<BackendProduct>> => {
  return updateProduct(slug, { isActive });
};

export const deleteProduct = async (
  slug: string,
): Promise<BackendEnvelope<BackendProduct>> => {
  const accessToken = await getValidAccessTokenForServerActions();
  const result = await requestBackendJson<BackendEnvelope<BackendProduct>>(
    `/product/products/${slug}`,
    {
      method: 'DELETE',
      token: accessToken ?? undefined,
    },
  );

  revalidateProductCaches(slug);
  return result;
};

export const getTrashProducts = async (
  params: GetAllProductsParams = {},
): Promise<BackendEnvelope<BackendProduct[]>> => {
  const searchParams = buildProductSearchParams(params);
  const query = searchParams.toString();

  const accessToken = await getValidAccessTokenForServerActions();

  return requestBackendJson<BackendEnvelope<BackendProduct[]>>(
    `/product/trash${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      token: accessToken ?? undefined,
      next: {
        revalidate: 0,
      },
    },
  );
};

export const restoreTrashProduct = async (
  id: string,
  slug?: string,
): Promise<BackendEnvelope<BackendProduct>> => {
  const accessToken = await getValidAccessTokenForServerActions();
  const result = await requestBackendJson<BackendEnvelope<BackendProduct>>(
    `/product/trash/restore/${id}`,
    {
      method: 'PATCH',
      token: accessToken ?? undefined,
    },
  );

  revalidateProductCaches(result.data?.slug || slug);
  return result;
};

export const forceDeleteTrashProduct = async (
  id: string,
  slug?: string,
): Promise<BackendEnvelope<BackendProduct>> => {
  const accessToken = await getValidAccessTokenForServerActions();
  const result = await requestBackendJson<BackendEnvelope<BackendProduct>>(
    `/product/trash/permanent/${id}`,
    {
      method: 'DELETE',
      token: accessToken ?? undefined,
    },
  );

  revalidateProductCaches(result.data?.slug || slug);
  return result;
};

export type SearchResult = {
  products: {
    title: string;
    slug: string;
    price: number;
    oldPrice?: number;
    sellingUnit?: string;
    images: string[];
    badge?: string;
  }[];
  suggestions: {
    title: string;
    slug: string;
  }[];
};

export const searchProducts = async (
  searchTerm: string,
  limit = 10,
): Promise<SearchResult> => {
  const params = new URLSearchParams({
    query: searchTerm,
    limit: String(limit),
  });

 

  const result = await requestBackendJson<BackendEnvelope<SearchResult>>(
    `/product/search?${params}`,
    {
      method: 'GET',
      next: {
        revalidate: CACHE_REVALIDATE.SHORT,
        tags: [CACHE_TAGS.PRODUCTS, CACHE_TAGS.SEARCH],
      },
    },
  );

  return result.data ?? { products: [], suggestions: [] };
};
