import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Lock, PenLine } from 'lucide-react';
import { Botao, Campo, Cartao, Entrada } from '@/components/painel/Ui';

// Assinatura do cliente feita com o dedo. A área começa TRAVADA: assim, ao rolar a tela,
// o dedo não risca. Toque em "Toque para assinar" para destravar; ao concluir, trava de novo.
const AssinaturaCliente = ({ valor, onChange }) => {
    const canvas = useRef(null);
    const desenhando = useRef(false);
    const ultimo = useRef(null);
    const [liberada, setLiberada] = useState(false);
    const [rabiscou, setRabiscou] = useState(false);
    const [nome, setNome] = useState(valor?.nome || '');

    useEffect(() => { setNome(valor?.nome || ''); }, [valor?.nome]);

    const preparar = () => {
        const c = canvas.current;
        if (!c) return null;
        const r = c.getBoundingClientRect();
        const escala = window.devicePixelRatio || 1;
        if (c.width !== Math.round(r.width * escala)) {
            c.width = Math.round(r.width * escala);
            c.height = Math.round(r.height * escala);
        }
        const ctx = c.getContext('2d');
        ctx.setTransform(escala, 0, 0, escala, 0, 0);
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#111827';
        return ctx;
    };

    const ponto = (e) => {
        const r = canvas.current.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const inicio = (e) => {
        if (!liberada) return;
        e.preventDefault();
        canvas.current.setPointerCapture?.(e.pointerId);
        desenhando.current = true;
        ultimo.current = ponto(e);
        const ctx = preparar();
        ctx.beginPath();
        ctx.arc(ultimo.current.x, ultimo.current.y, 1.1, 0, Math.PI * 2);
        ctx.fillStyle = '#111827';
        ctx.fill();
        setRabiscou(true);
    };
    const mover = (e) => {
        if (!liberada || !desenhando.current) return;
        e.preventDefault();
        const ctx = preparar();
        const p = ponto(e);
        ctx.beginPath();
        ctx.moveTo(ultimo.current.x, ultimo.current.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ultimo.current = p;
    };
    const fim = () => { desenhando.current = false; };

    const limparTela = () => {
        const c = canvas.current;
        if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
        setRabiscou(false);
    };

    const destravar = () => {
        limparTela();
        setLiberada(true);
        setTimeout(preparar, 0);
    };

    const concluir = () => {
        if (!rabiscou) { setLiberada(false); return; }
        // recorta numa imagem branca pequena para o PDF
        const c = canvas.current;
        const saida = document.createElement('canvas');
        saida.width = 900;
        saida.height = Math.round((c.height / c.width) * 900);
        const ctx = saida.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, saida.width, saida.height);
        ctx.drawImage(c, 0, 0, saida.width, saida.height);
        onChange({ data: saida.toDataURL('image/png'), nome: nome.trim(), quando: new Date().toISOString() });
        setLiberada(false);
    };

    const apagar = () => {
        if (!window.confirm('Apagar a assinatura do cliente?')) return;
        limparTela();
        onChange(null);
    };

    return (
        <Cartao>
            <h2 className="font-display text-base font-semibold">Assinatura do cliente</h2>
            <p className="mt-1 text-sm text-muted-foreground">O cliente assina com o dedo. A área fica travada para não riscar ao rolar a tela.</p>

            <Campo rotulo="Nome de quem assina" className="mt-4">
                <Entrada value={nome} onChange={(e) => { setNome(e.target.value); if (valor?.data) onChange({ ...valor, nome: e.target.value }); }} placeholder="Nome do cliente ou responsável" />
            </Campo>

            {valor?.data && !liberada ? (
                <div className="mt-4">
                    <div className="rounded-xl border border-border bg-white p-2">
                        <img src={valor.data} alt="Assinatura do cliente" className="mx-auto max-h-40 w-full object-contain" />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Botao type="button" variante="secundario" onClick={destravar}><PenLine className="h-4 w-4" /> Refazer assinatura</Botao>
                        <Botao type="button" variante="secundario" onClick={apagar}><Eraser className="h-4 w-4" /> Apagar</Botao>
                    </div>
                </div>
            ) : (
                <div className="mt-4">
                    <div className={`relative h-48 overflow-hidden rounded-xl border-2 ${liberada ? 'border-primary bg-white' : 'border-dashed border-border bg-muted/40'}`}>
                        <canvas
                            ref={canvas}
                            data-assinatura
                            className="absolute inset-0 h-full w-full"
                            style={{ touchAction: liberada ? 'none' : 'auto' }}
                            onPointerDown={inicio}
                            onPointerMove={mover}
                            onPointerUp={fim}
                            onPointerCancel={fim}
                            onPointerLeave={fim}
                        />
                        {liberada && <div className="pointer-events-none absolute bottom-10 left-6 right-6 border-b border-gray-300" />}
                        {!liberada && (
                            <button type="button" onClick={destravar} className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-medium text-muted-foreground">
                                <Lock className="h-6 w-6" />
                                Toque para assinar
                            </button>
                        )}
                    </div>
                    {liberada && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Botao type="button" onClick={concluir}><Check className="h-4 w-4" /> Concluir assinatura</Botao>
                            <Botao type="button" variante="secundario" onClick={limparTela}><Eraser className="h-4 w-4" /> Limpar</Botao>
                            <Botao type="button" variante="secundario" onClick={() => { limparTela(); setLiberada(false); }}>Cancelar</Botao>
                        </div>
                    )}
                </div>
            )}
        </Cartao>
    );
};

export default AssinaturaCliente;
