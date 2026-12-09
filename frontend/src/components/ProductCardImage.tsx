import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { getAlternateProductImage, getFirstProductSideImage } from "../lib/homeProducts";
import { fetchProductSideImages } from "../lib/productSideImages";

type ProductCardImageProps = {
  productId?: string;
  src: string;
  images?: string[];
  alt: string;
  className?: string;
  preloadHoverImage?: boolean;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  decoding?: "async" | "sync" | "auto";
  draggable?: boolean;
};

const uploadedSideImageRequests = new Map<string, Promise<string | undefined>>();

function fetchFirstUploadedSideImage(productId: string): Promise<string | undefined> {
  const cachedRequest = uploadedSideImageRequests.get(productId);
  if (cachedRequest) return cachedRequest;

  let request: Promise<string | undefined>;
  request = fetchProductSideImages(productId)
    .then(getFirstProductSideImage)
    .then(async (image) => {
      if (!image) return undefined;
      const preloadedImage = new Image();
      preloadedImage.src = image;
      await preloadedImage.decode();
      return image;
    })
    .catch((error: unknown) => {
      if (uploadedSideImageRequests.get(productId) === request) {
        uploadedSideImageRequests.delete(productId);
      }
      throw error;
    });
  uploadedSideImageRequests.set(productId, request);
  return request;
}

export default function ProductCardImage({
  productId,
  src,
  images,
  alt,
  className = "",
  preloadHoverImage = false,
  loading,
  fetchPriority,
  decoding,
  draggable,
}: ProductCardImageProps) {
  const [uploadedImage, setUploadedImage] = useState<string>();
  const requestStarted = useRef(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const alternateImage = getAlternateProductImage({ image: src, images });
  const hoverImage = uploadedImage ?? alternateImage;

  const preloadAlternateImage = useCallback(() => {
    if (!alternateImage) return;
    const image = new Image();
    image.fetchPriority = "high";
    image.src = alternateImage;
    void image.decode().catch((error: unknown) => {
      console.error(`Could not preload the hover image for product "${alt}".`, error);
    });
  }, [alt, alternateImage]);

  const preloadUploadedImage = useCallback(() => {
    if (!productId || requestStarted.current) return;
    requestStarted.current = true;
    void fetchFirstUploadedSideImage(productId)
      .then((image) => {
        if (image && image !== src) setUploadedImage(image);
      })
      .catch((error: unknown) => {
        requestStarted.current = false;
        console.error(`Could not load the hover image for product "${alt}" (${productId}).`, error);
      });
  }, [alt, productId, src]);

  useEffect(() => {
    if (preloadHoverImage) {
      preloadAlternateImage();
      preloadUploadedImage();
      return;
    }

    const image = imageRef.current;
    if (!image || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        preloadAlternateImage();
        preloadUploadedImage();
        observer.disconnect();
      }
    }, { rootMargin: "400px" });
    observer.observe(image);
    return () => observer.disconnect();
  }, [preloadAlternateImage, preloadHoverImage, preloadUploadedImage]);

  const loadUploadedImage = (event: PointerEvent<HTMLImageElement>) => {
    if (event.pointerType === "mouse") {
      preloadUploadedImage();
    }
  };

  return (
    <>
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        className={`product-image-primary ${className}`.trim()}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        draggable={draggable}
        onPointerEnter={loadUploadedImage}
      />
      {hoverImage && (
        <img
          src={hoverImage}
          alt=""
          aria-hidden="true"
          className="product-image-hover"
          loading={preloadHoverImage ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
        />
      )}
    </>
  );
}
