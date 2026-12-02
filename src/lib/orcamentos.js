import pb from '@/lib/pocketbaseClient';

export const moeda = (v) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0));

export const numero = (v, d = 0) =>
    new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(v || 0));

export const dataBR = (v) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—');

export const dataHoraBR = (v) =>
    v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

export const STATUS = {
    rascunho: { label: 'Rascunho', classe: 'bg-muted text-muted-foreground' },
    enviado: { label: 'Enviado', classe: 'bg-sky-100 text-sky-800' },
    aprovado: { label: 'Aprovado', classe: 'bg-emerald-100 text-emerald-800' },
    recusado: { label: 'Recusado', classe: 'bg-rose-100 text-rose-800' },
    alteracao: { label: 'Alteração solicitada', classe: 'bg-amber-100 text-amber-900' },
};

export const PLANOS = {
    gratuito: { label: 'Gratuito', valor: 0 },
    essencial: { label: 'Essencial', valor: 149 },
    profissional: { label: 'Profissional', valor: 349 },
    enterprise: { label: 'Enterprise', valor: 899 },
};

export const gerarToken = () =>
    Array.from({ length: 32 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');

export async function proximoNumero(empresaId) {
    const ano = new Date().getFullYear();
    try {
        const lista = await pb.collection('orcamentos').getList(1, 1, {
            filter: `empresa = "${empresaId}"`,
            sort: '-created',
        });
        const seq = (lista.totalItems || 0) + 1;
        return `${ano}-${String(seq).padStart(4, '0')}`;
    } catch (_) {
        return `${ano}-0001`;
    }
}

export function valorPorFaixa(regras, profundidade) {
    const faixas = Array.isArray(regras?.faixas) ? regras.faixas : [];
    const p = Number(profundidade || 0);
    const faixa = faixas.find((f) => p >= Number(f.de || 0) && p <= Number(f.ate || 0));
    return Number(faixa?.valor ?? regras?.valor_metro ?? 0);
}

export function calcularOrcamento({ linhas = [], regras = null, profundidade = 0, distancia = 0, descontoPct = 0, impostoPct = 0, usarRegras = true }) {
    const itens = linhas.map((l) => ({
        ...l,
        total: Number(l.quantidade || 0) * Number(l.preco_unitario || 0),
    }));
    let subtotal = itens.reduce((s, l) => s + l.total, 0);

    const detalhes = [];
    if (usarRegras && regras) {
        const vm = valorPorFaixa(regras, profundidade);
        const perfuracao = vm * Number(profundidade || 0);
        if (perfuracao > 0) detalhes.push({ rotulo: `Perfuração ${numero(profundidade)} m x ${moeda(vm)}`, valor: perfuracao });
        const fixo = Number(regras.valor_fixo || 0);
        if (fixo > 0) detalhes.push({ rotulo: 'Mobilização / valor fixo', valor: fixo });
        const desloc = Number(regras.valor_km || 0) * Number(distancia || 0);
        if (desloc > 0) detalhes.push({ rotulo: `Deslocamento ${numero(distancia)} km`, valor: desloc });
        const materiais = Number(regras.materiais || 0);
        if (materiais > 0) detalhes.push({ rotulo: 'Materiais adicionais', valor: materiais });
        const mao = Number(regras.mao_obra || 0);
        if (mao > 0) detalhes.push({ rotulo: 'Mão de obra', valor: mao });
        const base = detalhes.reduce((s, d) => s + d.valor, 0);
        const margem = (Number(regras.margem || 0) / 100) * base;
        if (margem > 0) detalhes.push({ rotulo: `Margem operacional (${numero(regras.margem)}%)`, valor: margem });
        subtotal += detalhes.reduce((s, d) => s + d.valor, 0);
    }

    const desconto = (Number(descontoPct || 0) / 100) * subtotal;
    const baseImposto = subtotal - desconto;
    const imposto = (Number(impostoPct || 0) / 100) * baseImposto;
    const total = baseImposto + imposto;

    return { itens, detalhes, subtotal, desconto, imposto, total };
}

export async function registrarLog(empresaId, acao, detalhe = '') {
    try {
        await pb.collection('logs').create({
            empresa: empresaId || null,
            usuario: pb.authStore.record?.email || 'sistema',
            acao,
            detalhe,
        });
    } catch (_) {
        /* log é best-effort */
    }
}

export { formatarWhatsapp } from '@/lib/permissoes';

export async function notificar(empresaId, tipo, titulo, mensagem) {
    try {
        await pb.collection('notificacoes').create({ empresa: empresaId || null, tipo, titulo, mensagem, lida: false });
    } catch (_) {
        /* best-effort */
    }
}

export function paraCSV(colunas, linhas) {
    const cab = colunas.map((c) => `"${c.titulo}"`).join(';');
    const corpo = linhas
        .map((l) => colunas.map((c) => `"${String(c.valor(l) ?? '').replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    return `${cab}\n${corpo}`;
}

export function baixarArquivo(nome, conteudo, tipo = 'text/csv;charset=utf-8;') {
    const blob = new Blob(["\uFEFF" + conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    a.click();
    URL.revokeObjectURL(url);
}

// Lê um arquivo CSV (separado por ; ou ,) e devolve objetos com cabeçalhos normalizados
// (minúsculos, sem acentos, espaços e barras viram "_").
export function lerCSV(texto) {
    const limpo = String(texto || '').replace(/^﻿/, '');
    const primeira = limpo.split(/\r?\n/, 1)[0] || '';
    const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';
    const linhas = [];
    let linha = [];
    let celula = '';
    let aspas = false;
    for (let i = 0; i < limpo.length; i += 1) {
        const c = limpo[i];
        if (aspas) {
            if (c === '"' && limpo[i + 1] === '"') { celula += '"'; i += 1; }
            else if (c === '"') aspas = false;
            else celula += c;
        } else if (c === '"') aspas = true;
        else if (c === sep) { linha.push(celula); celula = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && limpo[i + 1] === '\n') i += 1;
            linha.push(celula);
            linhas.push(linha);
            linha = [];
            celula = '';
        } else celula += c;
    }
    if (celula || linha.length) { linha.push(celula); linhas.push(linha); }
    const uteis = linhas.filter((l) => l.some((c) => String(c).trim()));
    if (uteis.length < 2) return [];
    const chave = (h) =>
        String(h).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const cab = uteis[0].map(chave);
    return uteis.slice(1).map((l) => {
        const o = {};
        cab.forEach((c, i) => { o[c] = String(l[i] ?? '').trim(); });
        return o;
    });
}

export const numeroCSV = (v) => {
    const s = String(v ?? '').replace(/[R$\s]/g, '');
    if (!s) return 0;
    const n = s.includes(',') ? Number(s.replace(/\./g, '').replace(',', '.')) : Number(s);
    return Number.isFinite(n) ? n : 0;
};
