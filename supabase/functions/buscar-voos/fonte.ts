import { limparResposta, montarPedidoApi, respostaValida, URL_BUSCA_MILHAS } from './api.ts'
import { adaptarRespostaMock, escolherMock, respostaVazia } from './mock.ts'
import type { LinhaMock, Obj, PedidoCompanhia } from './tipos.ts'

/** Quem responde às buscas: devolve o JSON no formato exato do Busca Milhas, para uma companhia. */
export type Fonte = (pedido: PedidoCompanhia) => Promise<Obj>

/** Banco fake: lê as respostas gravadas em public.mock_respostas_api. Não gasta consulta paga. */
// deno-lint-ignore no-explicit-any
export function fonteMock(db: any): Fonte {
  return async (pedido) => {
    const { data, error } = await db
      .from('mock_respostas_api')
      .select('origem, destino, data_voo, data_volta, companhia, response_json')
      .eq('companhia', pedido.companhia)
      .limit(500)
    if (error) throw error
    const escolhida = escolherMock((data ?? []) as LinhaMock[], pedido)
    return escolhida ? adaptarRespostaMock(escolhida, pedido) : respostaVazia(pedido)
  }
}

/**
 * API oficial do Busca Milhas. Cada chamada é cobrada: o cache de 24 horas e a cota diária ficam antes daqui.
 * Credenciais nos segredos BUSCA_MILHAS_CHAVE e BUSCA_MILHAS_SENHA; BUSCA_MILHAS_URL troca o endereço, se preciso.
 */
export function fonteReal(req: typeof fetch = fetch): Fonte {
  return async (pedido) => {
    const chave = Deno.env.get('BUSCA_MILHAS_CHAVE') ?? ''
    const senha = Deno.env.get('BUSCA_MILHAS_SENHA') ?? ''
    if (!chave || !senha) throw new Error('BUSCA_MILHAS_CHAVE ou BUSCA_MILHAS_SENHA não configurada.')
    const url = Deno.env.get('BUSCA_MILHAS_URL') || URL_BUSCA_MILHAS

    const inicio = Date.now()
    const resposta = await req(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(montarPedidoApi(pedido, { chave, senha })),
      // A busca nas companhias pode demorar; acima disso a função desiste e não grava nada.
      signal: AbortSignal.timeout(60_000),
    })
    const corpo: unknown = await resposta.json().catch(() => null)
    console.log(JSON.stringify({ api: 'busca_milhas', companhia: pedido.companhia, http: resposta.status, ms: Date.now() - inicio }))
    if (!resposta.ok || !respostaValida(corpo)) {
      throw new Error(`Busca Milhas respondeu HTTP ${resposta.status} sem um retorno válido.`)
    }
    return limparResposta(corpo)
  }
}
