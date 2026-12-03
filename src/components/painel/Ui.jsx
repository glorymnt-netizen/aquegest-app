import React from 'react';
import { AlertCircle, Inbox, ShieldOff, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const TituloPagina = ({ titulo, descricao, acoes }) => (
    <div className="no-print mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">{titulo}</h1>
            {descricao && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{descricao}</p>}
        </div>
        {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
);

export const Cartao = ({ children, className }) => (
    <section className={cn('rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(12,45,58,0.06)]', className)}>
        {children}
    </section>
);

export const Estatistica = ({ rotulo, valor, detalhe, icone: Icone, destaque }) => (
    <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</p>
            {Icone && (
                <span className={cn('grid h-9 w-9 place-items-center rounded-lg', destaque ? 'bg-accent/15 text-accent-foreground' : 'bg-primary/10 text-primary')}>
                    <Icone className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
            )}
        </div>
        <p className="font-num mt-3 text-2xl font-medium text-foreground">{valor}</p>
        {detalhe && <p className="mt-1 text-xs text-muted-foreground">{detalhe}</p>}
    </div>
);

export const Botao = ({ variante = 'primario', className, type = 'button', ...props }) => {
    const variantes = {
        primario: 'bg-primary text-primary-foreground hover:bg-primary/90',
        secundario: 'border border-border bg-card text-foreground hover:bg-muted',
        destaque: 'bg-accent text-accent-foreground hover:bg-accent/90',
        perigo: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        fantasma: 'text-foreground hover:bg-muted',
    };
    return (
        <button
            type={type}
            className={cn(
                'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 sm:min-h-[40px]',
                variantes[variante],
                className,
            )}
            {...props}
        />
    );
};

export const Campo = ({ rotulo, children, className, dica }) => (
    <label className={cn('flex flex-col gap-2', className)}>
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rotulo}</span>
        {children}
        {dica && <span className="text-xs text-muted-foreground">{dica}</span>}
    </label>
);

const baseCampo =
    'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25';

export const Entrada = ({ className, ...props }) => <input className={cn(baseCampo, className)} {...props} />;
export const AreaTexto = ({ className, ...props }) => <textarea className={cn(baseCampo, 'min-h-[90px]', className)} {...props} />;
export const Selecao = ({ className, children, ...props }) => (
    <select className={cn(baseCampo, className)} {...props}>
        {children}
    </select>
);

export const Etiqueta = ({ children, classe }) => (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium', classe || 'bg-muted text-muted-foreground')}>
        {children}
    </span>
);

export const Modal = ({ aberto, titulo, onFechar, children, largura = 'max-w-2xl' }) => {
    if (!aberto) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 py-8">
            <div className={cn('w-full rounded-xl border border-border bg-card shadow-xl', largura)}>
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                    <h2 className="font-display text-lg font-semibold">{titulo}</h2>
                    <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <div className="px-5 py-5">{children}</div>
            </div>
        </div>
    );
};

export const Esqueleto = ({ linhas = 5 }) => (
    <div className="space-y-3">
        {Array.from({ length: linhas }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-lg bg-muted" />
        ))}
    </div>
);

export const Vazio = ({ titulo, descricao, acao }) => (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Inbox className="h-6 w-6" strokeWidth={1.5} />
        </span>
        <div>
            <p className="font-display font-semibold">{titulo}</p>
            {descricao && <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>}
        </div>
        {acao}
    </div>
);

export const Erro = ({ mensagem }) =>
    mensagem ? (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{mensagem}</span>
        </div>
    ) : null;

export const Tabela = ({ cabecalho, children }) => (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[680px] text-sm">
            <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                    {cabecalho.map((c) => (
                        <th key={c} className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {c}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="divide-y divide-border">{children}</tbody>
        </table>
    </div>
);


export const SemPermissao = ({ mensagem = 'Você não possui permissão para acessar esta área.' }) => (
    <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-20 text-center">
        <ShieldOff className="h-12 w-12 text-muted-foreground/40" />
        <p className="mt-4 font-display text-base font-semibold text-foreground">{mensagem}</p>
        <p className="mt-1 text-sm text-muted-foreground">Entre em contato com o administrador da empresa para solicitar acesso.</p>
    </div>
);
