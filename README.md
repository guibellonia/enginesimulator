# Unlimited Speed

**Jogue agora: <https://enginesimulator-ten.vercel.app>**

Jogo de corrida em pixel art em cima de um simulador de som de motor por **modelagem
física**, rodando no navegador, a gasolina e a diesel. Não há nenhuma amostra gravada nem oscilador
gerando o timbre do motor: o som nasce de pulsos de pressão propagados numa rede
de guias de onda digitais que representa o escapamento de verdade. Os únicos tons
são os assobios do turbo, e eles tremem e respiram como no turbo de verdade.

## Como rodar

```
python server.py            # abre http://localhost:8000
python server.py 8123       # outra porta
```

No Windows, `start.bat` faz o mesmo com dois cliques.

A página **precisa** ser servida por HTTP. Por `file://` o navegador bloqueia o
carregamento do módulo do AudioWorklet e não sai som.

Depois de abrir: clique em **Habilitar áudio**, ligue a **Ignição** e clique em
**Partida**.

## Controles

| Tecla | Ação |
|---|---|
| `W` / `↑` | acelerador (segure) |
| `S` / `↓` | freio (segure) |
| `P` | partida (segure) |
| `I` | ignição liga/desliga |
| `Q` / `E` | desce / sobe marcha |
| `N` | neutro |
| `1`–`6` | marcha direta |
| `B` | estourar o escapamento |
| `M` | abrir o catálogo de motores |
| `C` | customizar o interior |
| `D` | abrir ou fechar o dinamômetro |
| `T` | abrir ou fechar o cronômetro |
| `V` | entrar ou sair do street view |
| `G` | no aparelho aberto: iniciar ou cancelar |
| `Esc` | cancela a medida; de novo, fecha o aparelho |

Os dois pedais também respondem ao mouse: arraste para dosar a pressão, como um
pedal de verdade.

### Controle de Xbox

Funciona com o do 360, One e Series, e com outros que o navegador reconheça no mapa
padrão. É só conectar e apertar um botão. O rodapé troca os atalhos sozinho.

| Botão | Dirigindo | No catálogo |
|---|---|---|
| `RT` / `LT` | acelerador / freio, dosados | |
| `RB` / `LB` | sobe / desce marcha | próxima / anterior marca |
| `A` | partida (segure) | escolhe o motor |
| `Start` | ignição | |
| `X` | estourar o escapamento | ouve uma amostra |
| `Y` | neutro | |
| `Back` | abre o catálogo | fecha (`B` também) |
| `R3` | customizar o interior | |
| `◄` / `►` | dinamômetro / cronômetro | |
| `L3` | inicia ou cancela a medida | |
| direcional `▲` | entra no street view | |
| direcional ou analógico | | anda na lista |

Ele vibra a cada batida no corte, a cada estouro e na partida. O navegador só libera
o som depois de um gesto na página: se o controle não contar, dê um clique.

## Como o som é feito

O caminho do sinal é o mesmo caminho do gás:

```
combustão → pulso de blowdown → primário do coletor (delay bidirecional)
   → junção de scattering → [turbina] → tubo → abafador → ponteira aberta
```

Pontos que fazem a diferença entre "som de motor" e "som de sintetizador":

- **O pulso é gerado no domínio do ÂNGULO do virabrequim**, não do tempo. Como
  consequência física, a duração do pulso encolhe sozinha conforme o giro sobe e
  o timbre "aperta" naturalmente.
- **As delay lines são bidirecionais** e a junção do coletor usa scattering de
  N+1 portas de mesma impedância, então as reflexões voltam para os cilindros
  como num escapamento real. É daí que vem a sonoridade de tubo.
- **A parte aguda não é ruído estocástico.** A literatura de auralização é
  explícita quanto a isso: tratar o agudo como ruído branco é o que faz síntese
  de motor soar como vento. Aqui a admissão é ruído de banda estreita aberto
  pelos eventos de válvula, e o ruído de fluxo é modulado pelos próprios pulsos.
- **O trem de válvulas é um impacto**, não um sopro: um estalo de fração de
  milissegundo, e nenhum igual ao outro (ver *Trem de válvulas*).
- **Escapamento duplo** (`exhaust.banks: 2`) dá a cada bancada a sua própria
  linha. Num V8 crossplane cada ponteira recebe pulsos a 90-180-180-270 graus
  em vez de 90 em 90 — é exatamente isso o ronco de V8.

### Oficina

A barra **Oficina**, embaixo da tela, abre o motor em 3D. Dá para girar com o mouse, aproximar com a
roda, tocar numa peça e trocá-la com o motor ligado: o som abaixa por 40 ms, a peça entra e ele
volta, sem perder giro nem marcha. Há receitas prontas, curva de potência contra o original e
**Meus motores**, guardados no navegador.

**Fechar o motor** mostra o carro como ele é; aberto, ele é serrado ao meio, com pistões, válvulas e
engrenagens andando. **Ampliar** dá a tela inteira ao motor.

Cada peça tem dois lados. **Peça** é o que ela faz, e muda o som. **Visual** é como ela aparece, e não
muda nada no som:

- **Marca**: 116, cada uma só nas peças que faz (Valvetronic, Akrapovič, HKS, GReddy, Tomei, Garrett,
  Turbosmart, K&N, FuelTech, NGK...). A marca traz o acabamento dela, e às vezes a forma: o abafador
  da Valvetronic ganha a borboleta com o motorzinho, o filtro da HKS vira cogumelo. Um botão usa a
  mesma marca em tudo que ela faz.
- **Acabamento**: inox, titânio queimado, fibra de carbono, escovado, cromado, cerâmica, anodizado,
  cinco tipos de pintura.
- **Cor** da peça e das letras.

Só o nome das marcas é usado, escrito com letras comuns; nenhum logotipo foi copiado. A aparência fica
guardada por motor, e vai junto quando se salva em **Meus motores**.

- `js/setup/parts.js`: o catálogo de peças. Cada opção é uma função que mexe no perfil. Para criar uma
  peça ou receita, é só aqui.
- `js/setup/looks.js`: acabamentos, marcas, o que cada peça aceita e a cara de fábrica de cada motor.
  Para criar uma marca, é só aqui.
- `js/setup/engine3d.js`: monta e anima o motor a partir do perfil (câmera lenta de 1/25, na ordem de
  ignição real): em linha, V, boxer, refrigerado a ar, rotativo e diesel.
- `js/setup/geo.js`: as formas. `js/setup/stage.js`: o renderizador WebGL2 próprio, sem biblioteca.
  Sem WebGL2, entra o corte em 2D de `cutaway.js`.

Por que o 3D é leve: tudo que não se mexe é um lote só, desenhado de uma vez; o que se mexe são
cópias, um desenho por tipo de peça; a cor é uma linha numa tabela da placa, e por isso trocá-la é
instantâneo; quem serra o motor é a placa, e abrir ou fechar não remonta nada; parado, não redesenha.
Se o computador não der conta, reflexo, sombra de contato e brilho saem um por vez.

