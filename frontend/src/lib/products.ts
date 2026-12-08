import { isProductColorImageIndexes, type Product } from "../../../shared/products";
import type { CategoryHierarchy } from "./categoryHierarchy";
import { parsePrice, resolveOriginalPrice } from "./productPrice";
import { apiFetch } from "./api";

export type StorefrontProduct = Product & {
  description?: string;
  images?: string[];
  stock?: number;
  sizes?: string[];
  colors?: string[];
  mainCategoryId?: string;
  subcategoryId?: string;
  newArrival?: boolean;
  bestSelling?: boolean;
  discountOfferId?: string;
  basePrice?: number;
};

export function getProductIdentifier(product: { id?: unknown; _id?: unknown }) {
  if (typeof product.id === "string" && product.id.trim()) return product.id.trim();
  if (typeof product._id === "string" && product._id.trim()) return product._id.trim();
  if (product._id && typeof product._id === "object" && "$oid" in product._id) {
    const objectId = (product._id as { $oid?: unknown }).$oid;
    if (typeof objectId === "string" && objectId.trim()) return objectId.trim();
  }
  return "";
}

export function productHref(product: { id?: string; name?: string }) {
  if (!product.id) return "/products";
  if (!product.name?.trim()) return `/product/${encodeURIComponent(product.id)}`;
  const slug = product.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0080-\uFFFF]+/g, "-")
    .replace(/^-|-$/g, "") || "product";
  return `/product/${slug}--id--${encodeURIComponent(product.id)}`;
}

export function productIdFromRouteParam(routeParam: string) {
  const idMarker = "--id--";
  const markerIndex = routeParam.indexOf(idMarker);
  return markerIndex < 0 ? routeParam : routeParam.slice(markerIndex + idMarker.length);
}

type ApiProduct = Omit<StorefrontProduct, "price" | "originalPrice"> & {
  category?: string;
  productType?: string;
  status?: "Active" | "Draft";
  createdAt?: string;
  price?: string | number | null;
  sellingPrice?: string | number | null;
  currentPrice?: string | number | null;
  salePrice?: string | number | null;
  offerPrice?: string | number | null;
  discountPrice?: string | number | null;
  compareAt?: string | number | null;
  originalPrice?: string | number | null;
  mrp?: string | number | null;
  MRP?: string | number | null;
  compareAtPrice?: string | number | null;
  oldPrice?: string | number | null;
  newArrival?: boolean;
  bestSelling?: boolean;
  discountOfferId?: string;
  basePrice?: number;
};
export type ProductWrite = Omit<Product, "price" | "id" | "created" | "sold" | "originalPrice"> & {
  sellingPrice: number;
  originalPrice?: number | null;
  id?: string;
  created?: number;
  sold?: number;
};

export function mapApiProduct(product: ApiProduct): StorefrontProduct {
  const id = getProductIdentifier(product);
  if (!id) throw new Error("Product response is missing its stable identifier");
  if (product.colorImageIndexes !== undefined && !isProductColorImageIndexes(product.colorImageIndexes)) {
    throw new Error(`Product ${id} returned invalid color image mappings`);
  }
  const price = [
    product.sellingPrice,
    product.salePrice,
    product.offerPrice,
    product.discountPrice,
    product.currentPrice,
    product.price,
  ].map(parsePrice).find((value) => value !== undefined);
  if (price === undefined) {
    throw new Error(`Product ${product.id} returned an invalid selling price`);
  }
  const originalPrice = resolveOriginalPrice(product);
  return {
    id,
    name: product.name,
    ...(typeof product.description === "string" ? { description: product.description } : {}),
    category: product.productType || product.category || ("subcategoryId" in product && typeof product.subcategoryId === "string"
      ? product.subcategoryId
      : "mainCategoryId" in product && typeof product.mainCategoryId === "string"
        ? product.mainCategoryId
        : "products"),
    image: product.image,
    ...(Array.isArray(product.images) ? { images: product.images.filter((image): image is string => typeof image === "string" && Boolean(image.trim())) } : {}),
    ...(product.colorImageIndexes ? { colorImageIndexes: product.colorImageIndexes } : {}),
    ...(Array.isArray(product.sizes) ? { sizes: product.sizes.filter((size): size is string => typeof size === "string") } : {}),
    ...(Array.isArray(product.colors) ? { colors: product.colors.filter((color): color is string => typeof color === "string") } : {}),
    created: product.created ?? (typeof product.createdAt === "string" ? Date.parse(product.createdAt) : 0),
    sold: product.sold ?? 0,
    ...(typeof product.stock === "number" ? { stock: product.stock } : {}),
    ...(product.mainCategoryId ? { mainCategoryId: product.mainCategoryId } : {}),
    ...(product.subcategoryId ? { subcategoryId: product.subcategoryId } : {}),
    ...(product.newArrival === true ? { newArrival: true } : {}),
    ...(product.bestSelling === true ? { bestSelling: true } : {}),
    ...(product.discountOfferId ? { discountOfferId: product.discountOfferId } : {}),
    ...(typeof product.basePrice === "number" ? { basePrice: product.basePrice } : {}),
    price,
    ...(originalPrice === undefined ? (typeof product.basePrice === "number" && product.basePrice > price ? { originalPrice: product.basePrice } : {}) : { originalPrice }),
  };
}
const PRODUCT_CACHE_STORAGE_KEY = "tribull-storefront-products";

