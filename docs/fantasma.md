# Correr contra o próprio recorde

Complete a Reta da Maré, o Circuito do Porto ou o Voo do Farol. Ao repetir a prova, a silhueta azul de Íris segue o trajeto da sua melhor volta. Cada arco compara o instante da passagem com o da volta gravada. Um tempo menor indica que você está à frente. O resultado na chegada ainda usa a volta anterior, mesmo quando você bate o recorde.

A réplica aparece depois da largada. Ela desaparece se ficar muito perto de Íris, da câmera ou se terminar a prova. É possível percorrer o mesmo fio na mesma velocidade e ver apenas as parciais. O fantasma não tem colisão, não ativa arcos e não interfere nas máquinas, no trânsito ou no cronômetro. Desativar a exibição preserva a gravação das próximas voltas.

Os recordes antigos continuam valendo. Se uma prova ainda não tem gravação, bater ou empatar exatamente com o recorde cria o fantasma. Empatar novamente mantém a volta já gravada. A gravação cobre até três minutos por prova. Uma volta mais longa ainda pode registrar o melhor tempo.

## Integração

- `RaceGhost`, em `src/ghost/index.ts`, recebe a heroína que fornece as geometrias. Adicionar `root` à cena antes de `Game.prepare` permite compilar o material no aquecimento inicial. Cada réplica tem esqueleto próprio e reutiliza o animador de Íris.
- `start(route, record)` abre a gravação e mantém a referência anterior durante toda a tentativa. `has(route, record)` consulta a disponibilidade para o menu. A primeira leitura valida os dados e as seguintes usam a cópia da sessão. `hasReplay` informa se existe uma referência para a tentativa iniciada.
- Executar `step(activities, player)` logo após `Activities.step` em cada passo de 1/120 s. `delta` guarda a diferença em segundos após cada arco. O valor é negativo quando o jogador está à frente, positivo quando está atrás e nulo quando falta uma comparação.
- `draw(activities, player.pos, camera.position, enabled)` lê o tempo da prova. Pausas e variações na frequência de desenho não mudam o trajeto. O corpo some a menos de 75 cm da personagem ou a menos de 1,85 m da câmera, com transição gradual na aproximação. A câmera e a personagem permanecem sob controle do jogo.
- `recover(activities, player)` é chamado após o resgate. Antes do primeiro arco, a gravação recomeça. Depois dele, a penalidade de dois segundos deixa uma lacuna no replay. Íris reaparece junto ao último arco sem deslizar da posição de queda até ele.
- `cancel()` descarta a tentativa em andamento. `dispose()` libera o esqueleto e o material da réplica. As geometrias pertencem à heroína original.

## Dados locais

Cada prova tem uma chave própria em `localStorage`, no formato `linhaviva.ghost.v1.<id>`. A gravação não altera as chaves dos recordes. Se o navegador bloquear a escrita ou ficar sem espaço, a cópia em memória permite repetir a prova até encerrar a sessão.

### Progresso em mais de uma aba

Abas do mesmo perfil e da mesma origem compartilham a chave `linhaviva.save.v1`. A cada gravação, o jogo reúne as células e arenas das duas cópias, sem repetir identificadores, e conserva o menor tempo positivo de cada prova ou arena. O leitor aceita os identificadores da planta atual e limita os valores das preferências. A identidade de uma célula vem da lista de progresso. Receber uma coleta feita em outra aba atualiza seu marcador sem conceder energia ou gerar outra mensagem de coleta.

O jogo acompanha os eventos de armazenamento enquanto estiver aberto. Também consulta os dados mais recentes ao se aproximar de uma célula válida, iniciar uma prova e cruzar o arco final. Se duas gravações ocorrerem antes que a outra aba receba o aviso, o evento permite reconciliar conquistas pendentes. Uma prova em andamento mantém a referência da largada para as parciais. Ao terminar, a volta é comparada com o melhor tempo disponível naquele instante.

