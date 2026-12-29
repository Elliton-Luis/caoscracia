# Task 66: Vaca de Paraquedas

## Objetivo e porquê
Pedido do usuário, 2026-12-29: uma utilitária em que a vaca cai do céu e depois serve de proteção.

## Comportamentos
1. `cow_drop`, "Vaca de Paraquedas", recarga 35 s. A pessoa joga um marcador. Onde ele para, um círculo no chão avisa todos por 2,5 s, enquanto a vaca desce com paraquedas e muge.
2. A vaca pousa na primeira superfície abaixo do céu naquele ponto. Se há teto, ela fica em cima do teto.
3. Quem está embaixo no pouso leva 60 de dano (utilitária não usa a escala de arma) e é empurrado para o lado. A eliminação conta para quem jogou. O dono também leva; aliado não.
4. Depois do pouso ela é sólida por 20 s, com 250 de vida: para tiros e jogadores, e dá para subir nela. Muge quando leva tiro. Uma vaca por pessoa: a nova tira a antiga.
5. Explosões, tiros, Raio do Caos, Bolha e Aspirador tratam a vaca como o Muro Instantâneo: objeto preso, que leva dano.
6. Aparece no menu, no Mapa de Teste e no Só Bizarrice, com ícone e modelo próprios.

## Nunca
- Nunca alguém fica preso dentro da vaca, nem a vaca cai num buraco e fica no vazio.
- Nunca a vaca cobre a bandeira, o dispositivo ou um ponto de respawn de modo que ninguém passe.
- Nunca sobra vaca, paraquedas ou círculo depois da troca de mapa.

## Onde
`src/cow_drop.js` (regra), `src/cow_model.js` (modelo). Limites: 200 linhas por arquivo e 40 por função.

## Testes
`tests/cow_drop.test.js`, com o jogo real no host e no convidado.
