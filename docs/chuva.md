# Tempestade em Porto Âmbar

## Trajetória e abrigo

O jogo chama `graphics.atmosphere.shelters(this.city, save.settings)` na construção da partida. O mapa é calculado uma vez a partir dos sólidos estáticos da cidade e enviado à GPU antes do aquecimento dos materiais. A ordem original dos sólidos é preservada.

O endereço de uma trajetória é `q = posição.xz + posição.y × vento`. A cada metro de queda, a gota avança 13,2 cm em X e 4,1 cm em Z. O endereço permanece constante durante a queda. No mapa, cada célula representa o primeiro ponto atingido pela chuva naquele trajeto. Isso permite cobrir vãos em diferentes alturas e respeitar a entrada lateral de chuva nas bordas de uma cobertura.

A projeção usa as três dimensões de cada caixa de colisão. Um traço termina também quando atinge uma parede de lado. Nas coberturas, a margem conservadora de meio texel reduz vazamentos junto às bordas. O campo `R16UI` tem 2048 × 2048 células, cobre 576 m de lado e ocupa 8 MiB. A resolução horizontal é de aproximadamente 28 cm e a altura é armazenada em incrementos de 1/256 m. O bit menos significativo indica se há espaço para um respingo sobre uma face plana.

As aproximações acompanham as caixas estáticas do jogo. Os veículos em trânsito e o movimento da folhagem não alteram a projeção.

## Desenho

As gotas e os impactos usam as mesmas sementes e o relógio da simulação. O traço encurta ao alcançar uma superfície. O ponto do impacto permanece no mundo e a idade do respingo deriva da distância que a gota teria percorrido abaixo da superfície. A onda se espalha no plano horizontal enquanto pequenos jatos descrevem arcos acima dele.

Em Alto e Ultra, as gotas e os impactos ocupam duas chamadas de desenho. Em Baixo, Médio ou com efeitos reduzidos há apenas as gotas, em densidade menor. Fora da tempestade, encerrada a transição, o grupo fica oculto. O desenho preserva a profundidade e o canal alfa usado pelos reflexos da pavimentação. A pausa e o modo foto mantêm o relógio congelado.

A atmosfera é dona da textura. A composição de reflexos e a água consultam esse mesmo mapa pela cena. Na pavimentação, a ondulação local só aparece se a primeira face atingida for plana e sua altura coincidir com a superfície visível, com tolerância de 11 cm. Sob a ponte a chuva para no tabuleiro. O mar mantém a ondulação do vento, a espuma e a reflexão da ponte. Só os círculos gerados por gotas ficam ocultos. Cenas sem cidade, como o provador, usam uma textura neutra de um texel.

## Verificação

`node --import tsx --test tests/rain.test.ts` verifica a cobertura de toldos e marquises, pontes sobrepostas, paredes, deslocamento pelo vento, os perfis e o descarte dos recursos.

`node tools/rain.mjs --timing` usa o Chrome em Ultra e salva as comparações em `output/rain/1080`. Em cada câmera, `sem` preserva o ambiente molhado e oculta os dois lotes de chuva. `gotas` mostra o primeiro lote e `depois` inclui os respingos. O cronômetro da GPU mede o desenho da cena inteira, com 128 amostras por variante em sete câmeras. O valor não representa o tempo completo do jogo.

`node tools/rain.mjs --4k rua abrigo vao agua` verifica quatro vistas. O teste conta pixels em que algum canal RGB varia mais de 4 em 255. A primeira comparação isola os dois lotes de partículas. A segunda compara os círculos nos reflexos e no oceano com um mapa de controle que bloqueia todos os impactos. As duas contagens devem ser zero sob o guindaste e a ponte, e positivas na rua e em mar aberto.

Na verificação com GeForce RTX 3070 e Chrome em Ultra, 720p, 1080p e 2160p passaram nas quatro vistas. O número de programas WebGL permaneceu em 49 nas trocas entre pôr do sol, tempestade, noite e tempestade. Em 1080p, numa comparação local da versão anterior de traços com a nova chuva e os abrigos, a variação das medianas de desenho das sete câmeras ficou entre −0,020 e +0,113 ms. O cronômetro é sensível à carga do sistema.
