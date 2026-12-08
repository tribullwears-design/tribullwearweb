import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Flame, Layers, Minus, PackageCheck, Plus, ShieldCheck, Shirt, ShoppingBag, ShoppingCart, Sparkles, Truck } from "lucide-react";
import HeaderActions from "../components/HeaderActions";
import MobileCategoryMenu from "../components/MobileCategoryMenu";
import ProductPrice from "../components/ProductPrice";
import ProductCardImage from "../components/ProductCardImage";
import MovingNavbar from "../components/MovingNavbar";
import { resolveOriginalPrice, type OriginalPriceFields } from "../lib/productPrice";
import { fetchProducts, getCachedProducts, productHref, productIdFromRouteParam, type StorefrontProduct } from "../lib/products";
import { getFrequentlyBoughtTogether } from "../lib/productRecommendations";
import { apiFetch } from "../lib/api";
import { fetchProductColorImages, fetchProductSideImages } from "../lib/productSideImages";
import { Link, useLocation, useParams } from "wouter";
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { isProductColorImageIndexes, MAX_PRODUCT_GALLERY_IMAGES } from "../../../shared/products";
import { useSiteLogo } from "../contexts/SiteLogoContext";
import { useRouteLoading } from "../contexts/RouteLoadingContext";
import "./ProductDetailPage.css";

interface ProductData extends OriginalPriceFields {
  id?: string;
  name: string;
  price: string;
  image: string;
  images?: string[];
  category: string;
  description?: string;
  sizes?: string[];
  colors?: string[];
  colorImageIndexes?: Record<string, number>;
  stock?: number;
  basePrice?: number;
  detailsLoaded?: boolean;
}

function getRecommendationProducts(products: ReturnType<typeof getCachedProducts>, productId: string): ProductData[] {
  return getFrequentlyBoughtTogether(products, productId)
    .map((product) => ({
      id: product.id,
      name: product.name,
      price: `₹${product.price.toLocaleString("en-IN")}`,
      originalPrice: product.originalPrice,
      image: product.image,
      images: product.images,
      category: product.category,
      stock: product.stock,
    }));
}

function getProductDataFromStorefront(product: StorefrontProduct, detailsLoaded = false): ProductData {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price: `₹${product.price.toLocaleString("en-IN")}`,
    originalPrice: resolveOriginalPrice(product),
    image: product.image,
    images: product.images,
    category: product.category,
    sizes: product.sizes || [],
    colors: product.colors || [],
    colorImageIndexes: product.colorImageIndexes,
    stock: product.stock,
    basePrice: product.basePrice,
    detailsLoaded,
  };
}

function getCachedProduct(productId: string | undefined): ProductData | null {
  if (!productId) return null;
  const cached = getCachedProducts().find((product) => product.id === productId);
  if (!cached) return null;
  return getProductDataFromStorefront(cached);
}

const tShirtColors = [
  { name: "Black", value: "#171717" },
  { name: "White", value: "#ffffff" },
] as const;

function getDefaultProductColor(colors: string[] = []) {
  const baseColor = colors[0]?.trim().toLowerCase();
  const oppositeColor = baseColor === "white" ? "black" : baseColor === "black" ? "white" : "";
  return colors.find((color) => color.trim().toLowerCase() === oppositeColor) || colors[0] || "";
}

function getProductColorFromName(name: string | undefined): "Black" | "White" | undefined {
  const color = name?.match(/\s+(Black|White)$/i)?.[1]?.toLowerCase();
  return color === "black" ? "Black" : color === "white" ? "White" : undefined;
}

function getProductColorBaseName(name: string) {
  return name.replace(/\s+(?:Black|White)$/i, "").trim().toLowerCase();
}

function preloadColorImage(imageUrl: string | null | undefined, preloadedImages: Set<string>) {
  if (!imageUrl || preloadedImages.has(imageUrl)) return;
  preloadedImages.add(imageUrl);
  const image = new Image();
  image.fetchPriority = "low";
  image.src = imageUrl;
}

