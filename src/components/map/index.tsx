"use client";

import dynamic from "next/dynamic";

export const RestaurantMap = dynamic(
  () => import("./restaurant-map").then((m) => m.RestaurantMap),
  { ssr: false, loading: () => <div className="h-full w-full rounded-2xl bg-dark/5 animate-pulse" /> },
);
