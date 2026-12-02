import React, { useState } from 'react';
import { Crosshair, ExternalLink, Loader2 } from 'lucide-react';
import { Botao, Campo, Entrada } from '@/components/painel/Ui';

// Guarda a posição do poço usando o GPS do aparelho (funciona sem internet no celular).
const LocalizacaoPoco = ({ latitude, longitude, onChange }) => {
    const [buscando, setBuscando] = useState(false);
    const [erro, setErro] = useState('');
    const [precisao, setPrecisao] = useState(null);

    const pegar = () => {
        setErro('');
        if (!navigator.geolocation) { setErro('Este aparelho não oferece localização.'); return; }
        setBuscando(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setBuscando(false);
                setPrecisao(Math.round(pos.coords.accuracy));
                onChange({ latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) });
            },
            (err) => {
                setBuscando(false);
                setErro(err.code === 1
                    ? 'Permissão de localização negada. Libere a localização para o app nas configurações do celular.'
                    : 'Não foi possível obter a localização. Vá para um lugar aberto e tente de novo.');
            },
            { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 },
        );
    };

    const temPonto = latitude !== '' && latitude !== null && latitude !== undefined && longitude !== '' && longitude !== null && longitude !== undefined;

    return (
        <div className="sm:col-span-2 rounded-lg border border-dashed border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Localização do poço</p>
                    <p className="mt-1 text-xs text-muted-foreground">Toque estando no local do poço. O ponto aparece no Mapa da operação.</p>
                </div>
                <Botao variante="secundario" onClick={pegar} disabled={buscando}>
                    {buscando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
                    {buscando ? 'Buscando GPS...' : 'Pegar localização do poço'}
                </Botao>
            </div>
            {erro && <p className="mt-2 text-xs text-destructive">{erro}</p>}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Latitude"><Entrada inputMode="decimal" value={latitude ?? ''} onChange={(e) => onChange({ latitude: e.target.value.replace(',', '.'), longitude })} placeholder="-16.68" /></Campo>
                <Campo rotulo="Longitude"><Entrada inputMode="decimal" value={longitude ?? ''} onChange={(e) => onChange({ latitude, longitude: e.target.value.replace(',', '.') })} placeholder="-49.25" /></Campo>
            </div>
            {temPonto && (
                <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {precisao ? <span>Precisão aproximada: {precisao} m</span> : null}
                    <a href={`https://www.google.com/maps?q=${latitude},${longitude}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                        <ExternalLink className="h-3.5 w-3.5" /> Ver no Google Maps
                    </a>
                    <button type="button" className="text-destructive hover:underline" onClick={() => onChange({ latitude: '', longitude: '' })}>Limpar</button>
                </p>
            )}
        </div>
    );
};

export default LocalizacaoPoco;
