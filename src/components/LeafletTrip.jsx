import { MapContainer, Marker, TileLayer, Popup } from "react-leaflet";
import { useMap } from 'react-leaflet/hooks'
import "leaflet-arc";

export default function Leaflet({ stops, track }) {
  const bounds = L.latLngBounds();
  stops.forEach(s => {
    bounds.extend([s.lat, s.lng]);
  });
  if (track?.length) {
    track.forEach(pt => bounds.extend(pt));
  }
  function TripArc() {
    const map = useMap();
    if (track?.length > 1) {
      L.polyline(track, { color: '#0369a1' }).addTo(map);
      return null;
    }
    if (stops.length > 1) {
      for (let i = 0; i < stops.length - 1; i++) {
        L.Polyline.Arc([stops[i].lat, stops[i].lng], [stops[i+1].lat, stops[i+1].lng], {color: '#0369a1',
        vertices: 200}).addTo(map);
      }
    }
    return null;
  }
  function TripMarkers() {
    const locationCoords = new Array();
    stops.forEach(loc => {
      locationCoords.push({
        'coords':[loc.lat,loc.lng],
        'name':loc.name,
        'abbr':loc.abbr,
      });
    });
    return locationCoords.map((loc, index) => {
      return(
        <Marker key={index} position={loc.coords}>
          <Popup>
            {loc.name}
          </Popup>
        </Marker>
      );
    });
  }

  return (
    <MapContainer
      className="map"
      bounds={bounds}
      zoom={2}
      scrollWheelZoom={false}
    >
      <TileLayer
        url='https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}{r}.{ext}'
        attribution='&copy; <a href="https://www.stadiamaps.com/" target="_blank">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        ext = 'png'
      />
      <TripArc />
      <TripMarkers />
    </MapContainer>
  );
}
