import { Flame, Layers, Minus, PackageCheck, Plus, ShieldCheck, Shirt, Sparkles, Truck } from "lucide-react";
import { useState } from "react";

const performanceItems = [
  { icon: ShieldCheck, label: "Premium quality" },
  { icon: Truck, label: "Free shipping" },
  { icon: PackageCheck, label: "Express dispatch" },
  { icon: Sparkles, label: "Limited edit" },
];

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

type InfoTab = keyof typeof accordionMap;

export function ProductPerformanceFeatures() {
  return (
    <div className="product-detail-features" aria-label="Performance details">
      {performanceItems.map(({ icon: Icon, label }) => (
        <div key={label} className="product-detail-feature">
          <Icon size={18} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

export default function ProductInformationSections() {
  const [activeInfoTab, setActiveInfoTab] = useState<InfoTab>("details");
  const [isInfoOpen, setIsInfoOpen] = useState(true);

  return (
    <>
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
            const tab = key as InfoTab;
            const isActive = activeInfoTab === tab && isInfoOpen;
            return (
              <div className={`product-detail-info__item ${isActive ? "is-active" : ""}`} key={key}>
                <button
                  type="button"
                  aria-expanded={isActive}
                  onClick={() => {
                    if (activeInfoTab === tab) setIsInfoOpen((open) => !open);
                    else {
                      setActiveInfoTab(tab);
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
    </>
  );
}
