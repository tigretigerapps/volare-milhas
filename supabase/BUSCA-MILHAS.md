# Busca Milhas: ligar a API oficial

Nenhuma chave ou senha vai neste arquivo. As credenciais ficam só nos segredos das Edge Functions
(Supabase > Project Settings > Edge Functions > Secrets), gravadas por quem tem acesso ao painel.

## O que já está pronto

- `supabase/functions/buscar-voos/api.ts` monta o pedido no formato da documentação e chama
  `POST http://apiv2.buscamilhas.com` (uma companhia e um trecho por chamada, milhas e dinheiro juntos).
- A resposta é gravada no cache do banco **sem Chave e Senha**: a API repete as credenciais no bloco `Busca`,
  e `limparResposta` tira as duas antes de gravar.
- O parser do banco (`public.processar_busca`) foi conferido com um retorno real da Azul (CNF→GRU, 23/12/2026,
  em `buscar-voos/fixtures/azul-cnf-gru-real.json`): pontos, taxa de embarque + taxa de resgate e a menor tarifa
  em dinheiro entre "Azul" e "Mais Azul" saem certos, sem mudar nada no banco.
- Proteções de custo que já valem: cache de 24 horas por rota, data e companhia; cota diária de destinos por
  assinante; no máximo 300 consultas por rodada de alertas.

## Ligar (quando a conta da Volare estiver ativa)

1. Em Edge Functions > Secrets, gravar:

   | Segredo | Valor |
   | --- | --- |
   | `BUSCA_MILHAS_CHAVE` | a Chave enviada pelo Busca Milhas |
   | `BUSCA_MILHAS_SENHA` | a Senha enviada pelo Busca Milhas |

2. Trocar o segredo `BUSCA_FONTE` para `real` e fazer uma única busca pelo site (uma rota nacional, uma data só).
3. No log da função `buscar-voos`, conferir a linha `{"api":"busca_milhas","companhia":"...","http":200,"ms":...}`
   para cada companhia, e os voos na tela de resultados.
4. Se algo der errado, voltar `BUSCA_FONTE` para qualquer outro valor (ou apagar): o site volta ao banco fake na hora.

`BUSCA_MILHAS_URL` só precisa existir se o Busca Milhas passar outro endereço.

## Quanto custa por dia (para combinar o pacote)

- Cada busca no site = 1 consulta por companhia marcada (até 4: GOL, Azul, LATAM, TAP), só se a rota e a data
  não estiverem no cache das últimas 24 horas.
- Alertas: todo dia às 8h (horário de Brasília), cada rota salva ativa consulta até 3 datas (início, meio e fim
  da janela) em cada companhia marcada. Uma rota com 4 companhias = até 12 consultas por dia; 50 rotas assim =
  600, mas o teto é 300 por rodada (o resto fica para o dia seguinte).
- O briefing prevê subir o plano da API ao atingir 85% do pacote; esse aviso ainda não existe e depende de
  sabermos o tamanho do pacote contratado.

## Pendências conhecidas

- **Taxa de resgate da Azul na tela.** Hoje ela entra somada às taxas (o total está certo), mas a frase
  "inclui R$ 39,90 de taxa de resgate" só aparece nos exemplos. Mostrar nas ofertas reais pede uma coluna nova
  em `ofertas` (mudança no banco, a combinar).
- **HTTP sem criptografia.** O endereço da API é `http://`, então Chave e Senha trafegam sem TLS entre o
  Supabase e o Busca Milhas. Vale perguntar a eles se há endereço `https://`.
- Depois de ligar, `mock_respostas_api` deixa de ser lida e pode ficar como está (serve de volta rápida).
