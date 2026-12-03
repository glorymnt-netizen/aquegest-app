/**
 * Sistema de permissões do AquaGest
 * Estrutura: { modulo: { acao: true/false } }
 */

export const PERMISSOES_COMPLETAS = {
    dashboard: { visualizar: true, financeiro: true, graficos: true, atividades: true },
    clientes: { visualizar: true, criar: true, editar: true, excluir: true, exportar: true },
    orcamentos: {
        visualizar: true, criar: true, editar: true, excluir: true,
        gerar_pdf: true, enviar: true, aprovar: true, status: true,
        valores: true, descontos: true, exportar: true, modo_tecnico_avancado: true,
    },
    catalogo: { visualizar: true, editar: true, importar: true, exportar: true },
    produtos: { visualizar: true, criar: true, editar: true, excluir: true, custo: true, preco: true },
    bombas: { visualizar: true, criar: true, editar: true, excluir: true, custo: true },
    funcionarios: { visualizar: true, criar: true, editar: true, excluir: true, permissoes: true },
    relatorios: { visualizar: true, exportar: true, financeiro: true },
    configuracoes: { visualizar: true, empresa: true, logo: true, precos: true, modelos: true },
};

export const PERMISSOES_FUNCIONARIO_PADRAO = {
    dashboard: { visualizar: true, financeiro: false, graficos: true, atividades: true },
    clientes: { visualizar: true, criar: true, editar: true, excluir: false, exportar: false },
    orcamentos: {
        visualizar: true, criar: true, editar: true, excluir: false,
        gerar_pdf: true, enviar: true, aprovar: false, status: true,
        valores: true, descontos: false, exportar: false, modo_tecnico_avancado: false,
    },
    catalogo: { visualizar: true, editar: false, importar: false, exportar: false },
    produtos: { visualizar: true, criar: false, editar: false, excluir: false, custo: false, preco: false },
    bombas: { visualizar: true, criar: false, editar: false, excluir: false, custo: false },
    funcionarios: { visualizar: false, criar: false, editar: false, excluir: false, permissoes: false },
    relatorios: { visualizar: false, exportar: false, financeiro: false },
    configuracoes: { visualizar: false, empresa: false, logo: false, precos: false, modelos: false },
};

/**
 * Verifica se o usuário possui determinada permissão.
 * Sintaxe: 'modulo.acao' ou apenas 'modulo'
 * Admin e superadmin sempre têm acesso total.
 * Gerente tem quase tudo, exceto configurações sensíveis.
 */
export function temPermissao(user, chave) {
    if (!user) return false;
    const papel = user.papel;
    if (papel === 'superadmin' || papel === 'admin') return true;

    const partes = chave.split('.');
    const modulo = partes[0];
    const acao = partes[1];

    // Gerente tem acesso completo exceto permissoes de outros funcionários e dados financeiros das regras
    if (papel === 'gerente') {
        const bloqueadosGerente = ['funcionarios.excluir', 'funcionarios.permissoes', 'configuracoes.precos'];
        if (bloqueadosGerente.includes(chave)) return false;
        return true;
    }

    // Perfil de funcionário (ou perfil vazio) sem permissões salvas usa o padrão de funcionário
    const perm = user.permissoes && typeof user.permissoes === 'object' && Object.keys(user.permissoes).length
        ? user.permissoes
        : PERMISSOES_FUNCIONARIO_PADRAO;

    const mod = perm[modulo];
    if (mod === undefined || mod === null) return false;

    // Compatibilidade com formato legado (flat boolean)
    if (typeof mod === 'boolean') return mod;

    if (!acao) return true; // modulo existe, ação não especificada → permite visualizar

    return !!mod[acao];
}

/**
 * Normaliza número de WhatsApp para formato internacional.
 * Entrada: qualquer formato brasileiro
 * Saída: 55DDDNUMERO (ex: 5517999999999)
 */
export function formatarWhatsapp(numero) {
    if (!numero) return '';
    // Remove tudo que não for dígito
    let n = numero.replace(/\D/g, '');
    // Se já começa com 55 e tem 12+ dígitos, está ok
    if (n.startsWith('55') && n.length >= 12) return n;
    // Se começa com 0, remove
    if (n.startsWith('0')) n = n.slice(1);
    // 11 dígitos: DDD (2) + número (9)
    if (n.length === 11) return `55${n}`;
    // 10 dígitos: DDD (2) + número (8) — fixo
    if (n.length === 10) return `55${n}`;
    // Já tem código do país mas sem o 55
    if (n.length >= 12) return n;
    return n;
}