### Dinamômetro e cronômetro

Dois tablets no rodapé, ao lado da Oficina. Nenhum lê o resultado da ficha: os dois medem a
física que está rodando no `AudioWorklet`, com atraso do turbo, troca de marcha e pneu.

- **Dinamômetro**: automático. Prende o carro nos rolos, dá partida se preciso, sobe até a
  marcha mais perto de 1 para 1 e pisa fundo; os rolos seguram o giro num ritmo constante
  (uns 9,5 s até o corte). Sai com potência e torque contra o giro, potência nas rodas, perda,
  mistura, pressão, velocidade nos rolos, correção pela sala (DIN 70020) e a comparação com
  outra puxada, para ver o que uma peça mudou. A leitura treme um pouco e duas puxadas diferem
  em até meio por cento, como numa célula de carga.
- **Cronômetro**: marca 0–60 a 0–300, 80–120, 100–200, 18, 201, 402 e 1000 m. No **automático**
  há semáforo e piloto: larga no giro certo e troca quando a próxima marcha empurra mais. No
  **manual** você dirige: parou, armou; andou, está valendo. O desconto de 1 pé imita a pista.
- **Imagem e vídeo**: o filme é gravado enquanto a medida acontece, com o som, a 60 quadros
  por segundo, em MP4 (Chrome e Edge) ou WebM. Nada sai do computador.
- **Visuais**: cinco para o dinamômetro (o padrão é o notebook do filme de 2001) e quatro para
  o cronômetro. Um visual é uma função em `dyno-skins.js` ou `timer-skins.js` que desenha a
  tela inteira a partir do mesmo estado.

**Aderência.** `js/engines/traction.js` diz com quais rodas cada carro empurra e quantos g elas
seguram. Acima disso a força é limitada, como faria o controle de tração ou o pé de quem dirige.
Também contam agora quem dirige, a inércia das rodas e a perda da transmissão ao acelerar. Com
isso os 402 m ficaram a até 5% dos publicados para os carros de verdade, e o 0 a 100 e o 0 a 200
a até 14% (fora o 0 a 200 de quem mal chega nessa velocidade). `tools/track-test.mjs` confere
os 28 que têm número de referência.

### Street view

Uma estrada reta de quatro faixas, vista de lado, em pixel art. Os relógios são os do interior
escolhido, os pedais são os do painel, e quem move o carro é a mesma física de sempre: o que
se ouve, o que o ponteiro marca e o que passa na janela são a mesma conta.

| Tecla | Controle | No street view |
|---|---|---|
| `↑` `↓` | `▲` `▼` ou analógico | troca de faixa |
| `W` `S` | `RT` `LT` | acelera e freia |
| `Q` `E` | `LB` `RB` | marcha (passa para o câmbio manual; `L3` volta ao automático) |
| `G` | `R3` | garagem |
| `L` | `◄` `►` | muda de lugar: Arizona, Tóquio ou Rio |
| `Esc` | `B` | sai |

Na garagem, `LB`/`RB` (ou `Q`/`E`) trocam de categoria, cima e baixo escolhem a linha, os lados
mudam o valor, `X` volta a categoria ao original e `Y` sorteia.

- **Carro em camadas** (`stack.js`). Só existe o desenho de lado. Dele sai um volume: o perfil dá a
  altura, e a largura vem de uma receita. Cada altura é uma camada, um pixel acima da anterior, e
  por isso o carro vira de verdade ao trocar de faixa. Nove ângulos ficam prontos por carro.
- **Minhas montagens** (`garage.js`, `street.js`). O visual de cada carro se guarda sozinho; na aba Montagens
  dá para salvar quantas quiser com nome, visual e peças do motor juntos. Ficam no navegador
  (`rua-montagens`), e escolher uma de outro carro troca de carro.
- **Caçamba** (`bed` em `BODIES`). Na Ram, na F-1000 e no 1113 ela é oca de verdade, com fundo, parede de dentro e caixa
  de roda. Na garagem dá para cobrir com lona.
- **Escada no teto** (`rack` em `BODIES`). Rack, quatro escadas e o kit do instalador, na aba Aero, para os carros
  de rua brasileiros. O Uno novo já sai com uma, e convive com todas as outras peças.
- **Para-lamas** (`kits.js`, tabela `ARCHES` em `data.js`). O alargado não muda a forma do carro: é uma aba
  que acompanha a roda, com a claridade da lataria vizinha e no máximo metade da chapa que existe ali.
- **Farol e lanterna param no canto.** Virado, a última coluna do desenho se repete pela largura do carro, e a luz
  virava uma faixa. `ends`, em `stack.js`, troca essas alturas pela cor da lataria. Uma versão com grade, farol e
  placa próprios por carro foi testada e descartada: nesse ângulo a ponta tem 8 pixels, e ficava desconexa.
- **Aerofólios e capôs** (`solid.js`, `wing.js`, `hood.js`). São modelos em três dimensões escritos em código:
  lâmina com perfil, placa, suporte, parafuso, trama de carbono. Um pintor pequeno desenha cada um no ângulo do
  carro, com o dobro dos pixels dele, e o mesmo modelo, em 3/4, é o ícone da garagem. As asas altas têm a
  profundidade achatada: inteira, de lado, a lâmina viraria uma parede. Os de fábrica também estão aqui (`OWN`), e
  o desenho original deles é cortado do carro.
- **Peças** (`kits.js`). O que é pintado (para-lama, lip, saia, difusor) se funde na lataria em vez de ficar por cima. Nada tem posição fixa: asa, lip, saia, difusor, para-lama e escape se medem
  pelas rodas, pela saia, pela tampa e pelo capô de cada carroceria. A ponteira é a da Oficina:
  trocar na garagem muda o som, e trocar na Oficina muda o desenho.
- **Pintura** (`paint.js`). O pixel de lataria não guarda cor, só claridade. Cada acabamento é uma
  tabela de claridade para cor.
- **Rodas** (`wheel.js`). O borrão é a média do desenho no arco que a roda anda com o obturador
  aberto. Brilho, pinça e sombra não giram, e é isso que convence. A roda tem o dobro dos pixels da lataria
  (`FINE`), e a de fábrica vem recortada da folha original, em `art/aros.png`.
- **Suspensão**: só existe aqui. A carroceria sobe e desce em relação às rodas, com a traseira
  separada, cambagem, roda para fora e o mergulho do freio. Não mexe na física.
