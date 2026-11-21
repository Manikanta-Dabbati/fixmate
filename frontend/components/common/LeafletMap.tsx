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
  Icon?: {
    Default?: {
      imagePath?: string;
    };
  };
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
  const invalidateTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [leafletLoaded, setLeafletLoaded] = useState(
    () => typeof window !== "undefined" && Boolean(window.L)
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (window.L) {
      if (window.L.Icon?.Default) {
        window.L.Icon.Default.imagePath = "https://unpkg.com/leaflet@1.9.4/dist/images/";
      }
      if (!leafletLoaded) {
        const timer = setTimeout(() => {
          setLeafletLoaded(true);
        }, 0);
        return () => clearTimeout(timer);
      }
      return;
    }

    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    let script = document.getElementById("leaflet-js") as HTMLScriptElement;
    const onLoad = () => {
      if (window.L?.Icon?.Default) {
        window.L.Icon.Default.imagePath = "https://unpkg.com/leaflet@1.9.4/dist/images/";
      }
      setLeafletLoaded(true);
    };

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
  }, [leafletLoaded]);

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
      if (invalidateTimerRef.current) clearTimeout(invalidateTimerRef.current);
      invalidateTimerRef.current = setTimeout(() => {
        if (mapInstanceRef.current) {
          try {
            mapInstanceRef.current.invalidateSize();
          } catch {
            // ignore
          }
        }
      }, 250);
    }

    const map = mapInstanceRef.current;
    if (!map) return;

    // Customer / Destination Marker (Crisp SVG Pin)
    const destIcon = L.divIcon({
      className: "fixmate-dest-pin",
      html: '<div style="background:#111827;color:white;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.3);border:2px solid #ffffff;"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -17]
    });

    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker([customerLat, customerLon], { icon: destIcon })
        .addTo(map)
        .bindPopup("<strong>Service Destination</strong><br/>Customer Location");
    } else {
      try {
        destMarkerRef.current.setLatLng([customerLat, customerLon]);
      } catch {
        // ignore
      }
    }

    // Technician Marker (Electric Blue Vehicle Marker)
    if (technicianLat != null && technicianLon != null) {
      const pinColor = stale ? "#D97706" : "#3B5BFE";
      const techIcon = L.divIcon({
        className: "fixmate-tech-pin",
        html: `<div style="background:${pinColor};color:white;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(59,91,254,0.4);border:2.5px solid white;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg></div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        popupAnchor: [0, -19]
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
        try {
          techMarkerRef.current.setLatLng([technicianLat, technicianLon]);
          techMarkerRef.current.setIcon(techIcon);
        } catch {
          // ignore
        }
      }

      if (!polylineRef.current) {
        polylineRef.current = L.polyline(
          [
            [technicianLat, technicianLon],
            [customerLat, customerLon]
          ],
          {
            color: "#3B5BFE",
            weight: 3.5,
            opacity: 0.85,
            dashArray: "6, 8"
          }
        ).addTo(map);
      } else {
        try {
          polylineRef.current.setLatLngs([
            [technicianLat, technicianLon],
            [customerLat, customerLon]
          ]);
        } catch {
          // ignore
        }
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
      try {
        map.setView([customerLat, customerLon], 14);
      } catch {
        // ignore
      }
    }
  }, [leafletLoaded, customerLat, customerLon, technicianLat, technicianLon, technicianName, stale]);

  useEffect(() => {
    return () => {
      if (invalidateTimerRef.current) {
        clearTimeout(invalidateTimerRef.current);
        invalidateTimerRef.current = null;
      }
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // ignore
        }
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
        height: "300px",
        borderRadius: "var(--radius-md)",
        overflow: "hidden",
        border: "1px solid var(--border-subtle)",
        background: "#F3F4F6"
      }}
    >
      <div ref={mapContainerRef} style={{ width: "100%", height: "100%", overflow: "hidden" }} />
    </div>
  );
}
