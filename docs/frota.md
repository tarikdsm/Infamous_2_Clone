# Frota em circulação

Em Porto Âmbar, os 49 veículos que circulam entre a orla, as colinas e o centro continuam seguindo os [seis trajetos e as regras de carona](transito.md). Na Avenida da Maré, espere o furgão, salte no teto e solte a direção para acompanhar a curva. Salte novamente para transferir o embalo à Íris. O letreiro do táxi e os volumes da picape também aceitam pouso.

## Modelos

| Veículo | Carroceria | Rodas e equipamentos |
| --- | --- | --- |
| Compacto | Cintura ascendente, teto escuro, vigia e aerofólio curto | Cinco raios em Y, pinças vermelhas, duas lâminas de luz na frente e faixa traseira |
| Táxi | Capô baixo, teto em arco, quatro portas e porta-malas dedicado | Quatorze raios, grade cromada, faróis duplos, taxímetro, faixa xadrez e letreiro |
| Furgão | Teto alto com nervuras, porta lateral com trilho e duas portas traseiras | Rodas de aço ventiladas, anteparo da cabine, compartimento de carga com identificação de serviço |
| Picape | Para-lamas largos, estribos, protetor frontal e caçamba com ranhuras | Seis raios escuros com rebordo metálico, caixas e maleta presas por duas cintas |

Os modelos usam peças desenhadas para o jogo. A posição de cada carro na lista de circulação define um número de placa estável. A dianteira e a traseira compartilham o mesmo número, que o material desenha no plano de cada placa. As inscrições PA identificam Porto Âmbar.

## Pinturas e serviços de Porto Âmbar

O furgão azul transporta Gelo do Cais. O verde atende à banca Lima da Feira da Maré. A Maré Entregas usa o furgão claro e a Farol Energia leva ferramentas no amarelo. Os táxis mantêm a carroceria amarela e a faixa xadrez. Um medalhão na porta identifica Porto, Orla, Centro ou Cais. Os três últimos números da placa aparecem no teto dos táxis e dos furgões, onde podem ser lidos a partir de um fio.

Cada modelo tem quatro conjuntos de grafismos. Há compactos com teto contrastante e faixas esportivas, picapes com frisos largos e diferentes combinações de caixas e cintas, além de variações nos bancos e nas roupas dos motoristas. A seleção usa uma placa estável por veículo. Sair do bairro, voltar ou mudar a qualidade gráfica preserva essa identidade.

A distribuição inicial passou de 20 para 29 combinações de modelo, cor e grafismo entre os 49 carros. Nas 1.056 posições de câmera do ensaio de cobertura, 65 pontos tinham ao menos uma combinação repetida num raio de 52 m. Antes havia 439. A contagem considera todas as direções, mesmo quando há prédios no caminho.

A textura em `src/traffic/lettering.ts` reúne os desenhos vetoriais, os textos e o molde dos algarismos. Cada instância lê a sua parte da folha sobre a própria pintura, sem criar polígonos sobrepostos à chapa. O vinil tem brilho e rugosidade próprios. A inversão no eixo longitudinal conserva a leitura do lado oposto.

## Malhas, contato e materiais

`src/traffic/profile.ts` define o formato dos quatro veículos em metros. A abertura de cada para-lama segue o eixo e o raio físico da roda correspondente. Uma função comum dá a posição da cintura nas portas, no capô e na base dos vidros. O teto tem uma região de apoio quase plana no centro, com caimento nas bordas.

A cabine inclui encostos, apoios de cabeça, painel, instrumentos, espelhos, volante, cinto e motorista. As faces têm perfis contínuos da sobrancelha ao queixo, cavidades orbitais e iluminação própria da cabine. A cabeça acompanha a direção do carro. Os dedos envolvem o aro inclinado do volante e acompanham o giro. A rotação diminui no antebraço, até se anular no cotovelo. A pinça acompanha o esterçamento da roda dianteira e mantém a orientação em relação ao eixo enquanto o disco gira.

As instâncias compartilham um material de carroceria, um de profundidade, um para as janelas e um para as sombras e luzes projetadas no asfalto. As quatro formas dos vidros usam malhas de mesma topologia e um único envio transparente. O modelo da instância escolhe posições e normais previamente calculadas. Nos vidros traseiros da área de carga do furgão, a superfície refletiva é opaca.

