import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Doctor } from '../types';
import { Star, MapPin, Phone, Calendar } from 'lucide-react';
import { useEffect } from 'react';

// Fix for default leaflet icons
const customIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface DoctorMapProps {
  doctors: Doctor[];
  onBook: (doctor: Doctor) => void;
  onViewProfile?: (doctor: Doctor) => void;
  center?: [number, number];
}

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

export function DoctorMap({ doctors, onBook, onViewProfile, center = [-23.5505, -46.6333] }: DoctorMapProps) {
  return (
    <div className="h-[600px] w-full rounded-3xl overflow-hidden shadow-2xl border border-gray-100 relative z-0">
      <MapContainer 
        center={center} 
        zoom={13} 
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} />
        {doctors.map((doctor) => (
          <Marker 
            key={doctor.id} 
            position={[doctor.coordinates.lat, doctor.coordinates.lng]}
            icon={customIcon}
          >
            <Popup className="doctor-popup">
              <div className="p-2 min-w-[200px] space-y-3">
                <div className="flex gap-3">
                  <img 
                    src={doctor.imageUrl} 
                    alt={doctor.name} 
                    className="w-12 h-12 rounded-xl object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm">{doctor.name}</h4>
                    <p className="text-xs text-blue-600 font-medium">{doctor.specialtyName}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <Star className="text-yellow-400 fill-yellow-400" size={12} />
                  <span className="font-bold text-gray-900">{doctor.rating}</span>
                  <span>({doctor.reviewCount} opiniões)</span>
                </div>

                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <MapPin size={12} />
                  <span>{doctor.location}</span>
                </div>

                <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-900 whitespace-nowrap">R$ {doctor.price}</span>
                  <div className="flex gap-1">
                    <button 
                      onClick={() => onBook(doctor)}
                      className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-blue-700 transition-all"
                    >
                      Agendar
                    </button>
                    {onViewProfile && (
                      <button 
                        onClick={() => onViewProfile(doctor)}
                        className="bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-gray-200 transition-all"
                      >
                        Perfil
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
