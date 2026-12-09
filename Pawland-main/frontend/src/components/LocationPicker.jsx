import { useState, useRef, useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix leaflet default marker icon broken in bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Fly map to new coordinates when they change
function FlyTo({ coords }) {
  const map = useMap();
  useEffect(() => {
    if (coords?.lat && coords?.lng) {
      map.flyTo([coords.lat, coords.lng], 16, { duration: 1 });
    }
  }, [coords, map]);
  return null;
}

// Click handler for dropping a pin
function ClickHandler({ onPick, readOnly }) {
  useMapEvents({
    click(e) {
      if (!readOnly) {
        onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

/**
 * LocationPicker - searchable address + click to pin
 * Props:
 *   coords   : { lat, lng } | null
 *   onChange : (coords) => void
 *   height   : string (CSS height, default "280px")
 *   readOnly : bool - show pin only, no clicking/searching
 */
function LocationPicker({ coords, onChange, height = "280px", readOnly = false }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const debounceRef = useRef(null);

  const center = coords
    ? [coords.lat, coords.lng]
    : [14.5995, 120.9842]; // default: Manila

  // Debounced search using Nominatim
  const handleSearchChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setShowDropdown(false);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (val.trim().length < 3) {
      setResults([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(val)}&format=json&addressdetails=1&limit=5&countrycodes=ph`,
          { headers: { "Accept-Language": "en" } }
        );
        const data = await res.json();
        setResults(data);
        setShowDropdown(data.length > 0);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 500);
  };

  const handleSelect = (item) => {
    const coords = { lat: parseFloat(item.lat), lng: parseFloat(item.lon) };
    onChange(coords);
    setQuery(item.display_name);
    setShowDropdown(false);
    setResults([]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {!readOnly && (
        <div style={{ position: "relative" }}>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="text"
              placeholder="Search address or place name..."
              value={query}
              onChange={handleSearchChange}
              style={{
                flex: 1,
                padding: "10px 14px",
                border: "1px solid #d3dfdc",
                borderRadius: "10px",
                fontSize: "14px",
                fontFamily: "inherit",
                outline: "none",
              }}
              onFocus={() => results.length > 0 && setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
            />
            {searching && (
              <span style={{ fontSize: "12px", color: "#5b6e6b", whiteSpace: "nowrap" }}>
                Searching...
              </span>
            )}
          </div>

          {showDropdown && results.length > 0 && (
            <ul
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                zIndex: 9999,
                background: "#fff",
                border: "1px solid #d3dfdc",
                borderRadius: "10px",
                marginTop: "4px",
                padding: "4px 0",
                listStyle: "none",
                boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
                maxHeight: "200px",
                overflowY: "auto",
              }}
            >
              {results.map((item) => (
                <li
                  key={item.place_id}
                  onMouseDown={() => handleSelect(item)}
                  style={{
                    padding: "10px 14px",
                    fontSize: "13px",
                    cursor: "pointer",
                    borderBottom: "1px solid #f0f4f3",
                    color: "#1f302e",
                    lineHeight: "1.4",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#f4f8f7")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  {item.display_name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div
        style={{
          height,
          borderRadius: "12px",
          overflow: "hidden",
          border: "1px solid #d3dfdc",
        }}
      >
        <MapContainer
          center={center}
          zoom={coords ? 15 : 12}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FlyTo coords={coords} />
          <ClickHandler onPick={onChange} readOnly={readOnly} />
          {coords?.lat && coords?.lng && (
            <Marker position={[coords.lat, coords.lng]} />
          )}
        </MapContainer>
      </div>

      {!readOnly && (
        <p style={{ fontSize: "12px", color: "#5b6e6b", margin: 0 }}>
          Search for an address above, or click directly on the map to drop a pin.
        </p>
      )}
    </div>
  );
}

export default LocationPicker;
