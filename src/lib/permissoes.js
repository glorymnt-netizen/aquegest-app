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
    bombas: { visualizar: true, criar: true, editar: true, excluir: true, custo: true, preco: true },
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
        valores: true, descontos: false, exportar: false, modo_tecnico_avancado: true,
    },
    catalogo: { visualizar: true, editar: false, importar: false, exportar: false },
    produtos: { visualizar: true, criar: false, editar: false, excluir: false, custo: false, preco: false },
    bombas: { visualizar: true, criar: false, editar: false, excluir: false, custo: false, preco: false },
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
    if (modulo === 'funcionarios') return false;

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
        titulo: 'Início (painel)',
        modulo: 'dashboard',
        acoes: [
            { chave: 'visualizar', rotulo: 'Ver a tela de início' },
            { chave: 'financeiro', rotulo: 'Ver totais em dinheiro (valor orçado, aprovado)' },
            { chave: 'graficos', rotulo: 'Ver gráficos e mapa' },
            { chave: 'atividades', rotulo: 'Ver as últimas OS da empresa' },
        ],
    },
    {
        titulo: 'Clientes',
        modulo: 'clientes',
        acoes: [
            { chave: 'visualizar', rotulo: 'Ver a lista de clientes' },
            { chave: 'criar', rotulo: 'Cadastrar clientes' },
            { chave: 'editar', rotulo: 'Editar clientes' },
            { chave: 'excluir', rotulo: 'Excluir clientes' },
            { chave: 'exportar', rotulo: 'Exportar e importar planilha de clientes' },
        ],
    },
    {
        titulo: 'Ordens de serviço (OS)',
        modulo: 'orcamentos',
        acoes: [
            { chave: 'visualizar', rotulo: 'Ver as OS' },
            { chave: 'criar', rotulo: 'Criar OS' },
            { chave: 'editar', rotulo: 'Editar OS já salvas' },
            { chave: 'excluir', rotulo: 'Excluir OS' },
            { chave: 'gerar_pdf', rotulo: 'Gerar PDF' },
            { chave: 'enviar', rotulo: 'Enviar ao cliente (WhatsApp / e-mail)' },
            { chave: 'status', rotulo: 'Mudar a situação (rascunho, enviado, recusado...)' },
            { chave: 'aprovar', rotulo: 'Marcar OS como aprovada' },
            { chave: 'valores', rotulo: 'Ver valores e preços' },
            { chave: 'descontos', rotulo: 'Dar desconto e mudar preço do item na OS' },
            { chave: 'exportar', rotulo: 'Exportar planilha de OS' },
            { chave: 'modo_tecnico_avancado', rotulo: 'Preencher dados técnicos do poço' },
        ],
    },
    {
        titulo: 'Produtos e serviços',
        modulo: 'produtos',
        acoes: [
            { chave: 'visualizar', rotulo: 'Ver produtos e serviços' },
            { chave: 'criar', rotulo: 'Cadastrar' },
            { chave: 'editar', rotulo: 'Editar' },
            { chave: 'excluir', rotulo: 'Excluir' },
            { chave: 'preco', rotulo: 'Alterar preços' },
        ],
    },
    {
        titulo: 'Bombas',
        modulo: 'bombas',
        acoes: [
            { chave: 'visualizar', rotulo: 'Ver bombas' },
            { chave: 'criar', rotulo: 'Cadastrar' },
            { chave: 'editar', rotulo: 'Editar' },
            { chave: 'excluir', rotulo: 'Excluir' },
            { chave: 'preco', rotulo: 'Alterar preços' },
        ],
    },
    {
        titulo: 'Planilhas de produtos e bombas',
        modulo: 'catalogo',
        acoes: [
            { chave: 'importar', rotulo: 'Importar planilha e catálogo básico' },
            { chave: 'exportar', rotulo: 'Exportar planilha' },
        ],
    },
    {
        titulo: 'Relatórios',
        modulo: 'relatorios',
        acoes: [
            { chave: 'visualizar', rotulo: 'Ver relatórios' },
            { chave: 'financeiro', rotulo: 'Ver valores em dinheiro nos relatórios' },
            { chave: 'exportar', rotulo: 'Exportar relatórios' },
        ],
    },
    {
        titulo: 'Configurações',
        modulo: 'configuracoes',
        acoes: [
            { chave: 'visualizar', rotulo: 'Abrir configurações' },
            { chave: 'empresa', rotulo: 'Editar dados da empresa' },
            { chave: 'logo', rotulo: 'Alterar logomarca e cores' },
            { chave: 'modelos', rotulo: 'Alterar modelo do PDF e textos (garantia, termos)' },
            { chave: 'precos', rotulo: 'Alterar regras de preço' },
        ],
    },
];
