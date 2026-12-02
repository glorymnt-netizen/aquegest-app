import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, WifiOff } from 'lucide-react';
import { Cartao } from '@/components/painel/Ui';
import { STATUS, moeda } from '@/lib/orcamentos';

const CORES = {
    rascunho: '#64748b',
    enviado: '#0284c7',
    aprovado: '#059669',
    recusado: '#e11d48',
    alteracao: '#d97706',
};

const icone = (status) =>
    L.divIcon({
        className: '',
        iconSize: [26, 34],
        iconAnchor: [13, 33],
        popupAnchor: [0, -30],
        html: `<svg width="26" height="34" viewBox="0 0 26 34" xmlns="http://www.w3.org/2000/svg"><path d="M13 1C6.4 1 1 6.3 1 12.9 1 22 13 33 13 33s12-11 12-20.1C25 6.3 19.6 1 13 1z" fill="${CORES[status] || '#0E7490'}" stroke="#fff" stroke-width="2"/><circle cx="13" cy="13" r="4.5" fill="#fff"/></svg>`,
    });

const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const temLocalizacao = (o) => Number.isFinite(Number(o?.latitude)) && Number.isFinite(Number(o?.longitude)) && (o.latitude !== '' && o.latitude !== null && o.latitude !== undefined);

// Mapa com um alfinete por OS/orçamento que tenha localização do poço.
const MapaOperacao = ({ orcamentos = [], altura = 380 }) => {
    const ref = useRef(null);
    const mapa = useRef(null);
    const camada = useRef(null);
    const navigate = useNavigate();
    const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
    const comLocal = orcamentos.filter(temLocalizacao);

    useEffect(() => {
        const on = () => setOnline(true);
        const off = () => setOnline(false);
        window.addEventListener('online', on);
        window.addEventListener('offline', off);
        return () => {
            window.removeEventListener('online', on);
            window.removeEventListener('offline', off);
        };
    }, []);

    useEffect(() => {
        if (!ref.current || mapa.current) return;
        mapa.current = L.map(ref.current, { scrollWheelZoom: false }).setView([-14.5, -52], 4);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(mapa.current);
        camada.current = L.layerGroup().addTo(mapa.current);
        mapa.current.on('popupopen', (e) => {
            const link = e.popup.getElement()?.querySelector('[data-os]');
            if (link) link.onclick = (ev) => { ev.preventDefault(); navigate(`/painel/orcamentos/${link.dataset.os}`); };
        });
        return () => {
            mapa.current?.remove();
            mapa.current = null;
        };
    }, [navigate]);

    useEffect(() => {
        if (!mapa.current || !camada.current) return;
        camada.current.clearLayers();
        const pontos = [];
        comLocal.forEach((o) => {
            const lat = Number(o.latitude);
            const lng = Number(o.longitude);
            pontos.push([lat, lng]);
            const cliente = o.snapshot?.cliente?.nome || o.expand?.cliente?.nome || 'Cliente';
            L.marker([lat, lng], { icon: icone(o.status) })
                .bindPopup(
                    `<div style="font-family:Inter,sans-serif;min-width:170px">
                        <strong>OS ${escapar(o.numero)}</strong><br/>
                        ${escapar(cliente)}<br/>
                        <span style="color:#64748b">${escapar(o.cidade || '')}${o.estado ? ' / ' + escapar(o.estado) : ''}</span><br/>
                        <span>${escapar(STATUS[o.status]?.label || o.status)} · ${escapar(moeda(o.total))}</span><br/>
                        <a href="#" data-os="${escapar(o.id)}" style="color:#0E7490;font-weight:600">Abrir OS</a>
                    </div>`,
                )
                .addTo(camada.current);
        });
        if (pontos.length === 1) mapa.current.setView(pontos[0], 13);
        else if (pontos.length > 1) mapa.current.fitBounds(pontos, { padding: [30, 30], maxZoom: 14 });
        setTimeout(() => mapa.current?.invalidateSize(), 50);
    }, [comLocal.map((o) => `${o.id}:${o.latitude}:${o.longitude}:${o.status}`).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <Cartao>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold">Mapa da operação</h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {Object.entries(CORES).map(([k, cor]) => (
                        <span key={k} className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: cor }} />{STATUS[k]?.label}</span>
                    ))}
                </div>
            </div>
            <div className="relative overflow-hidden rounded-xl border border-border" style={{ height: altura }}>
                <div ref={ref} className="absolute inset-0 z-0" />
                {!online && (
                    <div className="absolute left-3 top-3 z-[500] flex items-center gap-1.5 rounded-lg bg-background/90 px-3 py-1.5 text-xs shadow">
                        <WifiOff className="h-3.5 w-3.5" /> Sem internet: o desenho do mapa pode não carregar
                    </div>
                )}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" />
                {comLocal.length
                    ? `${comLocal.length} poço(s) no mapa.`
                    : 'Nenhum poço com localização ainda. Na OS, use "Pegar localização do poço".'}
                {comLocal.length < orcamentos.length && comLocal.length > 0 ? ` ${orcamentos.length - comLocal.length} sem localização.` : ''}
            </p>
        </Cartao>
    );
};

export default MapaOperacao;