- **Rivais** (`traffic.js`, `style.js`). Cada tipo de carro tem as cores, rodas e peças que combinam
  com ele, e no máximo uma coisa chamativa. O motor é montado com peças da Oficina, e quem chega
  perto é ouvido: um segundo sintetizador inteiro toca o motor dele. Andam um pouco abaixo da
  média do jogador e dirigem de verdade: guardam distância (modelo IDM), olham quem vem atrás, dão
  seta, só mudam de faixa se couber e desistem se alguém entrar. Alguns piscam o farol querendo
  racha: só começa se o jogador emparelhar na mesma velocidade. São 1000 m até uma chegada só para
  os dois, e cada um acelera pela própria ficha. Quem vem de fora da tela acende um triângulo na
  faixa dele. `tools/street-test.mjs` simula 36 minutos de trânsito e reprova se eles baterem.
- **Rachas pegados** (`traffic.js`, `style.js`). Cada rival é preparado pelo tempo no quilômetro, e não pela
  potência: 60% andam junto com o carro que o jogador tem agora, 19% são piores, 13% melhores e 8%
  absurdos. Mexeu no motor, o próximo convite já vem acertado. Correndo, ninguém guarda distância de
  passeio: todos costuram, e só freiam para não bater. `tools/chase-test.mjs` corre 120 rachas.
- **Polícia** (`police.js`). Mustang, Corvette e G35 patrulham, com a farda de cada lugar. Se uma viatura vê
  o racha, começa a perseguição: no mínimo três carros até o fim, um fechando na frente, um de lado e um
  empurrando, e quem for avistado no caminho entra também. O trânsito cai de 5 para 3 carros. Parou, é
  preso; 95 m de todas por uns segundos, despistou. O outro corredor também pode ser preso.
- **Sirene e rádio** (`js/audio/police-audio.js`, `sons/`). Gravações CC0; créditos em `sons/LEIA.md`.
- **Lugares** (`scene.js`). Cada camada do fundo anda numa fração da velocidade. De tempos em tempos
  há um túnel, com eco de concreto no som.

A arte foi gerada por IA e convertida por `tools/street-cars.py`, `street-parts.py` e
`street-scenes.py`, que acham a grade de pixels, limpam o fundo (transparente, branco, xadrez, magenta ou cor lisa) e põem tudo na mesma escala (48
pixels por metro). Os originais ficam fora do repositório. Para criar um carro: o desenho de lado,
verde e com a frente para a direita, entra em `street-cars.py`, e uma linha em `BODIES` e outra em
`CAR_OF`, em `js/street/data.js`.

### Interior

O botão **Interior** abre um menu irmão do catálogo de motores: interiores prontos de um lado,
o painel de verdade andando em cima. **Customizar interior** troca peça por peça.

- 17 relógios, do conta-giros ao relógio de horas, em até cinco lugares no quadro e quatro
  de cada lado. Clique num relógio da prévia para trocá-lo.
- Fundo, ponteiro, aro, números, iluminação, suporte, luz de troca, quadro principal (de
  ponteiro ou de tela), materiais do painel, do console e do topo, e manopla.
- Kits prontos e **Meus interiores**, guardados no navegador. Cada interior lembra das peças.

Tudo são listas em `js/ui/dash-parts.js`: para criar um relógio, um aro ou um kit, é só ali.
`dress()` devolve um interior com a mesma forma dos de fábrica, e o resto do programa não sabe
a diferença.

Nenhum relógio mostra número inventado. `js/ui/senders.js` calcula água, óleo, mistura,
temperatura de escape, vácuo, tensão, tanque e força G a partir do giro, da borboleta e da
pressão. A única licença é o aquecimento, sete vezes mais rápido que o de um carro.

Os ponteiros são uma massa numa mola: relógio antigo passa do ponto e volta, motor de passo
vai direto (`feel`, em `skins.js`).

### Ronco

`synth.growl` (fader **Ronco**) satura de leve a faixa de 90 a 760 Hz do escape, e
`combustion.cylSpread` dá a cada cilindro uma força própria. É de onde vem o peito
do som. Em carga, a batida do diesel recua para o escape aparecer.

### Brilho do escape

- `exhaust.steepen`: em carga a frente da onda de pressão empina, e o agudo nasce
  preso a cada explosão (o "rasgado"), não como chiado por cima.
- `exhaust.open`: devolve agudo na saída, depois da rede de tubos. Não clareie os
  filtros de dentro dela: eles são o amortecimento, e sem eles os tubos cantam.
- `synth.rescues` conta quantas vezes a proteção contra erro numérico zerou o som.
  Tem de ficar em zero; `stress-tune.mjs` reprova se não ficar.

- `exhaust.octave`: onda muito forte em cano fino não é simétrica, a crista corre e o
  vale atrasa, e isso cria o dobro de cada nota. No 992 GT3 RS com escape de titânio a
  ordem 6 sai quase tão alta quanto a 3, e é ela que faz o grito.

### Montagem do escape

As montagens não são filtros: são emendas de tubos, resolvidas pela área dos canos na
mesma rede que faz o ronco. A diferença entre elas sai da conta.

- **X-pipe** (`exhaust.cross`): os quatro canos num ponto. O que as duas linhas têm em
  comum passa direto, e o que só uma tem volta. Num V8 americano as meias-ordens caem de
  10 a 20 dB: some o borbulho, o tom fica liso e parece mais agudo.
- **H-pipe**: um tubo ligando as duas de lado. No grave ele funciona como o X; no agudo a
  onda nem o percebe. Engrossa e guarda a batida.
- **Y-pipe**: as duas viram um cano maior, com uma saída só.
- **4-2-1** (`exhaust.pairs`): os tubos se juntam em dois grupos, com um cano cada, antes da
  junção final.
- **Cruzado, 180 graus** (só V8 de virabrequim cruzado): cada lado recebe uma queima a cada
  meia volta, e o V8 americano canta como um de corrida.
- **Com válvula** (`exhaust.valve`): fechada, só o grave sai; abre pelo giro ou pelo pé.

