"use client";
import type { Listing, Point } from "@tro/shared";
import { Crosshair, MapPin, Maximize2, Minimize2 } from "lucide-react";
import type {
  Map as GLMap,
  GeoJSONSource,
  StyleSpecification,
} from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { Button } from "../shared/ui";
import { price } from "./listing";
type Props = {
  items: Listing[];
  origin?: Point;
  radius?: number;
  accuracy?: number;
  selected?: string;
  onSelect?: (key: string) => void;
  onMove?: (bounds: number[]) => void;
  onPin?: (p: Point) => void;
  searching?: boolean;
};
const raster: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    },
  },
  layers: [{ id: "map", type: "raster", source: "osm" }],
};
function circle(center: Point, m: number): GeoJSON.Feature<GeoJSON.Polygon> {
  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        Array.from({ length: 81 }, (_, i) => [
          center.lon +
            (m / 111320 / Math.cos((center.lat * Math.PI) / 180)) *
              Math.sin((i * Math.PI) / 40),
          center.lat + (m / 111320) * Math.cos((i * Math.PI) / 40),
        ]),
      ],
    },
  };
}
export function GeoMap({
  items,
  origin,
  radius,
  accuracy,
  selected,
  onSelect,
  onMove,
  onPin,
  searching,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    map = useRef<GLMap | null>(null),
    events = useRef({ onSelect, onMove, onPin });
  const [ready, setReady] = useState(false),
    [fail, setFail] = useState(""),
    [big, setBig] = useState(false);
  const [boxArea, setBoxArea] = useState<number[]>();
  const [fit, setFit] = useState(0),
    centerRef = useRef("");
  useEffect(() => {
    events.current = { onSelect, onMove, onPin };
  }, [onSelect, onMove, onPin]);
  useEffect(() => {
    let ended = false;
    import("maplibre-gl")
      .then((gl) => {
        if (!box.current || ended) return;
        const m = new gl.Map({
          container: box.current,
          style: process.env.NEXT_PUBLIC_MAP_STYLE || raster,
          center: [106.69, 10.795],
          zoom: 11,
          attributionControl: { compact: false },
          maxZoom: 18,
          renderWorldCopies: false,
        });
        map.current = m;
        m.addControl(
          new gl.NavigationControl({ showCompass: false }),
          "top-right",
        );
        m.on("error", () =>
          setFail("Bản đồ tải chưa đủ. Bạn có thể tiếp tục xem danh sách."),
        );
        m.on("load", () => {
          if (ended) return;
          const blank: GeoJSON.FeatureCollection = {
            type: "FeatureCollection",
            features: [],
          };
          m.addSource("areas", { type: "geojson", data: blank });
          m.addLayer({
            id: "radar",
            type: "fill",
            source: "areas",
            paint: { "fill-color": "#2f8f83", "fill-opacity": 0.12 },
          });
          m.addLayer({
            id: "radius",
            type: "line",
            source: "areas",
            paint: {
              "line-color": "#197c70",
              "line-width": 2,
              "line-dasharray": [3, 2],
            },
          });
          m.addSource("home", { type: "geojson", data: blank });
          m.addLayer({
            id: "center",
            type: "circle",
            source: "home",
            paint: {
              "circle-color": "#3172e0",
              "circle-radius": 8,
              "circle-stroke-color": "white",
              "circle-stroke-width": 3,
            },
          });
          m.addSource("rooms", {
            type: "geojson",
            data: blank,
            cluster: true,
            clusterRadius: 43,
            clusterMaxZoom: 15,
          });
          m.addLayer({
            id: "dots",
            type: "circle",
            source: "rooms",
            paint: {
              "circle-color": [
                "case",
                ["has", "point_count"],
                "#17665d",
                "#2f8f83",
              ],
              "circle-radius": ["case", ["has", "point_count"], 21, 12],
              "circle-stroke-width": 3,
              "circle-stroke-color": "#fff",
            },
          });
          const markers = new Map<string, InstanceType<typeof gl.Marker>>();
          function draw() {
            if (!m.getSource("rooms")) return;
            const keep = new Set<string>();
            for (const f of m.querySourceFeatures("rooms")) {
              if (f.geometry.type !== "Point") continue;
              const props = f.properties,
                k = String(props.id ?? "cluster" + props.cluster_id);
              if (keep.has(k)) continue;
              keep.add(k);
              const selected =
                props.selected === true || props.selected === "true";
              if (
                markers.has(k) &&
                markers.get(k)?.getElement().classList.contains("active") ===
                  selected
              )
                continue;
              markers.get(k)?.remove();
              const button = document.createElement("button");
              button.className =
                "pin" +
                (selected ? " active" : "") +
                (props.cluster ? " groupPin" : "");
              button.textContent = props.cluster
                ? String(props.point_count)
                : String(props.price);
              button.setAttribute(
                "aria-label",
                props.cluster
                  ? "Xem nhóm " + props.point_count + " phòng"
                  : String(props.title),
              );
              const coords = f.geometry.coordinates as [number, number];
              button.onclick = (e) => {
                e.stopPropagation();
                if (props.cluster) {
                  void (m.getSource("rooms") as GeoJSONSource)
                    .getClusterExpansionZoom(props.cluster_id)
                    .then((zoom) => m.easeTo({ center: coords, zoom }));
                } else events.current.onSelect?.(props.id);
              };
              markers.set(
                k,
                new gl.Marker({ element: button }).setLngLat(coords).addTo(m),
              );
            }
            for (const [k, marker] of markers)
              if (!keep.has(k)) {
                marker.remove();
                markers.delete(k);
              }
          }
          m.on("idle", draw);
          m.on("moveend", () => {
            const b = m.getBounds();
            setBoxArea([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
          });
          m.on("click", (e) =>
            events.current.onPin?.({ lon: e.lngLat.lng, lat: e.lngLat.lat }),
          );
          setReady(true);
        });
      })
      .catch(() => {
        if (!ended)
          setFail("Thiết bị chưa mở được bản đồ. Vui lòng dùng danh sách.");
      });
    return () => {
      ended = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource("rooms") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: items.map((l) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [l.lon, l.lat] },
        properties: {
          id: l.id,
          title: l.title,
          price: price(l.rent).replace(" triệu", " tr"),
          selected: selected === l.id,
        },
      })),
    });
    const token = JSON.stringify([origin, radius, fit]);
    if (centerRef.current !== token && (origin || items.length)) {
      centerRef.current = token;
      if (origin)
        m.easeTo({
          center: [origin.lon, origin.lat],
          zoom: Math.min(16, 14 - Math.log2((radius ?? 1000) / 1000)),
          duration: 450,
        });
      else if (items.length === 1)
        m.jumpTo({ center: [items[0].lon, items[0].lat], zoom: 15 });
      else
        m.fitBounds(
          [
            [
              Math.min(...items.map((r) => r.lon)),
              Math.min(...items.map((r) => r.lat)),
            ],
            [
              Math.max(...items.map((r) => r.lon)),
              Math.max(...items.map((r) => r.lat)),
            ],
          ],
          { padding: 55, maxZoom: 15, duration: 400 },
        );
    }
    (m.getSource("areas") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: origin
        ? [radius, accuracy].flatMap((m) => (m ? [circle(origin, m)] : []))
        : [],
    });
    (m.getSource("home") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: origin
        ? [
            {
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [origin.lon, origin.lat],
              },
              properties: {},
            },
          ]
        : [],
    });
  }, [ready, items, origin, selected, radius, accuracy, fit]);
  useEffect(() => {
    const t = setTimeout(() => map.current?.resize(), 50);
    return () => clearTimeout(t);
  }, [big]);
  useEffect(() => {
    if (!big) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBig(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [big]);
  return (
    <div
      className={
        "geoMap " + (big ? "fullMap " : "") + (searching ? "scanning" : "")
      }
    >
      <div
        ref={box}
        className="mapCanvas"
        aria-label="Bản đồ vị trí gần đúng"
      />
      <div className="mapBtn">
        <button
          className="icon"
          aria-label="Về tâm tìm kiếm"
          onClick={() => setFit((x) => x + 1)}
        >
          <Crosshair />
        </button>
        <button
          className="icon"
          aria-label={big ? "Thu nhỏ" : "Toàn màn hình"}
          onClick={() => setBig(!big)}
        >
          {big ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      {onMove && boxArea && (
        <Button
          className="searchHere"
          variant="outline"
          onClick={() => {
            onMove(boxArea);
            setBig(false);
          }}
        >
          <MapPin />
          Tìm ở khu vực này
        </Button>
      )}
      {fail && <p className="mapWarn">{fail}</p>}
    </div>
  );
}
