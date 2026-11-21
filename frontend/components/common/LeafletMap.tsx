"use client";

import { useEffect, useRef, useState } from "react";

type LeafletMapInstance = {
  setView: (center: [number, number], zoom: number) => LeafletMapInstance;
  fitBounds: (bounds: unknown, options?: unknown) => void;
  invalidateSize: () => void;
  remove: () => void;
};

type LeafletMarker = {
  addTo: (map: LeafletMapInstance) => LeafletMarker;
  bindPopup: (content: string) => LeafletMarker;
  setLatLng: (latlng: [number, number]) => LeafletMarker;
  setIcon: (icon: unknown) => LeafletMarker;
};

type LeafletPolyline = {
  addTo: (map: LeafletMapInstance) => LeafletPolyline;
  setLatLngs: (latlngs: [number, number][]) => LeafletPolyline;
};

type LeafletGlobal = {
  map: (el: HTMLElement, options?: unknown) => LeafletMapInstance;
  tileLayer: (url: string, options?: unknown) => { addTo: (map: LeafletMapInstance) => void };
  divIcon: (options: unknown) => unknown;
  marker: (latlng: [number, number], options?: unknown) => LeafletMarker;
  polyline: (latlngs: [number, number][], options?: unknown) => LeafletPolyline;
  latLngBounds: (points: [number, number][]) => unknown;
};

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

interface LeafletMapProps {
  customerLat: number;
  customerLon: number;
  technicianLat: number | null;
  technicianLon: number | null;
  technicianName?: string;
  stale?: boolean;
  className?: string;
}

export function LeafletMap({
  customerLat,
  customerLon,
  technicianLat,
  technicianLon,
  technicianName = "Technician",
  stale = false,
  className = ""
}: LeafletMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
  const destMarkerRef = useRef<LeafletMarker | null>(null);
  const techMarkerRef = useRef<LeafletMarker | null>(null);
  const polylineRef = useRef<LeafletPolyline | null>(null);
  const [leafletLoaded, setLeafletLoaded] = useState(
    () => typeof window !== "undefined" && Boolean(window.L)
  );

  useEffect(() => {
    if (typeof window === "undefined" || window.L) return;

    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    let script = document.getElementById("leaflet-js") as HTMLScriptElement;
    const onLoad = () => setLeafletLoaded(true);

    if (!script) {
      script = document.createElement("script");
      script.id = "leaflet-js";
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.addEventListener("load", onLoad);
      document.body.appendChild(script);
    } else {
      script.addEventListener("load", onLoad);
    }

    return () => {
      script?.removeEventListener("load", onLoad);
    };
  }, []);

  useEffect(() => {
    if (!leafletLoaded || !mapContainerRef.current) return;
    const L = window.L;
    if (!L) return;

    if (!mapInstanceRef.current) {
      const initialLat = customerLat || 17.385;
      const initialLon = customerLon || 78.4867;
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: true
      }).setView([initialLat, initialLon], 13);

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
      }).addTo(map);

      mapInstanceRef.current = map;
      setTimeout(() => {
        map.invalidateSize();
      }, 250);
    }

    const map = mapInstanceRef.current;
    if (!map) return;

    // Customer / Destination Marker
    const destIcon = L.divIcon({
      className: "fixmate-dest-pin",
      html: '<div style="background:#147D83;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.3);font-size:16px;border:2px solid white;font-weight:bold;">⚑</div>',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -16]
    });

    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker([customerLat, customerLon], { icon: destIcon })
        .addTo(map)
        .bindPopup("<strong>Service Destination</strong><br/>Customer Location");
    } else {
      destMarkerRef.current.setLatLng([customerLat, customerLon]);
    }

    // Technician Marker
    if (technicianLat != null && technicianLon != null) {
      const pinColor = stale ? "#F2A34A" : "#10243A";
      const techIcon = L.divIcon({
        className: "fixmate-tech-pin",
        html: `<div style="background:${pinColor};color:white;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.35);font-size:18px;border:2px solid white;">🛵</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -17]
      });

      if (!techMarkerRef.current) {
        techMarkerRef.current = L.marker([technicianLat, technicianLon], { icon: techIcon })
          .addTo(map)
          .bindPopup(
            `<strong>${technicianName}</strong><br/>${
              stale ? "Signal weak / location stale" : "Live GPS en route"
            }`
          );
      } else {
        techMarkerRef.current.setLatLng([technicianLat, technicianLon]);
        techMarkerRef.current.setIcon(techIcon);
      }

      if (!polylineRef.current) {
        polylineRef.current = L.polyline(
          [
            [technicianLat, technicianLon],
            [customerLat, customerLon]
          ],
          {
            color: "#147D83",
            weight: 3,
            opacity: 0.8,
            dashArray: "6, 8"
          }
        ).addTo(map);
      } else {
        polylineRef.current.setLatLngs([
          [technicianLat, technicianLon],
          [customerLat, customerLon]
        ]);
      }

      try {
        const bounds = L.latLngBounds([
          [technicianLat, technicianLon],
          [customerLat, customerLon]
        ]);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      } catch {
        // bounds fallback
      }
    } else {
      map.setView([customerLat, customerLon], 14);
    }
  }, [leafletLoaded, customerLat, customerLon, technicianLat, technicianLon, technicianName, stale]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        destMarkerRef.current = null;
        techMarkerRef.current = null;
        polylineRef.current = null;
      }
    };
  }, []);

  return (
    <div
      className={`leaflet-map-wrapper ${className}`}
      style={{
        position: "relative",
        width: "100%",
        height: "280px",
        borderRadius: "10px",
        overflow: "hidden",
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)"
      }}
    >
      {!leafletLoaded && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            background: "linear-gradient(135deg, #f8fafc 0%, #edf2f7 100%)",
            color: "var(--color-primary-navy)",
            fontSize: "13px"
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              background: "rgba(20, 125, 131, 0.12)",
              display: "grid",
              placeItems: "center",
              fontSize: "22px",
              boxShadow: "0 0 12px rgba(20, 125, 131, 0.2)"
            }}
          >
            🗺️
          </div>
          <span style={{ fontWeight: 600, color: "var(--color-primary-teal)" }}>
            Calibrating Hyderabad dispatch map…
          </span>
        </div>
      )}
      <div ref={mapContainerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
