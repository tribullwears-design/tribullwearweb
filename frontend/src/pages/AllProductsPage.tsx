import { ArrowLeft, Check, Heart, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import StorefrontHeader from "../components/StorefrontHeader";
import ProductCardImage from "../components/ProductCardImage";
import ProductPrice from "../components/ProductPrice";
import { animateAddToWishlist } from "../lib/wishlistAnimation";
import { toggleWishlistItem } from "../lib/wishlist";
import type { AllProduct } from "../lib/allProducts";
import { resolveOriginalPrice } from "../lib/productPrice";
import {
  fetchProducts,
  productHref,
  refreshProducts,
} from "../lib/products";
import { getEligibleStorefrontProducts } from "../lib/products";
import {
  defaultCategoryHierarchy,
  getStorefrontCategoryHierarchy,
  useCategoryHierarchy,
} from "../lib/categoryHierarchy";
import type { StorefrontProduct } from "../lib/products";
import { useProductTypeCategories } from "../lib/productTypeCategories";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function AllProductsPage() {
  const searchParams = new URLSearchParams(window.location.search);
  const collectionParam = searchParams.get("collection");
  const collection = collectionParam === "new-arrivals" || collectionParam === "best-selling"
    ? collectionParam
    : "all";
  const initialType = searchParams.get("type");
  const isTypeLandingPage = collection === "all" && Boolean(initialType);
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStorage("tribull-wishlist", [])
  );
  const [cart, setCart] = useState<Record<string, number>>(() =>
    readStorage("tribull-cart", {})
  );
  const [addedProduct, setAddedProduct] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState(initialType || "oversized");
  const productTypes = useProductTypeCategories().filter((category) => category.isVisible);
  const selectedTypeLabel = productTypes.find((category) => category.id === selectedType)?.label
    || initialType?.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ")
    || "";
  const pageTitle = collection === "new-arrivals"
    ? "New Arrivals"
    : collection === "best-selling"
      ? "Best Selling"
      : isTypeLandingPage
        ? `List of ${selectedTypeLabel}`
        : "All Products";
  const [catalogProducts, setCatalogProducts] =
    useState<StorefrontProduct[]>([]);
  const fetchedHierarchy = useCategoryHierarchy(defaultCategoryHierarchy);
  const hierarchy = getStorefrontCategoryHierarchy(fetchedHierarchy);

  useEffect(() => {
    if (!productTypes.some((category) => category.id === selectedType) && productTypes[0]) {
      setSelectedType(productTypes[0].id);
    }
  }, [productTypes, selectedType]);

  useEffect(() => {
    let active = true;
    const syncProducts = (refresh = false) => {
      const request = refresh ? refreshProducts() : fetchProducts();
      void request
        .then(products => {
          if (active) setCatalogProducts(products);
        })
        .catch((error: unknown) => {
          console.error(
            "Could not load products for the all-products page.",
            error
          );
        });
    };
    syncProducts();
    const refreshCatalog = () => syncProducts();
    window.addEventListener("tribull-products-updated", refreshCatalog);
    window.addEventListener("tribull-products-cache-updated", refreshCatalog);
    return () => {
      active = false;
      window.removeEventListener("tribull-products-updated", refreshCatalog);
      window.removeEventListener(
        "tribull-products-cache-updated",
        refreshCatalog
      );
    };
  }, []);

  const displayProducts = useMemo<AllProduct[]>(() => {
    if (!hierarchy.loaded) return [];
    const eligibleProducts = getEligibleStorefrontProducts(catalogProducts, hierarchy);
    return eligibleProducts
      .filter(product =>
        (collection === "all" || product[collection === "new-arrivals" ? "newArrival" : "bestSelling"] === true)
        && productTypes.some((category) => category.id === selectedType)
        && product.category === selectedType
      )
      .map(product => ({
        id: product.id,
        name: product.name,
        price: `₹${product.price.toLocaleString("en-IN")}`,
        ...(product.originalPrice === undefined
          ? {}
          : { originalPrice: product.originalPrice }),
        image: product.image,
        images: product.images,
      }));
  }, [catalogProducts, collection, hierarchy, productTypes, selectedType]);
  useEffect(() => {
    const syncWishlist = () => setWishlist(readStorage("tribull-wishlist", []));
    const syncCart = () => setCart(readStorage("tribull-cart", {}));
    window.addEventListener("tribull-wishlist-updated", syncWishlist);
    window.addEventListener("tribull-cart-updated", syncCart);
    window.addEventListener("storage", syncWishlist);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener("tribull-wishlist-updated", syncWishlist);
      window.removeEventListener("tribull-cart-updated", syncCart);
      window.removeEventListener("storage", syncWishlist);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  const toggleWishlist = (productId: string, source: HTMLElement) => {
    const isAdding = !wishlist.includes(productId);
    if (isAdding) animateAddToWishlist(source);
    void toggleWishlistItem(productId, isAdding).catch(() => undefined);
  };

  const addToCart = (productId: string) => {
    if (addedProduct === productId) {
      window.dispatchEvent(new Event("tribull-open-cart"));
      return;
    }

    const product = displayProducts.find(item => item.id === productId);
    if (!product) return;

    try {
      const cartItems = readStorage<Record<string, unknown>>(
        "tribull-cart-items",
        {}
      );
      window.localStorage.setItem(
        "tribull-cart-items",
        JSON.stringify({
          ...cartItems,
          [productId]: {
            name: product.name,
            price: Number(product.price.replace(/[^0-9]/g, "")),
            originalPrice: resolveOriginalPrice(product),
            image: product.image,
          },
        })
      );
    } catch (error) {
      console.error("Could not save product details to the cart.", error);
    }

    const nextCart = { ...cart, [productId]: (cart[productId] || 0) + 1 };
    window.localStorage.setItem("tribull-cart", JSON.stringify(nextCart));
    setCart(nextCart);
    window.dispatchEvent(new Event("tribull-cart-updated"));
    setAddedProduct(productId);
  };

  return (
    <div className="all-products-page">
      <StorefrontHeader />

      <main className="all-products-content">
        <div className="all-products-heading-wrap">
          <p className="all-products-kicker">The foundation</p>
          <h1>{pageTitle}</h1>
        </div>

        {!isTypeLandingPage && (
          <>
            <div
              className="category-catalog-tabs all-products-category-tabs"
              aria-label="Product types"
            >
              {productTypes.map(({ id, label, image }) => (
                <button
                  key={id}
                  type="button"
                  className={`category-catalog-tab ${selectedType === id ? "is-active" : ""}`}
                  onClick={() => setSelectedType(id)}
                  aria-pressed={selectedType === id}
                >
                  {image && <img src={image} alt="" />}
                  <span>{label}</span>
                </button>
              ))}
            </div>
            {productTypes.length === 0 && <p role="status">No product types are currently visible.</p>}
          </>
        )}
        {!hierarchy.loaded && (
          <p role={fetchedHierarchy.error ? "alert" : "status"}>
            {fetchedHierarchy.error
              ? "Categories could not be loaded."
              : "Loading product categories..."}
            {fetchedHierarchy.error && (
              <button type="button" onClick={fetchedHierarchy.retry}> Retry</button>
            )}
          </p>
        )}

        <section className="all-products-grid" aria-label={`${pageTitle} grid`}>
          {displayProducts.map(product => {
            const productUrl = productHref(product);
            return (
              <article className="all-products-card" key={product.id}>
                <div className="all-products-card__image">
                  <Link
                    href={productUrl}
                    className="all-products-card__product-link"
                    aria-label={`View ${product.name}`}
                  >
                    <ProductCardImage
                      productId={product.id}
                      src={product.image}
                      images={product.images}
                      alt={product.name}
                      loading="lazy"
                      fetchPriority="low"
                      decoding="async"
                    />
                  </Link>
                  <button
                    className={`all-products-card__wishlist ${wishlist.includes(product.id) ? "is-active" : ""}`}
                    type="button"
                    aria-label={
                      wishlist.includes(product.id)
                        ? `Remove ${product.name} from wishlist`
                        : `Add ${product.name} to wishlist`
                    }
                    aria-pressed={wishlist.includes(product.id)}
                    onClick={event =>
                      toggleWishlist(product.id, event.currentTarget)
                    }
                  >
                    <Heart
                      size={18}
                      fill={
                        wishlist.includes(product.id) ? "currentColor" : "none"
                      }
                    />
                  </button>
                  <button
                    className={`all-products-card__cart ${addedProduct === product.id ? "is-added" : ""}`}
                    type="button"
                    aria-label={
                      addedProduct === product.id
                        ? `Go to cart with ${product.name}`
                        : `Add ${product.name} to cart`
                    }
                    onClick={() => addToCart(product.id)}
                  >
                    {addedProduct === product.id ? (
                      <Check size={17} />
                    ) : (
                      <ShoppingCart size={17} />
                    )}
                  </button>
                </div>
                <Link
                  href={productUrl}
                  className="all-products-card__meta all-products-card__meta-link"
                >
                  <h2>{product.name}</h2>
                  <ProductPrice
                    sellingPrice={product.price}
                    originalPrice={resolveOriginalPrice(product)}
                    productName={product.name}
                  />
                </Link>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
