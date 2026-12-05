export const customProducts = {
  tee: {
    id: "custom-oversized-tee",
    name: "Custom Oversized T-shirt",
    price: 1299,
    image: "/products/customize.png",
    imagesByColor: {
      White: "/products/customize.png",
      Black: "/products/customize2.png",
    },
    colors: ["White", "Black"],
    sizes: ["M", "L", "XL"],
  },
  hoodie: {
    id: "custom-hoodie",
    name: "Custom Hoodie",
    price: 1699,
    image: "/products/customize1.png",
    imagesByColor: {
      White: "/products/customize1.png",
      Black: "/products/customize3.png",
    },
    colors: ["White", "Black"],
    sizes: ["M", "L", "XL"],
  },
} as const;

export type CustomProductType = keyof typeof customProducts;
export type CustomProduct = typeof customProducts[CustomProductType];

export function getCustomProductById(id: string) {
  return Object.values(customProducts).find((product) => product.id === id);
}

export function getCustomProductByType(type: string) {
  return Object.prototype.hasOwnProperty.call(customProducts, type)
    ? customProducts[type as CustomProductType]
    : undefined;
}
