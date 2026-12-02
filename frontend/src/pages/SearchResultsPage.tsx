import { Check, Heart, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import StorefrontHeader from "../components/StorefrontHeader";
import ProductPrice from "../components/ProductPrice";
import ProductCardImage from "../components/ProductCardImage";
import { fetchProducts, getCachedProducts, productHref, refreshProducts, type StorefrontProduct } from "../lib/products";
import { resolveOriginalPrice } from "../lib/productPrice";
import { getProductSearchCategory, getSearchableProducts, matchesProductSearch } from "../lib/productSearch";
import { animateAddToWishlist } from "../lib/wishlistAnimation";
import { toggleWishlistItem } from "../lib/wishlist";

type SortOrder = "relevance" | "newest";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) as T : fallback;
  } catch {
    return fallback;
  }
}

function SearchResultCard({
  product,
  isWishlisted,
  isAdded,
  onWishlist,
  onAddToCart,
}: {
  product: StorefrontProduct;
  isWishlisted: boolean;
  isAdded: boolean;
  onWishlist: (productId: string, source: HTMLElement) => void;
  onAddToCart: (product: StorefrontProduct) => void;
}) {
  const category = getProductSearchCategory(product);
  const productUrl = productHref(product);

  return (
    <article className="search-page__card parallax-tilt">
      <div className="search-page__image">
        <Link href={productUrl} className="search-page__product-link" aria-label={`View ${product.name}`}>
          <ProductCardImage productId={product.id} src={product.image} images={product.images} alt={product.name} decoding="async" />
        </Link>
        <button
          type="button"
          className={`search-page__wishlist ${isWishlisted ? "is-active" : ""}`}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          onClick={(event) => onWishlist(product.id, event.currentTarget)}
        >
          <Heart size={18} fill={isWishlisted ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className={`search-page__cart ${isAdded ? "is-added" : ""}`}
          aria-label={isAdded ? `Go to cart with ${product.name}` : `Add ${product.name} to cart`}
          onClick={() => onAddToCart(product)}
        >
          {isAdded ? <Check size={17} /> : <ShoppingCart size={17} />}
        </button>
      </div>
      <Link href={productUrl} className="search-page__card-info">
        <span>{category.replace(/-/g, " ")}</span>
        <h2>{product.name}</h2>
        <ProductPrice
          sellingPrice={product.price}
          originalPrice={resolveOriginalPrice(product)}
          productName={product.name}
        />
      </Link>
    </article>
  );
}

export default function SearchResultsPage() {
  const query = new URLSearchParams(window.location.search).get("q")?.trim() || "";
  const [catalogProducts, setCatalogProducts] = useState<StorefrontProduct[]>(() => getCachedProducts());
  const [sortOrder, setSortOrder] = useState<SortOrder>("relevance");
  const [wishlist, setWishlist] = useState<string[]>(() => readStorage("tribull-wishlist", []));
  const [cart, setCart] = useState<Record<string, number>>(() => readStorage("tribull-cart", {}));

  useEffect(() => {
    let active = true;
    const syncProducts = (refresh = false) => (refresh ? refreshProducts() : fetchProducts())
      .then((products) => {
        if (active) setCatalogProducts(products);
      })
      .catch((error: unknown) => {
        console.error("Could not load products for search results.", error);
      });
    syncProducts();
    const refreshCatalog = () => syncProducts();
    window.addEventListener("tribull-products-updated", refreshCatalog);
    window.addEventListener("tribull-products-cache-updated", refreshCatalog);
    return () => {
      active = false;
      window.removeEventListener("tribull-products-updated", refreshCatalog);
      window.removeEventListener("tribull-products-cache-updated", refreshCatalog);
    };
  }, []);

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

  const addToCart = (product: StorefrontProduct) => {
    if ((cart[product.id] || 0) > 0) {
      window.dispatchEvent(new Event("tribull-open-cart"));
      return;
    }

    try {
      const cartItems = readStorage<Record<string, unknown>>("tribull-cart-items", {});
      window.localStorage.setItem("tribull-cart-items", JSON.stringify({
        ...cartItems,
        [product.id]: {
          productId: product.id,
          name: product.name,
          price: product.price,
          originalPrice: resolveOriginalPrice(product),
          image: product.image,
        },
      }));
      const nextCart = { ...cart, [product.id]: 1 };
      window.localStorage.setItem("tribull-cart", JSON.stringify(nextCart));
      setCart(nextCart);
      window.dispatchEvent(new Event("tribull-cart-updated"));
    } catch (error) {
      console.error("Could not add search result to the cart.", error);
    }
  };

  const supportedProducts = useMemo(
    () => getSearchableProducts(catalogProducts),
    [catalogProducts],
  );

  const matchingProducts = useMemo(() => {
    const matches = query
      ? supportedProducts.filter((product) => matchesProductSearch(product, query))
      : supportedProducts;

    return [...matches].sort((first, second) => {
      if (sortOrder === "newest") return second.created - first.created;
      return second.sold - first.sold;
    });
  }, [supportedProducts, query, sortOrder]);
  const productsByCategory = Array.from(new Set(matchingProducts.map(getProductSearchCategory)), (category) => ({
    category,
    products: matchingProducts.filter((product) => getProductSearchCategory(product) === category),
  }));

  return (
    <div className="search-page">
      <StorefrontHeader />

      <main className="search-page__content">
        <div className="search-page__heading">
          <p>Search results</p>
          <h1>{query ? `Results for “${query}”` : "Oversized & Hoodie"}</h1>
        </div>

        <div className="search-page__toolbar">
          <span>In stock ({matchingProducts.length})</span>
          <label>
            Sort by
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as SortOrder)}>
              <option value="relevance">Relevance</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>

        <div className="search-page__layout">
          {matchingProducts.length ? (
            <div className="search-page__groups">
              {productsByCategory.map(({ category, products }) => (
                <section className="search-page__group" key={category} aria-label={`${category.replace(/-/g, " ")} products`}>
                  <h2>{category.replace(/-/g, " ")}</h2>
                  <div className="search-page__grid">
                    {products.map((product) => (
                      <SearchResultCard
                        key={product.id}
                        product={product}
                        isWishlisted={wishlist.includes(product.id)}
                        isAdded={(cart[product.id] || 0) > 0}
                        onWishlist={toggleWishlist}
                        onAddToCart={addToCart}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="search-page__empty">
              <h2>No products found</h2>
              <p>Try searching for oversized or hoodie.</p>
              <Link href="/products">Browse all products</Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
