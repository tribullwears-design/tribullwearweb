import { useEffect, useState } from "react";

type SlideshowImage = {
  src: string;
  alt: string;
  mobileScale?: "wide" | "square";
};

type AutoProductSlideshowProps = {
  images: readonly SlideshowImage[];
  className: string;
  imageClassName: string;
  mobileScaleClassPrefix?: string;
  intervalMs?: number;
};

export default function AutoProductSlideshow({
  images,
  className,
  imageClassName,
  mobileScaleClassPrefix,
  intervalMs = 1000,
}: AutoProductSlideshowProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedImages, setLoadedImages] = useState<string[]>([]);

  useEffect(() => {
    if (images.length < 2 || loadedImages.length !== images.length) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % images.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [images.length, intervalMs, loadedImages.length]);

  return (
    <div className={className}>
      {images.map((image, index) => (
        <img
          key={image.src}
          src={image.src}
          alt={image.alt}
          aria-hidden={index !== activeIndex}
          className={[
            imageClassName,
            image.mobileScale && mobileScaleClassPrefix ? `${mobileScaleClassPrefix}${image.mobileScale}` : "",
            index === activeIndex ? "is-active" : "",
          ].filter(Boolean).join(" ")}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoadedImages((loaded) => loaded.includes(image.src) ? loaded : [...loaded, image.src])}
          onError={() => console.error(`Product slideshow image failed to load: ${image.src}`)}
        />
      ))}
    </div>
  );
}
