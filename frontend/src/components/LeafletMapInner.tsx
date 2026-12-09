"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.heat";

export interface MapMarkerItem {
  id: string;
  label: string;
  subtitle?: string;
  lat: number;
  lng: number;
  priority?: string | null;
  category?: string;
}

interface LeafletMapInnerProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  heatPoints?: Array<[number, number, number]>;
  draggablePin?: [number, number] | null;
  onPinMove?: (lat: number, lng: number) => void;
  height?: string;
}

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: "#b91c1c",
  HIGH: "#b45309",
  MEDIUM: "#1d4ed8",
  LOW: "#475569",
};

export default function LeafletMapInner({
  center,
  zoom = 13,
  markers = [],
  heatPoints = [],
  draggablePin = null,
  onPinMove,
  height = "340px",
}: LeafletMapInnerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.Layer | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView(center, zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    map.setView(center, map.getZoom());

    for (const m of markers) {
      const color = (m.priority && PRIORITY_COLORS[m.priority]) || "#1d4ed8";
      const circle = L.circleMarker([m.lat, m.lng], {
        radius: 9,
        color,
        fillColor: color,
        fillOpacity: 0.75,
        weight: 2,
      });
      const safeSubtitle = m.subtitle ? `<br/><span>${m.subtitle}</span>` : "";
      const safePriority = m.priority ? `<br/><strong>Priority: ${m.priority}</strong>` : "";
      circle.bindPopup(`<strong>${m.label}</strong>${safePriority}${safeSubtitle}`);
      circle.addTo(group);
    }

    if (draggablePin) {
      const pinMarker = L.circleMarker(draggablePin, {
        radius: 10,
        color: "#b91c1c",
        fillColor: "#ef4444",
        fillOpacity: 0.85,
        weight: 3,
      });
      pinMarker.bindTooltip("Selected location (click map to move)", { permanent: false });
      pinMarker.addTo(group);
    }

    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }
    if (heatPoints.length > 0) {
      const leafletWithHeat = L as unknown as {
        heatLayer?: (
          pts: Array<[number, number, number]>,
          opts?: { radius?: number; blur?: number }
        ) => L.Layer;
      };
      if (leafletWithHeat.heatLayer) {
        heatLayerRef.current = leafletWithHeat
          .heatLayer(heatPoints, { radius: 28, blur: 18 })
          .addTo(map);
      }
    }
  }, [center, markers, heatPoints, draggablePin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPinMove) return;

    const handleClick = (ev: L.LeafletMouseEvent) => {
      onPinMove(ev.latlng.lat, ev.latlng.lng);
    };
    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [onPinMove]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height, borderRadius: "0.375rem", border: "1px solid #cbd5e1" }}
      aria-label="Interactive OpenStreetMap"
    />
  );
}
