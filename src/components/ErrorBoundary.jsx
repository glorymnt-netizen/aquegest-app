import React from 'react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { erro: null, info: null };
    }

    static getDerivedStateFromError(erro) {
        return { erro };
    }

    componentDidCatch(erro, info) {
        // Log completo no console: mensagem, stack e componente onde ocorreu
        console.error('[AquaGest] Erro de renderização:', erro?.message);
        console.error('[AquaGest] Stack:', erro?.stack);
        console.error('[AquaGest] Component stack:', info?.componentStack);
        this.setState({ info });
    }

    render() {
        const { erro, info } = this.state;
        if (!erro) return this.props.children;

        return (
            <div className="mx-auto max-w-3xl px-6 py-16">
                <h1 className="font-display text-2xl font-semibold text-destructive">Ocorreu um erro nesta tela</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    A aplicação continua ativa. Detalhes técnicos abaixo (também registrados no console do navegador).
                </p>
                <pre className="mt-5 max-h-64 overflow-auto rounded-lg border border-border bg-muted p-4 text-xs">
                    {erro?.message}
                    {'\n'}
                    {(info?.componentStack || erro?.stack || '').slice(0, 2000)}
                </pre>
                <div className="mt-5 flex gap-3">
                    <button
                        type="button"
                        onClick={() => this.setState({ erro: null, info: null })}
                        className="min-h-[44px] rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
                    >
                        Tentar novamente
                    </button>
                    <button
                        type="button"
                        onClick={() => { window.location.hash = '#/painel'; window.location.reload(); }}
                        className="min-h-[44px] rounded-lg border border-border px-4 text-sm font-medium"
                    >
                        Voltar ao painel
                    </button>
                </div>
            </div>
        );
    }
}

export default ErrorBoundary;
