"use client";

import dynamic from "next/dynamic";
import type { MapMarkerItem } from "@/components/LeafletMapInner";

const DynamicLeafletMap = dynamic(() => import("@/components/LeafletMapInner"), {
  ssr: false,
  loading: () => <p role="status">Loading map...</p>,
});

export type { MapMarkerItem };

export function LeafletMap(props: {
  center: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  heatPoints?: Array<[number, number, number]>;
  draggablePin?: [number, number] | null;
  onPinMove?: (lat: number, lng: number) => void;
  height?: string;
}) {
  return <DynamicLeafletMap {...props} />;
}
