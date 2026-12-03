import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { limparResposta, montarPedidoApi, respostaValida } from './api.ts'

// Retorno real do Busca Milhas (Azul, CNF→GRU, 23/12/2026), com a chave trocada por XXXX.
const real = JSON.parse(readFileSync(new URL('./fixtures/azul-cnf-gru-real.json', import.meta.url), 'utf8'))

describe('API oficial do Busca Milhas', () => {
  it('monta o pedido como a documentação: uma companhia, um trecho, datas DD/MM/AAAA, milhas e dinheiro', () => {
    const cred = { chave: 'c', senha: 's' }
    expect(montarPedidoApi({ origem: 'CNF', destino: 'GRU', dataIda: '2026-12-23', dataVolta: null, companhia: 'AZUL' }, cred)).toEqual({
      Companhias: ['AZUL'],
      TipoViagem: 0,
      Trechos: [{ Origem: 'CNF', Destino: 'GRU', DataIda: '23/12/2026' }],
      Classe: 'economica',
      Adultos: 1,
      Criancas: 0,
      Bebes: 0,
      Chave: 'c',
      Senha: 's',
      SomenteMilhas: false,
      SomentePagante: false,
    })
    const idaEVolta = montarPedidoApi({ origem: 'SAO', destino: 'SSA', dataIda: '2026-12-15', dataVolta: '2026-12-22', companhia: 'GOL' }, cred)
    expect(idaEVolta.TipoViagem).toBe(1)
    expect(idaEVolta.Trechos[0].DataVolta).toBe('22/12/2026')
  })

  it('tira Chave e Senha da resposta antes de guardar e mantém o resto igual', () => {
    const comCredenciais = { ...real, Busca: { ...real.Busca, Chave: 'segredo', Senha: 'outro' } }
    const limpa = limparResposta(comCredenciais)
    expect(limpa.Busca.Chave).toBeUndefined()
    expect(limpa.Busca.Senha).toBeUndefined()
    expect(JSON.stringify(limpa)).not.toContain('segredo')
    expect(limpa.Trechos).toEqual(real.Trechos)
    expect(comCredenciais.Busca.Chave).toBe('segredo') // não mexe no original
  })

  it('reconhece o retorno real e recusa o que não é retorno da API', () => {
    expect(respostaValida(real)).toBe(true)
    expect(respostaValida({ Status: { Erro: true, Alerta: ['Chave inválida'] } })).toBe(true)
    expect(respostaValida({ message: 'Bad gateway' })).toBe(false)
    expect(respostaValida(null)).toBe(false)
  })

  it('o retorno real tem o formato que o parser do banco lê', () => {
    const voos = real.Trechos.CNFGRU.Voos
    expect(voos).toHaveLength(5)
    for (const v of voos) {
      expect(v.Embarque).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/)
      expect(v.Milhas[0]).toMatchObject({ Executivo: false, TipoMilhas: 'Azul', TaxaResgate: 39.9, TaxaEmbarque: 35.15 })
      expect(v.Valor.map((x: { TipoValor: string }) => x.TipoValor)).toEqual(['Azul', 'Mais Azul'])
    }
  })
})
