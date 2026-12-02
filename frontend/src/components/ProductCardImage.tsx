import { useCallback, useRef, useState, type PointerEvent } from "react";
import { getAlternateProductImage, getFirstProductSideImage } from "../lib/homeProducts";
import { fetchProductSideImages } from "../lib/productSideImages";

type ProductCardImageProps = {
  productId?: string;
  src: string;
  images?: string[];
  alt: string;
  className?: string;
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
  loading,
  fetchPriority,
  decoding,
  draggable,
}: ProductCardImageProps) {
  const [uploadedImage, setUploadedImage] = useState<string>();
  const [isHoverImageRequested, setIsHoverImageRequested] = useState(false);
  const requestStarted = useRef(false);
  const alternateImage = getAlternateProductImage({ image: src, images });
  const hoverImage = uploadedImage ?? (isHoverImageRequested ? alternateImage : undefined);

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

  const loadUploadedImage = (event: PointerEvent<HTMLImageElement>) => {
    if (event.pointerType === "mouse") {
      setIsHoverImageRequested(true);
      preloadUploadedImage();
    }
  };

  return (
    <>
      <img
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
          loading="eager"
          decoding="async"
          draggable={false}
        />
      )}
    </>
  );
}
