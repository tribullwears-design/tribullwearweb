import { randomUUID } from "node:crypto";
import type { Collection } from "mongodb";
import { getDatabase } from "./database.js";

const MAX_REVIEW_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_REVIEW_GALLERY_PHOTO_BYTES = 1_200_000;
const MAX_REVIEW_PHOTOS = 5;
const REVIEW_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ReviewPhoto = { mimeType: string; data: string };

export type ReviewDocument = {
  id: string;
  customerName: string;
  productName: string;
  rating: number;
  comment: string;
  photo?: ReviewPhoto;
  photos?: ReviewPhoto[];
  createdAt: string;
};

export class ReviewValidationError extends Error {}

let indexesPromise: Promise<void> | undefined;

async function getCollection(): Promise<Collection<ReviewDocument>> {
  const collection = (await getDatabase()).collection<ReviewDocument>("reviews");
  indexesPromise ||= Promise.all([
    collection.createIndex({ id: 1 }, { unique: true }),
    collection.createIndex({ createdAt: -1 }),
  ]).then(() => undefined).catch((error: unknown) => {
    indexesPromise = undefined;
    throw error;
  });
  await indexesPromise;
  return collection;
}

function requiredText(value: unknown, label: string, maxLength: number) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > maxLength) {
    throw new ReviewValidationError(`${label} is required and must be ${maxLength} characters or fewer`);
  }
  return text;
}

function readPhoto(value: unknown, maxBytes = MAX_REVIEW_PHOTO_BYTES): ReviewPhoto | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || value.length > Math.ceil(maxBytes * 4 / 3) + 128) {
    throw new ReviewValidationError(`Photo must be smaller than ${(maxBytes / 1_000_000).toFixed(1)} MB`);
  }

  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(value);
  if (!match?.[1] || !match[2]) {
    throw new ReviewValidationError("Upload a JPG, PNG, or WEBP photo");
  }
  const encoded = match[2];
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length < 1 || bytes.length > maxBytes || bytes.toString("base64") !== encoded) {
    throw new ReviewValidationError("Photo exceeds the allowed size or uses an invalid image format");
  }

  const mimeType = `image/${match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase()}`;
  const isJpeg = mimeType === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = mimeType === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp = mimeType === "image/webp"
    && bytes.toString("ascii", 0, 4) === "RIFF"
    && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!isJpeg && !isPng && !isWebp) {
    throw new ReviewValidationError("The uploaded file is not a valid JPG, PNG, or WEBP image");
  }
  return { mimeType, data: encoded };
}

function readPhotos(value: unknown, legacyPhoto: unknown): ReviewPhoto[] | undefined {
  if (value === undefined) {
    const photo = readPhoto(legacyPhoto);
    return photo ? [photo] : undefined;
  }
  if (!Array.isArray(value) || value.length > MAX_REVIEW_PHOTOS) {
    throw new ReviewValidationError(`Upload no more than ${MAX_REVIEW_PHOTOS} photos`);
  }
  const photos: ReviewPhoto[] = [];
  for (const rawPhoto of value) {
    const photo = readPhoto(rawPhoto, MAX_REVIEW_GALLERY_PHOTO_BYTES);
    if (!photo) throw new ReviewValidationError("Each uploaded photo must be valid");
    photos.push(photo);
  }
  return photos.length ? photos : undefined;
}

function publicPhotoFields(id: string, photos: ReviewPhoto[]) {
  if (!photos.length) return {};
  return {
    photoUrl: `/api/reviews/${id}/photo`,
    photoUrls: photos.map((_, index) => `/api/reviews/${id}/photos/${index}`),
  };
}

function validateReview(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ReviewValidationError("Review details are required");
  }
  const input = value as Record<string, unknown>;
  const rating = input.rating;
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ReviewValidationError("Choose a rating from 1 to 5 stars");
  }
  const comment = requiredText(input.comment, "Review", 1000);
  if (comment.length < 5) throw new ReviewValidationError("Review must be at least 5 characters long");
  const photos = readPhotos(input.photos, input.photo);
  return {
    customerName: requiredText(input.customerName, "Name", 80),
    productName: requiredText(input.productName, "Product name", 120),
    rating,
    comment,
    ...(photos ? { photos } : {}),
  };
}

export async function createReview(value: unknown) {
  const review: ReviewDocument = {
    id: randomUUID(),
    ...validateReview(value),
    createdAt: new Date().toISOString(),
  };
  await (await getCollection()).insertOne(review);
  const { photo: _photo, photos: storedPhotos, ...publicReview } = review;
  return {
    ...publicReview,
    ...publicPhotoFields(review.id, storedPhotos || (review.photo ? [review.photo] : [])),
  };
}

export async function listPublicReviews() {
  const reviews = await (await getCollection())
    .find({}, { projection: { _id: 0, "photo.data": 0, "photos.data": 0 } })
    .sort({ createdAt: -1 })
    .toArray();
  return reviews.map(({ id, photo, photos, ...review }) => ({
    id,
    ...review,
    ...publicPhotoFields(id, photos || (photo ? [photo] : [])),
  }));
}

export async function getReviewPhoto(id: string, index = 0) {
  if (!REVIEW_ID_PATTERN.test(id) || !Number.isSafeInteger(index) || index < 0) return null;
  const review = await (await getCollection()).findOne({ id }, { projection: { _id: 0, photo: 1, photos: 1 } });
  const photo = review?.photos?.[index] || (index === 0 ? review?.photo : undefined);
  if (!photo) return null;
  return { mimeType: photo.mimeType, data: Buffer.from(photo.data, "base64") };
}

export async function deleteReview(id: string) {
  if (!REVIEW_ID_PATTERN.test(id)) return false;
  const result = await (await getCollection()).deleteOne({ id });
  return result.deletedCount > 0;
}
