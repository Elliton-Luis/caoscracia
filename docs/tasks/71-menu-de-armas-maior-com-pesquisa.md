# Task 71: menu de armas maior e com pesquisa

## Objetivo e porquê
Pedido do usuário, 2026-12-29: "aumente o menu das armas, parece que tudo tá meio imprensado e coloque uma função de pesquisa". Vale para os dois menus: "Armas iniciais" (`#weapon-select-overlay`) e "Hub de armas" (`#arsenal-overlay`, tecla M).

## Tamanho
1. Em tela de 1024 px ou mais, a janela dos dois menus ocupa 96% da largura e da altura da tela, até 1.800 px de largura. As outras janelas não mudam.
2. Cada cartão tem pelo menos 270 px de largura. A grade põe quantos couberem por linha. O espaço entre cartões é de 16 px e a margem de dentro, de 14 px.
3. A figura da arma tem 120 px de altura. O nome tem 26 px e a descrição, 15 px, com linha de 1,4. Nenhum texto é cortado nem sai do cartão.
4. A lista de cartões fica com pelo menos 60% da altura da janela em 1366×641. A barra das escolhas, as abas e a pesquisa ficam fixas; só a lista rola.
5. Em tela estreita (360 px), continua um cartão por linha, sem rolagem para o lado. As cores claras e escuras seguem as variáveis atuais.

## Pesquisa
6. Um campo "Pesquisar arma ou utilitária" fica acima da lista, com um botão para limpar. Tem rótulo para leitor de tela.
7. A pesquisa olha o nome, o nome curto, a descrição e a categoria. Ela ignora acento e maiúscula. Várias palavras: todas precisam aparecer. "aviao" acha "avião"; "sapo" acha a Pistola Sapo e a Mina de Sapo.
8. Com texto no campo, a lista mostra resultados de todas as abas juntas, agrupados por Grande, Pequena, Branca e Utilitária, com esses títulos. Os que têm o texto no nome vêm primeiro. A aba ativa perde o destaque. Limpar o campo ou clicar numa aba volta à lista da aba.
9. Clicar num resultado escolhe a arma no espaço certo dela, seja qual for a aba aberta. O campo continua com o texto e o foco não se perde.
10. Sem resultado, a lista diz "Nada encontrado para "texto"." O texto entra como texto, nunca como HTML.
11. Arma banida continua desligada; arma escondida pela categoria da sala não aparece no Hub; arma secreta só aparece se já foi desbloqueada, também na pesquisa. A pesquisa nunca conta que há arma secreta.
12. A lista não perde a rolagem quando a pessoa escolhe uma arma.

## Teclado
13. Enquanto o campo tem o foco, nenhuma tecla vai para o jogo: M, Q, Z, 1 a 3, WASD e espaço só escrevem. Esc limpa o campo; com o campo vazio, Esc faz o que já faz.
14. Enter no campo escolhe o primeiro resultado que não está banido.
15. O Hub abre sem o cursor na pesquisa e com o campo vazio. Com o cursor fora do campo, M abre e fecha o Hub. Nos dois menus, a barra `/` põe o cursor no campo e não escreve a barra. O texto do campo avisa: "Pesquisar arma ou utilitária ( / )". No celular, o aviso não aparece. Depois de fechar, o jogo recebe as teclas na hora.

## Onde
Regra pura em `src/weapon_search.js` (sem DOM). `src/ui.js` só liga o campo; se precisar de mais de 40 linhas novas, crie `src/weapon_menu.js`. Estilo em `urna_windows.css`, ícone em `public/menu-icons.svg`. Siga o visual de urna que já existe.

## Conferir no navegador
Os dois menus em 1920×953, 1366×641 e 360×740, no claro e no escuro, com e sem pesquisa.

## Testes
`tests/weapon_search.test.js` (regra) e `tests/weapon_search_menu.test.js` (os dois menus, teclado).
