// Os dois tipos de OS da empresa: OSP (perfuração) e OSA (assistência).
export const TIPOS_OS = {
    perfuracao: {
        sigla: 'OSP',
        rotulo: 'OS de Perfuração',
        descricao: 'Poço novo: cliente, local, profundidade, itens e serviços com preço calculado sozinho, dados técnicos do poço e fotos.',
    },
    assistencia: {
        sigla: 'OSA',
        rotulo: 'OS de Assistência',
        descricao: 'Atendimento em poço que já existe: problema relatado, serviço feito, peças e serviços cobrados, fotos.',
    },
};

export const SITUACOES_ATENDIMENTO = ['Resolvido', 'Pendente', 'Precisa de retorno'];

export const tipoDaOS = (o) => (o?.tipo_os === 'assistencia' ? 'assistencia' : 'perfuracao');
export const nomeDocOS = (o) => TIPOS_OS[tipoDaOS(o)].rotulo;
