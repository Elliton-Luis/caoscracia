# Task 51: FAMAS, Rifle de Alavanca, Arco Composto, Roleta-Russa e Taser

## Objetivo e porquê
Pedido do usuário, 2026-12-27: "pode adicionar todas, se ficar ruim a gente tira, commit as armas em grupos, quero ir testando sem ter que esperar o fim". São 20 itens em 5 grupos. Este é o grupo 1. Cada arma precisa sair fácil: um dado na lista, uma arte e nada de `if` com o `id` dela em `src/game.js` ou `src/weapon.js`.

## Decisões
- Dados: primárias em `src/base_weapons.js`, secundárias em `src/odd_weapons.js` com `sidearm(...)`. As listas do menu já leem esses arquivos.
- Arte 64×36 das cinco em `src/pack_weapon_art.js` (novo), ligada em `src/textures.js` como `BASE_WEAPON_ART`. Suprimento de recarga em `src/reload_visual.js`.
- Regras novas em módulos próprios, com só a ligação em `game.js`: `src/charge_shot.js` (carga, que o Gauss vai usar no grupo 4), `src/hit_streak.js` (Alavanca), `src/roulette.js` (Roleta).
- O host decide dano, sorte e atordoamento.

| id | slot | tipo | dados |
|---|---|---|---|
| `famas` | 60 | primária | dano 27, 3 tiros por clique (`burstCount: 3`, `burstDelay: 0.07`), rpm 150, pente 30, recarga 2,1 s, HS 1,5×, alcance 120, spread 0,012 / mira 0,003 |
| `lever_rifle` | 61 | primária | dano 58, rpm 75, pente 8, recarga 2,4 s, HS 1,7×, alcance 130, semiautomática, spread 0,02 / mira 0,002, `hitStreak: { step: 0.15, max: 3, window: 2.5 }` |
| `compound_bow` | 62 | primária | `charge: { time: 0.9, minDamage: 22, minRange: 30 }`, dano 88 e alcance 120 com carga cheia, HS 1,5×, pente 1, recarga 0,6 s, som `crossbow` (silencioso) |
| `russian_roulette` | 63 | secundária | dano 40, rpm 80, pente 6, recarga 2,4 s, alcance 70, HS 1,5×, `roulette: { selfDamage: 50 }` |
| `taser` | 64 | secundária | dano 15, alcance 9, pente 1, recarga 3 s, HS 1×, `hitEffect: 'stun'`, `stunDuration: 1` |

Nomes: `FAMAS`, `Rifle de Alavanca`, `Arco Composto`, `Roleta-Russa`, `Taser`.

## Comportamentos
1. **FAMAS:** um clique dá 3 tiros, como a Pistola Rajada. Com menos de 3 no pente, dá os que restam.
2. **Alavanca:** cada tiro que acerta um jogador soma 1 à sequência, até 3. Cada ponto aumenta a cadência em 15% (3 pontos: 1,45×). Errar, trocar de arma, recarregar, morrer ou passar 2,5 s sem atirar zera. O HUD mostra a sequência.
3. O host aceita a cadência da Alavanca até o ritmo máximo (1,45×), com a folga que já existe. As outras armas não mudam.
4. **Arco:** apertar começa a carga, e soltar dispara. A carga vai de 0 a 1 em 0,9 s e fica cheia enquanto o jogador segura. Dano e alcance crescem em linha reta, do mínimo ao cheio. O HUD mostra a carga perto da mira.
5. A carga se perde sem tiro ao trocar de arma, morrer, pausar, abrir a votação ou ficar atordoado. Recarregar não começa carga. Quem segura durante a recarga começa a carga quando ela acaba.
6. O tiro do Arco leva `charge` na mensagem. O host limita a 0–1, trata valor não finito como 0, e não aceita carga maior que o tempo passado desde o último tiro daquele jogador permite (folga de 25%). O dano sai do valor do host.
7. **Roleta:** a cada tambor, o host sorteia a ordem de 6 balas: 1 mortal, 1 traiçoeira e 4 normais. Só o host conhece a ordem. Um tambor novo começa quando as 6 acabam ou quando o host considera que houve recarga.
8. A bala mortal elimina quem ela acertar, em qualquer parte do corpo e com qualquer vida. Respeita proteção de respawn, times e a regra Não Era Minha Hora. Errar gasta a bala.
9. A bala traiçoeira tira 50 de vida de quem atirou, mesmo que a mira esteja num rival, e não fere mais ninguém. Pode eliminar o atirador, sem dar ponto a outra pessoa.
10. Bala mortal que acerta e bala traiçoeira mostram um aviso curto e um som a quem atirou, no host e no convidado.
11. **Taser:** o acerto deixa o rival 1 s sem andar, pular, atirar, usar habilidade ou arremessar. Ele ainda gira a câmera e continua a cair, se estiver no ar. A tela dele mostra o choque, e os outros veem faíscas nele.
12. Depois do choque, a pessoa fica 2 s imune a outro choque. O dano ainda conta. O host recusa tiros, golpes e arremessos de quem está atordoado.
13. As cinco aparecem no menu, no Mapa de Teste e nas regras que sorteiam armas, com arte própria em 1ª e 3ª pessoa. O Gun Game não muda.
14. Munição infinita, Acumular Regras, Sinuca de Bala e tiros em utilitárias funcionam com as cinco. No Arco, a utilitária recebe o dano da carga.

## Nunca
- Nunca um convidado escolhe o próprio dano, a bala da Roleta ou o fim do atordoamento.
- Nunca a ordem do tambor sai do host.
- Nunca o Arco atira sozinho depois que a carga foi cancelada.
- Nunca duas pessoas com Taser prendem alguém sem intervalo.

## Textos
`README.md`: uma frase para o Arco, uma para a Roleta e uma para o Taser.

## Testes
`tests/pack_weapons_1*.test.js`, com o `Game` real no host e no convidado. Contagens de armas em testes antigos passam ao número novo.
