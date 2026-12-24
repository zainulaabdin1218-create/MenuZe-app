import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  restaurants: defineTable({
    ownerClerkId: v.string(),
    name: v.string(),
    logoStorageId: v.optional(v.id("_storage")),
  }).index("by_owner", ["ownerClerkId"]),

  categories: defineTable({
    restaurantId: v.id("restaurants"),
    name: v.string(),
    createdAt: v.number(),
  }).index("by_restaurant", ["restaurantId"]),

  products: defineTable({
    restaurantId: v.id("restaurants"),
    categoryId: v.id("categories"),
    name: v.string(),
    price: v.string(),
    description: v.string(),
    imageUrl: v.optional(v.string()),
    videoUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    videoStorageId: v.optional(v.id("_storage")),
    createdAt: v.number(),
  })
    .index("by_restaurant", ["restaurantId"])
    .index("by_category", ["categoryId"]),

  orders: defineTable({
    restaurantId: v.id("restaurants"),
    orderType: v.optional(v.string()),
    customerName: v.optional(v.string()),
    tableNumber: v.optional(v.string()),
    phoneNumber: v.optional(v.string()),
    items: v.array(v.object({ name: v.string(), price: v.string(), qty: v.number() })),
    totalAmount: v.number(),
    status: v.string(),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  }).index("by_restaurant", ["restaurantId"]),

  waiterCalls: defineTable({
    restaurantId: v.id("restaurants"),
    tableNumber: v.string(),
    customerName: v.optional(v.string()),
    requestType: v.optional(v.string()),
    status: v.string(),
    createdAt: v.number(),
  }).index("by_restaurant", ["restaurantId"]),
});
