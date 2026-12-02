// Os dois tipos de OS do sistema (os mesmos dois modos que já existiam no formulário do site).
export const TIPOS_OS = {
    orcamento: {
        rotulo: 'OS de orçamento',
        curto: 'Orçamento',
        descricao: 'Cliente, local, itens, bombas e serviços com cálculo automático de preço. Para enviar o valor ao cliente.',
        modelo: null,
    },
    tecnica: {
        rotulo: 'OS técnica do poço',
        curto: 'Técnica',
        descricao: 'Tudo da OS de orçamento + dados técnicos (perfuração, revestimento, níveis, vazão, energia) e PDF Técnico Profissional.',
        modelo: 'tecnico_profissional',
    },
};

export const tipoDaOS = (o) => (o?.tipo_os === 'tecnica' || (!o?.tipo_os && o?.tecnico && Object.keys(o.tecnico).length) ? 'tecnica' : 'orcamento');
