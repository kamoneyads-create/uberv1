
import React, { useEffect, useRef, useState } from 'react';
import { TripRequest, AppView } from '../types';
import { getCityCoords, getCachedRoute, setCachedRoute } from '../services/geminiService';

declare var L: any;

interface ActiveTripProps {
  trip: TripRequest;
  onEndTrip: () => void;
  onOpenAgenda: () => void;
  userCity: string;
}

const ActiveTrip: React.FC<ActiveTripProps> = ({ trip, onEndTrip, onOpenAgenda, userCity }) => {
  const mapRef = useRef<any>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<any>(null);
  const routeRef = useRef<any>(null);
  const pickupMarkerRef = useRef<any>(null);
  
  const [currentCoords, setCurrentCoords] = useState<[number, number] | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    const resolveCity = async () => {
      const coords = await getCityCoords(userCity);
      setCurrentCoords(coords);
    };
    resolveCity();
  }, [userCity]);

  useEffect(() => {
    if (!mapContainerRef.current || !currentCoords || isNaN(currentCoords[0]) || isNaN(currentCoords[1]) || typeof L === 'undefined') return;

    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
        fadeAnimation: true,
        zoomAnimation: true,
        markerZoomAnimation: true,
        inertia: true,
        zoomSnap: 0.1,
        preferCanvas: true,
        updateWhenIdle: false,
        bounceAtZoomLimits: false,
        wheelDebounceTime: 40
      }).setView(currentCoords, 16);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        updateWhenIdle: false,
        keepBuffer: 8
      }).addTo(mapRef.current);

      mapRef.current.whenReady(() => {
        setMapReady(true);
        mapRef.current.invalidateSize();
        setTimeout(() => {
          if (mapRef.current) mapRef.current.invalidateSize();
        }, 50);
      });

      markerRef.current = L.marker(currentCoords, {
        icon: L.divIcon({
          className: 'uber-gps-marker',
          html: `<div class="relative w-14 h-14 flex items-center justify-center">
                  <div class="absolute w-10 h-10 bg-white rounded-full border-[4px] border-black shadow-xl"></div>
                  <div class="relative z-20 flex items-center justify-center">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M12 3L19 21L12 17.5L5 21L12 3Z" fill="black" />
                    </svg>
                  </div>
                </div>`,
          iconSize: [56, 56],
          iconAnchor: [28, 28]
        })
      }).addTo(mapRef.current);

      // Função para buscar rota real via OSRM
      const fetchRealRoute = async () => {
        const cacheKey = `route_${trip.id}`;
        const cached = getCachedRoute(cacheKey);

        try {
          let data;
          if (cached) {
            data = cached;
          } else {
            // Destino aproximado baseado na distância informada na viagem (aumentado para rota mais longa)
            const pickupCoords: [number, number] = [
              currentCoords[0] + 0.012,
              currentCoords[1] + 0.009
            ];

            const url = `https://router.project-osrm.org/route/v1/driving/${currentCoords[1]},${currentCoords[0]};${pickupCoords[1]},${pickupCoords[0]}?overview=full&geometries=geojson`;
            const response = await fetch(url);
            data = await response.json();
            setCachedRoute(cacheKey, data);
          }

          if (data.routes && data.routes.length > 0) {
            const coordinates = data.routes[0].geometry.coordinates.map((c: any) => [c[1], c[0]]);
            const snappedStart = coordinates[0];
            
            // Atualizar a posição da seta para o início exato da rota na rua
            if (markerRef.current) markerRef.current.setLatLng(snappedStart);

            // Linha da rota real (seguindo as ruas) com efeito de "casing" para alta qualidade
            if (routeRef.current) mapRef.current.removeLayer(routeRef.current);
            
            // Camada de fundo (borda sólida para manter aparência nítida)
            const routeCasing = L.polyline(coordinates, {
              color: '#1a4bb3',
              weight: 10,
              opacity: 1,
              lineJoin: 'round',
              lineCap: 'round',
              smoothFactor: 0,
              noClip: true
            }).addTo(mapRef.current);

            // Linha principal (azul Uber)
            routeRef.current = L.polyline(coordinates, {
              color: '#276EF1',
              weight: 6,
              opacity: 1,
              lineJoin: 'round',
              lineCap: 'round',
              smoothFactor: 0,
              noClip: true
            }).addTo(mapRef.current);

            // Agrupar para facilitar remoção futura se necessário
            const mainRoute = routeRef.current;
            const routeGroup = L.layerGroup([routeCasing, mainRoute]).addTo(mapRef.current);
            routeRef.current = routeGroup; // Referência para limpeza posterior

            // Marcador de Embarque no ponto exato da rua
            const finalPickup = coordinates[coordinates.length - 1];
            if (pickupMarkerRef.current) mapRef.current.removeLayer(pickupMarkerRef.current);
            pickupMarkerRef.current = L.marker(finalPickup, {
              icon: L.divIcon({
                className: 'uber-pickup-marker',
                html: `<div class="w-8 h-8 flex items-center justify-center">
                        <div class="w-4 h-4 bg-black border-2 border-white shadow-xl"></div>
                      </div>`,
                iconSize: [32, 32],
                iconAnchor: [16, 16]
              })
            }).addTo(mapRef.current);

            // Inicia na visão padrão e faz o zoom de aproximação no motorista de forma ultra rápida e fluida
            if (mapRef.current) {
              mapRef.current.setView(snappedStart, 16);
              setTimeout(() => {
                if (mapRef.current) {
                  mapRef.current.flyTo(snappedStart, 18.5, {
                    duration: 0.6,
                    easeLinearity: 0.1
                  });
                }
              }, 50);
            }
          }
        } catch (error) {
          console.error("Erro ao buscar rota real:", error);
        }
      };

      fetchRealRoute();

    } else {
      if (!isNaN(currentCoords[0]) && !isNaN(currentCoords[1])) {
        mapRef.current.setView(currentCoords, 16);
        markerRef.current.setLatLng(currentCoords);
      }
    }

    const observer = new ResizeObserver(() => {
      if (mapRef.current) mapRef.current.invalidateSize();
    });
    observer.observe(mapContainerRef.current);

    return () => {
      if (mapContainerRef.current) observer.unobserve(mapContainerRef.current);
    };
  }, [currentCoords]);

  return (
    <div className="h-full w-full flex flex-col relative bg-white overflow-hidden">
      {/* Top Navigation Bar */}
      <div className="absolute top-0 left-0 right-0 z-[1000] p-4">
        <div className="bg-black rounded-xl p-4 flex items-center gap-4 shadow-2xl">
          <div className="flex flex-col items-center justify-center min-w-[60px]">
            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M19 15V9C19 7.34315 17.6569 6 16 6H5M5 6L9 2M5 6L9 10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <div className="flex items-baseline gap-0.5 mt-1">
              <span className="text-white text-3xl font-black">10</span>
              <span className="text-white text-base font-bold">m</span>
            </div>
          </div>
          <div className="flex-1">
            <h2 className="text-white text-2xl font-bold leading-tight">
              {trip.pickup.split(',')[0]}
            </h2>
          </div>
        </div>
      </div>

      {/* Map Container */}
      <div ref={mapContainerRef} className="flex-1 bg-[#F3F3F7]" />

      {!mapReady && (
        <div className="absolute inset-0 z-[2000] bg-white flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-black/10 border-t-black rounded-full animate-spin"></div>
            <span className="text-[14px] font-bold text-black uppercase tracking-widest">Iniciando Navegação</span>
          </div>
        </div>
      )}

      {/* Floating Buttons */}
      <div className={`absolute left-6 z-[1000] transition-all duration-300 ${isExpanded ? 'bottom-[220px]' : 'bottom-[120px]'}`}>
        <button className="w-14 h-14 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-90 transition-transform">
          <i className="fa-solid fa-shield-halved text-[#276EF1] text-2xl"></i>
        </button>
      </div>

      <div className={`absolute right-6 z-[1000] flex flex-col gap-3 transition-all duration-300 ${isExpanded ? 'bottom-[220px]' : 'bottom-[120px]'}`}>
        <button className="w-14 h-14 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-90 transition-transform">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2L4.5 20.5H9.5L10.5 17.5H16.5L17.5 20.5H22.5L15 2V2ZM11.5 14.5L13.5 9L15.5 14.5H11.5Z" fill="#E35205" />
            <rect x="15" y="13" width="7" height="3" fill="#E35205" />
            <rect x="17" y="11" width="3" height="7" fill="#E35205" />
          </svg>
        </button>
        <button className="w-14 h-14 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-90 transition-transform">
          <i className="fa-solid fa-route text-black text-2xl"></i>
        </button>
      </div>

      {/* Street Name Pill */}
      <div className={`absolute left-1/2 -translate-x-1/2 z-[1000] transition-all duration-300 ${isExpanded ? 'bottom-[120px]' : 'bottom-[80px]'}`}>
        <div className="bg-white px-6 py-2 rounded-full shadow-lg border border-gray-100">
          <span className="text-black font-bold whitespace-nowrap">{trip.pickup.split(',')[0]}...</span>
        </div>
      </div>

      {/* Bottom Panel */}
      <div 
        className={`absolute bottom-0 left-0 right-0 z-[1000] bg-white rounded-t-[24px] shadow-[0_-8px_24px_rgba(0,0,0,0.1)] transition-all duration-300 ease-in-out ${isExpanded ? 'pb-8 pt-2' : 'pb-4 pt-2'}`}
      >
        {/* Handle/Indicator */}
        <div 
          className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-3 cursor-pointer" 
          onClick={() => setIsExpanded(!isExpanded)}
        ></div>

        <div className="px-6">
          <div className="flex items-center justify-between mb-2">
            <button className="p-1">
              <i className="fa-solid fa-sliders text-black text-xl"></i>
            </button>
            
            <div className="flex items-center gap-3">
              <div className="flex items-baseline gap-0.5">
                <span className="text-xl font-black text-black">{trip.timeToPickup.replace(' min', '')}</span>
                <span className="text-sm font-bold text-black">min</span>
              </div>
              
              <div className="w-6 h-6 bg-[#0E8345] rounded-full flex items-center justify-center">
                <i className="fa-solid fa-user text-white text-[10px]"></i>
              </div>
              
              <div className="flex items-baseline gap-0.5">
                <span className="text-xl font-black text-black">{trip.distanceToPickup.replace(' km', '').replace('.', ',')}</span>
                <span className="text-sm font-bold text-black">km</span>
              </div>
            </div>

            <button className="p-1" onClick={onOpenAgenda}>
              <i className="fa-solid fa-list-ul text-black text-xl"></i>
            </button>
          </div>

          <div 
            className="text-center cursor-pointer py-1 active:opacity-70 transition-opacity" 
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <p className="text-[16px] font-bold text-black">
              Encontro com {trip.passengerName.split(' ')[0].toUpperCase()}
            </p>
          </div>
          
          {isExpanded && (
            <div className="mt-4 w-full h-12 bg-[#F3F3F7] rounded-full relative flex items-center justify-center overflow-hidden cursor-pointer active:scale-[0.98] transition-transform" onClick={onEndTrip}>
               <div className="absolute left-1 w-10 h-10 bg-black rounded-full flex items-center justify-center">
                  <i className="fa-solid fa-chevron-right text-white text-sm"></i>
               </div>
               <span className="text-black font-bold uppercase tracking-tight text-sm">Iniciar Viagem</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ActiveTrip;
