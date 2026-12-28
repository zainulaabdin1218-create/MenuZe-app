import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  ...authTables,
  restaurants: defineTable({
    ownerId: v.optional(v.string()),
    ownerClerkId: v.optional(v.string()),
    name: v.string(),
    logoUrl: v.optional(v.string()),
    logoStorageId: v.optional(v.id("_storage")),
    tagline: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
    createdAt: v.optional(v.number()),
  }).index("by_owner", ["ownerClerkId"]),


  categories: defineTable({
    restaurantId: v.id("restaurants"),
    name: v.string(),
    order: v.optional(v.number()),
    createdAt: v.optional(v.number()),
  }).index("by_restaurant", ["restaurantId"]),

  products: defineTable({
    restaurantId: v.id("restaurants"),
    categoryId: v.id("categories"),
    name: v.string(),
    price: v.string(),
    description: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    videoUrl: v.optional(v.string()),
    isAvailable: v.optional(v.boolean()),
    createdAt: v.optional(v.number()),
  })
    .index("by_restaurant", ["restaurantId"])
    .index("by_category", ["categoryId"]),

  orders: defineTable({
    restaurantId: v.id("restaurants"),
    tableNumber: v.optional(v.string()),
    customerDeviceId: v.optional(v.string()),
    customerName: v.optional(v.string()),
    phoneNumber: v.optional(v.string()),
    orderType: v.optional(v.string()),
    items: v.array(
      v.object({
        productId: v.optional(v.string()),
        name: v.string(),
        price: v.string(),
        qty: v.optional(v.number()),
        quantity: v.optional(v.number()),
      })
    ),
    totalAmount: v.number(),
    status: v.string(),
    notes: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_restaurant", ["restaurantId"])
    .index("by_device", [
      "restaurantId",
      "customerDeviceId",
    ]),

  waiterCalls: defineTable({
    restaurantId: v.id("restaurants"),
    tableNumber: v.string(),
    customerName: v.optional(v.string()),
    requestType: v.optional(v.string()),
    reason: v.optional(v.string()),
    status: v.string(),
    createdAt: v.number(),
  }).index("by_restaurant", ["restaurantId"]),
});
