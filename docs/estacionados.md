# Estacionados de Porto Âmbar

A frota tem 50 automóveis, 17 furgões de serviço e 15 ônibus da linha 05 Maré. As carrocerias são originais, modeladas em TypeScript em metros. As placas de Porto Âmbar, a pintura municipal e os anúncios dos comerciantes usam o atlas original da cidade. A vela de duas cores no radiador é um emblema desenhado em geometria. Cada vaga ganhou um registro exclusivo de três dígitos, derivado do identificador existente e desenhado sobre a faixa inferior da placa. Nenhum modelo, marca real, textura externa ou licença nova foi incorporado.

## Forma e circulação

Cada vaga continua definida no gerador da cidade. A montagem em `fixtures.ts` chama `parkedVehicle` com a posição, as dimensões e o identificador existentes. O eixo local longitudinal positivo aponta à frente. O lado negativo transversal olha para a calçada. Os faróis, as lanternas e o campo de iluminação seguem o mesmo sinal de faixa. Assim, as duas portas sanfonadas do ônibus ficam do lado de embarque.

- `vehicle-shape.ts` define seções de carroceria, projeção sobre os para-choques e os recortes arredondados.
- `vehicle-body.ts` cobre caixas de roda escavadas, saias, capô, ombro da carroceria, cabine, pneus e cubos. Os arcos e o piso inferior são separados para manter o vão entre banda de rodagem e chapa.
- `vehicle-fascia.ts` acompanha as superfícies curvas com grelhas, projetores, iluminação de posição, retrorrefletores, emblema, recortes e placas.
- `vehicles.ts` monta os vidros abaulados, puxadores, limpadores, retrovisores, portas e acabamentos próprios dos ônibus e das entregas.
- `vehicle-finish.ts` dá verniz à pintura e simula reflexos do horizonte e a paralaxe dos assentos em vidro opaco. Não exige outro alvo de renderização. Os vidros são uma aproximação visual e as cabines permanecem fechadas.

Os carros, furgões e ônibus conservam respectivamente 1,50 m, 2,30 m e 3,10 m de altura física. Rodas apoiadas no zero e tetos na altura do colisor são verificados nos 82 veículos. As duas laterais de cada um passam pelo controlador de movimento a 120 Hz, em aproximações pelo asfalto e pela calçada. Os colisores continuam prismas inteiros. Nas extremidades rebaixadas, especialmente no capô, o apoio é o do teto. Espelhos e frisos são decorativos. O relevo técnico do teto do ônibus chega a 8,2 cm acima do apoio.

## Geometria e materiais

A malha indexada `Batch.surface` usa uma grade com tangentes centradas para normais compartilhadas. Há uma quebra de normal em cada painel. A coordenada U continua reservada ao atlas e à visibilidade dos cabos. V abaixo de −1,5 no ladrilho liso distingue os acabamentos automotivos. O shader usa a parte fracionária de V para amostragem e preserva o alfa opaco que protege a máscara de poças. Os acabamentos automotivos não aparecem nas outras geometrias dos setores estáticos conferidos por `tools/estacionados-cpu.ts`.

Os três níveis da cidade são aditivos. No Ultra, a camada intermediária acompanha a mobília a 170 m e a fina a 83 m. Em Alta, os alcances são 113 m e 50 m. O cálculo usa a distância ao retângulo do setor e a histerese existente. Só as camadas permanente e intermediária entram na sombra. As superfícies de perto ficam fora do passe de profundidade das sombras.

## Verificação

```powershell
npm run check
node --import tsx --test tests/city.vehicle.test.ts tests/city.geometry.test.ts
node --import tsx tools/motion/climb.ts
node --import tsx tools/estacionados-cpu.ts
node tools/estacionados-views.mjs --label=final --sample
node tools/estacionados-views.mjs --label=controle --sample --empty hatch onibus rua
node tools/estacionados-views.mjs --label=completa --sample hatch onibus rua
```

O controle `--empty` omite a escrita dessas malhas apenas na instância de avaliação do Vite. Preserva os volumes físicos, reflexos de rua, campo de contato e trânsito em movimento. Use os mesmos nomes e a mesma ordem de cenas nos dois casos. A leitura de um pixel após desenhar inclui o custo de sincronização com a GPU. O valor medido é o tempo de desenho de uma vista congelada. O cálculo da simulação e a espera pela próxima apresentação ficam fora da medição.

## Resultados em 17 de dezembro de 2026

O verificador de tipos passou, assim como os 137 testes de cidade e movimento. O ensaio específico chegou ao teto em 164 de 164 entradas pelas laterais. A varredura geral de escalada chegou pelas quatro faces de todos os veículos, com 328 êxitos e nenhuma partida obstruída.

| Malha nos 64 setores | Triângulos armazenados | Bytes adicionais sobre o controle |
| --- | ---: | ---: |
| Permanente | 102.976 | 2.844.912 |
| Intermediária | 117.792 | 3.846.304 |
| Detalhes | 382.128 | 10.799.032 |
| Total | 602.896 | 17.490.248 |

Nenhum setor precisou de índice de 32 bits adicional nem de lote extra. Os 16,68 MiB incluem índices e atributos dos três níveis antes do descarte por distância. A versão inicial usava 1.756.964 bytes e 50.906 triângulos. A variação é de cerca de 15,00 MiB. A maior parte do acréscimo fica no nível de detalhe. No enquadramento de perto, cada automóvel tem de 7.368 a 7.484 triângulos, cada furgão de 7.024 a 7.068 e cada ônibus de 7.404 a 7.452.

### Renderização

Chrome em modo headless, ANGLE D3D11, RTX 3070 Laptop, Ultra, 1600 × 900, resolução dinâmica desligada. Para cada cena, foram 12 desenhos de aquecimento e 80 medidos por execução. As colunas mostram as medianas em milissegundos na ordem real das execuções. A diferença compara a média das duas medianas com frota à média das duas sem frota.

| Vista | Completa 1 | Vazio 2 | Vazio 3 | Completa 2 | Diferença |
| --- | ---: | ---: | ---: | ---: | ---: |
| Automóvel do mercado | 5,30 | 4,90 | 5,40 | 5,30 | +0,15 |
| Ônibus | 5,10 | 4,70 | 4,70 | 4,50 | +0,10 |
| Rua em terceira pessoa | 5,50 | 5,00 | 4,90 | 4,70 | +0,15 |

O tempo oscilou entre execuções, com percentil 90 de até 10,5 ms no mercado incluindo a rodada com frota e de até 10,4 ms no controle. As diferenças entre as medianas são pequenas diante dessa oscilação. Para conferir os números brutos, use os arquivos `views.json` das pastas `completa-1`, `vazio-2`, `vazio-3` e `completa-2` dentro de `output/estacionados`. Depois dessas quatro medições, o recorte da tampa do tanque foi trocado por um anel de 14 lados, com oito triângulos adicionais por automóvel. As contagens de geometria na tabela já incluem esse ajuste.

### Registro visual local

`output/estacionados/antes` conserva a primeira rodada com as peças anteriores. `output/estacionados/entrega` registra 34 vistas da revisão final. As comparações mais claras são `sol.jpg`, `arco.jpg`, `nariz.jpg`, `compacto.jpg`, `motor.jpg`, `portas.jpg`, `onibus-noite.jpg`, `teto.jpg` e `rua.jpg`. Algumas vistas de detalhe só existem na pasta de entrega. Carros em movimento e pedestres também evoluíram durante a produção. A comparação de custo acima usa exclusivamente as quatro execuções pareadas, feitas com a mesma revisão do trânsito.
