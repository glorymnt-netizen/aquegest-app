import pb from '@/lib/pocketbaseClient';


// Catálogo padrão copiado para a empresa na primeira configuração
// (catálogo básico de produtos e serviços).
export const CATALOGO_PADRAO = (() => {
    const seed = [];
    [
        ['Anauger', 'SP-5', 2500, '5CV · 220V · 10 m³/h · AMT 50m · 3" · garantia 24 meses'],
        ['Anauger', 'SP-10', 4500, '10CV · 220V · 20 m³/h · AMT 60m · 4" · garantia 24 meses'],
        ['Ebara', 'EJT-150', 1200, '1,5CV · 110V · 5 m³/h · AMT 40m · 2" · garantia 12 meses'],
        ['Grundfos', 'SQ3-35', 3200, '3,5CV · 220V · 8 m³/h · AMT 45m · 3" · garantia 24 meses'],
    ].forEach(([marca, modelo, valor, esp]) =>
        seed.push({ tipo: 'bomba', nome: `Bomba ${marca} ${modelo}`, categoria: 'Bombas', unidade: 'un', preco: valor, descricao: esp }),
    );
    [
        ['Perfuração', 'm', 320],
        ['Limpeza de poço', 'h', 180],
        ['Reabertura de poço', 'un', 2400],
        ['Desenvolvimento do poço', 'un', 1600],
        ['Teste de vazão', 'un', 950],
        ['Instalação de bomba', 'un', 1450],
        ['Troca de bomba', 'un', 1200],
        ['Manutenção', 'h', 160],
        ['Aprofundamento', 'm', 360],
    ].forEach(([nome, unidade, valor]) => seed.push({ tipo: 'servico', nome, categoria: 'Mão de Obra', unidade, preco: valor }));
    [
        ['Tubulação PVC 3"', 'Tubulações', 'm', 74],
        ['Tubulação PVC 4"', 'Tubulações', 'm', 92],
        ['Tubulação Ferro 3"', 'Tubulações', 'm', 148],
        ['Revestimento PVC', 'Tubulações', 'm', 96],
        ['Pré-filtro Areia', 'Materiais Hidráulicos', 'un', 78],
        ['Pré-filtro Cascalho', 'Materiais Hidráulicos', 'un', 84],
        ['Cimento Portland', 'Materiais Hidráulicos', 'sc', 46],
        ['Bentonita', 'Materiais Hidráulicos', 'kg', 12],
        ['Cabo Elétrico 4mm²', 'Materiais Elétricos', 'm', 34],
        ['Painel Elétrico', 'Materiais Elétricos', 'un', 890],
        ['Válvula de Retenção', 'Materiais Hidráulicos', 'un', 120],
        ['Registro de Gaveta', 'Materiais Hidráulicos', 'un', 98],
        ['Joelhos e Curvas', 'Materiais Hidráulicos', 'un', 22],
        ['Luvas e Adaptadores', 'Materiais Hidráulicos', 'un', 18],
    ].forEach(([nome, categoria, unidade, valor]) => seed.push({ tipo: 'produto', nome, categoria, unidade, preco: valor }));
    return seed;
})();

export async function configurarDoZero({ nomeEmpresa, nomeUsuario, email, senha, catalogo = true }) {
    const empresa = await pb.collection('empresas').create({
        nome: nomeEmpresa.trim(),
        cor_primaria: '#0E7490',
        cor_secundaria: '#F59E0B',
        modelo_pdf: 'moderno',
        plano: 'profissional',
        status: 'ativa',
    });

    await pb.collection('regras_preco').create({
        empresa: empresa.id,
        valor_metro: 0,
        valor_fixo: 0,
        valor_km: 0,
        materiais: 0,
        mao_obra: 0,
        desconto_padrao: 0,
        imposto_padrao: 0,
        margem: 0,
        faixas: [],
    });

    if (catalogo) {
        for (const item of CATALOGO_PADRAO) {
            // eslint-disable-next-line no-await-in-loop
            await pb.collection('itens').create({ ...item, empresa: empresa.id, codigo: '', ativo: true });
        }
    }

    await pb.collection('users').create({
        email,
        password: senha,
        passwordConfirm: senha,
        nome: nomeUsuario.trim(),
        papel: 'admin',
        cargo: 'Administrador',
        ativo: true,
        empresa: empresa.id,
    });

    return pb.collection('users').authWithPassword(email, senha);
}

// ------------------------------------------------------------------
// Importação dos dados do site online (feita uma única vez, com internet)
