# Task 48: sniper parecida com a AWM, dois níveis de zoom e mira que balança com tiro

## Objetivo e porquê
Pedido do usuário, 2026-12-27: "deixe o design da sniper mais parecido com AWM, nas snipers coloque que se ele tomar um tiro enquanto mirando a mira vai um pouco para algum dos lados e a mira tem dois niveis, um clique um zoom outro clique outro zoom maior".

## Decisões
- "Snipers" são as armas com `hasScope`: a Sniper (`sniper`) e o Fuzil de Precisão DMR (`dmr`). O código usa o dado da arma, nunca o id.
- O nome "Sniper" não muda. Dano, cadência, espalhamento, recuo e o zoom de hoje também não.
- Dado novo na arma: `zoomFov`, o campo de visão do segundo nível. Sniper: 11. DMR: 20.

## Comportamentos
### Desenho
1. A Sniper lembra a AWM: coronha verde-oliva inteiriça com furo para o polegar e apoio de bochecha alto; soleira preta; receptor preto com alavanca do ferrolho; carregador curto e reto; luneta preta grande, alta sobre o receptor, com ocular e objetiva largas e a torre de ajuste; guarda-mão verde-oliva; cano longo, livre e pesado, com caneluras; freio de boca largo; bipé recolhido.
2. O desenho novo vale no menu, na mão do jogador e na mão dos outros jogadores, porque os três saem da mesma arte de 64 × 36. A boca do cano aponta para a direita, e o clarão do tiro sai dela.
3. A arte fica em `BASE_WEAPON_ART.sniper` (`src/base_weapon_art.js`). O ramo antigo da Sniper em `src/textures.js` sai. Se o id `rifle` ainda é usado, ele recebe a mesma arte.

### Zoom
4. Com arma de luneta, o botão direito percorre três estados: sem mira → nível 1 (`adsFov`, como hoje) → nível 2 (`zoomFov`) → sem mira.
5. Com as outras armas, o botão direito continua a ligar e desligar a mira.
6. No nível 2, a sensibilidade do mouse é a do nível 1 vezes `zoomFov / adsFov`. O ajuste de sensibilidade do jogador continua a valer.
7. Recarregar, trocar de arma, morrer, pausar ou acabar a partida tira a mira. A próxima mira começa sempre no nível 1. Atirar não muda o nível.
8. A luneta fica na tela nos dois níveis. Os outros jogadores veem a mesma pose e o mesmo brilho nos dois.

### Mira que balança
9. Quando o jogador local mira com arma de luneta e toma dano de um tiro, a mira anda para a esquerda ou para a direita, por sorteio com chance igual. O desvio é de 7% do campo de visão vertical do nível atual (no nível 1 da Sniper, 1,82°; no nível 2, 0,77°).
10. O desvio muda o `yaw` do jogador: o próximo tiro sai para onde a mira aponta. A mira não volta sozinha. O `pitch` não muda.
11. O movimento é suave: leva 0,1 s e acaba no valor exato. Se a mira é tirada no meio, o resto do desvio é descartado.
12. Depois do fim de um desvio, outro só começa após 0,25 s. Arma rápida não faz a mira tremer sem parar.
13. Conta como tiro: dano maior que zero, de outro jogador, com arma de `WEAPONS` sem `melee`. Não conta: arma branca, dano causado por si mesmo, dano do mapa ou de evento, granada, Bomba de Recursão, dano em outro jogador, e o tiro que mata.
14. Vale igual para host e convidado, e nada novo vai pela rede.

## Nunca
- Nunca o desvio acontece sem mirar, nem com arma sem luneta.
- Nunca a luneta fica na tela sem a pessoa mirar.
- Nunca `src/game.js` cita `sniper` ou `dmr` para decidir zoom ou desvio.

## Onde
- `src/scope_aim.js` (novo): as regras do zoom e do desvio, sem depender de `Game`.
- `src/game.js`: só a ligação (`onScopeToggle`, `_setAiming`, `_updateScopeFov`, `_updateLook`, `_applyDamageEvent`).
- `src/config.js` e `src/base_weapons.js`: `zoomFov`.
- `README.md`: uma frase sobre os dois níveis, junto da lista de armas.

## Testes
`tests/scope_aim.test.js` (novo), com o `Game` real. Os testes de `tests/aim_view.test.js` que ligam e desligam a mira da luneta com um segundo clique mudam para o ciclo novo.
