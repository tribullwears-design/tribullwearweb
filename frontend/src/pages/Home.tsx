// Tribull Home — Figma node 103:83 with rich scroll-triggered animations, staggered reveals, and parallax.
import { ArrowLeft, ArrowRight, ArrowUpRight, Instagram, MapPin, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import MobileCategoryMenu from "../components/MobileCategoryMenu";
import HeaderActions from "../components/HeaderActions";
import MovingNavbar from "../components/MovingNavbar";
import ProductPrice from "../components/ProductPrice";
import ProductCardImage from "../components/ProductCardImage";
import { defaultCategoryHierarchy, getStorefrontCategoryHierarchy, getStorefrontHomeCategories, useCategoryHierarchy, type CategoryHierarchy } from "../lib/categoryHierarchy";
import { getShowcaseProductImage } from "../lib/storefrontProductImage";
import { fetchProducts, getCachedProducts, getEligibleStorefrontProducts, productHref, refreshProducts } from "../lib/products";
import { getBestSellingProducts, getNewArrivals } from "../lib/homeProducts";
import type { StorefrontProduct } from "../lib/products";
import { loadCategoryBanner } from "../lib/categoryBanners";
import { fetchPublicReviews, type PublicReview } from "../lib/reviews";
import { useSiteLogo } from "../contexts/SiteLogoContext";

const brandAssets = {
  logo: "/products/logo.png",
  hero: "/products/homebanner.jpg",
  cinema: "/products/cinema.png",
  sports: "/products/sports.png",
  games: "/products/games.png",
  motorsports: "/products/motosports.jpg",
};

const corporateProductImages = [
  { src: "/products/corporate.png", alt: "White corporate polo with Your Logo" },
  { src: "/products/corporate1.png", alt: "Black corporate polo with Your Logo" },
] as const;

const customizeProductImages = [
  { src: "/products/customize.png", alt: "White oversized t-shirt with Your Design", mobileScale: "wide" },
  { src: "/products/customize2.png", alt: "Black oversized t-shirt with Your Design", mobileScale: "square" },
  { src: "/products/customize1.png", alt: "White hoodie with Your Design" },
  { src: "/products/customize3.png", alt: "Black hoodie with Your Design" },
] as const;

const whatsappUrl = (message: string) => `https://wa.me/916385400605?text=${encodeURIComponent(message)}`;

const categoryHierarchyFallback: CategoryHierarchy = defaultCategoryHierarchy;
type HomeVideo = { id: string; title: string; url: string; thumbnail?: string; category?: string };
function cls(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(" ");
}

function Wordmark({ inverse = false }: { inverse?: boolean }) {
  const logo = useSiteLogo();
  return (
    <a className={`wordmark ${inverse ? "wordmark--inverse" : ""}`} href="#top" aria-label="Tribull home">
      <img src={logo} alt="TRIBULL" />
    </a>
  );
}

function Reveal({ children, className = "", id }: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return <div id={id} className={className}>{children}</div>;
}

function ProductCard({ productId, item, images, showMeta = true, href, originalPrice, loading = "lazy" }: { productId: string; item: string[]; images?: string[]; showMeta?: boolean; href: string; originalPrice?: number; loading?: "eager" | "lazy" }) {
  return (
    <Link href={href} className="product-card-link" aria-label={`Browse products, including ${item[1]}`} draggable={false}>
      <article className="product-card">
        <div className="product-card__image">
          <ProductCardImage productId={productId} src={item[0]} images={images} alt={item[1]} loading={loading} fetchPriority={loading === "eager" ? "high" : "auto"} decoding="async" draggable={false} />
        </div>
        {showMeta && <div className="product-card__meta"><h3>{item[1]}</h3><ProductPrice sellingPrice={item[2]} originalPrice={originalPrice} productName={item[1]} /></div>}
      </article>
    </Link>
  );
}

function AutoProductSlideshow({ images }: { images: readonly { src: string; alt: string; mobileScale?: "wide" | "square" }[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedImages, setLoadedImages] = useState<string[]>([]);

  useEffect(() => {
    if (loadedImages.length !== images.length) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % images.length);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [images.length, loadedImages.length]);

  return (
    <div className="cooperate-option__media">
      {images.map((image, index) => (
        <img
          key={image.src}
          src={image.src}
          alt={image.alt}
          aria-hidden={index !== activeIndex}
          className={`cooperate-option__slideshow-image${image.mobileScale ? ` cooperate-option__slideshow-image--${image.mobileScale}` : ""} ${index === activeIndex ? "is-active" : ""}`}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoadedImages((loaded) => loaded.includes(image.src) ? loaded : [...loaded, image.src])}
          onError={() => console.error(`Product slideshow image failed to load: ${image.src}`)}
        />
      ))}
    </div>
  );
}

export default function Home() {
  const fetchedHierarchy = useCategoryHierarchy(categoryHierarchyFallback);
  const hierarchy = getStorefrontCategoryHierarchy(fetchedHierarchy);
  const mainCategories = getStorefrontHomeCategories(hierarchy);
  const [catalogProducts, setCatalogProducts] = useState<StorefrontProduct[]>(() => getCachedProducts());
  const [homeVideos, setHomeVideos] = useState<HomeVideo[]>([]);
  const [videosError, setVideosError] = useState("");
  const [submittedReviews, setSubmittedReviews] = useState<PublicReview[]>([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [customerReviewsScrollable, setCustomerReviewsScrollable] = useState(false);
  const [homeBanner, setHomeBanner] = useState<Awaited<ReturnType<typeof loadCategoryBanner>>>(null);
  const [homeBannerImageLoaded, setHomeBannerImageLoaded] = useState(false);
  const [homeBannerImageFailed, setHomeBannerImageFailed] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const lifestyleSectionRef = useRef<HTMLElement>(null);
  const lifestyleTrackRef = useRef<HTMLDivElement>(null);
  const lifestyleViewportRef = useRef<HTMLDivElement>(null);
  const lifestyleSlideRef = useRef<HTMLDivElement>(null);
  const customerReviewTrackRef = useRef<HTMLDivElement>(null);
  const [lifestyleIndex, setLifestyleIndex] = useState(0);
  const [lifestyleStep, setLifestyleStep] = useState(0);
  const [lifestyleVisibleCount, setLifestyleVisibleCount] = useState(3);
  const [lifestyleTransitioning, setLifestyleTransitioning] = useState(false);
  const [lifestylePendingIndex, setLifestylePendingIndex] = useState<number | null>(null);
  const [lifestyleMediaReady, setLifestyleMediaReady] = useState(false);
  const [lifestyleSectionVisible, setLifestyleSectionVisible] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const lifestyleVideoRefs = useRef(new Map<string, HTMLVideoElement>());

  useEffect(() => {
    let dragStart: { x: number; y: number } | null = null;
    const draggingClass = "is-mouse-dragging";
    const clearDrag = () => {
      dragStart = null;
      document.documentElement.classList.remove(draggingClass);
    };
    const handlePointerDown = (event: PointerEvent) => {
      dragStart = event.pointerType === "mouse" && event.button === 0
        ? { x: event.clientX, y: event.clientY }
        : null;
    };
    const handlePointerMove = (event: PointerEvent) => {
      if (!dragStart || !(event.buttons & 1)) return;
      if (Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) >= 5) {
        document.documentElement.classList.add(draggingClass);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", clearDrag);
    window.addEventListener("pointercancel", clearDrag);
    window.addEventListener("blur", clearDrag);
    return () => {
      clearDrag();
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", clearDrag);
      window.removeEventListener("pointercancel", clearDrag);
      window.removeEventListener("blur", clearDrag);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const syncProducts = (refresh = false) => {
      const request = refresh ? refreshProducts() : fetchProducts();
      void request.then((products) => {
        if (active) setCatalogProducts(products);
      }).catch((error: unknown) => {
        console.error("Could not load products for the storefront.", error);
      });
    };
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
    let active = true;
    void fetch("/api/videos", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Videos could not be loaded.");
      const savedVideos = await response.json() as HomeVideo[];
      if (active) {
        setHomeVideos(savedVideos);
      }
    }).catch((error: unknown) => {
      if (active) {
        console.error("Could not load homepage videos.", error);
        if (homeVideos.length === 0) setVideosError(error instanceof Error ? error.message : "Videos could not be loaded.");
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchPublicReviews().then((reviews) => {
      if (active) {
        setSubmittedReviews(reviews);
      }
    }).catch((error: unknown) => {
      console.error("Could not load customer reviews for the storefront.", error);
      if (active) setReviewsError("Customer reviews could not be loaded.");
    }).finally(() => {
      if (active) setReviewsLoaded(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const section = lifestyleSectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") {
      setLifestyleMediaReady(true);
      setLifestyleSectionVisible(true);
      return;
    }

    const preloadObserver = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setLifestyleMediaReady(true);
        preloadObserver.disconnect();
      }
    }, { rootMargin: "600px 0px" });
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      setLifestyleSectionVisible(Boolean(entry?.isIntersecting));
    }, { threshold: 0.05 });
    preloadObserver.observe(section);
    visibilityObserver.observe(section);

    return () => {
      preloadObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    homeVideos.forEach((video, index) => {
      const element = lifestyleVideoRefs.current.get(video.id);
      if (!element) return;
      const shouldPlay = lifestyleMediaReady
        && lifestyleSectionVisible
        && index === lifestyleIndex;
      if (!shouldPlay) {
        element.pause();
        return;
      }
      void element.play().catch((error: unknown) => {
        if (error instanceof DOMException && (error.name === "AbortError" || error.name === "NotAllowedError")) return;
        console.error(`Could not play lifestyle video "${video.title}".`, error);
      });
    });
  }, [homeVideos, lifestyleIndex, lifestyleMediaReady, lifestyleSectionVisible, lifestyleVisibleCount]);

  useEffect(() => {
    let active = true;
    void loadCategoryBanner("home").then((banner) => {
      if (active) {
        setHomeBanner(banner);
        if (homeBanner?.image !== banner?.image) setHomeBannerImageLoaded(false);
        setHomeBannerImageFailed(false);
      }
    }).catch((error: unknown) => {
      console.error("Homepage banner request failed.", error);
    });
    return () => { active = false; };
  }, []);


  const lifestyleSlides = homeVideos;
  const maxLifestyleIndex = Math.max(0, lifestyleSlides.length - lifestyleVisibleCount);
  const lifestylePreloadStart = Math.max(0, lifestyleIndex - 1);
  const lifestylePreloadEnd = lifestyleIndex + Math.max(2, Math.min(lifestyleVisibleCount, 2));

  const scrollLifestyle = (direction: "left" | "right") => {
    if (lifestyleTransitioning || lifestylePendingIndex !== null) return;

    const nextIndex = direction === "left" ? lifestyleIndex - 1 : lifestyleIndex + 1;
    if (nextIndex < 0 || nextIndex > maxLifestyleIndex) return;

    const nextVideo = lifestyleVideoRefs.current.get(lifestyleSlides[nextIndex].id);
    if (!nextVideo || nextVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      setLifestylePendingIndex(nextIndex);
      return;
    }

    setLifestyleTransitioning(true);
    setLifestyleIndex(nextIndex);
  };

  useEffect(() => {
    const updateLifestyleStep = () => {
      const slide = lifestyleSlideRef.current;
      const track = lifestyleTrackRef.current;
      const viewport = lifestyleViewportRef.current;
      if (!slide || !track || !viewport) return;
      const styles = window.getComputedStyle(track);
      const gap = Number.parseFloat(styles.columnGap || styles.gap || "0") || 0;
      const slideWidth = slide.getBoundingClientRect().width;
      setLifestyleStep(slideWidth + gap);
      setLifestyleVisibleCount(Math.max(1, Math.floor((viewport.clientWidth + gap) / (slideWidth + gap))));
    };

    updateLifestyleStep();
    const observer = new ResizeObserver(updateLifestyleStep);
    if (lifestyleTrackRef.current) observer.observe(lifestyleTrackRef.current);
    if (lifestyleViewportRef.current) observer.observe(lifestyleViewportRef.current);
    return () => observer.disconnect();
  }, [lifestyleSlides.length]);

  const handleLifestyleTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.propertyName !== "transform") return;
    setLifestyleTransitioning(false);
  };

  const handleLifestyleVideoLoadedData = (index: number) => {
    if (index !== lifestylePendingIndex) return;
    setLifestyleTransitioning(true);
    setLifestyleIndex(index);
    setLifestylePendingIndex(null);
  };

  const handleLifestyleVideoError = (index: number) => {
    if (index !== lifestylePendingIndex) return;
    const video = lifestyleSlides[index];
    console.error(`Could not load lifestyle video "${video.title}".`);
    setVideosError("A lifestyle video could not be loaded.");
    setLifestylePendingIndex(null);
  };

  const handleLifestyleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleLifestyleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;

    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;

    if (Math.abs(deltaX) < 30) return;
    if (deltaX > 0) scrollLifestyle("left");
    else scrollLifestyle("right");
  };

  const eligibleProducts = hierarchy.loaded ? getEligibleStorefrontProducts(catalogProducts, hierarchy) : catalogProducts;
  const arrivals = getNewArrivals(eligibleProducts, hierarchy);
  const arrivalCards = arrivals.map((product) => ({
    productId: product.id,
    item: [product.image, product.name, `₹${product.price.toLocaleString("en-IN")}`],
    images: product.images,
    href: productHref(product),
    originalPrice: product.originalPrice,
  }));
  const bestSellingCards = getBestSellingProducts(eligibleProducts, hierarchy).map((product) => ({
      productId: product.id,
      item: [product.image, product.name, `₹${product.price.toLocaleString("en-IN")}`],
      images: product.images,
      href: productHref(product),
      originalPrice: product.originalPrice,
    }));
  const customerReviews = submittedReviews.map((review, index) => {
    const matchedProduct = eligibleProducts.find((item) => item.name.trim().toLowerCase() === review.productName.trim().toLowerCase());
    const fallbackProduct = matchedProduct || (eligibleProducts.length ? eligibleProducts[index % eligibleProducts.length] : undefined);
    const uploadedPhotos = review.photoUrls?.length ? review.photoUrls : review.photoUrl ? [review.photoUrl] : [];
    return {
      ...review,
      hasCustomerPhotos: uploadedPhotos.length > 0,
      displayPhotos: uploadedPhotos.length ? uploadedPhotos : [fallbackProduct?.image || getShowcaseProductImage(index)],
    };
  });
  useEffect(() => {
    const track = customerReviewTrackRef.current;
    if (!track) return;
    const updateScrollable = () => setCustomerReviewsScrollable(track.scrollWidth > track.clientWidth + 1);
    updateScrollable();
    const observer = new ResizeObserver(updateScrollable);
    observer.observe(track);
    window.addEventListener("resize", updateScrollable);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScrollable);
    };
  }, [customerReviews.length]);

  const scrollCustomerReviews = (direction: -1 | 1) => {
    const track = customerReviewTrackRef.current;
    const card = track?.querySelector<HTMLElement>(".customer-review-card");
    if (!track || !card) return;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: "smooth" });
  };

  return (
    <div id="top" className="tribull-page" ref={pageRef}>
      {homeBanner?.image && <link rel="preload" as="image" href={homeBanner.image} media="(min-width: 641px)" fetchPriority="high" />}
      <MovingNavbar />

      <header className="site-header">
        <MobileCategoryMenu />
        <Wordmark />
        <HeaderActions />
      </header>

      {mainCategories.length > 0 && !fetchedHierarchy.error ? <nav className="category-nav" aria-label="Shop by category">
        <div className="category-nav__track">
          {mainCategories.map(({ value, label, image, href }) => (
            <Link className="category-nav__item" href={href} key={value} aria-label={`Shop ${label}`}>
              <span className="category-nav__image"><img src={image} alt="" /></span>
              <span className="category-nav__label">{label}</span>
            </Link>
          ))}
        </div>
      </nav> : fetchedHierarchy.error
        ? <div className="category-nav__message" role="alert"><span>Categories could not be loaded.</span><button type="button" onClick={fetchedHierarchy.retry}>Retry</button></div>
          : hierarchy.loaded ? null : <p className="category-nav__message" role="status" />}

      <main>
        <section className="hero" aria-label="Tribull new collection">
          <div className={`hero__images${homeBannerImageLoaded ? "" : " hero__images--loading"}`}>
            <div className="hero__image">
              {!homeBannerImageFailed && (
                <picture>
                  <source
                    media="(max-width: 640px)"
                    srcSet="/products/banners/banner2.png"
                  />
                  <img
                    src={homeBanner?.image || brandAssets.hero}
                    alt={homeBanner?.title || "Tribull collection"}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    onLoad={() => setHomeBannerImageLoaded(true)}
                    onError={() => {
                      console.error("Homepage banner image failed to load.");
                      if (homeBanner?.image) {
                        setHomeBanner(null);
                        setHomeBannerImageLoaded(false);
                      } else {
                        setHomeBannerImageFailed(true);
                      }
                    }}
                  />
                </picture>
              )}
            </div>
          </div>
          <div className="hero__wash" />
          <div className="hero__copy">
            {homeBanner?.title && <h1>{homeBanner.title}</h1>}
            {homeBanner?.subtitle && <p className="hero-description">{homeBanner.subtitle}</p>}
            {homeBanner?.link && <a className="button button--cream" href={homeBanner.link}>Shop now <ArrowUpRight size={17} /></a>}
            <Reveal>
              <p className="eyebrow" style={{ display: 'none' }}>The everyday uniform / 2026</p>
            </Reveal>
            <Reveal>
              <h1 style={{ display: 'none' }}>Wear what<br /><em>moves</em> you.</h1>
            </Reveal>
            <Reveal>
              <a className="button button--cream" href="#arrivals" style={{ display: 'none' }}>Shop now <ArrowUpRight size={17} /></a>
            </Reveal>
          </div>
          <div className="hero__stamp float-fast">TRIBULL<br /><span>EST. 2024</span></div>
        </section>

        <div className="peach-wrapper">
          <div className="product-section" id="arrivals">
            <Reveal>
              <div className="section-heading">
                <Reveal><div><p className="eyebrow"></p><h2>New Arrivals</h2></div></Reveal>
              </div>
            </Reveal>
            <div className="product-grid product-grid--featured">
              {arrivalCards.map(({ productId, item, images, href, originalPrice }, idx) => (
                <ProductCard
                  productId={productId}
                  item={item}
                  images={images}
                  key={`${item[1]}-${idx}`}
                  href={href}
                  originalPrice={originalPrice}
                  loading={idx < 2 ? "eager" : "lazy"}
                />
              ))}
            </div>
            <a className="view-all text-link" href="/products?collection=new-arrivals">View all <ArrowUpRight size={16} /></a>
          </div>
        </div>

        <div className="peach-wrapper">
          <div className="product-section product-section--best" id="best-selling">
            <Reveal>
              <div className="section-heading">
                <Reveal><div><p className="eyebrow"></p><h2>Best Selling</h2></div></Reveal>
              </div>
            </Reveal>
            <div className="product-grid product-grid--image-only product-grid--featured">
              {bestSellingCards.map(({ productId, item, images, href, originalPrice }, idx) => (
                <ProductCard
                  productId={productId}
                  item={item}
                  images={images}
                  key={`${item[1]}-${idx}`}
                  href={href}
                  originalPrice={originalPrice}
                />
              ))}
            </div>
            <a className="view-all text-link" href="/products?collection=best-selling">View all <ArrowUpRight size={16} /></a>
          </div>
        </div>

        <div className="peach-wrapper">
          <div className="cooperate-options">
            <Reveal className="cooperate-option cooperate-option--corporate" id="corporate">
              <div className="cooperate-option__copy">
                <h2>Corporate</h2>
                <p>Anything &amp; Anything for<br />your Teams / Office</p>
                <a className="button cooperate-option__button" href={whatsappUrl("Hi Tribull, I would like to shop for my team.")} target="_blank" rel="noreferrer">+ Shop for your Team</a>
              </div>
              <AutoProductSlideshow images={corporateProductImages} />
            </Reveal>
            <Reveal className="cooperate-option cooperate-option--custom" id="customize">
              <div className="cooperate-option__copy">
                <h2>Customize</h2>
                <p>Design your own t-shirts<br />hoodies &amp; more.</p>
                <a className="button cooperate-option__button" href={whatsappUrl("Hi Tribull, I would like to customize T-shirts and hoodies.")} target="_blank" rel="noreferrer">+ Customize Now</a>
              </div>
              <AutoProductSlideshow images={customizeProductImages} />
            </Reveal>
          </div>
        </div>

        <div className="essentials" id="essentials">
          <Reveal>
            <div className="section-heading section-heading--light">
              <div><p className="eyebrow">The foundation</p><h2>OUR ESSENTIALS</h2></div>
            </div>
          </Reveal>
          <Reveal className="essentials-grid essentials-grid--compact">
            {[
              { label: "Oversized", productType: "oversized", video: "/products/videos/Video-02.mp4", theme: "oversized" },
              { label: "Hoodie", productType: "hoodie", video: "/products/videos/generation-85912466-6fa9-4ee1-a208-d646a5f4e003.mp4", theme: "hoodie" },
            ].map((item) => {
              return (
                <Link key={item.label} href={`/products?type=${encodeURIComponent(item.productType)}`} className={`essential-card essential-card--${item.theme} parallax-tilt`}>
                  <div className="essential-card__visual">
                    <div className="essential-card__backdrop" aria-hidden="true" />
                    <video src={item.video} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" />
                  </div>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </Reveal>
        </div>

        <section className="customer-reviews" aria-labelledby="customer-reviews-heading">
          <div className="customer-reviews__heading">
            <h2 id="customer-reviews-heading">Our Customers Feel</h2>
          </div>
          <div className="customer-reviews__carousel">
            {customerReviewsScrollable && (
              <div className="customer-reviews__controls">
                <button className="customer-reviews__control" type="button" aria-label="Previous customer reviews" onClick={() => scrollCustomerReviews(-1)}>
                  <ArrowLeft size={18} aria-hidden="true" />
                </button>
                <button className="customer-reviews__control" type="button" aria-label="Next customer reviews" onClick={() => scrollCustomerReviews(1)}>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            )}
            <div className="customer-reviews__grid" ref={customerReviewTrackRef} aria-label="Customer reviews">
              {customerReviews.length ? customerReviews.map((review) => (
                <article className="customer-review-card" key={review.id}>
                  <img
                    className="customer-review-card__photo"
                    src={review.displayPhotos[0]}
                    alt={review.hasCustomerPhotos ? `${review.customerName}'s photo with their ${review.productName} review` : review.productName}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="customer-review-card__details">
                    <h3 className="customer-review-card__name">{review.customerName}</h3>
                    <div className="customer-review-card__stars" role="img" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }, (_, starIndex) => (
                        <Star key={starIndex} size={16} fill={starIndex < review.rating ? "currentColor" : "none"} aria-hidden="true" />
                      ))}
                    </div>
                    <p className="customer-review-card__product">{review.productName}</p>
                    <p className="customer-review-card__comment">“{review.comment}”</p>
                  </div>
                </article>
              )) : reviewsLoaded ? (
                <p className="customer-reviews__status" role={reviewsError ? "alert" : "status"}>
                  {reviewsError || "No customer reviews yet."}
                </p>
              ) : null}
            </div>
          </div>
          <div className="customer-reviews__view-all">
            <Link className="review-primary-button" href="/reviews">View all reviews</Link>
          </div>
        </section>

        <section className="lifestyle-section" aria-labelledby="lifestyle-heading" ref={lifestyleSectionRef}>
          <Reveal>
            <h2 id="lifestyle-heading">Shop by Lifestyle</h2>
          </Reveal>
          <div className="lifestyle-slider" onTouchStart={handleLifestyleTouchStart} onTouchEnd={handleLifestyleTouchEnd}>
            <button
              className="lifestyle-slider__arrow lifestyle-slider__arrow--left"
              type="button"
              aria-label="Previous lifestyle videos"
              disabled={lifestyleTransitioning || lifestylePendingIndex !== null || lifestyleIndex <= 0 || lifestyleStep === 0}
              onClick={() => scrollLifestyle("left")}
            >
              <ArrowLeft size={18} strokeWidth={1.5} />
            </button>
            <div className="lifestyle-grid" ref={lifestyleViewportRef}>
              <div
                className="lifestyle-grid__track"
                ref={lifestyleTrackRef}
                onTransitionEnd={handleLifestyleTransitionEnd}
                style={{
                  transform: `translate3d(calc(-${lifestyleIndex * lifestyleStep}px + var(--lifestyle-peek)), 0, 0)`,
                  transition: lifestyleTransitioning ? "transform 0.7s cubic-bezier(.23,1,.32,1)" : "none",
                }}
              >
                {lifestyleSlides.map((video, index) => (
                  <div
                    className={cls("lifestyle-video", index === lifestyleIndex ? "lifestyle-video--active" : null)}
                    key={`${video.id}-${index}`}
                    ref={index === 0 ? lifestyleSlideRef : undefined}
                  >
                    <video
                      ref={(element) => {
                        if (element) lifestyleVideoRefs.current.set(video.id, element);
                        else lifestyleVideoRefs.current.delete(video.id);
                      }}
                      src={lifestyleMediaReady && (index === lifestylePendingIndex || (index >= lifestylePreloadStart && index < lifestylePreloadEnd)) ? video.url : undefined}
                      poster={video.thumbnail}
                      autoPlay={lifestyleMediaReady && lifestyleSectionVisible && index === lifestyleIndex}
                      loop
                      muted
                      playsInline
                      preload={!lifestyleMediaReady || (index < lifestylePreloadStart && index !== lifestylePendingIndex) || (index >= lifestylePreloadEnd && index !== lifestylePendingIndex) ? "none" : "auto"}
                      onLoadedData={() => handleLifestyleVideoLoadedData(index)}
                      onError={() => handleLifestyleVideoError(index)}
                      aria-label={`${video.title} lifestyle video`}
                    />
                  </div>
                ))}
              </div>
            </div>
            <button
              className="lifestyle-slider__arrow lifestyle-slider__arrow--right"
              type="button"
              aria-label="Next lifestyle videos"
              disabled={lifestyleTransitioning || lifestylePendingIndex !== null || lifestyleIndex >= maxLifestyleIndex || lifestyleStep === 0}
              onClick={() => scrollLifestyle("right")}
            >
              <ArrowRight size={18} strokeWidth={1.5} />
            </button>
          </div>
          {videosError && <p className="lifestyle-section__message" role="alert">{videosError}</p>}
          {!videosError && lifestyleSlides.length === 0 && <p className="lifestyle-section__message" role="status">No active videos are available right now.</p>}
        </section>
      </main>

    </div>
  );
}
