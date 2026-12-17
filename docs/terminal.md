# Terminais e navegação de Porto Âmbar

## Orientação

Os cais N1, L2 e O3 correspondem aos terminais Norte, Leste e Oeste. As faixas de serviço ocupam os corredores livres entre as pilhas e os retângulos em marfim demarcam seus cantos. Nos guindastes, as duas colunas de setas douradas junto às escadas identificam as faces externas em ±Z. Esse é o lado pelo qual se alcança a plataforma intermediária e, depois, a passarela superior.

As referências de navegação dos três cargueiros são Vento Norte, Estrela do Sul e Alvorada. A proa aponta para +X. A luz de boreste é verde em +Z e a de bombordo é vermelha em −Z. Luzes brancas marcam a popa e o mastro. A iluminação de convés e os faroletes dos cais usam a emissão já controlada pela chuva e pela noite.

## Construção

As dimensões e as posições vêm de `src/city/port.ts`. Em `bay.ts` os fechos das portas assentam entre as travessas e as faces externas permanecem dentro do comprimento de 6,12 m da pilha. Cada silo tem 48 segmentos, faixa curva de identificação, tubulações e costuras na cobertura.

`cargo.ts` desenha em uma única folha de 2048 × 1024 as seis pinturas de contêiner, chapas de casco, letreiros, números, placas dos silos e venezianas. Quatro algarismos reutilizáveis formam os números de série de cada volume. A camada de pintura recebe sombras em um único lote por terminal e um para os três cargueiros. Os corpos estruturais projetam as sombras e são refletidos na água. As geometrias filhas são liberadas junto às principais. O material e sua textura são liberados junto ao material da cidade.

`cargoDeck.ts` calcula a distância ao contorno dos apoios ao montar o cais. O gradiente de contato fica nas cores dos vértices do concreto. As coordenadas continuam em escala mundial para preservar o alinhamento das juntas, o relevo e o brilho da chuva. Esse cálculo ocorre uma vez, sem nova etapa por quadro.

## Verificação em Ultra

Foram comparados 21 enquadramentos antes e depois no Chrome, com a mesma câmera e o mesmo estado de jogo em cada par. A comparação inclui os dois patamares de escalada, o convés, a superfície da água, a iluminação noturna e a chuva.

Em seis enquadramentos, o cronômetro WebGL mediu o desenho da cena inteira em uma GeForce RTX 3070 a 1920 × 1080. Foram 128 amostras por variante após aquecimento, em blocos alternados de oito quadros.

| Cena | Mediana anterior | Mediana final | Chamadas adicionais |
| --- | ---: | ---: | ---: |
| Contêineres | 1,908 ms | 2,142 ms | 2 |
| Silos | 1,359 ms | 1,550 ms | 1 |
| Pés do guindaste | 1,776 ms | 1,911 ms | 2 |
| Cargueiro ao pôr do sol | 1,493 ms | 1,540 ms | 2 |
| Cargueiro à noite | 1,432 ms | 1,513 ms | 2 |
| Centro | 2,272 ms | 2,274 ms | 2 |

O conjunto de terminais, boias e cargueiros passou de 54.772 para 116.738 triângulos antes do descarte por câmera. A textura compartilhada ocupa cerca de 10,7 MiB com os níveis de redução. As medianas acima medem tempo de GPU em vistas fixas. O carregamento inicial, a simulação e as oscilações da taxa de quadros em movimento exigem medições próprias.
