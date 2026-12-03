import React from 'react';
import { AreaTexto, Campo, Entrada, Selecao } from '@/components/painel/Ui';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Definição única dos campos técnicos — usada no formulário e no PDF Técnico Profissional.
 * tipo: texto | numero | select | bool
 */
export const CAMPOS_TECNICOS = [
    { chave: 'tipo_poco_tec', rotulo: 'Tipo do poço', tipo: 'select', opcoes: ['Tubular', 'Cacimba', 'Poço Amazonas', 'Poço Artesiano', 'Outro'] },
    { chave: 'finalidade', rotulo: 'Finalidade', tipo: 'select', opcoes: ['Abastecimento', 'Irrigação', 'Industrial', 'Consumo Humano', 'Outro'] },
    { chave: 'tipo_solo_tec', rotulo: 'Tipo de solo', tipo: 'select', opcoes: ['Areia', 'Argila', 'Silte', 'Rocha', 'Misto', 'Outro'] },
    { chave: 'formacao_geologica', rotulo: 'Formação geológica', tipo: 'texto' },
    { chave: 'profundidade_atual', rotulo: 'Profundidade atual (m)', tipo: 'numero' },
    { chave: 'profundidade_prevista', rotulo: 'Profundidade prevista (m)', tipo: 'numero' },
    { chave: 'diametro_perfuracao', rotulo: 'Diâmetro da perfuração', tipo: 'texto' },
    { chave: 'diametro_revestimento', rotulo: 'Diâmetro do revestimento', tipo: 'texto' },
    { chave: 'tipo_revestimento', rotulo: 'Tipo de revestimento', tipo: 'select', opcoes: ['PVC', 'Ferro', 'Aço', 'Inox', 'Outro'] },
    { chave: 'tipo_pre_filtro', rotulo: 'Tipo de pré-filtro', tipo: 'select', opcoes: ['Areia', 'Cascalho', 'Tela', 'Outro'] },
    { chave: 'metodo_cimentacao', rotulo: 'Método de cimentação', tipo: 'select', opcoes: ['Cimento Portland', 'Bentonita', 'Outro'] },
    { chave: 'desenvolvimento', rotulo: 'Desenvolvimento do poço', tipo: 'bool' },
    { chave: 'teste_vazao', rotulo: 'Teste de vazão', tipo: 'bool' },
    { chave: 'nivel_estatico', rotulo: 'Nível estático (m)', tipo: 'numero' },
    { chave: 'nivel_dinamico', rotulo: 'Nível dinâmico (m)', tipo: 'numero' },
    { chave: 'vazao_prevista', rotulo: 'Vazão prevista (m³/h)', tipo: 'numero' },
    { chave: 'vazao_medida', rotulo: 'Vazão medida (m³/h)', tipo: 'numero' },
    { chave: 'distancia_tec', rotulo: 'Distância até a obra (km)', tipo: 'numero' },
    { chave: 'condicoes_acesso', rotulo: 'Condições de acesso', tipo: 'texto' },
    { chave: 'energia_disponivel', rotulo: 'Energia disponível no local', tipo: 'bool' },
    { chave: 'voltagem', rotulo: 'Voltagem', tipo: 'select', opcoes: ['110V', '220V', '380V', 'Outro'] },
    { chave: 'fases', rotulo: 'Número de fases', tipo: 'select', opcoes: ['Monofásica', 'Bifásica', 'Trifásica'] },
    { chave: 'observacoes_tecnicas', rotulo: 'Observações técnicas', tipo: 'area' },
];

/** Retorna apenas os campos preenchidos, prontos para exibição no PDF. */
export function camposTecnicosPreenchidos(tecnico) {
    if (!tecnico || typeof tecnico !== 'object') return [];
    return CAMPOS_TECNICOS.map((c) => {
        const v = tecnico[c.chave];
        if (c.tipo === 'bool') return v ? { rotulo: c.rotulo, valor: 'Sim' } : null;
        if (v === undefined || v === null || String(v).trim() === '') return null;
        if (c.tipo === 'numero' && Number(v) === 0) return null;
        return { rotulo: c.rotulo, valor: String(v) };
    }).filter(Boolean);
}

const CamposTecnicos = ({ valores = {}, onChange }) => {
    const set = (chave, valor) => onChange({ ...valores, [chave]: valor });
    const { empresa } = useAuth();
    const desativadas = (chave) => (Array.isArray(empresa?.opcoes_desativadas?.[`tec.${chave}`]) ? empresa.opcoes_desativadas[`tec.${chave}`] : []);

    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS_TECNICOS.map((c) => {
                if (c.tipo === 'bool') {
                    return (
                        <label key={c.chave} className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm">
                            <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-input"
                                checked={!!valores[c.chave]}
                                onChange={(e) => set(c.chave, e.target.checked)}
                            />
                            {c.rotulo}
                        </label>
                    );
                }
                if (c.tipo === 'area') {
                    return (
                        <Campo key={c.chave} rotulo={c.rotulo} className="sm:col-span-2 lg:col-span-3">
                            <AreaTexto value={valores[c.chave] || ''} onChange={(e) => set(c.chave, e.target.value)} />
                        </Campo>
                    );
                }
                if (c.tipo === 'select') {
                    return (
                        <Campo key={c.chave} rotulo={c.rotulo}>
                            <Selecao value={valores[c.chave] || ''} onChange={(e) => set(c.chave, e.target.value)}>
                                <option value="">Não informado</option>
                                {c.opcoes.filter((o) => !desativadas(c.chave).includes(o) || o === valores[c.chave]).map((o) => <option key={o} value={o}>{o}</option>)}
                            </Selecao>
                        </Campo>
                    );
                }
                return (
                    <Campo key={c.chave} rotulo={c.rotulo}>
                        <Entrada
                            type={c.tipo === 'numero' ? 'number' : 'text'}
                            step={c.tipo === 'numero' ? '0.01' : undefined}
                            min={c.tipo === 'numero' ? '0' : undefined}
                            value={valores[c.chave] ?? ''}
                            onChange={(e) => set(c.chave, e.target.value)}
                        />
                    </Campo>
                );
            })}
        </div>
    );
};

export default CamposTecnicos;
