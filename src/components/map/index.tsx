"use client";

import dynamic from "next/dynamic";

export const RestaurantMap = dynamic(
  () => import("./restaurant-map").then((m) => m.RestaurantMap),
  { ssr: false, loading: () => <div className="skeleton h-full w-full rounded-2xl" /> },
);
