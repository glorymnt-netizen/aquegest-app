import React, { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Check, Plus, Trash2, Upload } from 'lucide-react';

// Reduz a imagem da logomarca (até 500px) e guarda como dados dentro do app.
const logoParaDados = (arquivo) => new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
        const escala = Math.min(1, 500 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL(arquivo.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9));
    };
    img.onerror = reject;
    img.src = url;
});
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import { SemPermissao } from '@/components/painel/Ui';
import AppShell from '@/components/AppShell';
import { AreaTexto, Botao, Campo, Cartao, Entrada, Erro, Esqueleto, Selecao, TituloPagina } from '@/components/painel/Ui';
import { registrarLog } from '@/lib/orcamentos';
import { LISTAS_OPCOES, desativadasDe } from '@/lib/listasOpcoes';

const ABAS = [
    { chave: 'dados', rotulo: 'Dados da empresa', perm: ['configuracoes.empresa'] },
    { chave: 'visual', rotulo: 'Logo e PDF', perm: ['configuracoes.logo', 'configuracoes.modelos'] },
    { chave: 'listas', rotulo: 'Listas de opções', perm: ['configuracoes.empresa'] },
    { chave: 'precos', rotulo: 'Regras de preço', perm: ['configuracoes.precos'] },
];

const ConfiguracoesPage = () => {
    const { empresa, user, recarregarEmpresa, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const podeVisualizar = temPermissao('configuracoes.visualizar');
    const abas = ABAS.filter((a) => a.perm.some((k) => temPermissao(k)));
    const [abaEscolhida, setAba] = useState('');
    const aba = abas.some((a) => a.chave === abaEscolhida) ? abaEscolhida : abas[0]?.chave || '';
    const podeLogo = temPermissao('configuracoes.logo');
    const podeModelos = temPermissao('configuracoes.modelos');
    const [form, setForm] = useState(null);
    const [regras, setRegras] = useState(null);
    const [erro, setErro] = useState('');
    const [salvo, setSalvo] = useState(false);
    const [salvando, setSalvando] = useState(false);

    const carregar = useCallback(async () => {
        if (!empresaId) return;
        setForm({ ...empresa });
        try {
            const r = await pb.collection('regras_preco').getFirstListItem(`empresa = "${empresaId}"`);
            setRegras({ ...r, faixas: Array.isArray(r.faixas) ? r.faixas : [] });
        } catch (_) {
            setRegras({ empresa: empresaId, valor_metro: 0, valor_fixo: 0, valor_km: 0, materiais: 0, mao_obra: 0, desconto_padrao: 0, imposto_padrao: 0, margem: 0, faixas: [] });
        }
    }, [empresa]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const campo = (chave) => ({
        value: form?.[chave] ?? '',
        onChange: (e) => setForm((f) => ({ ...f, [chave]: e.target.value })),
    });

    const campoRegra = (chave) => ({
        value: regras?.[chave] ?? '',
        onChange: (e) => setRegras((r) => ({ ...r, [chave]: e.target.value })),
    });

    const salvarEmpresa = async (e) => {
        e.preventDefault();
        setSalvando(true);
        setErro('');
        setSalvo(false);
        try {
            const campos = ['nome','cnpj','responsavel','email','telefone','whatsapp','site','endereco','cidade','estado','redes_sociais','dados_bancarios','pix','cor_primaria','cor_secundaria','logo_url','rodape_pdf','garantias','termos','modelo_pdf'];
            const dados = {};
            campos.forEach((c) => { dados[c] = form[c] ?? ''; });
            await pb.collection('empresas').update(empresaId, dados);
            await registrarLog(empresaId, 'configuracoes_atualizadas', 'Dados da empresa alterados');
            await recarregarEmpresa();
            setSalvo(true);
        } catch (_) {
            setErro('Não foi possível salvar as configurações. Verifique suas permissões.');
        } finally {
            setSalvando(false);
        }
    };

    const alternarOpcao = async (chave, opcao, todas) => {
        const atual = { ...(form.opcoes_desativadas || {}) };
        const off = new Set(desativadasDe(form, chave));
        if (off.has(opcao)) off.delete(opcao);
        else {
            if (todas.filter((o) => !off.has(o)).length <= 1) { setErro('Deixe pelo menos uma opção ativa em cada lista.'); return; }
            off.add(opcao);
        }
        atual[chave] = [...off];
        setErro('');
        setForm((f) => ({ ...f, opcoes_desativadas: atual }));
        try {
            await pb.collection('empresas').update(empresaId, { opcoes_desativadas: atual });
            await recarregarEmpresa();
        } catch (_) {
            setErro('Não foi possível salvar a alteração.');
        }
    };

    const salvarRegras = async (e) => {
        e.preventDefault();
        setSalvando(true);
        setErro('');
        setSalvo(false);
        try {
            const dados = {
                empresa: empresaId,
                valor_metro: Number(regras.valor_metro || 0),
                valor_fixo: Number(regras.valor_fixo || 0),
                valor_km: Number(regras.valor_km || 0),
                materiais: Number(regras.materiais || 0),
                mao_obra: Number(regras.mao_obra || 0),
                desconto_padrao: Number(regras.desconto_padrao || 0),
                imposto_padrao: Number(regras.imposto_padrao || 0),
                margem: Number(regras.margem || 0),
                faixas: (regras.faixas || []).map((f) => ({ de: Number(f.de || 0), ate: Number(f.ate || 0), valor: Number(f.valor || 0) })),
            };
            if (regras.id) await pb.collection('regras_preco').update(regras.id, dados);
            else {
                const criado = await pb.collection('regras_preco').create(dados);
                setRegras({ ...criado, faixas: criado.faixas || [] });
            }
            await registrarLog(empresaId, 'regras_preco_atualizadas', 'Regras de preço alteradas');
            setSalvo(true);
        } catch (_) {
            setErro('Não foi possível salvar as regras de preço.');
        } finally {
            setSalvando(false);
        }
    };

    if (!empresa || !form) {
        return (
            <AppShell>
                <TituloPagina titulo="Configurações" />
                <Esqueleto linhas={8} />
            </AppShell>
        );
    }

    if (!podeVisualizar) return (<AppShell><TituloPagina titulo="Configurações" /><SemPermissao /></AppShell>);
    return (
        <AppShell>
            <Helmet>
                <title>Configurações da empresa | AquaGest</title>
                <meta name="description" content="Configure logomarca, dados cadastrais, cores, garantias, termos comerciais e regras de preço da empresa." />
            </Helmet>

            <TituloPagina titulo="Configurações" descricao="Dados que aparecem nos orçamentos, no PDF e no portal do cliente." />
            <Erro mensagem={erro} />
            {salvo && (
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <Check className="h-4 w-4" /> Alterações salvas com sucesso.
                </div>
            )}

            <div className="mb-6 flex flex-wrap gap-2 border-b border-border">
                {abas.map((a) => (
                    <button
                        key={a.chave}
                        type="button"
                        onClick={() => setAba(a.chave)}
                        className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${aba === a.chave ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                    >
                        {a.rotulo}
                    </button>
                ))}
            </div>

            {aba === 'dados' && (
                <Cartao>
                    <form onSubmit={salvarEmpresa} className="grid gap-4 sm:grid-cols-2">
                        <Campo rotulo="Nome da empresa" className="sm:col-span-2"><Entrada required {...campo('nome')} /></Campo>
                        <Campo rotulo="CNPJ"><Entrada {...campo('cnpj')} /></Campo>
                        <Campo rotulo="Responsável"><Entrada {...campo('responsavel')} /></Campo>
                        <Campo rotulo="Telefone"><Entrada {...campo('telefone')} /></Campo>
                        <Campo rotulo="WhatsApp" dica="Números com DDI e DDD"><Entrada {...campo('whatsapp')} /></Campo>
                        <Campo rotulo="E-mail"><Entrada type="email" {...campo('email')} /></Campo>
                        <Campo rotulo="Site"><Entrada {...campo('site')} /></Campo>
                        <Campo rotulo="Endereço" className="sm:col-span-2"><Entrada {...campo('endereco')} /></Campo>
                        <Campo rotulo="Cidade"><Entrada {...campo('cidade')} /></Campo>
                        <Campo rotulo="Estado"><Entrada maxLength={2} {...campo('estado')} /></Campo>
                        <Campo rotulo="Redes sociais" className="sm:col-span-2"><Entrada {...campo('redes_sociais')} placeholder="@instagram · facebook.com/..." /></Campo>
                        <Campo rotulo="Dados bancários" className="sm:col-span-2"><AreaTexto {...campo('dados_bancarios')} /></Campo>
                        <Campo rotulo="Chave Pix" className="sm:col-span-2"><Entrada {...campo('pix')} /></Campo>
                        <div className="flex justify-end sm:col-span-2">
                            <Botao type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar dados'}</Botao>
                        </div>
                    </form>
                </Cartao>
            )}

            {aba === 'visual' && (
                <Cartao>
                    <form onSubmit={salvarEmpresa} className="grid gap-4 sm:grid-cols-2">
                        {podeLogo && (<>
                        <div className="sm:col-span-2 flex flex-col gap-2">
                            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Logomarca</span>
                            <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground sm:min-h-[40px]">
                                    <Upload className="h-4 w-4" /> Escolher imagem do aparelho
                                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const url = await logoParaDados(f); setForm((x) => ({ ...x, logo_url: url })); } }} />
                                </label>
                                {form.logo_url && <Botao type="button" variante="secundario" onClick={() => setForm((x) => ({ ...x, logo_url: '' }))}>Remover</Botao>}
                            </div>
                            <span className="text-xs text-muted-foreground">A imagem fica guardada no app (funciona sem internet) e aparece no painel e no PDF. Depois toque em Salvar.</span>
                        </div>
                        <Campo rotulo="Ou cole o endereço (URL) da imagem" className="sm:col-span-2">
                            <Entrada value={String(form.logo_url || '').startsWith('data:') ? '' : form.logo_url || ''} onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))} placeholder={String(form.logo_url || '').startsWith('data:') ? 'Imagem escolhida do aparelho' : 'https://'} />
                        </Campo>
                        {form.logo_url && (
                            <div className="sm:col-span-2">
                                <img src={form.logo_url} alt="Logomarca da empresa" className="h-16 rounded-lg border border-border bg-white object-contain p-2" />
                            </div>
                        )}
                        <Campo rotulo="Cor principal">
                            <div className="flex gap-2">
                                <input type="color" value={form.cor_primaria || '#0E7490'} onChange={(e) => setForm((f) => ({ ...f, cor_primaria: e.target.value }))} className="h-11 w-14 rounded-lg border border-input bg-background" />
                                <Entrada {...campo('cor_primaria')} />
                            </div>
                        </Campo>
                        <Campo rotulo="Cor secundária">
                            <div className="flex gap-2">
                                <input type="color" value={form.cor_secundaria || '#F59E0B'} onChange={(e) => setForm((f) => ({ ...f, cor_secundaria: e.target.value }))} className="h-11 w-14 rounded-lg border border-input bg-background" />
                                <Entrada {...campo('cor_secundaria')} />
                            </div>
                        </Campo>
                        </>)}
                        {podeModelos && (<>
                        <Campo rotulo="Modelo de PDF padrão" className="sm:col-span-2">
                            <div className="grid gap-3 mt-1 sm:grid-cols-2 lg:grid-cols-4">
                                {[
                                    { chave: 'moderno', rotulo: 'Moderno', desc: 'Cores da empresa, gradiente no cabeçalho' },
                                    { chave: 'classico', rotulo: 'Clássico', desc: 'Formal, bordas, espaço para assinatura' },
                                    { chave: 'minimalista', rotulo: 'Minimalista', desc: 'Branco, leve, baixo consumo de tinta' },
                                    { chave: 'tecnico_profissional', rotulo: 'Técnico Profissional', desc: 'Dados técnicos do poço e itens por categoria' },
                                ].map((m) => (
                                    <button
                                        key={m.chave}
                                        type="button"
                                        onClick={() => setForm((f) => ({ ...f, modelo_pdf: m.chave }))}
                                        className={`rounded-lg border-2 p-3 text-left transition-all ${form?.modelo_pdf === m.chave ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'}`}
                                    >
                                        <div className={`h-8 rounded mb-2 ${m.chave === 'moderno' ? 'bg-gradient-to-r from-primary to-accent' : m.chave === 'classico' ? 'border-t-4 border-primary bg-secondary' : m.chave === 'tecnico_profissional' ? 'border-b-4 border-primary bg-secondary' : 'border border-border bg-white'}`} />
                                        <p className="text-sm font-medium">{m.rotulo}</p>
                                        <p className="text-xs text-muted-foreground leading-snug mt-0.5">{m.desc}</p>
                                    </button>
                                ))}
                            </div>
                        </Campo>
                        <Campo rotulo="Rodapé do PDF"><Entrada {...campo('rodape_pdf')} /></Campo>
                        <Campo rotulo="Garantias" className="sm:col-span-2"><AreaTexto {...campo('garantias')} /></Campo>
                        <Campo rotulo="Termos comerciais" className="sm:col-span-2"><AreaTexto {...campo('termos')} /></Campo>
                        </>)}
                        <div className="flex justify-end sm:col-span-2">
                            <Botao type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar identidade'}</Botao>
                        </div>
                    </form>
                </Cartao>
            )}

            {aba === 'listas' && form && (
                <Cartao>
                    <p className="mb-4 text-sm text-muted-foreground">
                        Desative as opções que a empresa não usa. Desativada, a opção some da escolha nas OS novas.
                        As OS antigas que já usam a opção continuam mostrando normalmente.
                    </p>
                    <div className="grid gap-5 md:grid-cols-2">
                        {LISTAS_OPCOES.map((l) => {
                            const off = desativadasDe(form, l.chave);
                            return (
                                <div key={l.chave} className="rounded-xl border border-border p-4">
                                    <p className="font-display text-sm font-semibold">{l.rotulo}</p>
                                    <p className="mb-3 text-xs text-muted-foreground">{l.onde}</p>
                                    <ul className="space-y-1.5">
                                        {l.opcoes.map((o) => {
                                            const ativa = !off.includes(o);
                                            return (
                                                <li key={o} className="flex items-center justify-between gap-3 text-sm">
                                                    <span className={ativa ? '' : 'text-muted-foreground line-through'}>{o}</span>
                                                    <button
                                                        type="button"
                                                        data-opcao={`${l.chave}:${o}`}
                                                        onClick={() => alternarOpcao(l.chave, o, l.opcoes)}
                                                        className={`min-w-[96px] rounded-full px-3 py-1 text-xs font-medium ${ativa ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'}`}
                                                    >
                                                        {ativa ? 'Ativa' : 'Desativada'}
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            );
                        })}
                    </div>
                </Cartao>
            )}

            {aba === 'precos' && regras && (
                <Cartao>
                    <form onSubmit={salvarRegras} className="grid gap-4 sm:grid-cols-3">
                        <Campo rotulo="Valor por metro (R$)"><Entrada type="number" step="0.01" {...campoRegra('valor_metro')} /></Campo>
                        <Campo rotulo="Valor fixo / mobilização (R$)"><Entrada type="number" step="0.01" {...campoRegra('valor_fixo')} /></Campo>
                        <Campo rotulo="Deslocamento por km (R$)"><Entrada type="number" step="0.01" {...campoRegra('valor_km')} /></Campo>
                        <Campo rotulo="Materiais adicionais (R$)"><Entrada type="number" step="0.01" {...campoRegra('materiais')} /></Campo>
                        <Campo rotulo="Mão de obra (R$)"><Entrada type="number" step="0.01" {...campoRegra('mao_obra')} /></Campo>
                        <Campo rotulo="Margem operacional (%)"><Entrada type="number" step="0.01" {...campoRegra('margem')} /></Campo>
                        <Campo rotulo="Desconto padrão (%)"><Entrada type="number" step="0.01" {...campoRegra('desconto_padrao')} /></Campo>
                        <Campo rotulo="Imposto padrão (%)"><Entrada type="number" step="0.01" {...campoRegra('imposto_padrao')} /></Campo>

                        <div className="sm:col-span-3">
                            <div className="mb-2 flex items-center justify-between">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Faixas de profundidade</p>
                                <Botao variante="secundario" onClick={() => setRegras((r) => ({ ...r, faixas: [...(r.faixas || []), { de: 0, ate: 0, valor: 0 }] }))}>
                                    <Plus className="h-4 w-4" /> Adicionar faixa
                                </Botao>
                            </div>
                            <div className="space-y-2">
                                {(regras.faixas || []).length === 0 && (
                                    <p className="text-sm text-muted-foreground">Sem faixas: o valor por metro será aplicado a qualquer profundidade.</p>
                                )}
                                {(regras.faixas || []).map((f, i) => (
                                    <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-border p-3 sm:grid-cols-4">
                                        <Campo rotulo="De (m)">
                                            <Entrada type="number" value={f.de} onChange={(e) => setRegras((r) => { const fx = [...r.faixas]; fx[i] = { ...fx[i], de: e.target.value }; return { ...r, faixas: fx }; })} />
                                        </Campo>
                                        <Campo rotulo="Até (m)">
                                            <Entrada type="number" value={f.ate} onChange={(e) => setRegras((r) => { const fx = [...r.faixas]; fx[i] = { ...fx[i], ate: e.target.value }; return { ...r, faixas: fx }; })} />
                                        </Campo>
                                        <Campo rotulo="R$ / metro">
                                            <Entrada type="number" step="0.01" value={f.valor} onChange={(e) => setRegras((r) => { const fx = [...r.faixas]; fx[i] = { ...fx[i], valor: e.target.value }; return { ...r, faixas: fx }; })} />
                                        </Campo>
                                        <Botao variante="secundario" onClick={() => setRegras((r) => ({ ...r, faixas: r.faixas.filter((_, j) => j !== i) }))}>
                                            <Trash2 className="h-4 w-4" /> Remover
                                        </Botao>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end sm:col-span-3">
                            <Botao type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar regras'}</Botao>
                        </div>
                    </form>
                </Cartao>
            )}
        </AppShell>
    );
};

export default ConfiguracoesPage;