export const GRUPOS_PERMISSAO = [
    {
        titulo: 'Painel',
        modulo: 'dashboard',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar painel' },
            { chave: 'financeiro', rotulo: 'Ver indicadores financeiros' },
            { chave: 'graficos', rotulo: 'Ver gráficos' },
            { chave: 'atividades', rotulo: 'Ver atividades da empresa' },
        ],
    },
    {
        titulo: 'Clientes',
        modulo: 'clientes',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar clientes' },
            { chave: 'criar', rotulo: 'Criar clientes' },
            { chave: 'editar', rotulo: 'Editar clientes' },
            { chave: 'excluir', rotulo: 'Excluir clientes' },
            { chave: 'exportar', rotulo: 'Exportar clientes' },
        ],
    },
    {
        titulo: 'Orçamentos',
        modulo: 'orcamentos',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar orçamentos' },
            { chave: 'criar', rotulo: 'Criar orçamentos' },
            { chave: 'editar', rotulo: 'Editar orçamentos' },
            { chave: 'excluir', rotulo: 'Excluir orçamentos' },
            { chave: 'gerar_pdf', rotulo: 'Gerar PDF' },
            { chave: 'enviar', rotulo: 'Enviar orçamento' },
            { chave: 'aprovar', rotulo: 'Aprovar orçamento' },
            { chave: 'status', rotulo: 'Alterar status' },
            { chave: 'valores', rotulo: 'Visualizar valores' },
            { chave: 'descontos', rotulo: 'Aplicar descontos' },
            { chave: 'exportar', rotulo: 'Exportar orçamentos' },
            { chave: 'modo_tecnico_avancado', rotulo: 'Usar modo técnico avançado' },
        ],
    },
    {
        titulo: 'Catálogo',
        modulo: 'catalogo',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar catálogo' },
            { chave: 'editar', rotulo: 'Editar catálogo' },
            { chave: 'importar', rotulo: 'Importar catálogo' },
            { chave: 'exportar', rotulo: 'Exportar catálogo' },
        ],
    },
    {
        titulo: 'Produtos e Serviços',
        modulo: 'produtos',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar produtos' },
            { chave: 'criar', rotulo: 'Criar produtos' },
            { chave: 'editar', rotulo: 'Editar produtos' },
            { chave: 'excluir', rotulo: 'Excluir produtos' },
            { chave: 'custo', rotulo: 'Ver preço de custo' },
            { chave: 'preco', rotulo: 'Alterar preços' },
        ],
    },
    {
        titulo: 'Bombas',
        modulo: 'bombas',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar bombas' },
            { chave: 'criar', rotulo: 'Criar bombas' },
            { chave: 'editar', rotulo: 'Editar bombas' },
            { chave: 'excluir', rotulo: 'Excluir bombas' },
            { chave: 'custo', rotulo: 'Ver preço de custo' },
        ],
    },
    {
        titulo: 'Funcionários',
        modulo: 'funcionarios',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar funcionários' },
            { chave: 'criar', rotulo: 'Criar funcionários' },
            { chave: 'editar', rotulo: 'Editar funcionários' },
            { chave: 'excluir', rotulo: 'Excluir funcionários' },
            { chave: 'permissoes', rotulo: 'Alterar permissões' },
        ],
    },
    {
        titulo: 'Relatórios',
        modulo: 'relatorios',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar relatórios' },
            { chave: 'exportar', rotulo: 'Exportar relatórios' },
            { chave: 'financeiro', rotulo: 'Ver dados financeiros' },
        ],
    },
    {
        titulo: 'Configurações',
        modulo: 'configuracoes',
        acoes: [
            { chave: 'visualizar', rotulo: 'Visualizar configurações' },
            { chave: 'empresa', rotulo: 'Editar dados da empresa' },
            { chave: 'logo', rotulo: 'Alterar logomarca' },
            { chave: 'precos', rotulo: 'Alterar regras de preços' },
            { chave: 'modelos', rotulo: 'Alterar modelos de PDF' },
        ],
    },
];