function readProductCache(): StorefrontProduct[] | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const saved = window.localStorage.getItem(PRODUCT_CACHE_STORAGE_KEY);
    if (!saved) return undefined;
    const cached = JSON.parse(saved) as { products?: unknown };
    if (!Array.isArray(cached.products)) throw new Error("Cached storefront products are invalid.");
    return cached.products.map((product) => mapApiProduct(product as ApiProduct));
  } catch (error) {
    console.error("Could not read the cached storefront products.", error);
    try {
      window.localStorage.removeItem(PRODUCT_CACHE_STORAGE_KEY);
    } catch (storageError) {
      console.error("Could not remove the invalid cached storefront products.", storageError);
    }
    return undefined;
  }
}

let cachedProducts: StorefrontProduct[] | undefined = readProductCache();
let productsRequest: Promise<StorefrontProduct[]> | undefined;
let productRequestGeneration = 0;

async function request<T>(path: string, method: "GET" | "POST" | "PATCH", body?: unknown): Promise<T> {
  const response = await apiFetch(path, {
    cache: method === "GET" ? "default" : "no-store",
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
    throw new Error(details?.error || "Product request failed");
  }
  return response.json() as Promise<T>;
}

function requestProducts(): Promise<StorefrontProduct[]> {
  if (!productsRequest) {
    const requestGeneration = productRequestGeneration;
    const requestPromise: Promise<StorefrontProduct[]> = request<ApiProduct[]>("/api/products", "GET")
      .then((products) => products.filter((product) => product.status !== "Draft").map(mapApiProduct))
      .then((products) => {
        if (productRequestGeneration !== requestGeneration) return requestProducts();
        cachedProducts = products;
        try {
          if (typeof window !== "undefined") {
            window.localStorage.setItem(PRODUCT_CACHE_STORAGE_KEY, JSON.stringify({ products }));
          }
        } catch (error) {
          console.error("Could not save the cached storefront products.", error);
        }
        return products;
      });
    let sharedRequest: Promise<StorefrontProduct[]>;
    sharedRequest = requestPromise.finally(() => {
      if (productsRequest === sharedRequest) productsRequest = undefined;
    });
    productsRequest = sharedRequest;
  }
  return productsRequest;
}

function invalidateProductCache() {
  cachedProducts = undefined;
  productRequestGeneration += 1;
  productsRequest = undefined;
  try {
    window.localStorage.removeItem(PRODUCT_CACHE_STORAGE_KEY);
  } catch (error) {
    console.error("Could not clear the cached storefront products.", error);
  }
}

export function getCachedProducts() {
  return cachedProducts || [];
}

export async function fetchProducts(): Promise<StorefrontProduct[]> {
  return requestProducts();
}

export async function createProduct(input: ProductWrite): Promise<Product> {
  const created = mapApiProduct(await request<ApiProduct>("/api/products", "POST", input));
  invalidateProductCache();
  window.dispatchEvent(new Event("tribull-products-updated"));
  return created;
}

export async function updateProduct(id: string, input: Partial<ProductWrite>): Promise<Product> {
  const updated = mapApiProduct(await request<ApiProduct>(`/api/products/${encodeURIComponent(id)}`, "PATCH", input));
  invalidateProductCache();
  window.dispatchEvent(new Event("tribull-products-updated"));
  return updated;
}

export async function refreshProducts(): Promise<Product[]> {
  invalidateProductCache();
  return requestProducts();
}

export function getEligibleStorefrontProducts(
  products: readonly StorefrontProduct[],
  hierarchy: CategoryHierarchy,
): StorefrontProduct[] {
  const visibleSubcategories = new Map(
    hierarchy.main
      .filter((category) => category.isVisible !== false)
      .map((category) => [
        category.value,
        new Set((hierarchy.subcategories[category.value] || [])
          .filter((subcategory) => subcategory.isVisible !== false)
          .map((subcategory) => subcategory.value)),
      ]),
  );
  const seenIds = new Set<string>();

  return products.filter((product) => {
    if (!product.id || seenIds.has(product.id)) return false;
    const subcategories = product.mainCategoryId
      ? visibleSubcategories.get(product.mainCategoryId)
      : undefined;
    if (!subcategories || !product.subcategoryId || !subcategories.has(product.subcategoryId)) return false;
    seenIds.add(product.id);
    return true;
  });
}
