# Task 57: explicação

## O problema, antes e agora
Várias armas matavam em 0,3 a 0,6 s. Agora toda arma tira 25% menos de outro jogador.

## O código
`src/config.js`:
```js
export const PLAYER_DAMAGE_SCALE = 0.75;   // único número a mudar para ajustar o dano de todas
```
`src/game.js`, em `_hostProcessHit`, por onde passa todo dano em jogador:
- A escala vale só quando há um atacante, ele não é a vítima, e o dano vem de uma arma.
- Ela entra antes das regras (dano dobrado, encolhido), que multiplicam o dano já reduzido.
- Um acerto especial de 100 ou mais numa arma com `keepsLethalHit` fica inteiro. São a cabeça da Sniper, a cabeça da Railgun e a facada pelas costas ou na cabeça.
- `launcherId` diz que a explosão veio do Lançador de Recursão. O nome no aviso continua "Bomba de Recursão".

Os textos `summary` mostram o dano novo.

## Escolhas
- O dano contra o Muro, a Mina, o Caçador e os chefes não muda, para eles não ficarem mais resistentes.
- Granadas e outras utilitárias não mudam. O pedido falava de armas.
- O dano em si mesmo não muda.

## Sobra algo solto? Abre brecha?
Só o host aplica a escala. Um convidado não a evita.

## Provas
`tests/player_damage_scale*.test.js` usa o jogo real. O build passou.

## Sem prova
O equilíbrio em partida real. O número pode mudar depois do teste do usuário.
No primeiro commit a suíte completa não rodou, porque o usuário pediu o push antes. Depois, 28 arquivos de testes antigos receberam o dano novo.
