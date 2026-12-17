# Oclusão local no Ultra

O contato entre o piso e a bilheteria da estação é um caso útil para observar o efeito. A parede à frente pode estar mais distante da câmera do que o piso e ainda bloquear parte da luz ao redor da quina. A versão Ultra estima o quanto os vizinhos ocupam o hemisfério acima de cada superfície.

## Desenho

[Film](../src/render/film.ts) usa a profundidade já resolvida da cena HDR depois do MSAA. [LocalOcclusion](../src/render/occlusion.ts) desenha um triângulo de tela com metade da largura e da altura, arredondadas para cima. A textura RG16F guarda a oclusão e a profundidade linear. São cerca de 1,98 MiB em 1920 × 1080 e 7,91 MiB em 3840 × 2160. O passe usa um alvo sem MSAA e sem profundidade própria. A geometria da cidade é desenhada uma vez para a vista principal.

Cada eixo usa o vizinho com profundidade mais próxima para reconstruir a normal. O cálculo testa três alcances em seis direções e guarda o maior bloqueio por direção. Existem quatro orientações complementares por bloco de 2 × 2. O padrão não muda com o tempo. O raio nominal de 55 cm é projetado pela câmera e limitado nos enquadramentos muito próximos. A oclusão diminui entre 27 e 48 m. A composição combina quatro amostras ponderadas pela compatibilidade de profundidade.

A intensidade diminui em cores claras para proteger emissivos e faíscas. Os reflexos de piso e o brilho difuso entram depois. Chuva, rastro de água e partículas transparentes não escrevem profundidade e por isso não geram novos contatos. Como a cor já foi composta na cena, uma transparência fraca ainda pode receber parte da atenuação do fundo. Só a geometria visível pode ocluir. O método não estima o bloqueio de luz por um telhado inteiro fora da câmera.

O filtro reduz a contribuição de objetos que avançam de 11 a 54 cm em relação ao ponto observado. Um objeto encostado na parede ainda pode sombreá-la. A máscara usa a profundidade resolvida por pixel, sem acesso às quatro amostras individuais do MSAA. Durante o movimento, o contato em barras muito finas pode enfraquecer quando elas ficam menores que a grade de amostragem. Como não há histórico, uma troca de câmera ou uma viagem não reaproveita a sombra da vista anterior.

O provador e o perfil Alto conservam o cálculo anterior. No Médio, no Baixo e no caminho direto sem suporte a HDR, o novo passe permanece inativo. O aquecimento inicial da cidade no Ultra já desenha o novo passe. A prévia do mapa usa sua própria câmera e restaura a cena pausada. A captura redimensiona o alvo junto com o restante da composição e o devolve ao tamanho de jogo.

## Verificação

`node --import tsx --test tests/occlusion.test.ts` verifica o número de passes, os perfis, o descarte, o enquadramento deslocado e a passagem por retrato e 4K.

`node tools/occlusion.mjs --timing` captura pares no Chrome em 1080p sem avançar a simulação entre os dois métodos. As opções `--4k`, `--portrait` e `--720` mudam a resolução. Para uma prova curta, use `node tools/occlusion.mjs --timing bilheteria salao temporal`. A pasta `output/occlusion` contém os pares e os relatórios. O índice zero de `gpuMs` é o cálculo anterior e o índice um é o novo. Os tempos abrangem o desenho do quadro inteiro na GPU.

Para julgar a arte, compare a base de azulejos da bilheteria, o rodapé da coluna no salão, os degraus em `escada` e a descarga junto às botas em `pulso`. A simulação permanece parada durante as duas capturas. O teste de repetibilidade compara o canal de oclusão calculado duas vezes sobre a mesma profundidade resolvida. Em seguida o teste sintético desenha um piso, uma parede a 7 m e uma placa 80 cm à frente da parede. Ele exige bloqueio na quina e rejeita manchas no piso livre e junto à silhueta da placa.

Na GeForce RTX 3070, com Chrome, Ultra e MSAA 4×, cada vista recebeu 24 quadros de aquecimento e 96 amostras por método, intercaladas em blocos de seis. O cronômetro usa `EXT_disjoint_timer_query_webgl2`. A diferença indicada é a mediana do método novo menos a mediana do anterior, calculada separadamente por vista. Variações pequenas incluem ruído da medição. Estes números não estimam a taxa de quadros durante a simulação ou o custo em outras placas.

| Resolução | Vistas | Diferença de tempo na GPU |
| --- | ---: | ---: |
| 1920 × 1080 | 10 | −0,060 a +0,157 ms |
| 3840 × 2160 | 4 | −0,399 a +0,199 ms |
| 813 × 1445 | 4 | −0,112 a +0,054 ms |

Em 4K foram medidas as vistas `bilheteria salao temporal rua`. Em retrato foram `bilheteria temporal telhado pulso`. Nas três resoluções, a máscara sintética registrou entre 17,9% e 18,3% de oclusão média a 6–15 cm da parede, com zero no piso livre e no contorno da placa. Os valores são da máscara antes da composição e da exposição da câmera. A repetição sobre a mesma profundidade produziu o mesmo valor em cada pixel da máscara nas 18 vistas.
