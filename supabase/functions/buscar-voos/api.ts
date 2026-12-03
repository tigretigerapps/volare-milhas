// API oficial do Busca Milhas: POST http://apiv2.buscamilhas.com, só HTTP, uma companhia e um trecho por chamada.
// Chave e Senha vão no corpo e vêm dos segredos BUSCA_MILHAS_CHAVE e BUSCA_MILHAS_SENHA (nunca saem do servidor).
import { isoParaBR } from './datas.ts'
import type { Obj, PedidoCompanhia } from './tipos.ts'

export const URL_BUSCA_MILHAS = 'http://apiv2.buscamilhas.com'

export type Credenciais = { chave: string; senha: string }

/** Corpo do pedido no formato da documentação (só ida ou ida e volta, 1 adulto, econômica, milhas e dinheiro). */
export function montarPedidoApi(pedido: PedidoCompanhia, cred: Credenciais): Obj {
  return {
    Companhias: [pedido.companhia],
    TipoViagem: pedido.dataVolta ? 1 : 0,
    Trechos: [
      {
        Origem: pedido.origem,
        Destino: pedido.destino,
        DataIda: isoParaBR(pedido.dataIda),
        ...(pedido.dataVolta ? { DataVolta: isoParaBR(pedido.dataVolta) } : {}),
      },
    ],
    Classe: 'economica',
    Adultos: 1,
    Criancas: 0,
    Bebes: 0,
    Chave: cred.chave,
    Senha: cred.senha,
    // Os dois em false: a API devolve milhas e dinheiro na mesma resposta.
    SomenteMilhas: false,
    SomentePagante: false,
  }
}

/**
 * A API repete o pedido no bloco "Busca", inclusive Chave e Senha. A resposta é guardada no cache do banco,
 * então as credenciais saem daqui antes. O resto fica exatamente como a API devolveu (o parser do banco lê esse formato).
 */
export function limparResposta(resposta: Obj): Obj {
  const limpa = structuredClone(resposta) as Obj
  if (limpa.Busca && typeof limpa.Busca === 'object') {
    delete limpa.Busca.Chave
    delete limpa.Busca.Senha
  }
  return limpa
}

/** Resposta que não é um retorno do Busca Milhas: sem Status nem Trechos. Vira erro, para não ir ao cache. */
export function respostaValida(resposta: unknown): resposta is Obj {
  return typeof resposta === 'object' && resposta !== null && 'Status' in resposta && ('Trechos' in resposta || (resposta as Obj).Status?.Erro === true)
}