O X e o H foram conferidos [no mesmo Mustang com um e com outro](https://www.youtube.com/watch?v=0z5JEhbkeqM):
na lenta o H guarda a fila de meias-ordens entre 160 e 320 Hz e no X ela some, e o X tem de
7 a 10 dB a mais de agudo. As ponteiras europeias, de corrida, clássicas e a chaminé, os
coletores e as admissões seguem a acústica de cada forma e o que donos e lojas descrevem;
não foram medidos em gravação.

### Admissão

De fábrica ela toca de 20 a 30 dB abaixo do escape, então dobrar o ganho não muda nada: cada
admissão da oficina entra num nível fixo em relação ao escape daquele motor (`breathe`). O
comprimento do cano dá a nota (um quarto de onda) e o diâmetro alarga a ressonância.
`intake.bite` é o rosnado: a coluna de ar achata a onda e cria múltiplos dela, presos a cada
válvula que abre. `intake.air` baixa o sopro que vem junto.

### Turbo

Rotor e pressão são estados separados. Quando o pé sai, a pressão some em
décimos de segundo, mas o eixo continua embalado por um ou dois segundos: o
assobio escorrega devagar para baixo e, na marcha seguinte, já parte de cima.
Quatro fontes somam o som:

- **Assobio do compressor**: a nota do turbo enchendo, e ela é muito aguda. Num
  Evo X gravado varre de 7-8 kHz até 13 kHz enquanto a pressão sobe; aqui vai até
  `whistleHz`. Vem para a frente enchendo e recua quando a pressão estabiliza.
- **Textura do assobio**: não é seno. Na gravação a nota está dentro de sopro
  estreito: cai só 10 dB a 50 Hz do centro e 17 dB a 400 Hz. A classe `Whistle`
  copia essa forma. Nota limpa com harmônico soa como chip de videogame.
- **Ar**: ruído de 500 Hz a 8 kHz bem por baixo. Na frente, soava como vento.
- **Válvula de alívio**: sopro curto na abertura, as ressonâncias do corpo da
  válvula (2,8 / 4,7 / 6,2 kHz) e o assobio caindo por cima (no 2JZ, de 11,5
  para 8,5 kHz). `bovHz` escolhe a nota de partida; em 0 ela segue `whistleHz`.
  Passada a parte forte, o resto escoa até sumir; só pisar de novo interrompe.
- **Surge ("stututu")**: parece alguém falando porque é feito como fala. Medido na gravação de
  um R34 com RB26, cada golpe é uma sílaba, e uma voz manda nas outras:
  - **"u"**: o ar volta a entrar e o duto canta, com harmônicos. A nota entra aguda e vai
    engrossando, 600, 480, 400, 340, 290 até 240 Hz, e dentro de cada golpe ainda escorrega.
  - **"i"**: o rotor assobia ao fundo e desce uma oitava (5,5 para 2,7 kHz). No R34 ele vem
    picotado e alto; aqui é um fio contínuo, como o da válvula, uns 16 dB atrás do "u". Desce
    para onde o ouvido é mais sensível, e picotado chamava mais atenção que a voz.
  - **"s"**: o ar escapando pelas pás. Fica de 12 a 20 dB atrás do "u"; na frente, vira hi-hat.

  Começa forte e espaçado (130 ms entre golpes) e vai fraquejando e apressando (70 ms). O ritmo
  vem do modelo de Greitzer (1976), e nenhum intervalo repete o anterior. Duas armadilhas
  custaram duas versões ruins: medir só volume por faixa (chiado picotado passa na conta e soa a
  vento) e tirar a média de todos os golpes (a nota que desce vira uma nota parada). Por isso
  `tools/stututu.mjs` compara com o R34 golpe a golpe, só com o que pulsa no ritmo deles. Os pesos
  são `TU_GAIN`, `U_GAIN` e `ESS_GAIN`; `cooHz` dá a altura do "u". Antes dele a válvula abre por
  0,15 s: é o espirro do comecinho. `PSH_GAIN` abaixa juntos o espirro e o fio de assobio, só no flutter.

O equilíbrio entre assobio e ar está nas constantes `SING_GAIN`, `SEAT_GAIN`,
`BODY_GAIN`, `AIR_GAIN`, `HUFF_GAIN` e `JET_*`, logo acima de `TurboVoice`.

### Corte de giro

É corte de faísca: a queima some de uma ignição para a outra e volta inteira. Por
isso ele não passa pela suavização de 18 ms do acelerador, a primeira queima volta
mais forte e cada corte dá um estalo seco no cano. Alisado, soava abafado. As
constantes são `CUT_*`, em `engine-processor.js`.

### Segundo comando (VTEC)

`engine.cam2` descreve a virada: acima de `rpm`, com o pé embaixo, em uns 30 ms o
pulso cresce e alarga, a admissão escancara e a ponteira clareia. O ganho de força
vai na própria curva de torque. Usado no S2000 e no NSX.

### Estouros no escape

Copiados de gravações de carros estalando, faixa por faixa e milissegundo a milissegundo
(`PopVoice`):

- **Forma**: picos secos nos primeiros milissegundos e, **junto** com eles, um corpo de
  ruído em oito faixas (`POP_BANDS`), cada uma com a queda medida. O grave não é senoide:
  senoide morrendo vira bumbo de sintetizador ("tuuum"). E nada é injetado dentro do cano,
  que devolvia sempre a mesma nota. Sem grave nenhum, sobrava só um "tec" fino.
- **Força**: na desaceleração e no anti-lag o estouro se mede pelo ronco do próprio carro
  (`overRumble`). Nas gravações ele salta de 5 a 14 dB acima do ronco, entre 200 e 1200 Hz.
- **Ritmo**: o combustível que não queimou é um estoque. Enche puxando e, ao soltar o pé,
  vem uma rajada que rareia em 2 a 3 segundos. Um estouro acende o próximo. No 2-step é um
  por corte, e não um por ignição.

O abafador escolhido na Oficina fecha o estouro também.

### Remap

A peça **Remap da central** (também no console) troca o acaso por desenho, em `remap()`. O
ritmo foi medido em vídeos de carros remapeados, contando os estalos no áudio:

- **Pops and bangs**: rajadas de dois a cinco estalos secos, a uns 60 ms um do outro, e outra
  rajada logo atrás (Golf GTI e Jetta TSI).
- **Borbulhado**: uns 14 por segundo, miúdos e surdos, que incham e murcham (BMW 340i).

A força fica abaixo do estouro de fábrica, de propósito: muda a quantidade, não o volume.

### Ponteiras japonesas

Cinco ponteiras no estilo japonês. A cor de cada uma saiu de quatro vídeos do mesmo canal, em
seis em linha turbo: copia-se a **diferença** de uma para a outra, faixa por faixa, e não o som
do carro. O canhão é grave e oco, a silenciosa só deixa o grave, a de pista é a mais clara.

### Escapes muscle

Dois abafadores e três saídas, que combinam entre si:

- **De câmaras e glasspack**: medidos na mesma picape, gravada do mesmo lugar com um e depois com
  o outro. As câmaras são ocas de 230 a 450 Hz; o glasspack tem mais grave de 60 a 90 Hz e um
  rasgado de 570 a 900.
- **Boom tube**: linha mais curta, sem abafador, boca achatada. Claro de 700 Hz para cima.
- **Side pipes**: grave cheio e agudo contido, medidos num Cobra 427.
- **Zoomies**: a rede de tubos passa a ter **uma linha por cilindro**, sem coletor nem abafador
  (`exhaust.zoomies`). Não existe com turbo, que precisa do gás de todos os cilindros juntos.

Nas saídas a gravação é de um carro só, então o alvo foi o espectro inteiro, e não a diferença.

### Partida

Copiada de arranques girando sem o motor pegar (`CrankVoice`). O que tira a cara de videogame:

- **A nota nunca para.** Cada compressão freia o arranque e a altura cai de 15 a 30%, cada vez
  um tanto: "ruum, ruum". Presa num tom só, soava 8 bits.
- **O que se ouve é a carcaça**, martelada por umas 400 pancadas de dente por segundo, nenhuma
  igual à outra, e não uma onda dente de serra.
- **O corpo**: a cada compressão vencida o ar escapa, um "tuf" de 80 a 130 Hz.

As primeiras queimas saem tortas, até o motor firmar.

### Vento

A maior fonte de chiado era a turbulência que modula os pulsos do escape. No freio
motor ela é quase nula, porque o cilindro em vácuo não faz jato (`turbDepth`).

`ragged` torce a queima, mas não pode soprar mais: quando também multiplicava a
turbulência, motor irregular virava motor chiado. E **gravação tem vento, pneu e
microfone no fundo**. Ajustar um perfil para igualar esse fundo ensina o motor a
chiar: foi o que aconteceu com os BMW e os Porsche. O fundo medido serve de teto,
nunca de alvo.

`tools/noise-check.mjs` desliga uma fonte por vez, subtrai e mostra quanto de cada
motor é ar, válvula e batida, contra limites tirados dos motores que soam limpos.

### Trem de válvulas

Cada impacto é um estalo de ruído, diferente do anterior. Pulsos idênticos em
cadência fixa passando por uma ressonância de 2,5 kHz são a receita da vogal "i":
soavam como uma porta rangendo. A periodicidade nessa faixa era de 0,94; em
gravações reais fica em geral entre 0,2 e 0,3, e é onde ela está agora.

### Diesel

A voz do diesel não está no escapamento, está no **bloco**. Sem vela, o
combustível demora a acender e, quando acende, o que já entrou queima de uma vez:
a pressão sobe num degrau de um ou dois décimos de milissegundo. Esse degrau é
uma martelada que põe bloco, cabeçote e cárter para tocar de 500 Hz a 8 kHz.

- Cada injeção de cada cilindro é um impacto que excita os modos do bloco, e cada
  cilindro excita cada modo de um jeito, então as batidas não saem carimbadas.
- Pouca carga é cilindro frio e atraso de ignição longo: bate na lenta, fica
  redondo puxando.
- **Injeção piloto** (`diesel.pilots`) amacia o degrau. É a diferença entre o
  common rail, que ronrona, e a bomba mecânica, que bate.
- Não há borboleta: o pedal comanda combustível, quase não há freio motor, e no
  fim do giro um governador segura a rotação em vez de cortar faísca. Pelo mesmo
  motivo, backfire, 2-step e válvula de alívio não aparecem na interface.

Os alvos vieram de gravações de marcha lenta reais: a banda de 1,5 a 4 kHz pulsa
na frequência de ignição com profundidade de 0,33 a 0,62 e crista de 14 a 17 dB.
`tools/diesel-check.mjs` mede os perfis contra esses números. Os modos do bloco
é que fazem a batida; o chiado e o chocalho (`hissLevel`, `rattle`) só preenchem o
vão entre elas. Altos, passavam do escape e viravam um "rrrr" agudo constante; em
zero, a crista passa de 21 dB e a batida vira um clique.

### Convolução de saída

O guia de onda cobre o tubo. Ele não cobre a carcaça do abafador vibrando, a
lataria, o vão do motor, o chão refletindo, a distância até o ouvinte — e é esse
"resto" que faz um som parecer gravado em vez de calculado.

O `engine-sim` do AngeTheGreat resolve isso convolvendo o sinal simulado com
respostas ao impulso curtas e escuras. Medindo as IRs dele, o padrão é claro:
200–400 ms de duração, pico chegando entre 6 e 40 ms (há uma subida, não um
estalo seco), queda de 60 dB em 180–250 ms, energia concentrada entre 100 Hz e
1 kHz e caindo forte acima de 2 kHz.

Aqui a IR é **sintetizada** com essas mesmas características, em
`js/audio/impulse.js`: reflexões discretas (as superfícies próximas) mais uma
cauda difusa de ruído com envelope de subida e queda, tudo passado por
ressonâncias e por um passa-baixa. Cada motor tem a sua — o V8 aspirado ganha um
vão grande com cauda longa, o V8 turbo ganha o mesmo vão bem mais abafado.

A convolução roda no `ConvolverNode` nativo (FFT particionada), então custa
praticamente nada. A IR é normalizada pela resposta em frequência na faixa de
50 Hz a 3 kHz, e não pela energia total: normalizar por energia daria ganho
unitário para ruído branco, mas o sinal do motor vive embaixo, justo onde estão
as ressonâncias, e o resultado eram 16 dB de ganho a mais.

### Outros dois empréstimos do engine-sim

- **Ruído de ar multiplicativo.** No `Synthesizer` deles o sinal é
  `f · r`, onde `r` é ruído positivo de banda limitada — não `f + r`. Ruído
  somado vira chiado estacionário; ruído multiplicado só existe onde há sinal, e
  por isso vira textura do motor em vez de vento por cima dele.
- **Leveler.** Ganho automático lento. Sem ele a marcha lenta fica 25 dB abaixo
  da carga plena e some; com ele no máximo, a dinâmica some. O controle
  *Nivelamento* deixa escolher onde ficar (padrão 0,45).

A física do motor (torque, inércia, atrito, bombeamento, embreagem, câmbio,
arrasto, freio, turbo) roda **dentro do próprio AudioWorklet**, para que o ângulo
do virabrequim seja integrado com precisão de amostra.

No freio motor as rodas tocam o motor, que vira uma bomba de ar contra a borboleta
fechada. O cilindro chega ao escape em vácuo e o gás do tubo despenca para dentro
dele: o pulso continua forte, invertido e sem agudo. Medido num Subaru GC8, o
escape cai só 4 a 7 dB ao tirar o pé. `combustion.overrunLevel` regula isso.

## Motores

São 50, em `js/engines/`. O catálogo (botão **Motor** ou tecla `M`) separa por marca, busca por
carro, motor ou personagem e filtra por coleção, arquitetura e alimentação. O desenho de cada
linha é a ordem de ignição em duas voltas do virabrequim, uma bancada para cima e a outra para
baixo. O botão de tocar dá uma amostra sem trocar de motor. Trocar com o motor ligado
já coloca o novo na lenta.

| Marca | Motores |
|---|---|
| Alfa Romeo | 156 GTA (Busso V6) |
| Aston Martin | DB9 do Wolf (V12) |
| Audi | Le Mans quattro do Darius (V10 biturbo) |
| BMW | M3 GTR do Most Wanted (V8), M3 E30 (S14), M3 E46 (S54), M5 E60 (V10 S85), M5 F90 (S63 V8 biturbo), M3 G80 (S58 biturbo) |
| Chevrolet | Corvette Z06 do Cross (LS7), Corvette de comando bravo, Chevette AP turbo, Vectra B 2.0 8v, 2.0 16v e 2.5 V6, Opala Comodoro e Diplomata 4.1, Omega 4.1, Suprema 3.0, Kadett GSi, Astra 2.0 8v e GSi 16v, Chevette 1.4, Corsa 1.0, 1.6 e 1.8, Cruze 1.4 turbo sedã e Sport6 |
| Dodge | Charger 1970 do Toretto (HEMI com blower), Charger 1969 da Angie (440), Ram (Cummins 6BT) |
| Ferrari | 599 GTB (V12) |
| Fiat | Uno Turbo 1.4, Uno 1.0 (com escada), Palio 1.8R, Marea Turbo (cinco cilindros), Punto T-Jet |
| Ford | Mustang GT com compressor, Mustang biturbo, Maverick GT 302, Escort XR3 (CHT), F-1000 (MWM 229 diesel) |
| Honda | S2000 da Suki (F20C), NSX da Mia (C32B V6), Civic G10 1.5 turbo |
| Infiniti | G35 (VQ35DE V6) |
| Lamborghini | Gallardo (V10), Murciélago LP640 (V12) |
| Mazda | RX-7 bridge port, RX-7 do Kenji |
| McLaren | F1 (V12) |
| Mercedes-Benz | 1113 (OM 352) |
| Mitsubishi | Lancer Evo VIII (4G63) |
| Nissan | Skyline R34 do Brian (RB26DETT), 350Z da Rachel (VQ35DE), GT-R R35 (VR38DETT) |
| Porsche | Boxster S 986, Cayman S do Baron (nº 10 da Blacklist do Most Wanted), 911 Turbo 930, 911 GT3 RS 992 de fábrica e com escape JCR, 911 GT2 RS 991, Carrera GT (V10), 918 Spyder (V8) |
| Scania | V8 |
| Toyota | Supra T-66 do Brian, Supra de 800 cv, Supra (2JZ), Chaser (1JZ) |
| Volkswagen | Golf VR6, Golf TDI, Golf GTI mk4 1.8T, Gol GTi, Voyage AP 1.8 e 1.6, Santana 2.0, Jetta GLI, up! TSI (três cilindros) |
| Genérico | quatro cilindros 2.0 |

As coleções são filtros: Velozes e Furiosos, Underground 2, Most Wanted, Carbon, Brasileiros,
De rua, Esportivos e Diesel.

Nos motores de série mais novos da lista, potência e torque seguem a ficha do carro (V6,
V12, Vectras e Corvette Z06). Nos carros de filme e de
jogo o preparo é estimado, e o comentário no topo de cada arquivo diz o que é medido, o
que é estimativa e onde as fontes discordam.

O que as gravações ensinaram sobre cada arquitetura:

- **V6**: a teoria faria esperar uma ordem 1,5 forte, uma batida por bancada. Nas
  gravações ela fica 10 a 25 dB abaixo da ordem 3. O rasgado do VQ35 é outra coisa: uma
  nota só, com múltiplos fortes até a 24ª ordem.
- **VR6**: três linhas coladas, as ordens 2,5, 3 e 3,5. É a ondulação que só ele tem.
- **RB26**: a ordem 3 cercada de 1, 2, 4 e 5. Os seis cilindros não são iguais.
- **V12**: a ordem 6 manda, com a 3 uns 10 a 15 dB atrás e o espaço entre elas cheio, a uns
  25 dB. Cada bancada sozinha é um seis em linha: se cada ouvido escuta uma, a ordem 3 passa
  à frente e o motor vira **corneta**, uma oitava abaixo. É o que `exhaust.width` controla e
  o que `tools/v12-check.mjs` confere.
- **V10 da BMW (S85)**: as duas bancadas dividem o moente num V de 90 graus, então as queimas
  alternam 90 e 54. A ordem 2,5 fica na frente da 5, ao contrário do Gallardo, que queima de 72
  em 72. É a rouquidão do M5 E60.
- **V8 biturbo da BMW (S63)**: o coletor cruza as bancadas para alisar os pulsos na turbina, mas
  na ponteira as ordens 1, 1,5 e 2 continuam mandando, como num V8 americano.
- **Boxer da Porsche**: as bancadas se alternam a cada 120 graus. A teoria faria esperar a ordem
  1,5, uma batida por bancada; nas gravações a 3 manda sozinha, a 6 e a 9 vêm atrás, e as
  meias-ordens ficam uns 25 dB abaixo. É por isso que o GT3 RS canta afinado numa nota só. No GT2
  RS, com turbina e linha próprias de cada lado, a 1,5 e a 4,5 aparecem. No 930, com seis canos
  desiguais numa turbina só, aparecem todas.
- **V10 da Porsche (Carrera GT)**: com 68 graus entre as bancadas, as queimas alternam 68 e 76,
  quase certinhas. A ordem 5 fica 20 dB acima de tudo, ao contrário do V10 da BMW.
- **V8 plano (918)**: a ordem 4 na frente, como manda o virabrequim plano, mas com a 2, a 2,5 e a 3
  coladas nela, a uns 6 dB. É a aspereza de carro de corrida.
- **Rotativo**: cada face do rotor só queima a cada três voltas do eixo, e as três nunca
  são iguais (`combustion.faces`). O motor se repete a cada 1080 graus, e em giro alto a
  ordem 2/3 é a mais forte de todas.
- **Brap do rotativo** (`combustion.brap`): não é falha sorteada, é um ciclo. Medido em dois RX-7, o motor
  queima umas 6 ou 7 vezes, gira mudo outras 6 e recomeça, sempre na mesma conta: 4,3 batidas por segundo
  no bridge port e 5,3 no FD. Some com o pé no acelerador. `tools/brap-test.mjs` confere ritmo e silêncio.

### Calibração por gravação

Os 59 motores mais novos e o RX-7 bridge port tiveram o timbre ajustado por gravações de
carros reais, de preferência em túnel, com escape aberto e sem música. De cada trecho em
aceleração sai o giro, quadro a quadro, e a força de cada ordem do virabrequim em cada
faixa. Um ajuste automático procura então os comprimentos dos tubos, a força de cada
cilindro, o abafador e as ressonâncias que dão a mesma assinatura com o giro travado.

Nos BMW a referência é o escape visto de fora, que é o que o simulador imita. O M3 E46, a maior
parte do M5 E60 e um pedaço do M3 G80 saíram
[deste vídeo](https://www.youtube.com/watch?v=8IcKtXg4iFg); o M3 E30, o M5 F90 e o resto do G80,
de vídeos só deles. O giro é achado quadro a quadro pelo pente de meias-ordens, e o ajuste cobre
14 giros de uma vez.

Nos Porsche valeu a mesma regra. O giro agora sai da puxada inteira de uma vez (o caminho mais
provável, e não o melhor palpite de cada quadro), porque num boxer as meias-ordens são tão fracas
que 4.000 e 6.000 rpm se confundem.

| Carro | Gravação |
|---|---|
| Boxster S | [986 com escape esportivo, visto da calçada](https://www.youtube.com/watch?v=iKQfq75D5w4) |
| Cayman S | [compilado do Gumbal, 14:55](https://www.youtube.com/watch?v=T3ApuVbPWwo&t=895s) |
| 911 Turbo 930 | [um arrancando](https://www.youtube.com/watch?v=t23r8XTHNuc) e [um com kit Kremer](https://www.youtube.com/watch?v=A9QdHOXRlnk) |
| 992 GT3 RS com escape JCR | [o mesmo 992 em Monza](https://www.youtube.com/watch?v=N9SjyUdVCWM), só com a traseira virada para a câmera |
| 911 GT3 RS | [992 em Monza](https://www.youtube.com/watch?v=N9SjyUdVCWM) e [991 em túnel](https://www.youtube.com/watch?v=0V_Fh0NfloY) |
| 911 GT2 RS | [escape reto](https://www.youtube.com/watch?v=2MLGS-mIf4M), [Goodwood](https://www.youtube.com/watch?v=dVgWz8rr0aI) e [na rua](https://www.youtube.com/watch?v=mtaGmOb499g) |
| Carrera GT | [câmera ao lado da ponteira, 0:47](https://www.youtube.com/watch?v=rHiIFeBi6GU&t=47s) |
| 918 Spyder | [sete passagens em pista](https://www.youtube.com/watch?v=5S9tZY5RxwM) |

Os 29 brasileiros saíram de 71 vídeos, medidos pelo mesmo método; os que mandaram no timbre:

| Carro | Gravação |
|---|---|
| Opala 4.1 | [um](https://www.youtube.com/watch?v=NcOoHuZqqEQ), [dois](https://www.youtube.com/watch?v=Te5t6zfvvUg) e [três](https://www.youtube.com/watch?v=DRwOLgiLKDs) |
| Omega | [4.1 com escape 6x2x1](https://www.youtube.com/watch?v=Af1WciuYkWs), que manda no sedã, e [3.0](https://www.youtube.com/watch?v=TlbZy4QxErM) |
| Maverick 302 | [num túnel](https://www.youtube.com/watch?v=Eudv6EUrSyQ) |
| Marea Turbo | [puxando em giro alto](https://www.youtube.com/watch?v=1pUFBfoMNAo) |
| Uno Turbo, Golf 1.8T, Civic 1.5T | [Uno](https://www.youtube.com/watch?v=KfHaylR6zuQ), [Golf](https://www.youtube.com/watch?v=SXIwKvqBi-8), [Civic](https://www.youtube.com/watch?v=J-Jw0dE-amE) |
| AP 2.0 e 1.8, Santana | [Gol](https://www.youtube.com/watch?v=ytVcF8iy2PE), [Voyage](https://www.youtube.com/watch?v=RYNlzJutMMY), [Santana](https://www.youtube.com/watch?v=GmhP7Mo1Mlg) |
| Chevette, XR3, F-1000 | [Chevette](https://www.youtube.com/watch?v=iy8qipsSYeU), [XR3](https://www.youtube.com/watch?v=1wlfkz25GuQ), [F-1000](https://www.youtube.com/watch?v=yB91Ogy6Bqk) |
| Corsa | [1.0](https://www.youtube.com/watch?v=4Iz6_2lDfao), [1.6](https://www.youtube.com/watch?v=ICn-ka-Tgms) e [1.8](https://www.youtube.com/watch?v=LkvQc-aSRZk) |
| Kadett, Astra, Palio, Uno 1.0, Voyage 1.6 | [Kadett](https://www.youtube.com/watch?v=XhxQeinI7Ms), [Astra 8v](https://www.youtube.com/watch?v=b0qwHqXUufM), [Astra 16v](https://www.youtube.com/watch?v=X5memMtfquU), [Palio](https://www.youtube.com/watch?v=yX6kGHU-Bpk), [Fire](https://www.youtube.com/watch?v=lbsyvLp-tb8), [Voyage](https://www.youtube.com/watch?v=m4d4PhvDrqk) |

Só as raias fortes viram alvo. As fracas são teto: fundo de gravação não se copia. Seis em linha engana o
rastreador, que lê metade do giro quando a ordem 3 é forte demais; nesses trechos a tabela é corrigida.

Duas gravações do mesmo carro diferem uns 10 dB por faixa entre si, por causa do
microfone, do escape e do lugar. Esse é o limite do que dá para perseguir. No 350Z manda
[este vídeo](https://www.youtube.com/watch?v=zF8SvF0LnAg). Nenhum áudio gravado entra no
projeto: das gravações saíram só números.

### Chip / ECU

- **Anti-lag** (só turbo a gasolina): com o pé fora, mistura queima no coletor, o
  rotor não cai e o escape metralha.
- **Backfire**: desligado, padrão (estala na desaceleração), 2-step (limitador de largada)
  ou 3-step (limitador com o carro andando). Ver *Estouros no escape*.
- **Alívio do turbo**: válvula (`pshhh`), flutter (`stututu`) ou nenhum.
  O flutter é surge profundo do compressor (ver *Turbo* acima); a cadência é ajustável.

## Adicionar um motor

Todo motor é só um objeto de dados — não existe código de síntese por motor.

```js
// js/engines/meu-motor.js
import { defineEngine } from './schema.js';

export const meuMotor = defineEngine({
  id: 'meu-motor',
  label: 'Meu motor',
  cylinders: [ { fireAngle: 0, runner: 0.65, bank: 0 }, /* ... */ ],
  engine: { idleRpm: 800, limiterRpm: 7000 /* ... */ },
  exhaust: { banks: 1, mainPipeLength: 1.8 /* ... */ }
});
```

Importe em `js/engines/index.js` e coloque no array `ENGINE_PROFILES`. O catálogo se
atualiza sozinho: preencha `brand`, `car`, `spec`, `role` e `group`, que o resto (potência,
arquitetura, desenho) sai dos dados.

Para não partir do zero, `defineEngine(perfil, V6)` aplica por baixo uma família de
`js/engines/layouts.js` (`V6`, `V8`, `V12`, `BOXER`) ou outro motor já pronto. A função `fire`
monta os cilindros a partir da ordem de ignição: `fire([1, 5, 3, 6, 2, 4], runner)`. Para um diesel, use `engine.fuel: 'diesel'` e
ajuste o bloco `diesel`. Tudo que não for informado herda de
`DEFAULT_PROFILE` em `js/engines/schema.js`, que documenta cada campo.

## Ferramentas de medição

O sintetizador roda fora do navegador, o que permite medir em vez de adivinhar:

```
node tools/scenario.mjs js/engines/2jz-gte.js   # cenário completo em .wav
node tools/hnr.mjs js/engines/2jz-gte.js        # razão harmônico/ruído por fonte
node tools/stress-tune.mjs js/engines/*.js      # varre os ajustes procurando instabilidade
node tools/idle-char.mjs js/engines/corvette-v8-cam.js
node tools/ecu-test.mjs                         # backfire e modos de alívio
node tools/flutter-rate.mjs js/engines/2jz-gte.js
node tools/demos.mjs                            # demonstrações curtas
node tools/diesel-check.mjs                     # batida do diesel contra gravações reais
node tools/noise-check.mjs                      # quanto de cada motor é ar, válvula e batida
node tools/parts-test.mjs                       # ouve as montagens da oficina, uma peça e várias
node tools/ab-conv.mjs js/engines/corvette-v8-cam.js  # A/B com e sem convolução
node tools/ir-check.mjs                         # ganho de banda das IRs
node tools/conv-cal.mjs                         # calibra a mistura seco/molhado
node tools/v12-check.mjs                        # V12 sem corneta, em cada ouvido
node tools/dash-test.mjs                        # todas as peças em todos os interiores
node tools/engine3d-test.mjs                    # monta todos os motores 3D com todas as peças
node tools/looks-test.mjs                       # marcas, acabamentos e caras de fábrica
node tools/track-test.mjs --ver                 # dinamômetro e tempos de todos os motores, contra os reais
node tools/shift-test.mjs --ver                 # troca de marcha: giro não dispara e a embreagem acopla logo
node tools/burn-test.mjs                        # do neutro no corte para a primeira: pneu cantando e giro alto
node tools/brap-test.mjs                        # o brap dos rotativos: ritmo, silêncio entre as batidas e partida
node tools/stututu.mjs vf-skyline-r34           # o stututu contra o da gravação de referência
node tools/street-test.mjs                      # street view: todas as peças em todos os carros, e os rivais
node tools/chase-test.mjs                       # rachas equilibrados e perseguição, com motoristas de mentira
```

`hnr.mjs` é o mais útil: ele trava a rotação, faz média síncrona sobre dezenas de
ciclos e separa o que é periódico (o motor) do que é ruído estocástico (vento).
Foi essa medida que mostrou que a admissão estava mais alta que o escapamento e
que a síntese inteira era dominada por ruído.

`stress-tune.mjs` existe porque a rede de guias de onda é realimentada: se algum
elemento passar a ter ganho maior que 1, ela explode. Rode-o depois de mexer em
qualquer parâmetro de escapamento.

## Estrutura

```
index.html  styles.css         interface
tablets.css                    corpo do dinamômetro e do cronômetro
js/main.js                     entrada do usuário, laço de desenho
js/ui/skins.js                 interiores de fábrica: cores, materiais e mostradores (dados)
js/ui/dash-parts.js            peças do interior: relógios, fundos, ponteiros, aros, kits (dados)
js/ui/interior.js              menu do interior e bancada de customização
js/ui/senders.js               sensores: água, óleo, mistura, vácuo, tanque
js/ui/cluster.js               quadro de instrumentos e escalas tiradas do perfil
js/ui/instruments.js           aro, chapa, ponteiro, vidro, hodômetro, sete segmentos
js/ui/materials.js             couro, carbono, alumínio, madeira, gerados por código
js/ui/shifter.js  lamps.js     câmbio e luzes-espia
js/ui/gauges.js                osciloscópio
js/ui/title.js  brand.css       tela de título com a rua atrás, menu e as cores da marca
oficina.css                    a Oficina: motor em 3D, força em cima dele e bancada de peças
js/ui/segments.js              botões inclinados no lugar da caixa de seleção do navegador
js/ui/logo.js  art/logo.png    a marca em camadas; o rotor é vetor (tools/logo.py corta a arte)
sobre/index.html  sobre.css    página "Sobre o jogo", para quem chega pelo Google (tools/sobre.mjs escreve a lista de carros)
robots.txt  sitemap.xml        o que o Google lê primeiro; a imagem de compartilhamento é art/capa.jpg
js/ui/catalog.js               catálogo de motores: busca, filtros, ficha, amostra
js/ui/gamepad.js               controle de Xbox
js/audio/engine-audio.js       ponte com o AudioWorklet
js/audio/engine-processor.js   DSP + física (roda na thread de áudio)
js/audio/impulse.js            gerador das respostas ao impulso
js/setup/parts.js              peças da oficina: o que cada uma muda no motor
js/setup/looks.js              aparência: acabamentos, marcas e cara de fábrica (dados)
js/setup/engine3d.js           montagem e animação do motor 3D
js/setup/geo.js  stage.js      formas e renderizador WebGL2
js/setup/tablet.js             painel da oficina
js/track/plan.js               giro de largada, pontos de troca, marcha da puxada
js/track/bench.js  watch.js    a medida: dinamômetro e cronômetro, sem tela
js/track/dyno-view.js          tablet do dinamômetro (timer-view.js, o do cronômetro)
js/track/dyno-skins.js         visuais das telas (timer-skins.js, kit.js)
js/track/device.js  record.js  moldura, botões, foto e vídeo
js/track/picker.js             lista de escolha com miniaturas
js/street/street.js            o modo rua: junta tudo, teclado, controle e quadro a quadro
js/street/stack.js  kits.js    o carro em camadas e o encaixe das peças
js/street/paint.js  wheel.js   pintura, vidro, luz; roda com borrão
js/street/scene.js  ride.js    lugares e túnel; um carro pronto para andar
js/street/traffic.js style.js  rivais, racha e avisos; como cada um se veste e se prepara
js/street/garage.js  data.js   garagem da rua; carros, peças e montagens (dados)
art/  street.css               arte convertida e o estilo do modo rua
js/engines/traction.js         rodas de tração e aderência de cada carro
js/engines/layouts.js          famílias (V6, V8, V12, boxer), o ponto de partida de cada arquitetura
js/engines/schema.js           esquema do perfil, com valores padrão comentados
js/engines/*.js                perfis de motor (dados puros)
tools/                         medição e calibração fora do navegador
```

## Referências

- Baldan, Delle Monache, Rocchesso (2015), *Physically informed car engine sound
  synthesis for virtual and augmented environments* — topologia de guias de onda.
- [ange-yaghi/engine-sim](https://github.com/ange-yaghi/engine-sim) — simulação
  termodinâmica gerando áudio.
- Literatura de auralização de motor sobre decomposição harmônico/ruído, e de
  turbomáquinas sobre surge profundo e ruído de compressor.
- Greitzer (1976), *Surge and rotating stall in axial flow compressors* — modelo
  de surge.
- Torregrosa et al. (2017), [*Local flow measurements in a turbocharger compressor
  inlet*](https://doi.org/10.1016/j.expthermflusci.2017.07.007) — sopro largo em
  1–3 kHz, surge profundo em 5–20 Hz.
- Stirling, [*Diesel Engine Noise*](https://mdec.ca/2015/S6P4_stirling.pdf)
  (MDEC 2015) — fontes de ruído em diesel, estalo de injetor, tons de turbo.
