export interface ServiceItem {
  id: string;
  subCategoryId: string;
  name: string;
  rating: number;
  reviewsCount: string;
  price: number;
  durationMinutes: number;
  descriptionPoints: string[];
  image: string;
  images: string[];
  // Backend IDs (needed to create bookings/orders for the actual service)
  serviceId?: number;
  categoryId?: number;
  providerId?: number;
  providerEmail?: string;
}

export interface CartItem {
  service: ServiceItem;
  quantity: number;
}