A pintura, as ligas, a borracha, os vidros e as lentes têm respostas diferentes à luz. O cenário fornece o mapa de ambiente. Uma projeção aproximada do horizonte do porto complementa o reflexo conforme mudam o ponto de vista e a posição do carro. A película e a chuva suavizam os contornos desse reflexo. A vigia traseira mostra filamentos de desembaçador de perto. As gotas aderem às coordenadas locais da carroceria. As palhetas seguem a curvatura do para-brisa e da vigia do compacto. O traçado das áreas limpas da chuva acompanha a posição e a fase de cada palheta. As lanternas reagem à frenagem, as setas anunciam as curvas e a projeção no asfalto depende da chuva e da noite.

Com qualidade Alta ou Ultra, a iluminação local usa a altura dos prédios, um tom por fachada, possíveis vitrines no térreo e a posição das lâmpadas dos postes. A frota gera esse mapa de 256 × 256 texels uma vez por cidade. Cada amostra corresponde a 1,5 m de rua. A projeção consulta a vizinhança na direção do reflexo e acrescenta a luz do poste sob o qual o veículo passa. É uma aproximação estática das fachadas. Pessoas e carros próximos ficam fora do reflexo. O efeito cai suavemente até 28 m e desliga com efeitos reduzidos. Os faróis projetam dois focos próximos que se alargam e se sobrepõem com a distância.

O ritmo de cada limpador depende da placa. A posição das palhetas na chapa, o desenho da sombra e os arcos limpos no vidro usam o mesmo relógio. Em cada ponto da área varrida, a água volta conforme o tempo desde a última passagem. Duas escalas de gotas aderem ao vidro, formam rastros e alteram os reflexos a até 13 m. Com efeitos reduzidos, as gotas ficam estáticas e a limpeza média do arco permanece constante.

## Pouso e suspensão

Ao pousar, Íris comprime o lado do carro onde apoiou as botas. A velocidade vertical do impacto, a distância ao centro e a rigidez de cada modelo determinam a resposta. Ao subir pela lateral, o peso passa das luvas para os pés. O salto dá um último impulso e a carroceria volta ao repouso. Os pneus permanecem no pavimento. Há um limite de curso nas quatro caixas de roda, inclusive quando o veículo freia em curva.

Três molas amortecidas a 120 Hz controlam a altura e a inclinação em dois eixos. A cada quadro, a carroceria, seus vidros e sua sombra recebem a mesma pose interpolada. O ponto de apoio da personagem acompanha a transformação da carroceria em três dimensões. Ao sair, o deslocamento visual desaparece em cerca de 90 ms, sem afetar a velocidade física do salto.

Para acomodar uma bota em cada lado do teto curvo, `src/traffic/roof.ts` lê os triângulos de cada carroceria próxima na criação da frota. A grade tem espaçamento de 12,5 mm, usa um byte por altura e ocupa 99.054 bytes para os quatro perfis juntos. A animação interpola as alturas sob as duas botas. O letreiro, o capô e as caixas mantêm seus próprios apoios. A inclinação e o ajuste das botas ficam na apresentação, sem mover o controlador ou alterar os testes de colisão.

## Pneus sob chuva

A roda em movimento espalha pequenas gotas e uma névoa rente à pista. A direção de cada gota segue a tangente da parábola projetada na câmera. As rodas traseiras deixam um rastro mais longo. O material de sombra no chão desenha também essas partículas e conserva o canal de umidade usado pelos reflexos. Para observá-las, escolha chuva e acompanhe o furgão pela lateral.

O efeito cresce com a chuva e a velocidade acima de 1,25 m/s, suaviza com a distância e desaparece aos 27 m. Os níveis Médio, Alto e Ultra usam até 4, 8 e 12 partículas por pneu. Em piso seco, com efeitos reduzidos ou no nível Baixo, o desenho do asfalto envia apenas os dois triângulos da projeção. Isso também ocorre quando nenhum carro próximo tem velocidade para gerar borrifo.

## Orçamento de desenho

A distância da câmera determina a malha. A troca de volta ocorre 2,4 m depois do primeiro limite e 4,1 m depois do segundo, para evitar oscilações no mesmo lugar. A simulação mantém a posição dos veículos fora da área visível.