Cada aba continua usando o áudio, a qualidade e os controles aplicados pelos próprios menus. Ao salvar, ela grava apenas as preferências que alterou e preserva as escolhas mais recentes da outra aba para os demais campos. Recarregar a página aplica as preferências salvas.

Antes de trocar uma gravação, o jogo valida o tempo numérico e o arquivo existente. Um replay válido mais rápido ou empatado tem prioridade. Se a leitura for bloqueada, o jogo evita substituir dados que não conseguiu comparar. Se faltar espaço, as alterações pendentes permanecem na memória e a próxima largada tenta gravá-las novamente. Fechar todas as abas antes que o navegador aceite a gravação pode descartar mudanças ainda pendentes.

O conteúdo é um bloco binário em Base64. O cabeçalho identifica a versão, a planta da prova, a quantidade de arcos, a duração e a última amostra. Os tempos dos arcos usam passos inteiros de 1/120 s. Há uma pose a cada seis passos e uma pose final exata quando a chegada cai entre duas amostras.

| Campo da pose | Tamanho | Representação |
| --- | ---: | --- |
| Posição dos pés | 6 bytes | Três coordenadas em centímetros com sinal |
| Orientação | 1 byte | 256 subdivisões de uma volta |
| Movimento | 1 byte | Modo do controlador ou lacuna de recuperação |
| Fase da ação | 1 byte | Progresso da esquiva ou da transposição |
| Velocidade | 3 bytes | Três componentes em terços de metro por segundo |

A leitura interpola a posição e usa o arco mais curto para a orientação. Velocidade e fase são interpoladas entre modos iguais. A animação reconstrói a postura a partir desses dados. Detalhes como o balanço da faixa e o instante de cada passada podem variar.

O leitor limita o tamanho antes de decodificar e confere a assinatura do percurso, a soma de verificação, os limites físicos, a ordem e posição das passagens, os cortes e a correspondência com o tempo salvo. Uma gravação incompatível fica indisponível sem invalidar o recorde. A soma de verificação detecta corrupção acidental. Os dados locais não têm autenticação competitiva.

## Verificação

- `node --import tsx --test tests/ghost.test.ts` cobre as três provas, parciais, empate, retomada, ocultação, descarte, corrupção de dados, limite de duração, navegação privada e falta de espaço.
- `node --import tsx --test tests/save.test.ts tests/ghost.test.ts` inclui progresso alternado, preferências por campo, conflitos na chegada, duplicação de coletas, cota e reconciliação de eventos.
- No Chrome, abrir duas abas antes de jogar, viajar ao Farol de Âmbar na primeira, silenciar o áudio na segunda e voltar à primeira para visitar a Torre do Relógio. Depois de recarregar, as duas abas devem mostrar duas células e volume zero. Em outra verificação com a mesma origem, as duas abas começaram a Reta antes da primeira chegada. A volta de 12,117 s manteve seu replay quando a outra terminou em 26,083 s e depois empatou.
- `node tools/motion/ghost.mjs` inicia o Vite na porta 5251 e o laboratório no Chrome em um perfil de teste. Corre a Reta com W + Shift, recarrega a página, repete a largada só com W e verifica a opção de exibição. As imagens ficam em `tools/motion/output/ghost-roof.png` e `ghost-wire.png`.
- Na revisão local, a Reta de 12,117 s ocupou 3.944 caracteres. No segundo percurso, o fantasma passou pelo primeiro arco 0,375 s antes. O programa gráfico já estava compilado antes da largada nas duas sessões. A maior gravação admitida, com onze arcos e 180 s, ocupa 57.668 caracteres.
- A réplica usa as quatro geometrias de Íris e um único material sem sombras, com 39.882 triângulos quando exibida. Uma medição local em Node 26.12.1, em 25 lotes de 1.200 chamadas visíveis, encontrou mediana de 7,49 µs por chamada de `draw`. A medição cobre amostragem e animação na CPU e exclui o desenho na GPU.
