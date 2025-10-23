import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { io } from 'socket.io-client';

import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

const BACKEND_URL = 'http://localhost:3001';
const socket = io(BACKEND_URL);
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: iconRetinaUrl, 
    iconUrl: iconUrl,
    shadowUrl: shadowUrl,
});

const MapComponent = () => {
    const [trackerPositions, setTrackerPositions] = useState({});
    const mapRef = useRef(null);

    useEffect(() => {

        console.log(`Tentando conectar ao Backend em ${BACKEND_URL}...`);

        socket.on('connect', () => {
            console.log('✔ Conectado ao Servidor Backend!');
        });

        socket.on('disconnect', () => {
            console.log('✖ Desconectado do Servidor Backend.');
        });

        // --- 2. ESCUTAR EVENTO DE ATUALIZAÇÃO DE POSIÇÃO ---
        // 'rastreador-update' é o nome do evento que você definiu no backend/index.js
        socket.on('rastreador-update', (data) => {
            console.log('Posição recebida em tempo real:', data);

            // Armazena a nova posição usando o IMEI como chave
            setTrackerPositions(prevPositions => {
                const newPositions = {
                    ...prevPositions,
                    [data.imei]: data // Sobrescreve a posição anterior
                };

                // Centraliza o mapa na nova posição se for o primeiro dado
                const imeiKeys = Object.keys(newPositions);
                if (mapRef.current && imeiKeys.length === 1 && prevPositions[data.imei] === undefined) {
                    mapRef.current.setView([data.latitude, data.longitude], 15);
                }

                return newPositions;
            });
        });
        // ----------------------------------------------------

        // Cleanup: Desconecta o socket quando o componente é desmontado
        return () => {
            socket.off('rastreador-update');
            socket.off('connect');
            socket.off('disconnect');
        };
    }, []);

    // Pega o primeiro rastreador da lista para centralização padrão
    const firstImei = Object.keys(trackerPositions)[0];
    const latestData = trackerPositions[firstImei];

    // Se ainda não houver dados, usa uma coordenada padrão (Ex: Brasilia)
    const DEFAULT_LAT = -15.7801;
    const DEFAULT_LON = -47.9292;
    const initialPosition = [latestData ? latestData.latitude : DEFAULT_LAT,
    latestData ? latestData.longitude : DEFAULT_LON];


    return (
        <MapContainer
            center={initialPosition}
            zoom={latestData ? 15 : 5}
            scrollWheelZoom={true}
            style={{ height: '100vh', width: '100%' }}
            // É importante usar o 'ref' para controle do mapa
            ref={mapRef}
        >
            <TileLayer
                attribution='&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Renderiza um marcador para CADA rastreador na lista */}
            {Object.values(trackerPositions).map(tracker => (
                <Marker
                    key={tracker.imei}
                    position={[tracker.latitude, tracker.longitude]}
                >
                    <Popup>
                        <b>IMEI: {tracker.imei}</b><br />
                        Velocidade: {tracker.speed} km/h<br />
                        Ignição: {tracker.ignition ? 'Ligada' : 'Desligada'}<br />
                        Hora: {new Date(tracker.timestamp).toLocaleTimeString()}
                    </Popup>
                </Marker>
            ))}

            {/* Caixa de informações (usando o último dado recebido) */}
            <div style={{ position: 'absolute', top: 10, right: 10, padding: 10, background: 'white', zIndex: 1000, borderRadius: '5px' }}>
                {latestData ? (
                    <>
                        <b>IMEI: {latestData.imei}</b><br />
                        Status: {latestData.ignition ? 'Rodando' : 'Parado'}<br />
                        Velocidade: {latestData.speed} km/h<br />
                        Última Atualização: {new Date(latestData.timestamp).toLocaleTimeString()}
                    </>
                ) : (
                    "Aguardando dados do rastreador..."
                )}
            </div>
        </MapContainer>
    );
};

export default MapComponent;