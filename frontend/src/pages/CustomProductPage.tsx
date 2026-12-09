import { ArrowLeft, Minus, Plus, ShoppingCart, Upload, X } from "lucide-react";
import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import StorefrontHeader from "../components/StorefrontHeader";
import ProductPrice from "../components/ProductPrice";
import ProductInformationSections, { ProductPerformanceFeatures } from "../components/ProductInformationSections";
import { getCustomProductByType } from "../../../shared/customProducts";
import { optimizeImageForUpload } from "../lib/optimizeImage";
import "./ProductDetailPage.css";
import "./CustomProductPage.css";

const MAX_SOURCE_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_OPTIMIZED_IMAGE_BYTES = 512 * 1024;

type CustomDesign = {
  dataUrl: string;
  fileName: string;
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) as T : fallback;
  } catch {
    return fallback;
  }
}

type CustomProductPageProps = {
  productType: string;
  embedded?: boolean;
};

export default function CustomProductPage({ productType, embedded = false }: CustomProductPageProps) {
  const product = getCustomProductByType(productType);
  const [, setLocation] = useLocation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [color, setColor] = useState<"White" | "Black">("White");
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [design, setDesign] = useState<CustomDesign | null>(null);
  const [specifications, setSpecifications] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  if (!product) {
    return (
      <>
        {!embedded && <StorefrontHeader />}
        <main className="custom-product-page">
          <div className="custom-product-page__not-found">
            <h1>Custom style not found</h1>
            {!embedded && <Link href="/customize">Back to custom styles</Link>}
          </div>
        </main>
      </>
    );
  }

  const productImage = product.imagesByColor[color];
  const galleryImages = [
    { src: product.imagesByColor.White, alt: `White ${product.name}`, color: "White" as const },
    { src: product.imagesByColor.White, alt: `White ${product.name}`, color: "White" as const },
    { src: product.imagesByColor.Black, alt: `Black ${product.name}`, color: "Black" as const },
    { src: "/products/B6.jpg.jpeg", alt: "Size chart" },
  ];

  const handleFile = async (file?: File) => {
    setUploadError("");
    if (!file) return;
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setUploadError("Choose a PNG or JPG image.");
      return;
    }
    if (file.size > MAX_SOURCE_IMAGE_BYTES) {
      setUploadError("The image must be 10 MB or smaller.");
      return;
    }

    setIsProcessing(true);
    try {
      const dataUrl = await optimizeImageForUpload(file, MAX_OPTIMIZED_IMAGE_BYTES);
      setDesign({ dataUrl, fileName: file.name });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The image could not be uploaded.");
    } finally {
      setIsProcessing(false);
    }
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  };

  const buildCartEntry = () => {
    if (!design) {
      setUploadError("Upload your design before continuing.");
      return null;
    }
    if (!size) {
      setUploadError("Choose a size before continuing.");
      return null;
    }

    const cartLineId = `${product.id}-${window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    const variant = `Colour: ${color} / Size: ${size} / Custom design uploaded`;
    return {
      cartLineId,
      metadata: {
        productId: product.id,
        name: product.name,
        price: product.price,
        image: productImage,
        size,
        color,
        variant,
        customization: {
          designImage: design.dataUrl,
          designFileName: design.fileName,
          specifications: specifications.trim(),
        },
      },
    };
  };

  const addToCart = () => {
    const entry = buildCartEntry();
    if (!entry) return;

    const cart = readStorage<Record<string, number>>("tribull-cart", {});
    const cartItems = readStorage<Record<string, Record<string, unknown>>>("tribull-cart-items", {});
    try {
      window.localStorage.setItem("tribull-cart", JSON.stringify({ ...cart, [entry.cartLineId]: quantity }));
      window.localStorage.setItem("tribull-cart-items", JSON.stringify({
        ...cartItems,
        [entry.cartLineId]: entry.metadata,
      }));
      window.dispatchEvent(new Event("tribull-cart-updated"));
      toast.success(`${product.name} added to cart.`);
    } catch (error) {
      console.error("Could not save the custom design to the cart.", error);
      toast.error("Could not add this custom design to the cart. Please try a smaller image.");
    }
  };

  const buyNow = () => {
    const entry = buildCartEntry();
    if (!entry) return;
    try {
      window.sessionStorage.setItem("tribull-checkout-selection", JSON.stringify({
        productId: entry.cartLineId,
        quantity,
        metadata: entry.metadata,
      }));
      setLocation("/checkout");
    } catch (error) {
      console.error("Could not prepare the custom design for checkout.", error);
      toast.error("Could not continue to checkout. Please try again.");
    }
  };

  return (
    <>
      {!embedded && <StorefrontHeader />}
      <main className="product-detail-page__main custom-product-page">
        <div className="custom-product-page__content">
          {!embedded && <Link className="custom-product-page__back" href="/customize"><ArrowLeft size={15} /> Custom styles</Link>}
          <div className="product-detail-page__shell custom-product-page__layout">
            <section className="product-detail-gallery custom-product-page__gallery" aria-label={`${product.name} preview`}>
              <div className="product-detail-gallery__status">
                <span className="product-detail-gallery__count">Custom design preview</span>
              </div>
              <div className="custom-product-page__image-layout custom-product-page__image-layout--custom">
                <div className="custom-product-page__thumbnails" role="group" aria-label="Product images">
                  <button
                    type="button"
                    className={`custom-product-page__thumbnail${activeGalleryIndex === 0 ? " is-selected" : ""}`}
                    onClick={() => setActiveGalleryIndex(0)}
                    aria-label={`Animated white and black ${product.name}`}
                    aria-pressed={activeGalleryIndex === 0}
                  >
                    <img src={product.imagesByColor.White} alt="" />
                    <img src={product.imagesByColor.Black} alt="" />
                  </button>
                  {galleryImages.slice(1).map((image, index) => {
                    const galleryIndex = index + 1;
                    return (
                      <button
                        key={image.src}
                        type="button"
                        className={`custom-product-page__thumbnail${activeGalleryIndex === galleryIndex ? " is-selected" : ""}`}
                        onClick={() => {
                          setActiveGalleryIndex(galleryIndex);
                          if (image.color) setColor(image.color);
                        }}
                        aria-label={image.alt}
                        aria-pressed={activeGalleryIndex === galleryIndex}
                      >
                        <img src={image.src} alt="" />
                      </button>
                    );
                  })}
                </div>
                <div className={`product-detail-gallery__viewport product-detail-gallery__viewport--shirt custom-product-page__main-image custom-product-page__main-image--${productType} custom-product-page__main-image--${color.toLowerCase()}${activeGalleryIndex === 0 ? " custom-product-page__main-image--animated" : ""}`}>
                  {activeGalleryIndex === 0 ? (
                    <>
                      <img className="custom-product-page__alternate-image--first" src={product.imagesByColor.White} alt={`White ${product.name}`} />
                      <img className="custom-product-page__alternate-image--second" src={product.imagesByColor.Black} alt={`Black ${product.name}`} />
                    </>
                  ) : (
                    <img src={galleryImages[activeGalleryIndex]?.src || productImage} alt={galleryImages[activeGalleryIndex]?.alt || `${color} ${product.name}`} />
                  )}
                </div>
              </div>
            </section>

            <section className="product-detail-panel custom-product-page__details" aria-label="Custom product information">
              <p className="product-detail-panel__eyebrow">TRIBULL CUSTOM</p>
              <h1 className="product-detail-panel__heading">{product.name}</h1>
              <ProductPrice sellingPrice={product.price} className="product-price--detail" />
              <p className="product-detail-panel__description">
                Choose your style, upload your artwork, and tell us how you want it made.
              </p>

              <fieldset className="product-detail-option custom-product-page__choice">
                <legend className="product-detail-option__header">Colour</legend>
                <div className="product-detail-swatches custom-product-page__color-options">
                  {product.colors.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={color === option ? "is-selected" : ""}
                      data-color={option}
                      style={{ backgroundColor: option === "White" ? "#fff" : "#171717" }}
                      onClick={() => {
                        setColor(option);
                        setActiveGalleryIndex(option === "White" ? 1 : 2);
                      }}
                      aria-pressed={color === option}
                      aria-label={option}
                      title={option}
                    >
                      <span />
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="product-detail-option custom-product-page__choice">
                <legend className="product-detail-option__header">Size</legend>
                <div className="product-detail-size-summary">
                  <span>{size ? `Selected: ${size}` : "Choose your size"}</span>
                </div>
                <div className="product-detail-sizes">
                  {product.sizes.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={size === option ? "is-selected" : ""}
                      onClick={() => { setSize(option); setUploadError(""); }}
                      aria-pressed={size === option}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="product-detail-option custom-product-page__field">
                <span className="product-detail-option__header">Upload your custom design <span className="custom-product-page__required">*</span></span>
                {design ? (
                  <div className="custom-product-page__uploaded">
                    <img src={design.dataUrl} alt="Uploaded design preview" />
                    <span><strong>{design.fileName}</strong><small>Design ready to add to your order</small></span>
                    <button type="button" onClick={() => setDesign(null)} aria-label="Remove uploaded design"><X size={17} /></button>
                  </div>
                ) : (
                  <label
                    className={`custom-product-page__dropzone${isDragging ? " is-dragging" : ""}`}
                    htmlFor="custom-design-upload"
                    onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={onDrop}
                  >
                    <Upload size={27} aria-hidden="true" />
                    <span><strong>Click to select file</strong> or drag and drop</span>
                    <small>PNG, JPG (max 10 MB)</small>
                    <input
                      ref={fileInputRef}
                      id="custom-design-upload"
                      type="file"
                      accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                      onChange={onFileChange}
                      disabled={isProcessing}
                    />
                  </label>
                )}
                {isProcessing && <p className="custom-product-page__upload-status" role="status">Preparing your design…</p>}
                {uploadError && <p className="custom-product-page__error" role="alert">{uploadError}</p>}
              </div>

              <label className="product-detail-option custom-product-page__field custom-product-page__specifications">
                <span className="product-detail-option__header">Additional design specifications</span>
                <textarea
                  value={specifications}
                  onChange={(event) => setSpecifications(event.target.value)}
                  maxLength={1000}
                  placeholder="Share colour preferences, placement instructions, or any special requirements..."
                />
              </label>

              <div className="product-detail-cta-row custom-product-page__quantity">
                <span className="custom-product-page__quantity-label">Quantity</span>
                <div className="product-detail-qty">
                  <button type="button" onClick={() => setQuantity((current) => Math.max(1, current - 1))} aria-label="Decrease quantity" disabled={quantity <= 1}><Minus size={15} /></button>
                  <span>{quantity}</span>
                  <button type="button" onClick={() => setQuantity((current) => Math.min(99, current + 1))} aria-label="Increase quantity" disabled={quantity >= 99}><Plus size={15} /></button>
                </div>
                <button className="product-detail-add-to-cart custom-product-page__add" type="button" onClick={buyNow} disabled={!design || !size || isProcessing}>
                  BUY NOW
                </button>
                <button className="product-detail-cta-cart-icon custom-product-page__cart" type="button" onClick={addToCart} disabled={!design || !size || isProcessing} aria-label={`Add ${product.name} to cart`} title="Add to cart">
                  <ShoppingCart size={18} />
                </button>
              </div>
              <ProductPerformanceFeatures />
            </section>
          </div>
        </div>
        <ProductInformationSections />
      </main>
    </>
  );
}
