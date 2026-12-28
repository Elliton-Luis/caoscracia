# Task 58: arma secreta de raio

## Objetivo e porquê
Pedido do usuário (2026-12-28): "adicione uma arma secreta, uma arma de raio infinita, ela solta um laser que empurra e dá dano quando o player fica preso ou enconstado em algo fora o chão, ela deve empurrar mt forte mesmo". Ele escolheu liberar a arma por código no menu.

## Decisões
- Id `chaos_laser`, nome "Raio do Caos", slot 73, categoria principal, arte e modelo próprios. Um arquivo novo em `src/` guarda as regras do laser e outro, se preciso, o código secreto.
- Dados: 600 RPM (um pulso a cada 0,1 s), dano 12 por pulso só em quem está encostado (9 depois da escala da task 57), sem bônus de cabeça, alcance de 200 m sem queda por distância, munição infinita, sem recarga, sem dispersão. Quem a segura anda a 90% da velocidade.
- Palavra secreta: `LASERCAOS`, digitada no campo "Entrar por código" do menu (`#room-code-input`), sem diferença entre maiúsculas e minúsculas e sem contar espaços nas pontas. Um código de sala tem 5 caracteres, por isso não há conflito.
- O host decide o empurrão e o dano. A máquina da vítima aplica o empurrão no próprio corpo, como no Lança-Vento.

## Comportamentos
1. **Código:** ao confirmar a palavra, o jogo não tenta entrar em sala. Ele libera a arma, limpa o campo, mostra "Arma secreta liberada: Raio do Caos" e guarda no perfil salvo. Ela continua liberada depois de recarregar a página.
2. **Segredo:** sem o código, a arma não aparece no menu, no arsenal da partida, no Mapa de Teste, na contagem de armas, nas opções de banir nem em texto do jogo. Com o código, aparece no fim das armas principais, com marca visual de secreta.
3. Regras que sorteiam ou forçam armas, o Gun Game e a Loteria nunca entregam a arma. Só na Faca e outras regras que restringem armas valem para ela.
4. **Raio:** enquanto o botão fica apertado, sai um feixe contínuo do cano até o primeiro jogador ou superfície. Todas as telas o veem, com brilho e faísca no ponto final, e ouvem um som contínuo que para com o tiro. O feixe segue a mira sem falha entre pulsos.
5. **Empurrão:** cada pulso num rival leva a velocidade dele na direção do raio até pelo menos 34 m/s, em até 3 pulsos, e o tira do chão o bastante para o atrito não o segurar (vertical mínima de 3 m/s, ou a do raio se for maior). Mirado de baixo para cima, joga para o alto; de cima para baixo, prensa. O empurrão continua no ar. Não empurra quem atira.
6. **Dano:** só fere quem está encostado em algo que não é o chão: parede, borda da arena, lateral de rampa, caixa, teto ou Muro Instantâneo, a até 0,15 m do corpo, em qualquer direção. Quem só está no chão ou no ar não leva dano. O host confere isso com a posição que tem da vítima.
7. A eliminação conta para quem atira, com o nome da arma no aviso.
8. **Encontros:** o raio para no Muro e na Bolha. O Escudo de Choque de frente para o dano e o empurrão, e perde 12 por pulso. Companheiros e quem tem proteção de respawn não são empurrados nem feridos. Encolhido usa o próprio tamanho. O raio fere objetos colocados e reage com utilitárias como um tiro de 12. No Caçador e nos chefes, dá 12 por pulso como as outras armas e não os empurra.
9. O empurrão funciona de host para convidado, de convidado para host e entre convidados. Com o atraso da rede, a vítima não treme.
10. Troca de arma, morte, fim de partida e troca de mapa apagam o feixe e o som em todas as telas.

11. **Borda do mapa:** quem o raio empurra não passa da borda da arena, em nenhuma altura. A borda acima da parede segura a pessoa e conta como encostar. Ela volta ao chão do mapa quando o raio para.
12. **Queda no vazio:** se a pessoa cair num buraco ou no vazio até 5 s depois do último empurrão do raio, a eliminação conta para quem a empurrou, com o nome da arma. A morte sem empurrão recente continua sem autor. Se o autor saiu da partida, também.
13. **Rampa:** uma rampa entre o atirador e a vítima tapa o raio, no host também.
14. **Prensado:** quem está encostado não sobe pela parede com a mira quase na horizontal. Mira para cima ainda o sobe. Em cima de uma caixa, a caixa conta como chão.

## Nunca
- Nunca um `hitPoint` forjado muda a direção do empurrão: ela aponta do olho do atirador para o corpo da vítima, com folga só do tamanho do corpo.
- Nunca descartar pulsos honestos que chegam juntos por atraso da rede, dentro do limite de 10 por segundo.
- Nunca mais de 10 pulsos por segundo vindos de um convidado, nem empurrão ou dano sem linha de visão do atirador até a vítima, conferida pelo host.
- Nunca um jogador atravessar parede por causa do empurrão, nem a 34 m/s ou mais, nem num passo lento.
- Nunca mudar o empurrão ou o dano das outras armas.
- Nunca criar um objeto gráfico por pulso: o feixe é reaproveitado.

## Testes
- Arquivos novos `tests/chaos_laser*.test.js`, até 200 linhas cada, no jogo real, no host e no convidado: comportamentos 1 a 10 e os quatro "Nunca".
- Listas fixas de armas em testes antigos: acrescentar a arma, sem tirar casos.
