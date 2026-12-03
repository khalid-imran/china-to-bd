import type { OrderStatus } from "@/db/schema";

export const STATUS_INFO: Record<OrderStatus, { label: string; bn: string; tone: string }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", bn: "পেমেন্টের অপেক্ষায়", tone: "bg-amber-100 text-amber-800" },
  PAYMENT_REVIEW: { label: "Payment under review", bn: "পেমেন্ট যাচাই হচ্ছে", tone: "bg-amber-100 text-amber-800" },
  PAID: { label: "Paid", bn: "পেমেন্ট সম্পন্ন", tone: "bg-sky-100 text-sky-800" },
  SENT_TO_CHINA: { label: "Sent to China team", bn: "চায়না টিমকে পাঠানো হয়েছে", tone: "bg-sky-100 text-sky-800" },
  PURCHASED: { label: "Purchased from supplier", bn: "সাপ্লায়ার থেকে কেনা হয়েছে", tone: "bg-indigo-100 text-indigo-800" },
  CN_WAREHOUSE: { label: "At China warehouse", bn: "চায়না ওয়্যারহাউসে", tone: "bg-indigo-100 text-indigo-800" },
  SHIPPED: { label: "Shipped to Bangladesh", bn: "বাংলাদেশে পাঠানো হয়েছে", tone: "bg-violet-100 text-violet-800" },
  BD_ARRIVED: { label: "Arrived in Bangladesh", bn: "বাংলাদেশে পৌঁছেছে", tone: "bg-violet-100 text-violet-800" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", bn: "ডেলিভারির পথে", tone: "bg-emerald-100 text-emerald-800" },
  DELIVERED: { label: "Delivered", bn: "ডেলিভারি সম্পন্ন", tone: "bg-emerald-100 text-emerald-800" },
  PROBLEM: { label: "Needs attention", bn: "সমস্যা — যোগাযোগ করুন", tone: "bg-red-100 text-red-800" },
  CANCELLED: { label: "Cancelled", bn: "বাতিল", tone: "bg-gray-200 text-gray-700" },
};

/** The happy path shown as a progress timeline to customers. */
export const STATUS_FLOW: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PAID",
  "SENT_TO_CHINA",
  "PURCHASED",
  "CN_WAREHOUSE",
  "SHIPPED",
  "BD_ARRIVED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export function flowIndex(status: OrderStatus) {
  if (status === "PAYMENT_REVIEW") return 0;
  return STATUS_FLOW.indexOf(status);
}
