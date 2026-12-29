# Task 71: explicação

## O problema, antes e agora
Com quase 80 armas, os dois menus ficaram apertados, e achar uma arma exigia rolar abas. Agora a janela ocupa quase a tela toda, os cartões são maiores e há pesquisa.

## O código
- `src/weapon_search.js`: a regra. `simplify` tira acento, hífen e maiúscula. `searchWeapons` exige todas as palavras no nome, na descrição ou na categoria, e põe na frente quem tem o texto no nome.
- `src/weapon_menu.js`: desenha os cartões dos dois menus e cuida do campo. Antes, o mesmo desenho estava repetido em `src/ui.js`.
- `src/ui.js`: cria os dois campos. O clique usa `slotOf` para pôr a arma no espaço certo, seja qual for a aba.
- `src/input.js`: tecla digitada num campo de texto não vai para o jogo.
- `urna_windows.css`: a grade põe quantos cartões de 270 px couberem.

## Escolhas
- O Hub abre sem o cursor na pesquisa, para M abrir e fechar. A tecla `/` leva o cursor ao campo.
- Em telas de 1024 px ou mais, Cancelar e Confirmar ficam no topo, para sobrar altura para a lista.
- Os nomes das armas entram como texto, nunca como HTML.

## Sobra algo solto? Abre brecha?
Arma secreta só aparece na pesquisa depois do desbloqueio. Arma banida continua desligada, e Enter a pula.

## Provas
`tests/weapon_search*.test.js`. Os dois menus foram vistos em 1920, 1366, 1024 e 360 px, no claro e no escuro.

## Sem prova
Celular real com teclado na tela e leitor de tela. A primeira pesquisa levou 0,8 s num PC carregado e sem placa de vídeo.