| Qualidade | Detalhe máximo até | Detalhe de rua até | Silhueta até |
| --- | ---: | ---: | ---: |
| Baixa | 9 m | 25 m | 73 m |
| Média | 13 m | 34 m | 100 m |
| Alta | 17 m | 43 m | 134 m |
| Ultra | 20 m | 52 m | 161 m |

| Triângulos por carroceria | Próxima | Rua | Silhueta |
| --- | ---: | ---: | ---: |
| Compacto | 40.188 | 4.478 | 528 |
| Táxi | 39.822 | 4.494 | 552 |
| Furgão | 43.536 | 5.074 | 564 |
| Picape | 42.720 | 4.906 | 544 |

Os quatro perfis em três faixas geram doze lotes de carroceria. Os vidros acrescentam 1.088 triângulos por carro nas duas primeiras faixas. Um retângulo de dois triângulos por veículo próximo projeta luzes e sombras de contato no piso. Os lotes vazios ficam ocultos. Há no máximo 14 envios por passe principal da frota.

Para comparar as três malhas sob a mesma câmera, use `node tools/traffic/preview.mjs fleet-faixas studio angles=frente,rua,longe`. Nesse modo de inspeção, apenas a seleção da malha recebe uma distância artificial.

O teste de cobertura usa 1.056 posições espaçadas em dez metros sobre a cidade, com a câmera a 1,6 m do chão em Ultra. Na distribuição inicial dos 49 veículos, a frota submeteu em média 53.088 triângulos e 8,6 lotes por posição, com máximo de 132.878 triângulos. A contagem considera os lotes enviados, inclusive quando parte da geometria está atrás da câmera. O máximo observado foi de 12 lotes. O passe de sombras fica fora dessa contagem.

Sob chuva intensa, nas mesmas posições em Ultra, a média subiu de 53.088 para 54.102 triângulos, com máximo de 134.606. A média continuou em 8,6 lotes. A faixa de índices enviada ao renderizador controla a quantidade de partículas.

A revisão `750e512` enviava 53.797 triângulos e 8,6 lotes em média nas mesmas 1.056 posições em piso seco. As matrizes, índices e atributos dos lotes de todos os níveis passam de 8,23 MiB para 8,14 MiB, contados pelos tamanhos dos vetores tipados. Esse valor inclui malhas ocultas e exclui programas, texturas, mapas de sombra e outros recursos do renderizador. A folha de grafismos em RGBA de 1024 × 1024 usa 4 MiB em resolução integral e cerca de 5,33 MiB incluindo as versões reduzidas para filtragem à distância. O mapa de luz local em RGBA ocupa mais 256 KiB.

## Custo de renderização

Ensaio local no Chrome com WebGL 2, ANGLE e Direct3D 11, em uma GeForce RTX 3070 Laptop. A resolução foi de 1920 × 1080 em Ultra. As duas versões usaram os mesmos 49 carros, trajetos, posições iniciais, iluminação, câmera e clima. O teste ocultou a cidade, a personagem e as outras malhas. O temporizador mediu apenas o desenho da frota e suas sombras, sem pós-processamento.

Em cada vista, o ensaio alternou a ordem das duas versões. Após 88 quadros de aquecimento, o navegador coletou 144 amostras por versão. Cada amostra contém oito renderizações consecutivas, divididas por oito para reduzir a influência do relógio variável da GPU. Os percentis descrevem esses lotes. A experiência completa de jogo também depende da cidade, da personagem, dos efeitos e da resolução.

### Remodelagem dos quatro veículos

| Câmera | Antes, mediana | Remodelagem, mediana | Antes, p95 | Remodelagem, p95 |
| --- | ---: | ---: | ---: | ---: |
| Avenida, vista elevada | 0,086 ms | 0,089 ms | 0,511 ms | 0,550 ms |
| Compacto em primeiro plano | 0,157 ms | 0,193 ms | 0,373 ms | 0,234 ms |
| Furgão sob chuva | 0,183 ms | 0,231 ms | 0,214 ms | 0,259 ms |

Nos três enquadramentos, a mediana aumentou de 0,003 a 0,048 ms. A diferença foi maior junto ao furgão sob chuva. Os valores variam com a frequência da GPU e a atividade do sistema. Em um ensaio separado com a câmera parada, a atualização da frota na CPU levou 0,0162 ms por passo em Ultra, mediana de cinco lotes com 1.200 passos.

