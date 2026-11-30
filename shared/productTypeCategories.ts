export type ProductTypeCategory = {
  id: string;
  label: string;
  image: string;
  isVisible: boolean;
};

export const defaultProductTypeCategories: ProductTypeCategory[] = [
  { id: "round-neck", label: "Round Neck", image: "", isVisible: true },
  { id: "oversized", label: "Oversized", image: "/products/icons/oversizedicon.png", isVisible: true },
  { id: "acid-oversized", label: "Acid Oversized", image: "/products/icons/acidoverwashicon.png", isVisible: true },
  { id: "hoodie", label: "Hoodie", image: "/products/icons/hoodieicon.png", isVisible: true },
];
