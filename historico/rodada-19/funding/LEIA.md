# Funding em três abas — capturas

Rodada 19, issue 1169, em 2026-12-23; as de `operacoes*` e `linha-*` foram refeitas em 2026-12-24, com a tabela única. Tiradas por `scripts/celular/rodar.mjs`, com os primitivos reais da instância de teste e dados
sintéticos. Nome do arquivo: `<largura>-<tema>-<tela>.png`, em 1360, 900 e 390 px, tema claro e escuro.

| Tela | O que olhar |
|---|---|
| `operacoes` | quatro operações numa tabela só, com o Financiamento à produção na primeira linha |
| `operacoes-vazio` · `estrutura-vazio` | nenhuma operação |
| `operacoes-nove-digitos` | valores de nove dígitos, sem corte nem rolagem |
| `linha-operacao` · `linha-financiamento` | o cartão da linha escolhida |
| `financiamento-producao` · `financiamento-producao-desligado` | o formulário fixo, ligado e desligado |
| `fap-digitado` · `fap-desligado-pendente` (1360 e 390) | "Salvar alterações" aceso com um campo mudado; desligar mantém o digitado |
| `estrutura` | resumo, visão do investidor, retorno por parte e camadas |

O eixo cortado de "Alavancagem mês a mês" já existia e é de outra fase.
