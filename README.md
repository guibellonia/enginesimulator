# Simulador de Som de Motor

Simulador de som de motor de combustão interna por **modelagem física**, rodando
no navegador, a gasolina e a diesel. Não há nenhuma amostra gravada nem oscilador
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

Os dois pedais também respondem ao mouse: arraste para dosar a pressão, como um
pedal de verdade.

### Controle de Xbox

Funciona com o do 360, One e Series, e com outros que o navegador reconheça no mapa
padrão. É só conectar e apertar um botão. O rodapé troca os atalhos sozinho.

| Botão | Dirigindo | No catálogo |
|---|---|---|
| `RT` / `LT` | acelerador / freio, dosados | |
| `RB` / `LB` | sobe / desce marcha | próxima / anterior coleção |
| `A` | partida (segure) | escolhe o motor |
| `Start` | ignição | |
| `X` | estourar o escapamento | ouve uma amostra |
| `Y` | neutro | |
| `Back` | abre o catálogo | fecha (`B` também) |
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

A barra **Oficina**, embaixo da tela, abre o motor em 3D, serrado ao meio. Dá para
girar com o mouse, tocar numa peça e trocá-la com o motor ligado: o som abaixa por
40 ms, a peça entra e ele volta, sem perder giro nem marcha. Há receitas prontas,
curva de potência contra o original e **Meus motores**, guardados no navegador.

- `js/setup/parts.js`: o catálogo. Cada opção é uma função que mexe no perfil.
  Para criar uma peça ou receita, é só aqui.
- `js/setup/engine3d.js`: monta e anima o motor a partir do perfil (câmera lenta de
  1/25, na ordem de ignição real).
- `js/setup/gl.js`: renderizador WebGL2 próprio, sem biblioteca. Sem WebGL2, entra o
  corte em 2D de `cutaway.js`.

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
- **Surge ("stututu")**: cada golpe é quase uma nota grave. O refluxo faz o duto
  ressoar perto de 560 Hz, 20 a 30 dB acima do resto, e a nota cai golpe a golpe
  conforme a pressão acaba. O ritmo vem do modelo de Greitzer (1976): com a
  borboleta fechada o sistema entra sozinho em ciclo de encher e esvaziar, e
  nenhum intervalo repete o anterior. Antes dele a válvula abre por 0,15 s:
  é o espirro do comecinho, que não dá conta do ar todo.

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

### Partida

Copiada de dez partidas reais (`CrankVoice`): o clac do solenoide, a engrenagem cantando
presa ao giro do virabrequim (`starter.teeth`), cada compressão freando o arranque
(`starter.squeeze`, o "ruum, ruum") e o pinhão recolhendo. As primeiras queimas saem
tortas, até o motor firmar.

### Vento

A maior fonte de chiado era a turbulência que modula os pulsos do escape. No freio
motor ela é quase nula, porque o cilindro em vácuo não faz jato (`turbDepth`).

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
`tools/diesel-check.mjs` mede os perfis contra esses números.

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

São 37, em `js/engines/`. O catálogo (botão **Motor** ou tecla `M`) busca por carro,
motor ou personagem e filtra por arquitetura e alimentação. O desenho de cada linha é
a ordem de ignição em duas voltas do virabrequim, uma bancada para cima e a outra para
baixo. O botão de tocar dá uma amostra sem trocar de motor. Trocar com o motor ligado
já coloca o novo na lenta.

| Coleção | Motores |
|---|---|
| Velozes e Furiosos | Skyline R34 (RB26DETT) e Supra T-66 do Brian, Charger 1970 do Toretto (HEMI com blower), S2000 da Suki (F20C), NSX da Mia (C32B V6) |
| Underground 2 | 350Z da Rachel e Infiniti G35 (VQ35DE V6) |
| Most Wanted | M3 GTR V8, Mustang GT com compressor, Supra de 800 cv, Evo VIII, RX-7 bridge port, Gallardo V10 |
| Carbon | DB9 do Wolf (V12), RX-7 do Kenji, Charger 1969 da Angie (440), Le Mans quattro do Darius (V10 biturbo), Corvette Z06 do Cross (LS7) |
| De rua | quatro cilindros genérico, Chevette AP turbo, Vectra B 2.0 8v, 2.0 16v e 2.5 V6, Golf VR6, Alfa 156 GTA (Busso V6), Supra 2JZ, Chaser 1JZ |
| Esportivos | GT-R R35 (V6 biturbo), Corvette de comando bravo, Mustang biturbo, Murciélago LP640, McLaren F1 e Ferrari 599 (V12) |
| Diesel | Golf TDI, Cummins 6BT, Mercedes 1113 (OM 352), Scania V8 |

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
- **V12**: quase uma nota. No Murciélago a ordem 6 fica 14 a 20 dB acima do resto.
- **Rotativo**: cada face do rotor só queima a cada três voltas do eixo, e as três nunca
  são iguais (`combustion.faces`). O motor se repete a cada 1080 graus, e em giro alto a
  ordem 2/3 é a mais forte de todas.

### Calibração por gravação

Os 22 motores mais novos e o RX-7 bridge port tiveram o timbre ajustado por gravações de
carros reais, de preferência em túnel, com escape aberto e sem música. De cada trecho em
aceleração sai o giro, quadro a quadro, e a força de cada ordem do virabrequim em cada
faixa. Um ajuste automático procura então os comprimentos dos tubos, a força de cada
cilindro, o abafador e as ressonâncias que dão a mesma assinatura com o giro travado.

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
  O flutter é surge profundo do compressor, em torno de 12 a 16 Hz e
  desacelerando (ver *Turbo* acima). Meça com `tools/flutter-rate.mjs`.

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
atualiza sozinho: preencha `car`, `spec`, `role` e `group`, que o resto (potência,
arquitetura, desenho) sai dos dados.

Para não partir do zero, `defineEngine(perfil, V6)` aplica por baixo uma família de
`js/engines/layouts.js` (`V6`, `V8`, `V12`) ou outro motor já pronto. A função `fire`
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
node tools/ab-conv.mjs js/engines/corvette-v8-cam.js  # A/B com e sem convolução
node tools/ir-check.mjs                         # ganho de banda das IRs
node tools/conv-cal.mjs                         # calibra a mistura seco/molhado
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
js/main.js                     entrada do usuário, laço de desenho
js/ui/skins.js                 interiores: cores, materiais e mostradores (dados)
js/ui/cluster.js               quadro de instrumentos e escalas tiradas do perfil
js/ui/instruments.js           ponteiros, sete segmentos
js/ui/materials.js             couro, carbono, alumínio, gerados por código
js/ui/shifter.js  lamps.js     câmbio e luzes-espia
js/ui/gauges.js                osciloscópio
js/ui/catalog.js               catálogo de motores: busca, filtros, ficha, amostra
js/ui/gamepad.js               controle de Xbox
js/audio/engine-audio.js       ponte com o AudioWorklet
js/audio/engine-processor.js   DSP + física (roda na thread de áudio)
js/audio/impulse.js            gerador das respostas ao impulso
js/engines/layouts.js          famílias (V6, V8, V12), o ponto de partida de cada arquitetura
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
