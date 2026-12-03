import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { Botao, Cartao } from '@/components/painel/Ui';
import { novoId } from '@/lib/localDb';

// Reduz a foto para no máximo 1280px e JPEG (≈150–250 KB): nítida para ver o poço e leve para sincronizar,
// para caber muitas fotos no aparelho sem perder nitidez.
const comprimir = (arquivo, max = 1280, qualidade = 0.7) =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(arquivo);
        const img = new Image();
        img.onload = () => {
            const escala = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * escala);
            c.height = Math.round(img.height * escala);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            resolve(c.toDataURL('image/jpeg', qualidade));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Imagem inválida'));
        };
        img.src = url;
    });

const FotosPoco = ({ fotos = [], onChange, somenteLeitura = false }) => {
    const cameraRef = useRef(null);
    const galeriaRef = useRef(null);
    const [processando, setProcessando] = useState(false);

    const adicionar = async (lista) => {
        const arquivos = Array.from(lista || []).filter((f) => f.type.startsWith('image/'));
        if (!arquivos.length) return;
        setProcessando(true);
        try {
            const novas = [];
            for (const f of arquivos) {
                // eslint-disable-next-line no-await-in-loop
                const data = await comprimir(f);
                novas.push({ id: novoId(), data, legenda: '', criado: new Date().toISOString() });
            }
            onChange([...(fotos || []), ...novas]);
        } finally {
            setProcessando(false);
        }
    };

    const atualizar = (id, campos) => onChange(fotos.map((f) => (f.id === id ? { ...f, ...campos } : f)));
    const remover = (id) => {
        if (!window.confirm('Remover esta foto?')) return;
        onChange(fotos.filter((f) => f.id !== id));
    };

    return (
        <Cartao>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold">Fotos do poço</h2>
                {!somenteLeitura && (
                    <div className="flex flex-wrap gap-2">
                        <Botao variante="secundario" onClick={() => cameraRef.current?.click()} disabled={processando}>
                            <Camera className="h-4 w-4" /> Tirar foto
                        </Botao>
                        <Botao variante="secundario" onClick={() => galeriaRef.current?.click()} disabled={processando}>
                            <ImagePlus className="h-4 w-4" /> Da galeria
                        </Botao>
                        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { adicionar(e.target.files); e.target.value = ''; }} />
                        <input ref={galeriaRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { adicionar(e.target.files); e.target.value = ''; }} />
                    </div>
                )}
            </div>
            {processando && (
                <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Preparando foto...</p>
            )}
            {!fotos?.length ? (
                <p className="text-sm text-muted-foreground">Nenhuma foto. Use "Tirar foto" no local do poço para registrar o serviço.</p>
            ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {fotos.map((f) => (
                        <figure key={f.id} className="overflow-hidden rounded-lg border border-border bg-card">
                            <a href={f.data} target="_blank" rel="noreferrer" download={`foto-${f.id}.jpg`}>
                                <img src={f.data} alt={f.legenda || 'Foto do poço'} className="aspect-[4/3] w-full object-cover" />
                            </a>
                            <figcaption className="flex items-center gap-1 p-2">
                                {somenteLeitura ? (
                                    <span className="text-xs text-muted-foreground">{f.legenda || new Date(f.criado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                                ) : (
                                    <>
                                        <input
                                            value={f.legenda || ''}
                                            onChange={(e) => atualizar(f.id, { legenda: e.target.value })}
                                            placeholder="Legenda"
                                            className="min-w-0 flex-1 rounded border border-input bg-background px-2 py-1 text-xs"
                                        />
                                        <button type="button" onClick={() => remover(f.id)} className="rounded p-1.5 text-muted-foreground hover:text-destructive" title="Remover">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </>
                                )}
                            </figcaption>
                        </figure>
                    ))}
                </div>
            )}
        </Cartao>
    );
};

export default FotosPoco;
