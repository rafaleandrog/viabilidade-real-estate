# "Salvar alterações" em Tipologias e Custos — capturas

Tiradas com os primitivos reais da instância de teste e o backend do app sobre banco em memória, por
`scripts/celular/roteiros/custos-tipologias.mjs`. O nome é `<largura>-<tema>-<página>-<estado>.png`: 1360, 900 e 390 px, claro e
escuro; Tipologias e as cinco abas de Custos.

- `1-sem-mudanca`: página aberta, sem digitar; o botão fica desligado e nada é gravado.
- `2-pendente`: um campo digitado, ainda com o foco; os totais da página seguem o digitado e a faixa do topo mostra o salvo.
- `3-recusado`: o servidor recusou; o aviso diz qual linha e por quê, o valor fica na tela e o botão continua ligado.

O motivo da recusa ("valor acima do limite do estudo") é simulado pelo roteiro. Os números crescem de uma foto para outra porque
cada passagem termina salvando. A categoria vazia em Indiretos vem do estudo de exemplo, que usa uma categoria fora da lista.
Abaixo de 1360 px a tabela rola para o lado; a medição do smoke em 1360, 900, 390 e 360 px não achou conteúdo cortado sem rolagem.
