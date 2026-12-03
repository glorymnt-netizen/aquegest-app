// Listas de opções que aparecem para escolher na OS. Cada opção pode ser desativada em
// Configurações › Listas de opções: desativada, ela não aparece para escolher em OS nova,
// mas uma OS antiga que já usa essa opção continua mostrando o valor normalmente.
import { CAMPOS_TECNICOS } from '@/components/painel/CamposTecnicos';
import { SITUACOES_ATENDIMENTO } from '@/lib/tiposOS';

export const TIPOS_POCO = ['Poço artesiano', 'Poço semiartesiano', 'Poço tubular profundo', 'Manutenção de poço existente'];
export const TIPOS_SOLO = ['Arenoso', 'Argiloso', 'Rochoso', 'Basalto', 'Misto'];

export const LISTAS_OPCOES = [
    { chave: 'tipo_poco', rotulo: 'Tipo de poço', onde: 'Dados da OS', opcoes: TIPOS_POCO },
    { chave: 'tipo_solo', rotulo: 'Tipo de solo', onde: 'Dados da OS (OSP)', opcoes: TIPOS_SOLO },
    ...CAMPOS_TECNICOS.filter((c) => c.tipo === 'select').map((c) => ({ chave: `tec.${c.chave}`, rotulo: c.rotulo, onde: 'Dados do poço (OSP)', opcoes: c.opcoes })),
    { chave: 'situacao_atendimento', rotulo: 'Situação ao final do atendimento', onde: 'Atendimento (OSA)', opcoes: SITUACOES_ATENDIMENTO },
];

export const desativadasDe = (empresa, chave) => {
    const d = empresa?.opcoes_desativadas;
    return d && typeof d === 'object' && Array.isArray(d[chave]) ? d[chave] : [];
};

// Opções para mostrar: as ativas e, se a OS já usa uma desativada, também ela.
export const opcoesAtivas = (empresa, chave, opcoes, atual) => {
    const off = desativadasDe(empresa, chave);
    return opcoes.filter((o) => !off.includes(o) || o === atual);
};

export const primeiraAtiva = (empresa, chave, opcoes) => opcoes.find((o) => !desativadasDe(empresa, chave).includes(o)) || '';
