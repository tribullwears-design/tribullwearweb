import { useEffect, useState } from "react";
import {
  defaultProductTypeCategories,
  type ProductTypeCategory,
} from "../../../shared/productTypeCategories";
import { apiFetch } from "./api";

export { defaultProductTypeCategories };
export type { ProductTypeCategory };

export const productTypeCategoriesUpdatedEvent = "tribull-product-type-categories-updated";

let cachedProductTypeCategories: ProductTypeCategory[] | undefined;
let pendingProductTypeRequest: Promise<ProductTypeCategory[]> | undefined;

const legacyProductTypeIcons: Record<string, string> = {
  "round-neck": "/products/roundneckicon.png",
  oversized: "/products/oversizedicon.png",
  "acid-oversized": "/products/acidoverwashicon.png",
  hoodie: "/products/hoodieicon.png",
};

function resolveProductTypeIcons(categories: ProductTypeCategory[]) {
  const defaultIcons = new Map(defaultProductTypeCategories.map(({ id, image }) => [id, image]));
  return categories.map((category) => {
    const defaultImage = defaultIcons.get(category.id);
    if (category.image && category.image !== legacyProductTypeIcons[category.id]) return category;
    if (defaultImage === undefined) return category;
    return { ...category, image: defaultImage };
  });
}

async function readResponse(response: Response): Promise<ProductTypeCategory[]> {
  if (!response.ok) {
    const details = await response.json().catch(() => undefined) as { error?: string } | undefined;
    throw new Error(details?.error || `Product type categories request failed (${response.status})`);
  }
  const categories = await response.json() as ProductTypeCategory[];
  return resolveProductTypeIcons(categories);
}

export function fetchProductTypeCategories() {
  if (!pendingProductTypeRequest) {
    pendingProductTypeRequest = apiFetch("/api/storefront/product-type-categories", { cache: "no-store" })
      .then(readResponse)
      .then((categories) => {
        cachedProductTypeCategories = categories;
        return categories;
      })
      .finally(() => {
        pendingProductTypeRequest = undefined;
      });
  }
  return pendingProductTypeRequest;
}

export function saveProductTypeCategories(categories: ProductTypeCategory[]) {
  return apiFetch("/api/admin/product-type-categories", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(categories),
  })
    .then(readResponse)
    .then((savedCategories) => {
      cachedProductTypeCategories = savedCategories;
      window.dispatchEvent(new Event(productTypeCategoriesUpdatedEvent));
      return savedCategories;
    });
}

export function useProductTypeCategories() {
  const [categories, setCategories] = useState<ProductTypeCategory[]>(cachedProductTypeCategories || defaultProductTypeCategories);

  useEffect(() => {
    let active = true;
    const syncCategories = () => {
      if (cachedProductTypeCategories) setCategories(cachedProductTypeCategories);
      void fetchProductTypeCategories()
        .then((next) => {
          if (active) setCategories(next);
        })
        .catch((error: unknown) => {
          console.error("Could not load product type categories.", error);
          if (active) setCategories(cachedProductTypeCategories || defaultProductTypeCategories);
        });
    };
    const onUpdated = () => {
      if (cachedProductTypeCategories) setCategories(cachedProductTypeCategories);
    };
    window.addEventListener(productTypeCategoriesUpdatedEvent, onUpdated);
    window.addEventListener("focus", syncCategories);
    syncCategories();

    return () => {
      active = false;
      window.removeEventListener(productTypeCategoriesUpdatedEvent, onUpdated);
      window.removeEventListener("focus", syncCategories);
    };
  }, []);

  return categories;
}
