import { useState } from "react";
import StorefrontHeader from "../components/StorefrontHeader";
import CustomProductPage from "./CustomProductPage";
import { useProductTypeCategories } from "../lib/productTypeCategories";

const customProductCards = [
  { category: "oversized", type: "tee" },
  { category: "hoodie", type: "hoodie" },
] as const;

export default function CustomizePage() {
  const [selectedCategory, setSelectedCategory] = useState("oversized");
  const productTypeCategories = useProductTypeCategories();
  const categoryOptions = productTypeCategories.filter(
    ({ id }) => id === "oversized" || id === "hoodie",
  );
  const selectedProduct = customProductCards.find(
    ({ category }) => category === selectedCategory,
  );

  return (
    <div className="all-products-page">
      <StorefrontHeader />
      <section className="all-products-content customize-page__header">
        <div className="all-products-heading-wrap">
          <p className="all-products-kicker">Make it yours</p>
          <h1>Customize</h1>
        </div>

        <div
          className="category-catalog-tabs all-products-category-tabs"
          aria-label="Custom product types"
        >
          {categoryOptions.map(({ id, label, image }) => (
            <button
              key={id}
              type="button"
              className={`category-catalog-tab ${selectedCategory === id ? "is-active" : ""}`}
              onClick={() => setSelectedCategory(id)}
              aria-pressed={selectedCategory === id}
            >
              {image && <img src={image} alt="" />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>
      {selectedProduct && <CustomProductPage productType={selectedProduct.type} embedded />}
    </div>
  );
}