### Suspensão e borrifos

Três repetições do mesmo ensaio compararam a revisão `14a1a08` e os efeitos de carga e chuva. Os intervalos mostram a menor e a maior mediana de cada conjunto de 144 amostras. As duas versões enviaram dez lotes em cada enquadramento.

| Câmera | Revisão `14a1a08` | Com suspensão e borrifos |
| --- | ---: | ---: |
| Avenida, vista elevada | 0,087–0,097 ms | 0,088–0,097 ms |
| Compacto em primeiro plano | 0,193–0,201 ms | 0,193–0,201 ms |
| Furgão sob chuva | 0,234–0,237 ms | 0,235–0,239 ms |

Na comparação de cada par de medições, o aumento de mediana ficou entre zero e 0,002 ms. O p95 variou bastante nas duas versões. Na vista do furgão ficou entre 0,258 e 1,175 ms na anterior e entre 0,261 e 1,064 ms na nova. Os tempos acima são do passe da frota na GPU. A amostragem dos pés na CPU e a animação de Íris ficam fora desse ensaio.

### Pintura, chuva nos vidros e iluminação de rua

A referência `750e512` já inclui suspensão, contato das botas e borrifos dos pneus. Dois ensaios com as novas pinturas, a chuva nos vidros, os faróis e os reflexos de fachada mediram as medianas abaixo. O aparelho enviou dez lotes por vista em ambas as versões.

| Câmera | Revisão `750e512` | Com grafismos, vidros e luz local |
| --- | ---: | ---: |
| Avenida, vista elevada | 0,088 ms | 0,095 ms |
| Compacto em primeiro plano | 0,193–0,197 ms | 0,217–0,219 ms |
| Furgão sob chuva | 0,237–0,239 ms | 0,270–0,274 ms |

A diferença pareada de mediana ficou entre 0,007 e 0,035 ms. O p95 variou entre 0,215 e 1,596 ms na referência e entre 0,257 e 0,601 ms com as mudanças, considerando todas as vistas e repetições. Esses percentis oscilaram bastante no mesmo computador. O ensaio isola o tempo da frota na GPU e não mede a taxa de quadros do jogo.

Em etapas separadas, os grafismos e as gotas acrescentaram entre 0,009 e 0,014 ms à mediana da referência. O protótipo de iluminação acrescentou até 0,015 ms à versão com os grafismos e as gotas. Depois desse ensaio, os dois feixes ganharam um foco de luz junto a cada farol. A tabela já inclui esses focos.

## Verificação

Execute na raiz do projeto, após instalar as dependências.

- `node --import tsx --test tests/traffic*.test.ts` verifica condução, carona, curvas, saltos, colisões, dimensões, triângulos, normais, posição dos vidros, varredura das palhetas, altura de contato dos pés, compressão e retorno da carroceria, ativação dos borrifos, pinças, placas, trocas de nível de detalhe e descarte de recursos.
- `node tools/traffic/ride.mjs` usa o jogador e os controles do jogo para embarcar, permanecer sobre o teto numa curva e saltar para a calçada.
- `node tools/traffic/preview.mjs fleet-rua` produz 14 vistas com a frota em movimento, inclusive chuva, noite e pouso. As imagens vão para `output/traffic/fleet-rua`.
- `node tools/traffic/preview.mjs fleet-modelos studio` produz dez vistas fixas de cada veículo na mesma rua. Para focar duas vistas de dois modelos, acrescente `only=compacto,taxi angles=frente,lateral`. O argumento `angles=rosto,maos,retrato,vigia,limpadores` seleciona as vistas de detalhe para inspecionar os condutores e as palhetas.
- `node tools/traffic/preview.mjs fleet-pintura studio variantes only=furgao,taxi angles=lateral,teto` mostra as quatro variantes de cada serviço. Para comparar as duas portas e os três níveis de detalhe, use `angles=lateral,lado-direito,lado-rua,lado-longe`.
- `node tools/traffic/preview.mjs gpu height=1080` mede o passe isolado com o temporizador do WebGL 2. O navegador precisa expor `EXT_disjoint_timer_query_webgl2`. O ensaio exclui o pós-processamento e as demais malhas da cidade.
