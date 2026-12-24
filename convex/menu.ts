import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

async function checkOwner(ctx: any, restaurantId: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthenticated");
  const rest = await ctx.db.get(restaurantId);
  if (!rest || rest.ownerClerkId !== identity.subject) throw new Error("Unauthorized");
  return identity;
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Unauthenticated");
    return await ctx.storage.generateUploadUrl();
  },
});

export const getMyRestaurant = query({
  args: {},
  handler: async (ctx) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) return null;
    const rest = await ctx.db.query("restaurants").withIndex("by_owner", (q) => q.eq("ownerClerkId", id.subject)).first();
    if (!rest) return null;
    const logoUrl = rest.logoStorageId ? await ctx.storage.getUrl(rest.logoStorageId) : null;
    return { ...rest, logoUrl };
  },
});

export const upsertRestaurant = mutation({
  args: { name: v.string(), logoStorageId: v.optional(v.id("_storage")) },
  handler: async (ctx, args) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) throw new Error("Unauthenticated");
    const existing = await ctx.db.query("restaurants").withIndex("by_owner", (q) => q.eq("ownerClerkId", id.subject)).first();
    if (existing) {
      await ctx.db.patch(existing._id, { name: args.name, ...(args.logoStorageId ? { logoStorageId: args.logoStorageId } : {}) });
      return existing._id;
    }
    return await ctx.db.insert("restaurants", { ownerClerkId: id.subject, name: args.name, logoStorageId: args.logoStorageId });
  },
});

export const getMenuData = query({
  args: { restaurantId: v.id("restaurants") },
  handler: async (ctx, args) => {
    const rest = await ctx.db.get(args.restaurantId);
    const logoUrl = rest?.logoStorageId ? await ctx.storage.getUrl(rest.logoStorageId) : null;
    const categories = await ctx.db.query("categories").withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId)).collect();
    const rawProducts = await ctx.db.query("products").withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId)).collect();
    const products = await Promise.all(
      rawProducts.map(async (p) => ({
        ...p,
        imageUrl: p.imageUrl || (p.imageStorageId ? await ctx.storage.getUrl(p.imageStorageId) : null),
        videoUrl: p.videoUrl || (p.videoStorageId ? await ctx.storage.getUrl(p.videoStorageId) : null),
      }))
    );
    return { restaurant: rest ? { name: rest.name, logoUrl } : null, categories, products };
  },
});

export const addCategory = mutation({
  args: { restaurantId: v.id("restaurants"), name: v.string() },
  handler: async (ctx, args) => {
    await checkOwner(ctx, args.restaurantId);
    return await ctx.db.insert("categories", { restaurantId: args.restaurantId, name: args.name, createdAt: Date.now() });
  },
});

export const deleteCategory = mutation({
  args: { categoryId: v.id("categories") },
  handler: async (ctx, args) => {
    const cat = await ctx.db.get(args.categoryId);
    if (!cat) return;
    await checkOwner(ctx, cat.restaurantId);
    const items = await ctx.db.query("products").withIndex("by_category", (q) => q.eq("categoryId", args.categoryId)).collect();
    for (const item of items) await ctx.db.delete(item._id);
    await ctx.db.delete(args.categoryId);
  },
});

export const addProduct = mutation({
  args: { restaurantId: v.id("restaurants"), categoryId: v.id("categories"), name: v.string(), price: v.string(), description: v.string(), imageUrl: v.optional(v.string()), videoUrl: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await checkOwner(ctx, args.restaurantId);
    return await ctx.db.insert("products", { ...args, createdAt: Date.now() });
  },
});

export const deleteProduct = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const prod = await ctx.db.get(args.productId);
    if (!prod) return;
    await checkOwner(ctx, prod.restaurantId);
    await ctx.db.delete(args.productId);
  },
});