export default function ProductDetailPage() {
  const logo = useSiteLogo();
  const setRouteLoading = useRouteLoading();
  const { id } = useParams<{ id: string }>();
  const routeProductId = productIdFromRouteParam(id);
  const [, setLocation] = useLocation();
  const [storedProduct, setStoredProduct] = useState<ProductData | null>(() => getCachedProduct(routeProductId));
  const pendingColorVariantImage = useRef<{ productId: string; imageIndex: number; image: string } | null>(null);
  const preloadedColorImages = useRef(new Set<string>());
  const initializedProductId = useRef<string | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<StorefrontProduct[]>(() => getCachedProducts());
  const [recommendationProducts, setRecommendationProducts] = useState<ProductData[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [sideImages, setSideImages] = useState<Array<string | null>>([]);
  const [colorImagesState, setColorImages] = useState<Array<string | null> | null>(null);
  const [loadedColorImagesKey, setLoadedColorImagesKey] = useState("");
  const [isSideImagesLoading, setIsSideImagesLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const [isGalleryZoomActive, setIsGalleryZoomActive] = useState(false);
  const [isDraggingGalleryZoom, setIsDraggingGalleryZoom] = useState(false);
  const [galleryZoomPosition, setGalleryZoomPosition] = useState({ x: 50, y: 50 });
  const [failedThumbnailIndexes, setFailedThumbnailIndexes] = useState<number[]>([]);
  const [isProductLoading, setIsProductLoading] = useState(true);
  const [productLoadError, setProductLoadError] = useState(false);
  const [productRetry, setProductRetry] = useState(0);
  const [activeInfoTab, setActiveInfoTab] = useState<"details" | "fit" | "shipping">("details");
  const [isInfoOpen, setIsInfoOpen] = useState(true);
  const [headerCartCount, setHeaderCartCount] = useState(0);
  const [addedRecommendation, setAddedRecommendation] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(window.localStorage.getItem("tribull-cart") || "{}");
    } catch {
      return {};
    }
  });
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [sizeError, setSizeError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; name: string; discountType: "percentage" | "fixed"; value: number; minimumOrderAmount: number } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ kind: "idle" | "error" | "success"; message: string }>({ kind: "idle", message: "" });

  useEffect(() => {
    const continueCheckoutAfterLogin = () => {
      try {
        const selection = JSON.parse(window.sessionStorage.getItem("tribull-checkout-selection") || "null") as { productId?: string } | null;
        if (selection?.productId === (routeProductId || storedProduct?.id)) setLocation("/checkout");
      } catch {
        // Ignore malformed checkout state; checkout validation handles it.
      }
    };
    window.addEventListener("tribull-customer-authenticated", continueCheckoutAfterLogin);
    return () => window.removeEventListener("tribull-customer-authenticated", continueCheckoutAfterLogin);
  }, [routeProductId, storedProduct?.id, setLocation]);

  useEffect(() => {
    window.localStorage.setItem("tribull-cart", JSON.stringify(cart));
    setHeaderCartCount(Object.values(cart).reduce((total, quantityValue) => total + quantityValue, 0));
  }, [cart]);

  useEffect(() => {
    const syncHeaderCart = () => {
      try {
        const savedCart = JSON.parse(window.localStorage.getItem("tribull-cart") || "{}") as Record<string, number>;
        setCart(savedCart);
        setHeaderCartCount(Object.values(savedCart).reduce((total, quantityValue) => total + quantityValue, 0));
      } catch {
        setHeaderCartCount(0);
      }
    };
    syncHeaderCart();
    window.addEventListener("tribull-cart-updated", syncHeaderCart);
    return () => window.removeEventListener("tribull-cart-updated", syncHeaderCart);
  }, []);

  useEffect(() => {
    let active = true;
    const loadStoredProduct = () => {
      const cachedProduct = getCachedProduct(routeProductId);
      if (cachedProduct) setStoredProduct(cachedProduct);
      setIsProductLoading(!cachedProduct);
      setRouteLoading(!cachedProduct);
      setProductLoadError(false);
      if (!routeProductId || !/^[A-Za-z0-9_-]{1,128}$/.test(routeProductId)) {
        setStoredProduct(null);
        setIsProductLoading(false);
        setRouteLoading(false);
        return;
      }
      void apiFetch(`/api/products/${encodeURIComponent(routeProductId)}`, { cache: "no-store", signal: AbortSignal.timeout(15000) })
        .then(async (response) => {
          if (!response.ok) {
            if (response.status === 404) return null;
            throw new Error("Unable to load product details.");
          }
          if (!(response.headers.get("content-type") || "").includes("application/json")) throw new Error("Product response was not JSON.");
          const product = await response.json() as Partial<{
            id: string;
            name: string;
            description: string;
            price: number;
            compareAt: number | null;
            image: string;
            mainCategory: string;
            sizes: string[];
            colors: string[];
            colorImageIndexes?: Record<string, number>;
            stock: number;
            basePrice?: number;
          }>;
          if (typeof product.id !== "string" || !product.id || typeof product.name !== "string"
            || typeof product.price !== "number" || !Number.isFinite(product.price)
            || typeof product.image !== "string" || typeof product.mainCategory !== "string"
            || !Array.isArray(product.sizes) || !Array.isArray(product.colors) || typeof product.stock !== "number"
            || (product.colorImageIndexes !== undefined && !isProductColorImageIndexes(product.colorImageIndexes))) {
            throw new Error("Product response was incomplete.");
          }
          return product as {
            id: string;
            name: string;
            description: string;
            price: number;
            compareAt: number | null;
            image: string;
            mainCategory: string;
            sizes: string[];
            colors: string[];
            colorImageIndexes?: Record<string, number>;
            stock: number;
            basePrice?: number;
          };
        })
        .then((product) => {
          if (!active) return;
          if (!product) {
            setStoredProduct(null);
            setIsProductLoading(false);
            setRouteLoading(false);
            return;
          }
          const nextProduct = {
            id: product.id,
            name: product.name,
            description: product.description,
            price: `₹${product.price.toLocaleString("en-IN")}`,
            originalPrice: product.compareAt ?? undefined,
            image: product.image,
            category: product.mainCategory,
            sizes: product.sizes,
            colors: product.colors,
            colorImageIndexes: product.colorImageIndexes,
            stock: product.stock,
            basePrice: product.basePrice,
            detailsLoaded: true,
          };
          setStoredProduct(nextProduct);
          setIsProductLoading(false);
          setRouteLoading(false);
        })
        .catch((error: unknown) => {
          console.error("Product detail request failed.", error);
          if (active) {
            if (!cachedProduct) setProductLoadError(true);
            setIsProductLoading(false);
            setRouteLoading(false);
          }
        });
    };
    loadStoredProduct();
    window.addEventListener("tribull-products-updated", loadStoredProduct);
    return () => {
      active = false;
      window.removeEventListener("tribull-products-updated", loadStoredProduct);
    };
  }, [routeProductId, id, productRetry, setRouteLoading]);

  useEffect(() => {
    let active = true;
    const loadRecommendations = () => {
      void fetchProducts()
        .then((products) => {
          if (active) {
            setCatalogProducts(products);
            setRecommendationProducts(getRecommendationProducts(products, routeProductId));
          }
        })
        .catch((error: unknown) => console.error("Product recommendations request failed.", error));
    };
    loadRecommendations();
    window.addEventListener("tribull-products-updated", loadRecommendations);
    window.addEventListener("tribull-products-cache-updated", loadRecommendations);
    return () => {
      active = false;
      window.removeEventListener("tribull-products-updated", loadRecommendations);
      window.removeEventListener("tribull-products-cache-updated", loadRecommendations);
    };
  }, [routeProductId]);
  useEffect(() => {
    let active = true;
    setSideImages([]);
    setIsSideImagesLoading(true);
    if (!routeProductId) {
      setIsSideImagesLoading(false);
      return () => { active = false; };
    }
    const pendingVariantImage = pendingColorVariantImage.current;
    const provisionalImage = pendingVariantImage?.productId === routeProductId
      ? pendingVariantImage.image
      : null;
    setSideImages(provisionalImage ? [provisionalImage] : []);
    void fetchProductSideImages(routeProductId)
      .then((images) => {
        if (active) {
          setSideImages(images);
          setIsSideImagesLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Product side images request failed.", error);
          setIsSideImagesLoading(false);
        }
      });
    return () => { active = false; };
  }, [routeProductId]);
  const product = storedProduct?.id === routeProductId ? storedProduct : null;
  const isShowingDifferentProduct = Boolean(storedProduct && storedProduct.id !== routeProductId);
  const currentProductColor = getProductColorFromName(product?.name);
  const colorVariantProducts = product?.id && currentProductColor
    ? catalogProducts.filter((candidate) => (
      candidate.id !== product.id
      && getProductColorBaseName(candidate.name) === getProductColorBaseName(product.name)
    ))
    : [];
  const variantColorNames = colorVariantProducts
    .map((candidate) => getProductColorFromName(candidate.name))
    .filter((color): color is "Black" | "White" => Boolean(color));
  const productColorNames = colorVariantProducts.length && currentProductColor
    ? [currentProductColor, ...variantColorNames]
    : product?.colors || [];
  const preferredFirstColor = currentProductColor === "Black"
    ? "White"
    : currentProductColor === "White"
      ? "Black"
      : getDefaultProductColor(productColorNames);
  const orderedProductColorNames = Array.from(
    new Map(productColorNames.map((name) => [name.toLowerCase(), name])).values(),
  ).sort((left, right) => Number(right.toLowerCase() === preferredFirstColor.toLowerCase())
    - Number(left.toLowerCase() === preferredFirstColor.toLowerCase()));
  const productColorOptions = orderedProductColorNames
    .map((name) => ({
      name,
      value: tShirtColors.find((color) => color.name.toLowerCase() === name.toLowerCase())?.value || name.toLowerCase(),
    }));
  const productColorOptionsKey = JSON.stringify(productColorOptions.map(({ name }) => name));
  const colorVariantImagesKey = JSON.stringify(colorVariantProducts.map(({ id, image }) => ({ id, image })));
  const isTShirtColorVariant = productColorOptions.length > 0;
  const hasProductColors = isTShirtColorVariant;
  const availableSizes = product?.sizes || [];
  const initialColor = currentProductColor || getDefaultProductColor(product?.colors);
  const activeColor = selectedColor ?? initialColor;
  const activeColorImagesKey = `${routeProductId || ""}:${activeColor}`;
  const colorImages = loadedColorImagesKey === activeColorImagesKey ? colorImagesState : null;
  const isColorImagesLoading = isTShirtColorVariant && Boolean(activeColor) && loadedColorImagesKey !== activeColorImagesKey;
  useEffect(() => {
    let active = true;
    setColorImages(null);
    setLoadedColorImagesKey("");
    if (!routeProductId || !activeColor) {
      setLoadedColorImagesKey(activeColorImagesKey);
      return () => { active = false; };
    }
    void fetchProductColorImages(routeProductId, activeColor)
      .then((images) => {
        if (!active) return;
        const primaryImage = images.slice(0, MAX_PRODUCT_GALLERY_IMAGES).find((image): image is string => Boolean(image));
        preloadColorImage(primaryImage, preloadedColorImages.current);
        if (images.some(Boolean)) {
          setColorImages(images);
          setImageFailed(false);
        }
        setLoadedColorImagesKey(activeColorImagesKey);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Product color gallery request failed.", error);
          setLoadedColorImagesKey(activeColorImagesKey);
        }
      });
    return () => { active = false; };
  }, [routeProductId, activeColor, activeColorImagesKey]);
  useEffect(() => {
    if (!product?.id || productColorOptions.length < 2) return;
    let active = true;
    const colorVariantImages = JSON.parse(colorVariantImagesKey) as Array<{ id: string; image: string }>;
    if (colorVariantImages.length) {
      for (const variant of colorVariantImages) {
        preloadColorImage(variant.image, preloadedColorImages.current);
      }
      return () => { active = false; };
    }
    const colorNames = JSON.parse(productColorOptionsKey) as string[];
    for (const colorName of colorNames) {
      if (colorName.trim().toLowerCase() === activeColor.trim().toLowerCase()) continue;
      void fetchProductColorImages(product.id, colorName)
        .then((images) => {
          if (!active) return;
          const primaryImage = images.slice(0, MAX_PRODUCT_GALLERY_IMAGES).find((image): image is string => Boolean(image));
          preloadColorImage(primaryImage, preloadedColorImages.current);
        })
        .catch((error: unknown) => {
          if (active) console.error(`Product ${colorName} image preload failed.`, error);
        });
    }
    return () => { active = false; };
  }, [activeColor, colorVariantImagesKey, product?.id, productColorOptions.length, productColorOptionsKey]);
  const colorGalleryImages = colorImages?.slice(0, MAX_PRODUCT_GALLERY_IMAGES);
  const productImageViews = (colorGalleryImages?.some(Boolean) ? colorGalleryImages : sideImages)
    .slice(0, MAX_PRODUCT_GALLERY_IMAGES);
  const availableProductImageIndexes = productImageViews.flatMap((image, index) => image ? [index] : []);
  const selectedProductImage = productImageViews[selectedImageIndex] || "";
  const selectedProductImagePosition = availableProductImageIndexes.indexOf(selectedImageIndex);
  const checkoutProductImage = isTShirtColorVariant
    ? colorImages?.[MAX_PRODUCT_GALLERY_IMAGES] || selectedProductImage || product?.image || ""
    : selectedProductImage || product?.image || "";

  useEffect(() => {
    if (isColorImagesLoading) return;
    if (selectedProductImage) return;
    const mappedImageIndex = activeColor
      ? product?.colorImageIndexes?.[activeColor.trim().toLowerCase()]
      : undefined;
    const nextImageIndex = mappedImageIndex !== undefined && availableProductImageIndexes.includes(mappedImageIndex)
      ? mappedImageIndex
      : availableProductImageIndexes[0];
    if (nextImageIndex !== undefined && nextImageIndex !== selectedImageIndex) {
      setSelectedImageIndex(nextImageIndex);
    }
  }, [activeColor, availableProductImageIndexes, isColorImagesLoading, product?.colorImageIndexes, selectedImageIndex, selectedProductImage]);

  const updateGalleryZoomPosition = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" && !isDraggingGalleryZoom) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setGalleryZoomPosition({
      x: Math.min(100, Math.max(0, ((event.clientX - bounds.left) / bounds.width) * 100)),
      y: Math.min(100, Math.max(0, ((event.clientY - bounds.top) / bounds.height) * 100)),
    });
    setIsGalleryZoomActive(true);
  };

  const navigateGallery = (direction: "next" | "prev") => {
    if (availableProductImageIndexes.length < 2) return;
    const currentPosition = Math.max(0, selectedProductImagePosition);
    const nextPosition = direction === "next"
      ? (currentPosition + 1) % availableProductImageIndexes.length
      : (currentPosition - 1 + availableProductImageIndexes.length) % availableProductImageIndexes.length;
    setSelectedImageIndex(availableProductImageIndexes[nextPosition]);
    setImageFailed(false);
    setIsGalleryZoomActive(false);
    setIsDraggingGalleryZoom(false);
  };

  useEffect(() => {
    if (!product?.id || !product.image || initializedProductId.current === product.id) return;
    initializedProductId.current = product.id;
    const pendingImage = pendingColorVariantImage.current;
    pendingColorVariantImage.current = null;
    setSelectedImageIndex(pendingImage && pendingImage.productId === product.id ? pendingImage.imageIndex : 0);
    setSelectedColor(getProductColorFromName(product.name) || getDefaultProductColor(product.colors));
    setImageFailed(false);
    setIsGalleryZoomActive(false);
    setIsDraggingGalleryZoom(false);
    setFailedThumbnailIndexes([]);
  }, [product?.id, product?.image, product?.colors, product?.name]);

  useEffect(() => {
    if (!product || !appliedCoupon) return;
    const currentPrice = Number(product.price.replace(/[^0-9]/g, ""));
    if (currentPrice * quantity < appliedCoupon.minimumOrderAmount) {
      setAppliedCoupon(null);
      setCouponFeedback({ kind: "error", message: `Coupon removed: minimum order is ₹${appliedCoupon.minimumOrderAmount.toLocaleString("en-IN")}.` });
    }
  }, [product, appliedCoupon, quantity, selectedSize, activeColor]);

  if (!product) {
    return (
      <div className="product-detail-page">
        <main className="product-detail-page__state" role="status">
          {isProductLoading || isShowingDifferentProduct ? "Loading product…" : productLoadError ? (
            <><p>We could not load this product. Please check your connection and try again.</p><button type="button" onClick={() => setProductRetry((retry) => retry + 1)}>Retry</button></>
          ) : (
            <><p>Product Not Found</p><Link href="/products">Back to shopping</Link></>
          )}
        </main>
      </div>
    );
  }

  const priceValue = Number(product.price.replace(/[^0-9]/g, ""));
  const isOutOfStock = typeof product.stock === "number" && product.stock <= 0;
  const originalPriceValue = resolveOriginalPrice(product) ?? (product.basePrice && product.basePrice > priceValue ? product.basePrice : undefined);
  const originalPriceNumber = typeof originalPriceValue === "number" ? originalPriceValue : undefined;
  const originalProductPrice = typeof product.basePrice === "number" && product.basePrice > priceValue ? product.basePrice : priceValue;
  const productDiscountPerUnit = Math.max(0, originalProductPrice - priceValue);
  const productDescription = product.description?.trim();

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) { setCouponFeedback({ kind: "error", message: "Enter a coupon code." }); return; }
    try {
      const response = await apiFetch(`/api/marketing/coupons/${encodeURIComponent(code)}`, { cache: "no-store" });
      const result = await response.json() as { error?: string; id?: string; code?: string; name?: string; discountType?: "percentage" | "fixed"; value?: number; minimumOrderAmount?: number };
      if (!response.ok || !result.id || !result.code || !result.name || !result.discountType || typeof result.value !== "number" || typeof result.minimumOrderAmount !== "number") throw new Error(result.error || "Coupon is invalid or unavailable.");
      if (priceValue * quantity < result.minimumOrderAmount) throw new Error(`This coupon requires a minimum order of ₹${result.minimumOrderAmount.toLocaleString("en-IN")}.`);
      setAppliedCoupon({ code: result.code, name: result.name, discountType: result.discountType, value: result.value, minimumOrderAmount: result.minimumOrderAmount });
      setCouponFeedback({ kind: "success", message: `${result.name}: ${result.discountType === "percentage" ? `${result.value}% off` : `₹${result.value.toLocaleString("en-IN")} off`}. Minimum order ₹${result.minimumOrderAmount.toLocaleString("en-IN")}.` });
    } catch (error) { setAppliedCoupon(null); setCouponFeedback({ kind: "error", message: error instanceof Error ? error.message : "Coupon is invalid or unavailable." }); }
  };

  const couponDiscountPerUnit = appliedCoupon && priceValue * quantity >= appliedCoupon.minimumOrderAmount
    ? appliedCoupon.discountType === "percentage" ? priceValue * appliedCoupon.value / 100 : Math.min(appliedCoupon.value, priceValue * quantity) / quantity
    : 0;
  const productSubtotal = priceValue * quantity;
  const productDiscountTotal = productDiscountPerUnit * quantity;
  const couponDiscountTotal = Math.min(productSubtotal, Math.round(couponDiscountPerUnit * quantity * 100) / 100);
  const finalProductTotal = Math.max(0, productSubtotal - couponDiscountTotal);

  const benefitItems = [
    { icon: Layers, title: "Premium Quality Fabric", detail: "Soft, comfortable and premium-quality fabric for everyday wear." },
    { icon: Flame, title: "Warm & Cozy Feel", detail: "Designed to keep you comfortable and cozy throughout the day." },
    { icon: Shirt, title: "Trendy Oversized Fit", detail: "Relaxed fit for a modern streetwear look." },
    { icon: ShieldCheck, title: "Durable Stitching", detail: "Made with attention to detail for lasting everyday use." },
    { icon: Sparkles, title: "Easy to Style", detail: "Perfect for casual outings, travel and everyday streetwear." },
  ];

  const accordionMap = {
    details: {
      title: "Product Details",
      content: "Crafted for everyday streetwear rotation, this tee balances soft-touch comfort with understated structure. The fabric is breathable, durable, and printed to stay fresh through repeat wear.",
    },
    fit: {
      title: "Fit & Care",
      content: "Standard fit with a roomier silhouette. Machine wash cold with like colors, inside out. Avoid direct ironing on the print and do not use bleach.",
    },
    shipping: {
      title: "Shipping & Returns",
      content: "Dispatch within 24–48 hours. Easy exchanges within eligible return windows for unworn items. Delivery estimates vary by PIN code and courier availability.",
    },
  } as const;

  const checkoutCurrentProduct = () => {
    if (isOutOfStock || !product.detailsLoaded || isColorImagesLoading) return;
    if (availableSizes.length > 0 && !selectedSize) {
      setSizeError("Please select a size before checking out.");
      return;
    }
    const productId = product.id || routeProductId || "";
    const metadata = {
      productId,
      name: product.name,
      price: priceValue,
      originalPrice: originalPriceNumber,
      image: checkoutProductImage,
      ...(appliedCoupon ? {
        couponCode: appliedCoupon.code,
        couponDiscountType: appliedCoupon.discountType,
        couponValue: appliedCoupon.value,
        couponMinimumOrderAmount: appliedCoupon.minimumOrderAmount,
      } : {}),
      size: selectedSize,
      color: isTShirtColorVariant ? activeColor : "",
      variant: `${selectedSize ? `Size: ${selectedSize}` : ""}${isTShirtColorVariant ? `${selectedSize ? " / " : ""}Colour: ${activeColor}` : ""}`,
    };
    window.sessionStorage.setItem("tribull-checkout-selection", JSON.stringify({ productId, quantity, metadata }));
    setLocation("/checkout");
  };

  const addCurrentProductToCart = () => {
    if (isOutOfStock || !product.detailsLoaded || isColorImagesLoading) return;
    if (availableSizes.length > 0 && !selectedSize) {
      setSizeError("Please select a size before adding to cart.");
      return;
    }

    const productId = product.id || routeProductId || "";
    if (!productId) {
      toast.error("This product could not be added to cart.");
      return;
    }
    if ((cart[productId] || 0) > 0) {
      window.dispatchEvent(new Event("tribull-open-cart"));
      return;
    }

    const metadata = {
      productId,
      name: product.name,
      price: priceValue,
      originalPrice: originalPriceNumber,
      image: checkoutProductImage,
      ...(appliedCoupon ? {
        couponCode: appliedCoupon.code,
        couponDiscountType: appliedCoupon.discountType,
        couponValue: appliedCoupon.value,
        couponMinimumOrderAmount: appliedCoupon.minimumOrderAmount,
      } : {}),
      size: selectedSize,
      color: isTShirtColorVariant ? activeColor : "",
      variant: `${selectedSize ? `Size: ${selectedSize}` : ""}${isTShirtColorVariant ? `${selectedSize ? " / " : ""}Colour: ${activeColor}` : ""}`,
    };

    try {
      const cartItems = JSON.parse(window.localStorage.getItem("tribull-cart-items") || "{}") as Record<string, unknown>;
      const nextCart = { ...cart, [productId]: quantity };
      window.localStorage.setItem("tribull-cart-items", JSON.stringify({ ...cartItems, [productId]: metadata }));
      window.localStorage.setItem("tribull-cart", JSON.stringify(nextCart));
      setCart(nextCart);
      window.dispatchEvent(new Event("tribull-cart-updated"));
      toast.success(`${product.name} added to cart.`);
    } catch (error) {
      console.error("Could not add product details to the cart.", error);
      toast.error("Product was not added to cart. Please try again.");
    }
  };

  const isCurrentProductInCart = Boolean(cart[product.id || routeProductId || ""]);

  const quantityControl = (
    <div className="product-detail-qty" aria-label="Quantity selector">
      <button type="button" onClick={() => setQuantity((current) => Math.max(1, current - 1))} aria-label="Decrease quantity">
        <Minus size={16} />
      </button>
      <span>{quantity}</span>
      <button
        type="button"
        onClick={() => setQuantity((current) => Math.min(product.stock ?? Number.MAX_SAFE_INTEGER, current + 1))}
        aria-label="Increase quantity"
        disabled={isOutOfStock || (typeof product.stock === "number" && quantity >= product.stock)}
      >
        <Plus size={16} />
      </button>
    </div>
  );

  const addRecommendationToCart = (recommendation: ProductData) => {
    const productId = recommendation.id;
    if (!productId || recommendation.stock === 0) return;
    if ((cart[productId] || 0) > 0) {
      window.dispatchEvent(new Event("tribull-open-cart"));
      return;
    }

    const price = Number(recommendation.price.replace(/[^0-9]/g, ""));
    const nextCart = { ...cart, [productId]: 1 };
    const cartItems = JSON.parse(window.localStorage.getItem("tribull-cart-items") || "{}") as Record<string, unknown>;
    window.localStorage.setItem("tribull-cart-items", JSON.stringify({
      ...cartItems,
      [productId]: {
        productId,
        name: recommendation.name,
        price,
        originalPrice: resolveOriginalPrice(recommendation),
        image: recommendation.image,
        variant: "",
        size: "",
        color: "",
      },
    }));
    window.localStorage.setItem("tribull-cart", JSON.stringify(nextCart));
    setCart(nextCart);
    window.dispatchEvent(new Event("tribull-cart-updated"));
    setAddedRecommendation(productId);
    window.setTimeout(() => {
      setAddedRecommendation((current) => current === productId ? null : current);
    }, 1200);
  };

  const renderColorPicker = (placement: "mobile" | "desktop") => hasProductColors ? (
    <div className={`product-detail-color-option product-detail-color-option--${placement}`}>
      <span>Colour: {activeColor}</span>
      <div className="product-detail-swatches" aria-label="Choose T-shirt colour">
        {productColorOptions.map((option) => (
          <button
            key={option.name}
            data-color={option.name}
            className={activeColor === option.name ? "is-selected" : ""}
            type="button"
            onClick={() => {
              const variantProduct = colorVariantProducts.find(
                (candidate) => getProductColorFromName(candidate.name)?.toLowerCase() === option.name.toLowerCase(),
              );
              if (variantProduct) {
                pendingColorVariantImage.current = {
                  productId: variantProduct.id,
                  imageIndex: 0,
                  image: variantProduct.image,
                };
                setStoredProduct(getProductDataFromStorefront(variantProduct));
                setSideImages([variantProduct.image]);
                setIsSideImagesLoading(true);
                setIsProductLoading(false);
                setRouteLoading(false);
                setProductLoadError(false);
                setSelectedImageIndex(0);
                setSelectedColor(option.name);
                setImageFailed(false);
                setIsGalleryZoomActive(false);
                setLocation(productHref(variantProduct));
                return;
              }
              setSelectedColor(option.name);
              setImageFailed(false);
              setIsGalleryZoomActive(false);
            }}
            aria-label={`Select ${option.name} T-shirt`}
            aria-pressed={activeColor === option.name}
            title={option.name}
            style={{
              background: option.value,
              ...(option.name === "White"
                ? { boxShadow: "inset 0 0 0 1px rgba(25, 25, 24, 0.5)" }
                : {}),
            }}
          />
        ))}
      </div>
    </div>
  ) : null;

  return (
    <div className="product-detail-page">
      <MovingNavbar className="product-detail-page__announcement" />

      <header className="site-header" aria-label="Main nav">
        <MobileCategoryMenu />
        <a className="wordmark" href="/" aria-label="Tribull home">
          <img src={logo} alt="TRIBULL" />
        </a>
        <HeaderActions />
      </header>

      <main className="product-detail-page__main">
        <div className="product-detail-page__shell">
          <section
            className={`product-detail-gallery${isGalleryZoomActive ? " is-zoom-active" : ""}`}
            aria-label="Product gallery"
          >
            <div className="product-detail-gallery__status">
              <span className="product-detail-gallery__count">
                {isSideImagesLoading
                  ? "Loading"
                  : `${String(selectedProductImagePosition >= 0 ? selectedProductImagePosition + 1 : 0).padStart(2, "0")} / ${String(availableProductImageIndexes.length).padStart(2, "0")}`}
              </span>
            </div>

            <div className="product-detail-gallery__body">
              <div className="product-detail-gallery__thumbs" aria-label="Product image views">
                {availableProductImageIndexes.map((viewIndex, viewPosition) => {
                  const image = productImageViews[viewIndex];
                  if (!image) return null;
                  return (
                  <button
                    key={`${image}-${viewIndex}`}
                    type="button"
                    className={selectedImageIndex === viewIndex ? "is-active" : ""}
                    onClick={() => {
                      setSelectedImageIndex(viewIndex);
                      setImageFailed(false);
                      setIsGalleryZoomActive(false);
                      setIsDraggingGalleryZoom(false);
                    }}
                    aria-label={`View product image ${viewPosition + 1}`}
                    aria-pressed={selectedImageIndex === viewIndex}
                  >
                    {failedThumbnailIndexes.includes(viewIndex) ? <span aria-hidden="true">Image</span> : <img src={image} alt="" aria-hidden="true" onError={() => setFailedThumbnailIndexes((current) => current.includes(viewIndex) ? current : [...current, viewIndex])} />}
                  </button>
                  );
                })}
              </div>
              <div className="product-detail-gallery__media">
                <div
                  className={`product-detail-gallery__viewport${isTShirtColorVariant ? " product-detail-gallery__viewport--shirt" : ""}${selectedProductImage && !imageFailed ? " product-detail-gallery__viewport--zoomable" : ""}`}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setIsGalleryZoomActive(true);
                  }}
                  onPointerMove={updateGalleryZoomPosition}
                  onPointerLeave={() => {
                    if (!isDraggingGalleryZoom) setIsGalleryZoomActive(false);
                  }}
                  onPointerDown={(event) => {
                    if (event.pointerType !== "mouse") return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setIsDraggingGalleryZoom(true);
                    updateGalleryZoomPosition(event);
                  }}
                  onPointerUp={(event) => {
                    if (event.pointerType !== "mouse") return;
                    setIsDraggingGalleryZoom(false);
                    const bounds = event.currentTarget.getBoundingClientRect();
                    setIsGalleryZoomActive(
                      event.clientX >= bounds.left && event.clientX <= bounds.right
                      && event.clientY >= bounds.top && event.clientY <= bounds.bottom,
                    );
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                      event.currentTarget.releasePointerCapture(event.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    setIsDraggingGalleryZoom(false);
                    setIsGalleryZoomActive(false);
                  }}
                  title={selectedProductImage && !imageFailed ? "Hover or drag to zoom" : undefined}
                >
                  {imageFailed ||
                  (!selectedProductImage && !isSideImagesLoading) ? (
                    <span className="product-detail-gallery__fallback">
                      Image unavailable
                    </span>
                  ) : selectedProductImage ? (
                    <img
                      src={selectedProductImage}
                      alt={product.name}
                      onError={() => setImageFailed(true)}
                      draggable={false}
                    />
                  ) : null}
                </div>
                {isGalleryZoomActive && selectedProductImage && !imageFailed && (
                  <div className="product-detail-gallery__zoom" aria-hidden="true">
                    <img
                      src={selectedProductImage}
                      alt=""
                      draggable={false}
                      style={{
                        transform: `translate(${25 - galleryZoomPosition.x}%, ${25 - galleryZoomPosition.y}%)`,
                      }}
                    />
                  </div>
                )}
                <div className="product-detail-gallery__nav">
                  <button type="button" onClick={() => navigateGallery("prev")} aria-label="Previous image view" disabled={availableProductImageIndexes.length < 2}>
                    <ChevronLeft size={18} />
                  </button>
                  <button type="button" onClick={() => navigateGallery("next")} aria-label="Next image view" disabled={availableProductImageIndexes.length < 2}>
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="product-detail-panel" aria-label="Product information">
            <div className="product-detail-panel__eyebrow">{product.category}</div>
            <h1 className="product-detail-panel__heading">{product.name}</h1>

            <ProductPrice
              sellingPrice={product.price}
              originalPrice={originalPriceValue}
              productName={product.name}
              className="product-price--detail"
            />
            <div className="product-detail-quantity-color-row">
              {quantityControl}
              {renderColorPicker("mobile")}
            </div>
            {typeof product.stock === "number" && (
              <p className="product-detail-stock" aria-live="polite">
                {product.stock > 0 ? `${product.stock} available` : "Currently out of stock"}
              </p>
            )}

            {productDescription && <p className="product-detail-panel__description">{productDescription}</p>}

            {availableSizes.length > 0 && <div className="product-detail-option">
              <div className="product-detail-option__header">
                <span>Size</span>
                <button type="button" className="product-detail-option__guide" onClick={() => setIsSizeGuideOpen(true)}>Size guide</button>
              </div>
              <div className="product-detail-size-summary">
                <span>{selectedSize ? `Selected: ${selectedSize}` : "Choose your size"}</span>
              </div>

              <div className="product-detail-sizes">
                {availableSizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={selectedSize === size ? "is-selected" : ""}
                    onClick={() => {
                      setSelectedSize(size);
                      setSizeError("");
                    }}
                  >
                    {size}
                  </button>
                ))}
              </div>
              {sizeError ? <p className="product-detail-option__error">{sizeError}</p> : null}
            </div>}

            {renderColorPicker("desktop")}

            <div className="product-detail-coupon" aria-label="Coupon code">
              <label htmlFor="product-coupon">Enter coupon code</label>
              <div className="product-detail-pincode__field">
                <input id="product-coupon" value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setCouponFeedback({ kind: "idle", message: "" }); }} placeholder="Enter coupon code" maxLength={32} />
                <button type="button" onClick={() => void applyCoupon()}>Apply</button>
              </div>
              {couponFeedback.kind !== "idle" && <p className={couponFeedback.kind === "success" ? "is-success" : "is-error"}>{couponFeedback.message}</p>}
            </div>

            <div className="product-detail-price-summary" aria-label="Price summary">
              <div><span>Original product price</span><strong>₹{(originalProductPrice * quantity).toLocaleString("en-IN")}</strong></div>
              {productDiscountTotal > 0 && <div><span>Product discount</span><strong>-₹{productDiscountTotal.toLocaleString("en-IN")}</strong></div>}
              {appliedCoupon && couponDiscountTotal > 0 && <div><span>Coupon {appliedCoupon.code}</span><strong>-₹{couponDiscountTotal.toLocaleString("en-IN")}</strong></div>}
              <div className="product-detail-price-summary__total"><span>Final price</span><strong>₹{finalProductTotal.toLocaleString("en-IN")}</strong></div>
              {appliedCoupon && <button type="button" onClick={() => { setAppliedCoupon(null); setCouponFeedback({ kind: "idle", message: "" }); }}>Remove Coupon</button>}
            </div>

            <div className="product-detail-cta-row">
              <button type="button" className="product-detail-add-to-cart product-detail-buy-now" onClick={checkoutCurrentProduct} disabled={isOutOfStock || !product.detailsLoaded || isColorImagesLoading}>
                {isOutOfStock ? null : <ShoppingBag size={18} />}
                {isOutOfStock ? "Out of stock" : "Buy now"}
                {!isOutOfStock && <ArrowRight size={18} />}
              </button>
              <button
                type="button"
                className={`product-detail-cta-cart-icon ${isCurrentProductInCart ? "is-added" : ""}`}
                onClick={addCurrentProductToCart}
                disabled={isOutOfStock || !product.detailsLoaded || isColorImagesLoading}
                aria-label={isCurrentProductInCart ? "Added to cart" : "Add to cart"}
                title={isCurrentProductInCart ? "Added to cart" : "Add to cart"}
              >
                {isCurrentProductInCart ? <Check size={20} /> : <ShoppingCart size={20} />}
              </button>
            </div>

            <div className="product-detail-features" aria-label="Performance details">
              {[
                { icon: ShieldCheck, label: "Premium quality" },
                { icon: Truck, label: "Free shipping" },
                { icon: PackageCheck, label: "Express dispatch" },
                { icon: Sparkles, label: "Limited edit" },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="product-detail-feature">
                  <Icon size={18} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="product-detail-benefits" aria-label="Product benefits">
          <h2>Key highlights</h2>
          {benefitItems.map(({ icon: Icon, ...benefit }) => (
            <div key={benefit.title} className="product-detail-benefit">
              <span className="product-detail-benefit__icon" aria-hidden="true"><Icon size={28} strokeWidth={1.6} /></span>
              <div className="product-detail-benefit__copy">
                <h3>{benefit.title}</h3>
                <p>{benefit.detail}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="product-detail-info" aria-label="Product details and policies">
          <h2>Product description</h2>
          <div className="product-detail-info__tabs" aria-label="Product details">
            {Object.entries(accordionMap).map(([key, item]) => {
              const isActive = activeInfoTab === key && isInfoOpen;
              return (
                <div className={`product-detail-info__item ${isActive ? "is-active" : ""}`} key={key}>
                  <button
                    type="button"
                    aria-expanded={isActive}
                    onClick={() => {
                      if (activeInfoTab === key) setIsInfoOpen((open) => !open);
                      else {
                        setActiveInfoTab(key as typeof activeInfoTab);
                        setIsInfoOpen(true);
                      }
                    }}
                  >
                    <span>{item.title}</span>
                    {isActive ? <Minus size={17} /> : <Plus size={17} />}
                  </button>
                  {isActive ? <p>{item.content}</p> : null}
                </div>
              );
            })}
          </div>
        </section>

        <section className="product-detail-recommendations" aria-labelledby="you-may-also-like">
          <div className="product-detail-recommendations__header">
            <p>Style it your way</p>
            <h2 id="you-may-also-like">Frequently bought together</h2>
          </div>

          <div className="product-detail-recommendations__grid">
            {recommendationProducts.map((recommendation) => (
              <article
                key={recommendation.id}
                className="product-detail-recommendation-card"
              >
                <Link href={productHref(recommendation)}>
                  <div className="product-detail-recommendation-card__image">
                    <ProductCardImage productId={recommendation.id} src={recommendation.image} images={recommendation.images} alt={recommendation.name} preloadHoverImage decoding="async" />
                  </div>
                </Link>
                <div className="product-detail-recommendation-card__details">
                  <Link href={productHref(recommendation)} className="product-detail-recommendation-card__info">
                    <h3>{recommendation.name}</h3>
                    <ProductPrice
                      sellingPrice={recommendation.price}
                      originalPrice={resolveOriginalPrice(recommendation)}
                      productName={recommendation.name}
                    />
                  </Link>
                  <button
                    type="button"
                    className="product-detail-recommendation-card__cart"
                    aria-label={addedRecommendation === recommendation.id ? `${recommendation.name} added to cart` : `Add ${recommendation.name} to cart`}
                    disabled={recommendation.stock === 0}
                    onClick={() => addRecommendationToCart(recommendation)}
                  >
                    {addedRecommendation === recommendation.id ? <Check size={18} /> : <ShoppingCart size={18} />}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {isSizeGuideOpen ? (
        <div className="product-detail-guides" aria-modal="true" role="dialog" aria-label="Size guide">
          <div className="product-detail-guides__panel">
            <div className="product-detail-guides__header">
              <h3>Size guide</h3>
              <button type="button" onClick={() => setIsSizeGuideOpen(false)} aria-label="Close size guide">
                <ChevronUp size={18} />
              </button>
            </div>
            <div className="product-detail-guides__grid">
              {[
                ["XS", "Chest 34\" / Length 26\""],
                ["S", "Chest 36\" / Length 27\""],
                ["M", "Chest 38\" / Length 28\""],
                ["L", "Chest 40\" / Length 29\""],
                ["XL", "Chest 42\" / Length 30\""],
                ["XXL", "Chest 44\" / Length 31\""],
              ].map(([size, measurements]) => (
                <div key={size} className="product-detail-guides__row">
                  <span>{size}</span>
                  <small>{measurements}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="product-detail-sticky-cart" aria-label="Quick checkout">
        <div>
          <ProductPrice
            sellingPrice={product.price}
            originalPrice={resolveOriginalPrice(product)}
            productName={product.name}
            className="product-price--sticky"
          />
        </div>
        <button type="button" onClick={checkoutCurrentProduct} disabled={isOutOfStock || !product.detailsLoaded || isColorImagesLoading}>
          {isOutOfStock ? "Out of stock" : "Buy now"}
        </button>
      </div>
    </div>
  );
}