export const placeOrder = mutation({
  args: { restaurantId: v.id("restaurants"), orderType: v.string(), customerName: v.string(), tableNumber: v.optional(v.string()), phoneNumber: v.optional(v.string()), items: v.array(v.object({ name: v.string(), price: v.string(), qty: v.number() })), totalAmount: v.number() },
  handler: async (ctx, args) => {
    if (!args.customerName.trim()) throw new Error("Customer name is required.");
    if (args.orderType === "takeaway") {
      if ((args.phoneNumber || "").replace(/\D/g, "").length !== 11) throw new Error("Enter a valid 11-digit mobile number.");
    } else if (!(args.tableNumber || "").trim()) {
      throw new Error("Table number is required for Dine-In.");
    }
    return await ctx.db.insert("orders", { ...args, status: "pending", createdAt: Date.now() });
  },
});

export const getMyOrders = query({
  args: {},
  handler: async (ctx) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) return [];
    const rest = await ctx.db.query("restaurants").withIndex("by_owner", (q) => q.eq("ownerClerkId", id.subject)).first();
    if (!rest) return [];
    return await ctx.db.query("orders").withIndex("by_restaurant", (q) => q.eq("restaurantId", rest._id)).order("desc").collect();
  },
});

export const updateOrderStatus = mutation({
  args: { orderId: v.id("orders"), status: v.string() },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    await checkOwner(ctx, order.restaurantId);
    await ctx.db.patch(args.orderId, { status: args.status, ...(args.status === "completed" ? { completedAt: Date.now() } : {}) });
  },
});

export const completeOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    await checkOwner(ctx, order.restaurantId);
    await ctx.db.patch(args.orderId, { status: "completed", completedAt: Date.now() });
  },
});

export const deleteOrders = mutation({
  args: { orderIds: v.array(v.id("orders")) },
  handler: async (ctx, args) => {
    for (const id of args.orderIds) {
      const order = await ctx.db.get(id);
      if (order) { await checkOwner(ctx, order.restaurantId); await ctx.db.delete(id); }
    }
  },
});

export const getOrderStatus = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => await ctx.db.get(args.orderId),
});

export const getCustomerOrders = query({
  args: { orderIds: v.array(v.id("orders")) },
  handler: async (ctx, args) => {
    const list = await Promise.all(args.orderIds.map((id) => ctx.db.get(id)));
    return list.filter((o): o is NonNullable<typeof o> => o !== null);
  },
});

export const cancelCustomerOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (order && order.status !== "completed") await ctx.db.delete(args.orderId);
  },
});

export const callWaiter = mutation({
  args: { restaurantId: v.id("restaurants"), tableNumber: v.string(), customerName: v.string(), requestType: v.string() },
  handler: async (ctx, args) => {
    if (!args.customerName.trim() || !args.tableNumber.trim() || !args.requestType.trim()) throw new Error("All fields required.");
    return await ctx.db.insert("waiterCalls", { restaurantId: args.restaurantId, tableNumber: args.tableNumber.trim(), customerName: args.customerName.trim(), requestType: args.requestType.trim(), status: "active", createdAt: Date.now() });
  },
});

export const getMyWaiterCalls = query({
  args: {},
  handler: async (ctx) => {
    const id = await ctx.auth.getUserIdentity();
    if (!id) return [];
    const rest = await ctx.db.query("restaurants").withIndex("by_owner", (q) => q.eq("ownerClerkId", id.subject)).first();
    if (!rest) return [];
    return await ctx.db.query("waiterCalls").withIndex("by_restaurant", (q) => q.eq("restaurantId", rest._id)).order("desc").collect();
  },
});

export const resolveWaiterCall = mutation({
  args: { callId: v.id("waiterCalls") },
  handler: async (ctx, args) => {
    const call = await ctx.db.get(args.callId);
    if (!call) throw new Error("Alert not found");
    await checkOwner(ctx, call.restaurantId);
    await ctx.db.patch(args.callId, { status: "resolved" });
  },
});

export const deleteWaiterCalls = mutation({
  args: { callIds: v.array(v.id("waiterCalls")) },
  handler: async (ctx, args) => {
    for (const id of args.callIds) {
      const call = await ctx.db.get(id);
      if (call) { await checkOwner(ctx, call.restaurantId); await ctx.db.delete(id); }
    }
  },
});

export const getWaiterCallStatus = query({
  args: { callId: v.id("waiterCalls") },
  handler: async (ctx, args) => await ctx.db.get(args.callId),
});
